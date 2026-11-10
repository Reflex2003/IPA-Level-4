const crypto = require('node:crypto');
const path = require('node:path');
const { readJson, mutateJson } = require('./json-store');

function createAutomationService({ filePath = path.join(process.cwd(), 'var', 'state', 'reminders.json'), now = () => new Date() } = {}) {
  async function load() { return readJson(filePath, { version: 1, reminders: [] }); }
  async function list() { return (await load()).reminders; }
  async function create({ title, dueAt }) {
    const due = Date.parse(dueAt);
    if (typeof title !== 'string' || !title.trim() || title.length > 180 || !Number.isFinite(due) || due <= now().getTime()) throw Object.assign(new Error('Reminder needs a title and future date.'), { statusCode: 400 });
    return mutateJson(filePath, { version: 1, reminders: [] }, (state) => {
      const reminder = { id: crypto.randomUUID(), title: title.trim(), dueAt: new Date(due).toISOString(), status: 'scheduled', createdAt: now().toISOString() };
      state.reminders.push(reminder);
      return reminder;
    });
  }
  async function completeDue() {
    return mutateJson(filePath, { version: 1, reminders: [] }, (state) => {
      const due = [];
      for (const reminder of state.reminders) if (reminder.status === 'scheduled' && Date.parse(reminder.dueAt) <= now().getTime()) { reminder.status = 'notified'; due.push(reminder); }
      return due;
    });
  }
  async function cancel(id) {
    return mutateJson(filePath, { version: 1, reminders: [] }, (state) => {
      const reminder = state.reminders.find((item) => item.id === id);
      if (!reminder || reminder.status !== 'scheduled') return false;
      reminder.status = 'cancelled';
      return true;
    });
  }
  return { list, create, completeDue, cancel };
}

module.exports = { createAutomationService };
