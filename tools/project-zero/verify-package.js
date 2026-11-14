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
  const listed = new Map();
  for (const item of manifest.files) {
    if (!item || typeof item.path !== 'string' || !/^[a-f0-9]{64}$/.test(item.sha256) || !Number.isSafeInteger(item.bytes) || item.bytes < 0) {
      errors.push('Release manifest contains an invalid file entry.');
      continue;
    }
    const relative = item.path.replaceAll('\\', '/');
    if (!relative || relative.startsWith('/') || relative.split('/').some((part) => !part || part === '.' || part === '..')) {
      errors.push('Release manifest contains an unsafe path.');
      continue;
    }
    const key = relative.toLowerCase();
    if (key === 'manifest.json' || listed.has(key)) {
      errors.push(`Release manifest contains a duplicate or unsupported path: ${relative}`);
      continue;
    }
    listed.set(key, relative);
    const absolute = path.resolve(base, relative);
    if (!absolute.startsWith(`${base}${path.sep}`)) {
      errors.push('Release manifest path escaped the package directory.');
      continue;
    }
    try {
      const info = await fs.lstat(absolute);
      if (!info.isFile() || info.isSymbolicLink()) {
        errors.push(`Integrity check failed: ${relative} is not a regular package file.`);
        continue;
      }
      const resolved = await fs.realpath(absolute);
      if (!resolved.startsWith(`${await fs.realpath(base)}${path.sep}`)) {
        errors.push(`Integrity check failed: ${relative} resolves outside the package.`);
        continue;
      }
      const content = await fs.readFile(absolute);
      const actual = crypto.createHash('sha256').update(content).digest('hex');
      if (actual !== item.sha256 || content.length !== item.bytes) errors.push(`Integrity check failed: ${relative}`);
    } catch { errors.push(`Release file is missing: ${relative}`); }
  }
  const actualFiles = new Set();
  const pending = [{ directory: base, relative: '' }];
  let visited = 0;
  while (pending.length) {
    const current = pending.pop();
    let entries;
    try { entries = await fs.readdir(current.directory, { withFileTypes: true }); }
    catch { errors.push('Release package contains an unreadable directory.'); continue; }
    for (const entry of entries) {
      if (++visited > 20000) {
        errors.push('Release package contains too many filesystem entries.');
        pending.length = 0;
        break;
      }
      const relative = current.relative ? `${current.relative}/${entry.name}` : entry.name;
      if (!current.relative && entry.name === 'manifest.json') continue;
      if (!current.relative && entry.name === 'data' && entry.isDirectory()) continue;
      if (entry.isSymbolicLink()) {
        errors.push(`Release package contains an unsupported symbolic link: ${relative}`);
      } else if (entry.isDirectory()) {
        pending.push({ directory: path.join(current.directory, entry.name), relative });
      } else if (entry.isFile()) {
        actualFiles.add(relative.toLowerCase());
        if (!listed.has(relative.toLowerCase())) errors.push(`Unlisted release file: ${relative}`);
      } else {
        errors.push(`Release package contains an unsupported filesystem entry: ${relative}`);
      }
    }
  }
  for (const [key, relative] of listed) {
    if (!actualFiles.has(key)) errors.push(`Release manifest file is missing from package: ${relative}`);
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
