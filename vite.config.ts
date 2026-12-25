import { defineConfig } from 'vite';
// Relative base, so the built site works from any folder on any host.
export default defineConfig({ base: './', worker: { format: 'es' }, assetsInclude: ['**/*.wasm'], build: { target: 'es2022', chunkSizeWarningLimit: 900 }, test: { include: ['src/**/*.test.ts'] } } as import('vitest/config').ViteUserConfig);
