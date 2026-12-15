# Changelog

This fork is based on [ppouria/morph-browser](https://github.com/ppouria/morph-browser) v1.8.0
(MIT). Entries below cover only what this fork changed on top of upstream.

## 1.9.0 — fork hardening and consistency pass

### Security

- Secret fields in `store.json` (proxy passwords everywhere, per-profile 2FA secret, MCP token,
  API token, imported cookie values, change-IP URL) are encrypted at rest: Electron `safeStorage`
  (OS keychain) when a real keyring exists, otherwise AES-256-GCM with a random `0600` key file.
  Linux `basic_text` is rejected as weaker than the key file. Legacy plaintext stores migrate
  transparently on first load. Data directory `0700`, `store.json`/`store.key` `0600` on POSIX.
- Profile exports are redacted: no proxy passwords, 2FA secret, cookie values or change-IP URL in
  exported JSON. Import still accepts older exports that contain them.
- MCP authentication is `Authorization: Bearer` header only; `?token=` query strings are rejected
  (URLs leak into logs). `browser_evaluate` is opt-in via a toggle in the MCP tab, off by default,
  and not registered at all while off. MCP profile tools never return stored secrets.

### Features

- Trusted-CA opt-in for TLS-intercepting networks: add a CA in Settings (paste or import PEM,
  subject + SHA-256 fingerprint shown, man-in-the-middle warning) or via `MORPH_TRUSTED_CA_FILE`
  for headless operation. Chromium profiles trust exactly those issuer keys via
  `--ignore-certificate-errors-spki-list`; every other certificate error still blocks. Non-CA,
  expired or unparseable certificates are rejected. Deliberately not exposed through MCP. Firefox
  profiles are not covered (own trust store).
- Geo alignment now follows the effective exit: a profile proxy wins when set, otherwise the app
  proxy is the exit and timezone/language/location align to it. "No proxy" profiles never align to
  the app proxy. The app proxy records its exit country when saved (and after the first successful
  launch lookup), giving it the same country fallback as saved proxies.

### Fixes

- Geo/proxy lookups broke silently on machines exporting `http_proxy` with
  `NODE_USE_ENV_PROXY=1`: Node rewrote the relay's forward requests through the ambient env proxy
  and threw on the Host header. The relay now uses explicit HTTP/HTTPS agents, so Morph only ever
  routes through its own configured proxies.
- WebGL was disabled entirely on GPU-less Linux hosts (VMs, headless servers). It now falls back
  to SwiftShader (`--enable-unsafe-swiftshader`, plus `--use-gl=angle --use-angle=swiftshader-webgl`
  when no `/dev/dri` exists). Hosts with a real GPU are unaffected.
- `browser_screenshot` no longer stalls for the full 30 s Playwright font wait: it caps at 10 s
  and falls back to a raw CDP capture.

### Project

- README rewritten for the fork (provenance, fork changes, MCP client config + security warnings,
  troubleshooting, honest detection-risk section), this changelog added, package metadata and the
  auto-update feed point at `parhamgame13-code/Night_browser` so updates cannot silently replace
  the fork with an upstream build.
- Test suite grown from 164 to 179 tests (trusted-CA parsing/store, geo resolution matrix,
  env-proxy relay regression, SwiftShader flag gating).
