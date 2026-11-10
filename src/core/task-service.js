const crypto = require('node:crypto');
const path = require('node:path');
const { readJson, mutateJson } = require('./json-store');

function createTaskService({ filePath = path.join(process.cwd(), 'var', 'state', 'tasks.json'), now = () => new Date() } = {}) {
  async function load() { return readJson(filePath, { version: 1, tasks: [] }); }
  async function list() { return (await load()).tasks; }
  async function create({ title, description = '', priority = 'normal', dueAt = null }) {
    if (typeof title !== 'string' || !title.trim() || title.length > 180 || typeof description !== 'string' || description.length > 2000) throw Object.assign(new Error('Task title or description is invalid.'), { statusCode: 400 });
    if (!['low', 'normal', 'high'].includes(priority)) throw Object.assign(new Error('Priority must be low, normal, or high.'), { statusCode: 400 });
    if (dueAt !== null && (!Number.isFinite(Date.parse(dueAt)) || Date.parse(dueAt) < now().getTime())) throw Object.assign(new Error('Due date must be a valid future date.'), { statusCode: 400 });
    return mutateJson(filePath, { version: 1, tasks: [] }, (state) => {
      const task = { id: crypto.randomUUID(), title: title.trim(), description: description.trim(), priority, status: 'todo', dueAt, createdAt: now().toISOString(), updatedAt: now().toISOString(), dependsOn: [] };
      state.tasks.unshift(task);
      return task;
    });
  }
  async function update(id, patch) {
    return mutateJson(filePath, { version: 1, tasks: [] }, (state) => {
      const task = state.tasks.find((item) => item.id === id);
      if (!task) return null;
      if (patch.status !== undefined) {
        if (!['todo', 'in_progress', 'blocked', 'done', 'cancelled'].includes(patch.status)) throw Object.assign(new Error('Task status is invalid.'), { statusCode: 400 });
        task.status = patch.status;
      }
      if (patch.priority !== undefined) {
        if (!['low', 'normal', 'high'].includes(patch.priority)) throw Object.assign(new Error('Task priority is invalid.'), { statusCode: 400 });
        task.priority = patch.priority;
      }
      task.updatedAt = now().toISOString();
      return task;
    });
  }
  async function remove(id) {
    return mutateJson(filePath, { version: 1, tasks: [] }, (state) => {
      const count = state.tasks.length;
      state.tasks = state.tasks.filter((task) => task.id !== id);
      return count !== state.tasks.length;
    });
  }
  return { list, create, update, remove };
}

module.exports = { createTaskService };
