<p align="center"><img src="agent/PhoneBox.Agent/phonebox.ico" width="72" alt="PhoneBox Lite icon"></p>

<h1 align="center">PhoneBox Lite</h1>

<p align="center"><b>Turn an old Android phone or tablet into a desk panel for your computer.</b><br>
PC stats, AI coding sessions, music and touch controls over USB, Wi-Fi, or a lightweight plain-HTTP legacy kiosk.<br>
Windows, Linux and macOS. No root, PhoneBox account or cloud service required.</p>

<p align="center">
  <a href="https://github.com/basavarajpatil660/phonebox/releases/latest"><b>Download Windows Release</b></a> ·
  <a href="https://basavaraj.dev/projects/phonebox-lite"><b>Project Case Study</b></a> ·
  <a href="#quick-start"><b>Quick start</b></a>
</p>

<p align="center">
  <a href="https://github.com/basavarajpatil660/phonebox/releases/latest"><img src="https://img.shields.io/github/v/release/basavarajpatil660/phonebox?label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Windows%20%C2%B7%20Linux%20%C2%B7%20macOS-.NET%2010-512bd4" alt="Windows, Linux, macOS; .NET 10">
  <img src="https://img.shields.io/badge/Kiosk-Legacy%20Browsers%20%2F%20Firefox%2068%2B-3ddc84" alt="Legacy Browsers / Firefox 68+">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

<p align="center"><img src="docs/hero-0.6.png" width="900" alt="PhoneBox on three phones showing automation, home and planner pages"><br>
<sub>Example layouts with demo data.</sub></p>

PhoneBox Lite pairs a full-screen **Android app** or an **ES5-compatible legacy web kiosk (`www-legacy`)** with a small **desktop agent**. Build your panel in a browser-based visual editor: **155 widgets**, **31 templates**, multiple pages and a live preview. Connect several phones or older tablets with their own layouts, or switch one device between paired computers.

## Why PhoneBox Lite?

Standard PhoneBox requires Android 5+ and a modern WebView. **PhoneBox Lite** extends support to older Android tablets and low-end hardware by serving a stripped-down, ES5-compatible `www-legacy` bundle over plain HTTP at `/kiosk/`:

- **Runs in lightweight/older browsers:** Tested on Firefox 68+ without needing a modern Android WebView or APK install.
- **Tuned for older hardware:** Uses event throttling, response caching, and Gzip compression to stay responsive.
- **Simple token auth:** Sign in once via `?token=` and the agent sets an `HttpOnly` cookie so the dashboard stays connected without passing secrets in every URL.
- **Standalone Windows release:** Ships as a self-contained `.exe` bundle (`PhoneBoxAgent-Lite-win-x64.zip`) with no .NET SDK installation required.

## What you can do

| Use it for | What appears on the phone |
|---|---|
| **PC monitoring** | CPU, GPU, RAM, disks, network and ping; charts, GPU details and process controls |
| **AI coding** | Claude, Codex, Grok and Antigravity quotas, reset times and burn-rate forecasts; local Claude Code, Codex, OpenCode and Cursor sessions (native and inside WSL), plus Grok, Antigravity, Pi, Gentle Shell, WorkBuddy and Vibe sessions; GitHub reviews and CI status; a local LLM router (llama-swap) |
| **Touch controls** | App and URL shortcuts, key combinations and macros; application audio, microphone, media, OBS and system controls through [Control Deck](docs/CONTROL-DECK.md) |
| **Everyday use** | Now Playing, internet radio, clocks, weather, calendars, Slack mentions, prayer times, notes, checklists, pomodoro and timers |
| **Automation** | Webhook values and notifications, MQTT, Home Assistant controls and dashboards, and rules that react to activity on the computer |

Tap an AI session for its model, timing and token details. Opt in to Codex, Claude Code, OpenCode, Cursor, Pi, Gentle
Shell or WorkBuddy permission prompts to answer **Allow**, **Deny** (and **Always allow** for OpenCode) from the phone,
answer Claude Code's and OpenCode's questions, or reply to Claude Code when a turn ends. Optional
[CodexBar integration](docs/GUIDE.md#widgets) adds quota providers and a cost overview.

<p align="center"><a href="docs/tour-0.6.mp4"><img src="docs/tour-0.6.gif" width="780" alt="PhoneBox tour showing notifications, a Claude Code permission prompt and automatic page switching"></a><br>
<sub>A tour with demo data: notifications, permission prompts and automatic page switching. <a href="docs/tour-0.6.mp4">Watch the MP4</a></sub></p>

## Quick start

### 1. Run the Windows desktop agent

1. Download `PhoneBoxAgent-Lite-win-x64.zip` from the [latest release](https://github.com/basavarajpatil660/phonebox/releases/latest).
2. Extract the entire zip folder (keep `PhoneBoxAgent.exe`, `www-legacy/`, and the `.json` config files together).
3. Double-click `PhoneBoxAgent.exe` (it runs in the Windows system tray and opens settings at <http://127.0.0.1:8765>).

> **Windows SmartScreen:** Because this is an unsigned community build, Windows SmartScreen may show a warning on first launch. Click **More info → Run anyway** if you trust the build, or compile it yourself from source.

### 2. Connect your phone or tablet

| Legacy Kiosk Mode (Browser — Recommended for Older Devices) | Standard Android App (USB / Wi-Fi) |
|---|---|
| Open the agent settings (`http://127.0.0.1:8765`), enable LAN access, and note your port and token. On your tablet or older phone, open any supported browser (e.g., Firefox 68+ or any modern browser) and go to:<br><br>`http://<your-pc-ip>:<port>/kiosk/?token=<your-token>` | Install the Android APK (Android 5.0+) from the upstream [PhoneBox releases](https://github.com/ersinkoc/phonebox/releases) and connect via **Developer options → USB debugging** or pair over Wi-Fi using the QR code in **Settings → General → Phone connection**. |
| No APK or modern WebView required; works over plain HTTP on your local network. | Wakes and opens the panel on USB connection; supports native Android features. |

### 3. Make it yours

Open <http://127.0.0.1:8765> (or double-click the Windows tray icon). Under **Pages**, choose a template, drag and
resize widgets, then **Save**. Use **Live preview** to see unsaved edits with live data.
Swipe, tap the page dots or use the phone's volume keys to move between pages.

## Pages & templates

Start with Home, System, AI quotas, Sessions, Music, Planner, Automation or a Control Deck template, then adapt the
12 × 6 grid to your phone. Portrait and landscape layouts are supported. Smart Stack puts up to 12 widgets in one slot.

| Home | AI sessions |
|---|---|
| ![Clock, weather, media and PC metrics](docs/screenshots/home.png) | ![Coding sessions and GitHub activity](docs/screenshots/work.png) |
| **System** | **Layout editor** |
| ![CPU, GPU, memory and network charts](docs/screenshots/system.png) | ![Pages and widget settings in the visual editor](docs/screenshots/settings-editor.png) |

Screenshots use demo data. [Browse the template gallery and widgets](docs/GUIDE.md#pages--templates).
Change fonts, size, spacing, corners and surfaces globally or for one page or widget with the [appearance guide](docs/APPEARANCE.md).

## Platform support

| | Windows | Linux | macOS |
|---|---|---|---|
| Builds | Prebuilt x64 release zip (or build from source) | Build from source (`.NET 10`) | Build from source (`.NET 10`) |
| CPU, RAM, disks, network, processes | ✓ | ✓ | ✓ |
| GPU data | Windows counters; NVIDIA via `nvidia-smi`; extra sensors via [LibreHardwareMonitor](docs/SETUP.md#librehardwaremonitor-on-windows) | NVIDIA / AMD; Intel clock | Apple silicon, when exposed by macOS; discrete AMD GPUs and eGPUs in Intel Macs |
| Media | System media sessions | `playerctl` | `nowplaying-cli`; Spotify / Music fallback |
| Volume | Native | `wpctl` / `pactl` | System output; availability varies by device |
| Agent interface | Tray icon + browser settings | Browser settings | Menu bar icon (PhoneBox.app) + browser settings |

Widgets depend on the host's hardware, installed tools and permissions. Advanced Control Deck features have
[their own platform requirements](docs/CONTROL-DECK.md). See the [full compatibility table](docs/SETUP.md#what-works-where).

## Documentation

| Guide | Contents |
|---|---|
| [Installation and connections](docs/SETUP.md) | Setup options, warnings, manual and source installs, USB, Wi-Fi, Tailscale, updates, uninstall and troubleshooting |
| [User guide](docs/GUIDE.md) | Template gallery, widgets, AI integrations, editor, Claude Code prompts, webhooks and automation rules |
| [Appearance](docs/APPEARANCE.md) | Fonts, surfaces, presets, inheritance and live preview |
| [Control Deck](docs/CONTROL-DECK.md) | Audio, media, OBS, shortcuts, tasks, protocols, dependencies and platform limits |
| [Discord widget](docs/DISCORD.md) | Creating the Discord application, connecting it, controls and troubleshooting |
| [Slack widget](docs/SLACK.md) | Connecting Slack, what the widget shows and what stays private |
| [Home Assistant dashboard](docs/HOME-ASSISTANT.md) | Showing a Home Assistant dashboard on the panel, sign-in and addresses |
| [MQTT](docs/MQTT.md) | The broker connection, subscriptions, actions and the MQTT widget |
| [Klipper printers](docs/KLIPPER.md) | Snapmaker U1 and other Klipper printers with Moonraker, and the Klipper printer widget |
| [Bambu Lab printers](docs/BAMBU.md) | Connecting Bambu Lab printers on your network and the Bambu Lab printer widget |
| [OctoPrint printers](docs/OCTOPRINT.md) | OctoPi and other OctoPrint servers, and the OctoPrint printer widget |
| [Website status](docs/WEBSITES.md) | Checking your websites from the computer, the Website status widget and the "a website is down" rule |
| [Steam widgets](docs/STEAM.md) | Steam friends and friend activity, and the Steam Web API key |
| [GitHub Copilot CLI](docs/COPILOT-CLI.md) | A Copilot CLI session's state on the panel, through its hooks and the webhook API |
| [QNAP NAS](docs/QNAP.md) | Running the agent in Container Station |
| [Development](docs/DEVELOPMENT.md) | Architecture, local demo, builds, tests, widget sources and isolated agent runs |
| [Contributing](CONTRIBUTING.md) | Contribution scope, review expectations, privacy and required checks |
| [Changelog](CHANGELOG.md) | Release history and unreleased changes |

## Community add-ons

Add-ons are written and maintained by their authors. PhoneBox doesn't review or ship them. They run with your own
rights on the computer and can change PhoneBox settings through `PUT /api/settings`, so read what an add-on does
before you install it. `GET /api/settings` leaves out keys and tokens for them, but that is not a login: a program on
your computer can imitate the settings page.

| Add-on | What it does | What it sends outside the PC |
|---|---|---|
| [PhoneBox Games Tab](https://github.com/lucasaz/phonebox-games-tab) (Windows) | A Games page with live FPS, cover art and play time, through the push API and a Custom HTML widget | Store / Xbox apps' package names, with the Windows display language and region, to the Microsoft Store catalog (`displaycatalog.mp.microsoft.com`); Steam games' app IDs to the Steam store (`store.steampowered.com`), for the cover address; the phone loads cover images from Microsoft's image servers and from Steam's, whose URL contains the game's Steam app ID |
| [PhoneBox for GNOME](https://github.com/Gabrielmororo180/phonebox-gnome) (Linux, GNOME) | CPU and the Claude session quota in the GNOME top bar; a click opens the panel, with page tabs, right below it. Also works as a desktop widget | Nothing of its own; the panel it opens makes the same requests as on the phone, such as the weather from `api.open-meteo.com` (see [PRIVACY.md](PRIVACY.md)) |
| [Phonebox Keyboard Addon](https://github.com/Ultraalmir/Keyboard-Addon-for-PhoneBox) (Windows) | Global keyboard shortcuts for direct page navigation, plus Next / Previous controls and a tray settings panel | Nothing; it only calls the local agent on `127.0.0.1`|
| [PhoneBox Spellbox](https://github.com/OtosanX/phonebox-spellbox) (Windows) | A companion app and a WoW Forever add-on: spells, action bars, macros, items and pet controls on the panel, through the push API and a Custom HTML widget | Character and action-bar data, launcher labels and pictures you add, to your paired PhoneBox panels only; no other server |
| [DeskPane](https://github.com/tomarai85/deskpane) (iPhone, iOS 15+) | An unofficial iPhone app with an iOS look, built and signed by its author; a [TestFlight beta](https://testflight.apple.com/join/9BQYYgP9) for people who don't build with Xcode (TestFlight itself needs iOS 16 or later) | Nothing of its own; the panel makes the same requests as in the Android app, such as the weather from `api.open-meteo.com` (see [PRIVACY.md](PRIVACY.md)). TestFlight sends crash reports, usage data such as session and install counts, and feedback you choose to send, to Apple and the developer |
| [PhoneBox Reminders](https://github.com/Varucard/phonebox-reminders) (Windows) | Reminders and alarms written in a note on the panel and shown as PhoneBox notifications, through the push API, Note, Pushed value and Custom HTML widgets. Adds one page and two shortcuts to the PhoneBox settings, a desktop shortcut that opens a window to manage reminders from the computer, a Startup shortcut with a background PowerShell process, one Task Scheduler task per reminder, and a copy of `config.json` (which can hold your PhoneBox keys) in its folder; its uninstaller removes all of them | Nothing; it only calls the local agent on `127.0.0.1` |
| [PhoneBox Homelab](https://github.com/Rontaro/phonebox-homelab) (Linux server, e.g. Raspberry Pi) | A Homelab page for a server on your network: machine stats, Docker containers, Sonarr / Radarr downloads, imports with posters and the coming week, Jellyfin, Pi-hole, Uptime Kuma, backup age, and alerts when a monitor goes down; optional Epic free games and Steam wishlist deals. A Python script (standard library) on the server pushes over the Wi-Fi webhook port with the certificate pinned by SHA-256, read by a Custom HTML widget; read-only towards the server and its services, it only writes its own cache and state in `~/.cache/phonebox-homelab` | The server's state to your PhoneBox PC over the Wi-Fi port; read-only requests to the services you configure on your network; the phone loads posters from the HTTPS URL Sonarr / Radarr give (usually `image.tmdb.org` / `artworks.thetvdb.com`), or through an image proxy if you set one in the widget; the URL says which title it is (`POSTERS=0` turns them off). Opt-in only: your country to the Epic Games Store (`store-site-backend-static.ak.epicgames.com`), your SteamID64 and wishlist app IDs to Steam (`api.steampowered.com`, `store.steampowered.com`) |
| [PhoneBox FGO](https://github.com/Rontaro/phonebox-fgo) | A Fate/Grand Order (NA or JP) page and Home tile: the running events and campaigns, summon banners with a gallery of the featured servants, the daily reset and the weekly master missions. Two Custom HTML widgets that read the public Atlas Academy API from the phone; the optional installer adds one page, one tile and one shortcut | Nothing from the PC; the phone asks `api.atlasacademy.io` for game data and `static.atlasacademy.io` for pictures, the same requests for everyone, with no account or key. Small banners and pictures go through the public image resizer `wsrv.nl`, whose URL holds the Atlas Academy picture address (`--no-proxy` turns it off) |

## Security & privacy

The desktop settings server listens on `127.0.0.1:8765`. USB reaches the agent through `adb reverse` on a loopback
port of its own, over TLS pinned like Wi-Fi, with a key the phone app makes and the agent reads over adb.
Optional Wi-Fi uses HTTPS on port 8766 with a pinned certificate and a paired key, while the legacy kiosk endpoint (`/kiosk/`) uses plain HTTP with a one-time `?token=` query stored in an `HttpOnly` cookie for older browsers on your local network. Settings and pairing endpoints stay local. The phone requests configured actions by ID; commands and integration credentials stay on the computer.

PhoneBox has no telemetry, analytics or accounts of its own. Optional widgets and integrations contact external
services for weather, quotas, GitHub and other data, and the agent checks GitHub for updates.
Supported public feeds can fall back through the agent over USB when the phone has no internet.
The [privacy policy](PRIVACY.md) lists outbound connections and how to disable them.
Read the [security details](docs/GUIDE.md#security--privacy). To report a vulnerability, follow [SECURITY.md](SECURITY.md).

## Development

The agent uses **.NET 10**; the Android app uses **Kotlin and a WebView** with plain JavaScript widgets; the legacy kiosk uses ES5-compatible JavaScript built via `tools/legacy-panel/build.mjs`.
Preview the panel and editor from source with Python 3, using simulated data:

```sh
python tools/demo-server.py
```

Open <http://127.0.0.1:8790/panel/> or <http://127.0.0.1:8790/settings/>.
To build the standalone Windows x64 executable from source:

```powershell
dotnet publish .\agent\PhoneBox.Agent -c Release -f net10.0-windows10.0.19041.0 -r win-x64 --self-contained true -p:PublishSingleFile=true -o .\dist\PhoneBoxAgent-Lite-win-x64
```

See [development commands](docs/DEVELOPMENT.md#development) for running the agent and testing changes.

## Credits & License

PhoneBox Lite is a fork of [PhoneBox](https://github.com/ersinkoc/phonebox) originally created by [ersinkoc](https://github.com/ersinkoc).
Maintained by [Basavaraj Patil](https://basavaraj.dev/projects/phonebox-lite).

Released under the [MIT License](LICENSE).
