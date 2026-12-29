// What a step depends on, as hashes. Two runs of a step with the same key get the same work, so the engine keeps the
// earlier result instead of paying for it again. The parts are kept by name, so the Studio can say what changed.
//   in:<stage>.<output>   an input file (its content, plus the files it points to)
//   ref:<stage>.<output>  the project files that input points to (photos, sounds), as far as they existed when its step finished
//   in:<stage>            everything a step made, when no single file is declared
//   brief, task, agent, skills, model, notes, tool, item
import fs from 'node:fs';
import path from 'node:path';
import { P, readJson, sha } from './util.js';
import { getAgent } from './agents.js';
import { choicesFor } from './choice.js';
import { renderRules } from './rules.js';
import { hashFile, treeHash, references, read as readVersion } from './versions.js';

const MISSING = 'missing';
const json = (v) => sha(JSON.stringify(v));

/** Which connection, provider, model and effort a step runs with: its own choice, else its agent's, or its backup. */
export function modelFor(run, s, def, agent) {
  const { first, backup } = choicesFor(s, def, agent);
  const { ref, connection, provider, model } = (s.useFallbackModel && backup) || first;
  return { ref, connection, provider, model, effort: s.fast?.effort || agent?.effort || '' };
}

const skillText = (name) => { try { return fs.readFileSync(path.join(P.enabledSkillsDir, name, 'SKILL.md'), 'utf8'); } catch { return ''; } };

/** Everything except the input files. */
function setupParts(run, s, def) {
  const parts = {
    brief: sha(run.goal || ''),
    task: json([def.instructions, def.outputs, def.forEach || null, renderRules(run.pipeline.rules || [])]),
  };
  if (s.notes?.length) parts.notes = json(s.notes);
  if (def.tool && !s.toolFallback) {
    // A script: it does not read the agent, its skills or a model.
    const script = path.resolve(P.root, def.tool); const lib = path.join(P.root, 'steps', 'lib');
    parts.tool = json([def.args || {}, fs.existsSync(script) ? hashFile(script) : MISSING, fs.existsSync(lib) ? treeHash(lib) : '']);
    return parts;
  }
  const agent = getAgent(s.agent);
  parts.agent = agent ? hashFile(path.join(P.agentsDir, `${agent.name}.md`)).slice(0, 16) : MISSING;
  parts.skills = json((agent?.skills || []).map((n) => [n, sha(skillText(n))]));
  // The account is left out: the same model gives the same work, whoever pays for it.
  const { provider, model, effort } = modelFor(run, s, def, agent);
  parts.model = json({ provider, model, effort });
  return parts;
}

const ID_FIELDS = ['id', 'scene', 'key', 'beat'];
const idsOf = (o) => (o && typeof o === 'object' ? [...ID_FIELDS.map((k) => o[k]), ...(Array.isArray(o.beats) ? o.beats : [])] : [])
  .filter((x) => ['string', 'number'].includes(typeof x)).map(String);
// Whole-video facts that change whenever any scene does, and say nothing about this one.
const WHOLE = new Set(['duration', 'timing_note', 'variety_check', 'notes', 'updated_at', 'generated_at', 'updatedAt', 'generatedAt']);

/** The part of a JSON input that concerns one item: lists of scenes, beats or words keep only the entries of this item. */
export function forItem(data, ids, top = true) {
  if (Array.isArray(data)) {
    const mine = data.filter((x) => idsOf(x).some((i) => ids.has(i)));
    return (mine.length ? mine : data).map((x) => forItem(x, ids, false));
  }
  if (data && typeof data === 'object') return Object.fromEntries(Object.entries(data).filter(([k]) => !top || !WHOLE.has(k)).map(([k, v]) => [k, forItem(v, ids, false)]));
  return data;
}

function strings(v, out = []) { if (typeof v === 'string') out.push(v); else if (v && typeof v === 'object') Object.values(v).forEach((x) => strings(x, out)); return out; }

/** Hashes of one input file: [its content, the project files it points to]. Only files that were there when the step that
 *  made it finished count (`known`). A file a later step downloads for it is that later step's work, not a change here. */
function fileHashes(runDir, file, known, ids) {
  if (!fs.existsSync(file)) return [MISSING, ''];
  const data = /\.json$/i.test(file) ? (readJson(file) ?? undefined) : undefined;
  const mine = ids && data !== undefined ? forItem(data, ids) : data;
  let refs = references(runDir, file).filter((r) => known.has(r));
  if (ids && data !== undefined) {
    const said = strings(mine);
    refs = refs.filter((r) => said.some((t) => t.endsWith(path.basename(r))));
  }
  return [mine !== undefined ? json(mine) : hashFile(file), refs.length ? json(refs.map((r) => [r, hashFile(path.join(runDir, r))])) : ''];
}

/** Hashes of the input files, by name. */
function inputParts(run, s, def, runDir, ids) {
  const parts = {};
  for (const n of def.needs) {
    const st = run.stages.find((x) => x.id === n); const src = run.pipeline.stages.find((x) => x.id === n);
    if (!st) continue;
    if (st.skipped) { parts[`in:${n}`] = 'skipped'; continue; }
    const dir = path.join(runDir, st.folder);
    const refs = (def.inputs || []).filter((r) => r.split('.')[0] === n);
    const outs = refs.map((r) => src?.outputs.find((o) => o.name === r.slice(n.length + 1))).filter(Boolean);
    let known = new Set();
    try { if (st.vers?.current) known = new Set(readVersion(runDir, n, st.vers.current).shared.map((f) => f.path)); } catch { /* no version kept */ }
    if (!outs.length) { parts[`in:${n}`] = treeHash(dir); continue; }
    for (const o of outs) {
      // An HTML output is the front page of a project, and items.json the list of a folder per item: both stand for the whole folder.
      const whole = /\.html?$/i.test(o.file) || !!src.forEach;
      if (whole) { parts[`in:${n}.${o.name}`] = treeHash(dir); continue; }
      const [content, refHash] = fileHashes(runDir, path.join(dir, o.file), known, ids);
      parts[`in:${n}.${o.name}`] = content;
      if (refHash) parts[`ref:${n}.${o.name}`] = refHash;
    }
  }
  return parts;
}

const keyOf = (parts) => json(Object.entries(parts).sort(([a], [b]) => (a < b ? -1 : 1)));

/** { key, parts } of a whole step, from what is on disk now. */
export function stageInputs(run, s, runDir) {
  const def = run.pipeline.stages.find((x) => x.id === s.id);
  const parts = { ...setupParts(run, s, def), ...inputParts(run, s, def, runDir) };
  return { key: keyOf(parts), parts };
}

/** { key, parts } of one item of a forEach step: only the item, its own notes, and its share of the other inputs. */
export function itemInputs(run, s, runDir, item, itemKey) {
  const def = run.pipeline.stages.find((x) => x.id === s.id);
  const ids = new Set([...idsOf(item), String(itemKey)]);
  const parts = { ...setupParts(run, s, def), ...inputParts(run, s, def, runDir, ids), item: json(item) };
  const mine = s.itemNotes?.[itemKey];
  if (mine?.length) parts.itemNotes = json(mine);
  return { key: keyOf(parts), parts };
}

/** The same inputs with other notes: a session that carries on and gets new notes on the way. */
export function withNotes(parts, notes) { const p = { ...parts }; if (notes?.length) p.notes = json(notes); return { key: keyOf(p), parts: p }; }

/** After a step finished: the project files it changed itself count as they are now, so its own work never makes it outdated. */
export function settleRefs(parts, now) {
  const p = Object.fromEntries(Object.entries(parts || {}).filter(([k]) => !k.startsWith('ref:')));
  for (const [k, v] of Object.entries(now)) if (k.startsWith('ref:')) p[k] = v;
  return { key: keyOf(p), parts: p };
}

const SAY = { brief: 'the brief', task: 'the step’s instructions', agent: 'the agent', skills: 'its skills', model: 'the model', notes: 'your notes', itemNotes: 'your notes', tool: 'the script', item: 'the item itself' };
/** What differs between two sets of parts, in plain words. With `inputsOnly`, only input files count. */
export function changes(before = {}, after = {}, { inputsOnly = false } = {}) {
  const names = [...new Set([...Object.keys(before), ...Object.keys(after)])].filter((k) => before[k] !== after[k] && (!inputsOnly || /^(in|ref):/.test(k)));
  return [...new Set(names.map((k) => SAY[k] || k.replace(/^(in|ref):/, '')))];
}
