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

test('kenya strip only: thin black/white/red/white/green strip at the top, no large flag, no shield', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');

  // Strip only: the thin strip at the very top, with white fimbriation in
  // the real flag's proportions (30/5/30/5/30), arrangement left-to-right
  // black, red, green exactly as before.
  assert.ok(html.includes('class="kenya-strip"'), 'missing kenya strip');
  assert.ok(html.includes('id="kenya-strip-toggle"'), 'missing kenya strip toggle');
  assert.match(app, /kenyaStripOn/);
  assert.match(styles, /\.kenya-strip/);
  assert.ok(styles.includes('linear-gradient(90deg, #000 0 30%, #fff 30% 35%, #922529 35% 65%, #fff 65% 70%, #006341 70% 100%)'), 'strip white fimbriation is not 30/5/30/5/30');
  assert.match(styles, /body\.kenya-strip-off \.kenya-strip/);
  // No large waving flag and no shield anywhere in the web app.
  assert.ok(!html.includes('id="kenya-flag"'), 'large kenya flag overlay still present');
  assert.ok(!html.includes('kenya-flag'), 'kenya flag overlay still referenced in html');
  assert.ok(!styles.includes('#kenya-flag'), 'kenya flag styles still present');
  assert.ok(!styles.includes('kenya-flag-wave'), 'kenya flag wave animation still present');
  assert.ok(!app.includes('applyKenyaFlag'), 'waving flag toggle code still present');
  assert.ok(styles.includes('nyumbani-savannah.jpg'), 'nyumbani background photo missing');
});

test('sign-in form accepts the configured eight-digit Project Zero PIN without displaying it', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  assert.match(html, /id="login-pin"[^>]*minlength="8"/);
  assert.doesNotMatch(html, /88888888/);
});

test('appearance: photo backgrounds per theme, big text, per-screen accents, living avatar and phone-style bottom bar', async () => {
  const html = await fs.readFile(path.join(publicRoot, 'index.html'), 'utf8');
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');

  // 19. Every theme except AMOLED has its own real photo background.
  for (const photo of ['theme-forest.jpg', 'theme-arctic.jpg', 'theme-graphite.jpg', 'nyumbani-savannah.jpg']) {
    assert.ok(styles.includes(photo), `missing theme photo: ${photo}`);
  }
  assert.ok(!styles.includes('theme-amoled.jpg'), 'AMOLED must stay plain dark, no photo');
  // 27. Kenya touch on every theme, not only Nyumbani.
  assert.ok(html.includes('class="kenya-strip"'), 'missing kenya strip');
  assert.match(styles, /\.kenya-strip/);
  // 21. Big text mode toggle in Settings, saved in the browser.
  assert.ok(html.includes('id="big-text-toggle"'), 'missing big text toggle');
  assert.match(app, /ipa-big-text/);
  assert.match(styles, /body\.big-text/);
  // 23. Per-screen accent colours, set when navigating.
  assert.match(app, /dataset\.screen/);
  assert.match(styles, /body\[data-screen="chat"\]/);
  assert.match(styles, /body\[data-screen="memory"\]/);
  assert.match(styles, /body\[data-screen="tasks"\]/);
  // 18. Living avatar: idle blink and gentle bob.
  assert.match(styles, /avatar-blink/);
  assert.match(styles, /avatar-bob/);
  // 22 + 26. Phone bottom bar mirrors the phone app: Home, Ask (centre,
  // featured gold), Memory, Tasks, Settings.
  for (const view of ['dashboard', 'chat', 'memory', 'tasks', 'settings']) {
    assert.match(html, new RegExp(`bottom-nav-item[^"]*" data-view="${view}"`), `missing bottom nav item: ${view}`);
  }
  assert.ok(html.includes('bottom-nav-item--ask'), 'Ask must be the featured centre item');
  assert.match(styles, /\.bottom-nav-item--ask/);
  // 24. Reduced motion is respected.
  assert.match(styles, /prefers-reduced-motion/);
});

test('tapping the avatar opens Ian\'s CV site in a new tab', async () => {
  const app = await fs.readFile(path.join(publicRoot, 'app.js'), 'utf8');
  const styles = await fs.readFile(path.join(publicRoot, 'styles.css'), 'utf8');
  const cv = 'https://muse.ai/s/ian-morgan-mwende-cv-xrxn6xwwcxicmx0d/Z6W4CvXmlwyCev_w24m00F89vMYxsOy-gONUkSYDuQY';
  assert.ok(app.includes(`const CV_URL = '${cv}'`), 'CV URL must be the shared site link');
  assert.ok(app.includes("window.open(CV_URL, '_blank', 'noopener')"), 'avatar must open the CV in a new tab');
  assert.ok(app.includes('Tap my face to see my CV'), 'avatar must carry the CV hint');
  assert.ok(app.includes('ipa-cv-hint'), 'CV hint element must exist');
  assert.match(styles, /\.avatar-cv-hint/);
});
