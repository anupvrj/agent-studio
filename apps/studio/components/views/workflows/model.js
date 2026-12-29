// The editable form of a workflow, and the changes you can make to its order.
// Steps get a stable `key`; `needs` and `inputs` point at keys, so a step can be renamed while you type.
// Every other field of a step (tool, args, forEach, apps, askFirst, ...) is carried along untouched.
const LABEL = { breakdown: 'Reference breakdown', hooks: 'Hook analysis', style: 'Style analysis', voice: 'Voice-over', storyboard: 'Scene plan', retime: 'Scene timing', sound: 'Music and sound', mix: 'Audio mix', custom: 'Custom scenes', edit: 'Video build', validate: 'Checks', assets: 'Stock assets', thumbnails: 'Cover', publish: 'Caption and post', list: 'Find the reels', mine: 'Study each reel', index: 'Save the looks', fetch: 'Download the reels', analyse: 'Find what repeats', build: 'Make the look', install: 'Add it to your looks' };
/** A step in plain words. The id stays the folder name. */
export const stepName = (id) => LABEL[id] || (id ? String(id).replace(/[-_]+/g, ' ').replace(/^./, (c) => c.toUpperCase()) : 'New step');
export const slug = (t) => String(t || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
/** While typing, a dash at the end is allowed. */
export const typed = (t) => String(t).toLowerCase().replace(/[^a-z0-9-]/g, '-');
let seq = 0; const newKey = () => `new-${Date.now().toString(36)}${(seq++).toString(36)}`;
const uniq = (l) => [...new Set(l)];
const from = (ref) => ref.slice(0, ref.lastIndexOf('.'));
const out = (ref) => ref.slice(ref.lastIndexOf('.') + 1);

export const open = ({ problems, ...p }) => ({ ...p, stages: p.stages.map((s) => ({ ...s, key: s.id })) });
/** Back to the shape of the file. */
export function build({ stages, layout, ...rest }) {
  const id = Object.fromEntries(stages.map((s) => [s.key, s.id]));
  return {
    ...rest, maxBudgetUsdPerStage: rest.maxBudgetUsdPerStage || undefined,
    stages: stages.map(({ key, ...s }) => ({ ...s, outputs: s.outputs.filter((o) => o.name || o.file), needs: s.needs.map((k) => id[k] ?? k), inputs: s.inputs.map((r) => `${id[from(r)] ?? from(r)}.${out(r)}`) })),
    layout: Object.fromEntries(stages.filter((s) => layout?.[s.key]).map((s) => [s.id, layout[s.key]])),
  };
}

/** Steps in groups: everything in one group can work at the same time. A loop puts the rest in the last group. */
export function levels(stages) {
  const at = new Map(); const keys = new Set(stages.map((s) => s.key)); let left = [...stages]; const groups = [];
  while (left.length) {
    let now = left.filter((s) => s.needs.every((k) => !keys.has(k) || at.has(k)));
    if (!now.length) now = left;
    const g = now; for (const s of g) at.set(s.key, groups.length);
    groups.push(g); left = left.filter((s) => !g.includes(s));
  }
  return groups;
}
const levelOf = (stages) => { const m = new Map(); levels(stages).forEach((g, i) => g.forEach((s) => m.set(s.key, i))); return m; };

/** The steps that come right after this one: an approval in front of them is an approval of this step's work. */
export function nextOf(stages, key) {
  const lv = levelOf(stages); const l = stages.filter((s) => s.needs.includes(key)); const min = Math.min(...l.map((s) => lv.get(s.key)));
  return l.filter((s) => lv.get(s.key) === min);
}
export const waits = (stages, key) => nextOf(stages, key).some((s) => s.gate === 'approval');
export const setWaits = (stages, key, on) => { const n = nextOf(stages, key).map((s) => s.key); return stages.map((s) => (n.includes(s.key) ? { ...s, gate: on ? 'approval' : 'none' } : s)); };

/** Places on the graph in reading order, left to right. */
export const places = (stages) => Object.fromEntries(levels(stages).flatMap((g, i) => g.map((x, j) => [x.key, { x: 40 + i * 300, y: 40 + j * 220 }])));

export const change = (stages, key, patch) => stages.map((s) => (s.key === key ? { ...s, ...patch } : s));
/** An output gets another name: the steps that read it follow. */
export const renameOutput = (stages, key, i, name) => { const old = stages.find((s) => s.key === key).outputs[i].name; return stages.map((s) => { const n = { ...s, inputs: s.inputs.map((r) => (r === `${key}.${old}` ? `${key}.${name}` : r)) }; return s.key === key ? { ...n, outputs: s.outputs.map((o, j) => (j === i ? { ...o, name } : o)) } : n; }); };
export const link = (stages, a, b) => { const src = stages.find((s) => s.key === a); return change(stages, b, ((t) => ({ needs: uniq([...t.needs, a]), inputs: uniq([...t.inputs, ...src.outputs.map((o) => `${a}.${o.name}`)]) }))(stages.find((s) => s.key === b))); };
export const unlink = (stages, a, b) => { const t = stages.find((s) => s.key === b); return change(stages, b, { needs: t.needs.filter((k) => k !== a), inputs: t.inputs.filter((r) => from(r) !== a) }); };

/** Everything that `key` waits for, near or far. */
export function before(stages, key) { const by = new Map(stages.map((s) => [s.key, s])); const seen = new Set(); const go = (k) => by.get(k)?.needs.forEach((n) => { if (!seen.has(n)) { seen.add(n); go(n); } }); go(key); return seen; }

/** Take a step out: the steps after it now wait for what it waited for. `lost` = files that no longer reach a step. */
export function remove(stages, key) {
  const x = stages.find((s) => s.key === key); const lost = [];
  const rest = stages.filter((s) => s.key !== key).map((s) => {
    if (!s.needs.includes(key)) return s;
    s.inputs.filter((r) => from(r) === key).forEach((r) => lost.push({ from: x, to: s, name: out(r) }));
    return { ...s, needs: uniq(s.needs.flatMap((k) => (k === key ? x.needs : [k]))), inputs: s.inputs.filter((r) => from(r) !== key) };
  });
  return { stages: rest, lost };
}

/** The groups without one step. The others stay where they are, so a place means the same before and after a move. */
const others = (stages, key) => levels(stages).map((g) => g.filter((s) => s.key !== key)).filter((g) => g.length);
/** Put a step in: `slot` 2i+1 = together with group i, 2i = alone before group i. */
function insert(rest, groups, x, slot) {
  const i = Math.floor(slot / 2); const beside = slot % 2 === 1; const keys = (g) => (g || []).map((s) => s.key);
  const prev = keys(groups[i - 1]); const next = beside ? [] : keys(groups[i]); const early = new Set(groups.slice(0, i).flatMap(keys));
  const me = { ...x, inputs: x.inputs.filter((r) => early.has(from(r))), needs: uniq([...x.needs.filter((k) => early.has(k)), ...prev]) };
  const list = rest.map((s) => (next.includes(s.key) ? { ...s, needs: uniq([...s.needs, x.key]) } : s));
  // Keep the file readable: the step stands in the list where it stands in the order.
  const after = beside ? keys(groups[i]) : prev; const at = Math.max(-1, ...list.map((s, j) => (after.includes(s.key) ? j : -1))) + 1;
  return [...list.slice(0, at), me, ...list.slice(at)];
}
/** Where a step stands now, as a slot of the order without it. */
export function slotOf(stages, key) { const g = levels(stages); const i = g.findIndex((l) => l.some((s) => s.key === key)); return g[i].length > 1 ? 2 * i + 1 : 2 * i; }
export const slotsFor = (stages, key) => 2 * others(stages, key).length;
/** The slot for "before", "beside" or "after" another step. */
export function slotNear(stages, key, other, where) { const i = others(stages, key).findIndex((l) => l.some((s) => s.key === other)); return where === 'before' ? 2 * i : where === 'after' ? 2 * i + 2 : 2 * i + 1; }

/** Move a step. Files it read from steps that now come later, and files it gave to steps that now come earlier, are lost. */
export function move(stages, key, slot) {
  const x = stages.find((s) => s.key === key); const groups = others(stages, key); const lost = [];
  const late = new Set(groups.slice(slot % 2 ? Math.floor(slot / 2) + 1 : slot / 2).flat().map((s) => s.key)); // the steps that come after its new place
  const next = insert(remove(stages, key).stages, groups, x, slot).map((s) => {
    if (s.key === key) { x.inputs.filter((r) => !s.inputs.includes(r)).forEach((r) => lost.push({ from: stages.find((o) => o.key === from(r)), to: x, name: out(r) })); return s; }
    const had = stages.find((o) => o.key === s.key); if (!had.needs.includes(key)) return s;
    if (late.has(s.key)) return { ...s, needs: uniq([...s.needs, key]), inputs: had.inputs }; // still reads its files
    had.inputs.filter((r) => from(r) === key).forEach((r) => lost.push({ from: x, to: s, name: out(r) })); return s;
  });
  return { stages: next, lost };
}
const freeId = (stages, base) => { let id = base; let n = 2; while (stages.some((s) => s.id === id)) id = `${base}-${n++}`; return id; };
/** A new step for an agent, after `key` or at the end. It reads the files of the step before it. */
export function add(stages, agent, key) {
  const id = freeId(stages, slug((agent || 'step').replace(/-agent$/, ''))); const g = levels(stages); const i = key ? g.findIndex((l) => l.some((s) => s.key === key)) : g.length - 1;
  const x = { key: newKey(), id, agent, needs: [], outputs: [{ name: 'result', file: `${id}.md`, description: '' }], instructions: '', gate: 'none', inputs: (g[i] || []).flatMap((s) => s.outputs.map((o) => `${s.key}.${o.name}`)) };
  return { stages: insert(stages, g, x, 2 * (i + 1)), key: x.key };
}
export function copy(stages, key) { const x = stages.find((s) => s.key === key); const n = { ...structuredClone(x), key: newKey(), id: freeId(stages, x.id) }; const at = stages.indexOf(x) + 1; return { stages: [...stages.slice(0, at), n, ...stages.slice(at)], key: n.key }; }

const TEXT = /\.(md|txt|json|csv|srt|vtt|ya?ml|html?)$/i; // the files a text-only model can write
/** What a model must be able to do for a step, the same check as on the AI models page. */
export const needsOfStep = (s) => [s.forEach && 'scenes', (!s.outputs?.length || s.outputs.some((o) => !TEXT.test(o.file))) && 'files'].filter(Boolean).join(',');

/** A problem from the check, in plain words, with the step it is about and, when it is clear, a fix. */
export function explain(text, stages) {
  const by = (id) => stages.find((s) => s.id === id); const q = [...text.matchAll(/"([^"]*)"/g)].map((m) => m[1]); const n = (id) => stepName(id); const s = by(q[0]);
  if (/uses agent/.test(text)) return { text: `${n(q[0])}: the agent “${q[1]}” does not exist.`, key: s?.key, label: 'Choose an agent' };
  if (/has no agent or tool/.test(text)) return { text: `${n(q[0])}: no agent yet.`, key: s?.key, label: 'Choose an agent' };
  if (/which is not in the pipeline/.test(text)) return { text: `${n(q[0])} waits for “${q[1]}”, and that step is gone.`, key: s?.key, label: 'Stop waiting for it', fix: s && ((l) => unlink(l, q[1], s.key)) };
  if (/is not linked to/.test(text)) return { text: `${n(q[0])} reads a file from “${n(q[2])}”, but does not come after it.`, key: s?.key, label: 'Do not read it', fix: s && ((l) => change(l, s.key, { inputs: s.inputs.filter((r) => !(out(r) === q[1].split('.')[1] && (from(r) === by(q[2])?.key || from(r) === q[2]))) })) };
  if (/has no output/.test(text)) { const t = by(q[2]); return { text: `${n(q[2])} reads “${q[1]}”, but ${n(q[0])} does not make it any more.`, key: t?.key, label: 'Do not read it', fix: t && s && ((l) => change(l, t.key, { inputs: t.inputs.filter((r) => r !== `${s.key}.${q[1]}`) })) }; }
  if (/Loop found/.test(text)) return { text: `These steps wait for each other: ${text.split(': ')[1].split(' → ').map(n).join(', ')}.`, graph: true, label: 'Open the graph' };
  if (/Two stages/.test(text)) return { text: `Two steps have the name “${q[0]}”.`, key: stages.filter((x) => x.id === q[0])[1]?.key, label: 'Rename one' };
  if (/Add at least one/.test(text)) return { text: 'This workflow has no steps yet.', add: true, label: 'Add a step' };
  if (/must be lowercase/.test(text)) return { text: `The name “${q[0]}” can only have small letters, numbers and dashes.`, key: s?.key, label: 'Rename it' };
  if (/plain file name/.test(text)) return { text: `${n(q[1])}: “${q[0]}” must be a plain file name.`, key: by(q[1])?.key, label: 'Show the step' };
  return { text: text.replace(/^Stage "([^"]*)"/, (_, id) => `${n(id)}:`), key: s?.key, label: 'Show the step' };
}
