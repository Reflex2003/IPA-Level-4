'use strict';

function createHardwareControl({ permissionEngine, auditLedger, platformAdapter } = {}) {
  const SENSITIVE = new Set(['camera', 'microphone', 'sensors']);

  async function request(capability, { user, device, authorization, sessionScoped = true } = {}) {
    const permCap = 'hardware.control';
    if (SENSITIVE.has(capability)) {
      if (!permissionEngine || !permissionEngine.allows(permCap, device)) {
        return { ok: false, reason: 'permission-required', capability, prompt: `${capability} access requires permission. Enable high-risk capabilities first.` };
      }
    }
    if (auditLedger) auditLedger.record({ user, action: `hardware.${capability}.request`, device, target: capability, authorization, result: 'requested' });
    const adapter = platformAdapter || { execute: async () => ({ status: 'no-adapter' }) };
    const result = await adapter.execute(`hardware.${capability}`, { action: 'request' });
    return { ok: true, result };
  }

  async function release(capability, { user, device } = {}) {
    if (auditLedger) auditLedger.record({ user, action: `hardware.${capability}.release`, device, target: capability, result: 'released' });
    return { ok: true, capability, released: true };
  }

  return { request, release, SENSITIVE };
}

module.exports = { createHardwareControl };
