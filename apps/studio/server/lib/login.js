// The account of the person who owns this Studio: a name, an email and a password, for this computer only. It works
// without internet and is never sent anywhere. Kept in the encrypted vault; of the password only a salted scrypt hash.
// What a sign-in gives a browser is in guard.js. This file only knows who the owner is.
// Not to be confused with account.js, which is about the Claude sign-in.
import crypto from 'node:crypto';
import { promisify } from 'node:util';
import { HttpError } from './util.js';
import * as vault from './vault.js';

const ENTRY = 'login'; export const SHORTEST = 10;
const scrypt = promisify(crypto.scrypt); const COST = { N: 2 ** 17, r: 8, p: 1 };
const stretch = (password, salt, { N, r, p }) => scrypt(password.normalize('NFKC'), Buffer.from(salt, 'base64url'), 32, { N, r, p, maxmem: 256 * N * r });
const seal = async (password) => { const salt = crypto.randomBytes(16).toString('base64url'); return { ...COST, salt, hash: (await stretch(password, salt, COST)).toString('base64url') }; };

const read = () => { const a = vault.get(ENTRY); return a?.pass ? a : null; };
export const exists = () => !!read();
/** What the pages may see, or null when there is no account yet. */
export function owner() { const a = read(); return a && { name: a.name, email: a.email, since: a.since, passwordAt: a.passwordAt }; }

// ---------- what may be filled in ----------
const bad = (field, message) => new HttpError(400, message, { field });
const nameOk = (v) => { const s = String(v ?? '').replace(/\s+/g, ' ').trim(); if (!s) throw bad('name', 'Type your name.'); if (s.length > 80) throw bad('name', 'Use a shorter name.'); return s; };
const emailOk = (v) => { const s = String(v ?? '').trim().toLowerCase(); if (s.length > 200 || !/^[^\s@]+@[^\s@]+$/.test(s)) throw bad('email', 'Type an email address, like name@example.com.'); return s; };
const passwordOk = (v) => { const s = typeof v === 'string' ? v : ''; if (s.length < SHORTEST) throw bad('password', `Use at least ${SHORTEST} characters.`); if (s.length > 200) throw bad('password', 'Use at most 200 characters.'); if (new Set(s).size < 4) throw bad('password', 'This password is too easy to guess.'); return s; };
/** Throws when a new account, or a new password, can not be kept like this. */
export const checkNew = (b = {}) => ({ name: nameOk(b.name), email: emailOk(b.email), password: passwordOk(b.password) });
export const checkPassword = (b = {}) => passwordOk(b.password);

// ---------- guessing ----------
// Five wrong passwords, then a wait that doubles up to 15 minutes. Setting a new password with the code ends it.
let wrong = 0; let until = 0;
/** True when it is right (and `known`: the email was too). Counted before the slow part, so many guesses at once do not get through. */
async function right(password, a, known = true) {
  if (until > Date.now()) { const min = Math.ceil((until - Date.now()) / 60000); throw new HttpError(429, `Too many wrong passwords. Try again in ${min === 1 ? 'a minute' : `${min} minutes`}.`); }
  if (++wrong >= 5) until = Date.now() + Math.min(15, 2 ** (wrong - 5)) * 60000;
  const got = await stretch(String(password ?? '').slice(0, 1000), a.pass.salt, a.pass);
  const ok = crypto.timingSafeEqual(got, Buffer.from(a.pass.hash, 'base64url')) && known; if (ok) clear(); return ok;
}
const clear = () => { wrong = 0; until = 0; };
export const _forgetTries = clear; // tests only

// ---------- the account ----------
export async function create(b) {
  const { name, email, password } = checkNew(b); const pass = await seal(password);
  if (exists()) throw new HttpError(409, 'This Studio already has an account. Sign in with it.');
  const now = Date.now(); vault.set(ENTRY, { name, email, pass, since: now, passwordAt: now }); clear(); return owner();
}
/** Throws the same words for a wrong email and a wrong password. */
export async function signIn({ email, password } = {}) {
  const a = read(); if (!a) throw new HttpError(409, 'This Studio has no account yet.');
  if (!(await right(password, a, String(email ?? '').trim().toLowerCase() === a.email))) throw new HttpError(400, 'The email or the password is not right.');
}
export async function setPassword(password) {
  const pass = await seal(passwordOk(password)); const a = read(); if (!a) throw new HttpError(409, 'This Studio has no account yet.');
  vault.set(ENTRY, { ...a, pass, passwordAt: Date.now() }); clear(); return owner();
}
/** Change the name, or, with the current password, the email or the password. */
export async function change({ name, email, newPassword, password } = {}) {
  const a = read(); if (!a) throw new HttpError(409, 'This Studio has no account yet.');
  const next = {}; if (name !== undefined) next.name = nameOk(name); if (email !== undefined) next.email = emailOk(email);
  if (newPassword !== undefined) try { passwordOk(newPassword); } catch (e) { throw bad('newPassword', e.message); }
  if ((next.email && next.email !== a.email) || newPassword !== undefined) if (!(await right(password, a))) throw bad('password', 'This is not your current password.');
  if (newPassword !== undefined) await setPassword(newPassword);
  vault.set(ENTRY, { ...read(), ...next }); return owner();
}
