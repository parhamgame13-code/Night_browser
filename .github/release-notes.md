# Night Browser 1.9.0 🌙

First NightNote release of Night Browser — a hardened fork of
[ppouria/morph-browser](https://github.com/ppouria/morph-browser) v1.8.0 (MIT, © 2026 ppouria).
Isolated browser profiles, each with its own cookies, storage, proxy and fingerprint, plus a
local MCP server so an AI agent can drive the profiles. Everything stays on your machine.

## Highlights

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

- **Windows:** `night-browser-1.9.0-windows-setup.exe` (installer, auto-updates) or
  `night-browser-1.9.0-windows-portable.exe` (portable, no auto-update)
- **macOS:** `night-browser-1.9.0-macos-arm64.dmg` / `night-browser-1.9.0-macos-x64.dmg`
  (unsigned — first launch may need "Open Anyway" in System Settings)
- **Linux:** `night-browser-1.9.0-linux-*.AppImage` (auto-updates) or the `.deb` package

Profile data is kept on update and uninstall.

## Limits, honestly

Browser-level alignment cannot hide TLS/JA3, HTTP/2 fingerprints, GPU capability, IP reputation
or behaviour. A datacenter or rotating exit IP is visible to every site and is often the
strongest signal a strict site acts on; use a clean, country-consistent sticky proxy and one
stable profile per account. Do not use this project to bypass identity, payment or KYC checks,
or a provider's terms of service.
