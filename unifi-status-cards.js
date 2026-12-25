/*! UniFi Status Cards | MIT License | https://github.com/Cataclysm/unifi-status-cards */
// Three cards for Home Assistant dashboards, on top of Home Assistant's own UniFi Network integration:
//  - unifi-status-card:  the overview: every device in one line, clients per Wi-Fi network, internet latency
//  - unifi-devices-card: the devices with load bars, temperature, uptime and updates
//  - unifi-wlans-card:   the Wi-Fi networks with their share of the clients, and switches for those that may be switched
// The last two are made for a pop-up or a view behind the first. One file, no build step, no dependencies.
(() => {
  const VERSION = '1.0.0';
  const STATUS = 'unifi-status-card', DEVICES = 'unifi-devices-card', WLANS = 'unifi-wlans-card';
  const REPO = 'https://github.com/Cataclysm/unifi-status-cards';

  // ---- texts: English and German built in, every other language uses English ---------------------------------
  const TEXT = {
    en: {
      status: 'UniFi', devices: 'UniFi devices', wlans: 'Wi-Fi', device: 'Device', cpu: 'CPU', ram: 'RAM', temp: 'Temp', up: 'Uptime', upLong: 'Uptime',
      gateway: 'Gateway', switch: 'Switch', ap: 'Access point', power: 'Power', other: 'Device',
      online: '{n} of {m} online', allOnline: 'all online', nOffline: '{n} offline', nBusy: '{n} busy', offline: 'offline',
      update1: '1 update', updateN: '{n} updates', update: 'Update', firmware: 'Firmware update',
      wlanClients: 'Wi-Fi · clients', latency: 'Internet latency', clients: 'clients', share: 'Share', active: '{n} of {m} networks on',
      on: 'on', off: 'off', live: 'on', guest: 'Guest network {s}', connected: 'connected', turnOn: 'Turn on {n}', turnOff: 'Turn off {n}',
      day1: '1 day', dayN: '{n} days', noDevices: 'No UniFi devices found. The card needs the UniFi Network integration.',
      noWlans: 'No Wi-Fi networks found. The card needs the UniFi Network integration.', missing: 'Not found: {id}',
      cfgList: '"{k}" must be a list', cfgItem: '"{k}", entry {i}: "device" is missing (a device id or one of the device\'s entities)',
      cfgLat: '"latency", entry {i}: "entity" is missing', cfgNum: '"{k}" must be a number from {a} to {b}',
    },
    de: {
      status: 'UniFi', devices: 'UniFi-Geräte', wlans: 'WLAN', device: 'Gerät', cpu: 'CPU', ram: 'RAM', temp: 'Temp', up: 'Läuft', upLong: 'Läuft seit',
      gateway: 'Gateway', switch: 'Switch', ap: 'Access Point', power: 'Strom', other: 'Gerät',
      online: '{n} von {m} online', allOnline: 'alle online', nOffline: '{n} offline', nBusy: '{n} beschäftigt', offline: 'offline',
      update1: '1 Update', updateN: '{n} Updates', update: 'Update', firmware: 'Firmware-Update',
      wlanClients: 'WLAN · Clients', latency: 'WAN-Latenz', clients: 'Clients', share: 'Verteilung', active: '{n} von {m} Netzen aktiv',
      on: 'an', off: 'aus', live: 'aktiv', guest: 'Gastnetz {s}', connected: 'verbunden', turnOn: '{n} einschalten', turnOff: '{n} ausschalten',
      day1: '1 Tag', dayN: '{n} Tage', noDevices: 'Keine UniFi-Geräte gefunden. Die Karte braucht die Integration „UniFi Network“.',
      noWlans: 'Keine WLANs gefunden. Die Karte braucht die Integration „UniFi Network“.', missing: 'Nicht gefunden: {id}',
      cfgList: '„{k}“ muss eine Liste sein', cfgItem: '„{k}“, Eintrag {i}: „device“ fehlt (eine Geräte-ID oder eine Entität des Geräts)',
      cfgLat: '„latency“, Eintrag {i}: „entity“ fehlt', cfgNum: '„{k}“ muss eine Zahl von {a} bis {b} sein',
    },
  };
  const baseLang = l => String(l || 'en').toLowerCase().split(/[-_]/)[0];
  const tr = (lang, key, vars = {}) => (TEXT[baseLang(lang)] || TEXT.en)[key].replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');
  // config errors appear before hass is known: use the page's language
  const uiLang = () => (typeof document !== 'undefined' && document.querySelector('home-assistant')?.hass?.locale?.language)
    || (typeof navigator !== 'undefined' && navigator.language) || 'en';
  const langOf = h => h?.locale?.language || h?.language || 'en';

  // ---- helpers -----------------------------------------------------------------------------------------------
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'}[c]));
  const str = v => (typeof v === 'string' && v.trim()) || null;
  const safeColor = c => (typeof c === 'string' && /^[#\w\s(),.%+-]+$/.test(c) ? c : null);      // goes into a style attribute
  const gone = s => !s || s.state === 'unavailable' || s.state === 'unknown';
  const numOf = s => { const v = gone(s) ? NaN : parseFloat(s.state); return isFinite(v) ? v : null; };
  const domain = id => id.slice(0, id.indexOf('.'));
  const RED = 'var(--error-color, #ff6b6b)', AMBER = 'var(--warning-color, #ffb74d)', BLUE = 'var(--unifi-status-update-color, var(--dash-info, var(--info-color, #039be5)))';

  // numbers follow the number format of the Home Assistant profile. Formatters are kept: building one is slow
  const NF = new Map();
  function fmtNum(h, x, dec = 0) {
    const lang = langOf(h), nf = h?.locale?.number_format || 'language', key = `${lang}|${nf}|${dec}`;
    let F = NF.get(key);
    if (!F) {
      const loc = {comma_decimal: ['en-US', 'en'], decimal_comma: ['de', 'es', 'it'], space_comma: ['fr', 'sv', 'cs'], quote_decimal: ['de-CH'], system: undefined}[nf];
      const o = {minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: nf !== 'none'};
      try { F = new Intl.NumberFormat(nf === 'none' ? 'en-US' : nf === 'system' ? undefined : loc || lang, o); } catch (e) { F = new Intl.NumberFormat('en', o); }
      NF.set(key, F);
    }
    return F.format(x);
  }
  // time since a start: "12 min", "5 h", "8 days". Never negative: this device's clock may be behind the server's
  function uptime(lang, iso) {
    const m = Math.max(0, Math.floor((Date.now() - Date.parse(iso)) / 6e4));
    if (!isFinite(m)) return '–';
    if (m < 60) return `${m} min`;
    if (m < 1440) return `${Math.floor(m / 60)} h`;
    const d = Math.floor(m / 1440);
    return d === 1 ? tr(lang, 'day1') : tr(lang, 'dayN', {n: d});
  }

  // bring the DOM below `a` in line with `b`, touching only what differs: icons keep their pictures and nothing blinks
  function morph(a, b) {
    const A = [...a.childNodes], B = [...b.childNodes];
    B.forEach((n, i) => {
      const o = A[i];
      if (!o) { a.appendChild(n); return; }
      if (o.nodeType !== n.nodeType || o.nodeName !== n.nodeName) { a.replaceChild(n, o); return; }
      if (o.nodeType !== 1) { if (o.nodeValue !== n.nodeValue) o.nodeValue = n.nodeValue; return; }
      for (const {name} of [...o.attributes]) if (!n.hasAttribute(name)) o.removeAttribute(name);
      for (const {name, value} of [...n.attributes]) if (o.getAttribute(name) !== value) o.setAttribute(name, value);
      morph(o, n);
    });
    for (const o of A.slice(B.length)) o.remove();
  }

  // ---- what belongs to the UniFi network ---------------------------------------------------------------------
  // Entities are recognised by the integration and its translation keys, so entity ids and languages don't matter.
  const KEY = {device_state: 'state', device_cpu_utilization: 'cpu', device_memory_utilization: 'ram', wlan_clients: 'clients', wlan_control: 'toggle'};
  // a UniFi device has one of these; a phone or a PC in the network has only a tracker (and perhaps an uptime)
  const PROOF = ['device_state', 'device_cpu_utilization', 'device_memory_utilization', 'device_uplink_mac', 'device_clients'];

  // {device id: {id, state, cpu, ram, update, tracker, clients, toggle, plain: [...], latency: [...], net, wlan}},
  // shared by all cards and built again only when a registry changes
  const IX = {e: null, d: null, map: null};
  function network(h) {
    if (IX.map && IX.e === h.entities && IX.d === h.devices) return IX.map;
    const map = new Map();
    for (const [id, e] of Object.entries(h.entities || {})) {
      if (e.platform !== 'unifi' || !e.device_id || e.hidden) continue;
      let g = map.get(e.device_id);
      if (!g) map.set(e.device_id, g = {id: e.device_id, plain: [], latency: []});
      const k = e.translation_key, d = domain(id);
      if (KEY[k]) g[KEY[k]] = id;
      else if (k === 'wan_latency') g.latency.push(id);
      else if (d === 'update' && !k) g.update = id;
      else if (d === 'device_tracker') g.tracker = id;
      else if (d === 'sensor' && !k) g.plain.push(id);                 // uptime and temperature have no key, only a device class
      if (PROOF.includes(k) || g.update) g.net = true;
      if (k === 'wlan_clients' || k === 'wlan_control') g.wlan = true;
    }
    Object.assign(IX, {e: h.entities, d: h.devices, map});
    return map;
  }
  const idsOf = g => [g.state, g.cpu, g.ram, g.update, g.tracker, g.clients, g.toggle, ...g.plain, ...g.latency].filter(Boolean);
  const byClass = (h, g, ...dc) => g.plain.find(id => dc.includes(h.states[id]?.attributes?.device_class));

  // the kind of a device: Home Assistant doesn't say it, but UniFi's model codes and product names do
  function kindOf(h, g) {
    const d = h.devices?.[g.id] || {}, m = String(d.model || '').toUpperCase().replace(/[\s_-]/g, ''), n = String(d.name || '').toUpperCase();
    if (g.latency.length) return 'gateway';
    for (const x of [m, n.replace(/[\s_-]/g, '')]) {
      if (/^(UDM|UDR|UDW|UCG|UXG|UX|USG|UGW|EFG)/.test(x)) return 'gateway';
      if (/^(USPPDU|USPRPS|USPED|UP\d|USPPLUG|USPSTRIP|UPS)/.test(x)) return 'power';
      if (/^(USW|US\d|USL|USC|USM|USF|USP|USX|USA|ECS|S\d{2})/.test(x)) return 'switch';
      if (/^(UAP|UAL|UAE|UAI|UAC|U[2-9]|E7|UWB|BZ|UKPW|UFLHD|UHDIW|UDB|P2N)/.test(x)) return 'ap';
    }
    return 'other';
  }
  const KIND_ICON = {gateway: 'mdi:router-network', switch: 'mdi:switch', ap: 'mdi:access-point', power: 'mdi:power-socket', other: 'mdi:server-network'};
  const KINDS = Object.keys(KIND_ICON);
  const nameOf = (h, id) => { const d = h.devices?.[id]; return d?.name_by_user || d?.name || ''; };

  // the devices of a card, in order: the configured ones, else all of them, gateways first
  function findDevices(h, list) {
    const map = network(h);
    const make = (g, own = {}) => {
      const kind = kindOf(h, g), full = nameOf(h, g.id) || g.id, place = /^(.+?)\s*\(([^()]+)\)$/.exec(full);        // "Switch 24 (Rack)"
      return {...g, kind, name: own.name ?? (place ? place[1] : full), secondary: own.secondary ?? (place ? place[2] : null), icon: own.icon || KIND_ICON[kind],
        up: byClass(h, g, 'uptime', 'timestamp'), temp: byClass(h, g, 'temperature')};
    };
    if (list) return resolve(h, map, list, g => g.net, make);
    return {items: [...map.values()].filter(g => g.net).map(g => make(g))
      .sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.name.localeCompare(b.name) || String(a.secondary).localeCompare(String(b.secondary))), lost: []};
  }
  function findWlans(h, list) {
    const map = network(h);
    const make = (g, own = {}) => ({...g, name: own.name ?? (nameOf(h, g.id) || g.id), color: own.color || null, may: !!own.toggle, need: !!own.required, ask: own.confirmation});
    if (list) return resolve(h, map, list, g => g.wlan, make);
    return {items: [...map.values()].filter(g => g.wlan).map(g => make(g)).sort((a, b) => a.name.localeCompare(b.name)), lost: []};
  }
  function resolve(h, map, list, fits, make) {
    const items = [], lost = [];
    for (const own of list) {
      const g = map.get(own.device.includes('.') ? h.entities?.[own.device]?.device_id : own.device);
      if (g && fits(g)) items.push(make(g, own)); else lost.push(own.device);
    }
    return {items, lost};
  }
  // internet latency, measured by the gateway: [{id, name}]
  function findLatency(h, list) {
    if (list) return list.map(x => ({id: x.entity, name: x.name ?? latencyName(h, x.entity)}));
    return [...network(h).values()].flatMap(g => g.latency).map(id => ({id, name: latencyName(h, id)}))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, {numeric: true}));
  }
  // "Gateway Cloudflare WAN latency" -> "Cloudflare"; the second line keeps its number: "Cloudflare WAN2"
  function latencyName(h, id) {
    let n = h.states[id]?.attributes?.friendly_name || id;
    const dev = nameOf(h, h.entities?.[id]?.device_id);
    if (dev && n.startsWith(`${dev} `)) n = n.slice(dev.length + 1);
    const m = /^(.+?)\s+(WAN\d*)\b/i.exec(n);
    return m ? (/\d/.test(m[2]) ? `${m[1]} ${m[2]}` : m[1]) : n;
  }

  // how a device is right now. st: 'ok', 'busy' (starting, updating, ...) or 'off'
  const BUSY = ['adopting', 'pending', 'provisioning', 'upgrading', 'deleting', 'firmware_mismatch'];
  function now(h, d) {
    const S = id => (id ? h.states[id] : undefined), s = S(d.state), t = S(d.tracker);
    const v = !gone(s) ? s.state : null;
    const st = d.state ? (v === 'connected' ? 'ok' : BUSY.includes(v) ? 'busy' : 'off')
      : d.tracker ? (t?.state === 'home' ? 'ok' : 'off')                                  // the state sensor can be disabled
      : idsOf(d).some(id => !gone(h.states[id])) ? 'ok' : 'off';
    const word = st === 'ok' ? '' : st === 'off' && (!v || v === 'disconnected') ? tr(langOf(h), 'offline') : h.formatEntityState ? h.formatEntityState(s) : v || tr(langOf(h), 'offline');
    const live = st !== 'off', ts = S(d.temp);
    return {st, word, cpu: live ? numOf(S(d.cpu)) : null, ram: live ? numOf(S(d.ram)) : null, temp: live ? numOf(ts) : null, unit: ts?.attributes?.unit_of_measurement || '°C',
      up: live && !gone(S(d.up)) ? S(d.up).state : null, update: S(d.update)?.state === 'on', main: d.state || d.tracker || idsOf(d)[0]};
  }
  // memory: 85 % is a normal day for a small switch, so it counts as high only above 90 %
  const LIMIT = {cpu: [70, 90], ram: [90, 97]};
  const level = (v, [warn, bad]) => (v === null ? '' : v >= bad ? 'bad' : v >= warn ? 'warn' : '');

  // ---- shared look -------------------------------------------------------------------------------------------
  const mix = p => `color-mix(in srgb, var(--primary-text-color, #fff) ${p}%, transparent)`;
  const LINE = `1px solid ${mix(15)}`;
  const LABEL = `font-size:11px; font-weight:700; letter-spacing:.1em; line-height:13px; text-transform:uppercase; color:${mix(78)};`;
  const BASE_CSS = `
:host { display:block; height:100%; container-type:inline-size; }
ha-card { display:flex; flex-direction:column; height:100%; box-sizing:border-box; padding:14px 16px; line-height:normal; -webkit-backdrop-filter:var(--ha-card-backdrop-filter, none); backdrop-filter:var(--ha-card-backdrop-filter, none); }
ha-card.in-box { padding-top:10px; }   /* the header is the box's */
[data-e], [data-t] { cursor:pointer; }
[role=button]:focus-visible, [role=switch]:focus-visible { outline:2px solid var(--primary-color, #03a9f4); outline-offset:1px; border-radius:4px; }
.hdr { display:flex; align-items:center; gap:10px; margin-bottom:10px; min-height:32px; }
.hdr > ha-icon { flex:none; display:flex; --mdc-icon-size:22px; color:var(--secondary-text-color); }
.hdr .t { flex:1 0 auto; max-width:75%; font-size:18px; color:var(--primary-text-color); }
.hdr .m { flex:0 1 auto; margin-left:auto; min-width:0; font-size:12px; color:var(--secondary-text-color); text-align:right; }
.gone { font-size:12px; color:${AMBER}; margin:0 0 8px; }
.none { font-size:13px; color:var(--secondary-text-color); }
.lb { position:relative; ${LABEL} }
.lb::after { content:''; position:absolute; left:0; right:0; bottom:-3px; border-top:${LINE}; }
.r { text-align:right; }
@media (hover:hover) { .ro[data-e]:hover { background:${mix(4)}; } .up[data-e]:hover { filter:brightness(1.3); } .hdr .m[data-t]:hover, .hdr .m[data-t]:hover * { color:var(--primary-text-color) !important; } }
`;
  const BAR_CSS = `
.br { font-size:11px; color:var(--secondary-text-color); font-variant-numeric:tabular-nums; }
.br i { display:flex; height:5px; border-radius:3px; background:${mix(8)}; margin-top:3px; overflow:hidden; }
.br i b { flex:none; height:100%; } .br i b:last-child { border-radius:0 3px 3px 0; }
`;

  class BaseCard extends HTMLElement {
    constructor() {
      super();
      this.attachShadow({mode: 'open'});
      this._timer = null;
      const act = ev => {
        if (ev.type === 'keydown' && ev.key !== 'Enter' && ev.key !== ' ') return;
        const t = ev.target.closest?.('[data-e], [data-t]');
        if (!t) return;
        ev.stopPropagation(); ev.preventDefault();
        if (t.dataset.e) this.dispatchEvent(new CustomEvent('hass-more-info', {bubbles: true, composed: true, detail: {entityId: t.dataset.e}}));
        else this._action(this._tap(t.dataset.t));
      };
      this.shadowRoot.addEventListener('click', act);
      this.shadowRoot.addEventListener('keydown', act);
    }
    // Home Assistant's own way to run an action: it asks for a confirmation and vibrates where configured
    _action(config) { if (config) this.dispatchEvent(new CustomEvent('hass-action', {bubbles: true, composed: true, detail: {action: 'tap', config}})); }
    _tap() { return {tap_action: this._cfg.tap}; }

    setConfig(c) {
      c = c || {};
      this._cfg = {title: c.title === false ? false : c.title != null ? String(c.title) : null, icon: str(c.icon), tap: c.tap_action && c.tap_action.action !== 'none' ? c.tap_action : null, ...this._own(c)};
      this._seen = this._reg = null;
      if (this._hass) this.hass = this._hass;
    }
    set hass(hass) {
      this._hass = hass;
      const h = hass;
      if (!this._cfg || !h) return;
      // HA hands over a new hass with every state change of the house: draw only when something shown here is new
      const seen = [this._cfg, h.locale, h.language, h.entities, h.devices, ...this._watch(h).map(id => h.states[id])];
      if (this._seen && seen.length === this._seen.length && seen.every((x, i) => x === this._seen[i])) return;
      this._seen = seen;
      this._render();
    }
    get hass() { return this._hass; }
    connectedCallback() { this._arm(); this._render(); }
    disconnectedCallback() { clearTimeout(this._timer); this._timer = null; }
    // draw again at every full minute: the uptimes move on
    _arm() {
      clearTimeout(this._timer);
      this._timer = setTimeout(() => { if (!this.isConnected) return; if (!document.hidden) this._render(); this._arm(); }, 6e4 - Date.now() % 6e4 + 20);
    }
    _render() {
      if (!this._cfg || !this._hass || !this.isConnected) return;
      const root = this.shadowRoot;
      if (!root.firstChild) root.innerHTML = `<style>${BASE_CSS}${this.constructor.CSS}</style><ha-card></ha-card>`;
      const t = document.createElement('template');
      t.innerHTML = this._html(this._hass, langOf(this._hass));
      morph(root.querySelector('ha-card'), t.content);
    }

    // the header: icon, title and a short text [{text, color}] that leads where tap_action says. Inside a box with a header of
    // its own (custom:dash-stack, https://github.com/Cataclysm/dash-popup) the box shows it: it answers the event with
    // preventDefault(). Without a box nobody answers, and the card draws it itself
    _header(title, icon, parts) {
      const c = this._cfg, own = c.title === false, name = c.title ?? title, tap = c.tap;
      parts = parts.filter(Boolean).flatMap((p, i) => (i ? [{text: ' · '}, p] : [p]));
      icon = c.icon || icon;
      const boxed = !this.dispatchEvent(new CustomEvent('dash-header', {bubbles: true, composed: true, cancelable: true, detail: {
        ...(own ? {} : {name, icon}), ...(tap ? {items: [{text: parts, tap_action: tap}]} : {text: parts})}}));
      this.shadowRoot.querySelector('ha-card').classList.toggle('in-box', boxed);
      if (boxed || (own && !parts.length)) return '';
      const text = parts.map(p => (p.color ? `<span style="color:${p.color}">${esc(p.text)}</span>` : esc(p.text))).join('');
      return `<div class="hdr">${own ? '<span class="t"></span>' : `<ha-icon icon="${esc(icon)}"></ha-icon><span class="t">${esc(name)}</span>`}`
        + `<span class="m"${tap && parts.length ? ' data-t="head" role="button" tabindex="0"' : ''}>${text}${tap && parts.length && tap.action === 'navigate' ? ' ›' : ''}</span></div>`;
    }
    _lost(ids) { return ids.length ? `<div class="gone">${esc(tr(langOf(this._hass), 'missing', {id: ids.join(', ')}))}</div>` : ''; }
    getGridOptions() { return {columns: 12, min_columns: 6}; }
  }
  const failFor = tag => (key, vars) => { throw new Error(`${tag}: ${tr(uiLang(), key, vars)}`); };
  // `devices` and `wlans`: a list of device ids, entity ids or maps with "device"
  function listOf(c, k, fail) {
    if (c[k] == null) return null;
    if (!Array.isArray(c[k])) fail('cfgList', {k});
    const list = c[k].map((x, i) => {
      const o = typeof x === 'string' ? {device: x} : x || {}, device = str(o.device);
      if (!device) fail('cfgItem', {k, i: i + 1});
      return {...o, device: device.trim(), name: o.name != null ? String(o.name) : undefined, secondary: o.secondary != null ? String(o.secondary) : undefined, icon: str(o.icon), color: safeColor(o.color)};
    });
    return list.length ? list : null;
  }
  const DATA = (id, extra = '') => (id ? ` data-e="${esc(id)}" role="button" tabindex="0"${extra}` : '');
  const updates = (lang, n) => n && {text: n === 1 ? tr(lang, 'update1') : tr(lang, 'updateN', {n}), color: BLUE};

  // ==== overview ==============================================================================================
  class UnifiStatusCard extends BaseCard {
    static CSS = `
.ud { display:grid; grid-template-columns:18px minmax(0,1fr) 46px 46px 58px; align-items:center; column-gap:7px; height:24px; font-size:13px; color:var(--secondary-text-color); border-radius:6px; }
.ud > ha-icon { --mdc-icon-size:16px; width:16px; height:16px; display:flex; color:var(--success-color, #66bb6a); }
.ud.off > ha-icon, .ud.off .w { color:${RED}; } .ud.busy > ha-icon, .ud.busy .w { color:${AMBER}; }
.ud .n { display:flex; align-items:center; min-width:0; color:var(--primary-text-color); }
.ud .n span { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ud .n small { font-size:11px; color:var(--secondary-text-color); margin-left:5px; }
.ud .n ha-icon { flex:none; --mdc-icon-size:13px; display:flex; color:${BLUE}; margin-left:4px; }
.ud .v { text-align:right; color:var(--primary-text-color); font-variant-numeric:tabular-nums; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.ud .w { grid-column:3 / -1; }
.ud .v.warn { color:${AMBER}; } .ud .v.bad { color:${RED}; }
.ud.lb { height:16px; ${LABEL} } .ud.lb > * { overflow:hidden; text-overflow:clip; white-space:nowrap; }
.sub { display:flex; align-items:center; gap:8px; margin:8px 0 2px; ${LABEL} }
.sub::after { content:''; flex:1; border-top:${LINE}; }
.li { display:grid; grid-template-columns:18px minmax(0,1fr) auto; align-items:center; column-gap:7px; height:22px; font-size:13px; color:var(--secondary-text-color); border-radius:6px; }
.li ha-icon { --mdc-icon-size:16px; width:16px; height:16px; display:flex; }
.li .x { white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.li .v { white-space:nowrap; color:var(--primary-text-color); font-variant-numeric:tabular-nums; }
.li.ok ha-icon { color:var(--success-color, #66bb6a); } .li.on ha-icon { color:var(--unifi-status-wifi-color, var(--dash-on, #7fd1ff)); }
.li.warn ha-icon, .li.warn .v { color:${AMBER}; } .li.bad ha-icon, .li.bad .v { color:${RED}; }
.l3 { display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); column-gap:14px; }
@container (max-width:339px) { .l3 { grid-template-columns:minmax(0,1fr); } .ud .n small { display:none; } }
`;
    _own(c) {
      const fail = failFor(STATUS), number = (k, d) => { const v = c[k] ?? d; if (typeof v !== 'number' || !(v >= 1 && v <= 1e4)) fail('cfgNum', {k, a: 1, b: 10000}); return v; };
      if (c.latency != null && !Array.isArray(c.latency)) fail('cfgList', {k: 'latency'});
      const latency = c.latency?.length ? c.latency.map((x, i) => {
        const o = typeof x === 'string' ? {entity: x} : x || {};
        if (!str(o.entity)) fail('cfgLat', {i: i + 1});
        return {entity: o.entity.trim(), name: o.name != null ? String(o.name) : undefined};
      }) : null;
      return {devices: listOf(c, 'devices', fail), wlans: listOf(c, 'wlans', fail), latency, warn: number('latency_warning', 60), bad: number('latency_critical', 150),
        showDevices: c.show_devices !== false, showWlans: c.show_wlans !== false, showLatency: c.show_latency !== false};
    }
    _find(h) {
      if (this._reg && this._reg[0] === h.entities && this._reg[1] === h.devices) return this._net;
      const c = this._cfg, none = {items: [], lost: []};
      this._reg = [h.entities, h.devices];
      return this._net = {d: c.showDevices ? findDevices(h, c.devices) : none, w: c.showWlans ? findWlans(h, c.wlans) : none, l: c.showLatency ? findLatency(h, c.latency) : []};
    }
    _watch(h) { const n = this._find(h); return [...n.d.items.flatMap(idsOf), ...n.w.items.flatMap(idsOf), ...n.l.map(x => x.id)]; }

    _html(h, lang) {
      this._reg = null;                                         // names and device classes come from the states, which can arrive later
      const c = this._cfg, T = (k, v) => tr(lang, k, v), {d, w, l} = this._find(h), D = d.items.map(x => ({...x, now: now(h, x)}));
      const ok = D.filter(x => x.now.st === 'ok').length, off = D.some(x => x.now.st === 'off');
      const hot = D.filter(x => x.now.temp !== null).sort((a, b) => b.now.temp - a.now.temp)[0];
      const head = this._header(T('status'), 'mdi:lan', [
        D.length && {text: T('online', {n: ok, m: D.length}), ...(ok === D.length ? {} : {color: off ? RED : AMBER})},
        updates(lang, D.filter(x => x.now.update).length),
        hot && {text: `${T(hot.kind)} ${fmtNum(h, hot.now.temp)}\u00a0${hot.now.unit}`}]);
      const pc = (v, lim) => `<span class="v ${level(v, lim)}">${v === null ? '–' : `${fmtNum(h, v)} %`}</span>`;
      const rows = D.map(x => `<div class="ud ro ${x.now.st}"${DATA(x.now.main)}><ha-icon icon="${esc(x.icon)}"></ha-icon>`
        + `<span class="n"><span>${esc(x.name)}<small>${esc(x.secondary || T(x.kind))}</small></span>${x.now.update ? `<ha-icon icon="mdi:arrow-up-circle" title="${esc(T('firmware'))}"></ha-icon>` : ''}</span>`
        + (x.now.st === 'ok' ? `${pc(x.now.cpu, LIMIT.cpu)}${pc(x.now.ram, LIMIT.ram)}<span class="v">${x.now.up ? uptime(lang, x.now.up) : '–'}</span>` : `<span class="v w">${esc(x.now.word)}</span>`) + '</div>').join('');
      const line = (cls, icon, name, v, id) => `<div class="li ro ${cls}"${DATA(id)}><ha-icon icon="${icon}"></ha-icon><span class="x">${esc(name)}</span><span class="v">${esc(v)}</span></div>`;
      const wl = w.items.map(x => { const s = wlanNow(h, x);
        return line(s.on ? 'on' : x.need ? 'bad' : '', s.on ? 'mdi:wifi' : s.on === false ? 'mdi:wifi-off' : 'mdi:wifi-alert', x.name, s.on === false ? T('off') : s.n === null ? '–' : fmtNum(h, s.n), x.toggle || x.clients); }).join('');
      const lat = l.map(x => { const s = h.states[x.id], v = numOf(s);
        return line(v === null || v > c.bad ? 'bad' : v > c.warn ? 'warn' : 'ok', 'mdi:timer-outline', x.name, v === null ? '–' : `${fmtNum(h, v)} ${s.attributes.unit_of_measurement || 'ms'}`, x.id); }).join('');
      const sub = (k, first) => `<div class="sub"${first ? ' style="margin-top:0"' : ''}>${esc(T(k))}</div>`;
      if (!rows && !wl && !lat) return `${head}${this._lost([...d.lost, ...w.lost])}<div class="none">${esc(T('noDevices'))}</div>`;
      return `${head}${this._lost([...d.lost, ...w.lost])}`
        + (rows ? `<div class="ud lb"><span></span><span>${esc(T('device'))}</span><span class="r">${T('cpu')}</span><span class="r">${T('ram')}</span><span class="r">${esc(T('up'))}</span></div>${rows}` : '')
        + (wl ? sub('wlanClients', !rows) + wl : '') + (lat ? `${sub('latency', !rows && !wl)}<div class="l3">${lat}</div>` : '');
    }
    getCardSize() { const n = this._net; return n ? 2 + Math.ceil((n.d.items.length + n.w.items.length + n.l.length / 3) / 2) : 7; }
    static getStubConfig() { return {type: `custom:${STATUS}`}; }
    static getConfigForm() {
      return {schema: [...FORM, DEVICE_FORM, WLAN_FORM(false),
        {name: 'latency_warning', default: 60, selector: {number: {min: 1, max: 1e4, mode: 'box', unit_of_measurement: 'ms'}}}, {name: 'latency_critical', default: 150, selector: {number: {min: 1, max: 1e4, mode: 'box', unit_of_measurement: 'ms'}}},
        ...['show_devices', 'show_wlans', 'show_latency'].map(name => ({name, default: true, selector: {boolean: {}}}))]};
    }
  }
  // on: true, false or null (unknown); n: clients
  function wlanNow(h, w) {
    const s = w.toggle ? h.states[w.toggle] : undefined, n = numOf(h.states[w.clients]);
    return {on: !w.toggle ? (n === null ? null : true) : gone(s) ? null : s.state === 'on', n};
  }

  // ==== devices ===============================================================================================
  class UnifiDevicesCard extends BaseCard {
    static CSS = `${BAR_CSS}
.dv, .cl { display:grid; grid-template-columns:30px minmax(0,1.3fr) minmax(0,1fr) minmax(0,1fr) 60px 78px; align-items:center; column-gap:12px; padding:7px 4px; font-size:13px; }
.cl { padding:0 4px 4px; ${LABEL} } .cl > * { white-space:nowrap; }
.dv + .dv { border-top:${LINE}; }
.dv > ha-icon { display:flex; --mdc-icon-size:22px; color:var(--success-color, #66bb6a); } .dv.off > ha-icon, .dv.off .w { color:${RED}; } .dv.busy > ha-icon, .dv.busy .w { color:${AMBER}; }
.n { min-width:0; } .n b { display:block; font-weight:500; color:var(--primary-text-color); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; }
.n span { font-size:11px; color:var(--secondary-text-color); }
.r { white-space:nowrap; } .dv .r { font-size:12px; color:var(--secondary-text-color); font-variant-numeric:tabular-nums; }
.up { font-size:11px; padding:2px 7px; border-radius:999px; background:color-mix(in srgb, ${AMBER} 18%, transparent); color:${AMBER}; }
@container (max-width:599px) { .dv, .cl { grid-template-columns:26px minmax(0,1fr) 44px 78px; } .bar { display:none; } }
`;
    _own(c) { return {devices: listOf(c, 'devices', failFor(DEVICES))}; }
    _find(h) {
      if (!this._reg || this._reg[0] !== h.entities || this._reg[1] !== h.devices) { this._reg = [h.entities, h.devices]; this._net = findDevices(h, this._cfg.devices); }
      return this._net;
    }
    _watch(h) { return this._find(h).items.flatMap(idsOf); }
    _html(h, lang) {
      this._reg = null;
      const T = (k, v) => tr(lang, k, v), {items, lost} = this._find(h), D = items.map(x => ({...x, now: now(h, x)}));
      const off = D.filter(x => x.now.st === 'off').length, busy = D.filter(x => x.now.st === 'busy').length;
      const head = this._header(T('devices'), 'mdi:lan', !D.length ? [] : [off && {text: T('nOffline', {n: off}), color: RED}, busy && {text: T('nBusy', {n: busy}), color: AMBER},
        !off && !busy && {text: T('allOnline')}, updates(lang, D.filter(x => x.now.update).length)]);
      if (!D.length) return `${head}${this._lost(lost)}<div class="none">${esc(T('noDevices'))}</div>`;
      const bar = (v, k) => `<div class="br bar">${T(k)} ${v === null ? '–' : `${fmtNum(h, v)} %`}<i><b style="width:${Math.max(0, Math.min(100, v || 0))}%;background:${{bad: RED, warn: AMBER, '': 'var(--success-color, #66bb6a)'}[level(v, LIMIT[k])]}"></b></i></div>`;
      const rows = D.map(({now: n, ...x}) => `<div class="dv ro ${n.st}"${DATA(n.main)}><ha-icon icon="${esc(x.icon)}"></ha-icon>`
        + `<div class="n"><b>${esc(x.name)}</b><span>${esc([x.kind === 'other' ? '' : T(x.kind), x.secondary].filter((s, i, a) => s && a.indexOf(s) === i).join(' · '))}${n.word ? `${x.kind === 'other' && !x.secondary ? '' : ' · '}<span class="w">${esc(n.word)}</span>` : ''}</span></div>`
        + `${bar(n.cpu, 'cpu')}${bar(n.ram, 'ram')}<div class="r">${n.temp !== null ? `${fmtNum(h, n.temp)} ${esc(n.unit)}` : ''}</div>`
        + `<div class="r">${n.update ? `<span class="up"${DATA(x.update, ` title="${esc(T('firmware'))}"`)}>${esc(T('update'))}</span>` : n.up ? uptime(lang, n.up) : '–'}</div></div>`).join('');
      return `${head}${this._lost(lost)}<div class="cl lb"><span></span><span>${esc(T('device'))}</span><span class="bar">${T('cpu')}</span><span class="bar">${T('ram')}</span><span class="r">${esc(T('temp'))}</span><span class="r">${esc(T('upLong'))}</span></div>${rows}`;
    }
    getCardSize() { return 2 + (this._net?.items.length ?? 4); }
    getGridOptions() { return {columns: 'full', min_columns: 6}; }
    static getStubConfig() { return {type: `custom:${DEVICES}`}; }
    static getConfigForm() { return {schema: [...FORM, DEVICE_FORM]}; }
  }

  // ==== Wi-Fi networks ========================================================================================
  const COLORS = ['#7fd1ff', '#b388ff', '#ffd54f', '#66bb6a', '#ff8a65', '#4db6ac', '#f06292', '#90a4ae'];
  class UnifiWlansCard extends BaseCard {
    static CSS = `${BAR_CSS}
.fig { display:flex; align-items:center; justify-content:space-between; gap:16px; margin:2px 0 10px; }
.fig ha-icon { display:flex; --mdc-icon-size:40px; color:var(--success-color, #66bb6a); } .fig.bad ha-icon { color:${RED}; } .fig.na ha-icon { color:var(--secondary-text-color); }
.g { font-size:40px; font-weight:300; line-height:1; color:var(--primary-text-color); font-variant-numeric:tabular-nums; } .g small { font-size:14px; color:var(--secondary-text-color); margin-left:2px; }
.l { font-size:11px; color:var(--secondary-text-color); }
.wr { margin-top:8px; flex:1; display:flex; flex-direction:column; justify-content:space-around; }   /* beside a taller card the rows spread */
.wl { display:grid; grid-template-columns:minmax(0,1fr) auto auto; align-items:center; column-gap:10px; padding:5px 4px; font-size:13px; color:var(--primary-text-color); }
.wl + .wl { border-top:${LINE}; }
.nm { display:flex; align-items:center; gap:8px; } .nm span { min-width:0; overflow-wrap:anywhere; } .dot { flex:none; width:8px; height:8px; border-radius:50%; }
.k { font-size:18px; font-weight:300; font-variant-numeric:tabular-nums; } .k small { font-size:11px; color:var(--secondary-text-color); margin-left:3px; }
.pill { font-size:11px; color:var(--secondary-text-color); } .pill.bad { color:${RED}; }
.tgl { font-size:12px; padding:5px 11px; border-radius:999px; background:${mix(6)}; color:var(--secondary-text-color); }
.tgl.on { background:color-mix(in srgb, var(--success-color, #66bb6a) 18%, transparent); color:color-mix(in srgb, var(--success-color, #66bb6a) 60%, var(--primary-text-color, #fff)); }
`;
    _own(c) { return {wlans: listOf(c, 'wlans', failFor(WLANS))}; }
    _find(h) {
      if (!this._reg || this._reg[0] !== h.entities || this._reg[1] !== h.devices) { this._reg = [h.entities, h.devices]; this._net = findWlans(h, this._cfg.wlans); }
      return this._net;
    }
    _watch(h) { return this._find(h).items.flatMap(idsOf); }
    _tap(what) {
      if (what === 'head') return super._tap();
      const w = this._net.items.find(x => x.toggle === what), on = w && this._hass.states[what]?.state === 'on';
      return w?.may ? {entity: what, tap_action: {action: 'perform-action', perform_action: `switch.turn_${on ? 'off' : 'on'}`, target: {entity_id: what}, ...(w.ask ? {confirmation: w.ask} : {})}} : null;
    }
    _html(h, lang) {
      const T = (k, v) => tr(lang, k, v), {items, lost} = this._find(h);
      const W = items.map((x, i) => ({...x, ...wlanNow(h, x), c: x.color || COLORS[i % COLORS.length]}));
      const head = this._header(T('wlans'), 'mdi:wifi', W.length ? [{text: T('active', {n: W.filter(w => w.on).length, m: W.length})}] : []);
      if (!W.length) return `${head}${this._lost(lost)}<div class="none">${esc(T('noWlans'))}</div>`;
      const known = W.some(w => w.n !== null), sum = W.reduce((a, w) => a + (w.n || 0), 0), down = W.some(w => w.need && !w.on), live = W.some(w => w.on);
      const word = on => (on === null ? '–' : T(on ? 'on' : 'off'));
      const guests = W.filter(w => w.may && /guest|gast|invit|visit|ospit|besök/i.test(w.name)).map(w => T('guest', {s: word(w.on)}));
      const rows = W.map(w => `<div class="wl ro"${DATA(w.clients || w.toggle)}><span class="nm"><i class="dot" style="background:${w.c}"></i><span>${esc(w.name)}</span></span>`
        + `<span class="k">${w.n === null ? '–' : fmtNum(h, w.n)}<small>${esc(T('clients'))}</small></span>`
        + (w.may && w.toggle && w.on !== null
          ? `<span class="tgl${w.on ? ' on' : ''}" data-t="${esc(w.toggle)}" role="switch" aria-checked="${w.on}" tabindex="0" title="${esc(T(w.on ? 'turnOff' : 'turnOn', {n: w.name}))}">${esc(word(w.on))}</span>`
          : `<span class="pill${w.need && !w.on ? ' bad' : ''}">${esc(w.on ? T('live') : word(w.on))}</span>`) + '</div>').join('');
      return `${head}${this._lost(lost)}<div class="fig ${down ? 'bad' : live ? '' : 'na'}"><ha-icon icon="mdi:wifi${down ? '-alert' : live ? '' : '-off'}"></ha-icon>`
        + `<div class="r"><div class="g">${known ? fmtNum(h, sum) : '–'}<small>${esc(T('clients'))}</small></div><div class="l">${esc(guests.join(' · ') || (live ? T('connected') : ''))}</div></div></div>`
        + `<div class="br">${esc(T('share'))}<i>${W.filter(w => w.n).map(w => `<b style="width:${(100 * w.n / sum).toFixed(2)}%;background:${w.c}"></b>`).join('')}</i></div><div class="wr">${rows}</div>`;
    }
    getCardSize() { return 3 + Math.ceil((this._net?.items.length ?? 3) * .7); }
    static getStubConfig() { return {type: `custom:${WLANS}`}; }
    static getConfigForm() { return {schema: [...FORM, WLAN_FORM(true)]}; }
  }

  // ---- visual editor -----------------------------------------------------------------------------------------
  const FORM = [{name: 'title', selector: {text: {}}}, {name: 'icon', selector: {icon: {}}}, {name: 'tap_action', selector: {ui_action: {}}}];
  const LIST = (name, fields) => ({name, selector: {object: {multiple: true, label_field: 'name', description_field: 'device', fields}}});
  const DEVICE = {label: 'Device', required: true, selector: {device: {integration: 'unifi'}}};
  const DEVICE_FORM = LIST('devices', {device: DEVICE, name: {label: 'Name', selector: {text: {}}}, secondary: {label: 'Second text', selector: {text: {}}}, icon: {label: 'Icon', selector: {icon: {}}}});
  const WLAN_FORM = full => LIST('wlans', {device: DEVICE, name: {label: 'Name', selector: {text: {}}}, required: {label: 'Red when off', selector: {boolean: {}}},
    ...(full ? {toggle: {label: 'Can be switched here', selector: {boolean: {}}}, color: {label: 'Colour', selector: {text: {}}}} : {})});

  window.customCards = window.customCards || [];
  for (const [type, cls, name, description] of [
    [STATUS, UnifiStatusCard, 'UniFi Status Card', 'UniFi devices, clients per Wi-Fi network and internet latency at a glance.'],
    [DEVICES, UnifiDevicesCard, 'UniFi Devices Card', 'UniFi devices with load, temperature, uptime and updates.'],
    [WLANS, UnifiWlansCard, 'UniFi Wi-Fi Card', 'Wi-Fi networks with their clients, and switches for guest networks.']]) {
    if (!customElements.get(type)) customElements.define(type, cls);
    if (!window.customCards.some(c => c.type === type)) window.customCards.push({type, name, description, preview: true, documentationURL: REPO});
  }
  window.UnifiStatusCards = {VERSION, TEXT, kindOf, uptime, latencyName};      // exported for the tests
  console.info(`%c UNIFI-STATUS-CARDS %c ${VERSION} `, 'background:#7fd1ff;color:#000;font-weight:700', 'background:#333;color:#fff');
})();
