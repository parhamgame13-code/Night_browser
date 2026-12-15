const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { DATA_DIR_NAME, resolveDataDir } = require('../src/data-dir');

function appData(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'night-data-dir-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  return dir;
}

test('fresh install uses the night-browser data directory', (t) => {
  const base = appData(t);
  assert.equal(DATA_DIR_NAME, 'night-browser');
  assert.equal(resolveDataDir(base), path.join(base, 'night-browser'));
});

test('morph-browser data migrates to night-browser with kernel pointers rewritten', (t) => {
  const base = appData(t);
  const legacy = path.join(base, 'morph-browser');
  fs.mkdirSync(path.join(legacy, 'browsers', 'chrome', '161'), { recursive: true });
  fs.writeFileSync(path.join(legacy, 'store.json'), '{"profiles":[]}');
  const pointer = path.join(legacy, 'browsers', 'chrome', '161', 'executable.txt');
  fs.writeFileSync(pointer, path.join(legacy, 'browsers', 'chrome', '161', 'chrome'));

  const target = resolveDataDir(base);
  assert.equal(target, path.join(base, 'night-browser'));
  assert.equal(fs.existsSync(legacy), false);
  assert.equal(fs.readFileSync(path.join(target, 'store.json'), 'utf8'), '{"profiles":[]}');
  assert.equal(
    fs.readFileSync(path.join(target, 'browsers', 'chrome', '161', 'executable.txt'), 'utf8'),
    path.join(target, 'browsers', 'chrome', '161', 'chrome'),
  );
});

test('browser-manager data migrates when there is no morph-browser folder', (t) => {
  const base = appData(t);
  fs.mkdirSync(path.join(base, 'browser-manager'), { recursive: true });
  fs.writeFileSync(path.join(base, 'browser-manager', 'store.json'), '{}');
  const target = resolveDataDir(base);
  assert.ok(fs.existsSync(path.join(target, 'store.json')));
  assert.equal(fs.existsSync(path.join(base, 'browser-manager')), false);
});

test('existing night-browser data wins and legacy folders are left untouched', (t) => {
  const base = appData(t);
  fs.mkdirSync(path.join(base, 'night-browser'), { recursive: true });
  fs.mkdirSync(path.join(base, 'morph-browser'), { recursive: true });
  fs.writeFileSync(path.join(base, 'night-browser', 'store.json'), '{"current":true}');
  fs.writeFileSync(path.join(base, 'morph-browser', 'store.json'), '{"legacy":true}');
  const target = resolveDataDir(base);
  assert.equal(fs.readFileSync(path.join(target, 'store.json'), 'utf8'), '{"current":true}');
  assert.ok(fs.existsSync(path.join(base, 'morph-browser', 'store.json')));
});
