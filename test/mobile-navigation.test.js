const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

test('mobile category navigation stays readable and its popover escapes the scroll container', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  const mobileRules = [...css.matchAll(/@media \(max-width: 860px\)\s*\{([^\n]+)\}/g)].map((match) => match[1]).join('\n');

  assert.match(mobileRules, /\.nav-list \{[^}]*display: grid;[^}]*grid-template-columns: repeat\(3/, 'mobile navigation should group categories into a compact grid');
  assert.ok(mobileRules.includes('overflow: visible;'), 'open categories must not be clipped by the navigation container');
  assert.ok(mobileRules.includes('position: fixed;'), 'category links should open in a viewport-level popover');
  assert.ok(mobileRules.includes('white-space: nowrap;'), 'labels should remain readable as whole words');
  assert.ok(!mobileRules.includes('font-size: 0;'), 'mobile rules must not hide navigation text');
  assert.ok(!mobileRules.includes('color: transparent;'), 'mobile rules must not make navigation text transparent');
});
