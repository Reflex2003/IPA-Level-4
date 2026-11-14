const test = require('node:test');
const assert = require('node:assert/strict');
const { createAdbAutoConnect } = require('../src/services/adb-auto-connect');

test('auto-connect reports a successful USB reverse tunnel through the change callback', async () => {
  let reported = null;
  const service = createAdbAutoConnect({
    runAdb: async (args) => {
      if (args[0] === 'devices') return { stdout: 'List of devices attached\n\nadb-1\tdevice\n' };
      if (args[0] === 'reverse') return { stdout: '' };
      return { stdout: '' };
    },
    intervalMs: 100000,
    onChange: (result) => { reported = { ...result }; },
  });

  const result = await service.tick();

  assert.equal(result.usb, true);
  assert.equal(result.reverse, true);
  assert.ok(reported, 'expected the change callback after a successful USB reverse tunnel');
  assert.equal(reported.usb, true);
  service.stop();
});

test('auto-connect reports a successful wireless connection through the change callback', async () => {
  let reported = null;
  const service = createAdbAutoConnect({
    runAdb: async (args) => {
      if (args[0] === 'devices') return { stdout: 'List of devices attached\n' };
      if (args[0] === 'connect') return { stdout: 'connected' };
      if (args[0] === 'reverse') return { stdout: '' };
      return { stdout: '' };
    },
    intervalMs: 100000,
    onChange: (result) => { reported = { ...result }; },
  });

  service.setWirelessEndpoint('192.168.137.5:38429');
  const result = await service.tick();

  assert.equal(result.wireless, true);
  assert.equal(result.reverse, true);
  assert.ok(reported, 'expected the change callback after a successful wireless connection');
  assert.equal(reported.wireless, true);
  service.stop();
});
