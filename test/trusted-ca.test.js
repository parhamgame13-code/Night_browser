const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parseTrustedCas, spkiFlag, publicView } = require('../src/trusted-ca');
const { createStore } = require('../src/store');

// Throwaway test CA (public certificate only; the key was discarded after generating it).
const TEST_CA_PEM = `-----BEGIN CERTIFICATE-----
MIIDTTCCAjWgAwIBAgIUNldNWiYKzLxpoSDV2lJ+6rzH4SIwDQYJKoZIhvcNAQEL
BQAwLjEWMBQGA1UEAwwNTW9ycGggVGVzdCBDQTEUMBIGA1UECgwLTW9ycGggVGVz
dHMwHhcNMjYxMjE1MTcxODA3WhcNMzYxMjEyMTcxODA3WjAuMRYwFAYDVQQDDA1N
b3JwaCBUZXN0IENBMRQwEgYDVQQKDAtNb3JwaCBUZXN0czCCASIwDQYJKoZIhvcN
AQEBBQADggEPADCCAQoCggEBALa+MhapSENsxh1xBsByAA8xCT4e8HShTG0zDSTP
ntk/se26lgFE8WaPkIWk30cI4AbXBV84cw3dT9SomJOBoC6+BTqp0V/C0YRy5Wpz
d+qyXSk0wV/stFnn+Ywjula7JAg30NA0dwciaJ1PT+ELIXxGHklrJ26eWkW9ICV8
l5WidZzRERztymCrpsgwGJQ4TyTZp1ue02bOt0wKT4yY2bVe30IeR2OP3SEFuJsJ
tOAq5sTPHvZhSSO3/NQYbTcGj62XKJqC91bJNIgrnEQEjYTZvnkUC2nL7sQyTYNu
+Fcc0zsu6XkqG58V8PbGeoS9qwBSVGtTG42HzgSsH38tz00CAwEAAaNjMGEwHQYD
VR0OBBYEFMTf389c2BxY/hr1xp6wcH7HTfSdMB8GA1UdIwQYMBaAFMTf389c2BxY
/hr1xp6wcH7HTfSdMA8GA1UdEwEB/wQFMAMBAf8wDgYDVR0PAQH/BAQDAgEGMA0G
CSqGSIb3DQEBCwUAA4IBAQBPTocnt9NzYTqFxA9pmkI6qykGYiGPjdYRSET/tSgj
8Qc66r0jTEAAbqb/D1YfR4Cj/ZVYjA89s3HdeM8o5mbHahdGhQtG0D2lZWil7g2a
mieOGSO7qsQmvoONSu0HdDaGMO0i8CelFqyWB/pRj+WH6+9IJ5JyYFm3cTfPpPtx
/+yHou40I+ai3epDqiz/HX0HULOWhO8z5BX4OigTuFe9cfWjvs2Xxjl2347HbfIb
8tAOILycQqYMYiCoEeqMCLz7NYi9JB86zyHkMRK1nW5bly/cZahs2U4ft738Mwgm
WWjGfS+m0sJRzVWAMLAI149xwRY9DFCEeybUZbaynr58
-----END CERTIFICATE-----
`;

// A leaf (non-CA) certificate issued by the test CA.
const TEST_LEAF_PEM = `-----BEGIN CERTIFICATE-----
MIICzDCCAbQCFHWlXEdQumolpQTNRsvHLi8swhz6MA0GCSqGSIb3DQEBCwUAMC4x
FjAUBgNVBAMMDU1vcnBoIFRlc3QgQ0ExFDASBgNVBAoMC01vcnBoIFRlc3RzMB4X
DTI2MTIxNTE3MTgwOFoXDTM2MTIxMjE3MTgwOFowFzEVMBMGA1UEAwwMZXhhbXBs
ZS50ZXN0MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEArRw2z3m2GZsA
K/WMOC4Tetb3/xZ5SSI2c59EFZmekNK5vViqD3R+mNbsJ0pALCELMtQBu/qcQfC7
ZNpTdOV1hOi8EKJi/e51hMVFGVnJeXoFDLiZ/gyAeWZz3fx5A72Uad63a5uhYdV/
tO/0k9uTF0dR5L1CS5ctm0o7CcphfYUM26kIUzj0NtLu80pr6A9+K/33phJYCfEw
QSdYizX3r/ZXRvC67h2mJ27/EEcDbA4BLmQIMmuotuDoPgr9GBevJLOs4/ZX9VPO
4Mp2Ddk0s1ITckbA1uoyudV+kNNmsEafuDsROZs7361aca9/i6HXoLAs+Yp+hR4J
ZeXVByIfMwIDAQABMA0GCSqGSIb3DQEBCwUAA4IBAQBtQpUzdYfnHubsEiZDJlRP
m3sBFwumkJvZ1dNdEgUbIqSnFxd8VB/xxJWHNu0xJcYRW4dgQbE2fauEi0dWLxk3
adtSp+0KHaDryByX45SNrxzOeuuGQtEEduUAYRizjD2dMtEej9ZlTGTcpQjAwxd8
/kw6bJGyWoRtOQTas90Nw1XtjlTmj2rspa3uD5Gvxar+HRjLmTKHip1gdWOQXBZ2
ctfxPHbCb/NR6UNS2bvVEdCIqL3i1NJeqLYIxvpBlvYFWsxinsO50w2ARTUtHcWH
4y1gpUpkEWY+2ZRdK2NBzVwgA7YolVmyUA5SR/DOz4FyVxeErlL3tvZPuAzBztED
-----END CERTIFICATE-----
`;

test('parses a CA certificate with subject, fingerprint and SPKI hash', () => {
  const [ca] = parseTrustedCas(TEST_CA_PEM);
  assert.match(ca.subject, /CN=Morph Test CA/);
  assert.match(ca.fingerprint256, /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/);
  assert.match(ca.spki, /^[A-Za-z0-9+/]{43}=$/);
  assert.equal(spkiFlag([ca]), `--ignore-certificate-errors-spki-list=${ca.spki}`);
  assert.equal(spkiFlag([]), null);
  assert.equal(spkiFlag([ca, ca]), `--ignore-certificate-errors-spki-list=${ca.spki}`);
});

test('rejects garbage, non-CA and expired certificates', () => {
  assert.throws(() => parseTrustedCas('not a pem'), /no PEM certificate/);
  assert.throws(
    () => parseTrustedCas('-----BEGIN CERTIFICATE-----\naGVsbG8=\n-----END CERTIFICATE-----'),
    /could not be parsed/,
  );
  assert.throws(() => parseTrustedCas(TEST_LEAF_PEM), /not a CA certificate/);
  assert.throws(
    () => parseTrustedCas(TEST_CA_PEM, { now: new Date('2040-01-01T00:00:00Z') }),
    /has expired/,
  );
});

test('a bundle parses every CA and deduplicates by fingerprint', () => {
  const cas = parseTrustedCas(`${TEST_CA_PEM}\n${TEST_CA_PEM}`);
  assert.equal(cas.length, 1);
});

test('public view never carries the PEM', () => {
  const [ca] = parseTrustedCas(TEST_CA_PEM);
  const view = publicView(ca, 'stored');
  assert.equal(view.pem, undefined);
  assert.equal(view.source, 'stored');
  assert.equal(view.fingerprint256, ca.fingerprint256);
});

test('trusted CAs persist in the store and invalid stored entries are dropped', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morph-trusted-ca-'));
  try {
    const store = createStore(dir);
    assert.deepEqual(store.listTrustedCas(), []);
    const added = store.addTrustedCas(TEST_CA_PEM);
    assert.equal(added.length, 1);
    // Adding the same CA again is a no-op.
    assert.equal(store.addTrustedCas(TEST_CA_PEM).length, 1);
    assert.equal(createStore(dir).listTrustedCas().length, 1);

    // A hand-edited store with a bogus entry must not resurrect trust in it.
    const file = path.join(dir, 'store.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    data.settings.trustedCas.push({ pem: TEST_LEAF_PEM, subject: 'forged' });
    fs.writeFileSync(file, JSON.stringify(data));
    const reloaded = createStore(dir).listTrustedCas();
    assert.equal(reloaded.length, 1);
    assert.match(reloaded[0].subject, /Morph Test CA/);

    assert.deepEqual(store.removeTrustedCa(added[0].fingerprint256), []);
    assert.deepEqual(createStore(dir).listTrustedCas(), []);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
