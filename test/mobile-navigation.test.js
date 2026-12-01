const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');

test('web navigation never covers the panel: flex shell, narrow compact bar, in-flow groups', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  const html = await fs.readFile(path.join(__dirname, '..', 'public', 'index.html'), 'utf8');

  // The shell is a real flex row: sidebar and panel sit side by side, so
  // the navigation can never overlap the panel content.
  assert.match(css, /\.app-shell \{[^}]*display: flex;/, 'app shell must be a flex row');
  assert.match(css, /\.sidebar \{[^}]*position: sticky;/, 'sidebar must sit in the flow, not fixed over the panel');
  // Expanded sidebar is 248px; the panel takes the rest (no fixed margin).
  assert.match(css, /\.main-area \{[^}]*margin-left: 0;/, 'panel must not be pushed by a fixed sidebar margin');
  // Compact mode narrows the bar to a 76px icon strip, giving the width
  // back to the panel — it must not keep the 248px strip.
  assert.match(css, /body\.nav-compact \.sidebar \{[^}]*flex-basis: 76px;/, 'compact sidebar must shrink to a narrow icon bar');
  // On narrow screens the sidebar is a top bar: compact mode must not
  // hide nav items or labels there, and open groups must expand in
  // place instead of floating over the panel as a fixed popover.
  assert.match(css, /\.nav-category\[open\] \.nav-category-items \{[^}]*position: static;/, 'open nav groups must expand in place, not overlay the panel');
  assert.match(css, /body\.nav-compact \.nav-item:not\(\[data-nav-key\]\) \{[^}]*display: flex;/, 'compact mode must not hide nav items on narrow screens');
  // The panel gets enough bottom space to clear the fixed bottom bar.
  assert.match(css, /\.main-area \{[^}]*padding-bottom: 92px;/, 'panel must clear the bottom bar');
  // The bottom nav is a sibling of the sidebar, not trapped inside it.
  assert.ok(html.indexOf('class="bottom-nav"') > html.indexOf('</aside>'), 'bottom nav must sit outside the sidebar');
});

test('mobile category navigation stays readable', async () => {
  const css = await fs.readFile(path.join(__dirname, '..', 'public', 'styles.css'), 'utf8');
  const mobileRules = [...css.matchAll(/@media \(max-width: 860px\)\s*\{([^\n]+)\}/g)].map((match) => match[1]).join('\n');

  assert.match(mobileRules, /\.nav-list \{[^}]*display: grid;[^}]*grid-template-columns: repeat\(3/, 'mobile navigation should group categories into a compact grid');
  assert.ok(mobileRules.includes('overflow: visible;'), 'open categories must not be clipped by the navigation container');
  assert.ok(mobileRules.includes('white-space: nowrap;'), 'labels should remain readable as whole words');
  assert.ok(!mobileRules.includes('font-size: 0;'), 'mobile rules must not hide navigation text');
  assert.ok(!mobileRules.includes('color: transparent;'), 'mobile rules must not make navigation text transparent');
});
