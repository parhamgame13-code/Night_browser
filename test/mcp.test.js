const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');
const { createStore } = require('../src/store');
const { createMcpService } = require('../src/mcp');
const { Client } = require('@modelcontextprotocol/sdk/client/index.js');
const { StreamableHTTPClientTransport } = require('@modelcontextprotocol/sdk/client/streamableHttp.js');

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
    server.on('error', reject);
  });
}

test('the MCP endpoint exposes profile tools and rejects a missing token', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morph-mcp-'));
  const store = createStore(dir);
  store.saveProfile({ name: 'MCP profile', kernel: 'chrome', os: 'windows', noProxy: true });
  const port = await freePort();
  const service = createMcpService({
    version: 'test',
    getStore: () => store,
    launchProfile: async () => {},
    stopProfile: async () => {},
    running: new Map(),
    view: (profile) => ({ ...profile, running: false, debugPort: null }),
    profileDir: () => dir,
    removeProfile: () => {},
    notify: () => {},
  });
  await service.applySettings({ enabled: true, port, token: 'test-token' });
  t.after(async () => {
    await service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  const unauthorized = await fetch(`http://127.0.0.1:${port}/mcp`, { method: 'GET' });
  assert.equal(unauthorized.status, 401);

  const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
    requestInit: { headers: { Authorization: 'Bearer test-token' } },
  });
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(transport);
  const tools = await client.listTools();
  const names = tools.tools.map((tool) => tool.name);
  for (const expected of ['list_profiles', 'create_profile', 'update_profile', 'launch_profile', 'browser_navigate', 'browser_snapshot', 'browser_click', 'browser_screenshot']) {
    assert.ok(names.includes(expected), `missing ${expected}`);
  }
  const result = await client.callTool({ name: 'list_profiles', arguments: {} });
  const body = JSON.parse(result.content[0].text);
  assert.equal(body.count, 1);
  assert.equal(body.profiles[0].name, 'MCP profile');
  await client.close();
});

test('the MCP server can bind a non-loopback address', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morph-mcp-net-'));
  const store = createStore(dir);
  const port = await freePort();
  const service = createMcpService({
    version: 'test',
    getStore: () => store,
    launchProfile: async () => {},
    stopProfile: async () => {},
    running: new Map(),
    view: (profile) => ({ ...profile, running: false, debugPort: null }),
    profileDir: () => dir,
    removeProfile: () => {},
    notify: () => {},
  });
  await service.applySettings({
    enabled: true,
    host: '0.0.0.0',
    publicHost: '127.0.0.1',
    port,
    token: 'network-token',
  });
  t.after(async () => {
    await service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const status = service.getStatus();
  assert.equal(status.running, true);
  assert.equal(status.host, '0.0.0.0');
  assert.equal(status.url, `http://127.0.0.1:${port}/mcp`);

  const transport = new StreamableHTTPClientTransport(new URL(status.url), {
    requestInit: { headers: { Authorization: 'Bearer network-token' } },
  });
  const client = new Client({ name: 'network-test', version: '1.0.0' });
  await client.connect(transport);
  const tools = await client.listTools();
  assert.ok(tools.tools.some((tool) => tool.name === 'list_profiles'));
  await client.close();
});

async function mcpClient(port, token) {
  const transport = new StreamableHTTPClientTransport(new URL(`http://127.0.0.1:${port}/mcp`), {
    requestInit: { headers: { Authorization: `Bearer ${token}` } },
  });
  const client = new Client({ name: 'test-client', version: '1.0.0' });
  await client.connect(transport);
  return client;
}

function mcpService(store, dir) {
  return createMcpService({
    version: 'test',
    getStore: () => store,
    launchProfile: async () => {},
    stopProfile: async () => {},
    running: new Map(),
    view: (profile) => ({ ...profile, running: false, debugPort: null }),
    profileDir: () => dir,
    removeProfile: () => {},
    notify: () => {},
  });
}

test('MCP rejects a query-string token and hides browser_evaluate by default', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morph-mcp-auth-'));
  const store = createStore(dir);
  const profile = store.saveProfile({
    name: 'Auth profile',
    proxy: { type: 'http', host: 'proxy.example', port: 8000, username: 'u', password: 'dummy-mcp-visible-password' },
    totp: { secret: 'JBSWY3DPEHPK3PXP' },
  });
  const port = await freePort();
  const service = mcpService(store, dir);
  await service.applySettings({ enabled: true, port, token: 'test-token' });
  t.after(async () => {
    await service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });

  // ?token= must not authenticate, even with the right token.
  const queryAuth = await fetch(`http://127.0.0.1:${port}/mcp?token=test-token`, { method: 'GET' });
  assert.equal(queryAuth.status, 401);
  const wrongBearer = await fetch(`http://127.0.0.1:${port}/mcp`, {
    method: 'GET',
    headers: { Authorization: 'Bearer wrong-token' },
  });
  assert.equal(wrongBearer.status, 401);

  const client = await mcpClient(port, 'test-token');
  const names = (await client.listTools()).tools.map((tool) => tool.name);
  assert.ok(!names.includes('browser_evaluate'), 'browser_evaluate must be opt-in');

  // Stored secrets are never returned to the MCP client.
  const listed = JSON.parse((await client.callTool({ name: 'list_profiles', arguments: {} })).content[0].text);
  assert.equal(listed.profiles[0].proxy.password, '');
  assert.equal(listed.profiles[0].proxy.hasPassword, true);
  const got = JSON.parse((await client.callTool({
    name: 'get_profile', arguments: { profile_id: profile.id },
  })).content[0].text);
  assert.ok(!JSON.stringify(got).includes('dummy-mcp-visible-password'));
  assert.ok(!JSON.stringify(got).includes('JBSWY3DPEHPK3PXP'));
  await client.close();
});

test('MCP exposes browser_evaluate only when allowEvaluate is opted in', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'morph-mcp-eval-'));
  const store = createStore(dir);
  const port = await freePort();
  const service = mcpService(store, dir);
  await service.applySettings({ enabled: true, port, token: 'test-token', allowEvaluate: true });
  t.after(async () => {
    await service.stop();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const client = await mcpClient(port, 'test-token');
  const names = (await client.listTools()).tools.map((tool) => tool.name);
  assert.ok(names.includes('browser_evaluate'));
  await client.close();
});
