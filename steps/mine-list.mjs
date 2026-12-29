// Template miner, step 1 (tool step, no AI): turn the run's input into items.json, one item per reel to mine.
// Input: reel URLs (Instagram, YouTube, TikTok) and/or local video file paths, one per line, or the path of a
// text file that lists them. A reel already in library/mined/index.json is never mined twice.
// Studio env: RUN_DIR (reads 00-brief/brief.md), STAGE_DIR. CLI: node steps/mine-list.mjs --out DIR <url|file|list.txt>...
// Exit 3 = nothing new to mine.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SUITE_ROOT || path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MINED = path.join(ROOT, 'library', 'mined');
const argv = process.argv.slice(2);
const oi = argv.indexOf('--out');
const OUT = path.resolve(oi >= 0 ? argv[oi + 1] : process.env.STAGE_DIR || '.');
const cliArgs = argv.filter((a, i) => a !== '--out' && i !== oi + 1);
const URL_RE = /https?:\/\/(?:www\.)?(?:instagram\.com|youtube\.com|youtu\.be|tiktok\.com)\/[^\s)\]>"']+/g;
const VIDEO = /\.(mp4|mov|webm|mkv|m4v)$/i;
const readJson = (p, d = null) => { try { return JSON.parse(fs.readFileSync(p, 'utf8')); } catch { return d; } };
const write = (p, d) => fs.writeFileSync(p, typeof d === 'string' ? d : JSON.stringify(d, null, 1));
const resolveFile = (p) => { const x = p.replace(/^~(?=\/)/, process.env.HOME); return path.isAbsolute(x) ? x : path.resolve(ROOT, x); };

let text = cliArgs.join('\n');
if (!text && process.env.RUN_DIR) text = fs.readFileSync(path.join(process.env.RUN_DIR, '00-brief', 'brief.md'), 'utf8');
const tokens = [];
const collect = (t) => {
  for (const m of t.match(URL_RE) || []) tokens.push(m);
  for (const line of t.split(/\r?\n/)) {
    for (const w of line.trim().split(/\s+/)) {
      if (!w || /^https?:/.test(w)) continue;
      const f = resolveFile(w.replace(/^["'`]|["'`,]$/g, ''));
      if (!fs.existsSync(f) || !fs.statSync(f).isFile()) continue;
      if (VIDEO.test(f)) tokens.push(f);
      else if (/\.(txt|md|csv)$/i.test(f) && f !== path.join(process.env.RUN_DIR || '-', '00-brief', 'brief.md')) collect(fs.readFileSync(f, 'utf8'));
    }
  }
};
collect(text);

// Key = the platform's reel id (URL, or the yt-dlp info.json next to a local file), else a hash of the file.
function keyOf(src) {
  if (/^https?:/.test(src)) {
    const m = src.match(/(?:reels?|p|shorts|video)\/([\w-]{6,})/) || src.match(/[?&]v=([\w-]{6,})/) || src.match(/youtu\.be\/([\w-]{6,})/);
    return { key: m ? m[1] : crypto.createHash('sha1').update(src).digest('hex').slice(0, 11), info: null };
  }
  const infoPath = src.replace(VIDEO, '.info.json');
  const info = readJson(infoPath);
  if (info?.id) return { key: info.id, info: infoPath };
  const h = crypto.createHash('sha1');
  const fd = fs.openSync(src, 'r'); const buf = Buffer.alloc(1 << 20); const n = fs.readSync(fd, buf, 0, buf.length, 0); fs.closeSync(fd);
  h.update(buf.subarray(0, n)); h.update(String(fs.statSync(src).size));
  return { key: h.digest('hex').slice(0, 11), info: null };
}
const slugOf = (key, info) => {
  const handle = (info && (readJson(info)?.channel || readJson(info)?.uploader_id || '')) || '';
  return `${handle ? `${handle.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24)}-` : ''}${key.toLowerCase().replace(/[^a-z0-9-]/g, '')}`;
};

const index = readJson(path.join(MINED, 'index.json'), { reels: [] });
const known = new Set((index.reels || []).flatMap((r) => [r.key, r.slug]));
const seen = new Set();
const items = []; const skipped = [];
for (const src of [...new Set(tokens)]) {
  const { key, info } = keyOf(src);
  const slug = slugOf(key, info);
  if (seen.has(key)) continue; seen.add(key);
  if (known.has(key) || fs.existsSync(path.join(MINED, slug, 'template.json'))) { skipped.push({ source: src, key, slug, reason: 'already mined' }); continue; }
  items.push({ id: slug, slug, key, source: src, kind: /^https?:/.test(src) ? 'url' : 'file', info: info || undefined });
}

fs.mkdirSync(OUT, { recursive: true });
write(path.join(OUT, 'items.json'), items);
write(path.join(OUT, 'skipped.json'), skipped);
const summary = `${items.length} reel(s) to mine${skipped.length ? `, ${skipped.length} already mined` : ''}${tokens.length ? '' : '; no URLs or video files found in the input'}.`;
write(path.join(OUT, 'handoff.json'), { status: items.length ? 'ok' : 'skipped', summary, items: items.map((i) => i.slug) });
console.log(summary);
for (const i of items) console.log(`  ${i.slug}  <- ${i.source}`);
process.exit(items.length ? 0 : 3);
