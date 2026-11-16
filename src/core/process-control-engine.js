'use strict';

function createProcessControlEngine({ platformAdapter, auditLedger, permissionEngine } = {}) {
  async function execute(action, params, { user, device, authorization } = {}) {
    const capability = 'process.control';
    if (permissionEngine && !permissionEngine.allows(capability, device, 4)) {
      // ELEVATED required for process control
      return { ok: false, reason: 'permission-denied', capability, required: 'ELEVATED' };
    }
    if (auditLedger) auditLedger.record({ user, action: `process.${action}`, device, target: params?.pid || params?.name, authorization, result: 'attempted', metadata: params });
    const adapter = platformAdapter || { execute: async () => ({ status: 'no-adapter' }) };
    const result = await adapter.execute(`process.${action}`, params);
    if (auditLedger) auditLedger.record({ user, action: `process.${action}`, device, target: params?.pid || params?.name, authorization, result: result?.status || 'unknown', metadata: params });
    return { ok: true, result };
  }

  return { execute };
}

module.exports = { createProcessControlEngine };
