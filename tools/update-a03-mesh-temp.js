const fs = require('fs');
const path = require('path');
const p = 'var/state/device-mesh.json';
let d = { devices: [] };
try { d = JSON.parse(fs.readFileSync(p, 'utf8')); } catch {}
const now = new Date().toISOString();
const upsert = (dev) => {
  const i = d.devices.findIndex(x => x.id === dev.id);
  if (i >= 0) d.devices[i] = { ...d.devices[i], ...dev, lastSeen: dev.lastSeen || now };
  else d.devices.push({ permissions: [], linked: false, lastSeen: now, ...dev });
};
upsert({
  id: 'samsung-a03-core',
  name: 'Samsung Galaxy A03 Core',
  type: 'android',
  platform: 'android-11',
  connectionType: 'usb',
  endpoint: null,
  capabilities: ['adb.status.read', 'adb.device-info.read', 'camera.hardware', 'microphone.hardware', 'bluetooth', 'wifi', 'location', 'usb', 'sensors.accelerometer', 'sensors.light', 'sensors.proximity', 'sensors.step'],
  resources: { model: 'SM-A032F', device: 'a3core', manufacturer: 'samsung', android: '11', sdk: 30, hardware: 'm168', ramTotalKB: 1891340, ramAvailableKB: 700132, storageDataFreeApprox: '7.9GB', batteryPercent: 46, batteryStatus: 'charging(usb)', screen: '720x1600', density: 320, wifiIp: '192.168.137.51', wifiSsid: 'IAN' },
  trust: 'unverified',
  status: 'connected',
  notes: 'Inspected via ADB USB (read-only). adb_wifi_enabled=0; wireless ADB over tcpip not confirmed. Low-end device: prefer laptop for heavy tasks.'
});
upsert({ id: 'android-node', name: 'TECNO KN4 · Wireless', type: 'android', platform: 'android-16', connectionType: 'Wireless', status: 'connected', trust: 'unverified', capabilities: ['adb.status.read', 'adb.device-info.read'], resources: { model: 'TECNO KN4', android: '16' } });
fs.mkdirSync(path.dirname(p), { recursive: true });
fs.writeFileSync(p, JSON.stringify(d, null, 2));
console.log('mesh updated', d.devices.map(x=>x.id).join(', '));
