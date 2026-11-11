const CAPABILITY_STATES = new Set(['supported', 'unsupported', 'restricted', 'unavailable', 'unknown']);
const AUTHORIZATION_STATES = new Set(['not_required', 'required', 'granted', 'denied', 'unknown']);
const DISCOVERY_SOURCES = new Set(['local-runtime', 'browser-api', 'android-api', 'test-adapter', 'not-discovered', 'adapter']);

const CAPABILITIES = Object.freeze([
  'vision.camera', 'vision.screen', 'audio.input', 'audio.output', 'sensor.read',
  'location.read', 'input.control', 'system.resources', 'storage.read', 'network.status',
]);

const DEFAULT_DEVICES = [
  {
    id: 'ipa-laptop', role: 'host', trust: 'trusted-local', connection: 'online',
    capabilities: [{ id: 'system.resources', state: 'supported', authorization: 'not_required', source: 'local-runtime' }],
  },
  {
    id: 'android-node', role: 'android', trust: 'unverified', connection: 'unknown',
    capabilities: CAPABILITIES.filter((id) => id !== 'system.resources').map((id) => ({ id, state: 'unknown', authorization: 'unknown', source: 'not-discovered' })),
  },
];

function cloneDevice(device) {
  return { ...device, capabilities: device.capabilities.map((capability) => ({ ...capability })) };
}

function createDeviceCapabilityManager({ devices = DEFAULT_DEVICES, now = () => new Date() } = {}) {
  const profiles = new Map(devices.map((device) => [device.id, cloneDevice(device)]));

  function list() {
    return [...profiles.values()].map((device) => ({ ...cloneDevice(device), discoveredAt: device.discoveredAt || null }));
  }

  function get(deviceId) {
    const device = profiles.get(deviceId);
    return device ? cloneDevice(device) : null;
  }

  function update(deviceId, discovery) {
    const device = profiles.get(deviceId);
    if (!device) throw Object.assign(new Error('Device profile not found.'), { statusCode: 404 });
    if (!discovery || typeof discovery !== 'object' || !Array.isArray(discovery.capabilities)) {
      throw Object.assign(new Error('A capability discovery result is required.'), { statusCode: 400 });
    }
    for (const item of discovery.capabilities) {
      if (!CAPABILITIES.includes(item.id) || !CAPABILITY_STATES.has(item.state) || !AUTHORIZATION_STATES.has(item.authorization)) {
        throw Object.assign(new Error('Capability discovery result is invalid.'), { statusCode: 400 });
      }
    }
    device.connection = ['online', 'offline', 'connecting', 'unauthorized', 'error', 'unknown'].includes(discovery.connection) ? discovery.connection : device.connection;
    device.trust = ['trusted-local', 'trusted', 'untrusted', 'unverified'].includes(discovery.trust) ? discovery.trust : device.trust;
    for (const item of discovery.capabilities) {
      const safe = { id: item.id, state: item.state, authorization: item.authorization, source: DISCOVERY_SOURCES.has(item.source) ? item.source : 'adapter' };
      const currentIndex = device.capabilities.findIndex((entry) => entry.id === item.id);
      if (currentIndex < 0) device.capabilities.push(safe);
      else device.capabilities[currentIndex] = safe;
    }
    device.discoveredAt = now().toISOString();
    return cloneDevice(device);
  }

  function selectProvider(capabilityId) {
    return list().find((device) => device.trust.startsWith('trusted') && device.connection === 'online'
      && device.capabilities.some((item) => item.id === capabilityId && item.state === 'supported'
        && ['not_required', 'granted'].includes(item.authorization))) || null;
  }

  return { list, get, update, selectProvider };
}

module.exports = { createDeviceCapabilityManager, CAPABILITIES, CAPABILITY_STATES, AUTHORIZATION_STATES };
