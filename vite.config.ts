import { mkdirSync, writeFileSync } from 'node:fs';
import { defineConfig } from 'vite';
/** While developing, /shots.html?save writes its pictures to public/shots. */
const shots = { name: 'shots', configureServer(s: { middlewares: { use: (path: string, f: (q: import('node:http').IncomingMessage, r: import('node:http').ServerResponse) => void) => void } }) { s.middlewares.use('/__shot', (q, r) => { const id = new URL(q.url ?? '', 'http://x').searchParams.get('id') ?? '', parts: Buffer[] = []; q.on('data', d => parts.push(d)); q.on('end', () => { if (/^[a-z0-9-]+$/.test(id)) { const dir = `${import.meta.dirname}/public/shots`; mkdirSync(dir, { recursive: true }); writeFileSync(`${dir}/${id}.webp`, Buffer.from(Buffer.concat(parts).toString().split(',')[1], 'base64')); } r.end('ok'); }); }); } };
// Relative base, so the built site works from any folder on any host.
export default defineConfig({ base: './', worker: { format: 'es' }, assetsInclude: ['**/*.wasm'], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, plugins: [shots], test: { include: ['src/**/*.test.ts'] } } as import('vitest/config').ViteUserConfig);
