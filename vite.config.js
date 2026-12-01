// Vite builds the browser game from client/ into dist/, which server.js serves.
// `npm run dev` runs this dev server (hot reload) next to the co-op server, and proxies /ws to it.
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const SERVER = `localhost:${process.env.PORT || 3000}`;

export default defineConfig({
  root: 'client',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    chunkSizeWarningLimit: 800,   // three.js alone is ~500 kB minified (~130 kB gzipped)
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'client/index.html'),
        styleTest: resolve(import.meta.dirname, 'client/style-test.html'),
      },
    },
  },
  server: {
    port: 5173,
    proxy: { '/ws': { target: `ws://${SERVER}`, ws: true } },
  },
});
