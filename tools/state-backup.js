const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const zlib = require('node:zlib');

const FORMAT = 'ipa-state-backup';
const VERSION = 1;
const KDF = Object.freeze({ name: 'scrypt', N: 32768, r: 8, p: 1 });
const STATE_FILES = Object.freeze([
  'state/auth.json', 'state/memory.json', 'state/tasks.json', 'state/study.json',
  'state/missions.json', 'state/reminders.json', 'logs/audit.jsonl', 'logs/audit.jsonl.1',
]);
const MAX_FILE_BYTES = 4 * 1024 * 1024;
const MAX_TOTAL_BYTES = 16 * 1024 * 1024;
const MAX_BACKUP_BYTES = 32 * 1024 * 1024;

function passphraseFromEnvironment() {
  const passphrase = process.env.IPA_BACKUP_PASSPHRASE;
  return validatePassphrase(passphrase);
}

function validatePassphrase(passphrase) {
  if (typeof passphrase !== 'string' || passphrase.length < 12 || passphrase.length > 4096) {
    throw new Error('Backup passphrase must be between 12 and 4096 characters.');
  }
  return passphrase;
}

function isWithin(parent, candidate) {
  const relative = path.relative(path.resolve(parent), path.resolve(candidate));
  return relative === '' || (!relative.startsWith(`..${path.sep}`) && relative !== '..' && !path.isAbsolute(relative));
}

function deriveKey(passphrase, salt) {
  return crypto.scryptSync(passphrase, salt, 32, { N: KDF.N, r: KDF.r, p: KDF.p, maxmem: 64 * 1024 * 1024 });
}

function validatePlaintextFile(relative, bytes) {
  if (relative.startsWith('state/')) {
    try { JSON.parse(bytes.toString('utf8')); }
    catch { throw new Error(`State backup contains invalid JSON: ${relative}`); }
    return;
  }
  for (const line of bytes.toString('utf8').split(/\r?\n/).filter(Boolean)) {
    try { JSON.parse(line); }
    catch { throw new Error(`State backup contains an invalid audit log: ${relative}`); }
  }
}

async function walkRegularFile(root, relative) {
  const segments = relative.split('/');
  let current = path.resolve(root);
  for (const [index, segment] of segments.entries()) {
    current = path.join(current, segment);
    let info;
    try { info = await fs.lstat(current); }
    catch (error) { if (error.code === 'ENOENT') return null; throw error; }
    const leaf = index === segments.length - 1;
    if (info.isSymbolicLink() || (leaf ? !info.isFile() : !info.isDirectory())) throw new Error(`State backup refuses an unsupported file path: ${relative}`);
    if (leaf && info.size > MAX_FILE_BYTES) throw new Error(`State backup file exceeds the 4 MiB limit: ${relative}`);
  }
  return current;
}

async function collectFiles(dataRoot) {
  const root = path.resolve(dataRoot);
  const rootInfo = await fs.lstat(root);
  if (!rootInfo.isDirectory() || rootInfo.isSymbolicLink()) throw new Error('State backup source must be a regular data directory.');
  const files = [];
  let total = 0;
  for (const relative of STATE_FILES) {
    const filePath = await walkRegularFile(root, relative);
    if (!filePath) continue;
    const bytes = await fs.readFile(filePath);
    validatePlaintextFile(relative, bytes);
    total += bytes.length;
    if (total > MAX_TOTAL_BYTES) throw new Error('State backup exceeds the 16 MiB total size limit.');
    files.push({ path: relative, bytes: bytes.length, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), data: bytes.toString('base64') });
  }
  if (!files.length) throw new Error('No IPA state files were found; no backup was created.');
  return files;
}

function encryptBackup(files, passphrase, createdAt = new Date().toISOString()) {
  validatePassphrase(passphrase);
  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(passphrase, salt), iv);
  const plaintext = Buffer.from(JSON.stringify({ version: VERSION, createdAt, files }), 'utf8');
  const compressed = zlib.gzipSync(plaintext, { level: zlib.constants.Z_BEST_COMPRESSION });
  const ciphertext = Buffer.concat([cipher.update(compressed), cipher.final()]);
  return {
    format: FORMAT, version: VERSION, kdf: KDF, salt: salt.toString('base64'),
    cipher: 'aes-256-gcm', iv: iv.toString('base64'), tag: cipher.getAuthTag().toString('base64'),
    ciphertext: ciphertext.toString('base64'),
  };
}

async function createBackup(dataRoot, backupPath, passphrase = passphraseFromEnvironment()) {
  validatePassphrase(passphrase);
  const source = path.resolve(dataRoot);
  const destination = path.resolve(backupPath);
  if (isWithin(source, destination)) throw new Error('Choose a backup file outside the IPA data directory.');
  const parentInfo = await fs.stat(path.dirname(destination));
  if (!parentInfo.isDirectory()) throw new Error('Backup destination parent must be a directory.');
  const files = await collectFiles(source);
  const envelope = encryptBackup(files, passphrase);
  const encoded = Buffer.from(`${JSON.stringify(envelope, null, 2)}\n`, 'utf8');
  if (encoded.length > MAX_BACKUP_BYTES) throw new Error('Encrypted backup exceeds the 32 MiB size limit.');
  await fs.writeFile(destination, encoded, { flag: 'wx', mode: 0o600 });
  return { files: files.length, bytes: encoded.length };
}

function decodeBase64(value, label) {
  if (typeof value !== 'string') throw new Error(`State backup ${label} is invalid.`);
  const bytes = Buffer.from(value, 'base64');
  if (bytes.toString('base64') !== value) throw new Error(`State backup ${label} is invalid.`);
  return bytes;
}

function decryptBackup(envelope, passphrase) {
  validatePassphrase(passphrase);
  if (!envelope || envelope.format !== FORMAT || envelope.version !== VERSION || envelope.cipher !== 'aes-256-gcm'
    || !envelope.kdf || envelope.kdf.name !== KDF.name || envelope.kdf.N !== KDF.N || envelope.kdf.r !== KDF.r || envelope.kdf.p !== KDF.p) throw new Error('Backup format is unsupported.');
  try {
    const salt = decodeBase64(envelope.salt, 'salt');
    const iv = decodeBase64(envelope.iv, 'IV');
    const tag = decodeBase64(envelope.tag, 'authentication tag');
    const ciphertext = decodeBase64(envelope.ciphertext, 'contents');
    if (salt.length !== 16 || iv.length !== 12 || tag.length !== 16 || ciphertext.length > MAX_BACKUP_BYTES) throw new Error('invalid envelope');
    const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(passphrase, salt), iv);
    decipher.setAuthTag(tag);
    const compressed = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const plaintext = zlib.gunzipSync(compressed, { maxOutputLength: MAX_TOTAL_BYTES + 1024 * 1024 });
    return JSON.parse(plaintext.toString('utf8'));
  } catch { throw new Error('Backup could not be opened with this passphrase or is damaged.'); }
}

function validateBackupPayload(payload) {
  if (!payload || payload.version !== VERSION || !Array.isArray(payload.files) || payload.files.length < 1 || payload.files.length > STATE_FILES.length) {
    throw new Error('Backup contents do not match the supported IPA state format.');
  }
  const allowed = new Set(STATE_FILES);
  const seen = new Set();
  let total = 0;
  const files = [];
  for (const entry of payload.files) {
    if (!entry || typeof entry.path !== 'string' || !allowed.has(entry.path) || seen.has(entry.path)
      || !Number.isSafeInteger(entry.bytes) || entry.bytes < 0 || !/^[a-f0-9]{64}$/.test(entry.sha256)) {
      throw new Error('Backup contents contain an invalid or duplicate path.');
    }
    seen.add(entry.path);
    const bytes = decodeBase64(entry.data, 'file data');
    total += bytes.length;
    if (bytes.length !== entry.bytes || bytes.length > MAX_FILE_BYTES || total > MAX_TOTAL_BYTES
      || crypto.createHash('sha256').update(bytes).digest('hex') !== entry.sha256) throw new Error('Backup file integrity check failed.');
    validatePlaintextFile(entry.path, bytes);
    files.push({ path: entry.path, bytes });
  }
  return files;
}

async function restoreBackup(backupPath, newDataRoot, passphrase = passphraseFromEnvironment()) {
  const source = path.resolve(backupPath);
  const sourceInfo = await fs.lstat(source);
  if (!sourceInfo.isFile() || sourceInfo.isSymbolicLink() || sourceInfo.size > MAX_BACKUP_BYTES) throw new Error('Backup must be a regular file under the 32 MiB size limit.');
  const destination = path.resolve(newDataRoot);
  const parentInfo = await fs.stat(path.dirname(destination));
  if (!parentInfo.isDirectory()) throw new Error('Restore destination parent must be a directory.');
  try { await fs.lstat(destination); throw new Error('Restore destination already exists; choose a new empty path.'); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
  if (destination === source || isWithin(destination, source)) throw new Error('Restore destination cannot contain the backup file.');
  let envelope;
  try { envelope = JSON.parse(await fs.readFile(source, 'utf8')); }
  catch { throw new Error('Backup file is unreadable or invalid.'); }
  const files = validateBackupPayload(decryptBackup(envelope, passphrase));
  const staging = path.join(path.dirname(destination), `.${path.basename(destination)}.restore-${crypto.randomBytes(8).toString('hex')}`);
  await fs.mkdir(staging, { mode: 0o700 });
  try {
    for (const file of files) {
      const filePath = path.join(staging, ...file.path.split('/'));
      await fs.mkdir(path.dirname(filePath), { recursive: true, mode: 0o700 });
      await fs.writeFile(filePath, file.bytes, { flag: 'wx', mode: 0o600 });
    }
    await fs.rename(staging, destination);
  } catch (error) {
    await fs.rm(staging, { recursive: true, force: true }).catch(() => {});
    throw error;
  }
  return { files: files.length, destination };
}

async function runCli(args = process.argv.slice(2)) {
  const [command, first, second] = args;
  if (command === 'create' && first && second) {
    const result = await createBackup(first, second);
    console.log(`Encrypted IPA state backup created (${result.files} files, ${result.bytes} bytes).`);
    return;
  }
  if (command === 'restore' && first && second) {
    const result = await restoreBackup(first, second);
    console.log(`Verified state restored into a new directory (${result.files} files). Set IPA_DATA_DIR to that directory to use it.`);
    return;
  }
  throw new Error('Use: node tools/state-backup.js create <data-directory> <new-backup-file> | restore <backup-file> <new-data-directory>');
}

if (require.main === module) runCli().catch((error) => { console.error(error.message || 'State backup operation failed safely.'); process.exitCode = 1; });

module.exports = { createBackup, restoreBackup, encryptBackup, decryptBackup, validateBackupPayload, STATE_FILES };
