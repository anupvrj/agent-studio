// Read an app's API key for a tool step: the environment first (the Studio passes keys to tool steps),
// then the Studio vault (encrypted, key in the macOS Keychain), then the old plain .studio/secrets.json.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const LEGACY = { elevenlabs: 'elevenlabsApiKey' };
const ENV = { elevenlabs: 'ELEVENLABS_API_KEY', heygen: 'HEYGEN_API_KEY', gemini: 'GEMINI_API_KEY', openai: 'OPENAI_API_KEY' };

export async function appSecret(id, root = process.env.SUITE_ROOT || path.resolve(fileURLToPath(new URL('../../', import.meta.url)))) {
  if (ENV[id] && process.env[ENV[id]]) return process.env[ENV[id]];
  try {
    // The vault code sits beside the Studio in this suite; its data folder follows SUITE_ROOT.
    const vault = await import(new URL('../../apps/studio/server/lib/vault.js', import.meta.url));
    const v = vault.secret(id);
    if (v) return v;
  } catch { /* vault not available */ }
  try { return JSON.parse(fs.readFileSync(path.join(root, '.studio', 'secrets.json'), 'utf8'))[LEGACY[id]] || null; } catch { return null; }
}
