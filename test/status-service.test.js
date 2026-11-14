const test = require('node:test');
const assert = require('node:assert/strict');
const { createStatusService, getAdbExecutable, ADB_COMMAND_TIMEOUT_MS } = require('../src/services/status-service');

const fixedDate = new Date('2026-10-04T10:30:00.000Z');

test('the default Windows ADB path is based on the current user profile', () => {
  if (process.platform !== 'win32' || !process.env.LOCALAPPDATA) return;

  assert.match(getAdbExecutable(), /Android\\Sdk\\platform-tools\\adb\.exe$/i);
});

test('ADB commands allow time for the Windows daemon to restart after a USB reconnect', () => {
  assert.equal(ADB_COMMAND_TIMEOUT_MS, 15000);
});

test('initial status does not check the Android node', () => {
  const service = createStatusService({
    runAdb: async () => {
      throw new Error('should not be called');
    },
  });

  const status = service.initialStatus();

  assert.equal(status.androidNode.state, 'not_checked');
  assert.equal(status.lastChecked, null);
  assert.deepEqual(status.recentChecks, []);
});

test('a device response reports the Android node as available', async () => {
  const service = createStatusService({
    runAdb: async () => ({ stdout: 'device\n' }),
    now: () => fixedDate,
  });

  const status = await service.checkDevice();

  assert.equal(status.androidNode.state, 'available');
  assert.equal(status.lastChecked, fixedDate.toISOString());
  assert.deepEqual(status.recentChecks, [{
    checkedAt: fixedDate.toISOString(),
    androidState: 'available',
    androidLabel: 'Available',
  }]);
});

test('check history retains only the five most recent results in memory', async () => {
  let index = 0;
  const service = createStatusService({
    runAdb: async () => ({ stdout: 'device\n' }),
    now: () => new Date(`2026-10-04T10:3${index++}:00.000Z`),
  });

  let status;
  for (let check = 0; check < 6; check += 1) status = await service.checkDevice();

  assert.equal(status.recentChecks.length, 5);
  assert.equal(status.recentChecks[0].checkedAt, '2026-10-04T10:35:00.000Z');
  assert.equal(status.recentChecks[4].checkedAt, '2026-10-04T10:31:00.000Z');
});

test('a non-device response reports unavailable without exposing connection details', async () => {
  const service = createStatusService({
    runAdb: async () => ({ stdout: 'offline\n' }),
    now: () => fixedDate,
  });

  const status = await service.checkDevice();

  assert.equal(status.androidNode.state, 'unavailable');
  assert.match(status.androidNode.message, /Reconnect the phone/);
  assert.doesNotMatch(JSON.stringify(status), /192\.168\.\d+\.\d+:\d+/);
});

test('an ADB failure reports a safe error message', async () => {
  const service = createStatusService({
    runAdb: async () => {
      throw new Error('command unavailable');
    },
    now: () => fixedDate,
  });

  const status = await service.checkDevice();

  assert.equal(status.androidNode.state, 'error');
  assert.match(status.androidNode.message, /could not be checked/);
});
