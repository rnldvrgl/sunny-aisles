// Turns docs/ART_REQUESTS.md into a list of image jobs (sheet name, reference images, full prompt text),
// written to art-src/gemini-jobs.json, for generating the sheets in the Gemini app one by one.
//
//   node scripts/art/gemini-jobs.ts
import { readFileSync, writeFileSync } from 'node:fs';

const md = readFileSync('docs/ART_REQUESTS.md', 'utf8').replace(/\r\n/g, '\n');
// the quoted block right after a heading
const quoteAfter = (heading: string): string => {
  const at = md.indexOf(heading);
  if (at < 0) throw new Error(`missing section: ${heading}`);
  const lines = md.slice(at).split('\n').slice(1);
  const start = lines.findIndex(l => l.startsWith('> '));
  const out: string[] = [];
  for (const l of lines.slice(start)) { if (!l.startsWith('>')) break; out.push(l.replace(/^> ?/, '')); }
  return out.join(' ').replace(/\s+/g, ' ').trim();
};
const STYLE = quoteAfter('## Style block');
const PRODUCT_STYLE = quoteAfter('## Product style block');

interface Job { name: string; refs: string[]; text: string }
const jobs: Job[] = [];
// each prompt: a bold heading with the sheet name, an optional "Attach ..." line, then the quoted prompt
const re = /\*\*(?:\d+|P\d+)\. `([\w.]+)`\*\*[^\n]*\n([\s\S]*?)(?=\n\*\*(?:\d+|P\d+)\. `|\n## |$)/g;
for (const m of md.matchAll(re)) {
  const [, file, body] = m;
  const quote = body.split('\n').filter(l => l.startsWith('>')).map(l => l.replace(/^> ?/, '')).join(' ').replace(/\s+/g, ' ').trim();
  const attach = (m[0].match(/Attach ([^\n]*)/) || [])[1] || '';
  const refs = [...attach.matchAll(/`([\w./]+\.(?:jpg|png))`/g)].map(r => r[1]);
  const product = quote.startsWith('[product style block]');
  const text = product ? quote.replace('[product style block]', PRODUCT_STYLE) : quote.replace(/^\[style block[^\]]*\]/, STYLE);
  jobs.push({ name: file.replace(/\.png$/, ''), refs: refs.length ? refs : product ? ['sheet.jpg', 'extras.jpg'] : [], text });
}
writeFileSync('art-src/gemini-jobs.json', JSON.stringify(jobs, null, 1));
console.log(jobs.length, 'jobs:', jobs.map(j => `${j.name}(${j.refs.join('+') || '-'})`).join(' '));
