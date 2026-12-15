# Changelog

This fork tracks [ppouria/morph-browser](https://github.com/ppouria/morph-browser) (MIT),
merged through upstream v1.9.0. Entries below cover what this fork changed on top of upstream,
plus upstream merges.

## 1.10.2 — release no longer blocked by macOS runner queue

- The publish job now runs even if the macOS build is cancelled waiting for
  a runner, so Windows/Linux installers always attach to the release.

## 1.10.1 — fix Linux packaging

- Restore author email and set the Linux .deb maintainer; the 1.10.0 Linux
  build failed at the .deb step, so no installers were attached to that
  release. Windows and macOS builds were unaffected.

## 1.10.0 — merge upstream 1.9.0 (Chrome downloads on Windows)

- Merged upstream v1.9.0: Google Chrome versions now download on Windows from Google's update
  server (version-pinned official installer, SHA-256 verified, unpacked without installing),
  compressed/resumable downloads, Windows version detection without opening a browser window,
  README download table and screenshots. Night branding, hardening and the fork update feed
  are unchanged; download links and badges point at this fork.
- Hardening on the new download path: the update-server answer is only accepted with a
  `dl.google.com` / `*.gvt1.com` download base — an arbitrary https host in the response is
  rejected (the published SHA-256 still pins the exact installer bytes).
- Version is 1.10.0 because upstream released 1.9.0 and this fork's v1.9.0 tag already exists.

## 1.9.0 — Night Browser: fork hardening, consistency pass and NightNote rebrand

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
  subject + SHA-256 fingerprint shown, man-in-the-middle warning) or via `NIGHT_TRUSTED_CA_FILE` (`MORPH_TRUSTED_CA_FILE` still accepted)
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
  and threw on the Host header. The relay now uses explicit HTTP/HTTPS agents, so Night Browser only ever
  routes through its own configured proxies.
- WebGL was disabled entirely on GPU-less Linux hosts (VMs, headless servers). It now falls back
  to SwiftShader (`--enable-unsafe-swiftshader`, plus `--use-gl=angle --use-angle=swiftshader-webgl`
  when no `/dev/dri` exists). Hosts with a real GPU are unaffected.
- `browser_screenshot` no longer stalls for the full 30 s Playwright font wait: it caps at 10 s
  and falls back to a raw CDP capture.

### Rebrand

- The fork is now **Night Browser**, part of the NightNote family: product/package name
  (`night-browser`), app id (`dev.nightbrowser.app`), window and sidebar branding, Night
  Traffic Saver / Night Tab Snoozer built-in extensions, MCP server and client-config name
  (`night-browser`), installer/artifact names
  (`night-browser-1.9.0-windows-setup.exe`, `-windows-portable.exe`, …) and a Night moon logo
  in the UI. Upstream Morph Browser credit and MIT attribution are kept in the README, About
  card and LICENSE.
- Data directory renamed to `night-browser` with automatic migration from `morph-browser`
  (and the older `browser-manager`), including downloaded-kernel paths. Existing profiles,
  settings and encrypted secrets carry over. `MORPH_TRUSTED_CA_FILE` remains accepted as a
  legacy alias for `NIGHT_TRUSTED_CA_FILE`.
- The packaged app/installer icon is still the upstream icon for now (binary assets are not
  yet rebranded); everything else user-visible carries the Night name.

### Project

- README rewritten for the fork (provenance, fork changes, MCP client config + security warnings,
  troubleshooting, honest detection-risk section), this changelog added, package metadata and the
  auto-update feed point at `parhamgame13-code/Night_browser` so updates cannot silently replace
  the fork with an upstream build.
- Test suite grown from 164 to 183 tests (trusted-CA parsing/store, geo resolution matrix,
  env-proxy relay regression, SwiftShader flag gating, data-directory migration).
