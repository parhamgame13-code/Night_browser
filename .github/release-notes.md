# Night Browser 1.10.1 🌙

NightNote release of Night Browser — a hardened fork of
[ppouria/morph-browser](https://github.com/ppouria/morph-browser) (MIT, © 2026 ppouria),
merged through upstream v1.9.0. Isolated browser profiles, each with its own cookies, storage,
proxy and fingerprint, plus a local MCP server so an AI agent can drive the profiles.
Everything stays on your machine.

## New in 1.10.1 (from upstream 1.9.0)

- **Google Chrome versions download on Windows**, the same way they already did on Linux. The
  **Google Chrome** kernel on Windows now lists real versions and downloads the one a profile
  picks, instead of always using the installed Chrome.
- Builds come from Google's own update server with version pinning, the source Chrome itself and
  enterprise policy use. Every installer is the official signed build from `dl.google.com` and
  is checked against the SHA-256 Google publishes before it is unpacked.
- The browser is read out of the installer and unpacked with the system `tar`; nothing is
  installed system-wide, and every version lives in its own folder next to the others.
- Downloads use compressed transfer (about 250 MB instead of 500 MB), show the real progress,
  and resume after a dropped connection. The version list is fetched in the background at
  startup, and a major whose lookup fails is skipped instead of failing the whole list.
- On Windows the app no longer runs `chrome.exe --version` to detect a build's version (that
  opened a browser window); the version folder next to the binary is read instead.
- Google's update server only serves the most recent majors on Windows (roughly the last ten),
  so older versions are not offered there. Linux keeps its longer list; macOS still uses the
  installed Chrome.

## Night Browser highlights

- **NightNote rebrand.** The app is Night Browser everywhere: installer, window, MCP server
  name (`night-browser`), built-in Night Traffic Saver / Night Tab Snoozer extensions, and the
  `night-browser` data folder. Existing Morph Browser data migrates automatically on first
  launch — profiles, settings and encrypted secrets carry over.
- **Secrets encrypted at rest.** Proxy passwords, the per-profile 2FA secret, MCP/API tokens,
  imported cookies and change-IP URLs are encrypted in `store.json` (OS keychain via Electron
  `safeStorage`, otherwise AES-256-GCM with a `0600` key file). Legacy plaintext stores migrate
  transparently. Profile exports never contain secrets.
- **MCP hardening.** Bearer-header auth only (query-string tokens rejected),
  `browser_evaluate` is opt-in and off by default, and profile tools never return stored
  secrets.
- **Trusted-CA opt-in** for TLS-intercepting networks (Settings, or `NIGHT_TRUSTED_CA_FILE` for
  headless use; `MORPH_TRUSTED_CA_FILE` still accepted). Chromium profiles trust exactly those
  issuer keys via SPKI pinning; every other certificate error still blocks. Never exposed
  through MCP.
- **Geo alignment follows the effective exit.** Timezone/language/location align to the profile
  proxy when set, otherwise to the app proxy. "No proxy" profiles never align to the app proxy.
- **Consistency fixes.** WebGL works on GPU-less Linux hosts (SwiftShader fallback) instead of
  being disabled, and `browser_screenshot` no longer stalls on the Playwright font wait.

Full list: [CHANGELOG.md](https://github.com/parhamgame13-code/Night_browser/blob/main/CHANGELOG.md).

## Install

- **Windows:** `night-browser-1.10.1-windows-setup.exe` (installer, auto-updates) or
  `night-browser-1.10.1-windows-portable.exe` (portable, no auto-update)
- **macOS:** `night-browser-1.10.1-macos-arm64.dmg` / `night-browser-1.10.1-macos-x64.dmg`
  (unsigned — first launch may need "Open Anyway" in System Settings)
- **Linux:** `night-browser-1.10.1-linux-x86_64.AppImage` (auto-updates) or the
  `night-browser-1.10.1-linux-amd64.deb` package

Profile data is kept on update and uninstall.

## Limits, honestly

Browser-level alignment cannot hide TLS/JA3, HTTP/2 fingerprints, GPU capability, IP reputation
or behaviour. A datacenter or rotating exit IP is visible to every site and is often the
strongest signal a strict site acts on; use a clean, country-consistent sticky proxy and one
stable profile per account. Do not use this project to bypass identity, payment or KYC checks,
nor a provider's terms of service.
