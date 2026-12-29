// Agent Studio: one local process that serves the Next.js dashboard and the /api engine.
// Listens on 127.0.0.1 only. `npm run dev` for development, `npm run studio` to build and start.
import http from 'node:http';
import next from 'next';
import { fileURLToPath } from 'node:url';
import { handleApi, suiteRoot } from './server/api.js';

const dev = process.argv.includes('--dev');
const port = Number(process.env.PORT || 4700);
const dir = fileURLToPath(new URL('.', import.meta.url));
const app = next({ dev, dir, hostname: '127.0.0.1', port });
const handle = app.getRequestHandler();

await app.prepare();
http.createServer(async (req, res) => {
  if (await handleApi(req, res)) return;
  res.setHeader('x-frame-options', 'DENY'); // no other page may show the Studio inside itself and catch clicks
  handle(req, res);
}).listen(port, '127.0.0.1', () => {
  console.log(`Agent Studio ${dev ? '(dev) ' : ''}running at http://localhost:${port}  ·  workspace: ${suiteRoot}`);
});
