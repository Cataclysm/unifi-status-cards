/*! UniFi Status Cards | MIT License | https://github.com/Cataclysm/unifi-status-cards */
// Three cards for Home Assistant dashboards, on top of Home Assistant's own UniFi Network integration:
//  - unifi-status-card:  the overview: every device in one line, clients per Wi-Fi network, internet latency
//  - unifi-devices-card: the devices with load bars, temperature, uptime and updates
//  - unifi-wlans-card:   the Wi-Fi networks with their share of the clients, and switches for those that may be switched
// The last two are made for a pop-up or a view behind the first. One file, no build step, no dependencies.
(() => {
  const VERSION = '1.1.0';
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
  const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v);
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

  // ==== visual editor: the kit ================================================================================
  // The same text in all cards of https://github.com/Cataclysm; change it in one, copy it to all.
  // It draws an option editor from a list of parts, with Home Assistant's own elements (ha-form and its selectors, ha-expansion-panel,
  // the card editors). A part is a field, {grid: fields}, {panel, icon, parts}, {list, …}, {object, parts}, {cards}, {badges} or {visibility}.
  const EditorKit = (() => {
    const isMap = v => !!v && typeof v === 'object' && !Array.isArray(v), same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
    const blank = v => v == null || v === '' || (Array.isArray(v) ? !v.length : isMap(v) && !Object.values(v).some(x => x !== undefined));
    const node = (tag, props = {}, ...children) => { const e = Object.assign(document.createElement(tag), props); e.append(...children); return e; };
    const without = (o, ...keys) => Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k)));

    // ---- fields: an option, the form fields that edit it (`form`), and the way from one to the other (`read`, `write`)
    const field = (key, selector, o = {}) => ({key, keep: o.keep, form: () => [{name: key, selector, ...o}], read: v => ({[key]: v}), write: f => f[key]});
    const F = {
      field,
      text: (key, o) => field(key, {text: {}}, o),
      texts: (key, o) => F.list(field(key, {text: {multiple: true}}, o)),
      icon: (key = 'icon', o) => field(key, {icon: {}}, o),
      bool: (key, on = false, o) => field(key, {boolean: {}}, {default: on, ...o}),
      number: (key, min, max, o = {}) => field(key, {number: {min, max, mode: 'box', step: o.step ?? 1, ...(o.unit ? {unit_of_measurement: o.unit} : {})}}, o),
      entity: (key, filter, o = {}) => field(key, {entity: {...(filter ? {filter} : {}), ...(o.multiple ? {multiple: true, reorder: true} : {})}}, o),
      entities: (key, filter, o) => F.list(F.entity(key, filter, {multiple: true, ...o})),
      color: (key = 'color', o = {}) => field(key, {ui_color: {...(o.extra ? {extra_options: o.extra} : {})}}, o),
      select: (key, options, o = {}) => field(key, {select: {mode: 'dropdown', options, ...(o.multiple ? {multiple: true} : {}), ...(o.custom ? {custom_value: true} : {})}}, o),
      // states of the entity in the same form
      states: (key, o) => F.list(field(key, {state: {multiple: true}}, {context: {filter_entity: 'entity', filter_attribute: 'attribute'}, ...o})),
      // one switch for one value of an option
      only: (key, value, label = key) => ({key, form: () => [{name: key, label, selector: {boolean: {}}}], read: v => ({[key]: v === value}), write: x => (x[key] ? value : undefined)}),
      action: (key = 'tap_action', o = {}) => field(key, {ui_action: o.preset ? {default_action: o.preset} : {}}, o),
      // an entity that goes under one of several keys, by its domain: {entity: 'sensor', calendar: 'calendar'}
      source: (label, keys, o = {}) => ({key: null, form: () => [{name: 'source', label, selector: {entity: {filter: Object.values(keys).map(domain => ({domain}))}}, ...o}], read: (_, all) => ({source: Object.keys(keys).map(k => all[k]).find(Boolean)}),
        apply: (x, all) => { const k = Object.keys(keys).find(k => x.source?.startsWith(`${keys[k]}.`)); return {...(k ? {[k]: x.source} : {}), ...without(all, ...Object.keys(keys))}; }}),
      // the header options most cards share: `title: false` hides title and icon
      head: (c, ...more) => ({panel: 'header', icon: 'mdi:page-layout-header', parts: [F.off(F.text('title'), 'show_title'), ...(c.title === false ? [] : [F.icon()]), ...more]}),
      // the question before an action runs; Home Assistant's action selector has no field for it
      confirm: (key = 'tap_action') => { const id = `${key}?`; return {key, form: v => (isMap(v) && v.action && v.action !== 'none' ? [{name: id, label: 'confirm', helper: 'h_confirm', selector: {text: {}}}] : []),
        read: v => ({[id]: isMap(v?.confirmation) ? v.confirmation.text : undefined}), write: (x, old) => (x[id] ? {...old, confirmation: {...(isMap(old.confirmation) ? old.confirmation : {}), text: x[id]}} : without(old, 'confirmation'))}; },
      // an option that takes one value or a list
      list: f => ({...f, read: v => f.read(v == null ? undefined : [].concat(v)), write: (x, old) => { const v = f.write(x, old); return Array.isArray(v) && v.length === 1 && typeof old === 'string' ? v[0] : v; }}),
      // two numbers, [low, high]; the second one follows while only one is given
      pair: (key, labels, o = {}) => { const [a, b] = [0, 1].map(i => `${key}${i}`); return {key, form: () => [{grid: [a, b].map((name, i) => ({name, label: labels[i], selector: {number: {mode: 'box', step: 'any', ...o}}}))}],
        read: v => ({[a]: v?.[0], [b]: v?.[1]}), write: x => (x[a] == null && x[b] == null ? undefined : [x[a] ?? x[b], x[b] ?? x[a]])}; },
      // an option that `false` (or another value) turns off: a switch in front of it
      off: (f, label, none = false) => { const on = `${f.key}?`; return {...f,
        form: v => [{name: on, label, selector: {boolean: {}}}, ...(v === none ? [] : f.form(v))], read: v => ({...f.read(v === none ? undefined : v), [on]: v !== none}), write: (x, old) => (x[on] ? f.write(x, old) : {exact: none})}; },
      // true or false, where true is "as if not set"
      flag: (key, label) => ({key, form: () => [{name: key, label: label || key, selector: {boolean: {}}}], read: v => ({[key]: v !== false}), write: x => (x[key] ? undefined : false)}),
      // a number or an entity: two fields, the one filled last counts
      either: (key, number, filter) => { const id = `${key}@`; return {key,
        form: () => [{grid: [{name: key, selector: {number: {min: 0, mode: 'box', step: 'any', ...number}}}, {name: id, label: `${key}_entity`, selector: {entity: filter ? {filter} : {}}}]}],
        read: v => (typeof v === 'string' && isNaN(v) ? {[id]: v} : {[key]: v == null ? undefined : +v}), write: (x, old) => (x[id] && (x[key] == null || typeof old !== 'string') ? x[id] : x[key])}; },
      // entity ids and patterns (`sensor.*_battery`, `/…/`): a picker and a list of texts
      patterns: (key, filter, helper = 'h_patterns') => { const more = `${key}*`, id = /^[a-z_]+\.[a-z0-9_]+$/; return {key,
        form: () => [{name: key, selector: {entity: {multiple: true, ...(filter ? {filter} : {})}}}, {name: more, label: `${key}_patterns`, helper, selector: {text: {multiple: true}}}],
        read: v => { const L = [].concat(v ?? []).map(String); return {[key]: L.filter(x => id.test(x)), [more]: L.filter(x => !id.test(x))}; }, write: x => [...(x[key] || []), ...(x[more] || []).filter(Boolean)]}; },
      // what no other field covers, as YAML
      rest: (label, ...known) => ({key: null, form: () => [{name: '*', label, selector: {object: {}}}], read: (_, all) => ({'*': without(all, ...known)}),
        apply: (x, all) => ({...Object.fromEntries(Object.entries(all).filter(([k]) => known.includes(k))), ...(isMap(x['*']) ? x['*'] : {})})}),
    };
    const flat = fields => fields.flatMap(f => f.grid || [f]);

    // ---- views: each has an element, update(part, value, set), and passes on Home Assistant's state
    const VIEWS = {
      fields(ed) {
        let fields, value, data, set;
        const el = node('ha-form', {computeLabel: s => s.label ?? '', computeHelper: s => s.helper});
        const labelled = s => (s.grid ? {type: 'grid', name: '', schema: s.grid.map(labelled)} : {...s, label: ed.t(s.label || s.name), helper: s.helper ? ed.t(s.helper) : ed.has(`h_${s.label || s.name}`) ? ed.t(`h_${s.label || s.name}`) : undefined});
        const names = f => f.form(value[f.key]).flatMap(s => s.grid || [s]).map(s => s.name);
        el.addEventListener('value-changed', ev => {
          ev.stopPropagation();
          const now = ev.detail.value; let out = {...value};
          for (const f of flat(fields)) {
            if (names(f).every(n => same(now[n], data[n]))) continue;
            if (f.apply) { out = f.apply(now, out); continue; }
            const v = f.write(now, value[f.key]), s = f.form(value[f.key])[0];
            // a switch or choice back at its default needs no line in the configuration
            if (isMap(v) && 'exact' in v) out[f.key] = v.exact;
            else if ((blank(v) && !f.keep) || (typeof v !== 'number' && v === s.default)) delete out[f.key]; else out[f.key] = v;
          }
          set(out);
        });
        return {el, hass: h => { el.hass = h; }, update(part, v, s) {
          fields = part.fields; value = v; set = s;
          data = Object.assign({}, ...flat(fields).map(f => f.read(v[f.key], v)));
          el.schema = fields.flatMap(f => (f.grid ? [{type: 'grid', name: '', schema: f.grid.flatMap(g => g.form(v[g.key])).map(labelled)}] : f.form(v[f.key]).map(labelled)));
          el.data = data; el.hass = ed.hass;
        }};
      },
      // a panel to unfold; what is in it is made when it opens
      panel(ed) {
        const box = node('div', {className: 'in'}), icon = node('ha-icon', {slot: 'leading-icon'}), el = node('ha-expansion-panel', {outlined: true}, icon, box);
        let inner, args;
        const fill = () => { inner ||= group(ed, box); inner.update(...args); };
        el.addEventListener('expanded-will-change', ev => { if (ev.target === el && ev.detail.expanded) fill(); });
        return {el, icon, hass: h => inner?.hass(h), update(part, value, set) {
          el.header = part.title ?? ed.t(part.panel); el.secondary = part.secondary || ''; icon.icon = part.icon; icon.hidden = !part.icon;
          args = [part.parts, value, set];
          if (part.open && !inner) { el.expanded = true; fill(); } else if (inner) fill();
        }};
      },
      // an option that holds options of its own
      object(ed) { const el = node('div', {className: 'in'}), inner = group(ed, el);
        return {el, hass: inner.hass, update(part, value, set) { inner.update(part.parts, isMap(value[part.object]) ? value[part.object] : {}, v => set(blank(v) ? without(value, part.object) : {...value, [part.object]: v})); }}; },
      // a list of entries, each a panel; also for maps ({id: options}), where `id` names the field with the key.
      // A new entry that is not complete yet (`need`) stays here and out of the configuration; `found`: incomplete ones that were in it already stay
      list(ed) {
        const label = node('div', {className: 'label'}), help = node('div', {className: 'help'}), rows = node('div', {className: 'rows'}), adder = node('div');
        const sort = node('ha-sortable', {handleSelector: '.handle', draggableSelector: '.row'}, rows), el = node('div', {className: 'list'}, label, help, sort, adder);
        let part, value, set, items = null, sent, panels = [], open = -1, add, found = new WeakSet();
        const wide = x => (isMap(x) ? x : {[part.main]: x}), narrow = x => (part.main && !part.id && isMap(x) && Object.keys(x).length === 1 && x[part.main] !== undefined ? x[part.main] : x);
        const load = v => (v == null ? (part.preset?.() ?? []) : part.id ? Object.entries(v).map(([k, o]) => ({[part.id]: k, ...(part.scalar ? {[part.scalar]: o} : o)})) : [].concat(v)).map(wide);
        const save = () => { const done = items.filter(x => !part.need || part.need(x) || found.has(x));
          return !part.id ? done.map(narrow) : Object.fromEntries(done.filter(x => !blank(x[part.id])).map(x => [x[part.id], part.scalar ? x[part.scalar] : without(x, part.id)])); };
        const commit = () => { const all = save(), old = value[part.list], single = !part.id && all.length === 1 && old != null && !Array.isArray(old), v = blank(all) && !part.keep ? undefined : single ? all[0] : all; sent = JSON.stringify(v); draw();
          if (!same(v, value[part.list])) set(v === undefined ? without(value, part.list) : {...value, [part.list]: v}); };
        const insert = x => { items = [...items, x]; open = items.length - 1; panels.forEach(p => { p.el.expanded = false; }); commit(); };
        sort.addEventListener('item-moved', ev => { ev.stopPropagation(); const {oldIndex, newIndex} = ev.detail, L = [...items]; L.splice(newIndex, 0, ...L.splice(oldIndex, 1)); items = L; reset(); commit(); });
        const reset = () => { panels = []; rows.replaceChildren(); open = -1; };
        function draw() {
          while (panels.length > items.length) panels.pop().row.remove();
          items.forEach((x, i) => {
            let p = panels[i];
            if (!p) {
              p = VIEWS.panel(ed);
              const drop = node('ha-icon-button', {slot: 'icons', label: ed.t('remove')}, node('ha-icon', {icon: 'mdi:delete'}));
              drop.addEventListener('click', ev => { ev.stopPropagation(); items = items.filter((_, k) => k !== i); reset(); commit(); });
              p.el.prepend(node('ha-icon', {slot: 'leading-icon', className: 'handle', icon: 'mdi:drag', title: ed.t('move')})); p.el.append(drop);
              p.row = node('div', {className: 'row'}, p.el);
              panels.push(p); rows.append(p.row);
            }
            p.update({title: part.title(x, ed.hass) || ed.t('new_entry'), secondary: part.secondary?.(x, ed.hass), icon: part.icon?.(x, ed.hass), parts: part.parts, open: i === open}, x, v => { if (found.has(x) && !part.need(v)) found.add(v); items = items.map((y, k) => (k === i ? v : y)); commit(); });
          });
          sort.disabled = items.length < 2 || !!part.id;
          rows.classList.toggle('fixed', sort.disabled);
        }
        return {el, hass: h => { for (const p of panels) p.hass(h); add?.hass(h); }, update(p, v, s) {
          part = p; value = v; set = s;
          label.textContent = ed.t(p.label || p.list); help.textContent = p.help ? ed.t(p.help) : ''; help.hidden = !p.help;
          const now = JSON.stringify(v[p.list]);
          if (!items || now !== sent || (now === undefined && p.preset && !items.length)) { const L = load(v[p.list]); if (items?.length !== L.length) reset(); items = L; sent = now; for (const x of L) if (part.need && !part.need(x)) found.add(x); }
          draw();
          if (p.types) { add ||= VIEWS.fields(ed); if (!add.el.isConnected) adder.replaceChildren(add.el); const pick = () => add.update({fields: [F.select('add', part.types, {label: part.add || 'add'})]}, {}, x => { if (x.add) { insert(part.make(x.add)); pick(); } }); pick(); }
          else if (!adder.firstChild) { const b = node('ha-button', {appearance: 'filled', size: 's'}, node('ha-icon', {slot: 'start', icon: 'mdi:plus'}), ed.t(p.add || 'add')); b.addEventListener('click', () => insert(part.make?.() ?? {})); adder.append(b); }
        }};
      },
      // cards in this card: Home Assistant's editor of the vertical stack. `single`: one card, which becomes a row when a second is added
      cards(ed) {
        const label = node('div', {className: 'label'}), el = node('div', {className: 'list'}, label);
        let part, value, set, stack;
        const cards = () => { const c = value[part.cards]; return part.single ? (c ? [c] : []) : c || []; };
        const feed = () => { if (!stack) return; stack.hass = ed.hass; stack.lovelace = ed.lovelace; if (!same(cards(), stack._shown)) { stack._shown = cards(); if (stack._selectedCard >= cards().length) stack._selectedCard = 0; stack.setConfig({type: 'vertical-stack', cards: cards()}); } };
        haEditor('vertical-stack', {cards: []}).then(e => { if (!e) return;
          stack = e; stack._schema = [];                           // without the stack's own title
          stack.addEventListener('config-changed', ev => { ev.stopPropagation(); const L = ev.detail.config.cards || [];
            if (same(L, cards())) return;
            stack._shown = part.single && L.length > 1 ? null : L;
            const v = !part.single ? L : L.length > 1 ? {type: 'horizontal-stack', cards: L} : L[0];
            set(v === undefined ? without(value, part.cards) : {...value, [part.cards]: v}); });
          el.append(stack); feed(); });
        return {el, hass: () => feed(), update(p, v, s) { part = p; value = v; set = s; label.textContent = ed.t(p.label || p.cards); feed(); }};
      },
      // the badges of Home Assistant's heading card
      badges(ed) {
        const label = node('div', {className: 'label'}), list = node('hui-heading-badges-editor'), el = node('div', {className: 'list'}, label, list);
        let part, value, set;
        const put = L => set(L.length ? {...value, [part.badges]: L} : without(value, part.badges));
        list.addEventListener('heading-badges-changed', ev => { ev.stopPropagation(); put(ev.detail.badges); });
        list.addEventListener('edit-heading-badge', ev => { ev.stopPropagation(); const i = ev.detail.index;
          el.dispatchEvent(new CustomEvent('edit-sub-element', {bubbles: true, composed: true, detail: {type: 'heading-badge', config: value[part.badges][i], saveConfig: c => put(value[part.badges].map((b, k) => (k === i ? c : b)))}})); });
        return {el, hass: h => { list.hass = h; }, update(p, v, s) { part = p; value = v; set = s; label.textContent = ed.t(p.label || p.badges); list.hass = ed.hass; if (!same(list.badges, v[p.badges] || [])) list.badges = v[p.badges] || []; }};
      },
      // conditions, as on any card
      visibility(ed) {
        const v = node('hui-card-visibility-editor'), el = node('div', {}, v);
        let set;
        v.addEventListener('value-changed', ev => { ev.stopPropagation(); set(ev.detail.value); });
        return {el, hass: h => { v.hass = h; }, update(p, x, s) { set = s; v.hass = ed.hass; v.config = x; }};
      },
    };
    const kindOf = p => ['panel', 'object', 'list', 'cards', 'badges', 'visibility'].find(k => p[k] !== undefined) || 'fields';
    // several parts below each other; fields that follow each other share a form
    function group(ed, box) {
      let views = [];
      return {hass: h => { for (const v of views) v.hass(h); }, update(parts, value, set) {
        const runs = [];
        for (const p of (typeof parts === 'function' ? parts(value) : parts).filter(Boolean)) {
          const kind = kindOf(p), last = runs[runs.length - 1];
          if (kind !== 'fields') runs.push({kind, id: `${kind}:${p[kind]}`, part: p}); else if (last?.kind === 'fields') last.part.fields.push(p); else runs.push({kind, id: 'fields', part: {fields: [p]}});
        }
        views = runs.map((r, i) => (views[i]?.id === r.id ? views[i] : Object.assign(VIEWS[r.kind](ed), {id: r.id})));
        runs.forEach((r, i) => { if (r.kind !== 'fields' && r.kind !== 'panel') views[i].el.dataset.option = r.kind === 'visibility' ? r.kind : r.part[r.kind]; });
        views.forEach((v, i) => { if (box.children[i] !== v.el) box.insertBefore(v.el, box.children[i] || null); });
        while (box.children.length > views.length) box.lastElementChild.remove();
        views.forEach((v, i) => v.update(runs[i].part, value, set));
      }};
    }

    // Home Assistant loads its editors when they are needed: ask a card of its own for its editor
    async function haEditor(type, config) {
      try { const h = await window.loadCardHelpers(); h.createCardElement({type, ...config}); await customElements.whenDefined(`hui-${type}-card`);
        return await customElements.get(`hui-${type}-card`).getConfigElement(); } catch (e) { return null; }
    }
    let ready, loaded = false;
    const load = () => (ready ||= haEditor('heading', {heading: ''}).then(() => { loaded = true; }));

    const TEXT = {
      en: {add: 'Add', remove: 'Remove', move: 'Move', new_entry: 'New entry', name: 'Name', title: 'Title', icon: 'Icon', color: 'Colour', entity: 'Entity', entities: 'Entities', tap_action: 'Tap action', confirm: 'Ask first', h_confirm: 'The question shown before the action runs.', show_title: 'Show title', header: 'Header',
        h_patterns: '* stands for any text, /…/ is a regular expression.', h_wildcards: '* stands for any text.'},
      de: {add: 'Hinzufügen', remove: 'Entfernen', move: 'Verschieben', new_entry: 'Neuer Eintrag', name: 'Name', title: 'Titel', icon: 'Symbol', color: 'Farbe', entity: 'Entität', entities: 'Entitäten', tap_action: 'Aktion beim Tippen', confirm: 'Nachfrage', h_confirm: 'Diese Frage erscheint, bevor die Aktion ausgeführt wird.', show_title: 'Titel anzeigen', header: 'Kopf',
        h_patterns: '* steht für beliebigen Text, /…/ ist ein regulärer Ausdruck.', h_wildcards: '* steht für beliebigen Text.'},
    };
    const CSS = `:host, .in, .list { display:flex; flex-direction:column; } :host, .in { gap:24px; } .in { padding:12px 0; } .list { gap:8px; }
.label { font-size:14px; font-weight:500; color:var(--primary-text-color); } .help { font-size:12px; color:var(--secondary-text-color); } [hidden] { display:none !important; }
.rows { display:flex; flex-direction:column; gap:8px; } .handle { cursor:grab; color:var(--secondary-text-color); } .fixed .handle { display:none; } ha-icon[slot=leading-icon] { margin-inline-end:8px; color:var(--secondary-text-color); }
ha-expansion-panel { --expansion-panel-summary-padding:0 8px; --expansion-panel-content-padding:0 12px; } ha-icon-button { color:var(--secondary-text-color); } ha-icon-button ha-icon { display:flex; }`;

    // defines the editor element of a card. parts(config, t, hass) lists what it shows; texts: {en: {…}, de: {…}}
    function define(tag, parts, texts) {
      class CardEditor extends HTMLElement {
        static texts = {en: {...TEXT.en, ...texts.en}, de: {...TEXT.de, ...texts.de}};
        constructor() { super(); this.attachShadow({mode: 'open'}).append(node('style', {textContent: CSS})); this._box = this.shadowRoot; }
        has(k) { return k in texts.en || k in TEXT.en; }
        t(k) { const l = String(this._hass?.locale?.language || this._hass?.language || 'en').toLowerCase().split(/[-_]/)[0]; return texts[l]?.[k] ?? TEXT[l]?.[k] ?? texts.en[k] ?? TEXT.en[k] ?? k; }
        setConfig(c) { this._config = c; this._draw(); }
        set hass(h) { const first = !this._hass; this._hass = h; if (first) this._draw(); else this._group?.hass(h); }
        get hass() { return this._hass; }
        set lovelace(l) { this._lovelace = l; this._group?.hass(this._hass); }
        get lovelace() { return this._lovelace; }
        _draw() {
          if (!loaded) { load().then(() => this._draw()); return; }
          if (!this._config || !this._hass) return;
          if (!this._group) { const box = node('div', {className: 'in'}); box.style.padding = 0; this._box.append(box); this._group = group(this, box); }
          this._group.update(parts(this._config, k => this.t(k), this._hass), this._config, c => {
            this._config = c;
            this.dispatchEvent(new CustomEvent('config-changed', {bubbles: true, composed: true, detail: {config: c}}));
            this._draw();
          });
        }
      }
      if (!customElements.get(tag)) customElements.define(tag, CardEditor);
      return () => document.createElement(tag);
    }
    // a colour as Home Assistant's colour picker writes it ("deep-purple") or any CSS colour
    const NAMED = /^(primary|accent|red|pink|(deep-)?purple|indigo|(light-)?blue|cyan|teal|(light-)?green|lime|yellow|amber|(deep-)?orange|brown|(light-|dark-|blue-)?grey|black|white)$/;
    const color = c => (NAMED.test(c) ? `var(--${c}-color, ${c})` : c);
    return {F, define, color};
  })();
  const editors = (() => {
    const {F, define} = EditorKit;
    // a device by its id, or by one of its entities
    const device = {key: 'device', form: v => [{name: 'device', required: true, selector: String(v ?? '').includes('.') ? {entity: {}} : {device: {filter: {integration: 'unifi'}}}}], read: v => ({device: v}), write: x => x.device};
    const title = (x, h) => x.name || nameOf(h, x.device?.includes('.') ? h.entities?.[x.device]?.device_id : x.device) || x.device;
    const list = (key, add, o) => ({list: key, main: 'device', add, make: () => ({}), need: x => x.device, title, ...o});
    const devices = h => list('devices', 'add_device', {preset: () => findDevices(h, null).items.map(g => ({device: g.id})), icon: x => x.icon || 'mdi:router-network', parts: [device, F.text('name'), F.text('secondary'), F.icon()]});
    const ask = {key: 'confirmation', form: () => [{name: 'confirmation', label: 'confirm', selector: {text: {}}}], read: v => ({confirmation: isMap(v) ? v.text : undefined}), write: (x, v) => (x.confirmation ? {...(isMap(v) ? v : {}), text: x.confirmation} : undefined)};
    const wlans = (h, full) => list('wlans', 'add_wlan', {preset: () => findWlans(h, null).items.map(g => ({device: g.id})), icon: () => 'mdi:wifi',
      parts: x => [device, F.text('name'), F.bool('required'), ...(full ? [F.bool('toggle'), ...(x.toggle ? [ask] : []), F.color()] : [])]});
    const latency = h => ({list: 'latency', main: 'entity', add: 'add_latency', make: () => ({}), need: x => x.entity, preset: () => findLatency(h, null).map(x => ({entity: x.id})), icon: () => 'mdi:speedometer', title: x => x.name || (x.entity && latencyName(h, x.entity)), parts: [F.entity('entity', {domain: 'sensor'}), F.text('name')]});
    const foot = c => [F.head(c), F.action('tap_action', {helper: 'h_tap_action'}), F.confirm()];
    const part = (c, key, icon, ...parts) => ({panel: key, icon, parts: [F.flag(`show_${key}`), ...(c[`show_${key}`] === false ? [] : parts)]});
    const texts = {
      en: {devices: 'Devices', add_device: 'Add device', device: 'Device', secondary: 'Second text', h_secondary: 'Empty: the place in brackets at the end of the name.', wlans: 'Wi-Fi networks', add_wlan: 'Add network', required: 'Red when it is off', toggle: 'Show a switch', h_toggle: 'Think twice for the network of your own phone.', latency: 'Latency', add_latency: 'Add sensor',
        latency_warning: 'Orange above', latency_critical: 'Red above', show_devices: 'Show the devices', show_wlans: 'Show the networks', show_latency: 'Show the latency', tap_action: 'Tap on the header', h_tap_action: 'On the text at its right.'},
      de: {devices: 'Geräte', add_device: 'Gerät hinzufügen', device: 'Gerät', secondary: 'Zweiter Text', h_secondary: 'Leer: der Ort in Klammern am Ende des Namens.', wlans: 'WLAN-Netze', add_wlan: 'Netz hinzufügen', required: 'Rot, wenn es aus ist', toggle: 'Schalter anzeigen', h_toggle: 'Nicht für das Netz, in dem dein eigenes Handy ist.', latency: 'Latenz', add_latency: 'Sensor hinzufügen',
        latency_warning: 'Orange über', latency_critical: 'Rot über', show_devices: 'Geräte anzeigen', show_wlans: 'Netze anzeigen', show_latency: 'Latenz anzeigen', tap_action: 'Tippen auf den Kopf', h_tap_action: 'Auf den Text rechts.'},
    };
    return {
      status: define(`${STATUS}-editor`, (c, t, h) => [part(c, 'devices', 'mdi:router-network', devices(h)), part(c, 'wlans', 'mdi:wifi', wlans(h, false)),
        part(c, 'latency', 'mdi:speedometer', latency(h), {grid: [F.number('latency_warning', 1, 1e4, {unit: 'ms', default: 60}), F.number('latency_critical', 1, 1e4, {unit: 'ms', default: 150})]}), ...foot(c)], texts),
      devices: define(`${DEVICES}-editor`, (c, t, h) => [devices(h), ...foot(c)], texts),
      wlans: define(`${WLANS}-editor`, (c, t, h) => [wlans(h, true), ...foot(c)], texts),
    };
  })();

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
      return {...o, device: device.trim(), name: o.name != null ? String(o.name) : undefined, secondary: o.secondary != null ? String(o.secondary) : undefined, icon: str(o.icon), color: EditorKit.color(safeColor(o.color))};
    });
    return list.length ? list : null;
  }
  const DATA = (id, extra = '') => (id ? ` data-e="${esc(id)}" role="button" tabindex="0"${extra}` : '');
  const updates = (lang, n) => n && {text: n === 1 ? tr(lang, 'update1') : tr(lang, 'updateN', {n}), color: BLUE};

  // ==== overview ==============================================================================================
  class UnifiStatusCard extends BaseCard {
    static getConfigElement() { return editors.status(); }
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
  }
  // on: true, false or null (unknown); n: clients
  function wlanNow(h, w) {
    const s = w.toggle ? h.states[w.toggle] : undefined, n = numOf(h.states[w.clients]);
    return {on: !w.toggle ? (n === null ? null : true) : gone(s) ? null : s.state === 'on', n};
  }

  // ==== devices ===============================================================================================
  class UnifiDevicesCard extends BaseCard {
    static getConfigElement() { return editors.devices(); }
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
  }

  // ==== Wi-Fi networks ========================================================================================
  const COLORS = ['#7fd1ff', '#b388ff', '#ffd54f', '#66bb6a', '#ff8a65', '#4db6ac', '#f06292', '#90a4ae'];
  class UnifiWlansCard extends BaseCard {
    static getConfigElement() { return editors.wlans(); }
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
  }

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
