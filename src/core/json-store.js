const fs = require('node:fs/promises');
const path = require('node:path');

const writeQueues = new Map();

async function readJson(filePath, fallback) {
  try {
    return JSON.parse(await fs.readFile(filePath, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return structuredClone(fallback);
    throw new Error(`Stored state is unreadable: ${path.basename(filePath)}`);
  }
}

async function writeJsonAtomic(filePath, value) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const temporary = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  await fs.writeFile(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  await fs.rename(temporary, filePath);
}

async function withJsonWriteLock(filePath, operation) {
  const key = path.resolve(filePath);
  const previous = writeQueues.get(key) || Promise.resolve();
  let release;
  const current = new Promise((resolve) => { release = resolve; });
  writeQueues.set(key, current);
  await previous;
  try {
    return await operation();
  } finally {
    if (writeQueues.get(key) === current) writeQueues.delete(key);
    release();
  }
}

async function mutateJson(filePath, fallback, mutate) {
  return withJsonWriteLock(filePath, async () => {
    const state = await readJson(filePath, fallback);
    const result = await mutate(state);
    await writeJsonAtomic(filePath, state);
    return result;
  });
}

async function replaceJson(filePath, value) {
  return withJsonWriteLock(filePath, () => writeJsonAtomic(filePath, value));
}

module.exports = { readJson, writeJsonAtomic, mutateJson, replaceJson };
