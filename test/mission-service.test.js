const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createMissionService } = require('../src/core/mission-service');

test('mission plans persist bounded checkpoints and never execute system actions', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'ipa-missions-'));
  const filePath = path.join(directory, 'missions.json');
  let time = new Date('2026-11-11T12:00:00.000Z');
  const service = createMissionService({ filePath, now: () => time });
  try {
    const mission = await service.create({ goal: 'Prepare a safe development setup', steps: ['Inspect current tools', 'Record missing items'] });
    assert.equal(mission.mode, 'plan-only');
    assert.equal(mission.status, 'planned');
    assert.equal(mission.checkpoints[0].event, 'created');
    time = new Date('2026-11-11T12:01:00.000Z');
    const active = await service.update(mission.id, { stepId: mission.steps[0].id, stepStatus: 'active' });
    assert.equal(active.status, 'active');
    const done = await service.update(mission.id, { stepId: mission.steps[0].id, stepStatus: 'done', note: 'Checked by user.' });
    assert.equal(done.steps[0].status, 'done');
    assert.equal(done.checkpoints.at(-1).summary, 'Checked by user.');
    assert.equal((await createMissionService({ filePath }).list())[0].checkpoints.length, 3);
    const complete = await service.update(mission.id, { stepId: mission.steps[1].id, stepStatus: 'done' });
    assert.equal(complete.status, 'completed');
    await assert.rejects(service.update(mission.id, { status: 'paused' }), /A completed mission cannot be reopened/);
    await assert.rejects(service.create({ goal: 'invalid', steps: [] }), /1–30 valid plan steps/);
  } finally { await fs.rm(directory, { recursive: true, force: true }); }
});
