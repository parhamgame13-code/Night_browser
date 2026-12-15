'use strict';

// Encryption at rest for the secret fields inside store.json (proxy passwords, TOTP secrets,
// MCP/API tokens, imported cookie values, change-IP URLs).
//
// Two backends, chosen per value and recorded in the ciphertext prefix:
//   enc:v1:ss:<base64>   Electron safeStorage (OS keychain / DPAPI / libsecret), injected by main.
//   enc:v1:aes:<base64>  AES-256-GCM with a random key in <dataDir>/store.key (mode 0600).
//
// safeStorage is preferred when it is genuinely backed by the OS. On Linux, Electron falls back
// to a hard-coded "basic_text" password when no keyring is present; that is weaker than a random
// key file, so basic_text (and unknown backends) use the AES fallback instead.
//
// Honest limit of the AES fallback: it protects store.json on its own (a leaked/copied file,
// a backup, a screenshot of the JSON). It does NOT protect against theft of the whole data
// folder, because the key file lives next to store.json. The 0700 data dir / 0600 files are the
// second layer there. safeStorage does not have that limit: the key stays in the OS keychain.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PREFIX = 'enc:v1:';
const KEY_FILE = 'store.key';
// Linux safeStorage backends that are backed by a real keyring.
const STRONG_LINUX_BACKENDS = new Set(['gnome_libsecret', 'kwallet', 'kwallet5', 'kwallet6']);

function isEncrypted(value) {
  return typeof value === 'string' && value.startsWith(PREFIX);
}

function safeStorageUsable(safeStorage) {
  if (!safeStorage || typeof safeStorage.encryptString !== 'function'
    || typeof safeStorage.decryptString !== 'function') return false;
  try {
    if (typeof safeStorage.isEncryptionAvailable === 'function'
      && !safeStorage.isEncryptionAvailable()) return false;
    if (process.platform === 'linux' && typeof safeStorage.getSelectedStorageBackend === 'function') {
      return STRONG_LINUX_BACKENDS.has(safeStorage.getSelectedStorageBackend());
    }
    return true;
  } catch {
    return false;
  }
}

function createSecretBox({ dir, safeStorage = null } = {}) {
  if (!dir) throw new Error('createSecretBox needs a data directory');
  const useSafeStorage = safeStorageUsable(safeStorage);
  let cachedKey = null;

  function ensureDir() {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    // mkdir mode is masked by umask and ignored for an existing dir; tighten explicitly.
    // Best-effort: Windows ACLs do not map to POSIX modes.
    if (process.platform !== 'win32') {
      try { fs.chmodSync(dir, 0o700); } catch { /* keep going */ }
    }
  }

  function loadKey() {
    if (cachedKey) return cachedKey;
    ensureDir();
    const keyPath = path.join(dir, KEY_FILE);
    try {
      const raw = fs.readFileSync(keyPath, 'utf8').trim();
      const key = Buffer.from(raw, 'base64');
      if (key.length !== 32) throw new Error('store key file is corrupt (expected 32 bytes)');
      cachedKey = key;
      return cachedKey;
    } catch (err) {
      if (err.code !== 'ENOENT') throw err;
    }
    const key = crypto.randomBytes(32);
    try {
      // 'wx' so two processes racing on first run cannot each write a different key.
      fs.writeFileSync(keyPath, `${key.toString('base64')}\n`, { mode: 0o600, flag: 'wx' });
      cachedKey = key;
    } catch (err) {
      if (err.code !== 'EEXIST') throw err;
      const raw = fs.readFileSync(keyPath, 'utf8').trim();
      cachedKey = Buffer.from(raw, 'base64');
      if (cachedKey.length !== 32) throw new Error('store key file is corrupt (expected 32 bytes)');
    }
    if (process.platform !== 'win32') {
      try { fs.chmodSync(keyPath, 0o600); } catch { /* keep going */ }
    }
    return cachedKey;
  }

  function encryptAes(plain) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', loadKey(), iv);
    const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `${PREFIX}aes:${Buffer.concat([iv, tag, body]).toString('base64')}`;
  }

  function decryptAes(payload) {
    const blob = Buffer.from(payload, 'base64');
    if (blob.length < 12 + 16) throw new Error('encrypted secret is truncated');
    const iv = blob.subarray(0, 12);
    const tag = blob.subarray(12, 28);
    const body = blob.subarray(28);
    const decipher = crypto.createDecipheriv('aes-256-gcm', loadKey(), iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  }

  return {
    backend: useSafeStorage ? 'safeStorage' : 'aes-key-file',
    isEncrypted,

    // Empty/null secrets stay as they are so "no password" remains distinguishable and the
    // file does not grow ciphertext for unset fields. Already-encrypted values pass through,
    // which makes encrypt idempotent (safe if a value is ever round-tripped twice).
    encrypt(value) {
      if (value === null || value === undefined || value === '') return value;
      const plain = String(value);
      if (isEncrypted(plain)) return plain;
      if (useSafeStorage) {
        try {
          return `${PREFIX}ss:${safeStorage.encryptString(plain).toString('base64')}`;
        } catch {
          // Keychain vanished mid-session; fall through to the key file rather than
          // writing plaintext or failing the whole save.
        }
      }
      return encryptAes(plain);
    },

    // Legacy plaintext (pre-encryption store files) is returned unchanged; the store detects
    // it and re-saves, which migrates it to ciphertext.
    decrypt(value) {
      if (value === null || value === undefined || value === '') return value;
      const text = String(value);
      if (!isEncrypted(text)) return text;
      const rest = text.slice(PREFIX.length);
      if (rest.startsWith('aes:')) return decryptAes(rest.slice(4));
      if (rest.startsWith('ss:')) {
        if (!safeStorage || typeof safeStorage.decryptString !== 'function') {
          throw new Error('this store was encrypted with the OS keychain (safeStorage), '
            + 'which is not available in this process');
        }
        return safeStorage.decryptString(Buffer.from(rest.slice(3), 'base64'));
      }
      throw new Error('unknown encrypted secret format');
    },
  };
}

module.exports = { createSecretBox, isEncrypted, KEY_FILE };
