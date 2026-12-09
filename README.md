<p align="center"><img src="agent/PhoneBox.Agent/phonebox.ico" width="72" alt="PhoneBox Lite icon"></p>

<h1 align="center">PhoneBox Lite</h1>

<p align="center"><b>Turn an old Android phone or tablet into a lightweight desk panel for your PC.</b><br>
A streamlined, legacy-friendly fork of <a href="https://github.com/ersinkoc/phonebox">PhoneBox</a> built to run smoothly on older hardware and lightweight browsers.<br>
Plain HTTP kiosk mode · No root, account, or cloud service required.</p>

<p align="center">
  <a href="https://github.com/basavarajpatil660/phonebox/releases/latest"><b>Download Windows Release</b></a> ·
  <a href="https://basavaraj.dev/projects/phonebox-lite"><b>Project Case Study</b></a> ·
  <a href="#quick-start"><b>Quick Start</b></a>
</p>

<p align="center">
  <a href="https://github.com/basavarajpatil660/phonebox/releases/latest"><img src="https://img.shields.io/github/v/release/basavarajpatil660/phonebox?label=release" alt="Latest release"></a>
  <img src="https://img.shields.io/badge/Windows-x64%20(.NET%2010)-512bd4" alt="Windows x64 .NET 10">
  <img src="https://img.shields.io/badge/Kiosk-Legacy%20Browsers%20%2F%20Firefox%2068%2B-3ddc84" alt="Legacy Browsers / Firefox 68+">
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue" alt="MIT license"></a>
</p>

## Why PhoneBox Lite?

Standard PhoneBox is great, but older Android devices often struggle with modern WebViews, heavy scripts, or newer APK requirements. **PhoneBox Lite** pairs the desktop agent with a lightweight, ES5-compatible `www-legacy` kiosk bundle served over plain HTTP:

- **Built for older devices:** Runs smoothly in lightweight/older browsers (tested on Firefox 68) without needing a modern Android WebView.
- **Responsive on low-end hardware:** Uses event throttling, response caching, and Gzip compression to keep older tablets fast.
- **Simple token auth:** Sign in once via `?token=` and the agent sets an `HttpOnly` cookie so the panel stays connected without passing secrets in every URL.
- **Standalone Windows release:** Ships as a self-contained `.exe` zip—no .NET SDK installation required.

## Quick Start

### 1. Run the Windows Agent
1. Download `PhoneBoxAgent-Lite-win-x64.zip` from the [latest release](https://github.com/basavarajpatil660/phonebox/releases/latest).
2. Extract the entire zip folder (keep `PhoneBoxAgent.exe`, `www-legacy/`, and the `.json` files together).
3. Double-click `PhoneBoxAgent.exe` (it runs in the Windows system tray).

> **Note:** Because this is an unsigned community build, Windows SmartScreen may show a warning on first launch. Click **More info → Run anyway** if you trust the build, or compile it yourself from source.

### 2. Open the Legacy Kiosk on Your Device
1. Open the agent settings on your PC at `http://127.0.0.1:8765` (or double-click the tray icon) to configure your widgets, pages, and LAN token.
2. On your old phone or tablet, open any supported browser (e.g., Firefox 68+ or any modern browser) and navigate to:
   ```text
   http://<your-pc-ip>:<port>/kiosk/?token=<your-token>
   ```
3. Full-screen or pin the page and use it as your dedicated desk dashboard.

## What You Can Display

| Category | Examples |
|---|---|
| **PC monitoring** | CPU, GPU, RAM, VRAM, disks, network, ping, charts, and active processes |
| **AI coding** | Local coding sessions and quota trackers |
| **Touch controls** | App/URL shortcuts, macros, audio, microphone, media, and OBS controls |
| **Everyday utilities** | Now Playing with artwork proxy, clocks, weather, notes, checklists, and timers |
| **Automation** | Webhooks, MQTT, Home Assistant, and battery/smart-plug hooks |

## Building From Source

Requires the **.NET 10 SDK** on Windows:

```powershell
dotnet publish .\agent\PhoneBox.Agent -c Release -f net10.0-windows10.0.19041.0 -r win-x64 --self-contained true -p:PublishSingleFile=true -o .\dist\PhoneBoxAgent-Lite-win-x64
```

## Documentation

Guides for widgets, appearance, Control Deck, and integrations are in the [`docs/`](docs/) folder:

- [User guide](docs/GUIDE.md)
- [Appearance](docs/APPEARANCE.md)
- [Control Deck](docs/CONTROL-DECK.md)
- [Development](docs/DEVELOPMENT.md)
- [Privacy policy](PRIVACY.md)

## Credits & License

PhoneBox Lite is a fork of [PhoneBox](https://github.com/ersinkoc/phonebox) originally created by [ersinkoc](https://github.com/ersinkoc).
Project write-up by [Basavaraj Patil](https://basavaraj.dev/projects/phonebox-lite).

Released under the [MIT License](LICENSE).
