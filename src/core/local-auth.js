const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const PROJECT_ZERO_PIN = '88888888';

function derive(pin, salt) { return crypto.scryptSync(pin, salt, 32, { N: 16384, r: 8, p: 1 }); }

function loadCredential(filePath, configuredPin) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  try {
    const record = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    const salt = Buffer.from(record.salt, 'base64');
    const hash = Buffer.from(record.hash, 'base64');
    if (record.version !== 1 || salt.length !== 16 || hash.length !== 32) throw new Error('invalid');
    return { salt, hash, firstRunPin: null };
  } catch (error) {
    if (error.code !== 'ENOENT' && !(error instanceof SyntaxError)) throw new Error('Local authentication file is invalid. Restore a valid local authentication file.');
    const pin = configuredPin || crypto.randomInt(0, 100000000).toString().padStart(8, '0');
    if (typeof pin !== 'string' || pin.length < 4 || pin.length > 64) throw new Error('The configured PIN must be at least 4 characters.');
    const salt = crypto.randomBytes(16);
    const hash = derive(pin, salt);
    fs.writeFileSync(filePath, JSON.stringify({ version: 1, salt: salt.toString('base64'), hash: hash.toString('base64') }), { encoding: 'utf8', mode: 0o600 });
    return { salt, hash, firstRunPin: configuredPin ? null : pin };
  }
}

function createLocalAuth({ filePath = path.join(process.cwd(), 'var', 'state', 'auth.json'), configuredPin = PROJECT_ZERO_PIN, now = () => Date.now(), maxAttempts = 5, windowMs = 10 * 60 * 1000 } = {}) {
  const credential = loadCredential(filePath, configuredPin);
  const sessions = new Map();
  const failures = [];
  function validNewPin(pin) {
    if (typeof pin !== 'string' || pin !== pin.normalize('NFC') || /[\p{Cc}\p{Cs}\s]/u.test(pin)) return false;
    const clusters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(pin)].length;
    return clusters >= 4 && clusters <= 8;
  }
  function changePin(currentPin, nextPin) {
    const candidate = typeof currentPin === 'string' && currentPin.length <= 64 ? derive(currentPin, credential.salt) : crypto.randomBytes(32);
    if (candidate.length !== credential.hash.length || !crypto.timingSafeEqual(candidate, credential.hash)) throw Object.assign(new Error('Current PIN did not match.'), { statusCode: 401 });
    if (!validNewPin(nextPin)) throw Object.assign(new Error('New PIN must be 4 to 8 characters. Numbers, letters, symbols, and emoji are allowed; spaces are not.'), { statusCode: 400 });
    const salt = crypto.randomBytes(16); const hash = derive(nextPin, salt);
    fs.writeFileSync(filePath, JSON.stringify({ version: 1, salt: salt.toString('base64'), hash: hash.toString('base64') }), { encoding: 'utf8', mode: 0o600 });
    credential.salt = salt; credential.hash = hash;
    sessions.clear();
    return true;
  }
  function login(pin) {
    const recent = failures.filter((at) => now() - at < windowMs);
    failures.splice(0, failures.length, ...recent);
    if (failures.length >= maxAttempts) throw Object.assign(new Error('Too many PIN attempts. Wait ten minutes, then try again.'), { statusCode: 429 });
    const candidate = typeof pin === 'string' && pin.length <= 64 ? derive(pin, credential.salt) : crypto.randomBytes(32);
    if (candidate.length !== credential.hash.length || !crypto.timingSafeEqual(candidate, credential.hash)) {
      failures.push(now());
      throw Object.assign(new Error('PIN did not match.'), { statusCode: 401 });
    }
    failures.length = 0;
    const id = crypto.randomBytes(32).toString('base64url');
    const csrfToken = crypto.randomBytes(32).toString('hex');
    sessions.set(id, { csrfToken, expiresAt: now() + 12 * 60 * 60 * 1000 });
    return { id, csrfToken };
  }
  function session(id) {
    const value = sessions.get(id);
    if (!value || value.expiresAt <= now()) { sessions.delete(id); return null; }
    return value;
  }
  function logout(id) { return sessions.delete(id); }
  function cookie(id, maxAge = 43200) { return `ipa_session=${id}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`; }
  return { login, session, logout, cookie, changePin, firstRunPin: credential.firstRunPin, configured: true };
}

module.exports = { createLocalAuth, PROJECT_ZERO_PIN };
