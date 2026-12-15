const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createSecretBox, isEncrypted } = require('../src/secrets');
const { createStore } = require('../src/store');

function tmpDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'night-secrets-'));
}

const DUMMY = {
  proxyPassword: 'dummy-proxy-password-123',
  fallbackPassword: 'dummy-fallback-password-456',
  savedPassword: 'dummy-saved-password-789',
  upstreamPassword: 'dummy-upstream-password-000',
  totp: 'JBSWY3DPEHPK3PXP',
  cookie: 'dummy-cookie-value-abc',
  changeIp: 'https://provider.example/rotate?key=dummy-rotation-token',
  apiToken: 'dummy-api-token-xyz',
  mcpToken: 'dummy-mcp-token-xyz',
};

function seedStore(dir, options) {
  const store = createStore(dir, options);
  const profile = store.saveProfile({
    name: 'Secret profile',
    proxy: { type: 'http', host: 'proxy.example', port: 8000, username: 'u', password: DUMMY.proxyPassword },
    fallback: {
      mode: 'proxy',
      proxy: { type: 'socks5', host: 'fb.example', port: 1080, username: 'u', password: DUMMY.fallbackPassword },
    },
    totp: { secret: DUMMY.totp },
    cookies: [{ name: 'session', value: DUMMY.cookie, domain: '.example.com' }],
    changeIpUrl: DUMMY.changeIp,
  });
  store.saveProxy({
    name: 'saved', type: 'http', host: 'saved.example', port: 3128, username: 'u', password: DUMMY.savedPassword,
  });
  store.setSettings({
    apiToken: DUMMY.apiToken,
    mcp: { enabled: true, token: DUMMY.mcpToken },
    upstreamProxy: {
      enabled: true,
      proxy: { type: 'http', host: 'up.example', port: 8080, username: 'u', password: DUMMY.upstreamPassword },
    },
  });
  return { store, profile };
}

test('secret box round-trips and is idempotent (AES key-file fallback)', () => {
  const dir = tmpDir();
  const box = createSecretBox({ dir });
  assert.equal(box.backend, 'aes-key-file');
  const cipher = box.encrypt('hello secret');
  assert.ok(isEncrypted(cipher));
  assert.ok(!cipher.includes('hello'));
  assert.equal(box.decrypt(cipher), 'hello secret');
  assert.equal(box.encrypt(cipher), cipher);
  assert.equal(box.encrypt(''), '');
  assert.equal(box.encrypt(null), null);
  assert.equal(box.decrypt('legacy-plaintext'), 'legacy-plaintext');
  // A fresh box over the same dir (app restart) decrypts with the same key file.
  assert.equal(createSecretBox({ dir }).decrypt(cipher), 'hello secret');
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(path.join(dir, 'store.key')).mode & 0o777, 0o600);
  }
});

test('secret box prefers a working safeStorage backend', () => {
  const dir = tmpDir();
  // Minimal stand-in for Electron safeStorage (reversible transform, not real crypto).
  const fake = {
    isEncryptionAvailable: () => true,
    getSelectedStorageBackend: () => 'gnome_libsecret',
    encryptString: (plain) => Buffer.from(`ss:${plain}`, 'utf8'),
    decryptString: (buf) => buf.toString('utf8').slice(3),
  };
  const box = createSecretBox({ dir, safeStorage: fake });
  assert.equal(box.backend, 'safeStorage');
  const cipher = box.encrypt('keychain secret');
  assert.ok(cipher.startsWith('enc:v1:ss:'));
  assert.equal(box.decrypt(cipher), 'keychain secret');
  assert.equal(fs.existsSync(path.join(dir, 'store.key')), false);
});

test('store.json contains no plaintext secret, and values survive a reload', () => {
  const dir = tmpDir();
  const { profile } = seedStore(dir);
  const raw = fs.readFileSync(path.join(dir, 'store.json'), 'utf8');
  for (const secret of Object.values(DUMMY)) {
    assert.ok(!raw.includes(secret), `store.json leaks ${secret}`);
  }
  assert.ok(raw.includes('enc:v1:'));
  if (process.platform !== 'win32') {
    assert.equal(fs.statSync(path.join(dir, 'store.json')).mode & 0o777, 0o600);
    assert.equal(fs.statSync(dir).mode & 0o777, 0o700);
  }

  const reloaded = createStore(dir);
  const loaded = reloaded.getProfile(profile.id);
  assert.equal(loaded.proxy.password, DUMMY.proxyPassword);
  assert.equal(loaded.fallback.proxy.password, DUMMY.fallbackPassword);
  assert.equal(loaded.totp.secret, DUMMY.totp);
  assert.equal(loaded.cookies[0].value, DUMMY.cookie);
  assert.equal(loaded.changeIpUrl, DUMMY.changeIp);
  assert.equal(reloaded.listProxies()[0].password, DUMMY.savedPassword);
  const settings = reloaded.getSettings();
  assert.equal(settings.apiToken, DUMMY.apiToken);
  assert.equal(settings.mcp.token, DUMMY.mcpToken);
  assert.equal(settings.upstreamProxy.proxy.password, DUMMY.upstreamPassword);
});

test('a legacy plaintext store.json loads and is migrated to ciphertext', () => {
  const dir = tmpDir();
  const legacy = {
    profiles: [{
      id: 'p_legacy', number: 1, name: 'Legacy', kernel: 'chrome', os: 'windows',
      proxy: { type: 'http', host: 'proxy.example', port: 8000, username: 'u', password: DUMMY.proxyPassword },
      totp: { secret: DUMMY.totp },
      cookies: [{ name: 'session', value: DUMMY.cookie, domain: '.example.com' }],
      changeIpUrl: DUMMY.changeIp,
    }],
    proxies: [],
    extensions: [],
    settings: { apiToken: DUMMY.apiToken, mcp: { enabled: true, token: DUMMY.mcpToken } },
    nextNumber: 2,
  };
  fs.writeFileSync(path.join(dir, 'store.json'), JSON.stringify(legacy, null, 2));

  const store = createStore(dir);
  const profile = store.getProfile('p_legacy');
  assert.equal(profile.proxy.password, DUMMY.proxyPassword);
  assert.equal(profile.totp.secret, DUMMY.totp);
  assert.equal(store.getSettings().mcp.token, DUMMY.mcpToken);

  const raw = fs.readFileSync(path.join(dir, 'store.json'), 'utf8');
  for (const secret of [DUMMY.proxyPassword, DUMMY.totp, DUMMY.cookie, DUMMY.changeIp, DUMMY.apiToken, DUMMY.mcpToken]) {
    assert.ok(!raw.includes(secret), `migration left ${secret} in plaintext`);
  }
});

test('profile export redacts secrets; import still accepts old exports with secrets', () => {
  const dir = tmpDir();
  const { store, profile } = seedStore(dir);
  const payload = store.exportProfiles([profile.id]);
  assert.equal(payload.secretsRedacted, true);
  const exported = JSON.stringify(payload);
  for (const secret of Object.values(DUMMY)) {
    assert.ok(!exported.includes(secret), `export leaks ${secret}`);
  }
  assert.equal(payload.profiles[0].proxy.password, '');
  assert.equal(payload.profiles[0].fallback.proxy.password, '');
  assert.equal(payload.profiles[0].totp, null);
  assert.deepEqual(payload.profiles[0].cookies, []);
  assert.equal(payload.profiles[0].changeIpUrl, null);
  // Non-secret configuration survives the export/import round-trip.
  const target = createStore(tmpDir());
  const imported = target.importProfiles(payload);
  assert.equal(imported[0].proxy.host, 'proxy.example');

  // Old (pre-redaction) export shape, with plaintext secrets, still imports.
  const oldPayload = {
    version: 1,
    profiles: [{
      name: 'Old export',
      proxy: { type: 'http', host: 'old.example', port: 8000, username: 'u', password: DUMMY.proxyPassword },
      totp: { secret: DUMMY.totp },
    }],
  };
  const oldImported = target.importProfiles(oldPayload);
  assert.equal(oldImported[0].proxy.password, DUMMY.proxyPassword);
  assert.equal(oldImported[0].totp.secret, DUMMY.totp);
});
