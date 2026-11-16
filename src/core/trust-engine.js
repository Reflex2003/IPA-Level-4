'use strict';

const TRUST_STATES = Object.freeze({
  UNVERIFIED: 'unverified',
  UNTRUSTED: 'untrusted',
  TRUSTED_LOCAL: 'trusted-local',
  TRUSTED: 'trusted',
  TEMPORARILY_TRUSTED: 'temporarily-trusted',
  ELEVATED: 'elevated-trust',
});

function createTrustEngine() {
  const trust = new Map(); // entityId -> { state, context, updatedAt }

  function set(entityId, state, context = {}) {
    if (!Object.values(TRUST_STATES).includes(state)) return null;
    const record = { entityId, state, context, updatedAt: new Date().toISOString() };
    trust.set(entityId, record);
    return record;
  }

  function get(entityId) {
    return trust.get(entityId) || { entityId, state: TRUST_STATES.UNVERIFIED, context: {}, updatedAt: null };
  }

  function evaluate(entityId, capability) {
    const record = get(entityId);
    // Contextual: trust for one capability doesn't imply trust for another
    const capTrust = record.context?.[capability];
    if (capTrust) return capTrust;
    return record.state;
  }

  function isTrusted(entityId, capability = null) {
    if (capability) return ['trusted', 'trusted-local', 'elevated-trust', 'temporarily-trusted'].includes(evaluate(entityId, capability));
    const state = get(entityId).state;
    return ['trusted', 'trusted-local', 'elevated-trust', 'temporarily-trusted'].includes(state);
  }

  function revoke(entityId) { return set(entityId, TRUST_STATES.UNTRUSTED, {}); }
  function list() { return [...trust.values()]; }

  return { set, get, evaluate, isTrusted, revoke, list, TRUST_STATES };
}

module.exports = { createTrustEngine, TRUST_STATES };
