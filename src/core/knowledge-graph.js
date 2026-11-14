'use strict';

const { randomUUID } = require('node:crypto');
const { readJson, replaceJson } = require('./json-store');

function normalizeText(value) { return String(value || '').trim(); }

function createKnowledgeGraph({ filePath, store = null, now = () => new Date() } = {}) {
  const nodes = new Map();
  const edges = new Map();
  let loadPromise = null;

  async function load() {
    if (store && typeof store.load === 'function') {
      const data = await store.load();
      if (data) {
        (data.nodes || []).forEach((node) => nodes.set(node.id, node));
        (data.edges || []).forEach((edge) => edges.set(edge.id, edge));
      }
      return;
    }
    if (filePath) {
      const data = await readJson(filePath, { nodes: [], edges: [] });
      (data.nodes || []).forEach((node) => nodes.set(node.id, node));
      (data.edges || []).forEach((edge) => edges.set(edge.id, edge));
    }
  }
  if (store || filePath) loadPromise = load().catch(() => {});

  function persist() {
    const snapshot = { nodes: [...nodes.values()], edges: [...edges.values()] };
    if (store && typeof store.save === 'function') { store.save(snapshot).catch(() => {}); return; }
    if (filePath) replaceJson(filePath, snapshot).catch(() => {});
  }

  async function save() {
    const snapshot = { nodes: [...nodes.values()], edges: [...edges.values()] };
    if (store && typeof store.save === 'function') return store.save(snapshot);
    if (filePath) return replaceJson(filePath, snapshot);
  }

  function addNode({ type, label, properties = {}, confidence = 1, provenance = 'user', sensitive = false }) {
    const id = randomUUID();
    const ts = now().toISOString();
    const node = { id, type: normalizeText(type) || 'entity', label: normalizeText(label), properties, confidence: Math.min(1, Math.max(0, Number(confidence) || 1)), provenance: normalizeText(provenance) || 'user', sensitive: Boolean(sensitive), createdAt: ts, updatedAt: ts };
    nodes.set(id, node);
    persist();
    return node;
  }

  function updateNode(id, patch) {
    const existing = nodes.get(id);
    if (!existing) return null;
    const updated = { ...existing, ...patch, id, updatedAt: now().toISOString() };
    nodes.set(id, updated);
    persist();
    return updated;
  }

  function removeNode(id) {
    if (!nodes.has(id)) return false;
    nodes.delete(id);
    for (const [edgeId, edge] of edges) {
      if (edge.from === id || edge.to === id) edges.delete(edgeId);
    }
    persist();
    return true;
  }

  function addEdge({ from, to, relation, confidence = 1, provenance = 'user' }) {
    if (!nodes.has(from) || !nodes.has(to)) return null;
    const id = randomUUID();
    const edge = { id, from, to, relation: normalizeText(relation) || 'related', confidence: Math.min(1, Math.max(0, Number(confidence) || 1)), provenance: normalizeText(provenance) || 'user', createdAt: now().toISOString() };
    edges.set(id, edge);
    persist();
    return edge;
  }

  function removeEdge(id) { const ok = edges.delete(id); if (ok) persist(); return ok; }

  function listNodes({ type, query } = {}) {
    let result = [...nodes.values()];
    if (type) result = result.filter((n) => n.type === type);
    if (query) {
      const q = normalizeText(query).toLowerCase();
      result = result.filter((n) => n.label.toLowerCase().includes(q) || JSON.stringify(n.properties).toLowerCase().includes(q));
    }
    return result;
  }

  function listEdges({ from, to, relation } = {}) {
    let result = [...edges.values()];
    if (from) result = result.filter((e) => e.from === from);
    if (to) result = result.filter((e) => e.to === to);
    if (relation) result = result.filter((e) => e.relation === relation);
    return result;
  }

  function neighbors(id, depth = 1) {
    const visited = new Set([id]);
    const frontier = [id];
    for (let i = 0; i < depth; i++) {
      const next = [];
      for (const current of frontier) {
        for (const edge of edges.values()) {
          if (edge.from === current && !visited.has(edge.to)) { visited.add(edge.to); next.push(edge.to); }
          if (edge.to === current && !visited.has(edge.from)) { visited.add(edge.from); next.push(edge.from); }
        }
      }
      frontier.splice(0, frontier.length, ...next);
    }
    return [...visited].map((nid) => nodes.get(nid)).filter(Boolean);
  }

  function stats() {
    const types = {};
    for (const node of nodes.values()) types[node.type] = (types[node.type] || 0) + 1;
    return { nodes: nodes.size, edges: edges.size, types };
  }

  return { load, save, addNode, updateNode, removeNode, addEdge, removeEdge, listNodes, listEdges, neighbors, stats, ready: () => loadPromise || Promise.resolve() };
}

module.exports = { createKnowledgeGraph };
