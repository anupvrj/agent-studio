// Automations in plain words: times, runs, and which field an error of the engine belongs to. No page code here, so it is tested.

const two = (n) => String(n).padStart(2, '0');
const isNumber = (x) => /^\d{1,2}$/.test(x || '');

// ---------- when: a time the person can choose, and the pattern the engine keeps (cron) ----------
export const WHEN = [
  { value: 'day', label: 'Every day' }, { value: 'weekday', label: 'Every weekday', hint: 'Monday to Friday' }, { value: 'days', label: 'On some days' },
  { value: 'month', label: 'Once a month' }, { value: 'hour', label: 'Every hour' }, { value: 'quarter', label: 'Every 15 minutes' }, { value: 'own', label: 'Another pattern', hint: 'Written as a cron line' },
];
export const WEEK = [[1, 'Mon'], [2, 'Tue'], [3, 'Wed'], [4, 'Thu'], [5, 'Fri'], [6, 'Sat'], [0, 'Sun']];
/** "30 8 * * 1" -> { kind: 'days', days: [1], time: '08:30' }. A pattern this page has no fields for is kind 'own' and stays as it is. */
export function readTime(cron) {
  const line = String(cron || '').trim().replace(/\s+/g, ' '); const [m, h, dom, mon, dow, more] = line.split(' ');
  const base = { kind: 'own', days: [1], date: 1, time: '09:00' };
  if (line === '0 * * * *') return { ...base, kind: 'hour' };
  if (line === '*/15 * * * *') return { ...base, kind: 'quarter' };
  if (more !== undefined || mon !== '*' || !isNumber(m) || !isNumber(h) || +m > 59 || +h > 23) return base;
  const time = `${two(+h)}:${two(+m)}`;
  if (dom === '*' && dow === '*') return { ...base, kind: 'day', time };
  if (dom === '*' && dow === '1-5') return { ...base, kind: 'weekday', time };
  if (dom === '*' && /^[0-7](,[0-7])*$/.test(dow)) return { ...base, kind: 'days', days: [...new Set(dow.split(',').map((d) => Number(d) % 7))], time };
  if (dow === '*' && isNumber(dom) && +dom >= 1 && +dom <= 31) return { ...base, kind: 'month', date: +dom, time };
  return base;
}
/** The other way round. `own` keeps the line it is given. */
export function writeTime({ kind, days, date, time }, own = '') {
  const [h, m] = /^\d{1,2}:\d{2}$/.test(time || '') ? time.split(':').map(Number) : [9, 0];
  if (kind === 'day') return `${m} ${h} * * *`;
  if (kind === 'weekday') return `${m} ${h} * * 1-5`;
  if (kind === 'days') return `${m} ${h} * * ${[...days].sort((a, b) => a - b).join(',')}`;
  if (kind === 'month') return `${m} ${h} ${date} * *`;
  if (kind === 'hour') return '0 * * * *';
  if (kind === 'quarter') return '*/15 * * * *';
  return own;
}

// ---------- days and runs ----------
const midnight = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
/** "today", "yesterday", "tomorrow", "Monday" within a week, then "22 Dec" */
export function dayWords(at, now = new Date()) {
  const d = new Date(at); if (!at || Number.isNaN(+d)) return '';
  const n = Math.round((midnight(d) - midnight(now)) / 86400000);
  if (n === 0) return 'today'; if (n === -1) return 'yesterday'; if (n === 1) return 'tomorrow';
  if (Math.abs(n) < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' });
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }) });
}
/** "Monday, 9:00" */
export function timeWords(at, now) { const w = dayWords(at, now); const d = new Date(at); return w && `${w[0].toUpperCase()}${w.slice(1)}, ${d.getHours()}:${two(d.getMinutes())}`; }

const RUN = { done: ['ok', 'Done'], waiting: ['turn', 'Waiting for you'], running: ['work', 'Running'], failed: ['bad', 'Failed'], stopped: ['off', 'Stopped'], gone: ['off', 'Project deleted'], skipped: ['off', 'Skipped'], missed: ['off', 'Missed'] };
/** How one run stands: { tone, text, pill }. With `day` also when: "Done, Monday". */
export function runWords(r, { day } = {}) {
  const [tone, text] = RUN[r?.status] || ['off', 'Not known'];
  return { tone, pill: tone === 'turn', text: day && !['waiting', 'running'].includes(r.status) ? `${text}, ${dayWords(r.finishedAt || r.at)}` : text };
}
/** What starts it next, for the list. */
export function nextWords(a) {
  if (!a.enabled) return 'Paused';
  return { gmail: 'On new email', sheet: 'On new row', folder: 'On new file' }[a.trigger.type] || (a.nextRun?.at ? timeWords(a.nextRun.at) : 'No time to come');
}
/** What "test" uses, from the trigger: "Test with a past email". */
export const TEST = { time: 'Test it now', gmail: 'Test with a past email', sheet: 'Test with the last row', folder: 'Test with the last file' };
/** "script-writer-agent" -> "Script writer" */
export const agentWords = (id) => String(id || '').replace(/-agent$/, '').replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase());

// ---------- errors ----------
const FIELD = [
  [/^Give this automation a name/, 'head', 'name'], [/Gmail label/, 'trigger', 'label'], [/name of the tab/, 'trigger', 'tab'], [/address of the Google Sheet/, 'trigger', 'sheet'],
  [/\bfolder\b/i, 'trigger', 'folder'], [/^This time /, 'trigger', 'cron'], [/^Choose what starts/, 'trigger', 'type'], [/^Say what each run is about/, 'trigger', 'goal'], [/^Runs per day/, 'trigger', 'maxPerDay'],
];
const IN_STEP = [[/choose an agent\b/, 'agent'], [/is not a model/, 'model'], [/may not use|has no parts|is not known here|Unknown Google/, 'apps'], [/time limit/, 'maxMinutes'], [/choose a workflow/, 'workflow']];
/** The engine answers with one sentence. This finds the step and the field it is about: { at, field, text }; at '' = the whole automation. */
export function placeError(message, steps = []) {
  const text = String(message || ''); const n = /^Step (\d+): ([\s\S]*)$/.exec(text); const step = n && steps[Number(n[1]) - 1];
  if (step) { const said = n[2]; return { at: step.id, field: IN_STEP.find(([re]) => re.test(said))?.[1] || '', text: said[0].toUpperCase() + said.slice(1) }; }
  if (/^Put a step before "Wait/.test(text)) return { at: steps[0]?.id || '', field: '', text };
  if (/^Put a step after "Wait/.test(text)) return { at: steps.at(-1)?.id || '', field: '', text };
  if (/^The workflow "/.test(text)) return { at: steps.find((s) => s.type === 'workflow')?.id || '', field: 'workflow', text };
  const f = FIELD.find(([re]) => re.test(text)); return f ? { at: f[1], field: f[2], text } : { at: '', field: '', text };
}
/** Where "Connect Google" and the like go: straight to that app's panel when the engine says which one it is. */
export const fixHref = (p) => (/^google/.test(p?.code || '') ? '/apps?app=google' : p?.fix?.href || '/apps');

// ---------- the form ----------
export const lines = (t) => String(t || '').split('\n').map((x) => x.trim()).filter(Boolean);
/** An automation as the form holds it: the list of goals is text, and it knows which of the two kinds of goal is used. */
export const toForm = (a) => ({ name: a.name || '', description: a.description || '', trigger: a.trigger || { type: '' }, goal: a.goal || '', queue: (a.queue || []).join('\n'), list: (a.queue || []).length > 0, maxPerDay: a.maxPerDay ?? '', steps: (a.steps || []).map((x, i) => ({ ...x, id: x.id || `st-${i + 1}` })) });
/**
 * What is sent. With `was` (the form as it was loaded) the goal and the list go along only when the person changed them:
 * a run that started meanwhile took a line from the list, and saving must not put it back.
 */
export function toBody(f, was) {
  const time = f.trigger.type === 'time'; const queue = time && f.list ? lines(f.queue) : [];
  const body = { name: f.name, description: f.description, trigger: f.trigger, goal: f.goal, queue, maxPerDay: f.maxPerDay === '' ? null : Number(f.maxPerDay), steps: f.steps };
  if (was && JSON.stringify(queue) === JSON.stringify(toBody(was).queue)) delete body.queue;
  return body;
}
