const { understandCommand, SAFE_HELP } = require('./intent-parser');

function createIpaCore({ statusService, deviceInfoService, adbTargetService, memoryStore, taskService, resourceReader, eventBus, auditLog, modelManager }) {
  const conversationByBrowser = new Map();

  async function execute(step) {
    switch (step.intent) {
      case 'help': return { answer: SAFE_HELP };
      case 'status':
        if (!adbTargetService?.selection()) return { answer: 'First choose your phone using Find connected devices. I did not contact Android.' };
        return { answer: 'Status check requested. I will check the selected Android connection now.', result: await statusService.checkDevice() };
      case 'device-info':
        if (!adbTargetService?.selection()) return { answer: 'First choose your phone using Find connected devices. I did not contact Android.' };
        return { answer: 'Read-only overview of the selected phone requested.', result: await deviceInfoService.checkDeviceInfo() };
      case 'resources': return { answer: 'Current laptop resource snapshot.', result: await resourceReader() };
      case 'remember': {
        const entry = await memoryStore.create({ category: 'fact', ...step.args });
        eventBus.publish('memory', 'A memory was explicitly saved.', { category: entry.category });
        await auditLog.write('memory.create', 'Explicit memory saved.', { category: entry.category });
        return { answer: `Got it. I saved “${entry.key}” in local memory.`, result: { id: entry.id, category: entry.category, key: entry.key } };
      }
      case 'memory-list': {
        const entries = await memoryStore.list();
        return { answer: entries.length ? `I found ${entries.length} saved memories.` : 'No memories are saved yet.', result: entries };
      }
      case 'task-create': {
        const task = await taskService.create(step.args);
        eventBus.publish('task', 'A task was added.', { taskId: task.id });
        await auditLog.write('task.create', 'Task added through command interface.', { taskId: task.id });
        return { answer: `Added task: ${task.title}`, result: task };
      }
      case 'task-list': {
        const tasks = await taskService.list();
        return { answer: tasks.length ? `You have ${tasks.length} tasks.` : 'Your task list is empty.', result: tasks };
      }
      case 'approval-required': return { answer: `${step.explanation} No action was taken.` };
      default: return { answer: step.explanation };
    }
  }

  async function handle(input, conversationId = 'browser-default') {
    const understanding = understandCommand(input);
    if (understanding.confidence < 0.55 || understanding.intent === 'clarify' || understanding.intent === 'unsupported') {
      return { conversationId, understanding, results: [{ answer: understanding.explanation }], memory: 'Conversation context stays in process memory and is not saved as a profile memory.' };
    }
    conversationByBrowser.set(conversationId, (conversationByBrowser.get(conversationId) || []).concat([{ role: 'user', text: input }]).slice(-12));
    const steps = understanding.intent === 'sequence' ? understanding.steps : [understanding];
    const results = [];
    for (const step of steps) results.push(await execute(step));
    conversationByBrowser.set(conversationId, conversationByBrowser.get(conversationId).concat(results.map((result) => ({ role: 'assistant', text: result.answer }))).slice(-12));
    eventBus.publish('command', 'A supported local command was handled.', { intent: understanding.intent });
    return { conversationId, understanding, results, memory: 'Conversation context stays in process memory and is not saved as a profile memory.' };
  }

  async function handleModel({ message, conversationId = 'browser-default', history, modelId, task, allowRemote, useSearch, fallback, includeMemory = false } = {}) {
    if (!modelManager) throw Object.assign(new Error('No model manager is connected to IPA Core.'), { statusCode: 503 });
    const current = Array.isArray(history) ? history : conversationByBrowser.get(conversationId) || [];
    let memoryContext = '';
    if (includeMemory && memoryStore) {
      const commonWords = new Set(['the', 'how', 'what', 'when', 'where', 'which', 'who', 'why', 'is', 'are', 'for', 'and', 'with', 'from', 'about', 'please', 'tell', 'you', 'your', 'can', 'does', 'help', 'show', 'use']);
      const terms = [...new Set(String(message || '').toLocaleLowerCase().match(/[\p{L}\p{N}]{3,}/gu) || [])].filter((term) => !commonWords.has(term));
      if (terms.length) {
        const entries = await memoryStore.list();
        memoryContext = entries
          .filter((entry) => !entry.sensitive && !entry.protected && entry.category !== 'relationship' && !String(entry.value).startsWith('[Protected memory'))
          .map((entry) => ({ entry, score: terms.reduce((sum, term) => sum + (`${entry.key} ${entry.value}`).toLocaleLowerCase().split(term).length - 1, 0) }))
          .filter((item) => item.score > 0).sort((a, b) => b.score - a.score).slice(0, 4)
          .map(({ entry }) => `${entry.key}: ${entry.value}`).join('\n');
      }
    }
    const result = await modelManager.chat({ message, conversationId, history: current, modelId, task, allowRemote, useSearch, fallback, memoryContext });
    const updated = current.concat([{ role: 'user', text: message }, { role: 'assistant', text: result.reply }]).slice(-12);
    conversationByBrowser.set(conversationId, updated);
    return { ...result, conversationId, includedMemory: Boolean(memoryContext), memory: memoryContext ? 'Relevant non-sensitive saved memory was included because you enabled it for this message.' : 'Personal memory was not added to this model request.' };
  }

  function getConversation(id = 'browser-default') { return [...(conversationByBrowser.get(id) || [])]; }
  function clearConversation(id = 'browser-default') { conversationByBrowser.delete(id); }
  return { handle, handleModel, getConversation, clearConversation };
}

module.exports = { createIpaCore };
