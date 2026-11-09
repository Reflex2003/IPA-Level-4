const test = require('node:test');
const assert = require('node:assert/strict');
const { createDeviceInfoService, parseStorage } = require('../src/services/device-info-service');

const fixedDate = new Date('2026-10-04T11:00:00.000Z');

test('initial device info does not contact the phone', () => {
  const service = createDeviceInfoService({
    runAdb: async () => {
      throw new Error('should not be called');
    },
  });

  const info = service.initialInfo();

  assert.equal(info.androidNode.state, 'not_checked');
  assert.equal(info.lastChecked, null);
});

test('a successful check returns only the approved device overview fields', async () => {
  const calls = [];
  const responses = new Map([
    ['shell getprop ro.product.model', 'TECNO KN4\n'],
    ['shell getprop ro.build.version.release', '16\n'],
    ['shell df -k /data', 'Filesystem 1K-blocks Used Available Use% Mounted on\n/dev/block/dm-85 232042036 168800664 62704504 73% /data/user/0\n'],
  ]);
  const service = createDeviceInfoService({
    runAdb: async (args) => {
      calls.push(args.join(' '));
      return { stdout: responses.get(args.join(' ')) };
    },
    now: () => fixedDate,
  });

  const info = await service.checkDeviceInfo();

  assert.deepEqual(calls.sort(), [...responses.keys()].sort());
  assert.equal(info.androidNode.state, 'available');
  assert.equal(info.androidNode.model, 'TECNO KN4');
  assert.equal(info.androidNode.androidVersion, '16');
  assert.deepEqual(info.androidNode.storage, { total: '221.3 GB', free: '59.8 GB' });
  assert.doesNotMatch(JSON.stringify(info), /192\.168\.\d+\.\d+:\d+/);
});

test('a failed check returns a safe error without raw command output', async () => {
  const service = createDeviceInfoService({
    runAdb: async () => {
      throw new Error('internal connection details');
    },
    now: () => fixedDate,
  });

  const info = await service.checkDeviceInfo();

  assert.equal(info.androidNode.state, 'error');
  assert.equal(info.androidNode.model, null);
  assert.match(info.androidNode.message, /could not be checked/);
});

test('storage parser handles an unavailable response safely', () => {
  assert.deepEqual(parseStorage('unexpected output'), { total: 'Unavailable', free: 'Unavailable' });
});
