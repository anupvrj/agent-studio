// Where the Studio's Claude plan sign-in lives, and whether the Studio may use it at all.
//   shared (default)  Claude Code's normal folder: the same sign-in, skills and settings as in the terminal.
//   separate          .studio/claude, a Claude Code folder of the Studio's own. Claude Code keeps a sign-in per
//                     CLAUDE_CONFIG_DIR, so signing in or out here leaves the terminal's sign-in alone.
//   stopped           the user turned Claude off in the Studio. Nothing is signed out.
// Every `claude` program that runs on the plan gets its environment from claudeEnv(). Nothing here reads a sign-in.
import fs from 'node:fs';
import path from 'node:path';
import { P, HttpError, readJson, writeJson, subscriptionEnv } from './util.js';

const FILE = path.join(P.studio, 'connections.json'); // beside what connections.js remembers, under claude-plan
const DIR = path.join(P.studio, 'claude');
const saved = () => readJson(FILE)?.['claude-plan'] || {};
const save = (o) => { const all = readJson(FILE) || {}; writeJson(FILE, { ...all, 'claude-plan': { ...all['claude-plan'], ...o } }); };

export const place = () => (saved().place === 'separate' ? 'separate' : 'shared');
export const stopped = () => saved().stopped === true;
export const setStopped = (v) => save({ stopped: v === true });
export function setPlace(p) {
  if (!['shared', 'separate'].includes(p)) throw new HttpError(400, 'place must be shared or separate.');
  // What was learnt about the other sign-in (ended, last worked) says nothing about this one.
  if (p !== place()) save({ place: p, stopped: false, expired: false, mark: null, lastWorkedAt: null });
}
/** The plan's own variables. */
export function planEnv() {
  if (place() === 'shared') return {};
  fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); fs.chmodSync(DIR, 0o700);
  return { CLAUDE_CONFIG_DIR: DIR };
}
export const claudeEnv = (extra = {}) => subscriptionEnv(extra, planEnv());

/** What a separate sign-in does not bring along, in plain words, for the question before the change. */
export function losses() {
  let skills = 0;
  try { skills = fs.readdirSync(P.userSkills).filter((f) => !f.startsWith('.')).length; } catch { /* none */ }
  return [
    'You sign in to Claude once more, only for Agent Studio.',
    `Your personal Claude Code skills${skills ? ` (${skills})` : ''}, plugins, settings and CLAUDE.md are not used here. Skills, agents and rules in the Studio's own folder keep working.`,
    'Connectors added in Claude Code, and the ElevenLabs and Figma sign-ins made through it, have to be connected again. Connectors from claude.ai may be missing until you check them under Apps.',
    'Unfinished Claude steps start again instead of continuing in their earlier session.',
  ];
}
