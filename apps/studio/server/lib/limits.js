// What one step of a run may do, worked out from the run and the settings. Passed to its session and its scripts.
import fs from 'node:fs';
import path from 'node:path';
import { P } from './util.js';
import { getAgent, allowedToolsFor } from './agents.js';
import * as vault from './vault.js';
import { directTools } from './apps.js';
import * as permissions from './permissions.js';
import * as approvals from './approvals.js';

const defOf = (run, s) => run.pipeline.stages.find((x) => x.id === s.id);
/** { test, askFirst, can, spendOk } for permissions.js. */
export function limitsFor(run, s) {
  const def = defOf(run, s);
  return { test: !!run.test || undefined, askFirst: def?.askFirst, can: def?.apps, spendOk: approvals.spendOk(s) };
}
const NAMES = { elevenlabs: 'ElevenLabs', heygen: 'HeyGen', figma: 'Figma', canva: 'Canva', higgsfield: 'Higgsfield', hyperframes: 'HyperFrames' };
const KEY_USE = { elevenlabs: /ELEVENLABS_API_KEY|appSecret\(\s*['"]elevenlabs|['"]secret['"],\s*['"]elevenlabs/, heygen: /HEYGEN_API_KEY|appSecret\(\s*['"]heygen|['"]secret['"],\s*['"]heygen/ };
/** Apps this step could spend credits in without the Studio seeing each call: a script that takes a saved key, or tools
 *  the agent has through the Claude account. [] when there are none. */
const LISTENS = /transcri/i; // turns a recording into text; everything else that costs makes something new
/** Is the text of a recording what this step is for? Then its paid tool is not just one of several ways. */
const writesDown = (def) => (def?.outputs || []).some((o) => /transcript|(^|\/)words\.json$/i.test(`${o.name} ${o.file}`));
export function creditApps(run, s) {
  const def = defOf(run, s);
  if (def?.tool && !s.toolFallback) {
    let code = ''; try { code = fs.readFileSync(path.resolve(P.root, def.tool), 'utf8'); } catch { return []; }
    return Object.keys(KEY_USE).filter((id) => vault.has(`key.${id}`) && KEY_USE[id].test(code)).map((id) => NAMES[id]);
  }
  const agent = getAgent(s.agent); const direct = agent && (agent.provider || 'claude') === 'claude' ? directTools(agent.apps) : []; if (!agent?.extraTools.length && !direct.length) return [];
  const names = [...allowedToolsFor(agent), ...direct].filter((n) => { const d = permissions.direct(n); return d?.app && permissions.within(def?.apps, d.app, d.tool, d); });
  // Asked only for what the step is there to make: voice, music, effects, pictures, or the text of a recording. A step that
  // merely could use a paid tool (research reading a video) is not held up for it: the tool stays switched off, and it works without.
  const wanted = names.filter((n) => writesDown(def) || !LISTENS.test(permissions.direct(n).tool));
  return permissions.directSpend(wanted).map((id) => NAMES[id] || id);
}

/** Would doing this step again cost credits again? Then it never repeats by itself after it was cut off. */
export function usesCredits(run, s) {
  if (run.test || s.spendOk === false) return false;
  try { return (defOf(run, s)?.outputs || []).some((o) => /^vo\.(wav|mp3)$/i.test(o.file)) || creditApps(run, s).length > 0; } catch { return true; }
}

/** What a yes may cost, as far as it can be known before: the letters of the script for a voice-over. Else it says that it is not known. */
export function creditAmount(run, s) {
  const def = defOf(run, s); const speaks = /voice|speech|\bvo\b/i.test(`${s.id} ${s.agent}`);
  for (const id of speaks ? def?.needs || [] : []) {
    const from = run.stages.find((x) => x.id === id); if (!from) continue;
    let l; try { l = JSON.parse(fs.readFileSync(path.join(P.projects, run.id, from.folder, 'beats.json'), 'utf8')); } catch { continue; }
    const n = (Array.isArray(l) ? l : l?.beats || []).reduce((a, b) => a + String(b.vo_text || b.vo || b.text || '').length, 0);
    if (n) return `The script has about ${n.toLocaleString('en-US')} letters. ElevenLabs usually takes about one credit a letter, and again for every new take.`;
  }
  return 'How many credits it takes can not be known before.';
}
