// Fake Home Assistant page for the tests (jsdom), a made-up UniFi network, a fixed clock and a tiny test runner.
process.env.TZ = 'UTC';
import {JSDOM} from 'jsdom';

// "now" for every test: Wednesday, 17 March 2027, 10:00 UTC
let now = Date.UTC(2027, 2, 17, 10, 0, 0);
Date.now = () => now;
const w = new JSDOM('<!doctype html><html><body></body></html>', {url: 'http://ha.test/lovelace/home', pretendToBeVisual: true}).window;
Object.assign(globalThis, {window: w, document: w.document, HTMLElement: w.HTMLElement, customElements: w.customElements, CustomEvent: w.CustomEvent});
Object.defineProperty(globalThis, 'navigator', {configurable: true, value: {language: 'en'}});
console.info = () => {};

export const iso = minutesAgo => new Date(now - minutesAgo * 6e4).toISOString();

// builds states and registries the way the integration does. Entity ids are numbered on purpose: nothing may depend on them
export function net({lang = 'en', german = false} = {}) {
  const S = {}, E = {}, D = {};
  let n = 0;
  const add = (device, dom, key, state, name, attributes = {}, reg = {}) => {
    const id = `${dom}.x${++n}`;
    S[id] = {entity_id: id, state: String(state), last_changed: iso(5), attributes: {friendly_name: `${D[device].name} ${name}`.trim(), ...attributes}};
    E[id] = {entity_id: id, device_id: device, platform: 'unifi', ...(key ? {translation_key: key} : {}), ...reg};
    return id;
  };
  const ids = {};
  const device = (id, name, model, {state = 'connected', cpu = 5, ram = 40, up = 60 * 24 * 8, temp = null, update = 'off'} = {}) => {
    D[id] = {id, name, model, manufacturer: 'Ubiquiti Networks'};
    ids[id] = {state: add(id, 'sensor', 'device_state', state, german ? 'Zustand' : 'State', {device_class: 'enum'}), cpu: add(id, 'sensor', 'device_cpu_utilization', cpu, 'CPU', {unit_of_measurement: '%'}),
      ram: add(id, 'sensor', 'device_memory_utilization', ram, 'RAM', {unit_of_measurement: '%'}), up: add(id, 'sensor', null, iso(up), 'Uptime', {device_class: 'uptime'}),
      tracker: add(id, 'device_tracker', null, 'home', ''), update: add(id, 'update', null, update, 'Firmware', {device_class: 'firmware'}),
      ...(temp === null ? {} : {temp: add(id, 'sensor', null, temp, 'Temperature', {device_class: 'temperature', unit_of_measurement: '°C'})})};
    add(id, 'button', null, 'unknown', 'Restart', {device_class: 'restart'});
  };
  const wlan = (id, name, clients, on = 'on') => {
    D[id] = {id, name, model: 'UniFi WLAN', manufacturer: 'Ubiquiti Networks'};
    ids[id] = {clients: add(id, 'sensor', 'wlan_clients', clients, 'Clients'), toggle: add(id, 'switch', 'wlan_control', on, 'Enabled')};
  };
  device('ap', 'AP Attic', 'U7PROMAX');
  device('sw', 'Switch 24 (Rack)', 'USPM24P', {temp: 51});
  device('gw', 'Gateway Max', 'UDMPROMAX', {cpu: 34.5});
  for (const [t, ms] of [['Google', 6], ['Cloudflare', 1], ['Microsoft', 90]]) ids.gw[t] = add('gw', 'sensor', 'wan_latency', ms, `${t} WAN ${german ? 'Latenz' : 'latency'}`, {device_class: 'duration', unit_of_measurement: 'ms'});
  wlan('w1', 'Home', 12); wlan('w2', 'Home Guest', 0); wlan('w3', 'Things', 28);
  // what must not show up: a phone, a wired client with an uptime, another integration, a hidden access point
  D.phone = {id: 'phone', name: 'Phone', model: null}; add('phone', 'device_tracker', null, 'home', ''); add('phone', 'sensor', null, iso(50), 'Uptime', {device_class: 'uptime'});
  D.other = {id: 'other', name: 'Other', model: 'X'}; add('other', 'sensor', 'device_state', 'connected', 'State', {}, {platform: 'elsewhere'});
  D.hid = {id: 'hid', name: 'Hidden AP', model: 'U6'}; add('hid', 'sensor', 'device_state', 'connected', 'State', {}, {hidden: true});
  return {states: S, entities: E, devices: D, ids, locale: {language: lang, number_format: 'language'}, formatEntityState: s => s.state[0].toUpperCase() + s.state.slice(1)};
}
// the same house a moment later, with some states changed: {entity id: state}
export const later = (h, changes) => ({...h, states: {...h.states, ...Object.fromEntries(Object.entries(changes).map(([id, state]) => [id, {...h.states[id], state: String(state)}]))}});
export function card(type, config, hass, parent = document.body) {
  const c = document.createElement(`unifi-${type}-card`);
  c.setConfig(config); parent.append(c); c.hass = hass;
  return c;
}
export const $ = (c, sel) => c.shadowRoot.querySelector(sel), $$ = (c, sel) => [...c.shadowRoot.querySelectorAll(sel)];
export const text = e => e?.textContent.replace(/\s+/g, ' ').trim();
export const throws = f => { try { f(); return null; } catch (e) { return e.message; } };
// the event a click causes: more-info or an action
export const clicked = (c, el, type = 'click', o = {}) => { let got = null; const f = e => { got = e.type === 'hass-more-info' ? e.detail.entityId : e.detail; };
  for (const t of ['hass-more-info', 'hass-action']) c.addEventListener(t, f);
  el.dispatchEvent(type === 'click' ? new w.MouseEvent(type, {bubbles: true, composed: true}) : new w.KeyboardEvent(type, {bubbles: true, composed: true, ...o}));
  for (const t of ['hass-more-info', 'hass-action']) c.removeEventListener(t, f);
  return got; };

let failed = 0, passed = 0;
export function ok(cond, name, detail) {
  if (cond) { passed++; console.log('PASS ' + name); return; }
  failed++; process.exitCode = 1;
  console.log('FAIL ' + name + (detail === undefined ? '' : '\n     ' + JSON.stringify(detail)));
}
export const eq = (a, b, name) => ok(JSON.stringify(a) === JSON.stringify(b), name, {got: a, want: b});
export function done(file) { console.log(`${file}: ${passed} passed, ${failed} failed`); process.exit(); }
await import(new URL('../unifi-status-cards.js', import.meta.url));
export const X = w.UnifiStatusCards;
