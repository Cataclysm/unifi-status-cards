// The visual editor: every option of the README, both languages, and nothing changes that you did not change
import {net, ok, done} from './setup.mjs';
import {open, check, documented, same} from './editor-check.mjs';
const hass = net(), {ids} = hass, t = n => `custom:unifi-${n}-card`, all = {title: 'T', icon: 'mdi:lan', tap_action: {action: 'navigate', navigation_path: '#net', confirmation: {text: 'Sure?'}}};
const devices = [ids.gw.state, {device: 'sw', name: 'S', secondary: 'Rack', icon: 'mdi:lan'}], wlans = [ids.w1.toggle, {device: ids.w2.toggle, name: 'W', required: true}];
const names = await check(ok, [{tag: 'unifi-status-card', config: {type: t('status'), ...all, devices, wlans, latency: ['sensor.x1', {entity: 'sensor.x2', name: 'L'}], latency_warning: 50, latency_critical: 90}},
  {tag: 'unifi-status-card', config: {type: t('status'), show_devices: false, show_wlans: false, show_latency: false, title: false}}, {tag: 'unifi-status-card', config: {type: t('status')}},
  {tag: 'unifi-devices-card', config: {type: t('devices'), ...all, devices}}, {tag: 'unifi-wlans-card', config: {type: t('wlans'), ...all, wlans: [...wlans, {device: 'w3', toggle: true, confirmation: {text: 'Sure?'}, color: '#ff0000'}]}}], hass);
ok(!documented().some(n => !names.has(n)), 'the editors have every option of the README', documented().filter(n => !names.has(n)));

let e = await open('unifi-wlans-card', {type: t('wlans')}, hass);
const n = e.list('wlans')[0].querySelector('.rows').children.length;
ok(n > 1 && e.out.length === 0, 'without networks the editor lists the ones the card found', n);
e.remove('wlans', 0); ok(e.config.wlans.length === n - 1, 'one of them removed: the others are named', e.config);
done('test-editor');
