const fs = require('node:fs/promises');
const path = require('node:path');

async function inspectPath(target) {
  try { await fs.access(target); return 'pass'; }
  catch (error) { return error.code === 'ENOENT' ? 'warning' : 'blocked'; }
}

function createSystemDoctor({ projectRoot, dataRoot, memoryEncryptionConfigured, getResourceManagerSnapshot, adbTargetService, now = () => new Date() }) {
  return {
    async run() {
      const resource = await getResourceManagerSnapshot();
      const [projectState, dataState, publicState] = await Promise.all([
        inspectPath(projectRoot), inspectPath(dataRoot), inspectPath(path.join(projectRoot, 'public', 'index.html')),
      ]);
      let packageCheck;
      if (await inspectPath(path.join(projectRoot, 'manifest.json')) === 'pass') {
        try {
          const { verifyPackage } = require('../../tools/project-zero/verify-package');
          const verified = await verifyPackage(projectRoot);
          packageCheck = { name: 'Project Zero package integrity', state: verified.valid ? 'pass' : 'warning', detail: verified.valid ? `${verified.checked} shipped files match their SHA-256 manifest.` : `Integrity check found ${verified.errors.length} problem(s).` };
        } catch { packageCheck = { name: 'Project Zero package integrity', state: 'blocked', detail: 'The package verifier could not run.' }; }
      } else packageCheck = { name: 'Project Zero package integrity', state: 'blocked', detail: 'This source folder has no portable release manifest. Removable drives are not scanned automatically.' };
      const checks = [
        { name: 'IPA runtime', state: Number(process.versions.node.split('.')[0]) >= 24 ? 'pass' : 'warning', detail: `Node.js ${process.version}; IPA recommends Node.js 24 or newer.` },
        { name: 'Local project files', state: projectState === 'pass' && publicState === 'pass' ? 'pass' : 'warning', detail: projectState === 'pass' && publicState === 'pass' ? 'Project and local app shell are readable.' : 'A project file is missing or unreadable.' },
        { name: 'Local data folder', state: dataState === 'pass' ? 'pass' : dataState === 'warning' ? 'warning' : 'blocked', detail: dataState === 'pass' ? 'IPA data folder is accessible.' : 'IPA data folder is missing or access is limited.' },
        { name: 'Memory encryption', state: memoryEncryptionConfigured ? 'pass' : 'warning', detail: memoryEncryptionConfigured ? 'Sensitive memory encryption is configured.' : 'Sensitive memory remains locked until a passphrase is configured.' },
        { name: 'CPU and memory', state: ['high', 'elevated'].includes(resource.host.resources.memory.pressure) ? 'warning' : 'pass', detail: `${resource.host.resources.cpuPercent ?? 'Unknown'}% CPU; ${resource.host.resources.memory.usedPercent ?? 'Unknown'}% memory used.` },
        { name: 'Storage pressure', state: resource.host.drives.some((drive) => Number.isFinite(drive.usedPercent) && drive.usedPercent >= 90) ? 'warning' : resource.host.drives.length ? 'pass' : 'blocked', detail: resource.host.drives.length ? `${resource.host.drives.length} drive(s) returned by the host provider.` : 'Drive inventory is unavailable from this platform/provider.' },
        { name: 'Android node', state: adbTargetService.selection() ? 'blocked' : 'warning', detail: adbTargetService.selection() ? 'A phone is selected; run the separate Android check when you want to contact it.' : 'Not checked. Select a phone and explicitly run its resource check if needed.' },
        { name: 'GPU and thermal sensors', state: 'blocked', detail: 'GPU utilization and laptop CPU temperature are not exposed by the configured provider.' },
        { name: 'Process controls', state: 'blocked', detail: 'Process stop/restart actions are not implemented; process view is read-only.' },
        packageCheck,
      ];
      return { generatedAt: now().toISOString(), state: checks.some((item) => item.state === 'warning') ? 'attention' : 'review', readOnly: true, checks };
    },
  };
}

module.exports = { createSystemDoctor };
