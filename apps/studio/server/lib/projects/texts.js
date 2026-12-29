// Reads what the agents write (script tables, hooks, storyboards, captions) into one shape, and changes one part of it
// without touching the rest. Agents do not all write the same columns, so everything here is found by name, not by place.
const plain = (t) => String(t ?? '').replace(/\*\*|__|`/g, '').replace(/<br\s*\/?>/gi, ' ').replace(/\s+/g, ' ').trim();
const unquote = (t) => { const x = plain(t); const m = /^["“']([^"“”]*)["”']\.?$/.exec(x); return (m ? m[1] : x).trim(); };
const same = (t) => plain(t).toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
export const words = (t) => plain(t).split(/\s+/).filter(Boolean).length;
const num = (x) => (x === '' || x == null || !Number.isFinite(Number(x)) ? null : Math.round(Number(x) * 1000) / 1000);
const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim());

/** Markdown tables: [{ head: [..], rows: [[..]], at: line of the head }]. */
export function tables(md) {
  const lines = String(md || '').split('\n'); const out = [];
  for (let i = 0; i < lines.length - 1; i += 1) {
    if (!/^\s*\|/.test(lines[i]) || !/^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1]) || !lines[i + 1].includes('-')) continue;
    const t = { head: cells(lines[i]), rows: [], at: i, lines: [] };
    let k = i + 2; for (; k < lines.length && /^\s*\|/.test(lines[k]); k += 1) { t.rows.push(cells(lines[k])); t.lines.push(k); }
    out.push(t); i = k - 1;
  }
  return out;
}
const col = (t, re) => t.head.findIndex((h) => re.test(plain(h)));
const SPOKEN = /voice|spoken|script|says|vo\b/i; const SCREEN = /on.?screen/i;

/** "0:05-0:08", "3.7-8.8 · SETUP", "0-5s" -> [start, end] */
export function timeRange(t) {
  const m = /(\d+(?::\d{1,2})?(?:\.\d+)?)\s*s?\s*(?:-|–|—|to)\s*(\d+(?::\d{1,2})?(?:\.\d+)?)/.exec(plain(t)); if (!m) return null;
  const sec = (x) => { const p = x.split(':').map(Number); return p.length === 2 ? p[0] * 60 + p[1] : p[0]; };
  return [sec(m[1]), sec(m[2])];
}

const beatList = (d) => (Array.isArray(d) ? d : Array.isArray(d?.beats) ? d.beats : []);
const textKey = (b) => ['vo_text', 'vo', 'text', 'voice', 'spoken'].find((k) => typeof b[k] === 'string');
export const beatId = (b, i) => String(b.id ?? (b.n != null ? `b${String(b.n).padStart(2, '0')}` : `b${String(i + 1).padStart(2, '0')}`));

/** The script as lines, from beats.json, else from the table in script.md. */
export function scriptLines(beats, md, { facts, sources } = {}) {
  const list = beatList(beats);
  const table = tables(md).find((t) => col(t, SPOKEN) >= 0 && t.rows.length > 1);
  const row = (text) => { if (!table) return null; const c = col(table, SPOKEN); const k = same(text); return table.rows.find((r) => same(r[c]) === k) || null; };
  const screenCol = table ? col(table, SCREEN) : -1;
  if (!list.length) {
    if (!table) return [];
    const v = col(table, SPOKEN); const t = col(table, /time/i);
    return table.rows.map((r, i) => { const at = timeRange(r[t >= 0 ? t : 0]); return { id: `b${String(i + 1).padStart(2, '0')}`, n: i + 1, text: unquote(r[v]), onScreen: screenCol >= 0 ? plain(r[screenCol]) : '', start: at?.[0] ?? null, end: at?.[1] ?? null, part: '', source: null }; });
  }
  const claims = new Map((facts?.facts || (Array.isArray(facts) ? facts : [])).map((f) => [String(f.id).toLowerCase(), f]));
  const srcs = new Map((sources?.sources || (Array.isArray(sources) ? sources : [])).filter((s) => s.id).map((s) => [String(s.id).toLowerCase(), s]));
  let clock = 0;
  return list.map((b, i) => {
    const text = plain(b[textKey(b)] || '');
    const start = num(b.start ?? b.start_seconds) ?? clock; const est = num(b.est_seconds ?? b.seconds ?? b.duration);
    const end = num(b.end ?? b.end_seconds) ?? (est != null ? Math.round((start + est) * 100) / 100 : null);
    if (end != null) clock = end;
    const ids = (Array.isArray(b.facts) ? b.facts : b.facts ? [b.facts] : []).map(String);
    const found = ids.map((id) => claims.get(id.toLowerCase())).filter(Boolean);
    const links = [...new Set(found.flatMap((f) => f.sources || []))].map((s) => { if (/^https?:/i.test(s)) return { title: s.replace(/^https?:\/\/(www\.)?/, '').split('/')[0], url: s }; const x = srcs.get(String(s).toLowerCase()); return x ? { title: x.title || x.publisher || x.id, url: x.url || null } : null; }).filter(Boolean);
    return {
      id: beatId(b, i), n: i + 1, text, onScreen: plain(b.on_screen_text ?? b.on_screen ?? b.onscreen ?? (screenCol >= 0 ? row(text)?.[screenCol] : '') ?? ''),
      start, end, part: plain(b.intent || b.part || ''), visual: plain(b.visual_idea || b.visual || ''),
      source: ids.length ? { ids, claims: found.map((f) => ({ id: f.id, text: plain(f.claim), status: f.status || null })), links } : null,
    };
  });
}

/** One line changed in both files. Returns { beats, md, where: [..files that changed..] }, or null when the line is not there. */
export function changeLine(beats, md, id, { text, onScreen }) {
  const lines = scriptLines(beats, md); const line = lines.find((l) => l.id === id); if (!line) return null;
  const where = []; const next = beats == null ? null : structuredClone(beats); const list = beatList(next);
  const clean = (t) => plain(t);
  if (list.length) {
    const b = list[line.n - 1]; const k = textKey(b) || 'vo_text';
    if (text !== undefined) { b[k] = clean(text); if (typeof b.words === 'number') b.words = words(text); }
    if (onScreen !== undefined) b[['on_screen_text', 'on_screen', 'onscreen'].find((x) => x in b) || 'on_screen_text'] = clean(onScreen);
    if (!Array.isArray(next) && typeof next.total_words === 'number') next.total_words = list.reduce((a, x) => a + words(x[textKey(x)] || ''), 0);
    where.push('beats.json');
  }
  let out = md;
  const t = tables(md).find((x) => col(x, SPOKEN) >= 0 && x.rows.length > 1);
  if (t) {
    const v = col(t, SPOKEN); const s = col(t, SCREEN);
    let r = t.rows.findIndex((x) => same(x[v]) === same(line.text));
    if (r < 0 && !list.length) r = line.n - 1;
    if (r >= 0) {
      const all = md.split('\n'); const row = [...t.rows[r]]; const safe = (x) => clean(x).replace(/(?<!\\)\|/g, '\\|');
      if (text !== undefined) row[v] = safe(text);
      if (onScreen !== undefined && s >= 0) row[s] = safe(onScreen);
      all[t.lines[r]] = `| ${row.join(' | ')} |`; out = all.join('\n'); where.push('script.md');
    }
  }
  return { beats: next, md: out, where, before: line };
}

const KINDS = [['question', /question|\?\s*$/i], ['shock', /shock|number|stat/i], ['contrast', /contrast|versus|\bvs\b/i], ['curiosity', /curio|loop|secret|gap/i], ['story', /story|confession/i], ['warning', /warn|mistake|stop/i]];
const kindOf = (label, text) => { const l = plain(label); if (l) return l.replace(/\((recommended|chosen|used)\)|:$|\*/gi, '').replace(/^\s*#\d+\s*/, '').trim(); return KINDS.find(([, re]) => re.test(text))?.[0] || ''; };

/** Hook options from hooks.md or script.md: [{ id, kind, text, onScreen, visual, why, score, recommended, chosen }]. */
export function hookOptions(md, first) {
  const text = String(md || ''); if (!text) return [];
  const heads = [...text.matchAll(/^#{1,4}\s+(.*)$/gm)].map((m) => ({ title: plain(m[1]), at: m.index, from: m.index + m[0].length, level: /^#+/.exec(m[0])[0].length }));
  const body = (i) => { const next = heads.slice(i + 1).find((h) => h.level <= heads[i].level); return text.slice(heads[i].from, next ? next.at : text.length); };
  const best = /recommend\w*[^\n]{0,40}?\b(?:idea|hook|option)?\s*\*{0,2}([A-J]|\d{1,2})\b/i.exec(text.replace(/\*\*/g, ''))?.[1];
  const out = [];
  const add = (o) => { const t = unquote(o.text); if (!t || out.some((x) => same(x.text) === same(t))) return; out.push({ id: String(o.id || out.length + 1), kind: kindOf(o.kind, t), text: t, onScreen: unquote(o.onScreen || ''), visual: plain(o.visual || ''), why: plain(o.why || ''), score: o.score ? plain(o.score) : null, recommended: !!o.recommended, chosen: false }); };
  // A table under "Hook options" or "Hook ideas".
  const i = heads.findIndex((h) => /hook (options|ideas)|\d+ hooks|ideas for/i.test(h.title));
  if (i >= 0) {
    const t = tables(body(i)).find((x) => col(x, /spoken|hook|line/i) >= 0);
    if (t) {
      const c = { id: col(t, /^(#|id|no\.?|option|idea)$/i), spoken: col(t, /spoken|line/i) >= 0 ? col(t, /spoken|line/i) : t.head.findIndex((h) => /^hook/i.test(plain(h)) && !/score/i.test(h)), kind: col(t, /formula|style|type|kind|pattern/i), screen: col(t, SCREEN), visual: col(t, /visual|frame/i), why: col(t, /why/i), score: col(t, /score/i) };
      const get = (r, k) => (c[k] >= 0 ? r[c[k]] : '');
      for (const r of t.rows) add({ id: plain(get(r, 'id')) || undefined, kind: get(r, 'kind'), text: get(r, 'spoken'), onScreen: get(r, 'screen'), visual: get(r, 'visual'), why: get(r, 'why'), score: get(r, 'score'), recommended: /recommended|chosen/i.test(r.join(' ')) || (best && plain(get(r, 'id')) === best) });
    }
  }
  // One heading for each hook, with a list of facts under it.
  if (!out.length) for (const [k, h] of heads.entries()) {
    const m = /^(?:hook|idea|option)\s+([A-J]|\d{1,2})\b\s*(\(recommended\))?\s*[:.-]?\s*(.*)$/i.exec(h.title); if (!m) continue;
    const b = body(k); const get = (re) => new RegExp(`^\\s*[-*]\\s*\\**(?:${re})[^:\\n]*:\\**\\s*(.+)$`, 'im').exec(b)?.[1] || '';
    add({ id: m[1], kind: m[3], text: get('spoken|line|hook'), onScreen: get('on.?screen'), visual: get('opening visual|first frame|visual'), why: get('why'), score: get('score'), recommended: !!m[2] || m[1] === best });
  }
  if (first) { const f = same(first); for (const o of out) { const t = same(o.text); o.chosen = !!t && (f === t || f.startsWith(t) || t.startsWith(f)); } const got = out.filter((o) => o.chosen); if (got.length > 1) got.slice(1).forEach((o) => { o.chosen = false; }); }
  return out;
}

const first = (o, keys) => { for (const k of keys) { const v = o[k]; if (typeof v === 'string' && v.trim()) return plain(v); if (Array.isArray(v) && typeof v[0] === 'string') return plain(v[0]); if (v && typeof v === 'object' && typeof v.text === 'string') return plain(v.text); } return ''; };
const pictures = (s) => ['still', 'key_frame', 'board_frames', 'key_frames', 'frame', 'look_frame', 'image', 'thumbnail'].flatMap((k) => (Array.isArray(s[k]) ? s[k] : s[k] ? [s[k]] : [])).map((x) => (typeof x === 'string' ? x : x?.file)).filter((x) => /\.(png|jpe?g|webp)$/i.test(x || ''));
export const sceneList = (d) => (Array.isArray(d) ? d : Array.isArray(d?.scenes) ? d.scenes : []);
export const sceneId = (s, i) => String(s.id ?? s.scene ?? `s${String(i + 1).padStart(2, '0')}`);

/** storyboard.json as scenes: { id, n, title, start, end, seconds, voice, beats, pictures (paths as written) }. */
export function scenes(board) {
  let clock = 0;
  return sceneList(board).map((s, i) => {
    const start = num(s.start) ?? clock; const secs = num(s.duration ?? s.dur ?? s.seconds) ?? (num(s.end) != null ? num(s.end) - start : null);
    const end = num(s.end) ?? (secs != null ? start + secs : null); if (end != null) clock = end;
    const line = (x) => String(x || '').split(/[.\n]/)[0];
    // A brief that starts with a file ("… (assets/photos/x.jpg") is a note for the agent, not a title.
    const told = line(first(s, ['what', 'shows', 'brief'])); const short = first(s, ['main', 'name', 'layout', 'template']).replace(/ \(custom\)$/, (x) => (/^[a-z0-9]+(-[a-z0-9]+)+ \(/.test(s.main || '') ? x : ''));
    // A note between agents ("Split out of s02 because b02 runs 6") or a template's name ("photo-hook") is no title either: then the words said in it are.
    const inner = (x) => /\b[bs]\d{2}[a-z]?\b/.test(x) || /^[a-z0-9]+(?:[-+][a-z0-9]+)+$/i.test(x); const said = first(s, ['vo', 'vo_text', 'voice', 'voice_in_scene', 'spoken']);
    const title = [first(s, ['title', 'on_screen_text', 'headline'])].find((x) => x && !inner(x)) || (inner(told || short) ? said.split(/(?<=[.!?])\s/)[0] || `Scene ${i + 1}` : '') || (/\w\/[\w.-]+/.test(told) && short ? short : told) || short;
    return { id: sceneId(s, i), n: i + 1, title: title.length > 90 ? `${title.slice(0, 89)}…` : title, what: first(s, ['what', 'shows', 'brief', 'layout']).slice(0, 400), start: num(start), end: num(end), seconds: secs != null ? Math.round(secs * 10) / 10 : null,
      voice: first(s, ['vo', 'vo_text', 'voice', 'voice_in_scene', 'spoken']), beats: [s.beats ?? s.beat ?? []].flat().map(String), template: typeof s.template === 'string' ? s.template : null, pictures: pictures(s) };
  });
}

/** Where one heading's text is: the lines after it up to the next heading or bold label. */
function section(md, re) {
  const lines = String(md || '').split('\n');
  const isHead = (l) => /^#{2,4}\s+\S/.test(l) || /^\*\*[^*]{2,60}\*\*:?\s*$/.test(l.trim());
  const name = (l) => plain(l.replace(/^#+\s*/, '')).replace(/:$/, '');
  for (let i = 0; i < lines.length; i += 1) {
    if (!isHead(lines[i]) || !re.test(name(lines[i]))) continue;
    let k = i + 1; while (k < lines.length && !isHead(lines[k])) k += 1;
    if (lines.slice(i + 1, k).join('').trim()) return { from: i + 1, to: k, text: lines.slice(i + 1, k).join('\n').trim() };
  }
  return null;
}
const TAGS = /^\s*(#[\p{L}\p{N}_]+\s*){1,40}$/u;
const CAPTION = [/^caption\b/i, /^instagram reel( caption)?$/i, /caption/i];
const findCaption = (md) => { for (const re of CAPTION) { const s = section(md, re); if (s) return s; } return null; };
export function captionOf(md, zoho) {
  const s = findCaption(md); const ch = (zoho?.channels || []).find((c) => /insta/i.test(`${c.name} ${c.type}`)) || zoho?.channels?.[0];
  const raw = s?.text || ch?.text || ''; if (!raw) return null;
  const lines = raw.split('\n').filter((l) => !/^---+$/.test(l.trim())); const tags = lines.filter((l) => TAGS.test(l)).join(' ').match(/#[\p{L}\p{N}_]+/gu) || [];
  return { text: lines.filter((l) => !TAGS.test(l)).join('\n').trim(), hashtags: tags, firstComment: section(md, /^first comment/i)?.text || ch?.first_comment || '', altText: section(md, /^alt text/i)?.text || '', schedule: ch?.schedule || null };
}
/** The caption changed in both files. Other text in caption.md stays as it is. */
export function changeCaption(md, zoho, { text, hashtags }) {
  const old = captionOf(md, zoho) || { text: '', hashtags: [] };
  const tags = (hashtags ?? old.hashtags).map((t) => `#${String(t).replace(/^#+/, '').replace(/[^\p{L}\p{N}_]/gu, '')}`).filter((t) => t.length > 1);
  const full = [String(text ?? old.text).trim(), tags.join(' ')].filter(Boolean).join('\n\n');
  const s = findCaption(md); let out = md;
  if (s) { const l = md.split('\n'); l.splice(s.from, s.to - s.from, '', ...full.split('\n'), ''); out = l.join('\n'); } else if (md != null) out = `${md.trimEnd()}\n\n## Caption\n\n${full}\n`;
  let z = zoho;
  if (zoho?.channels?.length) { z = structuredClone(zoho); const before = [old.text, old.hashtags.join(' ')].filter(Boolean).join('\n\n'); for (const c of z.channels) if (same(c.text) === same(before) || /insta/i.test(`${c.name} ${c.type}`)) c.text = full; }
  return { md: out, zoho: z, caption: { text: String(text ?? old.text).trim(), hashtags: tags } };
}
