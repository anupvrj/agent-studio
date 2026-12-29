// How the page shows the apps of the engine's catalog: the group each is in and one short line. An app that is not listed
// here still shows, under Work, with the engine's own words.
export const GROUPS = [['google', 'Google'], ['video', 'Video and voice'], ['design', 'Design'], ['social', 'Social'], ['work', 'Work']];
const GROUP = { google: 'google', heygen: 'video', hyperframes: 'video', elevenlabs: 'video', higgsfield: 'video', canva: 'design', figma: 'design', instagram: 'social', zernio: 'social' };
export const groupOf = (a) => GROUP[a.id] || 'work';
const SHORT = {
  heygen: 'Avatar videos, voices and translations', hyperframes: 'Cloud projects, share pages and renders', elevenlabs: 'Your voice, music and sound effects', higgsfield: 'Camera moves and visual effects',
  canva: 'Designs, covers and brand kits', figma: 'Read and write design files', instagram: 'Read your posts and results', zernio: 'Post finished reels to your channels and see how they do', notion: 'Use pages as video briefs', slack: 'Tells you when it is your turn',
};
export const shortOf = (a) => SHORT[a.id] || (a.custom ? 'Your own app' : a.description);

/** Can and can't, in plain words. The engine has no per-app limits yet, so this says what the connection itself allows. */
export const MAY = {
  heygen: ['Make avatar videos, voices and translations. This spends HeyGen credits.'],
  hyperframes: ['Open and render your HyperFrames cloud projects. Renders use your HeyGen account.'],
  elevenlabs: ['Make speech, music and sound effects. This spends ElevenLabs credits.', 'Turn speech into text.'],
  higgsfield: ['Make images and video. Every generation spends Higgsfield credits.'],
  canva: ['Find, create and edit your Canva designs.'],
  figma: ['Read your files. Agents on Claude can also draw in them.'],
  instagram: ['Read your profile, posts, results and comments.', 'Agents can’t post, reply or delete anything.'],
  zernio: ['Read your channels, posts and their numbers.', 'Agents can’t post or schedule. Only you can, with the Post button.'],
  notion: ['Read the pages your Notion account can see.', 'Write new pages and change pages.'],
};

/** connected | ended | off | error, from what the engine knows. */
export function stateOf(a, google) {
  if (a.id === 'google') return google?.state === 'ended' || (google?.state === 'ready' && google.services.some((x) => x.needsSignin)) ? 'ended' : a.connected ? 'connected' : 'off';
  const past = a.expiresAt && Date.parse(a.expiresAt) < Date.now() && !a.refreshable;
  if (a.connected && a.method === 'oauth' && (past || /unauthori[sz]ed|invalid_grant|invalid_token|\b401\b|expired|sign in again/i.test(a.lastError || ''))) return 'ended';
  if (a.connected) return a.lastError ? 'error' : 'connected';
  return a.connectedAt ? 'ended' : a.lastError ? 'error' : 'off';
}
export const STATE = { connected: ['ok', 'Connected'], ended: ['turn', 'Sign-in ended'], off: ['off', 'Not connected'], error: ['bad', 'Problem'], busy: ['work', 'Finish in the new tab'] };
