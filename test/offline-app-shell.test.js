const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

const publicRoot = path.resolve(__dirname, '..', 'public');

test('installable app manifest points to the local IPA shell', async () => {
  const manifest = JSON.parse(await fs.readFile(path.join(publicRoot, 'manifest.webmanifest'), 'utf8'));
  assert.equal(manifest.start_url, '/');
  assert.equal(manifest.scope, '/');
  assert.equal(manifest.display, 'standalone');
  assert.ok(manifest.icons.some((icon) => icon.src === '/icon.svg'));
});

test('offline worker caches only the static shell and bypasses all API requests', async () => {
  const worker = await fs.readFile(path.join(publicRoot, 'service-worker.js'), 'utf8');
  assert.match(worker, /const CACHE_NAME = 'ipa-shell-v3'/, 'bump the shell cache so installed clients discard stale assets');
  assert.match(worker, /request\.method !== 'GET' \|\| url\.origin !== self\.location\.origin \|\| url\.pathname\.startsWith\('\/api\/'\)/);
  assert.match(worker, /const APP_SHELL = \[/);
  assert.doesNotMatch(worker, /caches\.open\([^)]*\)\.then\([^)]*request\.url/);
  for (const asset of ['/', '/offline.html', '/styles.css', '/app.js', '/vision-engine.js', '/manifest.webmanifest', '/icon.svg']) {
    assert.ok(worker.includes(`'${asset}'`), `missing shell asset: ${asset}`);
  }
});

test('offline fallback explains live controls need the laptop server', async () => {
  const page = await fs.readFile(path.join(publicRoot, 'offline.html'), 'utf8');
  assert.match(page, /live controls need the IPA server on your laptop/i);
  assert.match(page, /does not store private API data in its offline cache/i);
});
