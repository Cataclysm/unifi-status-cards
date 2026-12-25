# UniFi Status Cards

Three Home Assistant dashboard cards for a UniFi network: an overview, and the details behind it for a pop-up or a view.
They use the entities of Home Assistant's own
[UniFi Network integration](https://www.home-assistant.io/integrations/unifi/); nothing talks to the controller.

<img src="images/status-dark.png" alt="UniFi Status Card, dark theme: five devices, three Wi-Fi networks and the internet latency" width="440">

<img src="images/details-dark.png" alt="UniFi Devices Card and UniFi Wi-Fi Card, dark theme" width="640">

<details><summary>Light theme</summary>

<img src="images/status-light.png" alt="UniFi Status Card in a light theme" width="440">

<img src="images/details-light.png" alt="UniFi Devices Card and UniFi Wi-Fi Card in a light theme" width="640">
</details>

<sub>The previews use made-up data.</sub>

- **`custom:unifi-status-card`**: every device in one line with CPU, memory and uptime, the clients per Wi-Fi network, and
  the internet latency the gateway measures.
- **`custom:unifi-devices-card`**: the devices with load bars, temperature, uptime and pending updates.
- **`custom:unifi-wlans-card`**: the Wi-Fi networks with their share of the clients, and a switch for those you choose,
  such as a guest network.

All three work without configuration, whatever your entities are called and whatever language Home Assistant runs in. An
unreachable device or controller is shown as offline, never with its last numbers. English and German texts are built in;
other languages use English. Visual editors for every option. One JavaScript file, no build step.

<!-- ha-marketplace:exclude-start -->
## Installation

[![Open your Home Assistant instance and open a repository in the Marketplace.](https://my.home-assistant.io/badges/marketplace_repository.svg)](https://my.home-assistant.io/redirect/marketplace_repository/?owner=Cataclysm&repository=unifi-status-cards&category=plugin)

### Marketplace (Home Assistant 2026.11 and later)

1. Click the button above, or go to **Settings** → **Marketplace** → **Add from link**, enter
   `Cataclysm/unifi-status-cards` and select **Add**.
2. Install **UniFi Status Cards** and reload the browser.

The Marketplace adds the dashboard resource for you. On older Home Assistant versions with HACS, add the repository under
HACS → ⋮ → **Custom repositories** with type **Dashboard**.

### Manual

1. Copy `unifi-status-cards.js` to `/config/www/unifi-status-cards.js`.
2. Settings → Dashboards → ⋮ → **Resources** → add `/local/unifi-status-cards.js` as **JavaScript module**.
3. Reload the browser.
<!-- ha-marketplace:exclude-end -->

### Entities that are disabled by default

The latency sensors of the UniFi Network integration are disabled when they are created. To see the latency, open the
gateway's device page and enable them ("Cloudflare WAN latency" and so on). The same goes for any CPU, memory or state
sensor you disabled yourself: the card shows a dash for it.

## Overview

```yaml
type: custom:unifi-status-card
tap_action:                        # what the text at the right of the header opens
  action: navigate
  navigation_path: "#network"
```

| Option | Default | Description |
| --- | --- | --- |
| `devices` | all UniFi devices, gateways first | The devices, see below. |
| `wlans` | all Wi-Fi networks | The networks, see below. |
| `latency` | all latency sensors of the gateway | A list of entity ids, or of maps with `entity` and `name`. |
| `latency_warning`, `latency_critical` | `60`, `150` | Milliseconds above which a latency turns orange and red. |
| `show_devices`, `show_wlans`, `show_latency` | `true` | `false` leaves a part out. |

The header names the warmest device that reports a temperature.

## Devices and Wi-Fi networks

```yaml
type: custom:unifi-devices-card
```

```yaml
type: custom:unifi-wlans-card
wlans:
  - device: switch.home_enabled
    required: true
  - device: switch.home_guest_enabled
    toggle: true
```

`unifi-devices-card` has the option `devices`, `unifi-wlans-card` the option `wlans`.

### `devices`

A list of devices, in the order they should appear. An entry is a device id, one of the device's entities, or a map:

| Option | Default | Description |
| --- | --- | --- |
| `device` | | Device id, or any entity of the device (`sensor.switch_state`). Required. |
| `name` | the device's name | |
| `secondary` | the place in brackets at the end of the name | "Switch 24 (Rack)" becomes "Switch 24" with "Rack" beside it. |
| `icon` | by kind of device | |

The kind (gateway, switch, access point, power) is worked out from the model.

### `wlans`

| Option | Default | Description |
| --- | --- | --- |
| `device` | | Device id of the network, or one of its entities. Required. |
| `name` | the network's name | |
| `required` | `false` | Red when the network is off. |
| `toggle` | `false` | Shows a switch (`unifi-wlans-card` only). Think twice for the network your own phone is in. |
| `confirmation` | | A [confirmation](https://www.home-assistant.io/dashboards/actions/#options-for-confirmation) before switching. |
| `color` | by position | Colour in the bar (`unifi-wlans-card` only). |

### All cards

| Option | Default | Description |
| --- | --- | --- |
| `title` | "UniFi", "UniFi devices", "Wi-Fi" | Header text. `false` hides the title and the icon. |
| `icon` | | Header icon. |
| `tap_action` | none | [Action](https://www.home-assistant.io/dashboards/actions/) for the text at the right of the header. |

A click on a row opens the entity behind it, a click on an update badge the update.

## The details in a pop-up

With [Dash Pop-up](https://github.com/Cataclysm/dash-popup) the two detail cards open from the overview's header:

```yaml
type: custom:dash-popup
hash: "#network"
name: Network
icon: mdi:lan
cards:
  - type: custom:unifi-devices-card
  - type: custom:unifi-wlans-card
```

Without it, put them on a view and let `navigation_path` lead there. Inside a `custom:dash-stack` of Dash Pop-up (1.2.0 or
later) the box shows the header, so a card can share its frame with others.

## Colours

CPU turns orange at 70 % and red at 90 %, memory at 90 % and 97 %: small switches run at 85 % memory all the time.

| Theme variable | Default |
| --- | --- |
| `--success-color`, `--warning-color`, `--error-color` | Home Assistant's |
| `--unifi-status-wifi-color` | light blue |
| `--unifi-status-update-color` | `--info-color` |

## Development

```sh
npm install
npm test
```

The tests run the cards in [jsdom](https://github.com/jsdom/jsdom) with a made-up UniFi network.

`tests/test-design.mjs` checks the design rules these cards share with the other Cataclysm cards: one type scale, colours from
the theme with a default, clickable things that light up under the pointer, nothing nudged into place by pixels.

## Licence

[MIT](LICENSE)

UniFi is a trademark of Ubiquiti Inc. This project is not affiliated with Ubiquiti.
