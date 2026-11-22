const { randomUUID } = require('node:crypto');

function connectionTypeFor(serial) {
  if (/^emulator-/i.test(serial)) return 'Emulator';
  if (serial.includes(':') || /_adb-tls-(connect|pair)/i.test(serial) || /^adb-/i.test(serial)) return 'Wireless';
  return 'USB';
}

const ANDROID_FEATURE_CAPABILITIES = Object.freeze({
  'android.hardware.camera.any': 'camera', 'android.hardware.camera.front': 'camera.front', 'android.hardware.camera.flash': 'camera.flash',
  'android.hardware.microphone': 'microphone', 'android.hardware.bluetooth': 'bluetooth', 'android.hardware.bluetooth_le': 'bluetooth.ble',
  'android.hardware.sensor.accelerometer': 'sensor.accelerometer', 'android.hardware.sensor.gyroscope': 'sensor.gyroscope',
  'android.hardware.sensor.compass': 'sensor.compass', 'android.hardware.sensor.light': 'sensor.light', 'android.hardware.sensor.proximity': 'sensor.proximity',
  'android.hardware.sensor.barometer': 'sensor.barometer', 'android.hardware.sensor.stepcounter': 'sensor.stepcounter',
  'android.hardware.sensor.stepdetector': 'sensor.stepdetector', 'android.hardware.location': 'location',
  'android.hardware.location.gps': 'location.gps', 'android.hardware.wifi': 'network.wifi', 'android.hardware.nfc': 'nfc',
  'android.hardware.touchscreen': 'display.touchscreen', 'android.hardware.faketouch': 'display.touch',
});

function mapAndroidFeatures(output) {
  const capabilities = new Set();
  for (const line of String(output || '').split(/\r?\n/)) {
    const feature = line.trim().replace(/^feature:/, '');
    if (ANDROID_FEATURE_CAPABILITIES[feature]) capabilities.add(ANDROID_FEATURE_CAPABILITIES[feature]);
  }
  return [...capabilities];
}

function stableAdbDeviceId(model, connectionType, instance = 1) {
  const safeModel = String(model || 'android-device').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'android-device';
  const safeTransport = String(connectionType || 'unknown').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  return `android-adb-${safeModel}-${safeTransport}-${Math.max(1, Number(instance) || 1)}`;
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
        const [modelResult, versionResult, featuresResult] = await Promise.all([
          runAdb(['-s', serial, 'shell', 'getprop', 'ro.product.model']).catch(() => null),
          runAdb(['-s', serial, 'shell', 'getprop', 'ro.build.version.release']).catch(() => null),
          runAdb(['-s', serial, 'shell', 'pm', 'list', 'features']).catch(() => null),
        ]);
        model = modelResult?.stdout?.trim().slice(0, 80) || null;
        androidVersion = versionResult?.stdout?.trim().slice(0, 20) || null;
        var capabilities = mapAndroidFeatures(featuresResult?.stdout || '');
      } else {
        var capabilities = [];
      }
      const id = randomUUID();
      next.set(id, { id, serial, state, model, androidVersion, connectionType: connectionTypeFor(serial), capabilities, discoveredAt: now().toISOString() });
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
    return { id: candidate.id, state: candidate.state, model: candidate.model, androidVersion: candidate.androidVersion, connectionType: candidate.connectionType, capabilities: [...(candidate.capabilities || [])], label: `${model} · ${candidate.connectionType}${suffix}`, selected, discoveredAt: candidate.discoveredAt };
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

module.exports = { createAdbTargetService, connectionTypeFor, mapAndroidFeatures, stableAdbDeviceId };
