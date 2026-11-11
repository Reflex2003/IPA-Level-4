const test = require('node:test');
const assert = require('node:assert/strict');
const registry = require('../configs/feature-registry.json');

test('feature registry uses supported states and unique evidence-bearing entries', () => {
  const valid = new Set(['IMPLEMENTED', 'VERIFIED', 'PARTIAL', 'MANUAL', 'BLOCKED', 'PLANNED']);
  const ids = registry.features.map((feature) => feature.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(registry.features.length >= 15);
  for (const feature of registry.features) {
    assert.ok(valid.has(feature.status), `${feature.id} has an unsupported status`);
    assert.ok(feature.name && feature.evidence && feature.nextStep, `${feature.id} needs evidence and a next step`);
  }
});
