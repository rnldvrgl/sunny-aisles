// Vite builds the browser game from client/ into dist/, which server.ts serves. Files in client/public
// (the painted art sheets) are copied as-is and served from the site root.
// `npm run dev` runs this dev server (hot reload) next to the co-op server, and proxies /ws to it.
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { resolve } from 'node:path';

const SERVER = `localhost:${process.env.PORT || 3000}`;

export default defineConfig({
  root: 'client',
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': resolve(import.meta.dirname, 'client/src') } },
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',             // main.js waits for the sprite sheet with a top-level await
    chunkSizeWarningLimit: 1200,  // three.js ~500 kB + React ~190 kB minified (~300 kB gzipped in all)
  },
  server: {
    port: 5173,
    proxy: { '/ws': { target: `ws://${SERVER}`, ws: true } },
  },
});
