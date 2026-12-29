// Settings: what agents may do, the monthly limit for paid models, and how many agents work at once.
import fs from 'node:fs';
import os from 'node:os';
import { P, HttpError } from '../lib/util.js';
import * as vault from '../lib/vault.js';
import * as settings from '../lib/settings.js';
import { LIMITS, OTHER } from '../lib/permissions.js';
import { openInFinder, reelsDir, reelsRoot, shownPath } from '../lib/projects/reels.js';
import { paidThisMonth } from '../lib/ledger.js';

const view = () => {
  const paid = paidThisMonth(); const now = settings.get();
  return { ...now, foldersShown: Object.fromEntries(Object.entries(now.folders).map(([k, dir]) => [k, dir && dir.replace(`${os.homedir()}/`, '~/')])), permissionInfo: Object.fromEntries(Object.entries(settings.PERMISSIONS).map(([k, p]) => [k, { label: p.label, choices: p.noAllow ? ['ask', 'never'] : ['allow', 'ask', 'never'], note: p.noAllow || null, limits: LIMITS[k] }])), permissionOther: OTHER,
    reelsPath: reelsDir(), reelsShown: shownPath(reelsDir()), reelsRoot: reelsRoot(),
    memoryGb: settings.memoryGb(), suggestedAgents: settings.suggestedAgents(), paidThisMonthUsd: Math.round(paid.usd * 10000) / 10000, paidUnknown: paid.unknown };
};
const LANGUAGE = new Intl.DisplayNames(['en'], { type: 'language', fallback: 'none' });
const languageOf = (code) => { try { return LANGUAGE.of(code) || code; } catch { return code; } };
/** "Male, Indian, English" from what ElevenLabs knows about a voice. */
export const about = (l = {}) => [l?.gender, l?.accent, l?.language && languageOf(l.language)].filter(Boolean).map((x) => String(x).replace(/[_-]+/g, ' ')).map((x) => x[0].toUpperCase() + x.slice(1)).join(', ');
/** The voices of the user's ElevenLabs account. Listing them is free. */
async function voices() {
  const key = vault.secret('elevenlabs');
  if (!key) throw new HttpError(409, 'Connect ElevenLabs with an API key to see your voices.');
  const list = []; let next = '';
  for (let page = 0; page < 5; page += 1) {
    const r = await fetch(`https://api.elevenlabs.io/v2/voices?page_size=100${next && `&next_page_token=${encodeURIComponent(next)}`}`, { headers: { 'xi-api-key': key }, signal: AbortSignal.timeout(15000) }).catch(() => ({ ok: false, status: 0 }));
    if (!r.ok) throw new HttpError(502, [401, 403].includes(r.status) ? 'ElevenLabs did not let this key read your voices. Give the key access to Voices, or paste a voice ID.' : 'ElevenLabs did not answer. Try again in a moment.');
    const d = await r.json(); list.push(...(d.voices || [])); next = d.has_more ? d.next_page_token || '' : ''; if (!next) break;
  }
  // The user's own voices first: cloned and designed ones, then those that come with the account.
  const own = (v) => ['cloned', 'professional', 'generated'].includes(v.category);
  return { voices: list.map((v) => ({ id: v.voice_id, name: v.name, own: own(v), about: about(v.labels), preview: /^https:\/\//.test(v.preview_url || '') ? v.preview_url : null })).sort((a, b) => b.own - a.own), chosen: settings.get().voice };
}

export default function (route) {
  route('GET', '/api/voices', voices);
  route('GET', '/api/settings', view);
  route('PUT', '/api/settings', ({ body }) => { settings.set(body); return view(); });
  /** Shows the folder with all files in Finder. STUDIO_OPEN_BIN names another program (tests). */
  route('POST', '/api/settings/open-folder', async () => { await openInFinder(P.root); return { ok: true, path: P.root }; });
  /** The folder with the finished reels. */
  route('POST', '/api/settings/open-reels', async () => { const dir = reelsDir(); fs.mkdirSync(dir, { recursive: true }); await openInFinder(dir); return { ok: true, path: dir }; });
}
