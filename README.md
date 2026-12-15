<p align="center">
  <img src="src/renderer/logo.svg" alt="Night Browser logo" width="128" height="128">
</p>

<h1 align="center">Night Browser 🌙</h1>

<p align="center">
  Isolated browser profiles with their own data, proxy and fingerprint.<br>
  <a href="https://github.com/parhamgame13-code/Night_browser/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/parhamgame13-code/Night_browser?label=latest"></a>
  <a href="https://github.com/parhamgame13-code/Night_browser/releases"><img alt="Downloads" src="https://img.shields.io/github/downloads/parhamgame13-code/Night_browser/total"></a>
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/github/license/parhamgame13-code/Night_browser"></a>
</p>

**Night Browser** is part of the **NightNote** family. It runs several isolated browser profiles on one computer. Each profile keeps its own
cookies, storage, cache, proxy and fingerprint, so accounts do not share a session. Everything stays
on the local machine: there is no account, no cloud sync and no team service. An optional local
[MCP](https://modelcontextprotocol.io) server lets an AI agent drive the profiles.

> **About this fork.** Night Browser is a fork of [ppouria/morph-browser](https://github.com/ppouria/morph-browser)
> (MIT, © 2026 ppouria), tracking upstream (merged through upstream v1.9.0) and maintained by
> [parhamgame13-code](https://github.com/parhamgame13-code) at
> [parhamgame13-code/Night_browser](https://github.com/parhamgame13-code/Night_browser). Upstream
> deserves the credit for the app itself; this fork adds a security-hardening and consistency pass:
>
> - **Secrets encrypted at rest** in `store.json` (proxy passwords, 2FA secret, MCP/API tokens,
>   imported cookies, change-IP URL) via the OS keychain (`safeStorage`) or an AES-256-GCM key
>   file, with transparent migration of legacy plaintext files and restrictive file permissions.
> - **Redacted profile exports** — exported JSON never contains secrets.
> - **MCP hardening** — Bearer-header auth only (no `?token=`), `browser_evaluate` opt-in and off
>   by default, profile tools never return stored secrets.
> - **Trusted-CA opt-in** for TLS-intercepting networks (Settings or `NIGHT_TRUSTED_CA_FILE`),
>   pinned by SPKI hash, with a clear man-in-the-middle warning. Never exposed through MCP.
> - **App-proxy geo alignment** — timezone/language/location follow the app proxy's exit when a
>   profile has no proxy of its own, plus a fix for geo lookups breaking on machines that set
>   `NODE_USE_ENV_PROXY`/`http_proxy`.
> - **Consistency fixes** — WebGL works on GPU-less Linux hosts (SwiftShader fallback) instead of
>   being disabled, and `browser_screenshot` falls back to a raw CDP capture instead of timing out.
>
> - **NightNote rebrand** — the app is Night Browser (window, installer, MCP server name,
>   built-in extensions, data folder), with automatic migration of Morph Browser data and
>   legacy aliases kept where scripts may rely on them.
>
> See [CHANGELOG.md](CHANGELOG.md) for the full list. Everything else below describes the app as a
> whole, upstream features included.

## Download

Latest version: **1.10.2**. Download the file for your system, run it, and create your first profile.

| System | Download | Notes |
| --- | --- | --- |
| Windows | [Installer (.exe)](https://github.com/parhamgame13-code/Night_browser/releases/download/v1.10.2/night-browser-1.10.2-windows-setup.exe) | Recommended; updates itself |
| Windows | [Portable (.exe)](https://github.com/parhamgame13-code/Night_browser/releases/download/v1.10.2/night-browser-1.10.2-windows-portable.exe) | No install; does not update itself |
| macOS (Apple Silicon) | [night-browser-1.10.2-macos-arm64.dmg](https://github.com/parhamgame13-code/Night_browser/releases/download/v1.10.2/night-browser-1.10.2-macos-arm64.dmg) | M1 and newer |
| macOS (Intel) | [night-browser-1.10.2-macos-x64.dmg](https://github.com/parhamgame13-code/Night_browser/releases/download/v1.10.2/night-browser-1.10.2-macos-x64.dmg) | |
| Linux | [AppImage](https://github.com/parhamgame13-code/Night_browser/releases/download/v1.10.2/night-browser-1.10.2-linux-x86_64.AppImage) | `chmod +x` it, then run; updates itself |
| Linux (Debian/Ubuntu) | [.deb](https://github.com/parhamgame13-code/Night_browser/releases/download/v1.10.2/night-browser-1.10.2-linux-amd64.deb) | `sudo apt install ./night-browser-1.10.2-linux-amd64.deb` |

Older versions and release notes are on the [releases page](https://github.com/parhamgame13-code/Night_browser/releases). The macOS builds are unsigned, so
the first launch may need **Open Anyway** in System Settings → Privacy & Security. Windows SmartScreen
may ask to confirm with **More info → Run anyway**.

Profile data is kept on update and uninstall, and data from Morph Browser installs migrates
automatically (see [Data location](#data-location)).

## Quick start

Requires Node.js 22 and npm.

```bash
git clone https://github.com/parhamgame13-code/Night_browser.git
cd Night_browser
npm install
npm start          # on Linux, if the sandbox refuses: npm start -- --no-sandbox
npm test           # full test suite
```

Create a profile, optionally give it a proxy, and launch it. The first tab is a connection check
page showing the exit IP, location, timezone/language the page sees, WebRTC status and which
services are reachable — verify a profile there before trusting it with an important account.
Prebuilt installers are attached to [GitHub releases](https://github.com/parhamgame13-code/Night_browser/releases);
see [Download](#download) below, or [Build installers](#build-installers) to build your own.

## Screenshots

![Profiles list with a running profile](docs/screenshots/profiles.png)

| Profile editor: pick a Chrome version | Chrome version downloading on Windows |
| --- | --- |
| ![New profile dialog with the Chrome version list](docs/screenshots/profile-editor.png) | ![Download progress for Chrome 156](docs/screenshots/chrome-download.png) |

| Connection check inside a running profile | Saved proxies |
| --- | --- |
| ![Start page of a running profile](docs/screenshots/running-profile.png) | ![Proxies page](docs/screenshots/proxies.png) |

The screenshots come from upstream and use test profiles and documentation-only addresses;
Night Browser shows the same UI with Night branding.

## Profiles

- Every profile has its own browser data folder, so logins, cookies and local storage are separate.
- Profiles can have a group, tags, a note and a numeric id.
- The note is shown as a chip in the list and on the profile's start page.
- A 2FA secret can be stored per profile; the current code is shown in the editor.
- Start tabs can be configured. For Chromium-based profiles, tabs that are open when a profile
  stops are restored on the next launch, with the information tab first.
- Duplicate a profile, export or import profiles as JSON, edit group and tags in bulk, or move
  profiles to the trash and restore them later. Exports are redacted: proxy passwords, the 2FA
  secret, imported cookie values and the change-IP URL are never written to an exported file
  (import still accepts older exports that contain them).

## Browsers

- Supported kernels: Google Chrome, Chrome for Testing, Chromium snapshot, ungoogled-chromium,
  Fingerprint Chromium, Brave, Thorium and Firefox.
- Google Chrome versions are downloaded on Linux (from Google's `.deb` pool) and on Windows (the
  official installer from Google's update server, unpacked without being installed). Windows offers
  the majors Google still serves, roughly the latest ten. macOS uses the installed Chrome.
  Firefox has no Windows archive, so an installed Firefox or a custom binary is used there.
- Linux arm64 has no Chrome for Testing or Chromium snapshot build; the other kernels are used.
- A missing build is downloaded when a profile using it starts. The sidebar shows the progress and
  the finished task.
- Installed builds can be inspected in Settings: size, open folder, remove one build or remove all
  builds of a kernel.
- A custom binary path can be set per profile for Chromium-based browsers.
- Each profile window uses the profile name as its title. On Linux the window icon also carries the
  profile number, so windows are easy to tell apart.

## Proxy alignment

- When a proxy has a reachable exit IP, the app reads its country, timezone and coordinates. By
  default the profile's **Real** timezone, language and location follow that country: a German exit
  gives `Europe/Berlin`, `de-DE` and a German `Accept-Language`/`navigator.languages` list.
- The exit that counts is the last proxy in the chain: a profile proxy wins when one is set,
  otherwise the app proxy is the exit and profiles align to it. A **No proxy** profile ignores the
  app proxy and never aligns to it. The app proxy records its exit country when it is saved, like a
  saved proxy, so the country fallback below works for it too.
- Custom values always win, and the alignment can be switched off in Settings.
- The lookup runs through the same app-proxy/profile-proxy chain as the browser. Rotating or
  country-mixing proxies can return a different country for each request, so use country-specific
  sticky sessions when consistency matters.
- If both IP providers are blocked, the country saved with the proxy is used as a fallback, so
  `Based on IP` still resolves to the proxy country (for example `DE` → `Europe/Berlin`) instead of
  leaking the host timezone. Custom timezone has a searchable list of every IANA zone.
- Every profile opens as a maximized window that fills the current display (windowed fullscreen), so
  it uses the real monitor resolution rather than the profile's spoofed screen. Normal browser chrome
  and the taskbar stay visible.

## Fingerprints

- User-agent (automatic or custom), operating system, timezone, language, screen size, fonts,
  WebGL vendor/renderer, WebGPU mode, CPU cores, device memory and WebRTC policy.
- Optional noise for canvas, WebGL images, audio, media devices, client rects and speech voices.
- New profiles can be randomized on creation: a GPU, screen, CPU, memory and font set that match the
  selected OS, with canvas, WebGL and audio noise enabled. Existing profiles are not changed.
- Fingerprint Chromium applies the fingerprint inside the browser (native), which is stronger than
  the DevTools-based spoofing used for the other Chromium kernels.
- Firefox supports user-agent, language and WebRTC, but not canvas, WebGL or font spoofing. Its
  timezone is set with the POSIX `TZ` variable, so it is honoured on Linux and macOS; Windows
  Firefox may keep the system timezone.

## Extensions

- The **Extensions** tab manages unpacked Chrome extensions globally. Enabled extensions are loaded
  into every Chromium profile before its first page, through the DevTools Extensions domain. This is
  required because Google Chrome 137+ ignores the old `--load-extension` switch.
- Two built-in extensions are included and enabled by default:
  - **Night Traffic Saver** blocks common ad and tracker domains, pauses autoplay until the user
    interacts, pauses media in hidden tabs, and removes speculative prefetch/prerender requests.
  - **Night Tab Snoozer** discards inactive background tabs after 20 minutes.
- Add any unpacked extension folder from the tab. Built-ins can be disabled but not deleted; local
  extensions can be removed. Firefox profiles do not use this manager.
- Chromium launches also disable background networking, component updates, sync, metrics, crash
  reporting and Safe Browsing pings, so browser housekeeping does not consume the profile proxy.

## MCP

- The **MCP** tab runs a Streamable HTTP MCP server with a bearer token. It is off by default; enable
  it there, then copy the generated client config.
- The listen address is configurable. Keep `127.0.0.1` for local-only access, use `0.0.0.0` for a
  Tailscale/LAN-facing server, or bind a specific interface address. The tab also has a public
  address field used in copied client configs, and lists detected interfaces (including `tailscale0`).
- Profile tools: list, read, create, edit, delete, launch and stop profiles. Browser tools use the
  open-source `playwright-core` package to attach to a running Chromium profile's DevTools port and
  offer navigation, ARIA snapshots, screenshots, clicks, typing, key presses and tab management.
  JavaScript evaluation (`browser_evaluate`) is arbitrary code execution in the page, so it is
  opt-in via a toggle in the MCP tab and off by default. Browser control is Chromium-only;
  Firefox profiles still support profile tools.
- The server is built with the official Model Context Protocol SDK. Every request needs the token
  shown in the tab, sent as an `Authorization: Bearer` header only (a `?token=` query string is
  not accepted, because URLs leak into logs). Profile tools never return stored secrets. When
  listening beyond loopback, protect the port with Tailscale ACLs or a firewall.
- Claude Desktop, Cursor and other remote-MCP clients can use the HTTP endpoint; clients that only
  support stdio can bridge through `npx -y mcp-remote` as shown in the tab. Windows config uses
  `npx.cmd`.

Client config (the MCP tab generates this with your real token filled in):

```json
{
  "mcpServers": {
    "night-browser": {
      "url": "http://127.0.0.1:19777/mcp",
      "headers": { "Authorization": "Bearer <token from the MCP tab>" }
    }
  }
}
```

For stdio-only clients:

```json
{
  "mcpServers": {
    "night-browser": {
      "command": "npx",
      "args": ["-y", "mcp-remote", "http://127.0.0.1:19777/mcp",
               "--header", "Authorization: Bearer <token from the MCP tab>"]
    }
  }
}
```

**MCP security.** Anyone holding the token can launch profiles and drive logged-in browsers, so
treat it like a password: keep the listen address on `127.0.0.1` unless you really need LAN/Tailscale
access, never commit a config containing the token, and regenerate it in the tab if it leaks.
`browser_evaluate` is arbitrary JavaScript execution in the page (full session access); it stays off
unless you toggle it on. Trusted-CA management is intentionally not an MCP tool.

## Android emulation

- A profile OS can be set to **Android (emulated)**. The desktop browser then reports an Android
  identity: reduced Chrome Android user agent, Client Hints (`Sec-CH-UA-Mobile`, platform, model,
  platform version, architecture, bitness and form factor), arm platform string, touch points and
  touch events, mobile viewport and DPR, portrait orientation, mobile `matchMedia` results,
  cellular connection, battery, vibration and a mobile media-device list.
- Device presets: Pixel 8, Pixel 8 Pro, Pixel 7, Galaxy S24, Galaxy S23 and Xiaomi 13. Each preset
  carries its own model, Android version, screen size, DPR, GPU and core count.
- Android is supported by the Chromium kernels only. Firefox and native Fingerprint Chromium modes
  cannot provide this identity, so Android profiles fall back to the injected emulation.
- This is a best-effort identity, not a real Android browser. TLS/JA3, HTTP/2 fingerprints, WebGL
  capability limits, font rasterisation and user behaviour still belong to the desktop browser, so
  advanced systems such as Google or Meta can still notice inconsistencies. For strong mobile
  detection resistance, use a real Android device/emulator or a cloud phone.

## Proxies

- Saved proxies and per-profile proxies are supported.
- Bulk import accepts one proxy per line in these formats:
  `host:port`, `host:port:user:pass`, `user:pass@host:port`, `socks5://user:pass@host:port`.
- Saving or checking a proxy reads its exit IP, country, city and country code, and shows a flag.
- A profile can have a fallback proxy. When the main proxy is unreachable at launch, the fallback is
  used and a warning is shown. With **No fallback**, the browser still opens on that proxy; if the
  proxy is down, pages fail as if there is no internet and traffic is never sent on the system route.
- A profile with its own proxy records the upload and download bytes that go through it. The total is
  shown in the **Traffic** column and can be reset in the profile editor. Traffic that only uses the
  app-wide proxy, with no profile proxy, is not counted. The Profiles page shows the combined total
  for every tracked profile.
- A profile can be set to **No proxy**. It then opens a direct connection and ignores the app-wide
  proxy. **App proxy** means no profile proxy, but the app-wide proxy still applies when enabled.
- A change-IP URL can be called before each launch.
- Chromium connects to a local relay, so the proxy password is never passed to the browser.
- Firefox's direct-failover preference is disabled, so a broken proxy behaves like no internet there
  too and never switches to the system route.

## App proxy

- Settings can route every profile through one app-level HTTP, HTTPS or SOCKS5 proxy.
- When a profile also has its own proxy, the two are chained: the browser connects to the app proxy
  first, and the profile proxy is reached through it. This applies to HTTP and HTTPS traffic alike,
  not only to CONNECT tunnels. A profile without a proxy uses the app proxy directly.
- The switch turns the chain off without deleting the saved proxy.
- Proxy checks and saved-proxy location lookups use the same chain, except when checking the app
  proxy itself.

## Trusted CAs

- Some networks re-sign TLS traffic with a private CA (corporate or sandbox TLS-intercepting
  proxies). Settings → **Trusted CAs** lets you add such a CA by pasting or importing its PEM
  certificate; Chromium profiles then accept certificates signed by exactly those CAs
  (`--ignore-certificate-errors-spki-list`), while every other certificate error still blocks the
  page. Nothing is trusted by default.
- **Warning:** a trusted CA can impersonate any site. Only add a CA you control or your network
  operator gave you, and check the SHA-256 fingerprint shown in Settings against the one they
  published. Non-CA, expired or unparseable certificates are rejected.
- For headless operation, `NIGHT_TRUSTED_CA_FILE=/path/to/ca.pem` adds CAs from a PEM file at
  startup without persisting them (the pre-rebrand name `MORPH_TRUSTED_CA_FILE` is still
  accepted as a legacy alias); they are listed in Settings as "from environment" and cannot be
  removed there.
- Adding a CA is deliberately GUI/env only — it is not exposed through MCP, so an agent cannot
  silently arrange a man-in-the-middle for the profiles it controls.
- Firefox profiles use their own trust store and are not covered; import the CA into Firefox
  manually if a Firefox profile must work behind such a proxy.

## Start page

- The first tab is a local connection check page. It shows the exit IP, location, WebRTC status and
  whether Google, YouTube, Facebook, Amazon, Cloudflare, GitHub, WhatsApp and X are reachable.
- The page shows the profile note and its number, and its tab title is the profile name.

## Settings

- Theme (system, light, dark) and table density.
- Remember window size and position.
- Open the check page on launch, and start the app when the system starts.
- Defaults for new profiles: kernel, operating system, screen, timezone, language and fingerprint
  randomisation.
- System Chromium path, installed build manager, data folder, reset settings.
- Update options: check on launch, download automatically, install on quit, or restart to update.

## Updates

- On launch the app checks the latest stable release of
  [this fork](https://github.com/parhamgame13-code/Night_browser/releases) on GitHub, downloads it
  when allowed, and offers "Restart to update". (Upstream releases are not used, so an update can
  never silently replace the fork's hardening with an upstream build.)
- "Check now" always asks GitHub. On a build that cannot update itself (deb, portable) it reports the
  newer version and opens the release page instead of downloading.
- Windows uses the NSIS installer and updates in place without touching profile data.
- Linux auto-update works for the AppImage, and Windows auto-update for the installer; the .deb
  and the portable build cannot update themselves.
- macOS auto-update requires a signed build. The CI builds are unsigned, so the first launch may
  need "Open Anyway" in System Settings.

## Run from source

Requires Node.js 22 and npm.

```bash
npm install
npm start
```

On Linux, if Chromium or Electron cannot start because of the sandbox, run:

```bash
npm start -- --no-sandbox
```

## Build installers

```bash
npm run dist -- --linux
npm run dist -- --win
npm run dist -- --mac
```

The GitHub Actions workflow builds Windows (installer and portable), macOS (dmg and zip) and Linux
(AppImage and deb) when a `v*` tag is pushed.

## Data location

- Linux: `~/.config/night-browser`
- Windows: `%APPDATA%\night-browser`
- macOS: `~/Library/Application Support/night-browser`

Upgrading from Morph Browser (or the older Browser Manager) migrates the existing
`morph-browser` / `browser-manager` data folder to `night-browser` automatically on first
launch, including profiles, settings, encrypted secrets and downloaded kernels. If a
`night-browser` folder already exists it wins and the legacy folder is left untouched.

`store.json` holds profiles, proxies, settings and any trusted CAs added in Settings (public
certificates only). Browser data lives in `profiles/<id>`, downloaded builds in `browsers/`. Secret
fields in `store.json` (proxy passwords, 2FA secret, MCP/API tokens, imported cookie values,
change-IP URL) are encrypted at rest — with the OS keychain via Electron `safeStorage` when a real
keyring exists (DPAPI on Windows, Keychain on macOS, libsecret/kwallet on Linux), otherwise
AES-256-GCM with a random key in `store.key` next to it. On Linux without a keyring, Electron's
`basic_text` fallback is deliberately not used; the key file is stronger. The data directory is
`0700` and `store.json`/`store.key` are `0600` on POSIX systems. Back up the whole folder to move
profiles to another machine; with `safeStorage`, secrets encrypted for one machine's keychain will
not decrypt on another, so re-enter proxy passwords/2FA secrets after such a move.

## Detection risk

Night Browser runs official Chromium-family desktop builds. A profile separates cookies, storage and cache,
and it changes many values a page can read: user agent, Client Hints, timezone, language, screen,
WebGL strings, touch support, noise and the proxy. But the browser underneath is still a desktop
Chromium binary, so there is no guarantee that a strict site will not notice something unusual or
link two profiles together.

Some parts cannot be changed from inside the browser:

- The TLS/JA3 and HTTP/2 fingerprints of the desktop network stack.
- The reputation of the exit IP. A datacenter/VPN exit — or worse, a rotating exit whose IP and
  even timezone change between launches — is visible to every site and is often the strongest
  signal a strict site acts on. No fingerprint setting fixes a bad IP.
- The real limits and behaviour of the GPU and graphics driver. Vendor and renderer strings can be
  replaced, but the capabilities stay those of the desktop machine. On a GPU-less host WebGL falls
  back to SwiftShader and the renderer string says so.
- Font rendering and text metrics. The browser can claim that a font exists and can add noise, but
  it cannot draw text exactly like a different operating system.
- Desktop-only APIs, real sensor data, timing, and human behaviour.
- Debugger/automation traces and crash or GPU timing.

That means a profile is not an invisibility cloak. For better results, use a clean,
country-consistent sticky residential or mobile proxy, keep timezone and language aligned with it,
keep one stable profile per account, and avoid changing the fingerprint on every launch. Test the
profile on a fingerprint-check page before using an important account.

Never use this project to bypass a provider's identity, payment or KYC checks, or its terms of
service.

## Troubleshooting

- **Every HTTPS page shows a privacy/certificate error, but other apps work.** Your network likely
  re-signs TLS with a private CA that the OS trusts but Chromium profiles do not. Add that CA under
  Settings → Trusted CAs (or `NIGHT_TRUSTED_CA_FILE`); see [Trusted CAs](#trusted-cas). Do not use
  `--ignore-certificate-errors` — it trusts every certificate, not just your network's CA.
- **Timezone/language stay on the host values despite a proxy.** Alignment needs a successful exit
  lookup or a saved proxy country. Check the proxy with the check button (which also records its
  country), make sure "Match timezone and language with the proxy IP" is on, and remember custom
  values always win. On machines that export `http_proxy` with `NODE_USE_ENV_PROXY=1`, older builds
  broke the lookup silently; this fork fixes that.
- **WebGL is disabled/unavailable in a profile.** On GPU-less Linux hosts this fork pins WebGL to
  SwiftShader automatically. If it still shows as unavailable, the kernel build may be too old or a
  custom launch flag is overriding the GPU settings.
- **The MCP client cannot connect.** The server is off by default; enable it in the MCP tab, copy
  the generated config (the token must be sent as an `Authorization: Bearer` header — query-string
  tokens are rejected), and check the listen address matches where the client runs.
- **A profile will not launch on Linux.** Try `npm start -- --no-sandbox` when running from source;
  downloaded Chromium builds have no setuid sandbox helper. The app also retries a profile launch
  without the sandbox once if Chromium refuses to start sandboxed.
- **Kernel download fails.** Some regions block Google's download hosts; set a custom binary path
  per profile, or pick a kernel whose builds are reachable from your network.

## Notes

- The app is local-only; it has no cloud sync, team management or RPA.
- Browser-level alignment cannot hide TLS/JA3, HTTP/2, WebGL capability or behaviour differences.
  Use a clean, country-consistent sticky proxy and keep one stable identity per account.
- Secrets are encrypted at rest (see Data location). Honest limit: when the OS keychain is not
  available, the AES key file sits in the same data folder, so that fallback protects a leaked
  or copied `store.json` on its own, not theft of the whole folder. With `safeStorage` the key
  stays in the OS keychain and the folder alone is not enough.
- Google's download hosts are unavailable in some regions, which blocks the Chrome and Chromium
  downloads there.
- Thorium has no public binary API, so it needs an installed copy or a custom binary path.
- Fingerprint spoofing lowers the chance of linking accounts, but no tool can guarantee that a site
  will not detect automation or connect accounts through IP, behaviour or payment data.

## License

MIT. See [LICENSE](LICENSE).
