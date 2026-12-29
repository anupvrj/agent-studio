// The Studio's settings, in .studio/prefs.json beside the choices it already remembered there (the voice budget).
// Only what differs from the defaults is written.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { P, HttpError, readJson, writeJson } from './util.js';
import { parseRef } from './refs.js';
import * as workspaces from './workspaces.js';

const FILE = path.join(P.studio, 'prefs.json');
export const PERMISSIONS = {
  read: { label: 'Read connected files and emails', default: 'allow' },
  draft: { label: 'Create files and drafts', default: 'allow' },
  send: { label: 'Send emails and messages', default: 'ask', noAllow: 'Emails and messages always wait for your OK, so "send" can be "ask" or "never".' },
  publish: { label: 'Publish posts', default: 'ask' },
  spend: { label: 'Use paid credits', default: 'ask' },
};
/** What a new project starts with. checkpoints: null = where the workflow stops; else only after these steps. */
export const NEW_PROJECT = { seconds: 90, shape: '9:16', mode: 'ask', checkpoints: null };
const STEPS = ['brief', 'script', 'storyboard', 'audio', 'video', 'deliver']; const SECONDS = [15, 180];
/** What to tell the user about. browser: also as a message of the system, from a Studio page that is open. */
export const NOTIFY = { turn: true, failed: true, finished: false, browser: false };
/** Where copies of finished reels go. A Studio made for tests never touches the user's own Movies folder. */
export const REELS_DIR = process.env.STUDIO_VAULT_NO_KEYCHAIN ? path.join(P.root, 'Finished reels') : path.join(os.homedir(), process.platform === 'darwin' ? 'Movies' : 'Videos', 'Agent Studio');
/** Zernio: how "Post this reel" starts, and whether agents may read the numbers. `off`: channels that are not ticked at first.
 *  There is no setting that lets an agent post, and a request for one is refused. */
export const ZERNIO = { off: [], captionFromScript: true, hashtags: true, firstComment: false, defaultTime: 'now', agentsRead: true };
/** The user's own folders that agents may read and never change. music: beds for the sound step. brand: logos, fonts, product pictures. */
export const FOLDERS = ['music', 'brand'];
const LEVELS = ['allow', 'ask', 'never'];
/** STUDIO_MEMORY_GB: another amount than this computer has. The tests set it, so they do the same on every computer. */
export const memoryGb = () => Number(process.env.STUDIO_MEMORY_GB) || Math.round(os.totalmem() / 1024 ** 3);
/** One agent per 8 GB of memory, so the computer stays fast. */
export const suggestedAgents = (gb = memoryGb()) => Math.max(1, Math.min(6, Math.floor(gb / 8)));

const raw = () => readJson(FILE) || {};
/** What each workspace has of its own: what new projects start with, how posting starts. The rest is one for all. */
const ownOf = (s) => (workspaces.current() === workspaces.FIRST ? { newProjects: s.newProjects, zernio: s.zernio } : workspaces.prefs());
/** { permissions, monthlyPaidUsd (null = no limit), plansFirst, concurrency, chatRef, voiceBudget } */
export function get() {
  const s = raw(); const mine = ownOf(s);
  const permissions = Object.fromEntries(Object.entries(PERMISSIONS).map(([k, p]) => [k, LEVELS.includes(s.permissions?.[k]) && !(p.noAllow && s.permissions[k] === 'allow') ? s.permissions[k] : p.default]));
  return {
    permissions, monthlyPaidUsd: s.monthlyPaidUsd === null ? null : Number.isFinite(s.monthlyPaidUsd) ? s.monthlyPaidUsd : 5,
    newProjects: { ...NEW_PROJECT, ...mine.newProjects }, notifications: { ...NOTIFY, ...s.notifications },
    plansFirst: s.plansFirst !== false, concurrency: s.concurrency || suggestedAgents(), chatRef: s.chatRef || 'claude-plan/inherit', voiceBudget: s.voiceBudget ?? null,
    permissionsChosen: !!s.permissions, setupDone: !!s.setupDone, reelsDir: s.reelsDir || null, zernio: { ...ZERNIO, ...mine.zernio },
    voice: s.voice?.id ? { id: s.voice.id, name: s.voice.name || '' } : null, folders: Object.fromEntries(FOLDERS.map((k) => [k, s.folders?.[k] || null])),
  };
}
/** Change some settings. Anything not named stays; a wrong value changes nothing. */
export function set(input = {}) {
  const s = raw(); const mine = { ...ownOf(s) }; const bad = (m) => { throw new HttpError(400, m); };
  const number = (v, name, min, max) => { const n = typeof v === 'string' && v.trim() === '' ? NaN : Number(v); if (v === null || typeof v === 'boolean' || !Number.isFinite(n) || n < min || n > max) bad(`${name} must be a number from ${min} to ${max}.`); return n; };
  for (const [k, v] of Object.entries(input.permissions || {})) {
    const p = Object.hasOwn(PERMISSIONS, k) && PERMISSIONS[k];
    if (!p) bad(`There is no permission called "${k}".`);
    if (!LEVELS.includes(v)) bad(`"${k}" must be allow, ask or never.`);
    if (p.noAllow && v === 'allow') bad(p.noAllow);
    s.permissions = { ...s.permissions, [k]: v };
  }
  if ('monthlyPaidUsd' in input) s.monthlyPaidUsd = input.monthlyPaidUsd === null ? null : number(input.monthlyPaidUsd, 'The monthly limit', 0, 10000);
  if ('plansFirst' in input) { if (typeof input.plansFirst !== 'boolean') bad('plansFirst must be true or false.'); s.plansFirst = input.plansFirst; }
  if ('concurrency' in input) { if (input.concurrency === null) delete s.concurrency; else s.concurrency = Math.round(number(input.concurrency, 'Agents at the same time', 1, 12)); }
  if ('chatRef' in input) {
    const r = parseRef(input.chatRef);
    if (!r || !['claude', 'openai'].includes(r.provider)) bad('The chat can run on Claude or Codex.');
    s.chatRef = r.ref;
  }
  if ('newProjects' in input) {
    const n = input.newProjects; if (!n || typeof n !== 'object' || Array.isArray(n)) bad('newProjects must be a list of settings.'); const to = { ...mine.newProjects };
    for (const [k, v] of Object.entries(n)) {
      if (k === 'seconds') to.seconds = Math.round(number(v, 'The length', ...SECONDS));
      else if (k === 'shape') { if (v !== '9:16') bad('Only vertical 9:16 is possible today. The templates are made for it.'); to.shape = v; }
      else if (k === 'mode') { if (!['ask', 'auto'].includes(v)) bad('mode must be ask or auto.'); to.mode = v; }
      else if (k === 'checkpoints') { if (v !== null && !(Array.isArray(v) && v.every((x) => STEPS.includes(x)))) bad(`Checkpoints can be after: ${STEPS.join(', ')}.`); to.checkpoints = v && STEPS.filter((x) => v.includes(x)); }
      else bad(`There is no setting called "${k}" for new projects.`);
    }
    mine.newProjects = to;
  }
  if ('notifications' in input) {
    const n = input.notifications; if (!n || typeof n !== 'object') bad('notifications must be a list of switches.');
    for (const [k, v] of Object.entries(n)) { if (!Object.hasOwn(NOTIFY, k)) bad(`There is no message called "${k}".`); if (typeof v !== 'boolean') bad(`"${k}" must be true or false.`); }
    s.notifications = { ...s.notifications, ...n };
  }
  if ('reelsDir' in input) {
    const v = String(input.reelsDir || '').trim(); const dir = v && path.resolve(v.replace(/^~(?=\/|$)/, os.homedir()));
    if (!v || dir === REELS_DIR) delete s.reelsDir;
    else {
      if (!/^(~|\/|[a-z]:\\)/i.test(v)) bad('Write the whole path of the folder, for example ~/Movies/Agent Studio.');
      if (dir === os.homedir() || dir === path.parse(dir).root) bad('Choose a folder of its own for the reels, not the whole disk or home folder.');
      if (dir === P.root || dir.startsWith(P.root + path.sep)) bad("Choose a folder outside the Studio's own files.");
      try { fs.mkdirSync(dir, { recursive: true }); fs.accessSync(dir, fs.constants.W_OK); } catch { bad('The Studio can not write in this folder. Choose another one.'); }
      s.reelsDir = dir;
    }
  }
  if ('voice' in input) { // the ElevenLabs voice of every voice-over; null = not chosen
    const v = input.voice;
    if (v === null) delete s.voice;
    else {
      if (!v || typeof v !== 'object' || !/^[A-Za-z0-9]{10,64}$/.test(String(v.id || ''))) bad('That is not an ElevenLabs voice ID.');
      s.voice = { id: v.id, name: String(v.name || '').replace(/\s+/g, ' ').trim().slice(0, 80) };
    }
  }
  if ('folders' in input) {
    const n = input.folders; if (!n || typeof n !== 'object' || Array.isArray(n)) bad('folders must be a list of folders.'); const to = { ...s.folders };
    for (const [k, given] of Object.entries(n)) {
      if (!FOLDERS.includes(k)) bad(`There is no folder called "${k}".`);
      const v = String(given || '').trim(); if (!v) { delete to[k]; continue; }
      if (!/^(~|\/|[a-z]:\\)/i.test(v)) bad('Write the whole path of the folder, for example ~/Music/For videos.');
      let dir = path.resolve(v.replace(/^~(?=\/|$)/, os.homedir()));
      try { dir = fs.realpathSync(dir); if (!fs.statSync(dir).isDirectory()) throw new Error('a file'); } catch { bad('There is no folder at that path.'); }
      // Agents read the whole folder, so it can not hold everything on the computer or the Studio's own keys.
      const home = fs.realpathSync(os.homedir()); const root = fs.realpathSync(P.root); const holds = (d) => d === dir || d.startsWith(dir.endsWith(path.sep) ? dir : dir + path.sep);
      if (holds(home)) bad('Choose one folder, not the whole disk or home folder.');
      if (holds(root) || dir.startsWith(root + path.sep)) bad("Choose a folder outside the Studio's own files.");
      if (path.relative(home, dir).split(path.sep)[0].startsWith('.') && dir.startsWith(home + path.sep)) bad('Hidden folders can hold keys. Choose another one.');
      to[k] = dir;
    }
    s.folders = to;
  }
  if ('zernio' in input) {
    const n = input.zernio; if (!n || typeof n !== 'object' || Array.isArray(n)) bad('zernio must be a list of settings.'); const to = { ...mine.zernio };
    for (const [k, v] of Object.entries(n)) {
      if (k === 'agentsPost') bad('Agents can not post or schedule. Only you can, with the Post button.');
      if (!Object.hasOwn(ZERNIO, k)) bad(`There is no Zernio setting called "${k}".`);
      if (k === 'off' ? !(Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === 'string' && /^[\w-]{1,80}$/.test(x))) : k === 'defaultTime' ? !['now', 'ask'].includes(v) : typeof v !== 'boolean') bad(`"${k}" has a value the Studio does not know.`);
      to[k] = k === 'off' ? [...new Set(v)] : v;
    }
    mine.zernio = to;
  }
  if ('setupDone' in input) s.setupDone = input.setupDone === true;
  if ('voiceBudget' in input) { if (input.voiceBudget === null) delete s.voiceBudget; else s.voiceBudget = number(input.voiceBudget, 'The voice budget', 0, 10_000_000); }
  if (workspaces.current() === workspaces.FIRST) { for (const k of ['newProjects', 'zernio']) if (mine[k]) s[k] = mine[k]; } else if ('newProjects' in input || 'zernio' in input) workspaces.keepPrefs({ newProjects: mine.newProjects, zernio: mine.zernio });
  writeJson(FILE, s);
  return get();
}
