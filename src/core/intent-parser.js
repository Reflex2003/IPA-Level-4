const SAFE_HELP = 'I can check local status and device overview, manage saved memories and tasks, show system resources, and list local diagnostics. I cannot execute arbitrary shell commands, control devices, or browse the web.';

function parseIntent(input) {
  if (typeof input !== 'string' || !input.trim() || input.length > 1000) return { intent: 'clarify', confidence: 1, explanation: 'Please enter a short command.' };
  const text = input.trim();
  const normalized = text.toLowerCase();
  if (/\b(help|what can you do|commands|nisaidie|unasaidia nini|niambie commands)\b/.test(normalized)) return { intent: 'help', confidence: 0.99, explanation: 'You asked for available capabilities.' };
  if (/\b(status|connection|is .* connected|angalia status|check simu|simu iko connected|simu imeunganishwa)\b/.test(normalized)) return { intent: 'status', confidence: 0.86, explanation: 'You asked for a local status check.' };
  if (/\b(device info|phone info|android info|maelezo ya simu|info ya simu)\b/.test(normalized)) return { intent: 'device-info', confidence: 0.9, explanation: 'You asked for a read-only Android overview.' };
  if (/\b(resources|cpu|ram|memory usage|system usage|matumizi ya system)\b/.test(normalized)) return { intent: 'resources', confidence: 0.9, explanation: 'You asked for laptop resource usage.' };
  const remember = text.match(/^(?:remember|save memory|kumbuka)\s+([^:=]{1,120})\s*(?:=|:|is)\s*(.{1,800})$/i);
  if (remember) return { intent: 'remember', confidence: 0.88, explanation: 'You asked me to save a memory.', args: { key: remember[1].trim(), value: remember[2].trim() } };
  if (/\b(list|show) (my )?(memories|memory)\b|\bonyesha memory zangu\b|\bniambie memories\b/.test(normalized)) return { intent: 'memory-list', confidence: 0.9, explanation: 'You asked to view saved memories.' };
  const task = text.match(/^(?:add task|new task|create task|ongezea task|tengeneza task|weka task)\s*[:\-]?\s*(.{1,180})$/i);
  if (task) return { intent: 'task-create', confidence: 0.9, explanation: 'You asked me to add a task.', args: { title: task[1].trim() } };
  if (/\b(list|show) (my )?tasks\b|\bonyesha tasks zangu\b|\blist tasks\b/.test(normalized)) return { intent: 'task-list', confidence: 0.9, explanation: 'You asked to view your task list.' };
  if (/\b(open|search|download|delete|move|run|execute|send|message|call|install)\b/.test(normalized)) return { intent: 'approval-required', confidence: 0.65, explanation: 'This request can affect the device, files, an account, or the internet. That capability is not enabled.' };
  return { intent: 'unsupported', confidence: 0.35, explanation: 'I could not safely map that to a supported local capability. Try “help” or rephrase.' };
}

function understandCommand(input) {
  const steps = input.split(/\s+(?:and then|then|and)\s+/i).map((part) => parseIntent(part));
  if (steps.length > 1 && steps.some((step) => ['unsupported', 'approval-required', 'clarify'].includes(step.intent))) return { intent: 'clarify', confidence: 0.5, explanation: 'One part of this multi-step request is not supported yet; nothing was executed.', steps };
  return steps.length === 1 ? steps[0] : { intent: 'sequence', confidence: Math.min(...steps.map((step) => step.confidence)), explanation: `Understood ${steps.length} safe local steps. Each result will be shown separately.`, steps };
}

module.exports = { parseIntent, understandCommand, SAFE_HELP };
