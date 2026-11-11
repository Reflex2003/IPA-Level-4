const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

test('mobile workspace navigation keeps complete readable labels in a scrollable row', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  const mobileRules = css.match(/@media \(max-width: 860px\)\s*\{([^\n]+)\}/)?.[1] || '';

  assert.ok(mobileRules.includes('.nav-list { display: flex;'), 'mobile navigation should scroll horizontally');
  assert.ok(mobileRules.includes('.nav-item, .nav-item.active { flex: 0 0 auto;'), 'labels should keep enough width for words');
  assert.ok(mobileRules.includes('white-space: nowrap;'), 'labels should remain readable as whole words');
  assert.ok(!mobileRules.includes('font-size: 0;'), 'mobile rules must not hide navigation text');
  assert.ok(!mobileRules.includes('color: transparent;'), 'mobile rules must not make navigation text transparent');
});
