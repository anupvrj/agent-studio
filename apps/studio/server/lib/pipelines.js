// Pipelines are YAML files in pipelines/<id>.yaml: stages (each runs one agent), the links
// between them (needs), what each stage hands on (outputs) and what it takes in (inputs).
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { P, HttpError, assertSlug, slugify, writeText, trash } from './util.js';
import { getAgent } from './agents.js';
import { cleanRef, cleanBackup, refFromOld, oldFromRef, onlyTheChange, NONE } from './refs.js';
import { choicesFor, cannotDo } from './choice.js';

/** Which model does a step and which one takes over, in both spellings: refs ("<connection>/<model>", refs.js), and the
 *  older { provider, id } that files from before have. Empty = the agent's own. */
function modelFields(s) {
  const modelRef = cleanRef(s.modelRef) || refFromOld(s.model); const backupRef = cleanBackup(s.backupRef) || refFromOld(s.fallback);
  return { model: oldFromRef(modelRef), fallback: backupRef === NONE ? undefined : oldFromRef(backupRef), modelRef: modelRef || undefined, backupRef: backupRef || undefined };
}
/** A page may send both spellings when it changed only one: the one that changed counts. */
function settleChoices(input, before) {
  return { ...input, stages: (input.stages || []).map((s) => onlyTheChange(s, before?.stages.find((x) => x.id === s.id), [['modelRef', ['model']], ['backupRef', ['fallback']]])) };
}

export function normalizePipeline(input) {
  const p = {
    id: slugify(input.id || input.name), name: String(input.name || input.id || '').trim(),
    description: String(input.description || '').trim(),
    input: { label: input.input?.label || 'Goal', placeholder: input.input?.placeholder || '' },
    rules: (input.rules || []).filter(Boolean),
    concurrency: Math.min(6, Math.max(1, parseInt(input.concurrency, 10) || 2)),
    maxBudgetUsdPerStage: input.maxBudgetUsdPerStage ? Number(input.maxBudgetUsdPerStage) : undefined,
    stages: (input.stages || []).map((s) => ({
      id: slugify(s.id),
      agent: String(s.agent || ''),
      needs: [...new Set((s.needs || []).map(slugify).filter(Boolean))],
      inputs: (s.inputs || []).filter(Boolean),
      outputs: (s.outputs || []).filter((o) => o && (o.name || o.file)).map((o) => ({
        name: slugify(o.name || path.basename(o.file || '', path.extname(o.file || ''))),
        file: String(o.file || `${slugify(o.name)}.md`).trim(),
        description: String(o.description || '').trim(),
      })),
      instructions: String(s.instructions || '').trim(),
      gate: s.gate === 'approval' ? 'approval' : 'none',
      maxMinutes: Number(s.maxMinutes) > 0 ? Number(s.maxMinutes) : undefined,
      // A tool step runs a script instead of a Claude session; `agent` is then its fallback when the tool can't do it.
      tool: s.tool ? String(s.tool).trim() : undefined,
      args: s.tool && s.args && typeof s.args === 'object' ? s.args : undefined,
      fallbackAgent: s.tool && s.fallbackAgent ? String(s.fallbackAgent) : (s.tool && s.agent ? String(s.agent) : undefined),
      ...modelFields(s),
      // Automations: the only apps this step may use (permissions.js within), and "ask before anything leaves the computer".
      apps: Array.isArray(s.apps) ? s.apps.filter((a) => a?.id).map((a) => ({ id: String(a.id), service: a.service || undefined, only: ['read', 'draft'].includes(a.only) ? a.only : undefined })) : undefined,
      askFirst: s.askFirst === true || undefined,
      // One agent session per item of a list from an input, run in parallel (LangGraph Send).
      forEach: s.forEach && s.forEach.from ? { from: String(s.forEach.from), path: String(s.forEach.path || ''), where: s.forEach.where || undefined } : undefined,
      maxParallel: Number(s.maxParallel) > 0 ? Math.min(8, Number(s.maxParallel)) : undefined,
    })),
    layout: input.layout || {},
  };
  return p;
}

export function validatePipeline(p) {
  const problems = [];
  assertSlug(p.id, 'Pipeline id');
  if (!p.stages.length) problems.push('Add at least one stage.');
  const ids = new Set();
  for (const s of p.stages) {
    if (!/^[a-z0-9][a-z0-9-]*$/.test(s.id)) problems.push(`Stage id "${s.id}" must be lowercase letters, numbers and dashes.`);
    if (ids.has(s.id)) problems.push(`Two stages are called "${s.id}".`);
    ids.add(s.id);
    if (!s.agent && !s.tool) problems.push(`Stage "${s.id}" has no agent or tool.`);
    else if (!s.agent && s.tool) { /* tool-only step */ }
    else if (!getAgent(s.agent)) problems.push(`Stage "${s.id}" uses agent "${s.agent}", which does not exist.`);
    // A model that can't do this kind of step is refused here, with the reason, whether the step or its agent picked it.
    if (s.modelRef || s.backupRef || !s.tool) {
      const agent = s.agent ? getAgent(s.agent) : null; const { first, backup } = choicesFor(null, s, agent);
      for (const [ref, own] of [[first.ref, s.modelRef], [backup?.ref, s.backupRef]]) {
        const why = ref && (own || !s.tool) ? cannotDo(ref, s) : '';
        if (why) problems.push(own ? `Stage "${s.id}" ${why}` : `Stage "${s.id}" gets its model from agent "${s.agent}", and it ${why}`);
      }
    }
    for (const o of s.outputs) {
      if (o.file.includes('..') || path.isAbsolute(o.file)) problems.push(`Output "${o.file}" in "${s.id}" must be a plain file name.`);
    }
  }
  for (const s of p.stages) {
    for (const n of s.needs) if (!ids.has(n)) problems.push(`Stage "${s.id}" needs "${n}", which is not in the pipeline.`);
    for (const ref of s.inputs) {
      const [from, out] = ref.split('.');
      const src = p.stages.find((x) => x.id === from);
      if (!src || !s.needs.includes(from)) problems.push(`Stage "${s.id}" takes "${ref}" but is not linked to "${from}".`);
      else if (!src.outputs.some((o) => o.name === out)) problems.push(`Stage "${from}" has no output "${out}" (used by "${s.id}").`);
    }
  }
  // Cycle check.
  const state = {};
  const visit = (id, trail) => {
    if (state[id] === 2) return;
    if (state[id] === 1) { problems.push(`Loop found: ${[...trail, id].join(' → ')}`); return; }
    state[id] = 1;
    for (const n of p.stages.find((s) => s.id === id)?.needs || []) visit(n, [...trail, id]);
    state[id] = 2;
  };
  for (const s of p.stages) visit(s.id, []);
  return [...new Set(problems)];
}

/** Stages in an order where every stage comes after the ones it needs. */
export function topoOrder(p) {
  const out = []; const seen = new Set();
  const visit = (s) => {
    if (seen.has(s.id)) return; seen.add(s.id);
    for (const n of s.needs) { const d = p.stages.find((x) => x.id === n); if (d) visit(d); }
    out.push(s);
  };
  p.stages.forEach(visit);
  return out;
}

const file = (id) => path.join(P.pipelines, `${id}.yaml`);

export function listPipelines() {
  let files = [];
  try { files = fs.readdirSync(P.pipelines).filter((f) => /\.ya?ml$/.test(f)); } catch { /* none */ }
  return files.sort().map((f) => {
    try { return getPipeline(f.replace(/\.ya?ml$/, '')); } catch (e) { return { id: f, name: f, error: e.message, stages: [] }; }
  });
}

export function getPipeline(id) {
  assertSlug(id, 'Pipeline id');
  let f = file(id);
  if (!fs.existsSync(f)) f = f.replace(/\.yaml$/, '.yml');
  if (!fs.existsSync(f)) throw new HttpError(404, `Pipeline not found: ${id}`);
  const p = normalizePipeline({ id, ...YAML.parse(fs.readFileSync(f, 'utf8')) });
  p.id = id;
  p.problems = validatePipeline(p);
  return p;
}

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
/** Writes only what changed into the old text, so comments and keys the Studio does not know stay where they are. */
function withChanges(old, next) {
  const doc = JSON.parse(JSON.stringify(next)); let y = null;
  try { y = YAML.parseDocument(fs.readFileSync(old, 'utf8')); } catch { /* a new file */ }
  if (!y || y.errors.length || !YAML.isMap(y.contents)) return `# Built with Agent Studio. Stages run Claude Code agents from .claude/agents.\n${YAML.stringify(doc, { lineWidth: 0 })}`;
  const put = (map, keys, values) => { for (const k of keys) { const now = map.get(k, true); if (values[k] === undefined) map.delete(k); else if (!now || !same(YAML.isNode(now) ? now.toJS(y) : now, values[k])) map.set(k, y.createNode(values[k])); } };
  const { stages, ...top } = doc; put(y.contents, Object.keys(next).filter((k) => k !== 'stages'), top);
  const seq = y.contents.get('stages', true); const had = YAML.isSeq(seq) ? seq.items.filter((x) => YAML.isMap(x)) : [];
  const items = stages.map((s, i) => { const node = had.find((x) => x.get('id') === s.id); if (!node) return y.createNode(s); put(node, Object.keys(next.stages[i]), s); return node; });
  if (YAML.isSeq(seq)) seq.items = items; else { const n = y.createNode([]); n.items = items; y.contents.set('stages', n); }
  return y.toString({ lineWidth: 0 });
}

export function savePipeline(input, { previousId } = {}) {
  for (const s of input.stages || []) for (const [k, ok] of [['modelRef', cleanRef], ['backupRef', cleanBackup]]) if (s[k] && !ok(s[k])) throw new HttpError(400, `Stage "${s.id}": "${String(s[k]).slice(0, 80)}" is not a model the Studio knows.`);
  let before = null; try { before = getPipeline(previousId || input.id); } catch { /* a new one */ }
  const p = normalizePipeline(settleChoices(input, before));
  const problems = validatePipeline(p);
  const blocking = problems.filter((x) => !/^Add at least one stage/.test(x));
  if (blocking.length) throw new HttpError(400, blocking.join('\n'));
  // Only a save that names the file it changes may write over it.
  if (previousId !== p.id && fs.existsSync(file(p.id))) throw new HttpError(409, `A workflow "${p.id}" already exists.`);
  const doc = {
    id: p.id, name: p.name || p.id, description: p.description || undefined, input: p.input,
    rules: p.rules.length ? p.rules : undefined, concurrency: p.concurrency,
    maxBudgetUsdPerStage: p.maxBudgetUsdPerStage,
    stages: p.stages.map((s) => ({
      id: s.id, agent: s.agent,
      needs: s.needs.length ? s.needs : undefined,
      inputs: s.inputs.length ? s.inputs : undefined,
      outputs: s.outputs.length ? s.outputs : undefined,
      instructions: s.instructions || undefined,
      gate: s.gate !== 'none' ? s.gate : undefined,
      maxMinutes: s.maxMinutes, tool: s.tool, args: s.args, fallbackAgent: s.tool ? s.fallbackAgent : undefined,
      forEach: s.forEach, maxParallel: s.maxParallel, apps: s.apps, askFirst: s.askFirst, modelRef: s.modelRef, backupRef: s.backupRef,
    })),
    layout: p.layout,
  };
  writeText(file(p.id), withChanges(previousId && file(previousId), doc));
  if (previousId && previousId !== p.id) fs.rmSync(file(previousId), { force: true });
  return getPipeline(p.id);
}

export async function deletePipeline(id) {
  getPipeline(id);
  return { trashedTo: await trash(file(id)) };
}
