'use strict';

const DEFAULT_TIMEOUT_MS = 45_000;
const net = require('node:net');

function isPrivateHost(host) {
  if (['localhost', '::1'].includes(host) || host.endsWith('.local')) return true;
  if (net.isIP(host) === 4) {
    const octets = host.split('.').map(Number);
    return octets[0] === 10 || octets[0] === 127 || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) || (octets[0] === 192 && octets[1] === 168);
  }
  if (net.isIP(host) === 6) return host.toLowerCase().startsWith('fc') || host.toLowerCase().startsWith('fd') || host === '::1';
  return false;
}

function safeEndpoint(raw, { allowHttp = false } = {}) {
  let url;
  try { url = new URL(raw); } catch { throw Object.assign(new Error('Model endpoint must be a valid URL.'), { statusCode: 400 }); }
  if (url.username || url.password || url.search || url.hash) throw Object.assign(new Error('Model endpoint cannot contain credentials, query strings, or fragments.'), { statusCode: 400 });
  if (url.protocol !== 'https:' && !(allowHttp && url.protocol === 'http:' && isPrivateHost(url.hostname))) {
    throw Object.assign(new Error('Use HTTPS for remote model endpoints. Plain HTTP is allowed only for a configured device on a private local network.'), { statusCode: 400 });
  }
  return url.toString().replace(/\/$/, '');
}

function textFromOpenAI(data) {
  if (typeof data?.output_text === 'string') return data.output_text;
  return (data?.output || []).flatMap((item) => item.content || []).filter((part) => part.type === 'output_text').map((part) => part.text || '').join('');
}

function createModelAdapters({ fetchImpl = globalThis.fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  async function request(url, options = {}) {
    if (typeof fetchImpl !== 'function') throw Object.assign(new Error('Fetch API is unavailable in this Node runtime.'), { statusCode: 500 });
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const response = await fetchImpl(url, { ...options, signal: controller.signal });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw Object.assign(new Error(`Provider request failed (${response.status}).`), { statusCode: response.status === 429 ? 429 : 502 });
      return data;
    } catch (error) {
      if (error.statusCode) throw error;
      if (error.name === 'AbortError') throw Object.assign(new Error('The model request timed out.'), { statusCode: 504 });
      throw Object.assign(new Error('Could not reach the configured model provider.'), { statusCode: 502 });
    } finally { clearTimeout(timer); }
  }

  function apiBase(model) {
    if (model.endpoint) return safeEndpoint(model.endpoint, { allowHttp: model.provider === 'ollama' });
    if (model.provider === 'openai') return 'https://api.openai.com/v1';
    if (model.provider === 'openrouter') return 'https://openrouter.ai/api/v1';
    return 'https://generativelanguage.googleapis.com/v1beta';
  }

  async function chat(model, messages, { apiKey, useSearch = false } = {}) {
    if (!model || !Array.isArray(messages) || !messages.length) throw Object.assign(new Error('A model and conversation are required.'), { statusCode: 400 });
    if (model.provider === 'ollama') {
      const base = safeEndpoint(model.endpoint || 'http://127.0.0.1:11434', { allowHttp: true });
      const data = await request(`${base}/api/chat`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: model.modelId, messages, stream: false }) });
      return { reply: data?.message?.content || '', model: model.modelId, provider: model.provider, grounded: false, sources: [] };
    }
    if (model.provider === 'openai') {
      if (!apiKey) throw Object.assign(new Error('Add an API key for this model in the Model Manager.'), { statusCode: 503 });
      const data = await request(`${apiBase(model)}/responses`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` }, body: JSON.stringify({ model: model.modelId, input: messages.map(({ role, content }) => ({ role, content })) }) });
      return { reply: textFromOpenAI(data), model: data?.model || model.modelId, provider: model.provider, grounded: false, sources: [] };
    }
    if (model.provider === 'openrouter') {
      if (!apiKey) throw Object.assign(new Error('Add your OpenRouter API key first.'), { statusCode: 503 });
      const data = await request(`${apiBase(model)}/chat/completions`, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}`, 'HTTP-Referer': 'http://127.0.0.1:3114', 'X-Title': 'IPA' }, body: JSON.stringify({ model: model.modelId, messages: messages.map(({ role, content }) => ({ role, content })) }) });
      return { reply: data?.choices?.[0]?.message?.content || '', model: data?.model || model.modelId, provider: model.provider, grounded: false, sources: [] };
    }
    if (model.provider === 'gemini') {
      if (!apiKey) throw Object.assign(new Error('Add an API key for this model in the Model Manager.'), { statusCode: 503 });
      const base = apiBase(model);
      const [system, ...turns] = messages;
      const contents = turns.filter((turn) => turn.role !== 'system').map((turn) => ({ role: turn.role === 'assistant' ? 'model' : 'user', parts: [{ text: String(turn.content) }] }));
      const payload = { systemInstruction: { parts: [{ text: String(system?.content || 'You are IPA, a concise and honest personal assistant. Do not claim to control devices or files unless the connected IPA tools actually provide that capability.') }] }, contents };
      if (useSearch) payload.tools = [{ googleSearch: {} }];
      const data = await request(`${base}/models/${encodeURIComponent(model.modelId)}:generateContent`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey }, body: JSON.stringify(payload) });
      const candidate = data?.candidates?.[0];
      const reply = (candidate?.content?.parts || []).map((part) => part.text || '').join('');
      const grounding = candidate?.groundingMetadata || {};
      const sources = (grounding.groundingChunks || []).flatMap((chunk) => {
        try { const url = new URL(chunk?.web?.uri); return ['http:', 'https:'].includes(url.protocol) ? [{ title: chunk.web.title || url.hostname, url: url.toString() }] : []; } catch { return []; }
      });
      return { reply, model: model.modelId, provider: model.provider, grounded: useSearch && Boolean(grounding.webSearchQueries?.length || sources.length), searchQueries: grounding.webSearchQueries || [], sources };
    }
    throw Object.assign(new Error('Unsupported model provider.'), { statusCode: 400 });
  }

  async function discover(provider, endpoint, apiKey) {
    if (provider === 'ollama') {
      const base = safeEndpoint(endpoint || 'http://127.0.0.1:11434', { allowHttp: true });
      const data = await request(`${base}/api/tags`);
      return (data?.models || []).map((item) => ({ id: item.name, name: item.name, contextLength: item.details?.context_length || null }));
    }
    if (provider === 'openrouter') {
      if (!apiKey) throw Object.assign(new Error('Add your OpenRouter API key to show popular models.'), { statusCode: 503 });
      const data = await request('https://openrouter.ai/api/v1/models?sort=most-popular&output_modalities=text', { headers: { Authorization: `Bearer ${apiKey}` } });
      return (data?.data || []).filter((item) => item.id && !String(item.id).includes(':free')).slice(0, 7).map((item) => ({ id: item.id, name: item.name || item.id, contextLength: item.context_length || null }));
    }
    if (provider === 'openai' || provider === 'gemini') {
      if (!apiKey) throw Object.assign(new Error('Add an API key for this provider to discover available models.'), { statusCode: 503 });
      const base = provider === 'openai' ? (endpoint ? safeEndpoint(endpoint) : 'https://api.openai.com/v1') : (endpoint ? safeEndpoint(endpoint) : 'https://generativelanguage.googleapis.com/v1beta');
      const headers = provider === 'openai' ? { Authorization: `Bearer ${apiKey}` } : { 'x-goog-api-key': apiKey };
      const data = await request(`${base}/models`, { headers });
      return (data?.data || data?.models || []).map((item) => ({ id: String(item.id || item.name || '').replace(/^models\//, ''), name: item.display_name || item.id || item.name, contextLength: item.input_token_limit || item.inputTokenLimit || null }));
    }
    throw Object.assign(new Error('Unsupported model provider.'), { statusCode: 400 });
  }

  async function test(model, apiKey) {
    if (model.provider === 'ollama') {
      const base = safeEndpoint(model.endpoint || 'http://127.0.0.1:11434', { allowHttp: true });
      const data = await request(`${base}/api/show`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ model: model.modelId }) });
      return { ok: Boolean(data), message: 'Ollama model responded.' };
    }
    const result = await chat(model, [{ role: 'system', content: 'Reply briefly.' }, { role: 'user', content: 'Reply with exactly IPA_OK.' }], { apiKey });
    return { ok: Boolean(result.reply), message: result.reply ? 'Model returned a response.' : 'The provider returned no text.' };
  }

  return { chat, discover, test };
}

module.exports = { createModelAdapters, safeEndpoint, isPrivateHost };
