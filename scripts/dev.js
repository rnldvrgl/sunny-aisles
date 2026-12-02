// `npm run dev`: the co-op server (restarts on changes) plus Vite's dev server with hot reload.
// Open http://localhost:5173. Ctrl+C stops both.
import { spawn } from 'node:child_process';

const procs = [
  spawn(process.execPath, ['--watch-path=server.js', '--watch-path=shared', 'server.js'], { stdio: 'inherit', env: { ...process.env, SA_DEV: '1' } }),
  spawn(process.execPath, ['node_modules/vite/bin/vite.js'], { stdio: 'inherit' }),
];
const stop = () => { for (const p of procs) p.kill(); process.exit(0); };
process.on('SIGINT', stop); process.on('SIGTERM', stop);
for (const p of procs) p.on('exit', (code) => { if (code) stop(); });
