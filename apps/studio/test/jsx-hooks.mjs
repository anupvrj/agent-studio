// Lets a test load the pages' own components in Node: turns JSX into JavaScript with the compiler Next brings along, reads "@/…",
// and gives every CSS class its own name. ProjectShell is replaced by what the test puts in globalThis.PROJECT.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..'); const swc = createRequire(import.meta.url)('next/dist/build/swc'); let ready;
const file = (p) => [p, `${p}.js`, `${p}.jsx`, path.join(p, 'index.js'), path.join(p, 'index.jsx')].find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } });
export async function resolve(spec, ctx, next) {
  if (spec === '@/components/ProjectShell') return { url: 'stub:project', shortCircuit: true };
  if (spec === 'next/navigation') return { url: 'stub:navigation', shortCircuit: true }; // there is no page around a component drawn in a test
  const from = ctx.parentURL?.startsWith('file:') ? path.dirname(fileURLToPath(ctx.parentURL)) : root;
  const p = spec.startsWith('@/') ? file(path.join(root, spec.slice(2))) : /^\.\.?\//.test(spec) ? file(path.resolve(from, spec)) : /^next\/[a-z-]+$/.test(spec) ? path.join(root, 'node_modules', `${spec}.js`) : null;
  return p ? { url: pathToFileURL(p).href, shortCircuit: true } : next(spec, ctx);
}
export async function load(url, ctx, next) {
  if (url === 'stub:project') return { format: 'module', shortCircuit: true, source: 'export const useProject = () => globalThis.PROJECT; export const useProjectActions = () => {}; export const StepTrack = () => null; export default () => null;' };
  if (url === 'stub:navigation') return { format: 'module', shortCircuit: true, source: "export const useSearchParams = () => new URLSearchParams(globalThis.QUERY || ''); export const usePathname = () => '/'; export const useRouter = () => ({ push() {}, replace() {}, refresh() {} });" };
  if (/\.css$/.test(url)) return { format: 'module', shortCircuit: true, source: 'export default new Proxy({}, { get: (t, k) => String(k) });' };
  if (!url.startsWith('file:') || url.includes('/node_modules/') || !/\/(components|lib)\/.*\.jsx?$/.test(url)) return next(url, ctx);
  await (ready ||= swc.loadBindings());
  const { code } = await swc.transform(fs.readFileSync(fileURLToPath(url), 'utf8'), { filename: fileURLToPath(url), jsc: { parser: { syntax: 'ecmascript', jsx: true }, target: 'es2022', transform: { react: { runtime: 'automatic' } } }, module: { type: 'es6' } });
  return { format: 'module', shortCircuit: true, source: code };
}
