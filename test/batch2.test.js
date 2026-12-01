const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { createApplication, listenApplication } = require('../src/server');

const publicRoot = path.resolve(__dirname, '..', 'public');
const androidRoot = path.resolve(__dirname, '..', 'android-app', 'app', 'src', 'main', 'java', 'com', 'ianmorgan', 'ipa');

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

async function signIn(base, pin) {
  const signInRes = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
  const session = await signInRes.json();
  return { cookie: signInRes.headers.get('set-cookie').split(';', 1)[0], csrf: session.csrfToken };
}

test('batch 2: device-sync stores one payload per device and returns them all', async () => {
  const port = await freePort();
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-batch2-sync-'));
  const app = createApplication({ port, projectRoot: path.resolve(__dirname, '..'), dataRoot: directory, authPin: 'test-only-batch2-pin' });
  await listenApplication(app, { port });
  const base = `http://127.0.0.1:${port}`;
  try {
    const { cookie, csrf } = await signIn(base, 'test-only-batch2-pin');
    const headers = { Cookie: cookie, Origin: base, 'X-IPA-Token': csrf, 'Content-Type': 'application/json' };
    const push = await fetch(`${base}/api/device-sync`, { method: 'POST', headers, body: JSON.stringify({ device: 'TECNO KN4', memories: [{ title: 'Test note', body: 'hello', done: false }], tasks: [{ title: 'Test task', body: '', done: false }] }) });
    assert.equal(push.status, 200);
    const pulled = await fetch(`${base}/api/device-sync`, { headers: { Cookie: cookie, 'X-IPA-Token': csrf } });
    assert.equal(pulled.status, 200);
    const data = await pulled.json();
    assert.equal(data.devices.length, 1);
    assert.equal(data.devices[0].device, 'TECNO KN4');
    assert.equal(data.devices[0].memories[0].title, 'Test note');
    // A second push from the same device replaces, not duplicates.
    await fetch(`${base}/api/device-sync`, { method: 'POST', headers, body: JSON.stringify({ device: 'TECNO KN4', memories: [], tasks: [] }) });
    const again = await (await fetch(`${base}/api/device-sync`, { headers: { Cookie: cookie, 'X-IPA-Token': csrf } })).json();
    assert.equal(again.devices.length, 1);
    assert.equal(again.devices[0].memories.length, 0);
    // Bad payloads are refused.
    const bad = await fetch(`${base}/api/device-sync`, { method: 'POST', headers, body: JSON.stringify({ device: 'x' }) });
    assert.equal(bad.status, 400);
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('batch 2: global search returns memories and tasks, not only capabilities', async () => {
  const port = await freePort();
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-batch2-search-'));
  const app = createApplication({ port, projectRoot: path.resolve(__dirname, '..'), dataRoot: directory, authPin: 'test-only-batch2-pin' });
  await listenApplication(app, { port });
  const base = `http://127.0.0.1:${port}`;
  try {
    const { cookie, csrf } = await signIn(base, 'test-only-batch2-pin');
    const headers = { Cookie: cookie, Origin: base, 'X-IPA-Token': csrf, 'Content-Type': 'application/json' };
    await fetch(`${base}/api/memory`, { method: 'POST', headers, body: JSON.stringify({ category: 'fact', key: 'Zebra briefing note', value: 'keep this safe' }) });
    await fetch(`${base}/api/tasks`, { method: 'POST', headers, body: JSON.stringify({ title: 'Zebra task for tomorrow', description: '', priority: 'normal' }) });
    const res = await fetch(`${base}/api/search?q=zebra`, { headers: { Cookie: cookie, 'X-IPA-Token': csrf } });
    assert.equal(res.status, 200);
    const data = await res.json();
    assert.ok(data.results.some((r) => r.type === 'memory' && r.title === 'Zebra briefing note'), 'memory missing from search');
    assert.ok(data.results.some((r) => r.type === 'task' && r.title === 'Zebra task for tomorrow'), 'task missing from search');
  } finally {
    await new Promise((resolve) => app.server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});

test('batch 2: web UI has the briefing panel, model dot, voice replies, auto theme and sync controls', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const appJs = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');
  const manifest = await fs.readFile(path.join(publicRoot, 'manifest.webmanifest'), 'utf8');
  for (const id of ['briefing-greeting', 'briefing-text', 'model-dot', 'voice-replies-toggle', 'theme-mode-select', 'sync-push', 'sync-pull', 'sync-status']) {
    assert.ok(html.includes(`id="${id}"`), `missing element: ${id}`);
  }
  assert.ok(appJs.includes('ipa-chat-reply'), 'voice replies listener missing');
  assert.ok(appJs.includes('renderBriefing'), 'daily briefing missing');
  assert.ok(appJs.includes('updateModelDot'), 'model dot updater missing');
  assert.ok(appJs.includes('ipa-theme-mode'), 'automatic theme mode missing');
  assert.ok(appJs.includes('ipa-pinned-memories'), 'pinned memories missing');
  assert.ok(appJs.includes('/api/device-sync'), 'second-device sync calls missing');
  assert.ok(styles.includes('.model-dot'), 'model dot styles missing');
  assert.ok(styles.includes('.briefing-panel'), 'briefing panel styles missing');
  assert.ok(manifest.includes('share_target'), 'web share target missing from manifest');
});

test('batch 2: Android has the helper, share intent, search, pins and sync wiring', async () => {
  const helper = await fs.readFile(path.join(androidRoot, 'IpaBatch2.java'), 'utf8');
  const main = await fs.readFile(path.join(androidRoot, 'MainActivity.java'), 'utf8');
  const manifest = await fs.readFile(path.resolve(__dirname, '..', 'android-app', 'app', 'src', 'main', 'AndroidManifest.xml'), 'utf8');
  for (const fn of ['greeting()', 'todaysFocus(', 'briefingText(', 'searchRecords(', 'modelDotState(', 'autoTheme(', 'sortPinnedFirst(', 'buildSyncPayload(', 'newRecordsFromPayload(']) {
    assert.ok(helper.includes(fn), `IpaBatch2 missing: ${fn}`);
  }
  for (const marker of ['resolveTheme()', 'modelDotText()', 'voiceRepliesOn()', 'speakReplyIfOn(', 'handleSharedIntent(', 'syncWithSecondDevice()', 'showSearchResults(', 'addSecondDeviceSyncSection()']) {
    assert.ok(main.includes(marker), `MainActivity missing batch 2 wiring: ${marker}`);
  }
  assert.ok(manifest.includes('android.intent.action.SEND'), 'share intent missing from AndroidManifest');
  // Kenya strip only (2026-12-01): no large waving flag, no shield, no
  // FLAG_ALPHA — the strip is black/white/red/white/green, 6:1:6:1:6.
  assert.ok(!main.includes('FLAG_ALPHA'), 'large waving flag still present in MainActivity');
  assert.ok(!main.includes('drawWavingFlag'), 'waving flag drawing still present in MainActivity');
  assert.ok(!main.includes('drawMaasaiShield'), 'shield drawing still present in MainActivity');
  assert.ok(main.includes('kenyaWeights = {6f, 1f, 6f, 1f, 6f}'), 'kenya strip weights are not 6:1:6:1:6');
});
