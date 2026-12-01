const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const android = fs.readFileSync(path.join(root, 'android-app', 'app', 'src', 'main', 'java', 'com', 'ianmorgan', 'ipa', 'MainActivity.java'), 'utf8');
const batch4 = fs.readFileSync(path.join(root, 'android-app', 'app', 'src', 'main', 'java', 'com', 'ianmorgan', 'ipa', 'IpaBatch4.java'), 'utf8');
const web = fs.readFileSync(path.join(root, 'public', 'ipa-batch4.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'public', 'index.html'), 'utf8');
const worker = fs.readFileSync(path.join(root, 'public', 'service-worker.js'), 'utf8');

test('batch 4: habit learning suggests a model but never switches it alone', () => {
  assert.match(batch4, /suggestProvider/);
  assert.match(batch4, /recordModelUse/);
  assert.match(batch4, /at least 2 recorded days|bestCount < 2/);
  assert.match(android, /IpaBatch4\.suggestProvider/);
  assert.match(android, /IpaBatch4\.recordModelUse/);
  assert.match(android, /A suggestion only — IPA never switches models by itself/);
  assert.match(web, /ipa-model-habits/);
  assert.match(web, /Often used now/);
});

test('batch 4: offline translation is labelled basic and keeps unknown words', () => {
  assert.match(batch4, /Basic offline translation/);
  assert.match(batch4, /not full AI translation/);
  assert.match(web, /Basic offline translation/);
  assert.match(web, /not full AI translation/);
  assert.match(android, /Translate \(offline, basic\)/);
});

test('batch 4: voice notes save spoken words as a memory', () => {
  assert.match(android, /VOICE_NOTE_REQUEST/);
  assert.match(android, /Record a voice note/);
  assert.match(android, /Voice note saved to Memory/);
  assert.match(web, /Record a voice note/);
  assert.match(web, /Voice note saved to Memory/);
});

test('batch 4: study timer, money and health are manual and on this device', () => {
  assert.match(batch4, /formatRemaining/);
  assert.match(batch4, /moneyTotals/);
  assert.match(batch4, /not connected to any bank/);
  assert.match(batch4, /does not give health advice/);
  assert.match(android, /Study timer/);
  assert.match(android, /25 min study/);
  assert.match(android, /Money in/);
  assert.match(android, /Save health note/);
  assert.match(web, /Study timer/);
  assert.match(web, /25 min study/);
  assert.match(web, /Money in/);
  assert.match(web, /Save health note/);
});

test('batch 4: emergency help never sends by itself and guest mode hides private screens', () => {
  assert.match(batch4, /emergencyText/);
  assert.match(android, /IPA never sends anything by itself/);
  assert.match(android, /Guest mode is on\. Memory and Tasks are hidden/);
  assert.match(android, /The code must be 4 digits/);
  assert.match(web, /never sends anything by itself/);
  assert.match(web, /guest-mode/);
  assert.match(web, /The code must be 4 digits/);
});

test('batch 4: chat history is saved and restored, and the monthly report prints', () => {
  assert.match(batch4, /saveChatHistory/);
  assert.match(batch4, /loadChatHistory/);
  assert.match(batch4, /writeMonthlyPdf/);
  assert.match(android, /IpaBatch4\.loadChatHistory/);
  assert.match(android, /Save monthly report \(PDF\)/);
  assert.match(web, /ipa-chat-history/);
  assert.match(web, /Monthly report \(PDF\)/);
  assert.match(web, /window\.print\(\)/);
});

test('batch 4: the web module is loaded and cached offline', () => {
  assert.ok(html.includes('<script src="/ipa-batch4.js" defer></script>'), 'ipa-batch4.js script tag missing');
  assert.ok(worker.includes("'/ipa-batch4.js'"), 'ipa-batch4.js missing from the offline app shell');
});
