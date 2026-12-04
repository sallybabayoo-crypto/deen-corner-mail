import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// Production build (Netlify). Local preview uses vite.dev.config.ts, which adds the
// local-only helpers from ./dev — those are never part of a Netlify build.
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 5173, host: true },
  build: { target: 'es2022', sourcemap: false, cssMinify: true },
});
