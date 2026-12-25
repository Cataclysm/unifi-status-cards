import {net, later, card, $, $$, text, throws, clicked, ok, eq, done, iso, X} from './setup.mjs';

// ---- overview ------------------------------------------------------------------------------------------------
const h = net();
{ const c = card('status', {}, h);
  eq($$(c, '.ud:not(.lb)').map(text), ['Gateway MaxGateway35 %40 %8 days', 'Switch 24Rack5 %40 %8 days', 'AP AtticAccess point5 %40 %8 days'], 'found without configuration, gateway first; the place in the name becomes the second text');
  eq(text($(c, '.hdr .m')), '3 of 3 online · Switch 51 °C', 'header: online and the warmest device');
  eq($$(c, '.li').map(text), ['Home12', 'Home Guest0', 'Things28', 'Cloudflare1 ms', 'Google6 ms', 'Microsoft90 ms'], 'Wi-Fi networks and latency');
  eq($$(c, '.l3 .li').map(e => e.className.split(' ').at(-1)), ['ok', 'ok', 'warn'], 'latency above 60 ms is orange');
  eq(clicked(c, $(c, '.ud:not(.lb)')), h.ids.gw.state, 'a device opens its state');
  eq(clicked(c, $(c, '.li')), h.ids.w1.toggle, 'a network opens its switch'); }
{ const c = card('status', {}, later(h, {[h.ids.sw.state]: 'disconnected', [h.ids.ap.state]: 'upgrading', [h.ids.gw.update]: 'on', [h.ids.w2.toggle]: 'off'}));
  eq($$(c, '.ud:not(.lb)').slice(1).map(text), ['Switch 24Rackoffline', 'AP AtticAccess pointUpgrading'], 'offline and busy devices say so and show no old numbers');
  eq(text($(c, '.hdr .m')), '1 of 3 online · 1 update', 'the header counts them; an offline device has no temperature');
  ok($(c, '.hdr .m span').style.color.includes('--error-color'), 'offline is red in the header');
  ok(/Home Guestoff/.test(text($(c, 'ha-card'))), 'a network that is off says "off", not 0'); }
{ const c = card('status', {}, later(h, Object.fromEntries(Object.keys(h.states).map(id => [id, 'unavailable']))));
  ok(!/online(?!.*0 of 3)/.test(text($(c, '.hdr .m')).replace('0 of 3 online', '')) && $$(c, '.ud.off').length === 3, 'controller gone: everything offline', text($(c, 'ha-card')));
  ok($$(c, '.li .v').every(e => text(e) === '–'), 'controller gone: dashes, no zeros', $$(c, '.li').map(text)); }
{ const g = net({lang: 'de', german: true}), c = card('status', {tap_action: {action: 'navigate', navigation_path: '#net'}}, g);
  eq(text($(c, '.hdr .m')), '3 von 3 online · Switch 51 °C ›', 'German; a header that navigates ends in ›');
  eq($$(c, '.l3 .x').map(text), ['Cloudflare', 'Google', 'Microsoft'], 'latency names from German entity names');
  eq(clicked(c, $(c, '.hdr .m')).config.tap_action.navigation_path, '#net', 'the header text runs the tap action'); }
{ const c = card('status', {devices: [{device: h.ids.ap.cpu, name: 'Roof', secondary: 'A', icon: 'mdi:roof'}, 'gw', 'nope'], wlans: ['w3'], latency: [{entity: h.ids.gw.Google, name: 'G'}]}, h);
  eq($$(c, '.ud:not(.lb) .n').map(text), ['RoofA', 'Gateway MaxGateway'], 'chosen devices by entity or device id, in that order');
  eq(text($(c, '.gone')), 'Not found: nope', 'a device that does not exist is named');
  eq($$(c, '.li').map(text), ['Things28', 'G6 ms'], 'chosen networks and latency'); }
{ const c = card('status', {show_devices: false, show_latency: false}, h);
  eq([$$(c, '.ud').length, $$(c, '.li').length], [0, 3], 'parts can be left out'); }
{ const c = card('status', {}, {...h, entities: {}, devices: {}, states: {}});
  ok(/UniFi Network integration/.test(text($(c, 'ha-card'))), 'without the integration the card says so'); }
{ const c = card('status', {}, h); let n = 0; const r = c._render.bind(c); c._render = () => { n++; r(); };
  c.hass = {...h, states: {...h.states, 'light.x': {state: 'on'}}}; eq(n, 0, 'other entities cause no redraw');
  c.hass = later(h, {[h.ids.gw.cpu]: 95}); eq([n, $$(c, '.v.bad').map(text)], [1, ['95 %']], 'a new value does'); }
{ const box = document.createElement('div'); let d; box.addEventListener('dash-header', e => { d = e.detail; e.preventDefault(); }); document.body.append(box);
  const c = card('status', {tap_action: {action: 'navigate', navigation_path: '#n'}}, h, box);
  ok(!$(c, '.hdr') && d.name === 'UniFi' && d.items[0].text.map(p => p.text).join('') === '3 of 3 online · Switch 51\u00a0°C', 'in a box the box draws the header', d); }

// ---- devices -------------------------------------------------------------------------------------------------
{ const c = card('devices', {}, later(h, {[h.ids.ap.update]: 'on', [h.ids.sw.ram]: 85, [h.ids.gw.cpu]: 75}));
  eq($$(c, '.dv .n').map(text), ['Gateway MaxGateway', 'Switch 24Switch · Rack', 'AP AtticAccess point'], 'kind and place below the name');
  eq(text($(c, '.hdr .m')), 'all online · 1 update', 'header');
  const bars = $$(c, '.br b').map(b => /error|warning|success/.exec(b.getAttribute('style'))[0]);
  eq(bars, ['warning', 'success', 'success', 'success', 'success', 'success'], '85 % memory is normal for a switch, 75 % CPU is not');
  eq(clicked(c, $(c, '.up')), h.ids.ap.update, 'the update badge opens the update'); }
{ const c = card('devices', {}, later(h, {[h.ids.sw.state]: 'disconnected'}));
  eq(text($(c, '.hdr .m')), '1 offline', 'header when one is offline');
  eq(text($$(c, '.dv')[1]), 'Switch 24Switch · Rack · offlineCPU –RAM ––', 'offline row'); }
{ const g = {...h, entities: Object.fromEntries(Object.entries(h.entities).filter(([, e]) => e.translation_key !== 'device_state'))};
  eq($$(card('devices', {}, g), '.dv.ok').length, 3, 'without state sensors the trackers decide'); }

// ---- Wi-Fi networks -----------------------------------------------------------------------------------------
{ const c = card('wlans', {wlans: [{device: 'w1', required: true}, {device: 'w2', toggle: true}, 'w3']}, h);
  eq([text($(c, '.g')), text($(c, '.fig .l'))], ['40clients', 'Guest network on'], 'sum of clients, state of the guest network');
  eq($$(c, '.br b').map(b => b.style.width), ['30%', '70%'], 'shares');
  eq($$(c, '.tgl').length, 1, 'only a network with toggle: true has a switch');
  const a = clicked(c, $(c, '.tgl')).config;
  eq([a.tap_action.perform_action, a.tap_action.target.entity_id], ['switch.turn_off', h.ids.w2.toggle], 'the switch turns the network off');
  eq(clicked(c, $(c, '.tgl'), 'keydown', {key: 'Enter'}).config.tap_action.perform_action, 'switch.turn_off', 'also with the keyboard');
  eq(clicked(c, $(c, '.wl')), h.ids.w1.clients, 'the row opens the number of clients');
  c.hass = later(h, {[h.ids.w2.toggle]: 'off'}); eq([$(c, '.fig').classList.contains('bad'), text($(c, '.hdr .m'))], [false, '2 of 3 networks on'], 'guest network off is no alarm');
  c.hass = later(h, {[h.ids.w1.toggle]: 'off'}); ok($(c, '.fig.bad') && $(c, '.pill.bad'), 'a required network that is off is red');
  c.hass = later(h, {[h.ids.w2.toggle]: 'unavailable', [h.ids.w2.clients]: 'unavailable'}); ok(!$(c, '.tgl') && /Home Guest–clients–/.test(text($$(c, '.wl')[1])), 'unavailable: dashes and no switch', text($$(c, '.wl')[1])); }
{ const c = card('wlans', {}, h); eq([$$(c, '.wl').length, $$(c, '.tgl').length], [3, 0], 'without configuration nothing can be switched off by accident'); }
{ const c = card('wlans', {wlans: [{device: 'w2', toggle: true, confirmation: {text: 'Sure?'}, name: '<b>x</b>', color: 'red;x:url(y)'}]}, h);
  eq(clicked(c, $(c, '.tgl')).config.tap_action.confirmation, {text: 'Sure?'}, 'optional question first');
  ok(!$(c, '.nm b') && !/url/.test($(c, '.dot').getAttribute('style')), 'names are escaped, colours checked'); }

// ---- helpers -------------------------------------------------------------------------------------------------
eq([-3, 40, 300, 1500, 2900].map(m => X.uptime('en', iso(m))), ['0 min', '40 min', '5 h', '1 day', '2 days'], 'uptime, never negative');
eq(['UDMPROMAX', 'USWED37', 'USPM24P', 'UALR6v2', 'U7PROMAX', 'UXGPRO', 'USPPDUP', 'UP1', 'XYZ'].map(model => X.kindOf({devices: {d: {model}}}, {id: 'd', latency: []})),
  ['gateway', 'switch', 'switch', 'ap', 'ap', 'gateway', 'power', 'power', 'other'], 'kind from the model code');
eq(X.latencyName({states: {s: {attributes: {friendly_name: 'GW Google WAN2 latency'}}}, entities: {s: {device_id: 'd'}}, devices: {d: {name: 'GW'}}}, 's'), 'Google WAN2', 'a second line keeps its number');
ok(/"devices" must be a list/.test(throws(() => card('status', {devices: 'x'}, h))) && /entry 2/.test(throws(() => card('wlans', {wlans: ['a', {}]}, h))), 'configuration errors say what is wrong');
eq(Object.keys(X.TEXT.de).sort(), Object.keys(X.TEXT.en).sort(), 'both languages have the same texts');
done('test-cards');
