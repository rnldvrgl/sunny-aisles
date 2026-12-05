// Generating the sheets in the Gemini app (your own Google account, no API key): turns art-src/gemini-jobs.json
// (from gemini-jobs.ts) into one Playwright snippet per sheet, in .playwright-mcp/jobs/. Each snippet opens a
// fresh Gemini chat in image mode, attaches the job's reference images, sends the prompt, waits for the image
// and downloads it full size to art-src/raw/<sheet>.jpg. Claude runs them in its Playwright browser
// (browser_run_code_unsafe with the file), where you're signed in to Gemini. Then: slice-sheets.ts.
//
//   node scripts/art/gemini-jobs.ts && node scripts/art/gemini-browser-jobs.cjs
const fs = require('fs');
const jobs = require('../../art-src/gemini-jobs.json');
const OUT = __dirname + '/../../.playwright-mcp/jobs';
fs.mkdirSync(OUT, { recursive: true });
for (const j of jobs) {
  const refs = j.refs.map(r => 'D:/Projects/sunny-aisles/art-src/raw/' + r);
  const code = `async (page) => {
  const job = ${JSON.stringify({ name: j.name, refs, text: 'Please create this image. ' + j.text })};
  // a fresh chat for every sheet (Gemini carries characters over from earlier images in a chat), in image mode
  await page.goto('https://gemini.google.com/app'); await page.waitForTimeout(4000);
  await page.getByRole('button', { name: 'Upload & tools' }).click(); await page.waitForTimeout(1200);
  await page.getByRole('menuitemcheckbox', { name: /Create image/ }).click(); await page.waitForTimeout(1500);
  const imgs = page.locator('model-response img');
  const before = await imgs.count();
  if (job.refs.length) { await page.locator('input[type=file][accept^="image/"]').first().setInputFiles(job.refs); await page.waitForTimeout(3000 + 3000 * job.refs.length); }
  const box = page.getByRole('textbox', { name: 'Enter a prompt for Gemini' });
  await box.click(); await box.fill(job.text); await page.waitForTimeout(800);
  await page.keyboard.press('Enter');
  // make sure it went: if the text is still in the box (an upload was still going), send again
  for (let k = 0; k < 5; k++) { await page.waitForTimeout(3000); if (!(await box.innerText()).trim()) break; await box.click(); await page.keyboard.press('Enter'); }
  if ((await box.innerText()).trim()) return { name: job.name, ok: false, why: 'not sent' };
  const t0 = Date.now();
  // the reply is done when a new image shows up (it can take a few minutes); an error reply has none
  while (Date.now() - t0 < 330000 && await imgs.count() <= before) await page.waitForTimeout(5000);
  if (await imgs.count() <= before) return { name: job.name, ok: false, why: 'no new image', secs: Math.round((Date.now() - t0) / 1000) };
  await page.waitForTimeout(4000);
  const last = imgs.last();
  await last.scrollIntoViewIfNeeded(); await last.hover(); await page.waitForTimeout(800);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: /Download full size image/ }).last().click({ force: true })]);
  await dl.saveAs('D:/Projects/sunny-aisles/art-src/raw/' + job.name + '.jpg');
  return { name: job.name, ok: true, secs: Math.round((Date.now() - t0) / 1000) };
}`;
  fs.writeFileSync(`${OUT}/${j.name}.js`, code);
}
console.log('wrote', jobs.length);
