'use strict';

const path = require('node:path');
const { spawnSync } = require('node:child_process');

const targetModels = { spark: 'TECNO KN4', a03: 'SM-A032F' };
const action = String(process.argv[2] || '').toLowerCase();
const target = String(process.argv[3] || '').toLowerCase();
if (!['link', 'unlink'].includes(action) || !targetModels[target]) {
  console.error('Choose: node tools/android-ollama-phone.js link|unlink spark|a03'); process.exit(2);
}
const port = 11434;
const adb = process.env.IPA_ADB_PATH || (process.platform === 'win32' && process.env.LOCALAPPDATA ? path.join(process.env.LOCALAPPDATA, 'Android', 'Sdk', 'platform-tools', 'adb.exe') : 'adb');
function run(args) {
  const result = spawnSync(adb, args, { encoding: 'utf8', windowsHide: true, timeout: 20000 });
  if (result.error || result.status !== 0) throw new Error('Android Debug Bridge could not complete the local Ollama connection.');
  return result.stdout || '';
}
try {
  const devices = run(['devices']).split(/\r?\n/).slice(1).filter((line) => /\s+device\s*$/.test(line));
  const matches = [];
  for (const line of devices) {
    const serial = line.trim().split(/\s+/)[0];
    if (run(['-s', serial, 'shell', 'getprop', 'ro.product.model']).trim() === targetModels[target]) matches.push(serial);
  }
  if (matches.length !== 1) throw new Error(matches.length ? `More than one ${targetModels[target]} is online; no connection was changed.` : `No authorized ${targetModels[target]} connection is online; no connection was changed.`);
  const serial = matches[0];
  const before = run(['-s', serial, 'reverse', '--list']);
  const exists = before.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
  if (action === 'link' && !exists) run(['-s', serial, 'reverse', `tcp:${port}`, `tcp:${port}`]);
  if (action === 'unlink' && exists) run(['-s', serial, 'reverse', '--remove', `tcp:${port}`]);
  const after = run(['-s', serial, 'reverse', '--list']);
  const linked = after.split(/\r?\n/).some((line) => line.trim().endsWith(`tcp:${port} tcp:${port}`));
  if (linked !== (action === 'link')) throw new Error('The requested local Ollama connection could not be verified.');
  console.log(linked ? `Phone localhost:${port} now reaches laptop localhost:${port}; set the phone IPA model URL to http://127.0.0.1:${port}.` : `The phone-to-laptop Ollama reverse connection was removed.`);
} catch (error) { console.error(error.message); process.exitCode = 1; }
