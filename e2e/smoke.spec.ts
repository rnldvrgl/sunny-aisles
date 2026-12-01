// Smoke tests: the game boots in a real browser, a solo shop opens its till, and two players can share a room.
import { test, expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';
import { SAVE_V } from '../shared/sim.ts';

const PREFS = { name: 'Tester', color: '#ff8fab', muted: true, coachOff: true,
  look: { skin: 1, hair: 0, hairColor: '#5a3d2e', eye: '#5a3d2e', shirt: '#fff7ee', apron: '#ff8fab', acc: 'none' } };

// Start with a returning player's prefs (so the character creator is skipped) and fail on any page error.
async function boot(page: Page, path: string, prefs: Partial<typeof PREFS> = {}): Promise<string[]> {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((prefs: typeof PREFS) => {
    if (!localStorage.getItem('sunnyAisles.prefs.v1')) localStorage.setItem('sunnyAisles.prefs.v1', JSON.stringify(prefs));
  }, { ...PREFS, ...prefs });
  // Don't wait for 'load': web fonts from the CDN can be slow. Wait for the game module instead.
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game);
  return errors;
}
// Centre of an element (for raw mouse taps that must go through whatever is on top).
async function centre(l: Locator): Promise<{ x: number; y: number }> {
  const b = await l.boundingBox();
  if (!b) throw new Error('element has no box');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}
const viewport = (page: Page) => page.viewportSize() ?? { width: 1280, height: 720 };
// The guide's tap blocker is four fixed panels inside #coach-block (which has no size of its own).
const blocking = (page: Page) => page.evaluate(() => !document.getElementById('coach-block')?.classList.contains('hidden'));

test('solo: the shop loads and the till opens', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await expect(page.locator('#game')).toBeVisible();
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me);
  const s = await page.evaluate(() => { const s = window.__game.host!.state; return { v: s.v, day: s.day, phase: s.phase, rng: typeof s.rng }; });
  expect(s).toEqual({ v: SAVE_V, day: 1, phase: 'closed', rng: 'number' });

  await page.locator('#btn-till').click();
  await expect(page.locator('#till-ui')).toBeVisible();
  await expect(page.locator('#till-panel')).not.toBeEmpty();
  await page.locator('#till-back').click();
  await expect(page.locator('#till-ui')).toBeHidden();
  expect(errors).toEqual([]);
});

test('till: scan into the bag, take the cash and count the change from the drawer', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me);
  // A stocked, open shop (test setup, not gameplay).
  await page.evaluate(() => {
    const h = window.__game.host!, s = h.state;
    Object.assign(s, { money: 1e6, level: 6, lights: true, mess: [] });
    s.cat.fed = true;
    h.send({ c: 'place', kind: 'fixture', type: 'wood', x: 4, y: 2 });
    for (const f of s.fixtures) f.rows = f.rows.map(() => ({ p: 'pasta', n: 12 }));
    h.send({ c: 'open' });
    s.spawnTimer = 0;
  });
  await page.locator('#btn-till').click();
  const till = () => page.evaluate(() => window.__game.host!.state.tills[0]);
  await expect.poll(async () => (await till()).stage, { timeout: 60_000 }).toBe('scan');

  // Scan through the game's own input path (Space scans the next item) and watch the bag fill.
  const n = (await till()).belt.length;
  for (let k = 0; k < n; k++) await page.keyboard.press('Space');
  await expect(page.getByText(`${n} in the bag`)).toBeVisible();
  await expect.poll(async () => (await till()).stage).toBe('pay');

  // Make this customer pay cash with a ₱500 note.
  await page.evaluate(() => { const t = window.__game.host!.state.tills[0]; t.method = 'cash'; t.given = 500; });
  await page.locator('#till-cash').click();
  await expect(page.locator('#till-drawer')).toBeVisible();
  const due = await page.evaluate(() => { const t = window.__game.host!.state.tills[0]; return Math.round((t.given - t.total) * 100) / 100; });

  // Count it out biggest first, the way a cashier would.
  let left = Math.round(due * 100);
  for (const d of [1000, 500, 200, 100, 50, 20, 10, 5, 1, 0.25]) {
    const name = d >= 1 ? '₱' + d.toLocaleString('en-US') : `${Math.round(d * 100)}¢`;
    while (left >= Math.round(d * 100)) { await page.locator('#till-drawer').getByRole('button', { name, exact: true }).click(); left -= Math.round(d * 100); }
  }
  await expect(page.getByText('Exactly right!')).toBeVisible();
  const exact0 = await page.evaluate(() => window.__game.host!.state.stats.exact);
  await page.locator('#till-give').click();
  await expect.poll(() => page.evaluate(() => window.__game.host!.state.stats.exact)).toBe(exact0 + 1);
  await expect.poll(async () => (await till()).stage).not.toBe('change');
  expect(errors).toEqual([]);
});

test('camera: dragging pans, the wheel zooms, and a drag is not a tap', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me);
  const vp = viewport(page);
  const cx = vp.width / 2, cy = vp.height / 2;
  const me = () => page.evaluate(() => { const p = window.__game.host!.state.players.me; return [p.x, p.y]; });
  const before = await me();

  await page.mouse.move(cx, cy);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(cx - i * 15, cy - i * 8);
  await page.mouse.up();
  const pan = await page.evaluate(() => ({ x: window.__game.world.pan.x, z: window.__game.world.pan.z }));
  expect(pan.x).toBeGreaterThan(0.5);   // dragged left: the view moves right
  expect(pan.z).toBeGreaterThan(0.2);   // dragged up: the view moves towards the front

  await page.mouse.wheel(0, -300);
  await expect.poll(() => page.evaluate(() => window.__game.world.zoomMul)).toBeLessThan(1);

  await page.waitForTimeout(400);
  expect(await me()).toEqual(before);    // the drag did not send the shopkeeper walking

  // A plain tap on the (empty) floor still walks there, and walking re-centres the camera.
  await page.mouse.click(cx + vp.width * 0.15, cy);
  await expect.poll(async () => JSON.stringify(await me())).not.toBe(JSON.stringify(before));
  expect(await page.evaluate(() => window.__game.world.pan.length())).toBe(0);
  expect(errors).toEqual([]);
});

test('guide: while Lola points at something, taps elsewhere are blocked', async ({ page }) => {
  const errors = await boot(page, '/?solo', { coachOff: false });
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me);
  await expect.poll(() => blocking(page)).toBe(true);   // step one points at Build

  // Tapping the Till button behind the guide does nothing...
  const till = await centre(page.locator('#btn-till'));
  await page.mouse.click(till.x, till.y);
  await page.waitForTimeout(300);
  await expect(page.locator('#till-ui')).toBeHidden();
  // ...and neither do keyboard shortcuts.
  await page.keyboard.press('KeyT');
  await page.waitForTimeout(300);
  await expect(page.locator('#till-ui')).toBeHidden();

  // The highlighted button works (it wobbles while highlighted, so tap its centre directly).
  const build = await centre(page.locator('#btn-edit'));
  await page.mouse.click(build.x, build.y);
  await expect(page.locator('#edit-done')).toBeVisible();

  // Skipping the guide frees the screen again.
  await page.locator('#coach-skip').click();
  await expect.poll(() => blocking(page)).toBe(false);
  expect(errors).toEqual([]);
});

test('co-op: a friend joins by room code and both see two players', async ({ page: host, playwright }, info) => {
  // The guest gets its own browser, like a second device: software WebGL in one shared GPU
  // process is too slow for two full game pages.
  const u = info.project.use;
  const other = await playwright.chromium.launch(u.launchOptions);
  const { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = u;
  const guest = await (await other.newContext({ baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch })).newPage();
  const hostErrors = await boot(host, '/');
  const guestErrors = await boot(guest, '/');

  await host.locator('#btn-create').click();
  const pill = host.locator('#hud-room b');
  await expect(pill).toHaveText(/^[A-Z]{4}$/);
  const code = (await pill.textContent()) ?? '';

  await guest.locator('#room-code').fill(code);
  await guest.locator('#btn-join').click();
  await expect(guest.locator('#hud-room b')).toHaveText(code);

  const players = (page: Page) => page.evaluate(() => Object.keys(window.__game?.host?.state?.players || {}).length);
  await expect.poll(() => players(host)).toBe(2);
  await expect.poll(() => players(guest)).toBe(2);
  expect(hostErrors).toEqual([]);
  expect(guestErrors).toEqual([]);
  await other.close();
});
