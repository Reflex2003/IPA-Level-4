const { randomUUID } = require('node:crypto');

function connectionTypeFor(serial) {
  if (/^emulator-/i.test(serial)) return 'Emulator';
  if (serial.includes(':') || /_adb-tls-(connect|pair)/i.test(serial) || /^adb-/i.test(serial)) return 'Wireless';
  return 'USB';
}

function createAdbTargetService({ runAdb, now = () => new Date() } = {}) {
  if (typeof runAdb !== 'function') throw new TypeError('runAdb must be provided.');
  let candidates = new Map();
  let selectedSerial = null;
  let selectedDevice = null;

  async function discover() {
    const { stdout = '' } = await runAdb(['devices']);
    const rows = stdout.split(/\r?\n/).slice(1).map((line) => line.trim()).filter(Boolean);
    const next = new Map();
    for (const row of rows.slice(0, 8)) {
      const match = row.match(/^(\S+)\s+(device|offline|unauthorized)$/);
      if (!match) continue;
      const [, serial, state] = match;
      let model = null;
      let androidVersion = null;
      if (state === 'device') {
        const [modelResult, versionResult] = await Promise.all([
          runAdb(['-s', serial, 'shell', 'getprop', 'ro.product.model']).catch(() => null),
          runAdb(['-s', serial, 'shell', 'getprop', 'ro.build.version.release']).catch(() => null),
        ]);
        model = modelResult?.stdout?.trim().slice(0, 80) || null;
        androidVersion = versionResult?.stdout?.trim().slice(0, 20) || null;
      }
      const id = randomUUID();
      next.set(id, { id, serial, state, model, androidVersion, connectionType: connectionTypeFor(serial), discoveredAt: now().toISOString() });
    }
    candidates = next;
    if (selectedDevice && ![...next.values()].some((item) => item.serial === selectedSerial && item.state === 'device')) {
      selectedSerial = null;
      selectedDevice = null;
    }
    return list();
  }

  function safe(candidate, selected = false, duplicateNumber = null, duplicateCount = 1) {
    const model = candidate.model || 'Android device';
    const suffix = duplicateCount > 1 ? ` (${duplicateNumber} of ${duplicateCount})` : '';
    return { id: candidate.id, state: candidate.state, model: candidate.model, androidVersion: candidate.androidVersion, connectionType: candidate.connectionType, label: `${model} · ${candidate.connectionType}${suffix}`, selected, discoveredAt: candidate.discoveredAt };
  }

  function list() {
    const devices = [...candidates.values()];
    const duplicateCounts = new Map();
    const duplicatePositions = new Map();
    for (const candidate of devices) {
      const key = `${candidate.model || 'Android device'}|${candidate.androidVersion || ''}|${candidate.connectionType}|${candidate.state}`;
      duplicateCounts.set(key, (duplicateCounts.get(key) || 0) + 1);
    }
    return devices.map((candidate) => {
      const key = `${candidate.model || 'Android device'}|${candidate.androidVersion || ''}|${candidate.connectionType}|${candidate.state}`;
      const position = (duplicatePositions.get(key) || 0) + 1;
      duplicatePositions.set(key, position);
      return safe(candidate, candidate.serial === selectedSerial, position, duplicateCounts.get(key));
    });
  }

  function selection() {
    if (!selectedDevice) return null;
    return { model: selectedDevice.model, androidVersion: selectedDevice.androidVersion, connectionType: selectedDevice.connectionType, label: selectedDevice.label, selectedAt: selectedDevice.selectedAt };
  }

  function select(id) {
    const candidate = candidates.get(id);
    if (!candidate || candidate.state !== 'device') throw Object.assign(new Error('Select a connected Android device from the latest scan.'), { statusCode: 400 });
    selectedSerial = candidate.serial;
    const safeCandidate = list().find((item) => item.id === candidate.id);
    selectedDevice = { model: candidate.model, androidVersion: candidate.androidVersion, connectionType: candidate.connectionType, label: safeCandidate.label, selectedAt: now().toISOString() };
    return { ...selectedDevice };
  }

  function selectBySerial(serial) {
    const candidate = [...candidates.values()].find((item) => item.serial === serial && item.state === 'device');
    if (!candidate) throw Object.assign(new Error('The requested Android connection is not in the latest scan.'), { statusCode: 404 });
    select(candidate.id);
    return list().find((item) => item.id === candidate.id);
  }

  function run(args = []) {
    return runAdb(selectedSerial ? ['-s', selectedSerial, ...args] : args);
  }

  return { discover, list, selection, select, selectBySerial, run };
}

module.exports = { createAdbTargetService, connectionTypeFor };
