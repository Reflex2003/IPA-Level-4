const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const http = require('node:http');
const { createApplication } = require('../src/server');

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

test('Control Centre enforces local sign-in, CSRF, loopback host, and request confirmations', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-server-'));
  const port = await freePort();
  const calls = [];
  const app = createApplication({
    port,
    projectRoot: path.resolve(__dirname, '..'),
    dataRoot: directory,
    authPin: 'test-only-pin-1234',
    memoryPassphrase: 'test-only-memory-key',
    runAdb: async (...args) => {
      calls.push(args);
      if (args.length === 0) return { stdout: 'device\n' };
      const command = args.join(' ');
      if (command.includes('ro.product.model')) return { stdout: 'Mock Android\n' };
      if (command.includes('ro.build.version.release')) return { stdout: '16\n' };
      return { stdout: 'Filesystem 1K-blocks Used Available Use% Mounted on\n/dev/mock 100000 50000 50000 50% /data\n' };
    },
  });
  await new Promise((resolve, reject) => app.server.once('error', reject).listen(port, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${port}`;
  try {
    const locked = await fetch(`${base}/api/tasks`);
    assert.equal(locked.status, 401);
    assert.equal(calls.length, 0, 'opening the API does not contact Android');

    const signIn = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: 'test-only-pin-1234' }) });
    assert.equal(signIn.status, 200);
    const session = await signIn.json();
    const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];

    const denied = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'No CSRF token' }) });
    assert.equal(denied.status, 403);

    const created = await fetch(`${base}/api/tasks`, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ title: 'Test local task' }) });
    assert.equal(created.status, 201);
    const createdTask = (await created.json()).task;
    assert.equal(createdTask.title, 'Test local task');
    const deleteWithoutConfirmation = await fetch(`${base}/api/tasks/${createdTask.id}`, { method: 'DELETE', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: false }) });
    assert.equal(deleteWithoutConfirmation.status, 400);
    const deleteConfirmed = await fetch(`${base}/api/tasks/${createdTask.id}`, { method: 'DELETE', headers: { Origin: base, Cookie: cookie, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ confirm: true }) });
    assert.equal(deleteConfirmed.status, 200);

    const wrongHostStatus = await new Promise((resolve, reject) => {
      const request = http.request({ hostname: '127.0.0.1', port, path: '/api/health', headers: { Host: `attacker.invalid:${port}` } }, (response) => { response.resume(); resolve(response.statusCode); });
      request.on('error', reject); request.end();
    });
    assert.equal(wrongHostStatus, 421);

    const traversal = await fetch(`${base}/%2e%2e%2fpackage.json`);
    assert.equal(traversal.status, 403);

    const status = await fetch(`${base}/api/status`, { headers: { Cookie: cookie } });
    assert.equal(status.status, 200);
    assert.equal((await status.json()).androidNode.state, 'available');
    assert.equal(calls.length, 1);

    const headers = await fetch(base);
    assert.equal(headers.status, 200);
    assert.match(headers.headers.get('content-security-policy'), /default-src 'self'/);
    assert.match(await headers.text(), /IPA — Control Centre/);
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});
