// Gmail: search, read, labels and drafts. sendDraft is used only by the user's own Send button (routes/google.js).
import { HttpError } from '../util.js';
import * as auth from './auth.js';
import { endpoints } from './config.js';
import { getJson, idOk, each } from './http.js';

const url = (p) => endpoints().gmail + p;
const get = (p, query) => getJson('gmail', url(p), { query });
const header = (m, name) => (m.payload?.headers || []).find((h) => h.name?.toLowerCase() === name)?.value || '';

function decode(part) {
  const buf = Buffer.from(String(part.body?.data || ''), 'base64url').subarray(0, 1024 * 1024);
  const cs = /charset="?([\w-]+)/i.exec((part.headers || []).find((h) => h.name?.toLowerCase() === 'content-type')?.value || '')?.[1] || 'utf-8';
  try { return new TextDecoder(cs).decode(buf); } catch { return buf.toString('utf8'); }
}
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };
export function htmlToText(html) {
  return String(html).slice(0, 500000)
    .replace(/<!--[\s\S]*?-->/g, '').replace(/<(script|style|head|title)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)\b[^>]{0,1000}>/gi, '\n').replace(/<[^>]{0,5000}>/g, '')
    .replace(/&(amp|lt|gt|quot|apos|nbsp|#39);/g, (_, n) => ENT[n]).replace(/[ \t]+/g, ' ').replace(/ ?\n[ \n]*\n/g, '\n\n').trim();
}
/** The readable text of one message and the names of its attachments. */
export function readMessage(m, max = 20000) {
  let plain = ''; let html = ''; const attachments = [];
  const walk = (p, depth = 0) => {
    if (!p || depth > 20) return;
    if (p.filename) attachments.push({ name: String(p.filename).slice(0, 200), type: String(p.mimeType || '').slice(0, 100), size: p.body?.size || 0 });
    else if (p.mimeType === 'text/plain') plain += `${decode(p)}\n`;
    else if (p.mimeType === 'text/html') html += decode(p);
    for (const c of p.parts || []) walk(c, depth + 1);
  };
  walk(m.payload);
  const text = (plain.trim() || htmlToText(html)).replace(/\r\n/g, '\n').trim();
  return { ...summary(m), to: header(m, 'to'), text: text.slice(0, max), truncated: text.length > max, attachments };
}
const summary = (m) => ({ id: m.id, threadId: m.threadId, from: header(m, 'from'), subject: header(m, 'subject'), date: m.internalDate ? new Date(Number(m.internalDate)).toISOString() : null, snippet: String(m.snippet || '').slice(0, 300) });
const HEADS = { format: 'metadata', metadataHeaders: ['From', 'To', 'Subject'] };

export async function labels() { auth.need('gmail', 'read'); return ((await get('/labels')).labels || []).map((l) => ({ id: l.id, name: l.name, system: l.type === 'system' })); }
export async function labelId(name) {
  const all = await labels(); const n = String(name).toLowerCase();
  const l = all.find((x) => x.id === name) || all.find((x) => x.name.toLowerCase() === n);
  if (!l) throw new HttpError(404, `Gmail has no label "${String(name).slice(0, 100)}".`);
  return l.id;
}
export async function search({ q, label, max } = {}) {
  auth.need('gmail', 'read');
  const maxResults = Math.min(Math.max(parseInt(max, 10) || 15, 1), 25);
  const r = await get('/messages', { q: String(q || '').slice(0, 500), labelIds: label ? await labelId(label) : undefined, maxResults });
  return each(r.messages || [], async (m) => summary(await get(`/messages/${idOk(m.id)}`, HEADS)));
}
export async function message(id) { auth.need('gmail', 'read'); return readMessage(await get(`/messages/${idOk(id, 'message id')}`, { format: 'full' })); }
export async function summaryOf(id) { return summary(await get(`/messages/${idOk(id)}`, HEADS)); }
export async function thread(id) {
  auth.need('gmail', 'read');
  const t = await get(`/threads/${idOk(id, 'thread id')}`, { format: 'full' });
  const list = t.messages || []; let left = 40000;
  // Newest first gets the space, then the order is put back.
  const messages = list.slice(-20).reverse().map((m) => { const x = readMessage(m, Math.max(0, Math.min(15000, left))); left -= x.text.length; return x; }).reverse();
  return { threadId: t.id, messages, older: Math.max(0, list.length - 20) };
}

// ---------- drafts ----------
const line = (v, what, max = 1000) => { const s = String(v ?? '').trim(); if (/[\r\n\x00]/.test(s) || s.length > max) throw new HttpError(400, `The ${what} is not valid.`); return s; };
const word = (s) => {
  if (/^[\x20-\x7e]*$/.test(s)) return s;
  const out = []; let cur = '';
  for (const ch of s) { if (Buffer.byteLength(cur + ch) > 42) { out.push(cur); cur = ''; } cur += ch; }
  out.push(cur);
  return out.map((x) => `=?UTF-8?B?${Buffer.from(x).toString('base64')}?=`).join('\r\n ');
};
/** "a@b.co, Riya <riya@c.co>" as a safe header. */
function people(v, what) {
  const s = line(v, what); if (!s) return '';
  const list = s.match(/(?:"[^"]*"|[^,"])+/g) || [];
  if (list.length > 20) throw new HttpError(400, 'A draft can have 20 people at most.');
  return list.map((x) => {
    const m = /^(?:"?([^"<>]*?)"?\s*<([^<>\s]+)>|([^<>\s]+))$/.exec(x.trim()); const mail = m && (m[2] || m[3]);
    if (!mail || !/^[\w.!#$%&'*+/=?^`{|}~-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$/.test(mail)) throw new HttpError(400, `"${x.trim().slice(0, 80)}" is not an email address.`);
    const name = m[1]?.trim();
    return name ? `${/^[\x20-\x7e]*$/.test(name) ? `"${name.replace(/\\/g, '')}"` : word(name)} <${mail}>` : mail;
  }).join(',\r\n ');
}
const mailOf = (s) => (/<([^<>\s]+)>/.exec(s)?.[1] || String(s).trim()).toLowerCase();

/** Saves a draft in the user's Gmail. Nothing is sent. With threadId it becomes a reply in that thread. */
export async function createDraft({ to, cc, subject, body, threadId, linkUrl, linkName }) {
  auth.need('gmail', 'draft');
  let text = String(body ?? '').replace(/\r\n?/g, '\n');
  if (!text.trim() || text.length > 50000) throw new HttpError(400, 'A draft needs a text of up to 50,000 characters.');
  if (linkUrl) {
    let u; try { u = new URL(String(linkUrl)); } catch { u = null; }
    if (!u || u.protocol !== 'https:' || u.username || u.password) throw new HttpError(400, 'The attachment link must start with https://.');
    text = `${text.trimEnd()}\n\n${linkName ? `${line(linkName, 'link name', 200)}: ` : ''}${u.href}`;
  }
  let sub = line(subject, 'subject', 500); let dest = to; const extra = [];
  if (threadId) {
    const t = await get(`/threads/${idOk(threadId, 'thread id')}`, { format: 'metadata', metadataHeaders: ['From', 'To', 'Reply-To', 'Subject', 'Message-ID', 'References'] });
    const mine = String(auth.account().email || '').toLowerCase();
    const real = (t.messages || []).filter((m) => !m.labelIds?.includes('DRAFT'));
    const last = real.filter((m) => mailOf(header(m, 'from')) !== mine).at(-1) || real.at(-1);
    if (!last) throw new HttpError(404, 'That thread has no email to answer.');
    if (!dest) { const own = mailOf(header(last, 'from')) === mine; dest = own ? header(last, 'to') : header(last, 'reply-to') || header(last, 'from'); }
    // Gmail keeps a reply in its thread only when the subject matches and these two headers are set.
    const old = header(last, 'subject').replace(/[\r\n]+/g, ' '); sub = /^re:/i.test(old) ? old : `Re: ${old}`;
    const id = header(last, 'message-id').trim();
    if (/^<[^<>\s]+>$/.test(id)) {
      const refs = (header(last, 'references').match(/<[^<>\s]+>/g) || []).filter((x) => x !== id).slice(-20);
      extra.push(`In-Reply-To: ${id}`, `References: ${[...refs, id].join('\r\n ')}`);
    }
  }
  const toLine = people(dest, 'address'); const ccLine = people(cc, 'copy address');
  if (!toLine) throw new HttpError(400, 'Say who the draft is for.');
  const mime = [`To: ${toLine}`, ...(ccLine ? [`Cc: ${ccLine}`] : []), `Subject: ${word(sub)}`, ...extra, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset="UTF-8"', 'Content-Transfer-Encoding: base64', '',
    Buffer.from(text).toString('base64').replace(/.{76}/g, '$&\r\n')].join('\r\n');
  const d = await getJson('gmail', url('/drafts'), { method: 'POST', json: { message: { raw: Buffer.from(mime).toString('base64url'), ...(threadId ? { threadId: String(threadId) } : {}) } } });
  return { draftId: d.id, threadId: d.message?.threadId || threadId || null, to: String(dest), subject: sub, sent: false };
}
export async function draft(id) {
  auth.need('gmail', 'draft');
  const d = await get(`/drafts/${idOk(id, 'draft id')}`, { format: 'full' });
  return { draftId: d.id, ...readMessage(d.message || {}) };
}
/** Never offered to agents: tools.js does not list it. The route asks for the user's confirmation first. */
export async function sendDraft(id, confirmed) {
  if (confirmed !== true) throw new HttpError(400, 'Confirm first: this sends the email.');
  auth.need('gmail', 'draft');
  const m = await getJson('gmail', url('/drafts/send'), { method: 'POST', json: { id: idOk(id, 'draft id').toString() } });
  return { sent: true, messageId: m.id || null, threadId: m.threadId || null };
}

export const profile = () => get('/profile');
export const history = (query) => get('/history', query);
export const list = (query) => get('/messages', query);
