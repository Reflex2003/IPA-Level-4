const test = require('node:test');
const assert = require('node:assert/strict');
const { createAndroidTunnelService } = require('../src/services/android-tunnel-service');

function mockedAdb(serials) {
  const calls = [];
  const mappings = new Set();
  const runAdb = async (args) => {
    calls.push([...args]);
    if (args[0] === 'devices') return { stdout: `List of devices attached\n${serials.map((serial) => `${serial} device`).join('\n')}\n` };
    if (args.includes('ro.product.model')) return { stdout: 'TECNO KN4\n' };
    if (args.includes('ro.build.version.release')) return { stdout: '16\n' };
    const commandIndex = args.indexOf('reverse');
    if (commandIndex >= 0) {
      const operation = args[commandIndex + 1];
      if (operation === '--list') return { stdout: [...mappings].map((entry) => `${args[1]} ${entry}`).join('\n') };
      if (operation === '--remove') mappings.delete(`${args[commandIndex + 2]} ${args[commandIndex + 2]}`);
      else mappings.add(`${operation} ${args[commandIndex + 2]}`);
      return { stdout: '' };
    }
    throw new Error('Unexpected mocked ADB command');
  };
  return { calls, runAdb };
}

test('Android web tunnel uses the unique USB target and can be removed without exposing serials', async () => {
  const mocked = mockedAdb(['usb-private-serial', '192.168.137.5:46281', '192.168.137.5:5555']);
  const tunnel = createAndroidTunnelService({ runAdb: mocked.runAdb, port: 3114 });
  const linked = await tunnel.link();
  assert.equal(linked.linked, true);
  assert.equal(linked.device, 'TECNO KN4 · USB');
  assert.equal(JSON.stringify(linked).includes('usb-private-serial'), false);
  assert.equal(JSON.stringify(linked).includes('192.168.137.5'), false);
  assert.ok(mocked.calls.some((args) => args.includes('reverse') && args.includes('tcp:3114')));
  const unlinked = await tunnel.unlink();
  assert.equal(unlinked.linked, false);
  assert.match(unlinked.message, /removed/);
});

test('Android web tunnel refuses to guess between multiple USB phones', async () => {
  const mocked = mockedAdb(['usb-one', 'usb-two']);
  const tunnel = createAndroidTunnelService({ runAdb: mocked.runAdb, port: 3114 });
  await assert.rejects(tunnel.link(), /More than one USB phone/);
  assert.equal(mocked.calls.some((args) => args.includes('reverse') && args.includes('tcp:3114')), false);
});
