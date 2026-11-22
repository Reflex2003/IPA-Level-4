const test = require('node:test');
const assert = require('node:assert/strict');
const { createAdbTargetService, mapAndroidFeatures, stableAdbDeviceId } = require('../src/services/adb-target-service');

test('ADB discovery returns short-lived opaque choices without exposing connection identifiers', async () => {
  const calls = [];
  const service = createAdbTargetService({ runAdb: async (args) => {
    calls.push(args);
    if (args[0] === 'devices') return { stdout: 'List of devices attached\nprivate-endpoint:46281 device\n' };
    if (args.includes('ro.product.model')) return { stdout: 'TECNO KN4\n' };
    if (args.includes('ro.build.version.release')) return { stdout: '16\n' };
    throw new Error('Unexpected command');
  } });
  const devices = await service.discover();
  assert.equal(devices.length, 1);
  assert.equal(devices[0].model, 'TECNO KN4');
  assert.equal(devices[0].androidVersion, '16');
  assert.equal(devices[0].connectionType, 'Wireless');
  assert.match(devices[0].label, /TECNO KN4 · Wireless/);
  assert.equal(JSON.stringify(devices).includes('private-endpoint'), false);
  assert.notEqual(devices[0].id, 'private-endpoint:46281');
  assert.equal(calls.length, 4);
});

test('ADB maps only reported Android hardware features and creates stable transport-scoped device identities', () => {
  const capabilities = mapAndroidFeatures('feature:android.hardware.camera.any\nfeature:android.hardware.bluetooth_le\nfeature:android.hardware.sensor.accelerometer\nfeature:android.hardware.unknown');
  assert.deepEqual(capabilities, ['camera', 'bluetooth.ble', 'sensor.accelerometer']);
  assert.equal(stableAdbDeviceId('TECNO KN4', 'Wireless'), stableAdbDeviceId('TECNO KN4', 'Wireless'));
  assert.notEqual(stableAdbDeviceId('TECNO KN4', 'Wireless'), stableAdbDeviceId('TECNO KN4', 'USB'));
  assert.notEqual(stableAdbDeviceId('TECNO KN4', 'Wireless', 1), stableAdbDeviceId('TECNO KN4', 'Wireless', 2));
});

test('duplicate ADB entries are distinguishable by safe transport labels without revealing serials', async () => {
  const service = createAdbTargetService({ runAdb: async (args) => {
    if (args[0] === 'devices') return { stdout: 'List of devices attached\nusb-secret device\n192.168.137.5:46281 device\n192.168.137.5:5555 device\n' };
    if (args.includes('ro.product.model')) return { stdout: 'TECNO KN4\n' };
    if (args.includes('ro.build.version.release')) return { stdout: '16\n' };
    throw new Error('Unexpected command');
  } });
  const devices = await service.discover();
  assert.deepEqual(devices.map((device) => device.connectionType), ['USB', 'Wireless', 'Wireless']);
  assert.deepEqual(devices.map((device) => device.label), ['TECNO KN4 · USB', 'TECNO KN4 · Wireless (1 of 2)', 'TECNO KN4 · Wireless (2 of 2)']);
  assert.equal(JSON.stringify(devices).includes('192.168.137.5'), false);
  assert.equal(JSON.stringify(devices).includes('usb-secret'), false);
});

test('selected ADB target is used only in memory for later read-only commands', async () => {
  const calls = [];
  const service = createAdbTargetService({ runAdb: async (args) => {
    calls.push(args);
    if (args[0] === 'devices') return { stdout: 'List of devices attached\nusb-serial device\n' };
    return { stdout: 'device\n' };
  } });
  const [candidate] = await service.discover();
  assert.equal(service.selection(), null);
  service.select(candidate.id);
  await service.run(['get-state']);
  assert.deepEqual(calls.at(-1), ['-s', 'usb-serial', 'get-state']);
  assert.equal(JSON.stringify(service.selection()).includes('usb-serial'), false);
});

test('re-scanning invalidates a removed target and refuses stale choices', async () => {
  let connected = true;
  const service = createAdbTargetService({ runAdb: async (args) => args[0] === 'devices'
    ? { stdout: connected ? 'List of devices attached\nphone-serial device\n' : 'List of devices attached\n' }
    : { stdout: '' } });
  const [candidate] = await service.discover();
  service.select(candidate.id);
  connected = false;
  assert.deepEqual(await service.discover(), []);
  assert.equal(service.selection(), null);
  assert.throws(() => service.select(candidate.id), /latest scan/);
});
