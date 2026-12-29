// Blind script comparison. Shows the estimated cost and stops:
//   node scripts/compare-scripts.mjs <run id>
// --without <name> leaves a writer out, for example --without "GPT-6.3 Astra". Codex joins only when it is signed in.
// With --go it also writes the scripts (needs the OpenRouter key in the Studio's vault; refuses above $2).
import * as compare from '../server/lib/compare.js';
import * as vault from '../server/lib/vault.js';

const [runId, ...flags] = process.argv.slice(2);
if (!runId) { console.error('usage: node scripts/compare-scripts.mjs <run id> [--go]'); process.exit(2); }
const usd = (n) => `$${n.toFixed(n < 0.1 ? 3 : 2)}`;
try {
  const out = flags.flatMap((f, i) => (f === '--without' ? [flags[i + 1]] : []));
  const writers = (await compare.writersNow()).filter((w) => !out.includes(w.name));
  const e = await compare.estimate(runId, { writers });
  for (const w of e.writers) console.log(`${w.name.padEnd(38)} likely ${usd(w.likely)}, at most ${usd(w.most)}`);
  console.log(`${'Total'.padEnd(38)} likely ${usd(e.likely)}, at most ${usd(e.most)} (limit ${usd(compare.LIMIT_USD)})`);
  if (flags.includes('--go')) {
    if (!vault.has('key.openrouter')) throw new Error('No OpenRouter key is saved yet. Add it in the Studio under AI models.');
    const r = await compare.start(runId, { writers });
    console.log(`${r.finished} of ${r.of} scripts written, ${usd(r.spentUsd)} spent on OpenRouter.\nRead and pick: http://localhost:4700/ai-models?tab=compare or ${r.dir}/compare.md`);
  }
} catch (err) { console.error(err.message); process.exitCode = 1; }
