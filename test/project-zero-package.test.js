const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { buildRelease } = require('../tools/project-zero/package');
const { verifyPackage } = require('../tools/project-zero/verify-package');

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

test('Project Zero package excludes laptop runtime state and verifies every shipped file', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-pz-package-'));
  try {
    const result = await buildRelease(path.join(directory, 'USB'));
    assert.equal(result.verification.valid, true);
    assert.ok(result.files > 10);
    assert.equal(JSON.parse(await fs.readFile(path.join(result.releaseRoot, 'package.json'), 'utf8')).version, '0.1.0-preview.1');
    await assert.rejects(fs.stat(path.join(result.releaseRoot, 'var', 'state', 'auth.json')));
    await assert.rejects(fs.stat(path.join(result.releaseRoot, 'docs', 'Baraka_Nest_Project_Documentation.docx')));
    const check = await verifyPackage(result.releaseRoot);
    assert.equal(check.valid, true);
    assert.equal(check.checked, result.files);
    const { createApplication, listenApplication } = require(path.join(result.releaseRoot, 'src', 'server.js'));
    const port = await freePort();
    const app = createApplication({ port, projectRoot: result.releaseRoot, dataRoot: path.join(directory, 'isolated-state'), authPin: 'test-only-portable-pin' });
    try {
      await listenApplication(app, { port });
      const base = `http://127.0.0.1:${port}`;
      const login = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: 'test-only-portable-pin' }) });
      const session = await login.json();
      assert.equal(login.status, 200);
      const cookie = login.headers.get('set-cookie').split(';', 1)[0];
      const health = await fetch(`${base}/api/health`, { headers: { Cookie: cookie } });
      assert.equal(health.status, 200);
      const shell = await fetch(base);
      assert.equal(shell.status, 200);
      const shellHtml = await shell.text();
      assert.match(shellHtml, /Project Zero/);
      assert.match(shellHtml, /data-view="resource-manager"/);
      assert.match(shellHtml, /data-view="system-doctor"/);
      const features = await fetch(`${base}/api/features`, { headers: { Cookie: cookie } });
      assert.equal(features.status, 200);
      assert.ok((await features.json()).features.some((feature) => feature.id === 'project-zero-usb'));
      const androidResources = await fetch(`${base}/api/resource-manager/android`, { headers: { Cookie: cookie } });
      assert.equal(androidResources.status, 200);
      assert.equal((await androidResources.json()).state, 'permission-required');
      const resourceManager = await fetch(`${base}/api/resource-manager`, { headers: { Cookie: cookie } });
      assert.equal(resourceManager.status, 200);
      const managerSnapshot = await resourceManager.json();
      assert.ok(Array.isArray(managerSnapshot.host.processes.items));
      assert.ok(managerSnapshot.limitations.some((item) => item.includes('Process stop/restart')));
      assert.ok(managerSnapshot.host.processes.items.every((item) => !Object.hasOwn(item, 'executablePath')));
    } finally { await new Promise((resolve) => app.server.close(resolve)); }
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

test('Project Zero verifier detects modified package files', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-pz-integrity-'));
  try {
    const result = await buildRelease(path.join(directory, 'USB'));
    const target = path.join(result.releaseRoot, 'PROJECT-ZERO-INFO.md');
    await fs.appendFile(target, '\nchanged\n');
    const check = await verifyPackage(result.releaseRoot);
    assert.equal(check.valid, false);
    assert.ok(check.errors.some((error) => error.includes('PROJECT-ZERO-INFO.md')));
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
