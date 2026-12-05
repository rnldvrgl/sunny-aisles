// The browser client is still partly plain JS (client/*.js), which the main type check skips. This runs
// TypeScript over it and fails only on names that don't exist (TS2304 "Cannot find name", TS2552 "did you
// mean"), the mistake that slips in when code moves to React. Other JS type complaints are ignored.
import { spawnSync } from 'node:child_process';
import { readdirSync } from 'node:fs';

const files = readdirSync('client').filter(f => f.endsWith('.js')).map(f => `client/${f}`);
const r = spawnSync(process.execPath, ['node_modules/typescript/bin/tsc', '--allowJs', '--checkJs', '--noEmit', '--target', 'es2022', '--module', 'esnext',
  '--moduleResolution', 'bundler', '--allowImportingTsExtensions', '--jsx', 'react-jsx', '--skipLibCheck',
  '--types', 'node', '--lib', 'ES2023,DOM,DOM.Iterable', ...files], { encoding: 'utf8' });
if (r.error || r.status === null) { console.error('Could not run tsc:', r.error || r.signal); process.exit(1); }
const missing = (r.stdout + r.stderr).split('\n').filter(l => /error TS(2304|2552)/.test(l));
if (missing.length) {
  console.error(`Unknown names in client JS (${missing.length}):\n` + missing.join('\n'));
  process.exit(1);
}
console.log(`client JS: no unknown names (${files.length} files)`);
