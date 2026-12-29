// Questions from agents, in words a person can answer at a glance. An agent is told how to ask (RULES), the Studio checks
// it (problems) and sends it back once, and what is still too long or too technical is shown short with the rest one press away.
import { questionsOf } from './stages.js';

const WORDS = 14; const ANSWER = 6; const ANSWERS = 3;
export const RULES = [
  '## Questions for the user', '',
  'Ask only when the user must choose something about the video itself. Never ask about your own technical trouble: a tool, a file you can not open, a check, a setting, a limit of your commands. Solve it, or skip it safely, and say so in "summary".',
  'Write each question as {"text": "...", "detail": "...", "options": ["...", "..."]}: "text" is one question of at most 12 plain words. "options" are 2 or 3 answers of at most 5 words each, the one you recommend first. "detail" is optional: one or two plain sentences that help the user decide.',
  'No file or folder names, tool names or trade words in them (not: sandbox, README, hand off, check errors, HyperFrames, VO, wpm).',
].join('\n');

const TECH = /\b(?:sand ?box|read ?me|hand(?:ed|ing)?[ -]?offs?|check errors?|hyperframes|vo|wpm|lufs|json|html|css|yaml|api|cli|ffmpeg|lint|validat\w+|stage|pipeline|prompt|token|repo|commit|directory|folder|localhost|gsap|sfx|bgm|stderr|exit code)\b|\.studio|\b[\w-]+\.(?:json|md|png|jpe?g|webp|svg|py|m?js|html|css|wav|mp[34]|ya?ml|txt)\b|(?:^|\s)[~.]?\/[\w.-]+|`/i;
const count = (t) => String(t).trim().split(/\s+/).filter(Boolean).length;

/** Many agents write their options into the sentence, "1) A, 2) B". Turn them into real choices. */
export function withOptions(q) {
  if (q.options?.length) return q;
  const t = String(q.text || '');
  const parts = t.split(/(?:^|[\s,;:])\(?([1-9])[).]\s+/);
  const nums = parts.filter((_, i) => i % 2 === 1);
  if (nums.length >= 2 && nums.every((n, i) => Number(n) === i + 1)) {
    const options = parts.filter((_, i) => i && i % 2 === 0).map((o) => o.replace(/[\s,;]+(or|and)?\s*$/i, '').trim());
    if (options.slice(0, -1).every((o) => !/\?$/.test(o))) options[options.length - 1] = options.at(-1).replace(/\?$/, '');
    const text = parts[0].replace(/[\s:,;?]+$/, '').trim();
    if (options.every(Boolean)) return { ...q, text: `${text || 'Which one'}?`, options };
  }
  if (/credit|budget/i.test(t)) {
    const amounts = [...new Set((t.match(/\b\d{1,3}(?:,\d{3})+\b|\b\d{3,6}\b/g) || []).map((n) => Number(n.replace(/,/g, ''))).filter((n) => n >= 100))].sort((a, b) => a - b);
    if (amounts.length) return { ...q, options: amounts.map((n, i) => `${n.toLocaleString('en-US')} credits${i === 0 ? ' (one take of each line)' : i === amounts.length - 1 && amounts.length > 1 ? ' (room to redo every line)' : ''}`) };
  }
  if (/^(should|do|does|can|shall|is|are|would|will|keep|use|add|remove|make|finish|go)\b(?!.*\bor\b)/i.test(t.trim())) return { ...q, options: ['Yes', 'No'] };
  return q;
}

/** What is wrong with a question, in words for the agent. Empty when it can be shown as it is. */
export function problems(questions) {
  return questions.map(withOptions).flatMap((q) => {
    const out = []; const all = [q.text, ...(q.options || [])];
    if (count(q.text) > WORDS) out.push(`"${q.text.slice(0, 80)}" has ${count(q.text)} words; 12 at most.`);
    if (q.options?.length > ANSWERS) out.push(`It has ${q.options.length} answers; 3 at most.`);
    for (const x of q.options || []) if (count(x) > ANSWER) out.push(`The answer "${x.slice(0, 80)}" has ${count(x)} words; 5 at most.`);
    const bad = [...new Set(all.map((x) => TECH.exec(x)?.[0].trim()).filter(Boolean))]; if (bad.length) out.push(`These words mean nothing to the user: ${bad.join(', ')}.`);
    return out;
  });
}
export const again = (list) => `Your question can not be shown to the user like this:\n${list.map((x) => `- ${x}`).join('\n')}\nFirst decide whether you need the user at all. When you can solve it yourself or skip it safely, do that and finish the stage. Otherwise ask again, simpler, in a new handoff.json with status "needs_input".\n\n${RULES}`;

/** An answer as its button says it: the first few words. The whole answer is still what the agent gets. */
export function label(answer) {
  const t = String(answer).trim(); if (count(t) <= ANSWER) return t;
  const first = t.split(/[:;(,]|\s[-–]\s|\.\s/)[0].trim(); const l = first.split(/\s+/);
  return l.length >= 2 && l.length <= ANSWER ? first : `${l.slice(0, 5).join(' ')}…`;
}
/** A question as the card shows it: { text, detail, options, labels }. */
function shown(q, name) {
  const labels = (q.options || []).map(label); const long = count(q.text) > WORDS || TECH.test(q.text); let text = q.text;
  if (long) text = q.text.split(/(?<=[.!?:])\s+/).filter((x) => /\?$/.test(x) && count(x) <= WORDS && !TECH.test(x)).at(-1) || `How should the ${name} go on?`;
  const rest = [text !== q.text && q.text, q.detail, labels.some((l, i) => l !== q.options[i]) && q.options.map((o, i) => `${i + 1}. ${o}`).join('\n')].filter(Boolean);
  return { ...q, text, labels, detail: rest.join('\n\n') || null };
}
/** Everything a step asks, ready to show. */
export const asksOf = (s, name) => questionsOf(s).map(withOptions).map((q) => shown(q, name || 'step'));

/** "You chose: Finish the video" for a message that answers a question card. null for any other message. */
export function chose(text, asked) {
  const lines = String(text || '').split('\n'); const out = [];
  for (const l of lines) { const q = asked.find((x) => x && l.startsWith(`${x.replace(/\?$/, '')}: `)); if (!q) return null; out.push(label(l.slice(q.replace(/\?$/, '').length + 2))); }
  return out.length ? `You chose: ${out.join(', ')}` : null;
}
