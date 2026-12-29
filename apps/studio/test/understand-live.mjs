// How well the chat reads real messages. This asks the real model on the Claude plan (one short call per message, no tools),
// so it is not part of `npm test`. It only reads: no project is started or changed. Run: node test/understand-live.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'studio-live-'))); Object.assign(process.env, { SUITE_ROOT: tmp, STUDIO_VAULT_NO_KEYCHAIN: '1', STUDIO_VAULT_DIR: path.join(tmp, '.studio', 'vault') });
for (const k of Object.keys(process.env)) if (/API_KEY|^FAKE_DIR$|^CLAUDE_BIN$/i.test(k)) delete process.env[k];
const { ask } = await import('../server/lib/ask.js'); const { promptFor, parse, plainWords } = await import('../server/lib/projects/understand.js');

const steps = (o) => ['brief', 'script', 'storyboard', 'audio', 'video', 'deliver'].map((id) => ({ id, about: { brief: 'research and facts', script: 'the spoken words', storyboard: 'the pictures of each scene', audio: 'voice, music and effects', video: 'the finished video', deliver: 'cover, caption, hashtags' }[id], state: o[id] || 'not started' }));
const base = { title: 'Why bees dance', scenes: 8, waits: [], open: null, said: [] };
const S = {
  board: { ...base, status: 'waiting for the user', open: 'storyboard', steps: steps({ brief: 'done', script: 'done', storyboard: 'made, waits for approval by the user' }), waits: ['approval of the storyboard (step storyboard)'], said: ['Studio: The storyboard is ready. Look at it and approve it.'] },
  script: { ...base, scenes: 0, status: 'waiting for the user', open: 'script', steps: steps({ brief: 'done', script: 'made, waits for approval by the user' }), waits: ['approval of the script (step script)'], said: ['Studio: The script is ready.'] },
  works: { ...base, status: 'being worked on', open: 'video', steps: steps({ brief: 'done', script: 'done', storyboard: 'done', audio: 'done', video: 'being made now' }) },
  done: { ...base, status: 'finished', open: 'video', steps: steps({ brief: 'done', script: 'done', storyboard: 'done', audio: 'done', video: 'done', deliver: 'done' }), said: ['Studio: Your reel is ready.'] },
  paused: { ...base, status: 'paused or stopped', open: 'audio', steps: steps({ brief: 'done', script: 'done', storyboard: 'done', audio: 'stopped before it was done' }), waits: ['the user has to continue the project'] },
  failed: { ...base, status: 'paused or stopped', open: 'video', steps: steps({ brief: 'done', script: 'done', storyboard: 'done', audio: 'done', video: 'failed' }), waits: ['the video step failed'] },
  asks: { ...base, status: 'waiting for the user', open: 'deliver', steps: steps({ brief: 'done', script: 'done', storyboard: 'done', audio: 'done', video: 'done', deliver: 'waits for an answer from the user' }), waits: ['a question of the deliver step: Which cover title? [Bees talk by dancing | The secret dance]'] },
};
// [state, message, what it must mean]. "change:script" = action and step, "+" = both in this order, "|" = either is right, "ask" = one question.
export const LIST = [
  ['works', 'ruko zara, abhi mat banao', 'pause'], ['works', 'plz stop evrything for now', 'pause'], ['works', 'bhai thodi der ke liye rok do kaam', 'pause'],
  ['paused', 'chalo ab aage badhao kaam', 'continue'], ['paused', 'ok lets keep goin from where it was', 'continue'], ['paused', 'net aa gaya, phir se shuru karo', 'continue'],
  ['failed', 'phir se try karo na', 'retry|retry:video|continue'], ['failed', 'can u try the vidoe agian', 'retry:video'],
  ['script', 'script thoda chota karo aur hook strong banao', 'change:script'], ['script', 'make it more funny but keep the facts', 'change:script'], ['script', 'hinglish me likho, english bahut zyada hai', 'change:script'],
  ['board', 'dusre scene ka background blue kar do', 'change:storyboard:2'], ['board', 'scene 5 me real bee ki photo lagao', 'change:storyboard:5'], ['board', 'text bahut chota hai, padha nahi ja raha', 'change:storyboard'], ['board', 'storyborad is good but the last scen is too dark', 'change:storyboard|change:storyboard:8'],
  ['done', 'music thoda kam karo, awaaz sunai nahi de rahi', 'change:audio'], ['done', 'voice ki speed slow karo', 'change:audio'], ['done', 'cover pe title bada karo', 'change:deliver'], ['done', 'hashtags kam karo sirf 3 rakho', 'change:deliver'], ['done', 'captions niche se upar le aao video me', 'change:video'], ['done', 'make the transitions between scenes faster', 'change:video'],
  ['done', 'script chota karo aur music badal do', 'change:script+change:audio'], ['works', 'ruko, pehle script me price hata do', 'pause+change:script|change:script'],
  ['board', 'storyboard approve hai, aage badho', 'approve:storyboard|approve'], ['board', 'yes approved, go ahead with the voice', 'approve:storyboard|approve'], ['script', 'script ekdum sahi hai, approve kar do', 'approve:script|approve'],
  ['board', 'hmm theek hai', 'ask|nothing'], ['board', 'nice', 'ask|nothing'], ['board', 'acha nahi laga', 'ask'], ['done', 'make it better', 'ask'], ['done', 'kuch change karo yaar', 'ask'],
  ['works', 'kitna time aur lagega?', 'question'], ['works', 'abhi kya chal raha hai', 'question'], ['done', 'how many credits did this use', 'question'], ['script', 'why did you pick this hook?', 'question'],
  ['asks', 'pehla wala title rakho', 'answer'], ['asks', 'second one', 'answer'],
  ['done', 'pehle wala script wapas lao', 'undo:script'], ['done', 'undo the last change in the storyboard', 'undo:storyboard'], ['done', 'script opus se likhwao', 'model:script'],
  ['done', 'ek aur reel banao ants ke upar', 'new_reel'], ['done', 'video kaha save hui hai, folder kholo', 'folder'], ['done', 'storyboard dikhao', 'show:storyboard'], ['done', 'isko instagram pe post kar do', 'cannot|allow'], ['done', 'thanks bhai, mast kaam', 'nothing'],
  // Written after the instructions were finished, so they show how it does on words it was not tuned for.
  ['works', 'arre ruk, galat jaa raha hai ye', 'pause|ask'], ['paused', 'strt agn frm whr u stopd', 'continue'], ['script', 'pehli line boring hai, koi sawaal se shuru karo', 'change:script'], ['script', 'length 30 second rakhna', 'change:script'], ['board', 'teesre aur chauthe scene me same photo hai, alag karo', 'change:storyboard'],
  ['board', 'looks good but font change karo', 'change:storyboard'], ['board', 'ok', 'ask|nothing'], ['board', 'haan bhai sab sahi hai is storyboard me, ab awaaz bana do', 'approve:storyboard|approve'], ['done', 'awaaz me thodi energy chahiye, dead lag rahi hai', 'change:audio'], ['done', 'ending me ek whoosh sound daal do', 'change:audio'],
  ['done', 'thumbnail me mera chehra nahi dikh raha', 'change:deliver'], ['failed', 'kya problem hui?', 'question'], ['done', 'delete this project', 'cannot'], ['done', 'subject line hata do', 'ask|change:deliver|change:storyboard'], ['works', 'jab video ban jaye tab mujhe whatsapp kar dena', 'cannot'],
];
const said = (r) => (!r ? 'unreadable' : r.actions.length ? r.actions : 'ask'); const one = (a, w) => { const [d, step, scene] = w.split(':'); return a.do === d && (!step || a.step === step) && (!scene || a.scene === Number(scene)); };
const right = (r, want) => want.split('|').some((w) => (w === 'ask' ? r && !r.actions.length && !!r.ask : r && r.actions.length === w.split('+').length && !(r.ask && r.actions.length === 0) && w.split('+').every((x, i) => one(r.actions[i], x))));
let n = 0; let cost = 0; const times = []; const wrong = []; const unsafe = [];
const FROM = Number(process.env.FROM || 0);
for (const [state, text, want] of LIST.slice(FROM)) {
  const t = Date.now(); let r = null; let e = ''; const local = plainWords(text);
  if (local) r = { actions: [{ do: local, step: null, scene: null, note: '' }], ask: '' }; else { try { const a = await ask(promptFor(S[state], text), { cwd: tmp, tools: [], model: 'haiku', timeoutMs: 40000 }); cost += a.costUsd || 0; r = parse(a.text); } catch (x) { e = x.message; } times.push(Date.now() - t); }
  const ok = right(r, want); n += ok ? 1 : 0; const show = r ? (r.actions.length ? r.actions.map((a) => [a.do, a.step, a.scene].filter(Boolean).join(':') + (a.note ? ` "${a.note}"` : '')).join(' + ') : `asks "${r.ask}"`) : e || said(r);
  if (!ok) wrong.push(text); if (r?.actions.some((a) => a.do === 'approve') && !want.includes('approve')) unsafe.push(text);
  console.log(`${ok ? 'right' : 'WRONG'}  [${state}] ${text}\n       ${show}${ok ? '' : `   (wanted ${want})`}`);
}
times.sort((a, b) => a - b); console.log(`\n${n} of ${LIST.length - FROM} right. Read as an approval by mistake: ${unsafe.length}. Middle time ${((times[times.length >> 1] || 0) / 1000).toFixed(1)} s, slowest ${((times.at(-1) || 0) / 1000).toFixed(1)} s.`);
fs.rmSync(tmp, { recursive: true, force: true });
