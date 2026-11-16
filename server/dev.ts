/** Local API server (npm run dev:api). Vite proxies /api here. */
import { createServer } from 'node:http';
import { loadLocalEnv } from './env';
import { nodeHandler, send } from './http';

loadLocalEnv();
const port = Number(process.env.API_PORT ?? 8787);

createServer((req, res) => {
  const path = new URL(req.url ?? '/', 'http://localhost').pathname;
  if (req.method !== 'POST' || path !== '/api') {
    send(res, { status: 404, body: { ok: false, error: { code: 'not_found', message: 'Only POST /api exists.' } } });
    return;
  }
  void nodeHandler(req, res);
}).listen(port, () => console.log(`API listening on http://127.0.0.1:${port}/api`));
