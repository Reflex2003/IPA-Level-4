const crypto = require('node:crypto');
const path = require('node:path');
const { readJson, mutateJson } = require('./json-store');

const missionStatuses = ['planned', 'active', 'paused', 'blocked', 'completed'];
const stepStatuses = ['pending', 'active', 'blocked', 'done'];

function createMissionService({ filePath = path.join(process.cwd(), 'var', 'state', 'missions.json'), now = () => new Date() } = {}) {
  async function list() { return (await readJson(filePath, { version: 1, missions: [] })).missions; }

  async function create({ goal, steps }) {
    if (typeof goal !== 'string' || !goal.trim() || goal.trim().length > 500) throw Object.assign(new Error('Mission goal must be 1–500 characters.'), { statusCode: 400 });
    if (!Array.isArray(steps) || !steps.length || steps.length > 30 || steps.some((step) => typeof step !== 'string' || !step.trim() || step.trim().length > 240)) throw Object.assign(new Error('Add 1–30 valid plan steps, each up to 240 characters.'), { statusCode: 400 });
    return mutateJson(filePath, { version: 1, missions: [] }, (state) => {
      const timestamp = now().toISOString();
      const mission = {
        id: crypto.randomUUID(), goal: goal.trim(), mode: 'plan-only', status: 'planned',
        steps: steps.map((title) => ({ id: crypto.randomUUID(), title: title.trim(), status: 'pending' })),
        checkpoints: [{ at: timestamp, event: 'created', summary: 'Plan saved. No actions were run.' }],
        createdAt: timestamp, updatedAt: timestamp,
      };
      state.missions.unshift(mission);
      return mission;
    });
  }

  async function update(id, { status, stepId, stepStatus, note = '' }) {
    if (status !== undefined && !missionStatuses.includes(status)) throw Object.assign(new Error('Mission status is invalid.'), { statusCode: 400 });
    if (stepStatus !== undefined && !stepStatuses.includes(stepStatus)) throw Object.assign(new Error('Step status is invalid.'), { statusCode: 400 });
    if (typeof note !== 'string' || note.length > 500) throw Object.assign(new Error('Checkpoint note must be 500 characters or less.'), { statusCode: 400 });
    return mutateJson(filePath, { version: 1, missions: [] }, (state) => {
      const mission = state.missions.find((item) => item.id === id);
      if (!mission) return null;
      let event = 'checkpoint';
      let summary = note.trim();
      if (status !== undefined) {
        if (mission.status === 'completed' && status !== 'completed') throw Object.assign(new Error('A completed mission cannot be reopened.'), { statusCode: 409 });
        mission.status = status;
        event = `mission-${status}`;
        if (!summary) summary = `Mission marked ${status}.`;
      }
      if (stepStatus !== undefined) {
        const step = mission.steps.find((item) => item.id === stepId);
        if (!step) throw Object.assign(new Error('Mission step not found.'), { statusCode: 404 });
        step.status = stepStatus;
        event = `step-${stepStatus}`;
        if (!summary) summary = `Step marked ${stepStatus}: ${step.title}`;
        if (stepStatus === 'active' && mission.status === 'planned') mission.status = 'active';
        if (stepStatus === 'done' && mission.steps.every((item) => item.status === 'done')) mission.status = 'completed';
      }
      const timestamp = now().toISOString();
      mission.updatedAt = timestamp;
      mission.checkpoints.push({ at: timestamp, event, summary: summary || 'Progress saved.' });
      if (mission.checkpoints.length > 100) mission.checkpoints.splice(0, mission.checkpoints.length - 100);
      return mission;
    });
  }

  return { list, create, update };
}

module.exports = { createMissionService, missionStatuses, stepStatuses };
