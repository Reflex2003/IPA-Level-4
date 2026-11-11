const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');

async function verifyPackage(root = path.resolve(__dirname, '..', '..')) {
  const base = path.resolve(root);
  const manifestPath = path.join(base, 'manifest.json');
  let manifest;
  try { manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8')); }
  catch { return { valid: false, checked: 0, errors: ['Release manifest is missing or invalid.'] }; }
  if (manifest.schemaVersion !== 1 || !Array.isArray(manifest.files) || manifest.files.length > 5000) {
    return { valid: false, checked: 0, errors: ['Release manifest has an unsupported format.'] };
  }
  const errors = [];
  for (const item of manifest.files) {
    if (!item || typeof item.path !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256)) {
      errors.push('Release manifest contains an invalid file entry.');
      continue;
    }
    const relative = item.path.replaceAll('\\', '/');
    if (!relative || relative.startsWith('/') || relative.split('/').some((part) => !part || part === '.' || part === '..')) {
      errors.push('Release manifest contains an unsafe path.');
      continue;
    }
    const absolute = path.resolve(base, relative);
    if (!absolute.startsWith(`${base}${path.sep}`)) {
      errors.push('Release manifest path escaped the package directory.');
      continue;
    }
    try {
      const content = await fs.readFile(absolute);
      const actual = crypto.createHash('sha256').update(content).digest('hex');
      if (actual !== item.sha256 || content.length !== item.bytes) errors.push(`Integrity check failed: ${relative}`);
    } catch { errors.push(`Release file is missing: ${relative}`); }
  }
  return { valid: errors.length === 0, checked: manifest.files.length, errors };
}

if (require.main === module) {
  verifyPackage().then((result) => {
    if (!result.valid) {
      console.error('Project Zero package verification failed. Do not start this release.');
      for (const error of result.errors) console.error(`- ${error}`);
      process.exitCode = 1;
      return;
    }
    console.log(`Project Zero package check passed for ${result.checked} files (SHA-256).`);
    console.log('This detects accidental changes; it is not a signed authenticity guarantee.');
  }).catch(() => { console.error('Project Zero package verification failed safely.'); process.exitCode = 1; });
}

module.exports = { verifyPackage };
