import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Every dependency resolves from npm, so the only alias is the app's own `@/`. To develop
// against a sibling checkout, `npm link ../bil-lbx` (or ../weasel, ../obwat) —
// and remember consumers use built `dist/`, so build the sibling after edits.
export default defineConfig({
  // Served from https://orochi235.github.io/lbx-editor/ on Pages; root locally.
  base: process.env.GITHUB_ACTIONS ? '/lbx-editor/' : '/',
  plugins: [react()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  server: { host: '::', port: 5180 },
});
