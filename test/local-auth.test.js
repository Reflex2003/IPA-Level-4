const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createLocalAuth } = require('../src/core/local-auth');

test('local PIN auth stores a salted verifier and issues expiring session and CSRF secrets', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-auth-'));
  try {
    let now = Date.now();
    const filePath = path.join(directory, 'auth.json');
    const auth = createLocalAuth({ filePath, configuredPin: 'test-only-pin-1234', now: () => now });
    const saved = await fs.readFile(filePath, 'utf8');
    assert.doesNotMatch(saved, /test-only-pin-1234/);
    assert.throws(() => auth.login('wrong-pin'), { statusCode: 401 });
    const session = auth.login('test-only-pin-1234');
    assert.ok(auth.session(session.id));
    assert.match(auth.cookie(session.id), /HttpOnly; SameSite=Strict/);
    now += 13 * 60 * 60 * 1000;
    assert.equal(auth.session(session.id), null);
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

test('local sign-in rate limits repeated failures', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-auth-'));
  try {
    const auth = createLocalAuth({ filePath: path.join(directory, 'auth.json'), configuredPin: 'test-only-pin-1234', now: () => 1000, maxAttempts: 2 });
    for (let i = 0; i < 2; i += 1) assert.throws(() => auth.login('wrong'), { statusCode: 401 });
    assert.throws(() => auth.login('test-only-pin-1234'), { statusCode: 429 });
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});

test('first-run PIN is generated once and only its salted verifier is persisted', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-auth-'));
  try {
    const filePath = path.join(directory, 'auth.json');
    const auth = createLocalAuth({ filePath });
    assert.match(auth.firstRunPin, /^\d{8}$/);
    assert.ok(auth.login(auth.firstRunPin));
    const secondStart = createLocalAuth({ filePath });
    assert.equal(secondStart.firstRunPin, null);
    assert.ok(secondStart.login(auth.firstRunPin));
    assert.doesNotMatch(await fs.readFile(filePath, 'utf8'), new RegExp(auth.firstRunPin));
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
