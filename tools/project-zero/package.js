const crypto = require('node:crypto');
const fs = require('node:fs/promises');
const path = require('node:path');
const { verifyPackage } = require('./verify-package');

const projectRoot = path.resolve(__dirname, '../..');
const defaultReleaseName = '0.1.0-preview.1';
const PORTABLE_PACKAGE = {
  name: 'ipa-project-zero',
  version: '0.1.0-preview.1',
  private: true,
  description: 'IPA Level 4 portable local Control Centre preview',
  engines: { node: '>=24' },
  scripts: { start: 'node src/server.js', 'android:link': 'node tools/android-link.js link', 'android:unlink': 'node tools/android-link.js unlink', 'android:ollama:link': 'node tools/android-link.js ollama-link', 'android:ollama:unlink': 'node tools/android-link.js ollama-unlink', 'state:backup': 'node tools/state-backup.js' },
};

async function copyTree(source, destination, root = source) {
  await fs.mkdir(destination, { recursive: true });
  const entries = await fs.readdir(source, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    const input = path.join(source, entry.name);
    const output = path.join(destination, entry.name);
    if (entry.isDirectory()) await copyTree(input, output, root);
    else if (entry.isFile()) await fs.copyFile(input, output);
  }
}

async function listFiles(root, current = root) {
  const files = [];
  const entries = await fs.readdir(current, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (current === root && entry.name === 'data') continue;
    const absolute = path.join(current, entry.name);
    if (entry.isDirectory()) files.push(...await listFiles(root, absolute));
    else if (entry.isFile() && path.relative(root, absolute) !== 'manifest.json') files.push(absolute);
  }
  return files;
}

function startScript() {
  const lines = [
    '@echo off', 'setlocal', 'cd /d "%~dp0"', 'where node >nul 2>nul', 'if errorlevel 1 goto missing_node',
    'for /f %%A in (\'node -p "parseInt(process.versions.node.split(\'.\')[0], 10)"\') do set "IPA_NODE_MAJOR=%%A"',
    'if not defined IPA_NODE_MAJOR goto missing_node', 'if %IPA_NODE_MAJOR% LSS 24 goto old_node',
    'node tools\\project-zero\\verify-package.js', 'if errorlevel 1 goto verification_failed',
    'if not defined IPA_PORT set "IPA_PORT=3114"',
    'if defined IPA_RESTORED_DATA_DIR (', '  set "IPA_DATA_DIR=%IPA_RESTORED_DATA_DIR%"',
    ') else (', '  if not exist "%~dp0data" mkdir "%~dp0data"', '  set "IPA_DATA_DIR=%~dp0data"', ')',
    'node src\\server.js', 'goto done', ':missing_node',
    'echo Node.js 24 or newer is required on this host. No IPA process was started.', 'goto pause_end', ':old_node',
    'echo Node.js 24 or newer is required. Detected major version %IPA_NODE_MAJOR%.', 'goto pause_end', ':verification_failed',
    'echo Release integrity check failed. No IPA process was started.', 'goto pause_end', ':done',
    'echo Project Zero stopped. Runtime data remains in its selected folder.', 'goto end', ':pause_end', 'pause', ':end', 'endlocal',
  ];
  return `${lines.join('\r\n')}\r\n`;
}

async function buildRelease(targetRoot, { releaseName = defaultReleaseName } = {}) {
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(releaseName)) throw new Error('Release name contains unsupported characters.');
  const target = path.resolve(targetRoot);
  const rootParsed = path.parse(target);
  if (!path.isAbsolute(target) || target === rootParsed.root || target.startsWith(projectRoot + path.sep) || target === projectRoot) {
    throw new Error('Choose a separate removable-drive folder outside the source project.');
  }
  const targetStat = await fs.stat(rootParsed.root);
  if (!targetStat.isDirectory()) throw new Error('The release target drive is unavailable.');
  const targetBase = path.join(target, 'releases');
  const releaseRoot = path.join(targetBase, releaseName);
  try {
    const existing = await fs.readdir(releaseRoot);
    if (existing.length) throw new Error('That release directory already contains files; choose a new destination.');
    throw new Error('That release directory already exists; choose a new destination.');
  } catch (error) { if (error.code !== 'ENOENT') throw error; }

  await fs.mkdir(releaseRoot, { recursive: true });
  let nativeApkIncluded = false;
  await copyTree(path.join(projectRoot, 'src'), path.join(releaseRoot, 'src'));
  await copyTree(path.join(projectRoot, 'public'), path.join(releaseRoot, 'public'));
  await copyTree(path.join(projectRoot, 'tools', 'project-zero'), path.join(releaseRoot, 'tools', 'project-zero'));
  await fs.mkdir(path.join(releaseRoot, 'tools'), { recursive: true });
  await fs.copyFile(path.join(projectRoot, 'tools', 'android-link.js'), path.join(releaseRoot, 'tools', 'android-link.js'));
  await fs.copyFile(path.join(projectRoot, 'tools', 'state-backup.js'), path.join(releaseRoot, 'tools', 'state-backup.js'));
  await fs.mkdir(path.join(releaseRoot, 'docs'), { recursive: true });
  const documentationFiles = [
    ['docs/IPA-Level-4-Project-Book.docx', 'docs/IPA-Level-4-Project-Book.docx'],
    ['docs/project-state.json', 'docs/project-state.json'],
    ['docs/architecture/ARCHITECTURE.md', 'docs/ARCHITECTURE.md'],
    ['docs/architecture/PROJECT-ZERO-REVISION.md', 'docs/PROJECT-ZERO-REVISION.md'],
    ['docs/setup/MODELS.md', 'docs/MODELS.md'],
    ['docs/MILESTONES.md', 'docs/MILESTONES.md'],
    ['docs/project-zero/PROJECT-ZERO.md', 'docs/PROJECT-ZERO.md'],
    ['docs/operations/BACKUP-RECOVERY.md', 'docs/BACKUP-RECOVERY.md'],
  ];
  for (const [relativeSource, relativeDestination] of documentationFiles) {
    try { await fs.copyFile(path.join(projectRoot, relativeSource), path.join(releaseRoot, relativeDestination)); }
    catch (error) { if (error.code !== 'ENOENT') throw error; }
  }
  await fs.copyFile(path.join(projectRoot, 'configs', 'feature-registry.json'), path.join(releaseRoot, 'configs', 'feature-registry.json')).catch(async (error) => {
    if (error.code !== 'ENOENT') throw error;
    await fs.mkdir(path.join(releaseRoot, 'configs'), { recursive: true });
    await fs.copyFile(path.join(projectRoot, 'configs', 'feature-registry.json'), path.join(releaseRoot, 'configs', 'feature-registry.json'));
  });
  const nativeApk = path.join(projectRoot, 'android-app', 'app', 'build', 'outputs', 'apk', 'debug', 'app-debug.apk');
  try {
    await fs.stat(nativeApk);
    await fs.mkdir(path.join(releaseRoot, 'android'), { recursive: true });
    await fs.copyFile(nativeApk, path.join(releaseRoot, 'android', 'IPA-Android-debug.apk'));
    nativeApkIncluded = true;
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
  await fs.writeFile(path.join(releaseRoot, 'package.json'), JSON.stringify({ ...PORTABLE_PACKAGE, version: releaseName }, null, 2) + '\n', 'utf8');
  await fs.writeFile(path.join(releaseRoot, 'Start-IPA.cmd'), startScript(), 'utf8');
  await fs.writeFile(path.join(releaseRoot, 'PROJECT-ZERO-INFO.md'), [
    '# IPA Project Zero — preview 0.1.0',
    '',
    'This is a portable local Control Centre preview. The host must provide Node.js 24 or newer.',
    'Run Start-IPA.cmd, then open the loopback URL shown in its terminal. Sign in with the configured Project Zero PIN; it is not printed.',
    '',
    'This release contains no copy of the laptop var/ folder, account PIN, private memories, tasks, API keys, or model weights. New runtime data is written to this release\\data folder on the USB.',
    'The included state-backup tool creates passphrase-encrypted backups and restores only into a new directory. Ordinary live memory, tasks and reminders remain plaintext at rest; do not store sensitive personal data on the USB.',
    'See docs\\BACKUP-RECOVERY.md for the secure passphrase prompt and create/restore steps. Stop IPA before creating a backup.',
    'The SHA-256 manifest detects accidental file changes but is not a signed authenticity guarantee.',
    ...(nativeApkIncluded ? ['android\\IPA-Android-debug.apk is a locally signed development build for testing on authorized Android devices; it is not a Play Store release.'] : []),
    'USB-removal hot switching, live whole-state encryption, synchronization, and automatic recovery are not implemented. Stop IPA before creating a state backup or unplugging the drive.',
    'To run a restored state, set IPA_RESTORED_DATA_DIR to the new restore directory before launching Start-IPA.cmd.',
    'Do not unplug the drive while the server is running; stop it with Ctrl+C first.',
  ].join('\n') + '\n', 'utf8');
  const files = await listFiles(releaseRoot);
  const manifest = {
    schemaVersion: 1,
    release: releaseName,
    builtAt: new Date().toISOString(),
    integrity: 'sha256-accidental-corruption-check-only',
    files: [],
  };
  for (const filePath of files) {
    const content = await fs.readFile(filePath);
    manifest.files.push({ path: path.relative(releaseRoot, filePath).split(path.sep).join('/'), bytes: content.length, sha256: crypto.createHash('sha256').update(content).digest('hex') });
  }
  await fs.writeFile(path.join(releaseRoot, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  await fs.mkdir(path.join(releaseRoot, 'data'), { recursive: true });
  const verification = await verifyPackage(releaseRoot);
  if (!verification.valid) throw new Error('Fresh release failed its own integrity check.');
  const totalBytes = manifest.files.reduce((sum, file) => sum + file.bytes, 0);
  return { releaseRoot, files: manifest.files.length, totalBytes, verification };
}

if (require.main === module) {
  const targetIndex = process.argv.indexOf('--target');
  const targetRoot = targetIndex >= 0 ? process.argv[targetIndex + 1] : null;
  const releaseIndex = process.argv.indexOf('--release');
  const chosenRelease = releaseIndex >= 0 ? process.argv[releaseIndex + 1] : defaultReleaseName;
  if (!targetRoot) {
    console.error('Use: node tools/project-zero/package.js --target <removable-drive-folder> [--release <version>]');
    process.exitCode = 2;
  } else {
    buildRelease(targetRoot, { releaseName: chosenRelease }).then((result) => {
      console.log(`Project Zero package created: ${result.releaseRoot}`);
      console.log(`Files: ${result.files}; package bytes: ${result.totalBytes}; SHA-256 entries verified: ${result.verification.checked}.`);
    }).catch((error) => { console.error(error.message); process.exitCode = 1; });
  }
}

module.exports = { buildRelease, listFiles, startScript };
