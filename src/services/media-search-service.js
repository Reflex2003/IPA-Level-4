'use strict';

function createMediaSearchService({ mediaIndex, adapters = [], deviceBridge = null } = {}) {
  async function searchLocal(query) {
    if (!mediaIndex) return [];
    return mediaIndex.search(query).map((e) => ({ ...e, source: 'local', sourceLabel: e.deviceId || 'local' }));
  }

  async function searchConnectedDevices(query, { permissionCheck } = {}) {
    if (!deviceBridge) return [];
    const results = [];
    const devices = deviceBridge.connected().filter((d) => (d.trust === 'trusted' || d.trust === 'trusted-local') && d.mediaAccess === true);
    for (const device of devices) {
      if (permissionCheck && !permissionCheck(device.id, 'media.read')) continue;
      // Placeholder: real implementation would query device's media index over bridge
      // Only include if device has granted media access
    }
    return []; // Device media search over bridge not yet implemented; placeholders excluded
  }

  async function searchOnline(query, { services = [] } = {}) {
    const results = [];
    for (const adapter of adapters) {
      try {
        const adapterResults = await adapter.search(query);
        results.push(...adapterResults.map((r) => ({ ...r, source: adapter.name, sourceLabel: adapter.name })));
      } catch { /* ignore adapter failures */ }
    }
    return results;
  }

  async function search(query, { includeOnline = true, includeDevices = true } = {}) {
    const local = await searchLocal(query);
    const deviceResults = includeDevices ? await searchConnectedDevices(query) : [];
    const online = includeOnline ? await searchOnline(query) : [];
    return {
      query,
      local,
      devices: deviceResults,
      online,
      total: local.length + deviceResults.length + online.length,
      strategy: 'local-first',
    };
  }

  return { search, searchLocal, searchConnectedDevices, searchOnline };
}

module.exports = { createMediaSearchService };
