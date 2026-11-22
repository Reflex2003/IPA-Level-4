const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const net = require('node:net');
const { createApplication } = require('../src/server');
const { createKnowledgeGraph } = require('../src/core/knowledge-graph');
const { createPairingService } = require('../src/core/pairing-service');
const { createAgentRegistry } = require('../src/core/agent-registry');
const { createLanguageVocabulary } = require('../src/core/language-vocabulary');
const { createDeviceMesh } = require('../src/core/device-mesh');
const { createNewsService } = require('../src/services/news-service');
const { createCapabilityRegistry } = require('../src/core/capability-registry');

async function freePort() {
  const probe = net.createServer();
  await new Promise((resolve, reject) => probe.once('error', reject).listen(0, '127.0.0.1', resolve));
  const { port } = probe.address();
  await new Promise((resolve) => probe.close(resolve));
  return port;
}

test('device mesh registration keeps reported runtime metadata and preserves the single capability identity', () => {
  const mesh = createDeviceMesh();
  const device = mesh.register({ id: 'phone-test', name: 'Test phone', type: 'android', status: 'connected', osVersion: 'Android 16', battery: { percent: 72 }, tools: ['camera.preview'] });
  assert.equal(device.osVersion, 'Android 16');
  assert.equal(device.battery.percent, 72);
  assert.deepEqual(device.tools, ['camera.preview']);
  assert.equal(device.health, 'available');
  const updated = mesh.register({ id: 'phone-test', name: 'Renamed phone' });
  assert.equal(updated.osVersion, 'Android 16');
  assert.deepEqual(updated.tools, ['camera.preview']);
});

test('capability search resolves short user prefixes from the registry and labels read-only Bluetooth accurately', () => {
  const registry = createCapabilityRegistry();
  assert.ok(registry.search('bl').some((item) => item.id === 'bluetooth'));
  assert.ok(registry.search('me').some((item) => item.id === 'media'));
  assert.ok(registry.search('se').some((item) => item.id === 'permissions'));
  assert.ok(registry.search('qw').some((item) => item.id === 'models'));
  assert.deepEqual(registry.get('bluetooth').actions, ['inspect', 'list']);
});

test('knowledge graph links nodes and reports neighbors', () => {
  const g = createKnowledgeGraph();
  const a = g.addNode({ type: 'person', label: 'Ian' });
  const b = g.addNode({ type: 'project', label: 'IPA' });
  const edge = g.addEdge({ from: a.id, to: b.id, relation: 'builds' });
  assert.ok(edge);
  const neighbors = g.neighbors(a.id);
  assert.equal(neighbors.length, 2);
  assert.equal(g.stats().edges, 1);
});

test('pairing codes are unique and expire/revokable', () => {
  const p = createPairingService();
  const r1 = p.create({ deviceName: 'Spark', deviceType: 'spark' });
  const r2 = p.create({ deviceName: 'A03', deviceType: 'a03' });
  assert.notEqual(r1.code, r2.code);
  assert.notEqual(r1.token, r2.token);
  p.revoke(r1.id);
  assert.equal(p.isExpired(p.get(r1.id)), true);
});

test('agent registry delegates and completes tasks', () => {
  const a = createAgentRegistry();
  const task = a.delegate({ agentId: 'core', task: 'inspect', payload: { x: 1 } });
  assert.ok(task);
  const done = a.completeTask(task.id, { ok: true });
  assert.equal(done.status, 'completed');
});

test('language vocabulary approves entries', () => {
  const v = createLanguageVocabulary();
  const e = v.add({ phrase: 'sawa', meaning: 'okay', status: 'candidate' });
  const approved = v.approve(e.id);
  assert.equal(approved.status, 'active');
});

test('device mesh topology reflects registered devices', () => {
  const m = createDeviceMesh();
  m.register({ id: 'laptop', name: 'HP 348', type: 'laptop', platform: 'windows', connectionType: 'local' });
  m.update('laptop', { status: 'connected', trust: 'trusted' });
  assert.equal(m.topology().length, 1);
  assert.equal(m.connected().length, 1);
});

test('news service parses RSS and reports offline when all feeds fail', async () => {
  const svc = createNewsService({ fetchImpl: async () => { throw new Error('down'); }, feeds: [{ name: 'x', url: 'http://x', category: 'world' }] });
  const result = await svc.headlines();
  assert.equal(result.offline, true);
  const parsed = createNewsService({ fetchImpl: async () => ({ ok: true, text: async () => '<rss><channel><item><title>T</title><link>http://t</link><description>D</description><pubDate>Mon</pubDate></item></channel></rss>' }) }).parseRss('<rss><channel><item><title>T</title><link>http://t</link><description>D</description><pubDate>Mon</pubDate></item></channel></rss>');
  assert.equal(parsed.length, 1);
});

test('new API endpoints require session and return data', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-new-'));
  const port = await freePort();
  const app = createApplication({ port, projectRoot: path.resolve(__dirname, '..'), dataRoot: directory, authPin: 'test-only-pin-1234', fetchImpl: async () => ({ ok: true, status: 200, text: async () => '<rss><channel></channel></rss>', json: async () => ({ results: [] }) }) });
  const server = app.server;
  await new Promise((resolve, reject) => server.listen(port, '127.0.0.1', (err) => err ? reject(err) : resolve()));
  const base = `http://127.0.0.1:${port}`;
  try {
    const signIn = await fetch(`${base}/api/login`, { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ pin: 'test-only-pin-1234' }) });
    const session = await signIn.json();
    const cookie = signIn.headers.get('set-cookie').split(';', 1)[0];
    const h = { Cookie: cookie };
    // knowledge graph node
    const nodeRes = await fetch(`${base}/api/knowledge-graph/nodes`, { method: 'POST', headers: { ...h, Origin: base, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'person', label: 'Ian' }) });
    assert.equal(nodeRes.status, 201);
    const node = (await nodeRes.json()).node;
    const agentsRes = await fetch(`${base}/api/agents`, { headers: h });
    assert.equal(agentsRes.status, 200);
    const pairingRes = await fetch(`${base}/api/pairing`, { method: 'POST', headers: { ...h, Origin: base, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ deviceName: 'Spark', deviceType: 'spark' }) });
    assert.equal(pairingRes.status, 201);
    const meshRes = await fetch(`${base}/api/device-mesh/register`, { method: 'POST', headers: { ...h, Origin: base, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ id: 'spark', name: 'Spark', type: 'android' }) });
    assert.equal(meshRes.status, 201);
    const vocabRes = await fetch(`${base}/api/vocabulary`, { method: 'POST', headers: { ...h, Origin: base, 'X-IPA-Token': session.csrfToken, 'Content-Type': 'application/json' }, body: JSON.stringify({ phrase: 'sawa', meaning: 'okay' }) });
    assert.equal(vocabRes.status, 201);
    const newsRes = await fetch(`${base}/api/news`, { headers: h });
    assert.equal(newsRes.status, 200);
  } finally {
    await new Promise((resolve) => server.close(resolve));
    await fs.rm(directory, { recursive: true, force: true });
  }
});
