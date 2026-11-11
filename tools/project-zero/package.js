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
  scripts: { start: 'node src/server.js', 'android:link': 'node tools/android-link.js link', 'android:unlink': 'node tools/android-link.js unlink' },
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
  return `@echo off\r\nsetlocal\r\ncd /d "%~dp0"\r\nwhere node >nul 2>nul\r\nif errorlevel 1 goto missing_node\r\nfor /f %%A in ('node -p "parseInt(process.versions.node.split('.')[0], 10)"') do set "IPA_NODE_MAJOR=%%A"\r\nif not defined IPA_NODE_MAJOR goto missing_node\nif %IPA_NODE_MAJOR% LSS 24 goto old_node\r\nnode tools\\project-zero\\verify-package.js\r\nif errorlevel 1 goto verification_failed\r\nif not exist "%~dp0data" mkdir "%~dp0data"\r\nif not defined IPA_PORT set "IPA_PORT=3114"\r\nset "IPA_DATA_DIR=%~dp0data"\r\nnode src\\server.js\r\ngoto done\r\n:missing_node\r\necho Node.js 24 or newer is required on this host. No IPA process was started.\r\ngoto pause_end\r\n:old_node\r\necho Node.js 24 or newer is required. Detected major version %IPA_NODE_MAJOR%.\r\ngoto pause_end\r\n:verification_failed\r\necho Release integrity check failed. No IPA process was started.\r\ngoto pause_end\r\n:done\r\necho Project Zero stopped. Its data folder remains on this USB.\r\ngoto end\r\n:pause_end\r\npause\r\n:end\r\nendlocal\r\n`;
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
  await copyTree(path.join(projectRoot, 'src'), path.join(releaseRoot, 'src'));
  await copyTree(path.join(projectRoot, 'public'), path.join(releaseRoot, 'public'));
  await copyTree(path.join(projectRoot, 'tools', 'project-zero'), path.join(releaseRoot, 'tools', 'project-zero'));
  await fs.mkdir(path.join(releaseRoot, 'tools'), { recursive: true });
  await fs.copyFile(path.join(projectRoot, 'tools', 'android-link.js'), path.join(releaseRoot, 'tools', 'android-link.js'));
  await fs.mkdir(path.join(releaseRoot, 'docs'), { recursive: true });
  const documentationFiles = [
    ['docs/IPA-Level-4-Project-Book.docx', 'docs/IPA-Level-4-Project-Book.docx'],
    ['docs/project-state.json', 'docs/project-state.json'],
    ['docs/MILESTONES.md', 'docs/MILESTONES.md'],
    ['docs/project-zero/PROJECT-ZERO.md', 'docs/PROJECT-ZERO.md'],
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
  await fs.writeFile(path.join(releaseRoot, 'package.json'), JSON.stringify({ ...PORTABLE_PACKAGE, version: releaseName }, null, 2) + '\n', 'utf8');
  await fs.writeFile(path.join(releaseRoot, 'Start-IPA.cmd'), startScript(), 'utf8');
  await fs.writeFile(path.join(releaseRoot, 'PROJECT-ZERO-INFO.md'), [
    '# IPA Project Zero — preview 0.1.0',
    '',
    'This is a portable local Control Centre preview. The host must provide Node.js 24 or newer.',
    'Run Start-IPA.cmd, then open the loopback URL shown in its terminal. The first-run PIN is printed once.',
    '',
    'This release contains no copy of the laptop var/ folder, account PIN, private memories, tasks, API keys, or model weights. New runtime data is written to this release\\data folder on the USB.',
    'Ordinary memory, tasks and reminders are not encrypted at rest by this preview. Do not store sensitive personal data here. Sensitive memory entries require IPA_MEMORY_PASSPHRASE.',
    'The SHA-256 manifest detects accidental file changes but is not a signed authenticity guarantee.',
    'USB-removal hot switching, encrypted whole-state storage, synchronization, and automatic recovery are not implemented.',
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
