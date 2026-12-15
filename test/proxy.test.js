const { test } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { startRelay, upstreamUrl, checkProxy, lookupGeo } = require('../src/proxy');

test('encodes proxy login characters in the upstream url', () => {
  const url = upstreamUrl({ type: 'socks5', host: 'h', port: 1080, username: 'a@b', password: 'p:w' });
  assert.equal(url, 'socks5://a%40b:p%3Aw@h:1080');
});

// Stands in for a proxy that requires a login. It only answers if the relay added the header.
function fakeLoginProxy(body) {
  const expected = `Basic ${Buffer.from('alice:s3cret').toString('base64')}`;
  return http.createServer((req, res) => {
    if (req.headers['proxy-authorization'] !== expected) {
      res.writeHead(407, { 'Proxy-Authenticate': 'Basic' }).end('auth required');
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(body);
  });
}

const LOGIN = { username: 'alice', password: 's3cret' };

test('relay adds the proxy login when it forwards to an upstream proxy', async () => {
  const upstream = fakeLoginProxy('via upstream');
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));

  const relay = await startRelay({ type: 'http', host: '127.0.0.1', port: upstream.address().port, ...LOGIN });

  try {
    const { hostname, port } = new URL(relay.proxyServer);
    const result = await new Promise((resolve, reject) => {
      const req = http.request(
        { host: hostname, port, path: 'http://example.test/', headers: { Host: 'example.test' } },
        (res) => {
          let data = '';
          res.on('data', (chunk) => { data += chunk; });
          res.on('end', () => resolve({ status: res.statusCode, data }));
        },
      );
      req.on('error', reject);
      req.end();
    });
    assert.equal(result.status, 200);
    assert.equal(result.data, 'via upstream');
  } finally {
    await relay.close();
    upstream.closeAllConnections();
    upstream.close();
  }
});

test('checkProxy returns the parsed answer from the proxy', async () => {
  const upstream = fakeLoginProxy('{"ip":"203.0.113.7"}');
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));

  try {
    const result = await checkProxy(
      { type: 'http', host: '127.0.0.1', port: upstream.address().port, ...LOGIN },
      'http://example.test/ip',
    );
    assert.deepEqual(result, { ip: '203.0.113.7' });
  } finally {
    upstream.closeAllConnections();
    upstream.close();
  }
});

test('checkProxy reports a rejected login', async () => {
  const upstream = fakeLoginProxy('{"ip":"203.0.113.7"}');
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));

  try {
    await assert.rejects(
      checkProxy({ type: 'http', host: '127.0.0.1', port: upstream.address().port, username: 'bob', password: 'wrong' }, 'http://example.test/ip'),
      /rejected the username or password/,
    );
  } finally {
    upstream.closeAllConnections();
    upstream.close();
  }
});

test('the relay reports the bytes a profile used through its proxy', async () => {
  const upstream = fakeLoginProxy('traffic-through-upstream');
  await new Promise((resolve) => upstream.listen(0, '127.0.0.1', resolve));
  let bytes = 0;
  const relay = await startRelay(
    { type: 'http', host: '127.0.0.1', port: upstream.address().port, ...LOGIN },
    { onTraffic: (amount) => { bytes += amount; } },
  );
  try {
    const { hostname, port } = new URL(relay.proxyServer);
    await new Promise((resolve, reject) => {
      const req = http.request(
        { host: hostname, port, path: 'http://example.test/', headers: { Host: 'example.test', Connection: 'close' } },
        (res) => { res.resume(); res.on('end', resolve); },
      );
      req.on('error', reject);
      req.end();
    });
    await new Promise((resolve) => setTimeout(resolve, 300));
    assert.ok(bytes > 0, `expected relay traffic, got ${bytes}`);
  } finally {
    await relay.close();
    upstream.closeAllConnections();
    upstream.close();
  }
});

// Regression: on machines with NODE_USE_ENV_PROXY=1 and http_proxy set, Node rewrote
// proxy-chain's forward requests through the ambient env proxy and threw on the Host header,
// silently breaking geo lookups (and every plain-HTTP forward) through the relay. Node reads
// the env at process start, so this runs in a child with the hostile env in place.
test('relay forwarding ignores the ambient env proxy', async () => {
  const { execFile } = require('node:child_process');
  const script = `
    const http = require('node:http');
    const { checkProxy } = require(${JSON.stringify(require('node:path').join(__dirname, '..', 'src', 'proxy'))});
    const upstream = http.createServer((req, res) => {
      res.writeHead(200, { 'Content-Type': 'application/json' }).end('{"ip":"203.0.113.9"}');
    });
    upstream.listen(0, '127.0.0.1', async () => {
      try {
        const result = await checkProxy(
          { type: 'http', host: '127.0.0.1', port: upstream.address().port, username: '', password: '' },
          'http://example.test/ip',
        );
        console.log(JSON.stringify(result));
        process.exit(0);
      } catch (err) {
        console.error(err.message);
        process.exit(1);
      }
    });
  `;
  const { stdout } = await new Promise((resolve, reject) => {
    execFile(process.execPath, ['-e', script], {
      timeout: 20000,
      env: {
        ...process.env,
        NODE_USE_ENV_PROXY: '1',
        http_proxy: 'http://127.0.0.1:9',
        https_proxy: 'http://127.0.0.1:9',
        HTTP_PROXY: 'http://127.0.0.1:9',
        HTTPS_PROXY: 'http://127.0.0.1:9',
        no_proxy: '',
        NO_PROXY: '',
      },
    }, (err, stdout, stderr) => (err ? reject(new Error(stderr || err.message)) : resolve({ stdout })));
  });
  assert.deepEqual(JSON.parse(stdout.trim()), { ip: '203.0.113.9' });
});

test('geo lookup falls back to the saved proxy country when providers are blocked', async () => {
  const geo = await lookupGeo({
    type: 'http',
    host: '127.0.0.1',
    port: 9,
    location: { countryCode: 'DE' },
  });
  assert.equal(geo.timezone, 'Europe/Berlin');
  assert.equal(geo.countryCode, 'DE');
});
