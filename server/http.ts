/** Node http adapter: turns (req, res) into a call to `handle`. Shared by dev.ts and vercel.ts. */
import type { IncomingMessage, ServerResponse } from 'node:http';
import { handle, type ApiResult } from './app';

const BODY_LIMIT = 1024 * 1024;

type ParsedRequest = IncomingMessage & { body?: unknown };

const reject = (status: number, message: string): ApiResult => ({ status, body: { ok: false, error: { code: 'invalid_input', message } } });

async function readJson(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += (chunk as Buffer).length;
    if (size > BODY_LIMIT) throw reject(413, 'The request is too large.');
    chunks.push(chunk as Buffer);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw reject(400, 'The request body is not valid JSON.');
  }
}

export function send(res: ServerResponse, result: ApiResult): void {
  res.statusCode = result.status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(result.body));
}

export async function nodeHandler(req: ParsedRequest, res: ServerResponse): Promise<void> {
  let result: ApiResult;
  try {
    // Vercel parses JSON bodies before the handler runs; the dev server does not.
    const body = req.method !== 'POST' || req.body !== undefined ? req.body : await readJson(req);
    result = await handle({ method: req.method ?? 'GET', headers: req.headers, body });
  } catch (rejected) {
    result = rejected as ApiResult;
  }
  send(res, result);
}
