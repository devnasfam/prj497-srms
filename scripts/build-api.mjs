// Bundles the Vercel function: server/vercel.ts -> api/index.js.
// firebase-admin stays external so Vercel traces it from node_modules; everything else is bundled.
import { build } from 'esbuild';
import { fileURLToPath } from 'node:url';

const root = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));

await build({
  entryPoints: [root('server/vercel.ts')],
  outfile: root('api/index.js'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  external: ['firebase-admin', 'firebase-admin/*'],
  logLevel: 'info',
});
