const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createMemoryStore } = require('../src/core/memory-store');
const { createTaskService } = require('../src/core/task-service');
const { createAutomationService } = require('../src/core/automation-service');
const { createPermissionPolicy } = require('../src/core/permission-policy');
const { createModelRouter } = require('../src/core/model-router');
const { parseIntent, understandCommand } = require('../src/core/intent-parser');
const { createKnowledgeBase } = require('../src/core/knowledge-base');
const { listPlugins } = require('../src/core/plugin-registry');

async function withDirectory(run) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-tests-'));
  try { await run(directory); } finally { await fs.rm(directory, { recursive: true, force: true }); }
}

test('memory persists plain facts, encrypts relationship entries, and supports search/update/delete', async () => withDirectory(async (directory) => {
  const filePath = path.join(directory, 'memory.json');
  const store = createMemoryStore({ filePath, secret: 'local-test-passphrase' });
  const fact = await store.create({ category: 'preference', key: 'colour', value: 'green' });
  const relationship = await store.create({ category: 'relationship', key: 'trusted person', value: 'example name' });
  await store.create({ category: 'fact', key: 'private note', value: 'private sample', sensitive: true });
  const raw = await fs.readFile(filePath, 'utf8');
  assert.match(raw, /green/);
  assert.doesNotMatch(raw, /example name/);
  assert.doesNotMatch(raw, /private sample/);
  assert.equal((await store.list({ query: 'green' }))[0].id, fact.id);
  assert.equal((await store.list()).find((entry) => entry.id === relationship.id).value, 'example name');
  assert.equal((await store.update(fact.id, { value: 'blue' })).value, 'blue');
  assert.equal(await store.remove(fact.id), true);
  assert.equal((await store.list()).length, 2);
}));

test('sensitive memory stays locked without an encryption passphrase', async () => withDirectory(async (directory) => {
  const store = createMemoryStore({ filePath: path.join(directory, 'memory.json'), secret: '' });
  await assert.rejects(() => store.create({ category: 'relationship', key: 'person', value: 'private' }), { statusCode: 423 });
  await store.create({ category: 'fact', key: 'project', value: 'IPA' });
  assert.equal((await store.list()).length, 1);
}));

test('concurrent memory writes preserve every saved entry', async () => withDirectory(async (directory) => {
  const store = createMemoryStore({ filePath: path.join(directory, 'memory.json'), secret: 'local-test-passphrase' });
  await Promise.all(Array.from({ length: 24 }, (_, index) => store.create({ category: 'fact', key: `fact-${index}`, value: `value-${index}` })));
  assert.equal((await store.list()).length, 24);
}));

test('task manager validates records, persists status, and requires known tasks', async () => withDirectory(async (directory) => {
  const service = createTaskService({ filePath: path.join(directory, 'tasks.json') });
  const task = await service.create({ title: 'Review project', priority: 'high' });
  assert.equal((await service.list())[0].id, task.id);
  assert.equal((await service.update(task.id, { status: 'done' })).status, 'done');
  await assert.rejects(() => service.create({ title: '   ' }), { statusCode: 400 });
  await assert.rejects(() => service.update(task.id, { status: 'surprise' }), { statusCode: 400 });
  assert.equal(await service.remove(task.id), true);
  assert.equal(await service.update(task.id, { status: 'done' }), null);
}));

test('concurrent task writes preserve every task', async () => withDirectory(async (directory) => {
  const service = createTaskService({ filePath: path.join(directory, 'tasks.json') });
  await Promise.all(Array.from({ length: 24 }, (_, index) => service.create({ title: `Task ${index}` })));
  assert.equal((await service.list()).length, 24);
}));

test('reminders notify once when due and can be cancelled before then', async () => withDirectory(async (directory) => {
  let current = new Date('2026-11-09T10:00:00.000Z');
  const service = createAutomationService({ filePath: path.join(directory, 'reminders.json'), now: () => current });
  const reminder = await service.create({ title: 'Call home', dueAt: '2026-11-09T10:01:00.000Z' });
  assert.deepEqual(await service.completeDue(), []);
  current = new Date('2026-11-09T10:01:01.000Z');
  assert.equal((await service.completeDue())[0].id, reminder.id);
  assert.deepEqual(await service.completeDue(), []);
}));

test('concurrent reminder creation is preserved and a due reminder is claimed once', async () => withDirectory(async (directory) => {
  let current = new Date('2026-11-09T10:00:00.000Z');
  const service = createAutomationService({ filePath: path.join(directory, 'reminders.json'), now: () => current });
  await Promise.all(Array.from({ length: 24 }, (_, index) => service.create({ title: `Reminder ${index}`, dueAt: '2026-11-09T10:01:00.000Z' })));
  assert.equal((await service.list()).length, 24);
  current = new Date('2026-11-09T10:02:00.000Z');
  const claims = await Promise.all([service.completeDue(), service.completeDue()]);
  assert.equal(claims.flat().length, 24);
  assert.equal(claims.filter((claim) => claim.length > 0).length, 1);
  assert.deepEqual(await service.completeDue(), []);
}));

test('intent parser explains safe local commands and refuses arbitrary machine actions', () => {
  assert.equal(parseIntent('check status').intent, 'status');
  assert.equal(parseIntent('angalia status ya simu').intent, 'status');
  assert.equal(parseIntent('add task: pay rent').intent, 'task-create');
  assert.equal(parseIntent('ongezea task: lipa rent').intent, 'task-create');
  assert.equal(parseIntent('run PowerShell remove files').intent, 'approval-required');
  assert.equal(understandCommand('check status and then search web').intent, 'clarify');
  assert.equal(understandCommand('check status and then show my tasks').intent, 'sequence');
});

test('permissions default to least privilege and model routing never escalates private data', () => {
  const policy = createPermissionPolicy();
  assert.equal(policy.allows('status.read'), true);
  assert.equal(policy.allows('camera.preview'), false);
  assert.throws(() => policy.assert('windows.control'), { statusCode: 403 });
  const router = createModelRouter({ localModels: [{ id: 'small-local', name: 'Small', enabled: true, tasks: ['low'] }], cloudModels: [{ id: 'cloud', name: 'Cloud', enabled: true }] });
  assert.equal(router.route({ privacy: 'private', complexity: 'low' }).model, 'small-local');
  assert.equal(router.route({ privacy: 'private', complexity: 'high' }).model, null);
  assert.equal(router.route({ privacy: 'shareable', complexity: 'high' }).model, null);
});

test('knowledge responses carry local trust/source labels and unknowns stay unknown', () => {
  const knowledge = createKnowledgeBase();
  assert.equal(knowledge.answer('local capabilities').confidence, 'likely');
  assert.equal(knowledge.answer('unknown topic').confidence, 'unknown');
  assert.ok(listPlugins().every((plugin) => plugin.extensibility.includes('disabled')));
});
