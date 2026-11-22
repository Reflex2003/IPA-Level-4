'use strict';

const { spawn } = require('node:child_process');
const fs = require('node:fs/promises');
const path = require('node:path');

function runPowerShell(script, payload) {
  return new Promise((resolve, reject) => {
    const child = spawn('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
    let stdout = '';
    child.stdout.setEncoding('utf8').on('data', (chunk) => { stdout += chunk; });
    child.on('error', () => reject(new Error('Windows Credential Protection is unavailable.')));
    child.on('close', (code) => code === 0 ? resolve(stdout) : reject(new Error('Windows Credential Protection could not complete the operation.')));
    child.stdin.end(JSON.stringify(payload));
  });
}

function createModelSecretStore({ directory, env = process.env, platform = process.platform } = {}) {
  const cache = new Map();
  function secretPath(id) { return path.join(directory, `${id}.dpapi`); }
  async function save(id, secret) {
    if (typeof secret !== 'string' || !secret.trim()) throw Object.assign(new Error('API key cannot be empty.'), { statusCode: 400 });
    if (platform === 'win32') {
      await fs.mkdir(directory, { recursive: true });
      await runPowerShell('$p=[Console]::In.ReadToEnd()|ConvertFrom-Json;$s=ConvertTo-SecureString ([string]$p.secret) -AsPlainText -Force;$c=ConvertFrom-SecureString $s;[IO.File]::WriteAllText([string]$p.path,$c,[Text.Encoding]::UTF8)', { secret: secret.trim(), path: secretPath(id) });
    }
    cache.set(id, secret.trim());
    return true;
  }
  async function get(id, provider) {
    if (cache.has(id)) return cache.get(id);
    const envName = provider === 'openai' ? 'OPENAI_API_KEY' : provider === 'gemini' ? 'GEMINI_API_KEY' : provider === 'openrouter' ? 'OPENROUTER_API_KEY' : '';
    if (envName && env[envName]) return String(env[envName]);
    if (platform !== 'win32') return '';
    try {
      const cipher = await fs.readFile(secretPath(id), 'utf8');
      const secret = await runPowerShell('$p=[Console]::In.ReadToEnd()|ConvertFrom-Json;$s=ConvertTo-SecureString ([string]$p.cipher);$b=[Runtime.InteropServices.Marshal]::SecureStringToBSTR($s);try{[Console]::Out.Write([Runtime.InteropServices.Marshal]::PtrToStringBSTR($b))}finally{[Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b)}', { cipher });
      cache.set(id, secret);
      return secret;
    } catch { return ''; }
  }
  async function remove(id) {
    cache.delete(id);
    if (platform === 'win32') await fs.rm(secretPath(id), { force: true });
  }
  async function has(id, provider) { return Boolean(await get(id, provider)); }
  return { save, get, has, remove };
}

module.exports = { createModelSecretStore };
