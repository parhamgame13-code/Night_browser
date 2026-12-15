const { test } = require('node:test');
const assert = require('node:assert/strict');
const { planGeo } = require('../src/geo');
const { resolveFingerprint } = require('../src/fingerprint');
const { DEFAULT_FINGERPRINT } = require('../src/store');

const APP = { type: 'http', host: 'app-proxy.test', port: 3128 };
const PROFILE_PROXY = { type: 'http', host: 'profile-proxy.test', port: 8080 };

function profile({ noProxy = false, timezone = 'real', language = 'real', location = 'real' } = {}) {
  return {
    noProxy,
    fingerprint: {
      timezone: { mode: timezone, value: 'Europe/Berlin' },
      language: { mode: language, value: 'de-DE' },
      displayLanguage: { mode: 'language', value: 'de-DE' },
      location: { mode: location, latitude: 52.52, longitude: 13.405 },
    },
  };
}

test('profile proxy only: it is the exit, lookup goes straight through it', () => {
  const plan = planGeo({ profile: profile(), chosenProxy: PROFILE_PROXY, upstream: null });
  assert.equal(plan.exitProxy, PROFILE_PROXY);
  assert.equal(plan.lookupUpstream, null);
  assert.equal(plan.autoGeo, true);
  assert.equal(plan.shouldLookup, true);
});

test('app proxy only: it is the exit and real fields align to it', () => {
  const plan = planGeo({ profile: profile(), chosenProxy: null, upstream: APP });
  assert.equal(plan.exitProxy, APP);
  assert.equal(plan.lookupUpstream, null);
  assert.equal(plan.autoGeo, true);
  assert.equal(plan.shouldLookup, true);
});

test('both proxies: profile proxy is the exit, lookup chains through the app proxy', () => {
  const plan = planGeo({ profile: profile(), chosenProxy: PROFILE_PROXY, upstream: APP });
  assert.equal(plan.exitProxy, PROFILE_PROXY);
  assert.equal(plan.lookupUpstream, APP);
  assert.equal(plan.shouldLookup, true);
});

test('no proxy profile never aligns to the app proxy', () => {
  const plan = planGeo({ profile: profile({ noProxy: true, timezone: 'ip' }), chosenProxy: null, upstream: APP });
  assert.equal(plan.exitProxy, null);
  assert.equal(plan.autoGeo, false);
  assert.equal(plan.shouldLookup, false);
});

test('no proxies at all: no lookup', () => {
  const plan = planGeo({ profile: profile(), chosenProxy: null, upstream: null });
  assert.equal(plan.exitProxy, null);
  assert.equal(plan.shouldLookup, false);
});

test('alignment off: real fields do not follow the app proxy, explicit IP fields still look up', () => {
  const real = planGeo({ profile: profile(), chosenProxy: null, upstream: APP, autoMatchGeo: false });
  assert.equal(real.autoGeo, false);
  assert.equal(real.shouldLookup, false);

  const ip = planGeo({
    profile: profile({ timezone: 'ip', language: 'custom', location: 'custom' }),
    chosenProxy: null,
    upstream: APP,
    autoMatchGeo: false,
  });
  assert.equal(ip.autoGeo, false);
  assert.equal(ip.shouldLookup, true);
});

test('custom values win over the app-proxy geo result', () => {
  const fingerprint = JSON.parse(JSON.stringify(DEFAULT_FINGERPRINT));
  fingerprint.timezone = { mode: 'custom', value: 'Europe/Berlin' };
  fingerprint.language = { mode: 'custom', value: 'de-DE' };
  fingerprint.location = { mode: 'custom', prompt: 'ask', latitude: 52.52, longitude: 13.405, accuracy: 100 };
  const geo = { timezone: 'America/Chicago', countryCode: 'US', latitude: 41.88, longitude: -87.63 };
  const resolved = resolveFingerprint(fingerprint, { geo, autoGeo: true });
  assert.equal(resolved.timezone, 'Europe/Berlin');
  assert.equal(resolved.language, 'de-DE');
  assert.deepEqual(resolved.location, { latitude: 52.52, longitude: 13.405 });
});

test('real fields follow the app-proxy geo result when alignment is on', () => {
  const fingerprint = JSON.parse(JSON.stringify(DEFAULT_FINGERPRINT));
  const geo = { timezone: 'America/Chicago', countryCode: 'US', latitude: 41.88, longitude: -87.63 };
  const resolved = resolveFingerprint(fingerprint, { geo, autoGeo: true });
  assert.equal(resolved.timezone, 'America/Chicago');
  assert.equal(resolved.language, 'en-US');
  assert.deepEqual(resolved.location, { latitude: 41.88, longitude: -87.63 });
});
