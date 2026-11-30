const test = require('node:test');
const assert = require('node:assert/strict');
const { createNetworkManager, localInterfaces, mapTailscaleStatus, tailscalePath } = require('../src/services/network-manager');

test('network manager prefers the local path first when both local and Tailscale are available', async () => {
  const manager = createNetworkManager({
    interfacesProvider: () => ({ WiFi: [{ address: '192.168.1.8', family: 'IPv4', internal: false, cidr: '192.168.1.8/24' }] }),
    runTailscale: async (args) => {
      assert.deepEqual(args, ['status', '--json']);
      return JSON.stringify({ BackendState: 'Running', TailscaleIPs: ['100.64.1.1'], Self: { HostName: 'ipa-laptop', OS: 'windows', Online: true, Active: true, ExitNodeOption: true }, Peer: { rawKey: { HostName: 'ipa-phone', OS: 'android', Online: true, Active: true, TailscaleIPs: ['100.64.1.2'], PublicKey: 'must-not-return' } }, ExitNodeID: '' });
    },
  });
  const status = await manager.snapshot();
  assert.equal(status.activeTransport, 'LOCAL');
  assert.equal(status.preferredTransport, 'LOCAL');
  assert.deepEqual(status.availableTransports, ['LOCAL', 'TAILSCALE']);
  assert.equal(status.tailscale.authenticated, true);
  assert.equal(status.tailscale.peers[0].name, 'ipa-phone');
  assert.equal(JSON.stringify(status).includes('must-not-return'), false);
});

test('network manager gracefully uses local network while Tailscale is starting', async () => {
  const manager = createNetworkManager({
    interfacesProvider: () => ({ Ethernet: [{ address: '10.0.0.8', family: 'IPv4', internal: false }] }),
    runTailscale: async () => JSON.stringify({ BackendState: 'Starting', TailscaleIPs: [], Self: { Online: false }, Peer: {} }),
  });
  const status = await manager.snapshot();
  assert.equal(status.activeTransport, 'LOCAL');
  assert.equal(status.state, 'degraded');
  assert.deepEqual(status.availableTransports, ['LOCAL']);
});

test('network manager reports offline and unavailable when no transport is present', async () => {
  const runTailscale = async () => { const error = new Error('not installed'); error.code = 'ENOENT'; throw error; };
  const status = await createNetworkManager({ interfacesProvider: () => ({}), runTailscale }).snapshot();
  assert.equal(status.activeTransport, 'OFFLINE');
  assert.equal(status.state, 'unavailable');
  assert.equal(status.tailscale.installed, false);
});

test('network helpers exclude loopback and map supported exit-node capabilities', () => {
  const records = localInterfaces({ eth0: [{ address: '127.0.0.1', family: 'IPv4', internal: true }, { address: '192.168.1.4', family: 'IPv4', internal: false }] });
  assert.equal(records.length, 1);
  assert.equal(records[0].address, '192.168.1.4');
  const status = mapTailscaleStatus({ BackendState: 'Running', TailscaleIPs: ['100.64.0.1'], Self: { Online: true, ExitNodeOption: true }, AdvertiseRoutes: ['0.0.0.0/0'] });
  assert.equal(status.exitNode.supported, true);
  assert.equal(status.exitNode.advertised, true);
  assert.match(tailscalePath({ ProgramFiles: 'C:\\Program Files' }, 'win32'), /Tailscale\\tailscale.exe$/);
});
