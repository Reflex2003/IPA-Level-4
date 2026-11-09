const BUILT_INS = [
  { id: 'local-status', name: 'Local status dashboard', state: 'enabled', trust: 'bundled', permissions: ['status.read'] },
  { id: 'android-readonly', name: 'Android read-only overview', state: 'enabled', trust: 'bundled', permissions: ['device.info.read'] },
  { id: 'local-memory', name: 'Local memory', state: 'enabled', trust: 'bundled', permissions: ['memory.read', 'memory.write'] },
  { id: 'task-manager', name: 'Task manager', state: 'enabled', trust: 'bundled', permissions: ['task.read', 'task.write'] },
];

function listPlugins() { return BUILT_INS.map((plugin) => ({ ...plugin, permissions: [...plugin.permissions], extensibility: 'Declarative listing only; external plugin execution is disabled.' })); }

module.exports = { listPlugins };
