// Smoke tests: the game boots in a real browser, a solo shop opens its till, and two players can share a room.
import { test, expect } from '@playwright/test';

const PREFS = { name: 'Tester', color: '#ff8fab', muted: true, coachOff: true,
  look: { skin: 1, hair: 0, hairColor: '#5a3d2e', eye: '#5a3d2e', shirt: '#fff7ee', apron: '#ff8fab', acc: 'none' } };

// Start with a returning player's prefs (so the character creator is skipped) and fail on any page error.
async function boot(page, path) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript((prefs) => {
    if (!localStorage.getItem('sunnyAisles.prefs.v1')) localStorage.setItem('sunnyAisles.prefs.v1', JSON.stringify(prefs));
  }, PREFS);
  // Don't wait for 'load': web fonts from the CDN can be slow. Wait for the game module instead.
  await page.goto(path, { waitUntil: 'domcontentloaded' });
  await page.waitForFunction(() => window.__game);
  return errors;
}

test('solo: the shop loads and the till opens', async ({ page }) => {
  const errors = await boot(page, '/?solo');
  await expect(page.locator('#game')).toBeVisible();
  await page.waitForFunction(() => window.__game?.host?.state?.players?.me);
  const s = await page.evaluate(() => { const s = window.__game.host.state; return { v: s.v, day: s.day, phase: s.phase, rng: typeof s.rng }; });
  expect(s).toEqual({ v: 6, day: 1, phase: 'closed', rng: 'number' });

  await page.locator('#btn-till').click();
  await expect(page.locator('#till-ui')).toBeVisible();
  await expect(page.locator('#till-panel')).not.toBeEmpty();
  await page.locator('#till-back').click();
  await expect(page.locator('#till-ui')).toBeHidden();
  expect(errors).toEqual([]);
});

test('co-op: a friend joins by room code and both see two players', async ({ page: host, playwright }, info) => {
  // The guest gets its own browser, like a second device: software WebGL in one shared GPU
  // process is too slow for two full game pages.
  const u = info.project.use;
  const other = await playwright.chromium.launch(u.launchOptions);
  const pickKeys = ['baseURL', 'viewport', 'userAgent', 'deviceScaleFactor', 'isMobile', 'hasTouch'];
  const guest = await (await other.newContext(Object.fromEntries(pickKeys.filter(k => k in u).map(k => [k, u[k]])))).newPage();
  const hostErrors = await boot(host, '/');
  const guestErrors = await boot(guest, '/');

  await host.locator('#btn-create').click();
  const pill = host.locator('#hud-room b');
  await expect(pill).toHaveText(/^[A-Z]{4}$/);
  const code = await pill.textContent();

  await guest.locator('#room-code').fill(code);
  await guest.locator('#btn-join').click();
  await expect(guest.locator('#hud-room b')).toHaveText(code);

  const players = (page) => page.evaluate(() => Object.keys(window.__game?.host?.state?.players || {}).length);
  await expect.poll(() => players(host)).toBe(2);
  await expect.poll(() => players(guest)).toBe(2);
  expect(hostErrors).toEqual([]);
  expect(guestErrors).toEqual([]);
  await other.close();
});
