// Vite builds the browser game from client/ into dist/, which server.js serves. Files in client/public
// (the painted art sheets) are copied as-is and served from the site root.
// `npm run dev` runs this dev server (hot reload) next to the co-op server, and proxies /ws to it.
import { defineConfig } from 'vite';

const SERVER = `localhost:${process.env.PORT || 3000}`;

export default defineConfig({
  root: 'client',
  build: {
    outDir: '../dist',
    emptyOutDir: true,
    target: 'es2022',             // main.js waits for the sprite sheet with a top-level await
    chunkSizeWarningLimit: 800,   // three.js alone is ~500 kB minified (~130 kB gzipped)
  },
  server: {
    port: 5173,
    proxy: { '/ws': { target: `ws://${SERVER}`, ws: true } },
  },
});
