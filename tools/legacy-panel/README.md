# PhoneBox legacy kiosk panel

Builds `www-legacy/` for browsers that cannot run the current panel module graph, such as
Firefox 68.11.0 on Android 4.1.2.

What the build does:

- bundles `android/app/src/main/assets/www/main.js` and its widget modules into one classic
  `<script defer>` (`kiosk.js`), targeting ES2015 and removing every `type="module"` script;
- concatenates the five panel stylesheets into `kiosk.css` and removes
  `transition`, `animation`, `@keyframes`, `box-shadow`, `text-shadow`, `backdrop-filter`,
  `will-change` and `scroll-behavior`;
- keeps only the English `locale-*.js` entries (the source locale files are about 6 MB);
- adds browser fallbacks for the Kotlin `window.Android` bridge, including
  `window.PhoneBoxBridge`, a small `ResizeObserver` shim and an `EventSource` reader for
  `/agent/api/stream`.

## Build

```powershell
cd tools/legacy-panel
npm install
npm run build
```

Output: `www-legacy/` in the repository root.

## Run

Build `www-legacy/` first (above). The agent project copies the folder next to the executable
on build and publish; started from a source checkout it also finds the repository-root folder.

```powershell
# from the repository root
dotnet run --project agent/PhoneBox.Agent/PhoneBox.Agent.csproj `
  -f net10.0-windows10.0.19041.0 -- --port 8899
```

The kiosk listener starts on every interface on port `8767` by default. Open:

```text
http://<agent-lan-ip>:8767/kiosk?token=<token>
```

`GET http://127.0.0.1:8899/api/kiosk` (use the agent's local port) returns the exact URL and
token on the agent machine. The first request sets an HttpOnly `phonebox_kiosk` cookie and the
page removes `?token=` from its own address bar.

Environment variables:

- `PHONEBOX_KIOSK_PORT`: listener port (default `8767`).
- `PHONEBOX_KIOSK_TOKEN`: kiosk token. When unset, the agent's generated Wi-Fi token is used;
  set a separate one so the tablet never holds the phone's Wi-Fi key.
- `PHONEBOX_KIOSK_DIR`: serve a different built `www-legacy` directory.

The kiosk port is plain HTTP by design (the tablet's old browser cannot use the agent's pinned
TLS certificate). It is token-gated, serves only `/kiosk`, `/favicon.ico` and the panel API
paths already exposed over Wi-Fi, and refuses `/api/settings`, `/api/kiosk` and pairing
start/cancel. Allow the agent through the Windows firewall on the kiosk port.
