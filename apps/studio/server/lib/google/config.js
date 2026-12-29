// Google: which services exist, what each access level allows, the scopes it needs, and the Studio's saved choices.
// The choices (no secrets) live in .studio/google.json, and for each further workspace in .studio/google.<workspace>.json. Keys and tokens live only in the vault (auth.js).
import path from 'node:path';
import { P, HttpError, readJson, writeJson } from '../util.js';
import * as workspaces from '../workspaces.js';

export const CHOICES_FILE = path.join(P.studio, 'google.json');
const fileNow = () => path.join(P.studio, `${workspaces.own('google')}.json`);
const S = 'https://www.googleapis.com/auth/';
/** Asked at every sign-in, only to show which account is connected. */
export const IDENTITY = ['openid', 'email'];

// Levels are ordered: a tool that needs "read" also works at the level after it.
// kind is Google's own class for the scope: none, open (non-sensitive), sensitive or restricted.
export const SERVICES = [
  { id: 'gmail', name: 'Gmail', api: 'gmail.googleapis.com', levels: [
    { id: 'read', label: 'Read', scopes: [`${S}gmail.readonly`], kind: 'restricted', allows: 'Search and read email, and list labels.', cannot: 'Write, send, label or delete anything.' },
    // Google has no scope for drafts only: gmail.compose could also send, so the Studio has no tool that sends.
    { id: 'draft', label: 'Read and draft', scopes: [`${S}gmail.readonly`, `${S}gmail.compose`], kind: 'restricted', allows: 'Also save drafts and replies in your Gmail.', cannot: 'Agents get no tool to send, label or delete. Only you can send a draft.' },
  ] },
  { id: 'drive', name: 'Drive', api: 'drive.googleapis.com', levels: [
    // drive.file would only show files the Studio made, so finding your own files needs drive.readonly.
    { id: 'read', label: 'Read', scopes: [`${S}drive.readonly`], kind: 'restricted', allows: 'Find and read your files, and copy one into a project.', cannot: 'Change, add, share or delete files.' },
    { id: 'save', label: 'Read and save files', scopes: [`${S}drive.readonly`, `${S}drive.file`], kind: 'restricted', allows: 'Also save new files in the folder you chose.', cannot: 'Change your other files, share or delete. People you already share that folder with will see new files.' },
  ] },
  { id: 'calendar', name: 'Calendar', api: 'calendar-json.googleapis.com', levels: [
    { id: 'read', label: 'Read', scopes: [`${S}calendar.events.owned.readonly`], kind: 'sensitive', allows: 'See the events in your main calendar.', cannot: 'Add or change events, or see calendars other people own.' },
    { id: 'add', label: 'Add events', scopes: [`${S}calendar.events.owned`], kind: 'sensitive', allows: 'Also add events to your main calendar.', cannot: 'Invite people. Agents get no tool to change or delete events.' },
  ] },
  { id: 'sheets', name: 'Sheets', api: 'sheets.googleapis.com', levels: [
    { id: 'read', label: 'Read', scopes: [`${S}spreadsheets.readonly`], kind: 'sensitive', allows: 'Read rows from your sheets.', cannot: 'Change anything.' },
    { id: 'write', label: 'Read and write', scopes: [`${S}spreadsheets`], kind: 'sensitive', allows: 'Also add rows at the end of a sheet.', cannot: 'Agents get no tool to change or delete rows that are there.' },
  ] },
  { id: 'youtube', name: 'YouTube', api: null, levels: [
    { id: 'prepare', label: 'Prepare uploads', scopes: [], kind: 'none', allows: 'Save a title, description and video file as a draft in the project.', cannot: 'Upload or publish. Nothing is sent to YouTube.' },
  ] },
];
export const service = (id) => {
  const s = SERVICES.find((x) => x.id === id);
  if (!s) throw new HttpError(400, `Unknown Google service: ${String(id).slice(0, 40)}`);
  return s;
};

/** Google's addresses. Tests may point them at a server on this computer, and only when the test flag is set. */
export function endpoints() {
  const t = process.env.STUDIO_GOOGLE_TEST === '1' ? process.env.STUDIO_GOOGLE_TEST_BASE : '';
  if (t) {
    if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(t)) throw new Error('STUDIO_GOOGLE_TEST_BASE must be http://127.0.0.1:<port>');
    return { auth: `${t}/o/oauth2/v2/auth`, token: `${t}/token`, revoke: `${t}/revoke`, gmail: `${t}/gmail/v1/users/me`, drive: `${t}/drive/v3`, upload: `${t}/upload/drive/v3`, calendar: `${t}/calendar/v3`, sheets: `${t}/v4/spreadsheets` };
  }
  return {
    auth: 'https://accounts.google.com/o/oauth2/v2/auth', token: 'https://oauth2.googleapis.com/token', revoke: 'https://oauth2.googleapis.com/revoke',
    gmail: 'https://gmail.googleapis.com/gmail/v1/users/me', drive: 'https://www.googleapis.com/drive/v3', upload: 'https://www.googleapis.com/upload/drive/v3',
    calendar: 'https://www.googleapis.com/calendar/v3', sheets: 'https://sheets.googleapis.com/v4/spreadsheets',
  };
}

// ---------- the saved choices ----------
/** { levels: {gmail:'off'|…}, driveFolder: {id,name,made}|null }; made = the Studio created it. Everything is off until the user turns it on. */
export function choices() {
  const c = readJson(fileNow(), {}) || {};
  const levels = Object.fromEntries(SERVICES.map((s) => [s.id, s.levels.some((l) => l.id === c.levels?.[s.id]) ? c.levels[s.id] : 'off']));
  return { levels, driveFolder: c.driveFolder?.name ? c.driveFolder : null };
}
export function setLevels(input) {
  const c = choices();
  for (const [id, level] of Object.entries(input || {})) {
    const s = service(id);
    if (level !== 'off' && !s.levels.some((l) => l.id === level)) throw new HttpError(400, `${s.name} can be: off, ${s.levels.map((l) => l.id).join(', ')}.`);
    c.levels[id] = level;
  }
  writeJson(fileNow(), c);
  return c;
}
export function setDriveFolder(f) {
  const c = choices();
  if (f === null) c.driveFolder = null;
  else {
    const name = String(f?.name || '').trim();
    if (!name || name.length > 100) throw new HttpError(400, 'Give the Drive folder a name.');
    if (f.id != null && !/^[\w-]{1,200}$/.test(String(f.id))) throw new HttpError(400, 'That is not a Drive folder id.');
    c.driveFolder = { id: f.id || null, name, ...(f.made ? { made: true } : {}) };
  }
  writeJson(fileNow(), c);
  return c;
}

const levelOf = (id, levels) => service(id).levels.find((l) => l.id === levels[id]);
/** True when the service is on at this level or a higher one. Read fresh each time, so "off" works at once. */
export function allows(id, need) {
  const s = service(id); const has = s.levels.findIndex((l) => l.id === choices().levels[id]);
  return has >= 0 && has >= s.levels.findIndex((l) => l.id === need);
}
/** Google does not support adding scopes later for desktop apps, so each sign-in asks for everything that is on. */
export function wantedScopes(levels = choices().levels) {
  return [...new Set([...IDENTITY, ...SERVICES.flatMap((s) => levelOf(s.id, levels)?.scopes || [])])];
}
export const scopesFor = (id, levels = choices().levels) => levelOf(id, levels)?.scopes || [];
