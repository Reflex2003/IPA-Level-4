'use strict';

function createPlatformAdapters() {
  const adapters = new Map();

  function register(platform, adapter) { adapters.set(platform, adapter); return adapter; }
  function get(platform) { return adapters.get(platform) || null; }
  function list() { return [...adapters.keys()]; }

  // Default stubs
  register('windows', {
    platform: 'windows',
    capabilities: ['process-control', 'system-config', 'file-system', 'hardware'],
    execute: async (action, params) => ({ platform: 'windows', action, params, status: 'stub', note: 'Windows adapter: implement via PowerShell/WinAPI.' }),
  });
  register('android', {
    platform: 'android',
    capabilities: ['device-config', 'app-management', 'connectivity', 'hardware'],
    execute: async (action, params) => ({ platform: 'android', action, params, status: 'stub', note: 'Android adapter: implement via ADB/Accessibility/MediaProjection.' }),
  });
  register('generic', {
    platform: 'generic',
    capabilities: [],
    execute: async (action, params) => ({ platform: 'generic', action, params, status: 'unsupported' }),
  });

  return { register, get, list };
}

module.exports = { createPlatformAdapters };
