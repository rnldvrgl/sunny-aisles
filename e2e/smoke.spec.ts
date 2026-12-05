// Smoke tests: the game boots in a real browser, a solo shop opens its till, and two players can share a room.
import { test, expect } from '@playwright/test';
import type { Page, Locator } from '@playwright/test';
import { SAVE_V } from '../shared/sim.ts';

// gfx: 'low' (1x pixels, small shadows): the tests run on software WebGL and don't need a sharp picture
const PREFS = { name: 'Tester', color: '#ff8fab', muted: true, coachOff: true, gfx: 'low',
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
  // poll on a timer: the default per-animation-frame polling can starve while software WebGL is busy
  await page.waitForFunction(() => window.__game, null, { polling: 250 });
  return errors;
}

test('solo: the shop loads and the till opens', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await expect(page.locator('#game')).toBeVisible();
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me, null, { polling: 250 });
  const s = await page.evaluate(() => { const s = window.__game.host!.state; return { v: s.v, day: s.day, phase: s.phase, rng: typeof s.rng }; });
  expect(s).toEqual({ v: SAVE_V, day: 1, phase: 'closed', rng: 'number' });

  await page.locator('#btn-till').click();
  await expect(page.locator('#till-ui')).toBeVisible();
  await expect(page.locator('#till-panel')).not.toBeEmpty();
  await page.locator('#till-back').click();
  await expect(page.locator('#till-ui')).toBeHidden();
  expect(errors).toEqual([]);
});

// The guide's tap blocker is four fixed panels inside #coach-block (which has no size of its own).
const blocking = (page: Page) => page.evaluate(() => !document.getElementById('coach-block')?.classList.contains('hidden'));
async function centre(locator: Locator): Promise<{ x: number; y: number }> {
  const b = await locator.boundingBox();
  if (!b) throw new Error('element has no box');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

test('guide: while Lola points at something, taps elsewhere are blocked', async ({ page }) => {
  const errors = await boot(page, '/?solo', { coachOff: false });
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me, null, { polling: 250 });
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
  // Two full game pages in two browsers on software WebGL: slow on a busy machine, so allow 2 minutes.
  test.setTimeout(120_000);
  // The guest gets its own browser, like a second device: software WebGL in one shared GPU
  // process is too slow for two full game pages.
  const u = info.project.use;
  const other = await playwright.chromium.launch(u.launchOptions);
  const { baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } = u;
  const guest = await (await other.newContext({ baseURL, viewport, userAgent, deviceScaleFactor, isMobile, hasTouch })).newPage();
  // named steps, so a slow or stuck run says where in the CI log
  const hostErrors = await test.step('host page boots', () => boot(host, '/'));
  const guestErrors = await test.step('guest page boots', () => boot(guest, '/'));

  const code = await test.step('host creates a room', async () => {
    await host.locator('#btn-create').click();
    const pill = host.locator('#hud-room b');
    await expect(pill).toHaveText(/^[A-Z]{4}$/);
    return (await pill.textContent()) ?? '';
  });

  await test.step('guest joins by code', async () => {
    await guest.locator('#room-code').fill(code);
    await guest.locator('#btn-join').click();
    await expect(guest.locator('#hud-room b')).toHaveText(code);
  });

  const players = (page: Page) => page.evaluate(() => Object.keys(window.__game?.host?.state?.players || {}).length);
  await test.step('both see two players', async () => {
    await expect.poll(() => players(host)).toBe(2);
    await expect.poll(() => players(guest)).toBe(2);
  });
  expect(hostErrors).toEqual([]);
  expect(guestErrors).toEqual([]);
  await other.close();
});

// A React panel end to end: a phone order rings, the crate packs from the shelves and pays when sent.
test('phone order: pack the crate and send it (React panel)', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me, null, { polling: 250 });
  await page.evaluate(() => {
    const h = window.__game.host!, s = h.state;
    s.money = 1e5; s.level = 4;
    h.send({ c: 'place', kind: 'fixture', type: 'wood', x: 12, y: 1 });
    for (const f of s.fixtures) f.rows = f.rows.map((_, i) => ({ p: ['pasta', 'rice', 'pasta'][i], n: 12 }));
    s.lights = true;   // the shop opens only with the lights on
    h.send({ c: 'open' });
    s.phoneTimer = 0.2;
  });
  await page.locator('#phone-chip').click();
  const crate = page.locator('#phone-body');
  await expect(crate.locator('[data-a=pack]').first()).toBeVisible();
  const money0 = await page.evaluate(() => window.__game.host!.state.money);
  // pack each item as many times as the order asks, waiting for the crate to update between taps
  const items = await page.evaluate(() => window.__game.host!.state.phone!.find(o => o.state === 'open')!.items);
  for (const it of items) for (let k = 1; k <= it.q; k++) {
    await crate.locator(`[data-a=pack][data-p=${it.p}]`).click();
    await expect(crate).toContainText(`${k}/${it.q}`);
  }
  await expect(crate.locator('[data-a=pack]:not([disabled])')).toHaveCount(0);
  await expect(crate).toContainText('Complete crate');
  await crate.locator('[data-a=send]').click();
  await expect(page.locator('#phone')).toBeHidden();
  const after = await page.evaluate(() => { const s = window.__game.host!.state; return { money: s.money, sent: s.phone!.some(o => o.state === 'sent') }; });
  expect(after.sent).toBe(true);
  expect(after.money).toBeGreaterThan(money0);
  expect(errors).toEqual([]);
});

// Staff panel (React): hire a helper, then train one of their skills.
test('staff: hire a janitor and train their speed (React panel)', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me, null, { polling: 250 });
  await page.evaluate(() => { const s = window.__game.host!.state; s.money = 1e6; s.level = 8; });
  await page.locator('#btn-staff').click();
  const panel = page.locator('#staff-body');
  await panel.locator('[data-a=hire][data-role=janitor]').click();
  const train = panel.locator('[data-a=skill][data-role=janitor][data-k=speed]');
  await expect(train).toBeVisible();
  await train.click();
  await expect.poll(() => page.evaluate(() => window.__game.host!.state.staff.janitor?.skills.speed)).toBe(2);
  await expect(panel.locator('[data-role=janitor]').first()).toContainText('Let go');
  expect(errors).toEqual([]);
});

// Notebook (React): raise a price, see the shopper % update, and reset it.
test('notebook: change a price and reset it (React panel)', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me, null, { polling: 250 });
  await page.locator('#btn-notebook').click();
  const book = page.locator('#notebook-body');
  const usual = await page.evaluate(() => window.__game.host!.state.prices.pasta);
  for (let i = 0; i < 40; i++) await book.locator('[data-a=price][data-p=pasta][data-d="1"]').click();
  await expect.poll(() => page.evaluate(() => window.__game.host!.state.prices.pasta)).toBe(usual + 40);
  await expect(book.locator('.row').first()).not.toContainText('100%');
  await book.locator('[data-a=reset][data-p=pasta]').click();
  await expect.poll(() => page.evaluate(() => window.__game.host!.state.prices.pasta)).toBe(usual);
  await page.locator('#notebook .tab[data-tab=friends]').click();
  await expect(book).toContainText('Loves');
  expect(errors).toEqual([]);
});

// Stockroom (React): boxes waiting at the door get carried in from the panel's button.
test('stockroom: bring the boxes in from the door (React panel)', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me, null, { polling: 250 });
  await page.evaluate(() => { const s = window.__game.host!.state; s.pallet.push({ p: 'rice', n: 12 }, { p: 'pasta', n: 12 }); });
  await page.locator('#hud-stock').click();
  const room = page.locator('#stockroom-body');
  await expect(room).toContainText('2 boxes waiting at the door');
  await room.locator('[data-a=unload]').click();
  await expect(page.locator('#stockroom')).toBeHidden();
  // the shopkeeper walks to the door, then the boxes go onto the racks
  await expect.poll(() => page.evaluate(() => window.__game.host!.state.stock.length), { timeout: 30000 }).toBe(2);
  expect(errors).toEqual([]);
});
