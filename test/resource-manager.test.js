const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createResourceManagerService, parseMeminfo, parseAndroidStorage, parseAndroidBattery } = require('../src/core/resource-manager');

function hostSnapshot() {
  return { policy: 'normal', storage: { status: 'available', totalBytes: 100, freeBytes: 50 }, memory: { totalBytes: 100, availableBytes: 50, usedBytes: 50, usedPercent: 50, pressure: 'normal' }, cpuPercent: 10, cpu: { logicalCores: 1 }, gpu: { status: 'platform-limited' }, thermal: { status: 'unavailable' }, network: { status: 'not-measured' } };
}

test('resource parsers return measured Android memory, data storage, and battery values', () => {
  const memory = parseMeminfo('MemTotal: 1000 kB\nMemAvailable: 250 kB\nCached: 100 kB');
  assert.equal(memory.usedPercent, 75);
  assert.equal(memory.cachedBytes, 102400);
  const storage = parseAndroidStorage('Filesystem 1K-blocks Used Available Use% Mounted on\n/dev/block/dm-1 1000 400 600 40% /data');
  assert.equal(storage.freeBytes, 600 * 1024);
  assert.equal(storage.usedPercent, 40);
  const battery = parseAndroidBattery('level: 77\nstatus: 2\ntemperature: 365\nvoltage: 4021');
  assert.equal(battery.chargingState, 'charging');
  assert.equal(battery.temperatureC, 36.5);
  assert.equal(battery.currentMa, null);
});

test('resource manager browses approved folders read-only and rejects paths outside the approved root', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-resource-'));
  try {
    await fs.mkdir(path.join(root, 'folder'));
    await fs.mkdir(path.join(root, 'node_modules'));
    await fs.writeFile(path.join(root, 'folder', 'note.txt'), 'safe metadata');
    const service = createResourceManagerService({ projectRoot: root, projectZeroRoot: '', getHostSnapshot: async () => hostSnapshot(), getWindowsInventory: async () => ({ processes: [], drives: [], batteries: [], gpus: [] }) });
    const listing = await service.listDirectory(root);
    assert.ok(listing.entries.some((entry) => entry.name === 'folder'));
    await assert.rejects(service.listDirectory(path.join(root, 'node_modules')), { statusCode: 403 });
    await assert.rejects(service.listDirectory(path.dirname(root)), { statusCode: 403 });
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('duplicate scanning reports exact matches and makes no changes', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-resource-dupes-'));
  try {
    await fs.writeFile(path.join(root, 'one.txt'), 'same content');
    await fs.writeFile(path.join(root, 'two.txt'), 'same content');
    const service = createResourceManagerService({ projectRoot: root, projectZeroRoot: '', getHostSnapshot: async () => hostSnapshot(), getWindowsInventory: async () => ({ processes: [], drives: [], batteries: [], gpus: [] }) });
    const result = await service.scanFiles(root, { mode: 'duplicates' });
    assert.equal(result.duplicateGroups.length, 1);
    assert.equal(result.duplicateGroups[0].comparison, 'SHA-256 exact match');
    assert.equal((await fs.readdir(root)).length, 2);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('Android resources are not contacted without a selected phone', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-resource-idle-'));
  let adbCalls = 0;
  try {
    const service = createResourceManagerService({ projectRoot: root, projectZeroRoot: '', adbTargetService: { selection: () => null, run: async () => { adbCalls += 1; throw new Error('should not run'); } }, getHostSnapshot: async () => hostSnapshot(), getWindowsInventory: async () => ({ processes: [], drives: [], batteries: [], gpus: [] }) });
    const result = await service.checkAndroidResources();
    assert.equal(result.state, 'permission-required');
    assert.equal(adbCalls, 0);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});

test('Windows network rates use two samples and never expose adapter identifiers', async () => {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-resource-network-'));
  const times = [new Date(1000), new Date(3000)];
  let sample = 0;
  try {
    const service = createResourceManagerService({
      projectRoot: root,
      projectZeroRoot: '',
      now: () => times.shift(),
      getHostSnapshot: async () => hostSnapshot(),
      getWindowsInventory: async () => ({
        processes: [], drives: [], batteries: [], gpus: [],
        network: [{ interfaceKey: 'private-adapter-name', receivedBytes: 5000 + sample * 6000, sentBytes: 2000 + sample * 1000 }],
      }),
    });
    const first = await service.getSnapshot();
    sample += 1;
    const second = await service.getSnapshot();
    assert.equal(first.host.resources.network.status, 'warming-up');
    assert.equal(second.host.resources.network.status, 'available');
    assert.equal(second.host.resources.network.downloadBytesPerSecond, 3000);
    assert.equal(second.host.resources.network.uploadBytesPerSecond, 500);
    assert.equal(second.host.resources.network.adapters[0].label, 'Network adapter 1');
    assert.equal(JSON.stringify(second.host.resources.network).includes('private-adapter-name'), false);
  } finally { await fs.rm(root, { recursive: true, force: true }); }
});
