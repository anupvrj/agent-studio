// The Studio's vault: app tokens and API keys, encrypted at rest with AES-256-GCM.
// The 32-byte key lives in the macOS Keychain (service "agent-studio-vault"), read and written with the `security` CLI.
// Where the Keychain is not available, the key falls back to .studio/vault/.key (mode 600).
// Secrets never leave the server: routes only ever return whether something is set.
// Claude sign-in is not kept here: Claude Code owns it (`claude auth login`).
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = process.env.SUITE_ROOT ? path.resolve(process.env.SUITE_ROOT) : path.resolve(fileURLToPath(new URL('../../../../', import.meta.url)));
const DIR = process.env.STUDIO_VAULT_DIR ? path.resolve(process.env.STUDIO_VAULT_DIR) : path.join(ROOT, '.studio', 'vault');
const SERVICE = process.env.STUDIO_VAULT_SERVICE || 'agent-studio-vault';
const ACCOUNT = 'vault-key';
const NAME_RE = /^[a-z0-9][a-z0-9._-]{0,80}$/;

let cachedKey = null;
let keySource = null;

function ensureDir() { fs.mkdirSync(DIR, { recursive: true, mode: 0o700 }); try { fs.chmodSync(DIR, 0o700); } catch { /* fine */ } }

function keychainRead() {
  if (process.platform !== 'darwin' || process.env.STUDIO_VAULT_NO_KEYCHAIN) return null;
  try {
    const hex = execFileSync('security', ['find-generic-password', '-s', SERVICE, '-a', ACCOUNT, '-w'], { stdio: ['ignore', 'pipe', 'ignore'], timeout: 10000 }).toString().trim();
    return /^[0-9a-f]{64}$/.test(hex) ? Buffer.from(hex, 'hex') : null;
  } catch { return null; }
}
function keychainWrite(key) {
  if (process.platform !== 'darwin' || process.env.STUDIO_VAULT_NO_KEYCHAIN) return false;
  try {
    // -U updates an existing item. The key is passed as an argument to `security`, which only this user's processes can see.
    execFileSync('security', ['add-generic-password', '-U', '-s', SERVICE, '-a', ACCOUNT, '-l', 'Agent Studio vault key', '-w', key.toString('hex')], { stdio: 'ignore', timeout: 10000 });
    return true;
  } catch { return false; }
}

function key() {
  if (cachedKey) return cachedKey;
  ensureDir();
  const keyFile = path.join(DIR, '.key');
  let k = keychainRead();
  if (k) { keySource = 'keychain'; return (cachedKey = k); }
  if (fs.existsSync(keyFile)) {
    k = Buffer.from(fs.readFileSync(keyFile, 'utf8').trim(), 'hex');
    if (k.length === 32) {
      // Move a file key into the Keychain when it becomes available, then drop the file.
      if (keychainWrite(k) && keychainRead()?.equals(k)) { fs.rmSync(keyFile, { force: true }); keySource = 'keychain'; }
      else keySource = 'file';
      return (cachedKey = k);
    }
  }
  k = crypto.randomBytes(32);
  if (keychainWrite(k) && keychainRead()?.equals(k)) keySource = 'keychain';
  else { fs.writeFileSync(keyFile, k.toString('hex'), { mode: 0o600 }); fs.chmodSync(keyFile, 0o600); keySource = 'file'; }
  return (cachedKey = k);
}

const fileFor = (name) => {
  if (!NAME_RE.test(name)) throw new Error(`Bad vault entry name: ${name}`);
  return path.join(DIR, `${name}.enc`);
};

export function encrypt(value, k = key()) {
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', k, iv);
  const data = Buffer.concat([c.update(JSON.stringify(value), 'utf8'), c.final()]);
  return { v: 1, alg: 'A256GCM', iv: iv.toString('base64'), tag: c.getAuthTag().toString('base64'), data: data.toString('base64') };
}
export function decrypt(box, k = key()) {
  const d = crypto.createDecipheriv('aes-256-gcm', k, Buffer.from(box.iv, 'base64'));
  d.setAuthTag(Buffer.from(box.tag, 'base64'));
  return JSON.parse(Buffer.concat([d.update(Buffer.from(box.data, 'base64')), d.final()]).toString('utf8'));
}

export function get(name) {
  const f = fileFor(name);
  if (!fs.existsSync(f)) return null;
  try { return decrypt(JSON.parse(fs.readFileSync(f, 'utf8'))); } catch { return null; }
}
export function set(name, value) {
  ensureDir();
  const f = fileFor(name);
  const tmp = `${f}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(encrypt(value)), { mode: 0o600 });
  fs.renameSync(tmp, f);
  return true;
}
export function del(name) { fs.rmSync(fileFor(name), { force: true }); return true; }
export const has = (name) => fs.existsSync(fileFor(name));
/** Change one entry in place (read, change, write). */
export function update(name, fn) { const next = fn(get(name) || {}); if (next == null) del(name); else set(name, next); return next; }
export function info() { key(); return { dir: DIR, keySource }; }

/** One API key or token by a well-known name, for tool steps: "elevenlabs" -> the ElevenLabs key. */
export function secret(id) {
  // Set for a step that may not use paid credits: its scripts do not get these keys (permissions.js).
  if (process.env.STUDIO_NO_SPEND && ['elevenlabs', 'heygen'].includes(id)) return null;
  const v = get(`key.${id}`);
  return v?.apiKey || null;
}

/** Move the old plain-text .studio/secrets.json keys into the vault (once), then remove the plain file. */
export function migrateLegacySecrets() {
  const legacy = path.join(ROOT, '.studio', 'secrets.json');
  if (!fs.existsSync(legacy)) return { moved: [] };
  let s = {};
  try { s = JSON.parse(fs.readFileSync(legacy, 'utf8')); } catch { return { moved: [] }; }
  const moved = [];
  if (s.elevenlabsApiKey && !has('key.elevenlabs')) { set('key.elevenlabs', { apiKey: String(s.elevenlabsApiKey), savedAt: new Date().toISOString(), from: 'secrets.json' }); moved.push('elevenlabs'); }
  // Verify before deleting the plain copy.
  if (moved.every((id) => secret(id))) fs.rmSync(legacy, { force: true });
  return { moved };
}

// Command-line use for scripts in other languages: `node vault.js secret elevenlabs` prints the key.
if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url))) {
  const [cmd, name] = process.argv.slice(2);
  if (cmd === 'secret' && name) { const v = secret(name); if (v) process.stdout.write(v); process.exit(v ? 0 : 1); }
  process.stderr.write('usage: node vault.js secret <id>\n'); process.exit(2);
}
