'use strict';

const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const apk = path.join(root, 'android-app', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
const targets = { spark: 'TECNO KN4', a03: 'SM-A032F' };
const targetName = String(process.argv[2] || '').toLowerCase();
if (!targets[targetName]) { console.error('Choose a target: spark or a03.'); process.exit(2); }
if (!fs.existsSync(apk)) { console.error('APK not found. Run npm run android:build first.'); process.exit(2); }
const adb = process.env.IPA_ADB_PATH || (process.platform === 'win32' && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe') : 'adb');

function run(args) {
  const result = spawnSync(adb, args, { encoding: 'utf8', windowsHide: true, timeout: 30000 });
  if (result.error) throw new Error('Android Debug Bridge is not available.');
  if (result.status !== 0) throw new Error('Android Debug Bridge could not complete the install safely.');
  return result.stdout || '';
}

try {
  const lines = run(['devices']).split(/\r?\n/).slice(1).filter((line) => /\s+device\s*$/.test(line));
  const matches = [];
  for (const line of lines) {
    const serial = line.trim().split(/\s+/)[0];
    const model = run(['-s', serial, 'shell', 'getprop', 'ro.product.model']).trim();
    if (model === targets[targetName]) matches.push({ serial, model });
  }
  if (matches.length === 0) {
    console.error(`No authorized ${targets[targetName]} phone is online; deployment was cancelled.`);
    process.exit(1);
  }
  if (matches.length > 1) {
    console.warn(`More than one ${targetName} phone is connected (${matches.map((m) => m.serial).join(', ')}); using the first one (${matches[0].serial}). Disconnect the duplicate with: adb disconnect <serial>`);
  }
  const serial = matches[0].serial;
  const install = run(['-s', serial, 'install', '-r', apk]);
  if (!/Success\s*$/m.test(install)) throw new Error('Android did not confirm the APK installation.');
  run(['-s', serial, 'shell', 'am', 'force-stop', 'com.ianmorgan.ipa']);
  run(['-s', serial, 'shell', 'am', 'start', '-n', 'com.ianmorgan.ipa/.MainActivity']);
  console.log(`IPA 0.1.0 installed and opened on ${targets[targetName]}.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
