const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const publicRoot = path.resolve(__dirname, '..', 'public');

test('control centre regroups features into six simple primary sections', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');

  for (const section of ['Intelligence', 'Devices & Connectivity', 'Media & Entertainment', 'Automation & Monitoring', 'System', 'Security & Access']) {
    assert.ok(app.includes(`['${section}'`), `missing navigation group: ${section}`);
  }
  assert.match(app, /function regroupNavigation\(\)/);

  for (const view of ['dashboard', 'chat', 'memory', 'devices', 'resource-manager', 'system-doctor', 'tasks', 'automation', 'missions', 'study', 'knowledge', 'entertainment', 'knowledge-graph', 'agents', 'pairing', 'news', 'device-mesh', 'media', 'handoff', 'models', 'plugins', 'security', 'diagnostics', 'settings', 'project-zero']) {
    assert.ok(html.includes(`data-view="${view}"`), `missing control centre view: ${view}`);
  }
  for (const obsolete of ['deep-space', 'electric-blue', 'cyan-aurora', 'violet-pulse', 'obsidian', 'titanium', 'minimal-light']) {
    assert.ok(!html.includes(`value="${obsolete}"`), `obsolete theme remains selectable: ${obsolete}`);
  }
});

test('compact navigation uses the H D C V M A S P letter shortcuts and persists the choice', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');

  for (const key of ['H', 'C', 'M', 'A', 'S', 'P']) {
    assert.ok(html.includes(`data-nav-key="${key}"`), `missing compact navigation badge key: ${key}`);
  }

  assert.match(styles, /\.nav-group-label/);
  assert.match(styles, /body\.nav-compact \.nav-group-label/);
  assert.match(styles, /body\.nav-compact \.nav-item:not\(\[data-nav-key\]\)/);
  assert.match(styles, /body\.nav-compact \.nav-item \.nav-label/);
  assert.match(styles, /content: attr\(data-nav-key\)/);

  assert.match(app, /ipa-nav-mode/);
  assert.match(app, /navModeToggle|nav-mode-toggle/);
  assert.match(app, /COMPACT_NAV/);
  assert.match(app, /nav-compact/);
  for (const key of ['H', 'D', 'C', 'V', 'M', 'A', 'S', 'P']) {
    assert.ok(new RegExp(`${key}:\\s*'`).test(app), `missing compact navigation handler for key: ${key}`);
  }
});

test('settings exposes the five supported premium themes', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');

  for (const theme of ['forest', 'arctic', 'graphite', 'amoled', 'nyumbani']) {
    assert.ok(html.includes(`value="${theme}"`), `missing theme option: ${theme}`);
    assert.ok(styles.includes(`body.theme-${theme}`), `missing theme styles: ${theme}`);
  }
  for (const obsolete of ['deep-space', 'electric-blue', 'cyan-aurora', 'violet-pulse', 'obsidian', 'titanium', 'minimal-light']) {
    assert.ok(!html.includes(`value="${obsolete}"`), `obsolete theme remains selectable: ${obsolete}`);
    assert.ok(!styles.includes(`body.theme-${obsolete}`), `obsolete theme styles remain: ${obsolete}`);
  }
});

test('kenya flag waves at the top on every theme and can be turned off', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');

  assert.ok(html.includes('id="kenya-flag"'), 'missing kenya flag overlay');
  assert.ok(html.includes('id="kenya-flag-toggle"'), 'missing kenya flag toggle');
  assert.match(app, /ipa-kenya-flag/);
  assert.match(styles, /#kenya-flag/);
  assert.match(styles, /kenya-flag-wave/);
  assert.match(styles, /body\.kenya-flag-off #kenya-flag/);
  assert.ok(styles.includes('nyumbani-savannah.jpg'), 'nyumbani background photo missing');
});

test('sign-in form accepts the configured eight-digit Project Zero PIN without displaying it', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  assert.match(html, /id="login-pin"[^>]*minlength="8"/);
  assert.doesNotMatch(html, /88888888/);
});
