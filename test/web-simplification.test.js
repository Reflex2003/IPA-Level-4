const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const publicRoot = path.resolve(__dirname, '..', 'public');

test('web simplification: one Settings area, history in the workspace view, device tests at the bottom of Settings', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');

  // History is part of the workspace view: the dashboard's Recent events
  // panel links to the audit trail as "See recent actions".
  assert.ok(html.includes('See recent actions'), 'dashboard should link recent actions from the workspace view');
  assert.ok(html.includes('data-go="diagnostics"'), 'recent actions should open the audit trail');
  // Device tests live at the bottom of Settings, not in the Devices view.
  assert.ok(html.includes('id="test-microphone"'), 'missing microphone test in Settings');
  assert.ok(html.includes('id="test-speaker"'), 'missing speaker test in Settings');
  assert.ok(html.includes('id="test-camera"'), 'missing camera test in Settings');
  assert.ok(!app.includes('hardware-test-controls'), 'device tests should no longer be injected into the Devices view');
  assert.ok(!app.includes('camera-preset'), 'camera presets went with the old Devices-view tests');
  // Advanced views are still in the page (hidden, not deleted).
  for (const view of ['devices', 'models', 'diagnostics', 'automation', 'security', 'project-zero']) {
    assert.ok(html.includes(`data-view="${view}"`), `advanced view must still exist in the page: ${view}`);
  }
});

test('web simplification: Simple / Advanced mode hides advanced entries and never deletes them', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');

  assert.ok(html.includes('id="simple-mode-toggle"'), 'missing Simple/Advanced toggle in Settings');
  assert.match(app, /ipa-simple-mode/);
  assert.match(app, /function isSimpleMode\(\)/);
  assert.match(app, /function applySimpleMode\(\)/);
  assert.match(app, /ADVANCED_VIEWS/);
  // Simple keeps Home, Ask, Memory, Tasks and Settings visible.
  for (const view of ['dashboard', 'chat', 'memory', 'tasks', 'settings']) {
    assert.ok(!html.includes(`data-view="${view}" data-advanced`), `${view} must stay visible in Simple mode`);
  }
  for (const view of ['devices', 'models', 'diagnostics', 'automation', 'security', 'project-zero']) {
    assert.ok(html.includes(`data-view="${view}" data-advanced`), `${view} must be marked advanced`);
  }
  assert.match(styles, /body\.simple-mode \[data-advanced\]/);
  // Reaching an advanced view in Simple mode shows Settings with a note.
  assert.match(app, /That is an advanced view/);
});

test('web simplification: Home quick actions, Talk to IPA and Ollama status', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');

  assert.ok(html.includes('id="quick-remember"'), 'missing Remember this quick action');
  assert.ok(html.includes('id="quick-remind"'), 'missing Remind me quick action');
  assert.ok(html.includes('id="quick-call-text"'), 'missing Call / Text quick action');
  assert.ok(html.includes('id="talk-to-ipa"'), 'missing big Talk to IPA button');
  assert.ok(html.includes('id="ollama-status"'), 'missing Ollama status line on Home');
  assert.ok(html.includes('id="call-text-number"'), 'Call / Text needs a number typed by the user');
  assert.match(app, /updateOllamaStatus/);
  assert.match(app, /Ollama: on — using/);
  assert.match(app, /Ollama: off —/);
  // Call / Text never reads contacts: only tel:/sms: links from typed input.
  assert.match(app, /tel:\$\{number\}/);
  assert.match(app, /sms:\$\{number\}/);
  assert.match(app, /does not read your contacts/);
  // Talk to IPA starts the same voice input as Ask.
  assert.match(app, /\$\('#voice-input'\)/);
});

test('web simplification: tasks can have a time and IPA reminds the user', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');

  assert.ok(html.includes('name="dueAt"'), 'task form needs a reminder time field');
  assert.ok(html.includes('id="reminder-banner"'), 'missing in-app reminder banner');
  assert.ok(html.includes('id="notification-permission-button"'), 'missing pop-up reminder permission control in Settings');
  assert.match(app, /function fireReminder/);
  assert.match(app, /function showReminderBanner/);
  assert.match(app, /new Notification\('IPA reminder'/);
  assert.match(app, /Notification\.permission === 'granted'/);
  assert.match(app, /ipa-reminded-tasks/);
  // A blocked permission is said plainly, never silent.
  assert.match(app, /Pop-ups are blocked in this browser/);
  // The reminder time is shown on the task itself.
  assert.match(app, /Remind me: /);
});

test('web simplification: backup of Memory and Tasks in Settings', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');

  assert.ok(html.includes('id="backup-export"'), 'missing backup download in Settings');
  assert.ok(html.includes('id="backup-import"'), 'missing backup restore in Settings');
  assert.match(app, /ipa-backup-/);
  assert.match(app, /\/api\/memory\/import/);
  assert.match(app, /\/api\/tasks/);
  assert.match(app, /\/api\/reminders/);
  // Importing memories replaces them; that must be confirmed, not silent.
  assert.match(app, /Memories in the backup replace the memories saved here now/);
});

test('web simplification: plain-English copy for technical labels', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const manager = await fs.readFile(path.join(publicRoot, 'model-manager.js'), 'utf8');

  assert.ok(!manager.includes('API key'), 'model form should say Secret key, not API key');
  assert.ok(manager.includes('Secret key'), 'model form should label the secret key plainly');
  assert.ok(!html.includes('No local model endpoint is configured'), 'models view should not say endpoint');
  assert.ok(!app.includes('Wireless ADB endpoint'), 'auto-connect prompt should not say endpoint');
  assert.ok(!html.includes('saved wireless endpoints'), 'devices view should not say endpoints');
});
