// How money is shown, everywhere in the Studio. Two numbers that must never be mixed up:
//   API value  what the work would cost at API list prices (run.costUsd, stage.costUsd). On a plan this is not a bill.
//   Paid       what was really charged per use (paidUsd): OpenRouter, or a provider signed in with an API key.
const usd = (n) => `$${n > 0 && n < 0.1 ? n.toFixed(3) : n.toFixed(2)}`;
export const apiValue = (n) => `API value ${usd(n || 0)}`;
/** Codex on a ChatGPT plan reports tokens but no price, so the value is then unknown or only a lower limit. */
export const valueText = (x) => (!x?.valueUnknown ? apiValue(x?.costUsd) : x.costUsd ? `${apiValue(x.costUsd)} or more` : 'API value not reported');
const PLANS = { openai: 'ChatGPT', gemini: 'Google' };
function planNames(x, plan) {
  const names = (x?.plans?.length ? x.plans : ['claude']).map((p) => PLANS[p] || (p === 'claude' && plan) || '').filter(Boolean);
  return names.length ? `${names.join(' and ')} plan${names.length > 1 ? 's' : ''}` : 'your plan';
}
/** `x` is a run, a step, or a sum with { paidUsd, paidUnknown }. `plan` is the Claude plan's name, when known. */
export function paidText(x, plan) {
  if (x?.paidUnknown) return x.paidUsd ? `Paid: ${usd(x.paidUsd)} or more` : 'Paid: price not reported';
  return x?.paidUsd ? `Paid: ${usd(x.paidUsd)}` : `Paid: $0 (${planNames(x, plan)})`;
}
export const costText = (x, plan) => `${valueText(x)} · ${paidText(x, plan)}`;
export const COST_TIP = 'API value is what this work would cost at API list prices. Work on your Claude or ChatGPT plan is not billed per use; it counts toward that plan\'s usage limits. Paid shows only what was charged per use, such as OpenRouter. ElevenLabs credits are separate.';
