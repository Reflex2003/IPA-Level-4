const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createBackup, restoreBackup } = require('../tools/state-backup');

const PASSPHRASE = 'fixture-only-backup-passphrase';

async function fixture(t) {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-backup-test-'));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  return root;
}

test('encrypted state backup restores only verified IPA state into a new directory', async (t) => {
  const root = await fixture(t);
  const source = path.join(root, 'source');
  const restored = path.join(root, 'restored');
  const backup = path.join(root, 'owner-backup.ipa');
  await fs.mkdir(path.join(source, 'state'), { recursive: true });
  await fs.mkdir(path.join(source, 'logs'), { recursive: true });
  const auth = { version: 1, verifier: 'fixture-secret-verifier' };
  const tasks = { version: 1, tasks: [{ id: 'fixture-task', title: 'fixture-private-task' }] };
  const audit = `${JSON.stringify({ type: 'fixture', details: { id: 'opaque-id' } })}\n`;
  await fs.writeFile(path.join(source, 'state', 'auth.json'), JSON.stringify(auth));
  await fs.writeFile(path.join(source, 'state', 'tasks.json'), JSON.stringify(tasks));
  await fs.writeFile(path.join(source, 'logs', 'audit.jsonl'), audit);

  const created = await createBackup(source, backup, PASSPHRASE);
  const encrypted = await fs.readFile(backup, 'utf8');
  assert.equal(created.files, 3);
  assert.ok(created.bytes > 0);
  assert.doesNotMatch(encrypted, /fixture-secret-verifier|fixture-private-task|fixture-only-backup-passphrase/);

  const result = await restoreBackup(backup, restored, PASSPHRASE);
  assert.equal(result.files, 3);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(restored, 'state', 'auth.json'), 'utf8')), auth);
  assert.deepEqual(JSON.parse(await fs.readFile(path.join(restored, 'state', 'tasks.json'), 'utf8')), tasks);
  assert.equal(await fs.readFile(path.join(restored, 'logs', 'audit.jsonl'), 'utf8'), audit);
  await assert.rejects(fs.access(path.join(restored, 'state', 'memory.json')), { code: 'ENOENT' });
});

test('encrypted state backup refuses a wrong passphrase without creating restore state', async (t) => {
  const root = await fixture(t);
  const source = path.join(root, 'source');
  const backup = path.join(root, 'owner-backup.ipa');
  const destination = path.join(root, 'restored');
  await fs.mkdir(path.join(source, 'state'), { recursive: true });
  await fs.writeFile(path.join(source, 'state', 'memory.json'), JSON.stringify({ version: 1, entries: [] }));
  await createBackup(source, backup, PASSPHRASE);
  await assert.rejects(restoreBackup(backup, destination, 'incorrect-fixture-passphrase'), /could not be opened/);
  await assert.rejects(fs.access(destination), { code: 'ENOENT' });
});

test('state backup detects ciphertext tampering and never overwrites an existing restore path', async (t) => {
  const root = await fixture(t);
  const source = path.join(root, 'source');
  const backup = path.join(root, 'owner-backup.ipa');
  const existing = path.join(root, 'existing');
  await fs.mkdir(path.join(source, 'state'), { recursive: true });
  await fs.writeFile(path.join(source, 'state', 'reminders.json'), JSON.stringify({ version: 1, reminders: [] }));
  await createBackup(source, backup, PASSPHRASE);
  const envelope = JSON.parse(await fs.readFile(backup, 'utf8'));
  const bytes = Buffer.from(envelope.ciphertext, 'base64');
  bytes[0] ^= 1;
  envelope.ciphertext = bytes.toString('base64');
  const tampered = path.join(root, 'tampered.ipa');
  await fs.writeFile(tampered, JSON.stringify(envelope));
  await assert.rejects(restoreBackup(tampered, path.join(root, 'tampered-restore'), PASSPHRASE), /could not be opened/);

  await fs.mkdir(existing);
  await fs.writeFile(path.join(existing, 'keep.txt'), 'preserve');
  await assert.rejects(restoreBackup(backup, existing, PASSPHRASE), /already exists/);
  assert.equal(await fs.readFile(path.join(existing, 'keep.txt'), 'utf8'), 'preserve');
});

test('state backup refuses an empty source and a backup path inside live data', async (t) => {
  const root = await fixture(t);
  const source = path.join(root, 'source');
  await fs.mkdir(source);
  await assert.rejects(createBackup(source, path.join(root, 'empty.ipa'), PASSPHRASE), /No IPA state files/);
  await fs.mkdir(path.join(source, 'state'));
  await fs.writeFile(path.join(source, 'state', 'tasks.json'), JSON.stringify({ version: 1, tasks: [] }));
  await assert.rejects(createBackup(source, path.join(source, 'nested.ipa'), PASSPHRASE), /outside the IPA data directory/);
  await assert.rejects(createBackup(source, path.join(root, 'short-passphrase.ipa'), 'too-short'), /between 12 and 4096/);
  const backup = path.join(root, 'existing.ipa');
  const first = await createBackup(source, backup, PASSPHRASE);
  await assert.rejects(createBackup(source, backup, PASSPHRASE), { code: 'EEXIST' });
  assert.equal((await fs.stat(backup)).size, first.bytes);
});
