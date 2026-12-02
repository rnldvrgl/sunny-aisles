import * as D from '../shared/data.ts';
import {
  createGame, restoreGame, addPlayer, removePlayer, command, step, movePlayer, serialize, round2, playerSpeed,
  grid, bfs, walkable, canPlace, fixtureCenter, stockCount, storageCap, boxesUsed, available, accessTiles, prepList, dailyWages, WEATHER,
} from '../shared/sim.ts';
import { STORY, ACHIEVEMENTS, dailyProgress, cozy, hearts } from '../shared/missions.ts';
import { World, setCharStyle } from './render3d.js';
import { sheetReady, hasSpr, sprURL } from './sheet.js';
await sheetReady;                 // the painted sprite sheet (falls back to drawn art if it fails to load)
import { icon, pimg, iconize, iconDefs, setProductEmoji } from './art.js';
setProductEmoji(D.PRODUCTS);
import { audio, setAmbience } from './audio.js';
import { createDebugOverlay } from './debug.js';
import './src/mount.tsx';                                     // the React UI (panels move over one by one, #19)
import { publishGame, bindActions } from './src/game/bridge.ts';

// ---- drawn peso notes and coins (for the till and the closing-time games)
const NOTE_C = { 1000: '#7fb3e0', 500: '#f2c94c', 200: '#8ccf86', 100: '#b9a3e3', 50: '#f08a7a', 20: '#f4a261' };
const COIN_C = { 10: ['#e8d08a', '#c9c2b8'], 5: ['#f0cf6a', '#d9b44a'], 1: ['#d6dbe2', '#b4bcc8'], 0.25: ['#e3ad7c', '#c48a58'] };
function moneySVG(v) {
  const sn = v >= 50 ? 'note_' + v : v === 0.25 ? 'coin_025' : 'coin_' + v;
  if (sn && hasSpr(sn)) return `<img class="${v >= 50 ? 'note-svg' : 'coin-svg'} spr-money" src="${sprURL(sn)}" alt="" draggable="false">`;
  if (v >= 20) {
    const c = NOTE_C[v] || '#9fd3bd';
    return `<svg class="note-svg" viewBox="0 0 120 60"><rect x="3" y="3" width="114" height="54" rx="8" fill="${c}" stroke="#5a3d2e" stroke-width="3"/>
      <rect x="10" y="10" width="100" height="40" rx="5" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="2.5"/>
      <circle cx="34" cy="30" r="13" fill="rgba(255,255,255,.55)" stroke="#5a3d2e" stroke-width="2"/><text x="34" y="36" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="15" fill="#5a3d2e">₱</text>
      <text x="84" y="38" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="22" fill="#5a3d2e">${v}</text></svg>`;
  }
  const [a, b] = COIN_C[v] || ['#ddd', '#bbb'];
  return `<svg class="coin-svg" viewBox="0 0 60 60"><circle cx="30" cy="30" r="26" fill="${b}" stroke="#5a3d2e" stroke-width="3"/><circle cx="30" cy="30" r="19" fill="${a}"/>
    <text x="30" y="36" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="${v < 1 ? 13 : 17}" fill="#5a3d2e">${v < 1 ? '25¢' : '₱' + v}</text>
    <ellipse cx="22" cy="20" rx="6" ry="3" fill="#fff" fill-opacity=".55" transform="rotate(-30 22 20)"/></svg>`;
}
const splitMoney = (amt) => { const out = []; let r = Math.round(amt * 100) / 100; for (const v of D.DENOMS) while (r >= v - 1e-6 && out.length < 8) { out.push(v); r = Math.round((r - v) * 100) / 100; } return out; };
// Fly a copy of some art from one spot to another along a soft arc.
function flyArt(html, from, to, opts = {}) {
  const el = document.createElement('div');
  el.className = 'fly-art ' + (opts.cls || ''); el.innerHTML = html;
  el.style.left = from.x + 'px'; el.style.top = from.y + 'px';
  document.body.appendChild(el);
  const dx = to.x - from.x, dy = to.y - from.y, lift = opts.lift ?? -80;
  const anim = el.animate([
    { transform: 'translate(-50%, -50%) scale(1) rotate(0deg)', opacity: 1 },
    { transform: `translate(calc(-50% + ${dx * 0.5}px), calc(-50% + ${dy * 0.5 + lift}px)) scale(${opts.mid ?? 1.15}) rotate(${opts.spin ?? 12}deg)`, opacity: 1, offset: 0.5 },
    { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(${opts.end ?? 0.8}) rotate(0deg)`, opacity: opts.fade ? 0 : 1 },
  ], { duration: opts.ms || 520, easing: 'cubic-bezier(.3,.7,.4,1)' });
  anim.onfinish = () => { el.remove(); opts.done && opts.done(); };
}
function coinBurst(from, n) {
  const pill = document.querySelector('.money-pill .coin') || document.querySelector('.money-pill');
  if (!pill || !from) return;
  const to = centerOf(pill);
  for (let i = 0; i < n; i++) {
    const sx = from.x + (Math.random() - 0.5) * 60, sy = from.y + (Math.random() - 0.5) * 30;
    setTimeout(() => {
      // pop up first, then sweep into the money counter
      flyArt(icon('coin'), { x: sx, y: sy }, to, { cls: 'c coin-fly', ms: 650 + Math.random() * 200, lift: -120 - Math.random() * 80, mid: 1.35, end: 0.55, spin: 25, done: () => { if (i % 2 === 0) SFX.coin(); } });
    }, i * 70);
  }
}
const centerOf = (el) => { const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; };

const $ = (s) => document.querySelector(s);
// The save format version lives inside the save (s.v) and is upgraded by migrate() in sim.js.
// Saves from before v6 used a versioned key; it is read as a fallback and kept as a backup.
const SAVE_KEY = 'sunnyAisles.save', LEGACY_SAVE_KEY = 'sunnyAisles.save.v5';
const PREF_KEY = 'sunnyAisles.prefs.v1';
const P = (id) => D.PRODUCT_BY_ID[id];
const money = (v) => D.peso(v);
const key = (x, y) => x + ',' + y;

// ---------------------------------------------------------------- storage
function loadJSON(k) { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } }
const loadSave = () => loadJSON(SAVE_KEY) || loadJSON(LEGACY_SAVE_KEY);
function saveJSON(k, v) { try { localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch { /* storage unavailable */ } }
const prefs = Object.assign({ name: '', color: D.PLAYER_COLORS[0], muted: false }, loadJSON(PREF_KEY));
const savePrefs = () => saveJSON(PREF_KEY, prefs);
// The only look choice is girl or boy; everything else comes from the painted sheets (the girl is
// 3D-rendered). Older saved looks keep just their body; the old 3D-chibi option is gone.
prefs.look = { body: prefs.look && prefs.look.body === 'boy' ? 'boy' : 'girl' }; delete prefs.charStyle;
setCharStyle('sprite');

// ---------------------------------------------------------------- audio (see audio.js)
audio.setSfx(!prefs.muted);
audio.setMusic(!prefs.musicOff);
const SFX = new Proxy({}, { get: (_, k) => (audio.has(k) ? () => audio.play(k) : undefined) });
const stockTick = (n, cap) => audio.play('stockTick', n, cap);

// ---------------------------------------------------------------- hosts
class LocalHost {
  constructor(saved) {
    this.solo = true; this.me = 'me';
    this.state = saved ? restoreGame(saved) : createGame();
    addPlayer(this.state, 'me', prefs.name, prefs.color, prefs.look);
    this.saveTimer = 0;
  }
  get self() { return this.state.players.me; }
  send(cmd) { command(this.state, this.me, cmd); }
  update(dt, paused) {
    if (!paused) step(this.state, dt);
    this.saveTimer += dt;
    if (this.saveTimer > 5) { this.saveTimer = 0; this.save(); }
    return this.state.events.splice(0);
  }
  save() { saveJSON(SAVE_KEY, serialize(this.state, { players: {}, customers: [], events: [] })); }
}

class NetHost {
  constructor(mode, code, onReady, onError) {
    this.solo = false; this.me = null; this.room = null; this.state = null; this.self = null;
    this.events = []; this.posTimer = 0; this.lastSent = '';
    const proto = location.protocol === 'https:' ? 'wss' : 'ws';
    this.ws = new WebSocket(`${proto}://${location.host}/ws`);
    this.ws.onopen = () => this.ws.send(JSON.stringify(mode === 'create'
      ? { t: 'create', name: prefs.name, color: prefs.color, look: prefs.look, shop: prefs.shop }
      : { t: 'join', room: code, name: prefs.name, color: prefs.color, look: prefs.look }));
    this.ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.t === 'welcome') { this.me = msg.you; this.room = msg.room; }
      else if (msg.t === 'error') { onError(msg.text); this.ws.close(); }
      else if (msg.t === 's') {
        this.state = msg;
        this.events.push(...msg.events);
        const mine = msg.players[this.me];
        if (mine && !this.self) {
          this.self = { x: mine.x, y: mine.y, fx: mine.fx, fy: mine.fy, ax: mine.ax, ay: mine.ay };
          onReady(this);
        }
      }
    };
    this.ws.onclose = () => { if (this.self) disconnected(); else onError('Could not connect to the server'); };
  }
  send(cmd) { if (this.ws.readyState === 1) this.ws.send(JSON.stringify({ t: 'cmd', ...cmd })); }
  update(dt) {
    this.posTimer += dt;
    if (this.posTimer >= 0.05 && this.self) {
      this.posTimer = 0;
      const p = this.self;
      const msg = JSON.stringify({ t: 'pos', x: r3(p.x), y: r3(p.y), fx: p.fx, fy: p.fy, ax: p.ax, ay: p.ay });
      if (msg !== this.lastSent && this.ws.readyState === 1) { this.ws.send(msg); this.lastSent = msg; }
    }
    return this.events.splice(0);
  }
}
const r3 = (v) => Math.round(v * 1000) / 1000;

let host = null, world = null;
const S = () => host.state;
function myView() {
  const p = S().players[host.me];
  if (!p) return null;
  return host.solo ? p : { ...p, ...host.self };
}

// ---------------------------------------------------------------- title & character creator
// Drawn icons for every [data-icon] in the page.
document.body.insertAdjacentHTML('afterbegin', iconDefs());
document.querySelectorAll('[data-icon]').forEach(el => { el.innerHTML = icon(el.dataset.icon); });
// static text in the page: emoji become drawn icons too
document.querySelectorAll('h2, h3, button, .hint, label, p, b, span').forEach(el => { if (!el.children.length && /\p{Extended_Pictographic}/u.test(el.textContent)) el.innerHTML = iconize(el.innerHTML); });

const hasSave = () => !!loadSave();
function renderTitle() {
  $('#btn-continue').classList.toggle('hidden', !hasSave());
  const who = $('#title-who');
  who.classList.toggle('hidden', !prefs.name);
  if (prefs.name) who.innerHTML = `Hi, <b>${escapeHtml(prefs.name || 'Shopkeeper')}</b>! <button class="link-btn" id="btn-edit-char">Change</button>`;
  const e = $('#btn-edit-char'); if (e) e.onclick = () => openCreator(() => showTitle());
}
const escapeHtml = (t) => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function titleError(text) { $('#title-error').textContent = text || ''; }
function showTitle() { $('#creator').classList.add('hidden'); $('#title').classList.remove('hidden'); titleView = 'title'; renderTitle(); }

$('#btn-continue').onclick = () => startSolo(loadSave());
let confirmNew = false;
$('#btn-solo').onclick = (e) => {
  if (hasSave() && !confirmNew) { confirmNew = true; e.target.textContent = 'Start over? Tap again'; return; }
  openCreator(() => startSolo(null));
};
$('#btn-create').onclick = () => prefs.name ? startNet('create') : openCreator(() => startNet('create'));
$('#btn-join').onclick = () => {
  const code = $('#room-code').value.trim().toUpperCase();
  if (code.length !== 4) return titleError('Enter the 4-letter room code');
  prefs.name ? startNet('join', code) : openCreator(() => startNet('join', code));
};
$('#room-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#btn-join').click(); });

let creatorThen = null;
// Before the first shop: girl or boy, your name and the shop's name.
let bodyDraft = 'girl';
const renderBody = () => document.querySelectorAll('#cr-body [data-body]').forEach(b => b.classList.toggle('sel', b.dataset.body === bodyDraft));
$('#cr-body').addEventListener('click', (e) => { const b = e.target.closest('[data-body]'); if (b) { bodyDraft = b.dataset.body; renderBody(); SFX.click(); } });
function openCreator(then) {
  creatorThen = then;
  bodyDraft = prefs.look.body; renderBody();
  $('#cr-name').value = prefs.name || '';
  $('#cr-shop').value = prefs.shop || '';
  $('#title').classList.add('hidden');
  $('#creator').classList.remove('hidden');
  titleView = 'creator';
  setTimeout(() => $('#cr-name').focus(), 50);
}
$('#cr-back').onclick = () => showTitle();
$('#cr-go').onclick = () => {
  prefs.look = { body: bodyDraft };
  prefs.name = $('#cr-name').value.trim() || 'Shopkeeper';
  prefs.shop = $('#cr-shop').value.trim() || 'Sunny Aisles';
  savePrefs();
  $('#creator').classList.add('hidden');
  const then = creatorThen; creatorThen = null;
  if (then) then();
};
for (const id of ['#cr-name', '#cr-shop']) $(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') $('#cr-go').click(); });

function ensureWorld() {
  if (world) return true;
  try { world = new World($('#game')); if (prefs.gfx && prefs.gfx !== 'auto') world.setQuality(prefs.gfx); return true; }
  catch (err) { console.error(err); titleError('Your browser could not start 3D graphics (WebGL).'); return false; }
}
function startSolo(saved) {
  if (!ensureWorld()) return;
  try { host = new LocalHost(saved); }
  catch (err) { console.error(err); return titleError(err.message || 'This save could not be loaded'); }
  if (!saved) { host.state.shopName = prefs.shop || 'Sunny Aisles'; prefs.coachOff = false; prefs.coachDone = false; savePrefs(); }
  enterGame();
}
function startNet(mode, code) {
  if (location.protocol === 'file:') return titleError('Co-op needs the server: run "npm start" and open http://localhost:3000');
  if (!ensureWorld()) return;
  $('#title').classList.remove('hidden'); titleView = 'title';
  titleError('Connecting…');
  new NetHost(mode, code, (ready) => {
    host = ready; titleError(''); enterGame();
    const pill = $('#hud-room'); pill.classList.remove('hidden'); pill.querySelector('b').textContent = ready.room;
    if (mode === 'create') bigToast(`Room ${ready.room} created: share the code with friends!`);
  }, (err) => titleError(err));
}
function enterGame() {
  $('#title').classList.add('hidden');
  $('#creator').classList.add('hidden');
  setView('world');   // the camera flies in from the street
}

// A lively shop front behind the title screen.
let titleView = 'title', demo = null;
function makeDemo() {
  const s = createGame();
  addPlayer(s, 'demo', 'demo', '#fff');
  Object.assign(s, { money: 1e7, level: 10, zone: 2, lights: true, mess: [] });
  for (const k of Object.keys(s.licenses)) s.licenses[k] = true;
  const place = (type, x, y, rows) => { command(s, 'demo', { c: 'place', kind: 'fixture', type, x, y }); const f = s.fixtures[s.fixtures.length - 1]; if (f) rows.forEach((p, i) => { f.rows[i] = { p, n: 12 }; }); };
  place('wood', 4, 1, ['pasta', 'rice', 'soup']); place('cooler', 12, 1, ['soda', 'juice', 'milk']); place('candy', 6, 6, ['lolly', 'choc']);
  place('produce', 10, 6, ['apple', 'banana']); place('bread', 14, 1, ['bread', 'croissant', 'baguette']);
  command(s, 'demo', { c: 'place', kind: 'decor', type: 'plant', x: 1, y: 1 });
  removePlayer(s, 'demo');
  s.cat.fed = true;
  s.stock = ['pasta', 'rice', 'soup', 'soda', 'juice', 'milk', 'lolly', 'choc', 'apple', 'banana', 'bread', 'croissant', 'baguette'].map(p => ({ p, n: 24 }));
  s.tills.forEach(t => { t.open = true; t.staff = true; });
  s.staff.stocker = { role: 'stocker', name: 'Sol', trait: 'Waters the plants', skills: { speed: 3, focus: 1, charm: 1 }, x: 6.5, y: 6.5, fx: 0, fy: 1, task: null, t: 0, carry: null, _path: [] };
  s.phase = 'open'; s.time = 40; s.spawnTimer = 0.5;
  return s;
}
if (ensureWorld()) { demo = makeDemo(); renderTitle(); }
function disconnected() { bigToast('Disconnected from the server'); setTimeout(() => location.reload(), 2500); }
window.addEventListener('beforeunload', () => { if (host && host.solo) host.save(); });

// ---------------------------------------------------------------- toasts & messages
let lastToast = '', lastToastAt = 0;
// A short buzz on phones that support it (off in the pause menu).
const buzz = (ms) => { if (prefs.noBuzz || !navigator.vibrate) return; try { navigator.vibrate(ms); } catch { /* not allowed */ } };
// Confetti from a screen point (default: the top middle). Pure CSS, removed when it lands.
const CONFETTI = ['#ff8fab', '#ffd166', '#7ec4cf', '#95d5b2', '#b39cd0', '#f4a261'];
function confetti(n = 36, from = { x: innerWidth / 2, y: innerHeight * 0.28 }) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('i');
    el.className = 'confetti';
    const a = Math.random() * Math.PI * 2, v = 140 + Math.random() * 220;
    el.style.cssText = `left:${from.x}px;top:${from.y}px;background:${CONFETTI[i % CONFETTI.length]};--dx:${Math.cos(a) * v}px;--dy:${Math.sin(a) * v * 0.6 - 120}px;--r:${Math.random() * 720 - 360}deg;animation-delay:${Math.random() * 80}ms`;
    document.body.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}
const topMid = () => ({ x: innerWidth / 2, y: Math.min(160, innerHeight * 0.2) });
function toast(text, big) {
  const now = performance.now();
  if (text === lastToast && now - lastToastAt < 2500) return;
  lastToast = text; lastToastAt = now;
  const el = document.createElement('div');
  el.className = 'toast' + (big ? ' big' : '');
  el.innerHTML = iconize(escapeHtml(text));
  $('#toasts').appendChild(el);
  setTimeout(() => el.remove(), 3100);
  while ($('#toasts').children.length > 4) $('#toasts').firstChild.remove();
}
const bigToast = (t) => toast(t, true);

let msgTimer = 0;
function shelfMessage(text, sub, go) {
  const el = $('#sh-msg');
  el.innerHTML = `<b>${text}</b>${sub ? `<div class="sub">${sub}</div>` : ''}${go ? '<div class="go" data-go="whole">Order from the wholesaler with the 🧺 button</div>' : ''}`;
  el.classList.remove('hidden');
  msgTimer = 4.5;
}
$('#sh-msg').addEventListener('click', (e) => { if (e.target.dataset.go) openModal('whole'); });

function handleEvent(ev) {
  const mine = !ev.player || ev.player === host.me;
  if (ev.type === 'unload' || ev.type === 'take') world.event(ev, S());
  if (ev.type === 'stock' && ev.player === host.me && view === 'shelf' && /^\+\d+$/.test(ev.text || '')) {
    const amt = Number(ev.text.slice(1)), row = S().fixtures.find(f => f.id === ev.f)?.rows[ev.r];
    if (row) for (let i = Math.max(0, amt - 6); i < amt; i++) world.event({ type: 'stock', f: ev.f, r: ev.r, slot: ev.n - amt + i, p: row.p }, S());
  }
  switch (ev.type) {
    case 'toast': case 'order': case 'unload': case 'sell': if (mine && ev.text) toast(ev.text); break;
    case 'shelfMsg':
      if (!mine) break;
      if (view === 'shelf') { stopHold(); shelfMessage(ev.text, ev.sub, /stockroom/i.test(ev.text)); }
      else toast(ev.text);
      break;
    case 'place':
      if (mine && ev.id && view === 'edit') { Object.assign(edit, { armed: null, ghost: null, sel: { kind: ev.kind, id: ev.id }, moving: false, confirmSell: false }); editSig = ''; }
      break;
    case 'stored': world.floatText(ev.x, ev.y, ev.text, '#9a6a12', 1.6); break;
    case 'rush': if (ev.text) bigToast(ev.text); buzz(15); break;
    case 'phone': if (ev.text) bigToast(ev.text); SFX.mail(); setTimeout(() => SFX.mail(), 450); buzz([30, 60, 30]); break;
    case 'phoneSent': if (ev.text) bigToast(ev.text); if (view === 'world') coinBurst(topMid(), 6); break;
    case 'dayStart': if (ev.text) bigToast(ev.text); if (S().today && view === 'world') setTimeout(() => { if (!anyModal()) openModal('today'); }, 600); break;
    case 'unlock': case 'closing': case 'closed': case 'open': case 'delivery': case 'hired': case 'mail':
      if (ev.text) bigToast(ev.text); break;
    // rewards: coins fly into your money; the big ones get confetti too
    case 'mission': case 'prep':
      if (ev.text) bigToast(ev.text);
      if (view === 'world') coinBurst(topMid(), 6); buzz(15);
      break;
    case 'achievement':
      if (ev.text) bigToast(ev.text);
      confetti(40); coinBurst(topMid(), 8); buzz([20, 40, 20]);
      break;
    case 'friend':
      if (ev.text) bigToast(ev.text);
      if (ev.x != null) { world.floatText(ev.x, ev.y, '💛💛💛', '#e8775a', 1.9); if (view === 'world') confetti(24, world.project(ev.x, 1.4, ev.y)); }
      buzz([15, 30, 15]);
      break;
    case 'like': if (ev.x != null) world.floatText(ev.x, ev.y, '💛', '#e8775a', 1.7); break;
    case 'greet': world.floatText(ev.x, ev.y, `Hi, ${prefs.name || 'shopkeeper'}! 👋`, '#7a4a10', 1.9); break;
    case 'catVisit': world.floatText(ev.x, ev.y, '😻', '#e86c6c', 1.2); break;
    case 'levelUp': levelUpQueue.push(ev); break;
    case 'squish': case 'perfectBag': if (view === 'till') toast(ev.text); break;
    case 'cash':
      world.floatText(ev.x, ev.y, ev.text, '#2f7d58');
      if (view === 'till' || view === 'world') coinBurst(world.project(ev.x, 1.1, ev.y), 3 + Math.min(7, ev.combo || 0) + (ev.exact ? 2 : 0));
      if (ev.tip > 0) setTimeout(() => world.floatText(ev.x, ev.y, `+${money(ev.tip)} tip${ev.combo > 1 ? ` · 🔥×${ev.combo}` : ''}`, '#e8775a', 1.8), 350);
      if (ev.exact && view === 'till' && viewArg === ev.till) { toast('✨ Perfect change!'); buzz(12); }
      if (ev.combo > 1) { const el = $('#combo'); el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop'); }
      break;
    case 'stock': {
      if (ev.player === host.me && ev.text === '+1') { stockTick(ev.n, ev.cap); break; }
      const c = world.fixtureCenter(ev.f); if (c) world.floatText(c.x, c.y + 0.4, ev.text, '#9a6a12', 2.2);
      break;
    }
    case 'rowFull': if (mine && view === 'shelf') { stopHold(); toast('Row full! ✨'); } break;
    case 'clean': case 'pet': world.floatText(ev.x, ev.y, ev.text, '#e86c6c', 0.9); break;
    case 'scrub': world.noteScrub(ev.x, ev.y); break;
  }
  if (SFX[ev.type] && !ev.quiet && !ev.worker && !(ev.type === 'stock' && ev.text === '+1')) SFX[ev.type]();
}

// ---------------------------------------------------------------- views
let view = 'world', viewArg = null, selRow = 0, snapCam = false;
const edit = { tab: 'fixture', armed: null, dragging: false, ghost: null, sel: null, moving: false };

function setView(v, arg = null) {
  if (v !== 'till') $('#cash-drawer').classList.remove('open');
  if (view === 'till' && (v !== 'till' || arg !== viewArg)) host.send({ c: 'tillLeave' });
  view = v; viewArg = arg;
  $('#hud').classList.toggle('hidden', v !== 'world' && v !== 'till');
  document.body.dataset.view = v;
  $('#shelf-ui').classList.toggle('hidden', v !== 'shelf');
  $('#till-ui').classList.toggle('hidden', v !== 'till');
  $('#edit-ui').classList.toggle('hidden', v !== 'edit');
  $('#anchors').innerHTML = ''; anchorEls = [];
  $('#sh-pop').classList.add('hidden'); $('#sh-msg').classList.add('hidden');
  walk = null; keys.clear();
  tillSig = ''; editSig = ''; changeDraft = []; draftFor = null;
  Object.assign(edit, { armed: null, dragging: false, ghost: null, sel: null, moving: false });
  if (v === 'till') {
    host.send({ c: 'tillJoin', i: arg });
    const c = D.tillCashier(D.TILLS[arg]);
    if (host.self) Object.assign(host.self, { x: c.x, y: c.y, fx: 1, fy: 0, ax: 1, ay: 0 });
  }
  if (v === 'shelf') {
    const f = S().fixtures.find(f => f.id === arg);
    selRow = Math.max(0, f ? f.rows.findIndex(r => !r.p || r.n < D.rowCap(f.type, r.p)) : 0);
  }
}
function openShelf(id) { setView('shelf', id); }
function openTill(i) {
  const t = S().tills[i];
  if (!t || !t.open) return toast(`Till ${i + 1} is locked: buy it in Edit mode`);
  if (t.op && t.op !== host.me && S().players[t.op]) return toast(`${S().players[t.op].name} is on till ${i + 1}`);
  setView('till', i);
}
function bestTill() {
  const s = S();
  const free = s.tills.map((t, i) => ({ t, i })).filter(({ t }) => t.open && (!t.op || t.op === host.me || !s.players[t.op]));
  if (!free.length) return 0;
  free.sort((a, b) => (b.t.line.length - (b.t.staff ? 9 : 0)) - (a.t.line.length - (a.t.staff ? 9 : 0)));
  return free[0].i;
}
function openEdit() {
  const ph = S().phase;
  if (ph !== 'closed' && ph !== 'after') return toast('Close the shop to rearrange it (end of day, or before opening)');
  setView('edit');
}

// ---------------------------------------------------------------- walking & interaction
let walk = null;
function walkThen(goals, fn) {
  const me = host.self;
  world.follow();
  const sx = Math.floor(me.x), sy = Math.floor(me.y);
  if (goals.has(key(sx, sy))) { walk = null; if (fn) fn(); return; }
  const path = bfs(grid(S()), sx, sy, goals);
  if (!path) return toast("Can't get there");
  walk = { path, fn, stuck: 0, lx: me.x, ly: me.y };
}
const around = (x, y, r = 1) => {
  const g = grid(S()), out = new Set();
  for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (walkable(g, x + dx, y + dy)) out.add(key(x + dx, y + dy));
  return out;
};
const unload = () => host.send({ c: 'unload' });
// Tapping a mess scrubs it a few times in a row (one scrub per tick, with sound).
function cleanAll(id) {
  let n = 0;
  const go = () => { const m = S().mess.find(m => m.id === id); if (!m || n++ > 5) return; host.send({ c: 'clean', id }); setTimeout(go, 220); };
  go();
}
// Checklist items walk you to the right spot.
function doChecklist(k) {
  const s = S();
  if (k === 'lights') walkThen(around(D.LIGHT_SWITCH.x, D.LIGHT_SWITCH.y, 1), () => { if (!S().lights) host.send({ c: 'lights' }); });
  else if (k === 'cat') walkThen(around(D.CAT_BOWL_SPOT.x, D.CAT_BOWL_SPOT.y, 0), () => host.send({ c: 'feed' }));
  else if (k === 'clean') { const m = s.mess[0]; if (m) walkThen(around(m.x, m.y), () => cleanAll(m.id)); }
  else if (k === 'stock') {
    const f = s.fixtures.find(f => f.rows.some(r => r.p && r.n === 0)) || s.fixtures.find(f => f.rows.some(r => !r.p)) || s.fixtures[0];
    if (!f) return toast('Buy a shelf first: Build');
    walkThen(new Set(accessTiles(f).map(([x, y]) => key(x, y))), () => openShelf(f.id));
  }
}
$('#checklist').addEventListener('click', (e) => { const it = e.target.closest('[data-k]'); if (it) doChecklist(it.dataset.k); });

function nearestInteract(s, me) {
  let best = null;
  const consider = (d, o) => { if (!best || d < best.d) best = { d, ...o }; };
  for (const f of s.fixtures) {
    const w = D.FIXTURES[f.type].w, c = fixtureCenter(f);
    let d = Infinity;
    for (const [ax, ay] of accessTiles(f)) d = Math.min(d, Math.hypot(me.x - ax - 0.5, me.y - ay - 0.5));
    if (d < 0.95) consider(d, { label: `Open the ${D.FIXTURES[f.type].name.toLowerCase()}`, act: () => openShelf(f.id), x: c.x, y: c.y, h: 2.7 });
  }
  s.tills.forEach((t, i) => {
    if (!t.open) return;
    const ty = D.TILLS[i].y + 1;
    const d = Math.min(Math.hypot(me.x - 1.5, me.y - ty), Math.hypot(me.x - 3.2, me.y - ty) + 0.3);
    if (d < 1.7) consider(d, { label: `Work till ${i + 1}`, act: () => openTill(i), x: 2.5, y: ty, h: 2.0 });
  });
  const pl = D.PALLET;
  if (s.pallet.length) { const d = Math.hypot(me.x - pl.x - 0.5, me.y - pl.y - 0.5); if (d < 1.8) consider(d, { label: `Bring ${s.pallet.length} box${s.pallet.length > 1 ? 'es' : ''} into the stockroom`, act: unload, x: pl.x + 0.5, y: pl.y + 0.5, h: 1.9 }); }
  const sd = D.STOCKROOM_DOOR;
  { const d = Math.hypot(me.x - sd.x - 0.3, me.y - sd.y - 0.5); if (d < 1.4) consider(d, { label: 'Look in the stockroom', act: () => openModal('stockroom'), x: 1.1, y: sd.y + 0.5, h: 2.6 }); }
  { const d = Math.hypot(me.x - s.cat.x, me.y - s.cat.y); if (d < 1.4) consider(d - 0.2, { label: `Pet ${D.CAT_NAME}`, act: () => host.send({ c: 'pet' }), x: s.cat.x, y: s.cat.y, h: 0.9 }); }
  const B = D.CAT_BOWL;
  if (!s.cat.fed) { const d = Math.hypot(me.x - B.x - 0.5, me.y - B.y - 0.5); if (d < 1.5) consider(d - 0.3, { label: `Feed ${D.CAT_NAME} (${money(D.CAT_FOOD_COST)})`, act: () => host.send({ c: 'feed' }), x: B.x + 0.5, y: B.y + 0.5, h: 0.8 }); }
  const LS = D.LIGHT_SWITCH;
  { const d = Math.hypot(me.x - LS.x - 0.5, me.y - LS.y - 0.6); if (d < 1.4) consider(d, { label: s.lights ? 'Turn the lights off' : 'Turn the lights on', act: () => host.send({ c: 'lights' }), x: LS.x + 0.5, y: LS.y, h: 1.9 }); }
  for (const m of s.mess) { const d = Math.hypot(me.x - m.x - 0.5, me.y - m.y - 0.5); if (d < 1.4) consider(d - 0.4, { label: 'Clean up', act: () => host.send({ c: 'clean', id: m.id }), x: m.x + 0.5, y: m.y + 0.5, h: 0.9 }); }
  return best;
}

function tapWorld(cx, cy) {
  const s = S();
  const hit = world.pick(cx, cy);
  if (!hit) return;
  SFX.click();
  if (hit.kind !== 'floor' && world.lastPicked) { world.setFocus(world.lastPicked, 0.45); buzz(8); }   // the tapped thing flashes
  if (hit.kind === 'fixture') {
    const f = s.fixtures.find(f => f.id === hit.id);
    if (f) walkThen(new Set(accessTiles(f).map(([x, y]) => key(x, y))), () => openShelf(f.id));
  } else if (hit.kind === 'till') openTill(hit.i);
  else if (hit.kind === 'pallet') { if (s.pallet.length) walkThen(around(D.PALLET.x, D.PALLET.y + 1), unload); else toast('Nothing at the door. Order from the wholesaler!'); }
  else if (hit.kind === 'stockroom') walkThen(around(D.STOCKROOM_DOOR.x, D.STOCKROOM_DOOR.y, 0), () => openModal('stockroom'));
  else if (hit.kind === 'cat') walkThen(around(Math.floor(s.cat.x), Math.floor(s.cat.y)), () => host.send({ c: s.cat.fed ? 'pet' : 'feed' }));
  else if (hit.kind === 'bowl') walkThen(around(D.CAT_BOWL_SPOT.x, D.CAT_BOWL_SPOT.y, 0), () => host.send({ c: 'feed' }));
  else if (hit.kind === 'switch') walkThen(around(D.LIGHT_SWITCH.x, D.LIGHT_SWITCH.y, 1), () => host.send({ c: 'lights' }));
  else if (hit.kind === 'mess') {
    const m = s.mess.find(m => m.id === hit.id);
    if (m) walkThen(around(m.x, m.y), () => cleanAll(m.id));
  }
  else {
    const p = hit.kind === 'floor' ? hit : world.floorAt(cx, cy);
    if (!p) return;
    const tx = Math.floor(p.x), ty = Math.floor(p.y);
    const goals = walkable(grid(s), tx, ty) ? new Set([key(tx, ty)]) : around(tx, ty);
    if (goals.size) walkThen(goals, null);
  }
}

// ---------------------------------------------------------------- keyboard
const keys = new Set();
const MOVE_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
const canvas = $('#game');
const typing = () => document.activeElement && document.activeElement.tagName === 'INPUT';
window.addEventListener('keydown', (e) => {
  if (typing() || !host || !host.self) return;
  if (guideBlocking) return;   // the guide is pointing at something: shortcuts wait
  const k = e.code;
  if (k === 'Space' || k === 'Tab') e.preventDefault();
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  if (k === 'Escape') {
    if (anyModal() && !isOpen('summary')) return closeModals();
    if (view === 'edit' && (edit.armed || edit.sel)) { if (edit.moving) { edit.moving = false; edit.ghost = null; editSig = ''; } else cancelEdit(); return; }
    if (view !== 'world') return setView('world');
    return openModal('pause');
  }
  if (anyModal()) return;
  if (k === 'KeyP') return openModal('pause');
  if (k === 'KeyB' || k === 'KeyO') return openModal('whole');
  if (k === 'KeyM') return openModal('missions');
  if (k === 'KeyN') return openModal('notebook');
  if (k === 'KeyG') return view === 'edit' ? setView('world') : openEdit();
  if (k === 'KeyT') return view === 'till' ? setView('world') : openTill(bestTill());
  if (view === 'edit' && edit.sel && !edit.moving) {
    if (k === 'Delete' || k === 'Backspace') { edit.confirmSell = true; editSig = ''; return; }
    if (k === 'KeyM') { edit.moving = true; edit.rot = objOf(S(), edit.sel)?.rot || 0; edit.ghost = null; editSig = ''; return; }
  }
  if (view === 'edit' && (edit.armed || edit.sel) && k === 'KeyR') return turnEdit(e.shiftKey ? -1 : 1);
  if (view === 'till' && (k === 'Space' || k === 'KeyE')) return tillPrimary();
  if (view === 'shelf') {
    const f = S().fixtures.find(f => f.id === viewArg);
    if (f && (k === 'ArrowUp' || k === 'KeyW')) selRow = Math.max(0, selRow - 1);
    if (f && (k === 'ArrowDown' || k === 'KeyS')) selRow = Math.min(f.rows.length - 1, selRow + 1);
    if ((k === 'KeyE' || k === 'Space') && !e.repeat) startHold();
    if (k === 'KeyR') shelfTake();
    return;
  }
  // Walk with WASD / arrow keys on a keyboard, or click / tap the floor.
  if (view !== 'world') return;
  if (MOVE_KEYS[k]) { e.preventDefault(); keys.add(k); walk = null; world.follow(); return; }
  const em = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(k);
  if (em >= 0) return host.send({ c: 'emote', e: D.EMOTES[em] });
});
window.addEventListener('keyup', (e) => { keys.delete(e.code); if (e.code === 'KeyE' || e.code === 'Space') stopHold(); });
window.addEventListener('blur', () => { keys.clear(); stopHold(); });

// Hover label so you can see what a click will do.
let hoverAt = 0;
canvas.addEventListener('pointermove', (e) => {
  if (!host || view !== 'world' || e.pointerType === 'touch') return;
  const now = performance.now();
  if (now - hoverAt < 60) return;
  hoverAt = now;
  const tip = $('#hover-tip'), what = hoverLabel(world.pick(e.clientX, e.clientY));
  canvas.style.cursor = what ? 'pointer' : 'default';
  world.setFocus(what ? world.lastPicked : null);
  tip.classList.toggle('hidden', !what);
  if (what) { tip.textContent = what; tip.style.left = e.clientX + 16 + 'px'; tip.style.top = e.clientY + 18 + 'px'; }
});
canvas.addEventListener('pointerleave', () => { $('#hover-tip').classList.add('hidden'); world && world.setFocus(null); });
function hoverLabel(hit) {
  if (!hit) return null;
  const s = S();
  switch (hit.kind) {
    case 'fixture': { const f = s.fixtures.find(f => f.id === hit.id); return f ? `🧺 ${D.FIXTURES[f.type].name}` : null; }
    case 'till': return s.tills[hit.i].open ? `🧾 Work till ${hit.i + 1}` : `🔒 Till ${hit.i + 1}`;
    case 'pallet': return s.pallet.length ? `📦 Bring ${s.pallet.length} box${s.pallet.length > 1 ? 'es' : ''} in` : '📦 Delivery pallet';
    case 'stockroom': return '📦 Stockroom';
    case 'cat': return s.cat.fed ? `💕 Pet ${D.CAT_NAME}` : `🍽️ Feed ${D.CAT_NAME}`;
    case 'bowl': return s.cat.fed ? `${D.CAT_NAME} has eaten 😺` : `🍽️ Feed ${D.CAT_NAME} (${money(D.CAT_FOOD_COST)})`;
    case 'switch': return s.lights ? '💡 Lights off' : '💡 Lights on';
    case 'mess': return '🧽 Clean up';
    default: return null;
  }
}

// ---------------------------------------------------------------- pointer on the 3D view
let down = null;
canvas.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY };
  // Shelf view: tap a row to stock one item; keep holding to keep stocking.
  if (view === 'shelf' && host && !anyModal()) {
    const r = world.pickRow(viewArg, e.clientX, e.clientY);
    if (r >= 0) { selRow = r; popSig = ''; down.row = true; startHold(); }
  }
});
canvas.addEventListener('pointerup', () => { if (view === 'shelf') stopHold(); });
canvas.addEventListener('pointerleave', () => { if (view === 'shelf') stopHold(); });
canvas.addEventListener('pointermove', (e) => {
  if (view === 'edit' && (edit.armed || edit.moving)) updateGhost(e.clientX, e.clientY);
  else if (view === 'edit' && down && e.buttons) {
    const dx = e.clientX - (down.px ?? down.x); down.px = e.clientX;
    world.panEdit(-dx);
  }
});
const touches = new Map();
canvas.addEventListener('pointerdown', (e) => { touches.set(e.pointerId, [e.clientX, e.clientY]); });
canvas.addEventListener('pointermove', (e) => {
  if (!host || !down || !e.buttons || view !== 'world') return;
  if (touches.has(e.pointerId)) {
    const prev = [...touches.values()];
    touches.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.size === 2) {                           // pinch to zoom
      const now = [...touches.values()], d0 = Math.hypot(prev[0][0] - prev[1][0], prev[0][1] - prev[1][1]), d1 = Math.hypot(now[0][0] - now[1][0], now[0][1] - now[1][1]);
      if (d0 > 10 && d1 > 10) world.zoomBy(d0 / d1);
      down.panned = true; return;
    }
  }
  const dx = e.clientX - (down.px ?? down.x), dy = e.clientY - (down.py ?? down.y);
  if (!down.panned && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 12) return;
  down.panned = true; down.px = e.clientX; down.py = e.clientY;
  world.panWorld(dx, dy);
  canvas.style.cursor = 'grabbing';
});
for (const n of ['pointerup', 'pointercancel', 'pointerleave']) canvas.addEventListener(n, (e) => { touches.delete(e.pointerId); if (n !== 'pointerup') canvas.style.cursor = ''; });
canvas.addEventListener('wheel', (e) => { if (view === 'world' && host) { e.preventDefault(); world.zoomBy(e.deltaY > 0 ? 1.08 : 0.93); } }, { passive: false });
canvas.addEventListener('pointerup', (e) => {
  if (!host || !down) return;
  if (down.panned) { down = null; canvas.style.cursor = ''; return; }
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > 12;
  down = null;
  if (moved || anyModal()) return;
  if (view === 'world') tapWorld(e.clientX, e.clientY);
  else if (view === 'till') {
    const t = S().tills[viewArg];
    if (t.stage === 'pay' && world.pickHand(e.clientX, e.clientY, viewArg)) { takePayment(); return; }
    if (t.stage === 'scan') { const k = world.pickBelt(e.clientX, e.clientY, viewArg); if (k >= 0) host.send({ c: 'scan', i: viewArg, k }); }
  } else if (view === 'edit') editTap(e.clientX, e.clientY, e.pointerType === 'touch');
});

// ---------------------------------------------------------------- modals
const MODALS = ['phone', 'today', 'whole', 'missions', 'mail', 'notebook', 'stockroom', 'pause', 'levelup', 'staff'];
const isOpen = (m) => !$('#' + m).classList.contains('hidden');
const anyModal = () => MODALS.some(isOpen) || isOpen('summary');
let curModal = '';               // the open panel, published to the React UI
function openModal(m) {
  closeModals(); $('#' + m).classList.remove('hidden'); curModal = m;
  sigs[m] = ''; keys.clear(); walk = null;
  if (m === 'whole') { whLic = false; whTab = Object.keys(missingItems(S())).length ? 'missing' : 'all'; }
}
function closeModals() { MODALS.forEach(m => $('#' + m).classList.add('hidden')); curModal = ''; }
bindActions({ send: (cmd) => host && host.send(cmd), openModal, closeModals, sound: (k) => SFX[k] && SFX[k]() });
document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closeModals));
document.querySelectorAll('.modal').forEach(m => m.addEventListener('click', (e) => { if (e.target === m && m.id !== 'summary') closeModals(); }));
const sigs = {};
const tabs = { missions: 'story', notebook: 'prices' };
function setTab(modal, tab) {
  tabs[modal] = tab; sigs[modal] = '';
  document.querySelectorAll(`#${modal} .tabs .tab`).forEach(x => x.classList.toggle('active', x.dataset.tab === tab));
}
['missions', 'notebook'].forEach((m) => document.querySelectorAll(`#${m} .tabs .tab`).forEach(t => t.addEventListener('click', () => setTab(m, t.dataset.tab))));

$('#btn-pause').onclick = () => openModal('pause');
$('#btn-missions').onclick = () => openModal('missions');
$('#goal-card').onclick = () => openModal('missions');
$('#btn-mail').onclick = () => openModal('mail');
$('#btn-today').onclick = () => openModal('today');
$('#phone-chip').onclick = () => openModal('phone');
$('#phone-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  if (b.dataset.a === 'pack') host.send({ c: 'pack', id: +b.dataset.id, p: b.dataset.p });
  if (b.dataset.a === 'send') { host.send({ c: 'sendOrder', id: +b.dataset.id }); closeModals(); }
  SFX.click(); sigs.phone = '';
});
const openOrder = (s) => (s.phone || []).find(o => o.state === 'open');
const timeLeft = (s, o) => { const mins = Math.max(0, Math.round((o.until * D.DAY_LEN - s.time) / D.DAY_LEN * 12 * 60)); return mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`; };
// The crate: each item with how many are packed, how many are on the shelves, and a pack button.
function renderPhone() {
  const s = S(), o = openOrder(s);
  if (!o) { closeModals(); return; }
  const sig = JSON.stringify([o, s.fixtures.map(f => f.rows), Math.floor(s.time)]);
  if (sig === sigs.phone) return;
  sigs.phone = sig;
  const value = o.items.reduce((a, i) => a + s.prices[i.p] * Math.min(i.q, o.packed[i.p] || 0), 0);
  const full = o.items.every(i => (o.packed[i.p] || 0) >= i.q);
  const pay = value * D.PHONE.markup * (full ? 1 + D.PHONE.fullBonus : 1);
  const h = Math.min(D.MAX_HEARTS, Math.floor((s.friends[o.who] || 0) / D.HEART_XP));
  let html = `<p class="note-line"><b>${escapeHtml(o.who)}</b> ${h ? '💛'.repeat(h) : ''} would like these sent over. Pack them from your shelves, then send the crate with the courier. A full crate pays a bonus. <b>${timeLeft(s, o)}</b> left.</p><div class="crate">`;
  for (const i of o.items) {
    const got = o.packed[i.p] || 0, onS = onShelf(s, i.p), done = got >= i.q;
    html += `<div class="crate-row ${done ? 'done' : ''}"><span class="i">${pimg(i.p)}</span><div><b>${P(i.p).name}</b><div class="meta">${onS} on the shelves</div></div>
      <span class="crate-n">${got}/${i.q}</span>
      <button class="pill-btn green small" data-a="pack" data-id="${o.id}" data-p="${i.p}" ${done || !onS ? 'disabled' : ''}>${done ? '✓ Packed' : '+ Pack'}</button></div>`;
  }
  html += `</div><div class="crate-foot"><span>${full ? 'Complete crate' : 'Pays for what is packed'}: <b>${money(pay)}</b></span>
    <button class="pill-btn yellow" data-a="send" data-id="${o.id}" ${value > 0 ? '' : 'disabled'}>🚚 Send with courier</button></div>`;
  $('#phone-body').innerHTML = iconize(html);
}
$('#btn-whole').onclick = () => openModal('whole');
$('#btn-notebook').onclick = () => openModal('notebook');
$('#btn-staff').onclick = () => openModal('staff');
$('#hud-stock').onclick = () => openModal('stockroom');
$('#btn-edit').onclick = () => openEdit();
$('#btn-till').onclick = () => openTill(bestTill());
$('#door-chip').onclick = () => { if (S().pallet.length) walkThen(around(D.PALLET.x, D.PALLET.y + 1), unload); };
$('#delivery-banner').onclick = () => { if (S().pallet.length) walkThen(around(D.PALLET.x, D.PALLET.y + 1), unload); };
$('#btn-day').onclick = () => { const ph = S().phase; if (ph === 'closed') host.send({ c: 'open' }); else if (ph === 'after') host.send({ c: 'endDay' }); };
$('#btn-next-day').onclick = () => host.send({ c: 'nextDay' });
function renderMute() {
  $('#btn-mute').innerHTML = `<span class="ico sm">${icon('sound')}</span> Sound effects: <b>${prefs.muted ? 'off' : 'on'}</b>`;
  $('#btn-music').innerHTML = `<span class="ico sm">${icon('music')}</span> Music: <b>${prefs.musicOff ? 'off' : 'on'}</b>`;
  $('#btn-buzz').innerHTML = `<span class="ico sm">${icon('sparkle')}</span> Vibration: <b>${prefs.noBuzz ? 'off' : 'on'}</b>`;
  const q = prefs.gfx || 'auto';
  $('#btn-gfx').innerHTML = `<span class="ico sm">${icon('sparkle')}</span> Graphics: <b>${q === 'auto' ? `auto (${world ? world.quality : 'high'})` : q}</b>`;
  audio.setSfx(!prefs.muted); audio.setMusic(!prefs.musicOff);
}
renderMute();
$('#btn-mute').onclick = () => { prefs.muted = !prefs.muted; savePrefs(); renderMute(); };
$('#btn-music').onclick = () => { prefs.musicOff = !prefs.musicOff; savePrefs(); renderMute(); };
$('#btn-buzz').onclick = () => { prefs.noBuzz = !prefs.noBuzz; savePrefs(); renderMute(); buzz(20); };
// Graphics: auto starts sharp and steps down if frames stay slow; high/low are fixed.
const GFX_ORDER = ['auto', 'high', 'low'];
$('#btn-gfx').onclick = () => {
  prefs.gfx = GFX_ORDER[(GFX_ORDER.indexOf(prefs.gfx || 'auto') + 1) % GFX_ORDER.length]; savePrefs();
  gfx.slow = 0; if (world) world.setQuality(prefs.gfx === 'auto' ? 'high' : prefs.gfx);
  renderMute();
};
const gfx = { slow: 0, warm: 0 };
// Watch frame times in auto mode: after ~4 s of frames slower than 30 fps, step down one level.
function autoQuality(interval) {
  if (!world || (prefs.gfx && prefs.gfx !== 'auto') || interval > 250) return;   // 250+: tab was hidden
  if ((gfx.warm += interval) < 5000) return;                                      // skip load and shader compiles
  gfx.slow = interval > 33 ? gfx.slow + interval : Math.max(0, gfx.slow - interval * 0.5);
  if (gfx.slow < 4000) return;
  gfx.slow = 0; gfx.warm = 0;
  const next = world.quality === 'high' ? 'medium' : world.quality === 'medium' ? 'low' : null;
  if (next) { world.setQuality(next); renderMute(); }
}
$('#btn-howto').onclick = () => { openModal('notebook'); setTab('notebook', 'help'); };
$('#btn-quit').onclick = () => { if (host && host.solo) host.save(); location.href = location.pathname; };

let pointerHeld = false;
window.addEventListener('pointerdown', () => { pointerHeld = true; });
window.addEventListener('pointerup', () => { pointerHeld = false; });
window.addEventListener('pointercancel', () => { pointerHeld = false; });

// ---------------------------------------------------------------- shared helpers for screens
const onShelf = (s, id) => s.fixtures.reduce((a, f) => a + f.rows.reduce((b, r) => b + (r.p === id ? r.n : 0), 0), 0);
const shelfCapFor = (s, id) => s.fixtures.reduce((a, f) => a + f.rows.reduce((b, r) => b + (r.p === id ? D.rowCap(f.type, id) : 0), 0), 0);
const incoming = (s, id) => s.pallet.concat(s.deliveries).reduce((a, b) => a + (b.p === id ? b.n : 0), 0);

// What the shop is running out of: product -> suggested number of boxes.
function missingItems(s) {
  const out = {};
  const ids = new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)).filter(Boolean));
  for (const id of Object.keys(s.missing)) ids.add(id);
  for (const m of s.mail) if (m.state === 'new') ids.add(m.p);
  for (const id of ids) {
    const prod = P(id);
    if (!available(s, prod)) continue;
    const cap = shelfCapFor(s, id), have = onShelf(s, id) + stockCount(s, id) + incoming(s, id);
    let need = cap - have;
    for (const m of s.mail) if (m.state === 'new' && m.p === id) need += m.n;
    if (s.missing[id] && !cap) need = Math.max(need, prod.pcs);
    if (need > 0 && (onShelf(s, id) < cap * 0.5 || !cap)) out[id] = Math.ceil(need / prod.pcs);
  }
  return out;
}

function buyChance(s, prod, price = s.prices[prod.id]) {
  const f = (0.9 + s.rep * 0.04) * (1 + Math.min(cozy(s), 40) * 0.004);
  const r = price / prod.price;
  return Math.max(0, Math.min(1, (1.35 * f - r) / (0.35 * f)));
}
function verdict(s, prod, price = s.prices[prod.id]) {
  const ch = buyChance(s, prod, price), r = price / prod.price;
  if (r < 0.9) return ['cheap', 'Bargain'];
  if (ch >= 0.95) return ['cheap', 'Fair'];
  if (ch >= 0.4) return ['low', 'Pricey'];
  return ['pricey', 'Too pricey'];
}

// ---------------------------------------------------------------- wholesaler
let cart = {}, whTab = 'missing', whLic = false;
$('#wh-lic').onclick = () => { whLic = !whLic; sigs.whole = ''; };
$('#wh-missing').onclick = () => { cart = { ...missingItems(S()) }; sigs.whole = ''; if (!Object.keys(cart).length) toast('Nothing is missing right now 👍'); };
$('#wh-order').onclick = () => {
  const items = Object.fromEntries(Object.entries(cart).filter(([, q]) => q > 0));
  if (!Object.keys(items).length) return;
  host.send({ c: 'order', items });
  cart = {}; sigs.whole = '';
};
$('#wh-tabs').addEventListener('click', (e) => { const t = e.target.closest('[data-wt]'); if (t) { whTab = t.dataset.wt; whLic = false; sigs.whole = ''; } });
$('#wh-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a, id = b.dataset.p;
  if (a === 'plus') cart[id] = (cart[id] || 0) + 1;
  else if (a === 'minus') cart[id] = Math.max(0, (cart[id] || 0) - 1);
  else if (a === 'lic') host.send({ c: 'license', k: b.dataset.k });
  SFX.click(); sigs.whole = '';
});

function renderWhole() {
  const s = S();
  const miss = missingItems(s);
  const sig = JSON.stringify([whTab, whLic, cart, s.money, s.level, s.licenses, s.stock, s.pallet.length, s.deliveries.length, s.fixtures.map(f => f.rows), s.mail, s.missing, s.up.storage]);
  if (sig === sigs.whole || pointerHeld) return;
  sigs.whole = sig;
  const used = boxesUsed(s), cap = storageCap(s);
  $('#wh-store').textContent = `Stockroom ${used}/${cap} boxes`;
  const cats = Object.keys(D.CATS).filter(k => s.licenses[k]);
  $('#wh-tabs').innerHTML = iconize([['missing', `Missing (${Object.keys(miss).length})`], ['all', 'All'], ...cats.map(k => [k, D.CATS[k].name])]
    .map(([k, n]) => `<button class="tab ${!whLic && whTab === k ? 'active' : ''}" data-wt="${k}">${n}</button>`).join(''));
  $('#wh-foot').classList.toggle('hidden', whLic);
  let html = '';
  if (whLic) {
    html += `<div class="lic-money">${icon('coin')}<span>You have <b>${money(s.money)}</b></span></div><div class="rows">`;
    for (const [k, c] of Object.entries(D.CATS)) {
      if (!c.license) continue;
      const own = s.licenses[k], lvlOk = s.level >= c.license.lvl;
      html += `<div class="row"><div class="icon">${c.icon}</div><div class="grow"><b>${c.name} license</b>
        <div class="meta"><span class="pi-row">${D.PRODUCTS.filter(p => p.cat === k).slice(0, 6).map(p => pimg(p.id, 'pi sm')).join('')}</span> · needs a ${Object.values(D.FIXTURES).find(f => f.cats.includes(k)).name.toLowerCase()}</div></div>
        ${own ? '<b class="pos">✓ Owned</b>' : lvlOk
          ? `<button class="pill-btn green small" data-a="lic" data-k="${k}" ${s.money >= c.license.cost ? '' : 'disabled'}>Buy ${money(c.license.cost)}</button>`
          : `<span class="t want">Level ${c.license.lvl}</span>`}</div>`;
    }
    html += '</div>';
  } else {
    let list = D.PRODUCTS.filter(p => available(s, p));
    if (whTab === 'missing' && (Object.keys(miss).length || Object.values(cart).some(q => q > 0))) list = list.filter(p => miss[p.id] || cart[p.id]);
    else if (whTab !== 'all') list = list.filter(p => p.cat === whTab);
    if (whTab === 'missing' && !Object.keys(miss).length) html += '<p class="hint">Nothing is running low. 👍 Here’s everything you can order:</p>';
    if (!list.length) html += '<p class="hint">No products here yet.</p>';
    html += '<div class="cards">';
    for (const p of list) {
      const sh = onShelf(s, p.id), sc = shelfCapFor(s, p.id), st = stockCount(s, p.id), inc = incoming(s, p.id);
      const tags = [];
      if (sc && sh === 0) tags.push('<span class="t out">Out</span>');
      else if (sc && sh < sc * 0.35) tags.push('<span class="t low">Low</span>');
      if (s.missing[p.id]) tags.push(`<span class="t want">Wanted ×${s.missing[p.id]}</span>`);
      if (s.prices[p.id] > p.price * 1.25) tags.push('<span class="t pricey">Pricey</span>');
      const letter = s.mail.find(m => m.state === 'new' && m.p === p.id);
      html += `<div class="pcard"><div class="i">${pimg(p.id, 'pi lg')}</div>
        <div><b>${p.name}</b><div class="m"><span class="cost">${money(p.box)}</span> · ${p.pcs} pcs</div></div>
        <div><div class="m">On shelf ${sc ? `${sh}/${sc}` : '—'} · In stock ${st} pcs${inc ? ` · +${inc} coming` : ''}</div><div class="tags">${tags.join('')}</div></div>
        ${letter ? `<div class="aside">Set aside ${letter.n} for ${letter.who}</div>` : ''}
        <div class="qty"><button class="minus" data-a="minus" data-p="${p.id}">−</button><span>${cart[p.id] || 0}</span><button class="plus" data-a="plus" data-p="${p.id}">+</button></div></div>`;
    }
    html += '</div>';
    const next = D.PRODUCTS.filter(p => s.licenses[p.cat] && p.lvl > s.level).sort((a, b) => a.lvl - b.lvl)[0];
    if (next && (whTab === 'all' || whTab === next.cat)) html += `<p class="hint">More products at level ${next.lvl}: ${next.icon} ${next.name}…</p>`;
  }
  $('#wh-body').innerHTML = iconize(html);
  const total = round2(Object.entries(cart).reduce((a, [id, q]) => a + P(id).box * q, 0));
  const boxes = Object.values(cart).reduce((a, q) => a + q, 0);
  $('#wh-total').textContent = `Total ${money(total)}${boxes ? ` · ${boxes} box${boxes > 1 ? 'es' : ''}` : ''}`;
  $('#wh-have').textContent = `You have ${money(s.money)}`;
  const ok = boxes > 0 && s.money >= total && used + boxes <= cap;
  const ob = $('#wh-order');
  ob.disabled = !ok; ob.className = 'pill-btn ' + (ok ? 'green' : 'grey');
  ob.textContent = boxes && used + boxes > cap ? 'Stockroom full' : 'Order';
}

// ---------------------------------------------------------------- missions
function renderMissions() {
  const s = S(), tab = tabs.missions;
  const sig = JSON.stringify([tab, s.story, s.daily, s.stats, s.ach, s.life, s.level, s.money]);
  if (sig === sigs.missions || pointerHeld) return;
  sigs.missions = sig;
  let html = '';
  if (tab === 'story') {
    html += '<div class="rows">';
    STORY.forEach((m, i) => {
      if (i < s.story - 3 || i > s.story + 2) return;
      const st = i < s.story ? 'done' : i === s.story ? 'active' : 'future';
      const v = Math.min(m.n, m.val(s));
      html += `<div class="row ${st}"><div class="icon">${i < s.story ? '✅' : m.icon}</div><div class="grow"><b>${st === 'future' ? '???' : m.text}</b>
        <div class="meta">Reward ${money(m.money)}${m.xp ? ` · ${m.xp} XP` : ''}${st === 'active' ? ` · ${fmtGoal(m, v)}` : ''}</div>
        ${st === 'active' ? `<div class="bar"><div style="width:${Math.round(v / m.n * 100)}%"></div></div>` : ''}</div></div>`;
    });
    html += `</div><p class="hint">${Math.min(s.story, STORY.length)}/${STORY.length} goals complete${s.story >= STORY.length ? ' · 🎉 Your shop is the pride of the town!' : ''}</p>`;
  } else if (tab === 'daily') {
    const goals = D.starGoals(s.level);
    html += `<div class="section-title">Today's stars · serve customers</div><div class="rows">${goals.map((g, i) => `<div class="row ${s.stats.served >= g ? 'done' : ''}"><div class="icon">${'⭐'.repeat(i + 1)}</div><div class="grow"><b>Serve ${g} customers</b><div class="meta">${Math.min(g, s.stats.served)}/${g} · +${money(D.starBonus(s.level))} at the end of the day</div></div></div>`).join('')}</div>`;
    html += '<div class="section-title">Daily goals</div><div class="rows">';
    for (const g of s.daily) {
      const v = Math.min(g.n, dailyProgress(s, g));
      html += `<div class="row ${g.done ? 'done' : ''}"><div class="icon">${g.done ? '✅' : '📌'}</div><div class="grow"><b>${g.text}</b>
        <div class="meta">${g.done ? 'Done!' : `${v}/${g.n}`} · +${money(g.money)}</div><div class="bar"><div style="width:${Math.round(v / g.n * 100)}%"></div></div></div></div>`;
    }
    html += '</div><p class="hint">New daily goals every morning.</p>';
  } else {
    html += '<div class="badges">';
    for (const a of ACHIEVEMENTS) {
      const got = !!s.ach[a.id], v = Math.min(a.n, a.val(s));
      html += `<div class="bdg ${got ? 'got' : ''}"><div class="icon">${a.icon}</div><b>${a.name}</b><div class="meta">${a.text}</div>
        ${got ? '<div class="meta pos">Unlocked</div>' : `<div class="bar"><div style="width:${Math.round(v / a.n * 100)}%"></div></div>`}</div>`;
    }
    html += `</div><p class="hint">${Object.keys(s.ach).length}/${ACHIEVEMENTS.length} · each pays ${D.peso(25 * D.PESO, false)}</p>`;
  }
  $('#missions-body').innerHTML = iconize(html);
}
const fmtGoal = (m, v) => m.fmt === 'money' ? `${money(v)} / ${money(m.n)}` : `${v}/${m.n}`;

// ---------------------------------------------------------------- mail
$('#mail-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  if (b.dataset.a === 'aside') host.send({ c: 'setAside', id: +b.dataset.id });
  if (b.dataset.a === 'order') { cart[b.dataset.p] = Math.max(cart[b.dataset.p] || 0, 1); openModal('whole'); }
  sigs.mail = '';
});
// The Today note: the rush hours and their crowds, and the regulars who said they'd drop by.
function renderToday() {
  const s = S();
  const sig = JSON.stringify([s.day, s.today, s.fixtures.map(f => f.rows), s.stock.length, s.phase]);
  if (sig === sigs.today) return;
  sigs.today = sig;
  const at = (frac) => clockText({ time: frac * D.DAY_LEN });
  const have = (p) => onShelf(s, p);
  const item = (p, q) => {
    const n = have(p), ok = n >= (q || 1);
    return `<span class="td-item ${ok ? 'ok' : 'no'}" title="${P(p).name}: ${n} on the shelves">${pimg(p)}${q ? `<b>×${q}</b>` : ''}<i>${ok ? '✓' : '✗'}</i></span>`;
  };
  let html = `<p class="note-line">${D.isMarketDay(s.day) ? '🎪 <b>Market day!</b> A busy day with lots of regulars. ' : ''}Here’s who’s coming today. A ✓ means it's on your shelves right now.</p>`;
  html += '<h4 class="td-h">Rush hours</h4><div class="td-list">' + D.RUSHES.map(r => {
    const items = r.items.filter(p => available(s, P(p)));
    return `<div class="td-row"><span class="td-time">${at(r.from)}</span><div><b>${r.icon} ${r.name}</b><div class="meta">${r.who}</div>
      <div class="td-items">${items.length ? items.map(p => item(p)).join('') : '<span class="meta">Nothing they like is licensed yet</span>'}</div></div></div>`;
  }).join('') + '</div>';
  const visits = (s.today && s.today.visits) || [];
  html += '<h4 class="td-h">Regulars dropping by</h4>';
  html += visits.length ? '<div class="td-list">' + visits.map(v => {
    const h = Math.min(D.MAX_HEARTS, Math.floor((s.friends[v.who] || 0) / D.HEART_XP));
    return `<div class="td-row ${v.done ? 'done' : ''}"><span class="td-time">~${at(v.at)}</span><div><b>${v.who}</b> <span class="meta">${h ? '💛'.repeat(h) : '🤍'}</span>
      <div class="td-items">${v.wants.map(w => item(w.p, w.q)).join('')}</div>${v.done ? '<div class="meta">Already came by</div>' : ''}</div></div>`;
  }).join('') + '</div>' : '<p class="meta">No regulars have said they’re coming today.</p>';
  $('#today-body').innerHTML = iconize(html);
}
function renderMail() {
  const s = S();
  const sig = JSON.stringify([s.mail, s.stock]);
  if (sig === sigs.mail || pointerHeld) return;
  sigs.mail = sig;
  const list = s.mail.filter(m => m.state === 'new' || m.state === 'ready');
  let html = list.length ? '' : '<p class="hint">No letters right now. Neighbours write in the morning, so check back tomorrow! 💌</p>';
  for (const m of list) {
    const p = P(m.p), have = stockCount(s, m.p);
    html += `<div class="letter"><div class="who">✉️ ${m.who}</div>
      <p>Could you set aside <b>${m.n} × ${p.name}</b> ${pimg(p.id, 'pi sm')} for me? I'll pick them up this evening.</p>
      <div class="acts"><span class="meta">Reward <b class="pos">${money(m.reward)}</b> · ${m.until > s.day ? 'due tomorrow' : 'due tonight'}</span>
      ${m.state === 'ready' ? '<b class="pos">✅ Set aside · pick-up tonight</b>'
        : `<span><button class="small-btn" data-a="order" data-p="${m.p}">Order</button>
           <button class="pill-btn green small" data-a="aside" data-id="${m.id}" ${have >= m.n ? '' : 'disabled'}>Set aside (${have}/${m.n})</button></span>`}</div></div>`;
  }
  html += '<p class="hint">Set-aside items come from the stockroom. Requests are paid when you end the day.</p>';
  $('#mail-body').innerHTML = iconize(html);
}

// ---------------------------------------------------------------- staff
$('#staff-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  const c = { hire: 'hire', skill: 'skill', fire: 'fire' }[b.dataset.a];
  if (c) host.send({ c, role: b.dataset.role, k: b.dataset.k, i: b.dataset.i != null ? +b.dataset.i : undefined });
  SFX.click(); sigs.staff = '';
});
function workerStatus(s, role, w) {
  const t = w.task;
  if (role === 'janitor') return t ? '🧽 Mopping up' : s.mess.length ? '🚶 On the way' : '☕ All clean';
  if (role === 'porter') return w.carry ? `📦 Carrying ${w.carry.length} box${w.carry.length > 1 ? 'es' : ''}` : t ? '🚶 Fetching boxes' : '☕ Waiting for deliveries';
  if (role === 'stocker') return t && w.carry ? `🧺 Stocking ${P(w.carry[0].p).name}` : '☕ Shelves look good';
  if (role === 'opener') return s.phase === 'closed' ? (t ? '☀️ Morning rounds' : '✅ Morning done') : '😴 Back tomorrow morning';
  if (role === 'buyer') return '📋 Keeping an eye on stock';
  if (role === 'bagger') return s.tills.some(t => t.op) ? '🛍️ Bagging at your till' : '☕ Waiting for you at the till';
  return '';
}
const SKILL_ICON = { speed: 'clock', focus: 'scroll', charm: 'heart' };
function renderStaff() {
  const s = S();
  const sig = JSON.stringify([s.staff, s.cashier, s.tills.map(t => [t.open, t.staff, !!t.op]), s.money, s.level, s.mess.length, s.phase]);
  if (sig === sigs.staff || pointerHeld) return;
  sigs.staff = sig;
  const dots = (n) => `<span class="sk-dots">${Array.from({ length: D.SKILL_MAX }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</span>`;
  // one skill row: name, dots, what it does in this job, and a train button
  const skillRow = (role, st, crew, k) => {
    const lvl = crew ? crew.skills[k] : 1, cost = D.skillCost(st, lvl);
    const btn = !crew ? '' : lvl >= D.SKILL_MAX ? '<span class="sk-max">Max</span>'
      : `<button class="sk-up" data-a="skill" data-role="${role}" data-k="${k}" ${s.money >= cost ? '' : 'disabled'} title="Train ${D.SKILL_NAME[k]} to ${lvl + 1}">+ ${money(cost)}</button>`;
    return `<div class="sk-row"><span class="sk-ico">${icon(SKILL_ICON[k])}</span><b>${D.SKILL_NAME[k]}</b>${dots(lvl)}${btn}
      <span class="sk-note">${st.skills[k]}</span></div>`;
  };
  const card = (role, st, crew, opts = {}) => {
    const locked = s.level < st.lvl, hired = !!crew && !opts.forHire;
    const face = hasSpr('staff_' + role) ? `<img src="${sprURL('staff_' + role)}" alt="" draggable="false">` : `<span>${st.icon}</span>`;
    const wage = D.staffWage(st, crew ? crew.skills : { speed: 1, focus: 1, charm: 1 });
    return `<div class="job staff-card ${hired ? 'hired' : ''} ${locked ? 'locked' : ''}" style="--job:${st.color}">
      <div class="sc-head"><div class="sc-face">${face}</div>
        <div class="sc-who"><b class="sc-role">${opts.title || st.name}</b>
          ${hired ? `<div class="sc-name">${escapeHtml(crew.name)}</div><div class="sc-trait">${escapeHtml(crew.trait)}</div>` : `<div class="sc-trait">${st.desc}</div>`}
          ${hired && opts.status ? `<div class="status">${opts.status}</div>` : ''}</div></div>
      <div class="sc-skills">${D.SKILLS.map(k => skillRow(role, st, hired ? crew : null, k)).join('')}</div>
      <div class="sc-foot"><span class="sc-wage">Wage <b>${money(wage)}</b>/day${hired ? '' : ' to start'}</span>${opts.acts || ''}</div></div>`;
  };
  let html = `<p class="note-line">Helpers do their job on their own. Each has <b>Speed</b>, <b>Focus</b> and <b>Charm</b>: tap <b>+</b> to train a skill. Training makes them better at the job but raises their daily wage. Wages are paid at the end of each day (today: <b>${money(dailyWages(s))}</b>).</p><div class="jobs">`;
  for (const [role, st] of Object.entries(D.STAFF)) {
    if (role === 'cashier') continue;
    const w = s.staff[role], locked = s.level < st.lvl;
    const acts = locked ? `<span class="t want">Level ${st.lvl}</span>`
      : w ? `<button class="small-btn" data-a="fire" data-role="${role}">Let go</button>`
      : `<button class="pill-btn green small" data-a="hire" data-role="${role}" ${s.money >= st.cost ? '' : 'disabled'}>Hire ${money(st.cost)}</button>`;
    html += card(role, st, w, { acts, status: w ? workerStatus(s, role, w) : '' });
  }
  // cashiers: one shared set of skills; hire or let go per till
  const st = D.STAFF.cashier, any = s.tills.some(t => t.staff), lockedC = s.level < st.lvl;
  const tillBtns = s.tills.map((t, i) => !t.open ? '' : t.staff
    ? `<button class="small-btn" data-a="fire" data-role="cashier" data-i="${i}">Till ${i + 1}: let go</button>`
    : `<button class="pill-btn green small" data-a="hire" data-role="cashier" data-i="${i}" ${s.money >= st.cost && !lockedC ? '' : 'disabled'}>Till ${i + 1}: hire ${money(st.cost)}</button>`).join('');
  html += card('cashier', st, any ? s.cashier : null, { title: 'Cashiers', acts: lockedC ? `<span class="t want">Level ${st.lvl}</span>` : tillBtns,
    status: any ? `Working ${s.tills.filter(t => t.staff).length} till${s.tills.filter(t => t.staff).length > 1 ? 's' : ''}` : '' });
  html += '</div>';
  $('#staff-body').innerHTML = iconize(html);
}

// ---------------------------------------------------------------- notebook
$('#notebook-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  const s = S(), id = b.dataset.p;
  if (b.dataset.a === 'price') host.send({ c: 'price', p: id, v: round2(s.prices[id] + Number(b.dataset.d)) });
  if (b.dataset.a === 'reset') host.send({ c: 'price', p: id, v: P(id).price });
  sigs.notebook = '';
});
const HELP = `<p>Your shop starts completely empty. Follow the <b>Next goal</b> card (top left): the glowing button shows where to go.</p>
<ol class="help-list">
  <li><b>Build:</b> 🔨 <b>Edit</b> → drag a Wooden shelf onto the floor.</li>
  <li><b>Order:</b> 🚚 <b>Wholesaler</b> → pick boxes → Order. They arrive on the pallet by the door: tap it to bring them in.</li>
  <li><b>Stock by hand:</b> tap the shelf, pick a row and <b>hold 🧺</b>. Items go up one by one. Tap a price tag to set prices.</li>
  <li><b>Morning prep:</b> turn on the 💡 lights, tidy up messes, feed ${D.CAT_NAME} 🐱 and stock every row. Finish the checklist before opening for a bonus and a 🔥 streak.</li>
  <li><b>Till:</b> tap items to scan them straight into the bag: heavy first, fragile last. Tap the customer's card to swipe it, or tap their cash to put it in the register and count the change from the drawer.</li>
  <li><b>Happy customers</b> tip you, build a 🔥 combo, and regulars become friends who bring gifts.</li>
  <li><b>Grow:</b> level up to unlock licenses (Snacks, Sweets, Drinks, Dairy…), new fixtures, decor, upgrades and shop expansions.</li>
</ol>
<p class="hint">Keys: WASD / arrows move · click or tap to walk · E interact · T till · B wholesaler · M missions · N notebook · G edit · Esc back.</p>`;
function renderNotebook() {
  const s = S(), tab = tabs.notebook;
  const sig = JSON.stringify([tab, s.prices, s.level, s.licenses, s.rep.toFixed(2), tab === 'stats' ? [s.stats, s.life] : 0, s.fixtures.map(f => f.rows.map(r => r.p)), s.friends]);
  if (sig === sigs.notebook || pointerHeld) return;
  sigs.notebook = sig;
  let html = '';
  if (tab === 'prices') {
    const shown = new Set(s.fixtures.flatMap(f => f.rows.map(r => r.p)));
    const list = D.PRODUCTS.filter(p => available(s, p)).sort((a, b) => shown.has(b.id) - shown.has(a.id));
    html += '<div class="rows">';
    for (const p of list) {
      const [cls, word] = verdict(s, p);
      html += `<div class="row"><div class="icon">${pimg(p.id)}</div><div class="grow"><b>${p.name}</b>${shown.has(p.id) ? '' : ' <span class="meta">(not on a shelf)</span>'}
        <div class="meta">Cost ${money(p.c)} · usual ${money(p.price)} · profit ${money(s.prices[p.id] - p.c)} each</div></div>
        <span class="t ${cls}">${word} · ${Math.round(buyChance(s, p) * 100)}%</span>
        <button class="small-btn" data-a="price" data-p="${p.id}" data-d="-1">−</button><span class="price">${money(s.prices[p.id])}</span>
        <button class="small-btn" data-a="price" data-p="${p.id}" data-d="1">+</button>
        <button class="small-btn" data-a="reset" data-p="${p.id}" title="Back to the usual price">↺</button></div>`;
    }
    html += '</div><p class="hint">The % is roughly how many customers will still buy at that price. A higher rating and a cozier shop let you charge more.</p>';
  } else if (tab === 'stats') {
    const st = s.stats, l = s.life;
    html += `<div class="stats">
      <span>Rating</span><span class="v">⭐ ${s.rep.toFixed(1)}</span>
      <span>Cozy points</span><span class="v">🛋️ ${cozy(s)}</span>
      <span>Today: customers / items</span><span class="v">${st.served} / ${st.sold}</span>
      <span>Today: sales</span><span class="v pos">${money(st.revenue)}</span>
      <span>Today: perfect change</span><span class="v">${st.exact}</span>
      <span>Best day (customers)</span><span class="v">${s.record}</span>
      <span>All time: customers</span><span class="v">${l.served}</span>
      <span>All time: sales</span><span class="v pos">${money(l.revenue)}</span>
      <span>Days run</span><span class="v">${l.days}</span>
      <span>Daily costs</span><span class="v neg">${money(D.RENT + D.FIXTURE_UPKEEP * s.fixtures.length + dailyWages(s))}</span></div>`;
  } else if (tab === 'friends') {
    html += '<div class="rows">';
    for (const n of D.NEIGHBORS) {
      const met = s.friends[n.name] != null, h = hearts(s, n.name), xp = (s.friends[n.name] || 0) % D.HEART_XP;
      html += `<div class="row friend-row ${met ? '' : 'future'}"><div class="icon">${met ? '🧑' : '❔'}</div><div class="grow"><b>${met ? n.name : '???'}</b>
        <div class="meta">Loves ${D.CATS[n.fav].icon} ${D.CATS[n.fav].name.toLowerCase()}${met && h < D.MAX_HEARTS ? ` · next ♥ in ${D.HEART_XP - xp} happy visit${D.HEART_XP - xp > 1 ? 's' : ''}` : ''}</div></div>
        <span class="hearts">${'💛'.repeat(h)}${'🤍'.repeat(D.MAX_HEARTS - h)}</span></div>`;
    }
    html += '</div><p class="hint">Regulars wear name tags. Make them happy at the till to earn hearts. Every new heart comes with a gift!</p>';
  } else html = HELP;
  $('#notebook-body').innerHTML = iconize(html);
}

// ---------------------------------------------------------------- stockroom
$('#stockroom-body').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  if (b.dataset.a === 'whole') openModal('whole');
  if (b.dataset.a === 'unload') { closeModals(); walkThen(around(D.PALLET.x, D.PALLET.y + 1), unload); }
});
function renderStockroom() {
  const s = S();
  const sig = JSON.stringify([s.stock, s.pallet.length, s.deliveries.length, s.up.storage]);
  if (sig === sigs.stockroom || pointerHeld) return;
  sigs.stockroom = sig;
  // The back room: wooden racks, one space per box you can store; boxes sorted by aisle.
  const cap = storageCap(s), used = s.stock.length, full = used >= cap;
  const crate = hasSpr('x_box') ? sprURL('x_box') : '';
  const order = Object.keys(D.CATS);
  const boxes = [...s.stock].sort((a, b) => order.indexOf(P(a.p).cat) - order.indexOf(P(b.p).cat) || P(a.p).name.localeCompare(P(b.p).name));
  const by = {};
  for (const b of s.stock) { by[b.p] = by[b.p] || { boxes: 0, n: 0 }; by[b.p].boxes++; by[b.p].n += b.n; }
  let html = `<div class="sr-top">
      <div class="sr-cap ${full ? 'full' : ''}"><div><b>${used}</b> / ${cap} boxes${full ? ' · full!' : ''}</div><div class="sr-bar"><i style="width:${Math.round(used / cap * 100)}%"></i></div></div>
      ${s.deliveries.length ? `<div class="sr-chip">🚚 ${s.deliveries.length} on the way</div>` : ''}
    </div>`;
  if (s.pallet.length) html += `<div class="sr-door"><div class="sr-door-boxes">${s.pallet.slice(0, 4).map(b => `<span class="sr-mini">${crate ? `<img src="${crate}" alt="">` : ''}${pimg(b.p, 'sr-st')}</span>`).join('')}</div>
      <div class="grow"><b>${s.pallet.length} box${s.pallet.length > 1 ? 'es' : ''} waiting at the door</b><div class="meta">Carry them in to put them on the racks</div></div>
      <button class="pill-btn yellow small" data-a="unload">Bring them in</button></div>`;
  html += '<div class="sr-racks">';
  const per = 5;
  for (let r = 0; r < Math.ceil(cap / per); r++) {
    html += '<div class="sr-rack"><div class="sr-slots">';
    for (let k = r * per; k < Math.min(cap, r * per + per); k++) {
      const b = boxes[k];
      html += b ? `<div class="sr-box" title="${P(b.p).name} · ${b.n} pcs">${crate ? `<img class="sr-crate" src="${crate}" alt="">` : '<span class="sr-crate-css"></span>'}<span class="sr-sticker">${pimg(b.p, 'sr-st')}</span><b class="sr-n">×${b.n}</b></div>`
        : '<div class="sr-box empty"></div>';
    }
    html += '</div><div class="sr-plank"></div></div>';
  }
  html += '</div>';
  if (used) html += `<div class="sr-sum">${Object.entries(by).map(([id, v]) => `<span class="sr-pill">${pimg(id, 'sr-st')}<b>${P(id).name}</b> ${v.n} pcs</span>`).join('')}</div>`;
  else html += '<p class="hint center">Empty racks! Order boxes from the wholesaler.</p>';
  html += `<div class="sr-actions"><button class="pill-btn yellow" data-a="whole">🚚 Open the wholesaler</button></div>`;
  $('#stockroom-body').innerHTML = iconize(html);
}

// ---------------------------------------------------------------- shelf view
let anchorEls = [];
$('#sh-back').onclick = () => { closeShelfName(); setView('world'); };
// Hold to stock: items go up one by one, faster the longer you hold.
let hold = null;
function startHold() { if (shelfFill(1)) hold = { t: 0, acc: 0 }; }
function stopHold() { hold = null; }
$('#sh-fill').addEventListener('pointerdown', (e) => { e.preventDefault(); startHold(); });
// Double-tap the basket to fill the whole row at once.
$('#sh-fill').addEventListener('dblclick', () => { const f = curFix(), row = curRow(); if (row && row.p) host.send({ c: 'fill', f: f.id, r: selRow, p: row.p }); });
['pointerup', 'pointerleave', 'pointercancel'].forEach(n => $('#sh-fill').addEventListener(n, stopHold));
function tickHold(dt) {
  if (!hold) return;
  hold.t += dt;
  const rate = (3 + Math.min(hold.t, 2) * 2.5) * D.upVal(S(), 'hands');   // items per second, one at a time
  hold.acc += dt * rate;
  while (hold && hold.acc >= 1) { hold.acc -= 1; if (!shelfFill(1)) stopHold(); }
}
$('#sh-take').onclick = () => shelfTake();
// name the shelf's sign from the close-up
function openShelfName() {
  const f = curFix(); if (!f) return;
  const def = D.FIXTURES[f.type];
  const ideas = [...new Set([...def.cats.map(c => D.CATS[c].name), ...f.rows.filter(r => r.p).map(r => P(r.p).name)])].slice(0, 4);
  $('#sh-name-in').value = f.name || ''; $('#sh-name-in').placeholder = D.CATS[def.cats[0]].name;
  $('#sh-name-ideas').innerHTML = ideas.map(n => `<button class="chip-opt" data-n="${n}">${n}</button>`).join('');
  $('#sh-name').classList.remove('hidden');
  requestAnimationFrame(() => { $('#sh-name-in').focus(); $('#sh-name-in').select(); });
}
const closeShelfName = () => $('#sh-name').classList.add('hidden');
function saveShelfNameHere() { const f = curFix(); if (f) host.send({ c: 'nameFixture', id: f.id, name: $('#sh-name-in').value }); SFX.click(); closeShelfName(); }
$('#sh-sign').onclick = () => ($('#sh-name').classList.contains('hidden') ? openShelfName() : closeShelfName());
$('#sh-name-ok').onclick = saveShelfNameHere;
$('#sh-name-x').onclick = closeShelfName;
$('#sh-name-ideas').onclick = (e) => { const b = e.target.closest('[data-n]'); if (b) { $('#sh-name-in').value = b.dataset.n; $('#sh-name-in').focus(); } };
$('#sh-name-in').addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') saveShelfNameHere(); if (e.key === 'Escape') closeShelfName(); });
$('#sh-price').onclick = () => {
  const row = curRow();
  if (!row || !row.p) return shelfMessage('Pick a product for this row first', 'Restock it with the 🧺 button');
  togglePop('price');
};
const curFix = () => S().fixtures.find(f => f.id === viewArg);
const curRow = () => { const f = curFix(); return f && f.rows[selRow]; };
let popMode = null, popSig = '';
function togglePop(mode) { popMode = popMode === mode ? null : mode; popSig = ''; $('#sh-pop').classList.toggle('hidden', !popMode); }
// Puts up to n items on the selected row. Returns true if something was sent.
function shelfFill(n) {
  const f = curFix(), row = curRow();
  if (!row) return false;
  const cap = D.rowCap(f.type, row.p);
  if (row.p && row.n >= cap) { toast('Row full! ✨'); return false; }
  if (row.p && stockCount(S(), row.p) > 0) { host.send({ c: 'fill', f: f.id, r: selRow, p: row.p, n }); return true; }
  if (row.p && row.n > 0) { shelfMessage(`No ${P(row.p).name} left in the stockroom`, 'Order more from the wholesaler', true); return false; }
  const fitting = fittingStock(f);
  if (!fitting.length) { shelfMessage('No boxes in the stockroom fit this shelf', `${D.FIXTURES[f.type].name}: ${D.FIXTURES[f.type].cats.map(c => D.CATS[c].name).join(', ')}`, true); return false; }
  if (fitting.length === 1) { host.send({ c: 'fill', f: f.id, r: selRow, p: fitting[0], n }); return true; }
  popMode = 'pick'; popSig = ''; $('#sh-pop').classList.remove('hidden');
  return false;
}
function shelfTake() {
  const f = curFix(), row = curRow();
  if (!row || !row.p) return;
  host.send({ c: 'takeBack', f: f.id, r: selRow });
}
function fittingStock(f) {
  const s = S();
  return [...new Set(s.stock.map(b => b.p))].filter(id => D.FIXTURES[f.type].cats.includes(P(id).cat));
}
$('#sh-pop').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  const s = S(), f = curFix(), row = curRow();
  if (b.dataset.a === 'pick') { host.send({ c: 'fill', f: f.id, r: selRow, p: b.dataset.p, n: 1 }); popMode = null; $('#sh-pop').classList.add('hidden'); toast('Tap the row again for each item (or hold it)'); }
  if (b.dataset.a === 'price' && row?.p) host.send({ c: 'price', p: row.p, v: round2(s.prices[row.p] + Number(b.dataset.d)) });
  if (b.dataset.a === 'reset' && row?.p) host.send({ c: 'price', p: row.p, v: P(row.p).price });
  if (b.dataset.a === 'close') { popMode = null; $('#sh-pop').classList.add('hidden'); }
  if (b.dataset.a === 'whole') openModal('whole');
  popSig = '';
});

function renderShelf(dt) {
  const s = S(), f = curFix();
  if (!f) return setView('world');
  const def = D.FIXTURES[f.type];
  if (selRow >= f.rows.length) selRow = 0;
  // price tags & counts anchored to the 3D rows
  if (anchorEls.length !== f.rows.length) {
    $('#anchors').innerHTML = '';
    anchorEls = f.rows.map((_, r) => {
      const tag = document.createElement('div'); tag.className = 'tag-el';
      const cnt = document.createElement('div'); cnt.className = 'count-el';
      tag.onclick = () => { if (selRow === r && f.rows[r].p) togglePop('price'); selRow = r; popSig = ''; };
      cnt.onclick = () => { selRow = r; popSig = ''; };
      $('#anchors').append(tag, cnt);
      return { tag, cnt, sig: '' };
    });
  }
  f.rows.forEach((row, r) => {
    const a = world.rowAnchor(f.id, r), E = anchorEls[r];
    if (!a) return;
    E.tag.style.left = a.left.x + 'px'; E.tag.style.top = a.left.y + 'px';
    E.cnt.style.left = a.right.x + 'px'; E.cnt.style.top = a.right.y + 'px';
    const sig = `${row.p}|${row.n}|${row.p ? s.prices[row.p] : 0}|${selRow === r}`;
    if (sig !== E.sig) {
      E.sig = sig;
      E.tag.className = 'tag-el' + (selRow === r ? ' sel' : '') + (row.p ? '' : ' empty');
      E.tag.innerHTML = row.p ? `${pimg(row.p, 'pi sm')}${money(s.prices[row.p])}` : (selRow === r ? '+ Empty row' : 'Empty');
      const rc = D.rowCap(f.type, row.p);
      E.cnt.className = 'count-el' + (!row.p ? ' hidden' : row.n === 0 ? ' out' : row.n < rc * 0.35 ? ' low' : '');
      E.cnt.textContent = `${row.n}/${rc}`;
    }
  });
  const row = f.rows[selRow];
  $('#sh-take').disabled = !row.p;
  $('#sh-price').disabled = !row.p;
  if (msgTimer > 0) { msgTimer -= dt; if (msgTimer <= 0) $('#sh-msg').classList.add('hidden'); }
  tickHold(dt);
  if (!row.p && !fittingStock(f).length && !msgTimer) shelfMessage('Empty row', 'Order stock from the wholesaler, then tap the row to stock it', true), msgTimer = 999;
  if ((row.p || fittingStock(f).length) && msgTimer > 100) { msgTimer = 0; $('#sh-msg').classList.add('hidden'); }
  // popover
  if (popMode) {
    const sig = popMode + JSON.stringify([row, row.p ? s.prices[row.p] : 0, s.stock, selRow]);
    if (sig !== popSig && !pointerHeld) {
      popSig = sig;
      let html = '';
      if (popMode === 'price' && row.p) {
        const p = P(row.p), [cls, word] = verdict(s, p);
        html = `<h3>${pimg(p.id, 'pi')} ${p.name}</h3><div class="big-price">${money(s.prices[p.id])}</div>
          <div class="row3"><button class="btn" data-a="price" data-d="-5">−₱5</button><button class="btn" data-a="price" data-d="-1">−₱1</button><button class="btn" data-a="price" data-d="1">+₱1</button><button class="btn" data-a="price" data-d="5">+₱5</button></div>
          <p class="meta" style="text-align:center">Usual ${money(p.price)} · cost ${money(p.c)} · profit <b>${money(s.prices[p.id] - p.c)}</b></p>
          <p style="text-align:center"><span class="t ${cls}">${word}</span> about ${Math.round(buyChance(s, p) * 100)}% of shoppers will buy</p>
          <div class="row3"><button class="btn" data-a="reset">↺ Usual price</button><button class="btn primary" data-a="close">Done</button></div>`;
      } else if (popMode === 'pick') {
        const fit = fittingStock(f);
        html = `<h3>Restock with…</h3><div class="pick">${fit.map(id => `<button data-a="pick" data-p="${id}"><span class="i">${pimg(id)}</span><span><b>${P(id).name}</b><br><span class="meta">${stockCount(s, id)} pcs in the stockroom</span></span></button>`).join('')}</div>
          ${fit.length ? '' : '<p class="hint">Nothing in the stockroom fits here.</p>'}
          <div class="row3"><button class="btn" data-a="whole">🚚 Wholesaler</button><button class="btn" data-a="close">Close</button></div>`;
      }
      $('#sh-pop').innerHTML = iconize(html);
    }
  }
}

// ---------------------------------------------------------------- till view
let tillSig = '', changeDraft = [], draftFor = null;
$('#till-back').onclick = () => setView('world');
const closeDrawer = () => $('#cash-drawer').classList.remove('open');
// paying: the card goes onto the reader, cash goes into the register drawer
function takePayment() {
  const t = S().tills[viewArg];
  if (!t || t.stage !== 'pay' || world.paying) return;
  const i = viewArg;
  if (t.method === 'card') { SFX.click(); world.payCard(i, () => { SFX.beep(); host.send({ c: 'card', i }); }); }
  else { SFX.cash(); world.payCash(i, () => host.send({ c: 'cash', i })); }
}
function tillPrimary() {
  const t = S().tills[viewArg];
  if (t.stage === 'scan') { const k = t.belt.findIndex(b => !b.sc); if (k >= 0) host.send({ c: 'scan', i: viewArg, k }); }
  else if (t.stage === 'pay') takePayment();
}
const tillClick = (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b) return;
  const s = S(), t = s.tills[viewArg], a = b.dataset.a;
  if (a === 'card') host.send({ c: 'card', i: viewArg });
  else if (a === 'cash') host.send({ c: 'cash', i: viewArg });
  else if (a === 'scanall') host.send({ c: 'scanAll', i: viewArg });
  else if (a === 'bag') host.send({ c: 'bag', i: viewArg, k: +b.dataset.k });
  else if (a === 'd') { changeDraft.push(Number(b.dataset.v)); SFX.coin(); }
  else if (a === 'takecash') {
    // the customer's money flies into the drawer, which slides open
    flyArt(b.innerHTML, centerOf(b), centerOf($('#cd-slots')), { ms: 600, end: 0.5, fade: true });
    SFX.cash(); setTimeout(() => host.send({ c: 'cash', i: viewArg }), 380);
  }
  else if (a === 'undo') changeDraft.pop();
  else if (a === 'clear') changeDraft = [];
  else if (a === 'give') {
    const v = round2(changeDraft.reduce((x, y) => x + y, 0));
    // the change flies up to the customer's hand
    $('#cd-tray').querySelectorAll('.tray-item').forEach((it, i) => setTimeout(() => flyArt(it.innerHTML, centerOf(it), { x: innerWidth * 0.62, y: innerHeight * 0.28 }, { ms: 560, end: 0.6, fade: true, lift: -60 }), i * 60));
    setTimeout(() => host.send({ c: 'change', i: viewArg, v }), 200 + changeDraft.length * 60);
    changeDraft = [];
  }
  else if (a === 'auto') { host.send({ c: 'change', i: viewArg, v: round2(t.given - t.total - t.gave) }); changeDraft = []; }
  tillSig = '';
};
// build the drawer once: notes on top, coins below
$('#cd-slots').innerHTML = D.DENOMS.map(v => `<button class="cd-slot ${v >= 20 ? 'n' : 'c'}" data-v="${v}">
  <span class="cd-stack">${[0, 1, 2].map(i => `<span style="--i:${i}">${moneySVG(v)}</span>`).join('')}</span></button>`).join('');
$('#cd-slots').addEventListener('click', (e) => {
  const b = e.target.closest('.cd-slot');
  if (!b || view !== 'till') return;
  const v = Number(b.dataset.v), tray = $('#cd-tray');
  flyArt(moneySVG(v), centerOf(b), { x: tray.getBoundingClientRect().right - 40, y: centerOf(tray).y }, { cls: v >= 20 ? 'n' : 'c', ms: 420, lift: -50, done: () => { changeDraft.push(v); tillSig = ''; } });
  b.classList.remove('pick'); void b.offsetWidth; b.classList.add('pick');
  SFX.coin();
});
$('#till-panel').addEventListener('click', tillClick);
$('#cd-info').addEventListener('click', tillClick);
let lastLeft = null;
function renderTill() {
  const s = S(), t = s.tills[viewArg];
  if (!t || !t.open) return setView('world');
  if (draftFor !== t.cust) { draftFor = t.cust; changeDraft = []; }
  const draft = round2(changeDraft.reduce((a, b) => a + b, 0));
  const scanned = t.belt.filter(b => b.sc).length;
  const sig = JSON.stringify([t.stage, scanned, t.belt.map(b => b.bg), t.method, t.given, t.gave, t.line.length, draft, s.up.pos, s.up.scanner, t.total]);
  if (sig === tillSig) return;
  tillSig = sig;
  let html = '';
  const waiting = Math.max(0, t.line.length - (t.cust ? 1 : 0));
  const q = waiting ? `<div class="queue-dots">${'🧑'.repeat(Math.min(6, waiting))}</div><div class="sub">${waiting} waiting in line</div>` : '';
  if (t.stage === 'idle') {
    html = `<h3>🧾 Till ${viewArg + 1}</h3><div class="sub">${s.phase === 'open' || s.phase === 'closing' ? 'Waiting for the next customer…' : 'The shop is closed. Open it to get customers.'}</div>${q}`;
  } else if (t.stage === 'belt') {
    html = `<h3>Putting items on the belt…</h3>${q}`;
  } else if (t.stage === 'scan') {
    const inBag = t.belt.filter(b => b.sc).sort((a, b) => (a.bg || 99) - (b.bg || 99));
    html = `<h3>Scan into the bag 🛍️</h3><div class="sub">Tap each item on the belt (or press Space). <b>Heavy</b> first, <b>fragile</b> last!</div>
      <div class="till-total">${money(t.total)}</div><div class="sub">${scanned}/${t.belt.length} in the bag</div>
      <div class="bag-row">${inBag.map(b => pimg(b.p, 'pi sm')).join('') || '<span class="sub">empty bag</span>'}</div>
      ${s.up.scanner ? '<button class="pill-btn yellow" data-a="scanall">🔫 Scan all</button>' : ''}${q}`;
  } else if (t.stage === 'bag') {
    const inBag = t.belt.filter(b => b.bg).sort((a, b) => a.bg - b.bg);
    html = `<h3>Pack the bag 🛍️</h3><div class="sub">Heavy things first · fragile things last</div>
      <div class="bag-items">${t.belt.map((b, k) => b.bg ? '' : `<button class="w${P(b.p).wt}" data-a="bag" data-k="${k}"><span class="i">${pimg(b.p)}</span><small>${D.WT_NAME[P(b.p).wt]}</small></button>`).join('')}</div>
      <div class="bag-stack">${inBag.map(b => pimg(b.p, 'pi sm')).join('') || '<span class="sub" style="font-size:13px">empty bag</span>'}</div>${q}`;
  } else if (t.stage === 'pay' && t.method === 'card') {
    html = `<h3>Paying by card 💳</h3><div class="till-total">${money(t.total)}</div><div class="tap-hint">👆 Tap their card to swipe it</div>${q}`;
  } else if (t.stage === 'pay') {
    html = `<h3>Paying with cash 💵</h3><div class="till-total">${money(t.total)}</div><div class="sub">The customer hands you <b>${money(t.given)}</b>.</div><div class="tap-hint">👆 Tap their money to put it in the register</div>${q}`;
  } else if (t.stage === 'change') {
    const due = round2(t.given - t.total - t.gave);
    html = `<h3>Give change</h3><div class="sub">Pick notes and coins from the drawer below.</div>`;
    const left = round2(due - draft);
    const state = left > 0.004 ? 'short' : left < -0.004 ? 'over' : 'exact';
    const info = `<div class="cd-sums"><span>Total <b>${money(t.total)}</b></span><span>Paid <b>${money(t.given)}</b></span>${t.gave ? `<span>Given <b>${money(t.gave)}</b></span>` : ''}</div>
      <div class="cd-left ${state}" id="cd-left"><small>${state === 'over' ? 'Too much by' : state === 'exact' ? 'Exact change!' : 'Change left'}</small><b>${state === 'exact' ? '✓ ' + money(due) : money(Math.abs(left))}</b></div>
      <div class="cd-acts"><button class="small-btn" data-a="undo">↶ Undo</button><button class="small-btn" data-a="clear">Clear</button>
      ${s.up.pos ? '<button class="small-btn" data-a="auto">🧮 Auto</button>' : ''}
      <button class="pill-btn ${state === 'exact' ? 'green' : state === 'over' ? 'red' : 'yellow'} cd-give" data-a="give">Give change</button></div>`;
    $('#cd-info').innerHTML = iconize(info);
    if (lastLeft !== null && lastLeft !== left) { const el = $('#cd-left'); el.classList.add(state === 'over' ? 'shake' : state === 'exact' ? 'cheer' : 'tick'); }
    lastLeft = left;
  }
  $('#till-panel').innerHTML = iconize(html);
  // the drawer slides up while you give change; the tray shows what you've picked
  $('#cash-drawer').classList.toggle('open', t.stage === 'change');
  if (t.stage !== 'change') lastLeft = null;
  $('#cd-tray').innerHTML = changeDraft.map(v => `<span class="tray-item ${v >= 20 ? 'n' : 'c'}">${moneySVG(v)}</span>`).join('');
  $('#cd-sum').textContent = money(draft);
}

// ---------------------------------------------------------------- edit mode
let editSig = '';
$('#edit-done').onclick = () => setView('world');
// Plan view: the camera looks straight down at the whole shop; a warm overlay shows today's foot traffic.
let planView = false;
const renderPlanBtn = () => { $('#btn-plan').textContent = planView ? 'Back to 3D' : 'Plan view'; $('#btn-plan').classList.toggle('on', planView); };
$('#btn-plan').onclick = () => { planView = !planView; renderPlanBtn(); SFX.click(); };
document.querySelectorAll('[data-etab]').forEach(b => b.addEventListener('click', () => {
  edit.tab = b.dataset.etab; editSig = '';
  document.querySelectorAll('[data-etab]').forEach(x => x.classList.toggle('active', x === b));
}));
function catalogLock(s, kind, type) {
  const def = kind === 'decor' ? D.DECOR[type] : D.FIXTURES[type];
  if (def.license && !s.licenses[def.license]) return `Needs the ${D.CATS[def.license].name} license`;
  if (s.level < def.lvl) return `Level ${def.lvl}`;
  return null;
}
function renderEdit() {
  const s = S();
  if (s.phase !== 'closed' && s.phase !== 'after') return setView('world');
  const sig = JSON.stringify([edit.tab, edit.armed, edit.sel, edit.moving, s.money, s.level, s.licenses, s.up, s.tills.map(t => [t.open, t.staff]), s.fixtures.length, s.decor.length, s.zone]);
  if (sig !== editSig && !pointerHeld) {
    editSig = sig;
    const kind = edit.tab;
    const defs = kind === 'decor' ? D.DECOR : D.FIXTURES;
    $('#catalog').innerHTML = iconize(Object.entries(defs).map(([type, d]) => {
      const lock = catalogLock(s, kind, type);
      const pic = CATALOG_PIC[type];
      const icon = pic && hasSpr(pic) ? `<img class="cat-pic" src="${sprURL(pic)}" alt="" draggable="false">` : kind === 'decor' ? d.icon : ['wood', 'wide'].includes(type) ? '🗄️' : D.CATS[d.cats[0]].icon;
      const armed = edit.armed && edit.armed.type === type;
      return `<div class="cat-item ${lock ? 'locked' : ''} ${armed ? 'armed' : ''}" data-kind="${kind}" data-type="${type}">
        ${lock ? `<div class="lock">${lock}</div>` : ''}<div class="i">${icon}</div><b>${d.name}</b>
        <div class="c ${s.money < d.cost ? 'poor' : ''}">${money(d.cost)}</div><div class="z">${kind === 'decor' ? `+${d.cozy} cozy` : `${d.rows} rows · ${d.w} wide`}</div></div>`;
    }).join(''));
    // upgrades, tills, staff
    const btn = (label, sub, a, attrs, ok, color) => `<button class="pill-btn ${ok ? color : 'grey'}" data-a="${a}" ${attrs}>${label}<small>${sub}</small></button>`;
    let side = '';
    const ex = D.EXPANSIONS[s.zone];
    if (ex) side += s.level < ex.lvl ? btn(`${ex.icon} Expand: ${ex.name}`, `Level ${ex.lvl}`, 'none', '', false, 'yellow')
      : btn(`${ex.icon} Expand: ${ex.name}`, `${money(ex.cost)} · +${ex.x1 - ex.x0 + 1} tiles wider`, 'expand', '', s.money >= ex.cost, 'yellow');
    for (const [k, u] of Object.entries(D.UPGRADES)) {
      const tier = s.up[k];
      if (tier >= u.costs.length) { side += btn(`${u.icon} ${u.name}`, `MAX · ${u.fmt(u.levels[tier])}`, 'none', '', false, 'blue'); continue; }
      const need = u.need[tier];
      side += s.level < need ? btn(`${u.icon} ${u.name}`, `Level ${need}`, 'none', '', false, 'blue')
        : btn(`${u.icon} ${u.name}`, `${money(u.costs[tier])} · ${u.fmt(u.levels[tier])} → ${u.fmt(u.levels[tier + 1])}`, 'up', `data-k="${k}"`, s.money >= u.costs[tier], 'blue');
    }
    s.tills.forEach((t, i) => {
      if (!t.open) side += s.level < D.TILLS[i].lvl ? btn(`🧾 Till ${i + 1}`, `Level ${D.TILLS[i].lvl}`, 'none', '', false, 'red') : btn(`🧾 Till ${i + 1}`, money(D.TILLS[i].cost), 'till', `data-i="${i}"`, s.money >= D.TILLS[i].cost, 'red');
    });
    side += btn('👥 Staff & jobs', 'Hire helpers to automate the shop', 'staff', '', true, 'green');
    $('#edit-side').innerHTML = iconize(side);
    renderEditBar(s);
    $('#edit-top').textContent = edit.moving ? 'Tap a new spot · green fits, red is blocked'
      : edit.armed ? (edit.touch ? 'Tap the floor to preview, then tap ✓ Place' : 'Click the floor to place it · green fits, red is blocked')
      : edit.sel ? 'Move it, or sell it back' : edit.tab === 'decor' ? 'Pick a decoration · cozy shops make customers happier' : 'Pick a shelf below, or tap one in your shop to move or sell it';
  }
}

// The action bar above the catalog: what you're doing, and buttons to finish or cancel it.
const defOf = (kind, type) => (kind === 'decor' ? D.DECOR : D.FIXTURES)[type];
const objOf = (s, sel) => sel && (sel.kind === 'decor' ? s.decor : s.fixtures).find(o => o.id === sel.id);
function itemIcon(kind, def) { return kind === 'decor' ? `<span class="bar-ico">${def.icon}</span>` : `<span class="bar-ico">${icon('box')}</span>`; }
// painted pictures for the build catalogue (decor without one keeps its icon)
const CATALOG_PIC = { wood: 'f_shelf_full', wide: 'f_shelf_empty', candy: 'f_candy', cooler: 'f_cooler', fridge: 'f_dairy', produce: 'f_produce', bread: 'f_bread', freezer: 'f_freezer',
  flowers: 'o_planter', bench: 'o_bench', lamp: 'o_lamp', plant: 'o_tree' };
function renderEditBar(s) {
  const bar = $('#edit-sel');
  let html = '';
  if (edit.armed) {
    const def = defOf(edit.armed.kind, edit.armed.type), g = edit.ghost;
    html = `${itemIcon(edit.armed.kind, def)}<div class="bar-txt"><b>${def.name}</b><small>${money(def.cost)}${s.money < def.cost ? ' · not enough money' : ''}</small></div>
      <button class="pill-btn blue small" data-a="turn" title="Turn (R)">⟳ Turn</button>
      ${g && edit.touch ? `<button class="pill-btn green small" data-a="confirm" ${g.ok ? '' : 'disabled'}>✓ Place here</button>` : ''}
      <button class="pill-btn grey small" data-a="cancel">✕ Cancel</button>`;
  } else if (edit.sel) {
    const o = objOf(s, edit.sel);
    if (!o) { edit.sel = null; }
    else {
      const def = defOf(edit.sel.kind, o.type), back = def.cost * (o.fresh ? 1 : D.SELL_BACK);
      const items = edit.sel.kind === 'fixture' ? o.rows.reduce((a, r) => a + r.n, 0) : 0;
      if (edit.moving) {
        const g = edit.ghost;
        html = `${itemIcon(edit.sel.kind, def)}<div class="bar-txt"><b>Moving ${def.name}</b><small>Free to move</small></div>
          <button class="pill-btn blue small" data-a="turn" title="Turn (R)">⟳ Turn</button>
          ${g && edit.touch ? `<button class="pill-btn green small" data-a="confirm" ${g.ok ? '' : 'disabled'}>✓ Put here</button>` : ''}
          <button class="pill-btn grey small" data-a="cancel">✕ Cancel</button>`;
      } else if (edit.confirmSell) {
        html = `<div class="bar-txt"><b>${o.fresh ? 'Return' : 'Sell'} the ${def.name.toLowerCase()} for ${money(back)}?</b>
          <small>${items ? `The ${items} items on it go back to the stockroom.` : o.fresh ? 'Placed today, so you get the full price back.' : 'You get half the price back.'}</small></div>
          <button class="pill-btn red small" data-a="sell">Yes, ${o.fresh ? 'return' : 'sell'} it</button><button class="pill-btn grey small" data-a="nosell">Keep it</button>`;
      } else if (edit.renaming && edit.sel.kind === 'fixture') {
        const ideas = [...new Set([...def.cats.map(c => D.CATS[c].name), ...o.rows.filter(r => r.p).map(r => P(r.p).name)])].slice(0, 4);
        html = `<div class="bar-txt name-edit"><b>Name this shelf</b>
            <input id="sel-name" maxlength="16" placeholder="${D.CATS[def.cats[0]].name}" value="${(o.name || '').replace(/"/g, '&quot;')}" autocomplete="off">
            <span class="name-ideas">${ideas.map(n => `<button class="chip-opt" data-a="idea" data-n="${n}">${n}</button>`).join('')}</span></div>
          <button class="pill-btn green small" data-a="savename">✓ Save</button>
          <button class="pill-btn grey small" data-a="noname">✕</button>`;
      } else {
        html = `${itemIcon(edit.sel.kind, def)}<div class="bar-txt"><b>${o.name ? `${o.name} · ` : ''}${def.name}</b><small>${edit.sel.kind === 'fixture' ? `${o.rows.length} rows · ${items} items` : `+${def.cozy} cozy`}</small></div>
          ${edit.sel.kind === 'fixture' ? `<button class="pill-btn yellow small" data-a="rename">🏷️ Sign: ${o.name || D.CATS[def.cats[0]].name}</button>` : ''}
          <button class="pill-btn blue small" data-a="move">✥ Move</button>
          <button class="pill-btn blue small" data-a="turn" title="Turn (R)">⟳ Turn</button>
          <button class="pill-btn red small" data-a="asksell">${o.fresh ? '↶ Undo · full refund' : `Sell · +${money(back)}`}</button>
          <button class="pill-btn grey small" data-a="desel">✕</button>`;
      }
    }
  }
  bar.classList.toggle('hidden', !html);
  if (html && bar.dataset.html !== html) { bar.dataset.html = html; bar.innerHTML = iconize(html); }
}
function cancelEdit() { Object.assign(edit, { armed: null, ghost: null, sel: null, moving: false, confirmSell: false, renaming: false }); editSig = ''; }
function saveShelfName(name) {
  if (edit.sel) host.send({ c: 'nameFixture', id: edit.sel.id, name });
  edit.renaming = false; editSig = ''; $('#edit-sel').dataset.html = '';
}
$('#edit-side').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a;
  if (a === 'up') host.send({ c: 'upgrade', k: b.dataset.k });
  if (a === 'expand') host.send({ c: 'expand' });
  if (a === 'staff') openModal('staff');
  if (a === 'till') host.send({ c: 'buyTill', i: +b.dataset.i });
  editSig = '';
});
$('#edit-sel').addEventListener('keydown', (e) => {
  if (e.target.id !== 'sel-name') return;
  e.stopPropagation();
  if (e.key === 'Enter') saveShelfName(e.target.value);
  if (e.key === 'Escape') { edit.renaming = false; editSig = ''; }
});
$('#edit-sel').addEventListener('click', (e) => {
  const b = e.target.closest('button[data-a]');
  if (!b || b.disabled) return;
  const a = b.dataset.a;
  SFX.click();
  if (a === 'confirm') return placeGhost();
  if (a === 'cancel') { if (edit.moving) { edit.moving = false; edit.ghost = null; } else cancelEdit(); }
  if (a === 'move') { edit.moving = true; edit.rot = objOf(S(), edit.sel)?.rot || 0; edit.ghost = null; }
  if (a === 'turn') return turnEdit(1);
  if (a === 'rename') { edit.renaming = true; requestAnimationFrame(() => { const i = $('#sel-name'); if (i) { i.focus(); i.select(); } }); }
  if (a === 'idea') { const i = $('#sel-name'); if (i) { i.value = b.dataset.n; i.focus(); } return; }
  if (a === 'savename') return saveShelfName($('#sel-name') ? $('#sel-name').value : '');
  if (a === 'noname') edit.renaming = false;
  if (a === 'asksell') edit.confirmSell = true;
  if (a === 'nosell') edit.confirmSell = false;
  if (a === 'sell') { host.send({ c: 'sell', kind: edit.sel.kind, id: edit.sel.id }); cancelEdit(); }
  if (a === 'desel') cancelEdit();
  editSig = '';
});
// Catalog: tap to pick (tap again to put it back), or press and drag straight onto the floor.
$('#catalog').addEventListener('pointerdown', (e) => {
  const it = e.target.closest('.cat-item');
  if (!it || !host) return;
  const lock = catalogLock(S(), it.dataset.kind, it.dataset.type);
  if (lock) return toast(lock);
  if (edit.armed && edit.armed.type === it.dataset.type) { cancelEdit(); return; }
  Object.assign(edit, { armed: { kind: it.dataset.kind, type: it.dataset.type }, sel: null, moving: false, confirmSell: false, dragging: true, ghost: null, rot: 0, touch: e.pointerType === 'touch' });
  editSig = '';
  e.preventDefault();
});
window.addEventListener('pointermove', (e) => { if (edit.dragging && view === 'edit') updateGhost(e.clientX, e.clientY); });
window.addEventListener('pointerup', (e) => {
  if (!edit.dragging) return;
  edit.dragging = false;
  const el = document.elementFromPoint(e.clientX, e.clientY);
  if (el === canvas && edit.ghost) placeGhost();   // dragged onto the floor
});
function ghostTarget(cx, cy, kind, type) {
  const f = world.floorAt(cx, cy);
  if (!f) return null;
  const w = defOf(kind, type).w;
  return (edit.rot || 0) & 1 ? { x: Math.floor(f.x), y: Math.round(f.y - w / 2) } : { x: Math.round(f.x - w / 2), y: Math.floor(f.y) };
}
function updateGhost(cx, cy) {
  const s = S();
  let kind, type, ignore;
  if (edit.moving && edit.sel) {
    kind = edit.sel.kind;
    const o = objOf(s, edit.sel);
    if (!o) return;
    type = o.type; ignore = o.id;
  } else if (edit.armed) ({ kind, type } = edit.armed);
  else return;
  const t = ghostTarget(cx, cy, kind, type);
  if (!t) { edit.ghost = null; return; }
  const rot = edit.rot || 0;
  const chk = canPlace(s, kind, type, t.x, t.y, ignore, rot);
  edit.ghost = { kind, type, x: t.x, y: t.y, rot, ok: chk.ok, why: chk.why, ignore };
}
function turnEdit(dir = 1) {
  if (edit.armed || edit.moving) {
    edit.rot = ((edit.rot || 0) + (dir < 0 ? 3 : 1)) % 4;
    if (edit.ghost) { const g = edit.ghost, chk = canPlace(S(), g.kind, g.type, g.x, g.y, g.ignore, edit.rot); Object.assign(g, { rot: edit.rot, ok: chk.ok, why: chk.why }); }
  } else if (edit.sel) host.send({ c: 'rotate', kind: edit.sel.kind, id: edit.sel.id, dir });
  SFX.click && SFX.click(); editSig = ''; $('#edit-sel').dataset.html = '';
}
function placeGhost() {
  const g = edit.ghost;
  if (!g) return;
  if (!g.ok) return toast(g.why || 'That spot doesn’t work');
  if (edit.moving) { host.send({ c: 'move', kind: g.kind, id: edit.sel.id, x: g.x, y: g.y, rot: g.rot || 0 }); edit.moving = false; edit.ghost = null; }
  else {
    if (S().money < defOf(g.kind, g.type).cost) return toast('Not enough money');
    host.send({ c: 'place', kind: g.kind, type: g.type, x: g.x, y: g.y, rot: g.rot || 0 });   // the 'place' event selects it
  }
  editSig = '';
}
function editTap(cx, cy, touch) {
  if (edit.armed || edit.moving) {
    edit.touch = touch;
    const before = edit.ghost && { x: edit.ghost.x, y: edit.ghost.y };
    updateGhost(cx, cy);
    // touch: first tap previews, tapping the same spot again (or ✓) places it
    if (!touch || (before && edit.ghost && before.x === edit.ghost.x && before.y === edit.ghost.y)) placeGhost();
    editSig = '';
    return;
  }
  const hit = world.pick(cx, cy);
  edit.confirmSell = false;
  if (hit && (hit.kind === 'fixture' || hit.kind === 'decor')) edit.sel = { kind: hit.kind, id: hit.id };
  else edit.sel = null;
  editSig = '';
}
// A floating price / reason tag that follows the ghost.
function renderGhostTag() {
  const tag = $('#ghost-tag'), g = view === 'edit' ? edit.ghost : null;
  if (!g) { tag.classList.add('hidden'); return; }
  const def = defOf(g.kind, g.type), gc = (g.rot || 0) & 1 ? { x: g.x + 0.5, y: g.y + def.w / 2 } : { x: g.x + def.w / 2, y: g.y + 0.5 }, p = world.project(gc.x, g.kind === 'decor' ? 1.3 : 2.1, gc.y);
  tag.classList.remove('hidden');
  tag.className = 'ghost-tag ' + (g.ok ? 'ok' : 'bad');
  tag.textContent = g.ok ? (edit.moving ? 'Move here' : money(def.cost)) : (g.why || 'Blocked');
  tag.style.left = p.x + 'px'; tag.style.top = p.y + 'px';
}

// ---------------------------------------------------------------- HUD
const hudCache = {};
let pulsing = null;
const levelUpQueue = [];
function showLevelUps() {
  if (!levelUpQueue.length || anyModal() || view !== 'world') return;
  const ev = levelUpQueue.shift();
  $('#lu-level').textContent = ev.level;
  $('#lu-list').innerHTML = iconize((ev.unlocks.length ? ev.unlocks : ['⭐ Bigger daily goals and rewards']).map((u, i) => `<div style="animation-delay:${i * 0.08}s">${u}</div>`).join(''));
  $('#levelup').classList.remove('hidden');
  SFX.levelUp(); confetti(60); buzz([25, 50, 25]);
}
// HUD text: emoji become our drawn icons
function setText(sel, text) { if (hudCache[sel] !== text) { hudCache[sel] = text; $(sel).innerHTML = iconize(escapeHtml(text)); } }
function setBadge(sel, n) { const el = $(sel); el.classList.toggle('hidden', !n); if (n) setText(sel, String(n)); }
function clockText(s) {
  const hrs = 8 + (s.time / D.DAY_LEN) * 12;
  const h = Math.floor(hrs), m = Math.floor((hrs - h) * 6) * 10;
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`;
}
// Stack the HUD columns under whatever sits above them, so nothing overlaps at any window size.
function layoutHUD() {
  const gap = innerHeight < 561 ? 8 : 14;
  { const dr = $('#dock-right').getBoundingClientRect(), jb = $('#jobs'); const b = Math.round(innerHeight - dr.top + gap); if (jb.dataset.bottom !== String(b)) { jb.dataset.bottom = b; jb.style.bottom = b + 'px'; } }
  const place = (el, top) => { top = Math.round(top); if (el.dataset.top !== String(top)) { el.dataset.top = top; el.style.top = top + 'px'; } };
  const goal = $('#goal-card').getBoundingClientRect();
  const db = $('#delivery-banner');
  if (!db.classList.contains('hidden')) {
    const c = $('#hud-center').getBoundingClientRect(), r = db.getBoundingClientRect();
    let top = c.bottom + gap;
    for (const sel of ['#goal-card', '#hud-tr', '#hud-stock']) { const b = $(sel).getBoundingClientRect(); if (b.width && b.left < r.right && b.right > r.left) top = Math.max(top, b.bottom + gap); }
    place(db, top);
  }
  { let top = goal.bottom + gap; const sr = $('#side').getBoundingClientRect(), br = db.getBoundingClientRect();
    if (!db.classList.contains('hidden') && br.left < sr.right && br.right > sr.left) top = Math.max(top, br.bottom + gap);
    place($('#side'), top); }
  { const jb = $('#jobs'); jb.classList.remove('tight', 'mini');
    if (!jb.classList.contains('hidden') && !db.classList.contains('hidden')) { const r = jb.getBoundingClientRect(), b = db.getBoundingClientRect(); if (r.top < b.bottom + gap && r.left < b.right && r.right > b.left) { jb.classList.add('tight'); const r2 = jb.getBoundingClientRect(); jb.classList.toggle('mini', r2.top < b.bottom + gap); } } else jb.classList.remove('mini'); }
  const cl = $('#checklist');
  cl.classList.toggle('squeezed', !db.classList.contains('hidden') && innerHeight < 561);
  cl.classList.toggle('compact', !db.classList.contains('hidden') && (innerWidth < 1100 || innerHeight < 700));
  if (!cl.classList.contains('hidden')) {
    const r = cl.getBoundingClientRect();
    let top = 0;
    for (const sel of ['#hud-tr', '#hud-stock', '#hud-center', '#goal-card', '#delivery-banner']) {
      const b = $(sel).getBoundingClientRect();
      if (b.width && b.left < r.right && b.right > r.left) top = Math.max(top, b.bottom + gap);
    }
    place(cl, top);
  }
}
function renderJobs(s) {
  const el = $('#jobs'), ph = s.phase;
  let head = '', cards = '';
  if (ph === 'closed') {
    const list = prepList(s), left = list.filter(i => !i.done);
    head = `☀️ Morning jobs${s.streak ? ` <span class="streak">🔥 ${s.streak}</span>` : ''}`;
    cards = left.length ? left.map(i => `<button class="job-card morning" data-k="${i.k}"><span class="jc-ico">${i.icon}</span><span class="jc-txt"><b>${i.text}</b><small>Prep bonus</small></span></button>`).join('')
      : '<div class="job-card done"><span class="jc-ico">✨</span><span class="jc-txt"><b>All set!</b><small>Open the shop for your bonus</small></span></div>';
  } else if (ph === 'after') {
    const eve = s.eve || {}, left = D.EVE_JOBS.filter(j => !eve[j.k]);
    head = '🌙 Closing jobs';
    cards = left.length ? left.map(j => `<button class="job-card evening" data-job="${j.k}"><span class="jc-ico">${j.icon}</span><span class="jc-txt"><b>${j.name}</b><small>+${money(j.tip * D.PESO)} tip</small></span></button>`).join('')
      : '<div class="job-card done"><span class="jc-ico">🌙</span><span class="jc-txt"><b>All tidy!</b><small>End the day when you’re ready</small></span></div>';
  }
  el.classList.toggle('hidden', !head);
  const sig = head + cards;
  if (el.dataset.sig !== sig) { el.dataset.sig = sig; $('#jobs-head').innerHTML = iconize(head); $('#jobs-cards').innerHTML = iconize(cards); }
}
$('#jobs').addEventListener('click', (e) => {
  const m = e.target.closest('[data-k]'), j = e.target.closest('[data-job]');
  if (m) doChecklist(m.dataset.k);
  if (j) openJobGame(j.dataset.job);
});

// ---- closing-time mini games
let jg = null;
const DUST = '<svg viewBox="0 0 64 64"><g stroke="#5a3d2e" stroke-width="3"><circle cx="24" cy="36" r="14" fill="#cfc6bd"/><circle cx="40" cy="34" r="16" fill="#dcd4cb"/><circle cx="32" cy="24" r="12" fill="#e6dfd7"/></g><circle cx="28" cy="32" r="2.5" fill="#5a3d2e"/><circle cx="38" cy="32" r="2.5" fill="#5a3d2e"/></svg>';
function openJobGame(k) {
  const job = D.EVE_JOBS.find(j => j.k === k), s = S();
  if (!job || s.phase !== 'after' || (s.eve || {})[k]) return;
  const stage = $('#jg-stage');
  $('#jg-title').innerHTML = iconize(`${job.icon} ${job.name}`);
  $('#jg-tip').textContent = `+${money(job.tip * D.PESO)} tip`;
  $('#jg-how').textContent = job.how;
  stage.className = 'jg-stage ' + k; stage.innerHTML = '';
  const rnd = (a, b) => a + Math.random() * (b - a);
  let total = 0;
  if (k === 'till') {
    // a messy pile of the day's money on the left, a labelled tray on the right
    const SLOTS = [1000, 500, 200, 100, 50, 20, 10, 5, 1, 0.25];
    const pick = () => SLOTS[Math.floor(Math.pow(Math.random(), 0.8) * SLOTS.length)];
    const pile = Array.from({ length: 12 }, pick);
    stage.innerHTML = `<div class="jg-total"><small>Today’s till</small><b id="jg-sum">₱0.00</b></div>
      <div class="jg-pile" id="jg-pile">${pile.map((v, i) => `<div class="jg-money ${v >= 20 ? 'n' : 'c'}" data-v="${v}" style="left:${4 + Math.random() * 62}%;top:${8 + Math.random() * 66}%;--r:${Math.round(Math.random() * 70 - 35)}deg;z-index:${i + 1}">${moneySVG(v)}</div>`).join('')}</div>
      <div class="jg-tray">${SLOTS.map(v => `<div class="jg-tslot ${v >= 20 ? 'n' : 'c'}" data-v="${v}"><div class="jg-in"></div><span class="jg-lbl">${v >= 1 ? '₱' + v : '25¢'}</span></div>`).join('')}</div>`;
    total = pile.length;
  } else if (k === 'baskets') {
    stage.innerHTML = '<div class="jg-stack" id="jg-stack"></div>';
    total = 7;
    for (let i = 0; i < total; i++) stage.insertAdjacentHTML('beforeend', `<button class="jg-basket" style="left:${rnd(6, 62)}%;top:${rnd(14, 74)}%;--r:${rnd(-40, 40)}deg">${icon('basket')}</button>`);
  } else {
    total = 9;
    for (let i = 0; i < total; i++) stage.insertAdjacentHTML('beforeend', `<button class="jg-dust" style="left:${rnd(6, 86)}%;top:${rnd(10, 78)}%;--s:${rnd(0.8, 1.25)}">${DUST}</button>`);
  }
  jg = { k, total, n: 0, sum: 0 };
  $('#jg-fill').style.width = '0%';
  $('#job-game').classList.remove('hidden');
  SFX.click();
}
function jobStep() {
  if (!jg) return;
  jg.n++;
  $('#jg-fill').style.width = Math.round(jg.n / jg.total * 100) + '%';
  if (jg.n >= jg.total) {
    const k = jg.k; jg = null;
    SFX.mission();
    $('#jg-stage').insertAdjacentHTML('beforeend', '<div class="jg-done">All done! ✨</div>');
    $('#jg-stage').lastElementChild.innerHTML = iconize($('#jg-stage').lastElementChild.innerHTML);
    setTimeout(() => { $('#job-game').classList.add('hidden'); host.send({ c: 'eveJob', k }); }, 900);
  }
}
$('#jg-skip').onclick = () => { if (jg) host.send({ c: 'eveJob', k: jg.k, skip: true }); jg = null; $('#job-game').classList.add('hidden'); };
$('#jg-stage').addEventListener('pointerdown', (e) => jobHit(e.target));
$('#jg-stage').addEventListener('pointermove', (e) => { if (e.buttons && jg && jg.k === 'sweep') jobHit(document.elementFromPoint(e.clientX, e.clientY)); });
// Count the till: drag (or tap, then tap a slot) each piece into its matching slot.
let tDrag = null;
function tillPlace(el, slot) {
  if (!jg || !el || !slot) return false;
  if (slot.dataset.v !== el.dataset.v) {                       // wrong slot: wobble and slide back
    el.style.transition = 'transform .35s cubic-bezier(.34,1.56,.64,1)'; el.style.transform = '';
    el.classList.remove('picked'); el.classList.add('nope'); setTimeout(() => el.classList.remove('nope'), 400);
    SFX.squish && SFX.squish();
    return false;
  }
  const into = slot.querySelector('.jg-in'), n = into.children.length;
  el.className = 'jg-placed ' + (Number(el.dataset.v) >= 20 ? 'n' : 'c');
  el.removeAttribute('style'); el.style.setProperty('--k', n);
  into.appendChild(el);
  slot.classList.remove('hit'); void slot.offsetWidth; slot.classList.add('hit');
  jg.sum = Math.round((jg.sum + Number(el.dataset.v)) * 100) / 100;
  const s = $('#jg-sum'); s.textContent = money(jg.sum); s.classList.remove('bump'); void s.offsetWidth; s.classList.add('bump');
  SFX.coin(); jobStep();
  return true;
}
$('#jg-stage').addEventListener('pointerdown', (e) => {
  if (!jg || jg.k !== 'till') return;
  const el = e.target.closest('.jg-money'), slot = e.target.closest('.jg-tslot');
  const picked = $('#jg-stage .jg-money.picked');
  if (!el && slot && picked) { tillPlace(picked, slot); return; }
  if (!el) return;
  e.preventDefault();
  if (picked && picked !== el) picked.classList.remove('picked');
  tDrag = { el, x: e.clientX, y: e.clientY, moved: false };
  el.style.transition = 'none'; el.style.zIndex = 99; el.classList.add('drag');
  el.setPointerCapture(e.pointerId);
});
$('#jg-stage').addEventListener('pointermove', (e) => {
  if (!tDrag) return;
  const dx = e.clientX - tDrag.x, dy = e.clientY - tDrag.y;
  if (Math.hypot(dx, dy) > 8) tDrag.moved = true;
  tDrag.el.style.transform = `translate(${dx}px, ${dy}px) rotate(0deg) scale(1.08)`;
});
$('#jg-stage').addEventListener('pointerup', (e) => {
  if (!tDrag) return;
  const { el, moved } = tDrag; tDrag = null;
  el.classList.remove('drag');
  if (!moved) { el.style.transform = ''; el.classList.toggle('picked'); return; }   // a tap picks it up
  const under = document.elementsFromPoint(e.clientX, e.clientY).find(n => n.classList && n.classList.contains('jg-tslot'));
  if (!under || !tillPlace(el, under)) { el.style.transition = 'transform .35s cubic-bezier(.34,1.56,.64,1)'; el.style.transform = ''; }
});
function jobHit(t) {
  if (!jg || !t || jg.k === 'till') return;
  const slot = t.closest && t.closest('.jg-slot:not(.empty)'), basket = t.closest && t.closest('.jg-basket:not(.gone)'), dust = t.closest && t.closest('.jg-dust:not(.gone)');
  if (slot) {
    slot.classList.add('empty');
    slot.querySelectorAll('.cd-stack span').forEach((n, i) => setTimeout(() => flyArt(n.innerHTML, centerOf(n), centerOf($('#jg-bag')), { ms: 480, end: 0.3, fade: true, cls: 'n' }), i * 70));
    setTimeout(() => { const bag = $('#jg-bag'); bag.classList.remove('gulp'); void bag.offsetWidth; bag.classList.add('gulp'); SFX.coin(); }, 420);
    jobStep();
  } else if (basket) {
    basket.classList.add('gone');
    const stack = $('#jg-stack'), h = stack.children.length;
    flyArt(basket.innerHTML, centerOf(basket), { x: centerOf(stack).x, y: stack.getBoundingClientRect().bottom - 30 - h * 16 }, { ms: 450, end: 1, done: () => { stack.insertAdjacentHTML('beforeend', `<span style="--h:${h}">${icon('basket')}</span>`); } });
    SFX.place(); jobStep();
  } else if (dust) {
    dust.classList.add('gone'); SFX.scrub(); jobStep();
  }
}

let lastWeather = '', moneyShown = null, moneyAt = 0, deliveryMax = 0;
function updateHUD() {
  renderJobs(S());
  $('#checklist').classList.add('hidden');
  layoutHUD();
  { const s0 = S(); audio.setMood(s0.phase === 'open' || s0.phase === 'closing' ? 'open' : s0.phase === 'summary' || s0.phase === 'after' ? 'night' : 'prep'); setAmbience(s0.weather === 'rain' ? 'rain' : null); }
  const s = S();
  setText('#hud-level', String(s.level));
  const lo = D.xpFor(s.level), hi = D.xpFor(s.level + 1);
  $('#hud-xp').style.width = Math.round(((s.xp - lo) / (hi - lo)) * 100) + '%';
  setText('#hud-rep', s.rep.toFixed(1));
  const tNow = performance.now(), mdt = Math.min(0.1, (tNow - (moneyAt || tNow)) / 1000); moneyAt = tNow;
  if (moneyShown == null || Math.abs(s.money - moneyShown) > 1e6) moneyShown = s.money;
  const before = moneyShown;
  moneyShown += (s.money - moneyShown) * Math.min(1, mdt * 7);
  if (Math.abs(s.money - moneyShown) < 0.5) moneyShown = s.money;
  if (s.money > before + 0.5 && !$('.money-pill').classList.contains('bump')) { const mp = $('.money-pill'); mp.classList.add('bump'); setTimeout(() => mp.classList.remove('bump'), 400); }
  setText('#hud-money', money(Math.round(moneyShown * 100) / 100));
  // big, easy-to-see delivery banner
  const db = $('#delivery-banner'), pend = s.deliveries.length ? Math.min(...s.deliveries.map(d => d.t)) : 0;
  if (s.deliveries.length) deliveryMax = Math.max(deliveryMax, pend); else deliveryMax = 0;
  const unloading = world.courier && (world.courier.busy || world.courier.queue) && world.toPallet > 0;
  const bannerMode = unloading ? 'coming' : s.pallet.length ? 'here' : s.deliveries.length ? 'coming' : '';
  db.classList.toggle('hidden', !bannerMode);
  db.classList.toggle('here', bannerMode === 'here');
  if (bannerMode === 'coming') {
    setText('#db-text', unloading ? 'The delivery is coming in…' : `Delivery truck arrives in ${Math.max(1, Math.ceil(pend))}s`);
    $('#db-fill').style.width = Math.round((1 - pend / Math.max(1, deliveryMax)) * 100) + '%';
  } else if (bannerMode === 'here') {
    setText('#db-text', `${s.pallet.length} box${s.pallet.length > 1 ? 'es' : ''} at the door! Tap to bring them in`);
    $('#db-fill').style.width = '100%';
  }
  setText('#hud-stock-n', `${boxesUsed(s)}/${storageCap(s)}`);
  $('#hud-stock').classList.toggle('full', boxesUsed(s) >= storageCap(s));
  const ph = s.phase;
  const wx = WEATHER[s.weather] || WEATHER.sunny;
  if (lastWeather !== s.weather + s.day) {
    if (lastWeather) toast(s.weather === 'rain' ? '🌧️ Rainy day: a few less shoppers today' : s.weather === 'cloudy' ? '⛅ A cloudy, calm day' : '☀️ A sunny day: lots of shoppers!');
    lastWeather = s.weather + s.day;
  }
  setText('#hud-day', `${wx.icon} Day ${s.day}${D.isMarketDay(s.day) ? ' · 🎪 Market' : ''} · ${ph === 'open' ? (s.rush ? s.rush : clockText(s)) : ph === 'closing' ? 'Closing…' : 'Closed'}`);
  // the day's timeline: rush hours as warm blocks, and where we are now
  const line = $('#day-line');
  if (!line.dataset.built) {
    line.dataset.built = '1';
    line.innerHTML = D.RUSHES.map(r => `<i class="rush" style="left:${r.from * 100}%;width:${(r.to - r.from) * 100}%" title="${r.name}"></i>`).join('') + '<b class="now"></b>';
  }
  line.classList.toggle('hidden', ph !== 'open');
  if (ph === 'open') line.querySelector('.now').style.left = Math.min(100, (s.time / D.DAY_LEN) * 100) + '%';
  const btn = $('#btn-day');
  const showBtn = ph === 'closed' || ph === 'after';
  btn.classList.toggle('hidden', !showBtn);
  $('.day-row').classList.toggle('solo', !showBtn);
  setText('#btn-day', ph === 'closed' ? '☀️ Open shop' : '🌙 End the day');
  btn.classList.toggle('open', ph === 'closed');
  // customers & stars
  const goals = D.starGoals(s.level);
  setText('#hud-served', String(s.stats.served));
  setText('#hud-record', `Record ${s.record}`);
  $('#hud-starfill').style.width = Math.min(100, (s.stats.served / goals[2]) * 100) + '%';
  goals.forEach((g, i) => { const st = $('#st' + (i + 1)); st.style.left = (g / goals[2]) * 100 + '%'; st.classList.toggle('on', s.stats.served >= g); });
  // next goal (+ pulse the button it needs)
  const m = STORY[s.story];
  if (m) {
    const v = Math.min(m.n, m.val(s));
    setText('#goal-icon', m.icon); setText('#goal-text', m.text); setText('#goal-prog', fmtGoal(m, v));
    setText('#goal-hint', m.hint && (prefs.coachOff || s.story >= 10) ? '👉 ' + m.hint : '');
    $('#goal-bar').style.width = Math.round((v / m.n) * 100) + '%';
  } else { setText('#goal-text', 'All goals complete! 🎉'); setText('#goal-prog', ''); setText('#goal-hint', ''); $('#goal-bar').style.width = '100%'; }
  const want = m && m.ui && !(m.fmt === 'money' && s.money < m.n) ? m.ui : null;
  if (want !== pulsing) { if (pulsing) $(pulsing)?.classList.remove('pulse'); if (want) $(want)?.classList.add('pulse'); pulsing = want; }
  // morning checklist (while closed) and combo (while open)
  const cl = $('#checklist');
  if (ph === 'closed') {
    const list = prepList(s), sig = JSON.stringify([list, s.streak]);
    // (the old checklist card is replaced by the job cards in the corner)
    if (cl.dataset.sig !== sig) {
      cl.dataset.sig = sig;
      const all = list.every(i => i.done);
      cl.innerHTML = iconize(`<h4>☀️ Morning jobs <span>${s.streak ? `🔥 ${s.streak}` : ''}</span></h4>` +
        list.map(i => `<div class="ci ${i.done ? 'done' : ''}" data-k="${i.k}" title="${i.text}"><span class="box">${i.done ? '✓' : ''}</span><span>${i.icon}</span><span class="tx">${i.text}</span></div>`).join('') +
        `<div class="bonus">${all ? '✨ All set! Open the shop for your prep bonus' : 'Finish all four before opening for a bonus & streak'}</div>`);
    }
  } else cl.classList.add('hidden');
  const cb = $('#combo');
  cb.classList.toggle('hidden', !(s.combo > 1 && (ph === 'open' || ph === 'closing')));
  setText('#combo', `🔥 Happy combo ×${s.combo}`);
  // chips & badges
  const eta = s.deliveries.length ? Math.ceil(Math.min(...s.deliveries.map(d => d.t))) : 0;
  $('#door-chip').classList.add('hidden');   // replaced by the big delivery banner
  if (false) $('#door-chip').classList.toggle('hidden', !s.pallet.length && !s.deliveries.length);
  $('#door-chip').classList.toggle('coming', !s.pallet.length);
  setText('#door-chip', s.pallet.length ? `📦 ${s.pallet.length} box${s.pallet.length > 1 ? 'es' : ''} at the door!` : `🚚 Truck arrives in ${Math.max(1, eta)}s`);
  setBadge('#whole-badge', Object.keys(missingItems(s)).length);
  setBadge('#mail-badge', s.mail.filter(m => m.state === 'new').length);
  setBadge('#till-badge', s.tills.reduce((a, t) => a + (t.open && !t.staff && !t.op ? t.line.length : 0), 0));

  const sum = $('#summary');
  if (ph === 'summary') {
    if (sum.classList.contains('hidden')) {
      closeModals();
      if (view !== 'world') setView('world');
      renderReceipt(s);
      sum.classList.remove('hidden');
      if (host.solo) host.save();
    }
  } else sum.classList.add('hidden');
}

// End of day: a printed till receipt plus sticky notes for what customers missed and what's next.
function renderReceipt(s) {
  const st = s.stats;
  $('#toasts').innerHTML = '';
  const wages = st.wages || 0, rent = round2(st.expenses - wages);
  const profit = round2(st.revenue + st.tips + st.rewards + st.bonus + st.mailPay + st.prepBonus + st.gifts - st.spent - st.expenses - st.lost);
  const top = Object.entries(st.byProd).sort((a, b) => b[1] - a[1]);
  const line = (label, sub, val, cls = '') => `<div class="r-line ${cls}"><span>${label}${sub ? ` <small>${sub}</small>` : ''}</span><span>${val}</span></div>`;
  const plus = (v) => '+' + money(v), minus = (v) => money(-v);
  $('#sum-day').textContent = s.day;
  $('#sum-stats').innerHTML =
    (top.length ? line(`${pimg(top[0][0], 'pi sm')} ${P(top[0][0]).name}`, `×${top[0][1]}`, '') + (top.length > 1 ? `<div class="r-more">+ ${top.length - 1} more kind${top.length > 2 ? 's' : ''}</div>` : '') : '<div class="r-more">A quiet day, no sales</div>') +
    '<div class="r-cut"></div>' +
    line('Customers', `${st.sold} items`, `${st.served}${st.newRecord ? ' <em>· New record!</em>' : ''}`) +
    line('Shop rating', '', `★ ${s.rep.toFixed(1)}`) +
    line('Happy combo', `${st.perfectBags} perfect bags · ${st.exact} exact change`, `🔥 ×${st.bestCombo}`) +
    '<div class="r-cut"></div>' +
    line('Takings', '', money(st.revenue)) +
    (st.tips ? line('Tips', '', plus(st.tips), 'pos') : '') +
    (st.bonus ? line('Star bonus', `${'★'.repeat(st.stars)}`, plus(st.bonus), 'pos') : '') +
    (st.prepBonus ? line('Morning prep', `🔥 ${s.streak}-day streak`, plus(st.prepBonus), 'pos') : '') +
    (st.gifts ? line('Gifts from friends', '', plus(st.gifts), 'pos') : '') +
    (st.rewards + st.mailPay ? line('Goals & mail', '', plus(st.rewards + st.mailPay), 'pos') : '') +
    line('Restocking', '', minus(st.spent), 'neg') +
    line('Rent & upkeep', '', minus(rent), 'neg') +
    (wages ? line('Wages', `${Object.keys(s.staff).length + s.tills.filter(t => t.staff).length} staff`, minus(wages), 'neg') : '') +
    (st.lost ? line('Extra change', '', minus(st.lost), 'neg') : '');
  $('#sum-profit').textContent = (profit >= 0 ? '' : '−') + money(Math.abs(profit));
  $('#sum-profit').className = profit >= 0 ? '' : 'neg';
  const stamp = ['QUIET DAY', 'OK DAY', 'GOOD DAY', 'LOVELY DAY!'][st.stars];
  $('#sum-stamp').innerHTML = `<span>${stamp}</span><i>${'★'.repeat(st.stars) || '☆'}</i>`;
  const next = STORY[s.story];
  $('#sum-next').textContent = next ? `Next goal: ${next.text}` : 'Every goal done. What a shop!';
  // sticky notes
  const wanted = Object.entries(s.missing).sort((a, b) => b[1] - a[1]).slice(0, 3);
  $('#sum-wanted').innerHTML = wanted.length
    ? wanted.map(([id, n]) => `<div class="n-row"><span class="n-ico">${pimg(id)}</span><span><b>${P(id).name}</b><br><small>asked for ${n} time${n > 1 ? 's' : ''} · ${D.CATS[P(id).cat].name}${s.licenses[P(id).cat] ? '' : ' (license)'}</small></span></div>`).join('')
    : '<div class="n-row"><span class="n-ico">🌼</span><span>Everyone found what they wanted!</span></div>';
  const tm = [];
  for (const m of s.mail.filter(m => m.state === 'new' || m.state === 'ready')) tm.push(['💌', `${m.who} wants ${m.n} ${P(m.p).name}`]);
  if (s.pallet.length + s.deliveries.length) tm.push(['📦', `${s.pallet.length + s.deliveries.length} boxes waiting for you`]);
  const lowRows = s.fixtures.flatMap(f => f.rows).filter(r => r.p && r.n < D.rowCap('wood', r.p) * 0.3).length;
  if (lowRows) tm.push(['🧺', `${lowRows} shelf row${lowRows > 1 ? 's' : ''} running low`]);
  if (next) tm.push([next.icon, next.text]);
  $('#sum-tomorrow').innerHTML = iconize(tm.slice(0, 4).map(([i, t]) => `<div class="n-row"><span class="n-ico">${i}</span><span>${t}</span></div>`).join(''));
  $('#sum-level').textContent = s.level;
  const lo = D.xpFor(s.level), hi = D.xpFor(s.level + 1);
  $('#sum-xp').style.width = Math.round(((s.xp - lo) / (hi - lo)) * 100) + '%';
  $('#sum-hint').textContent = host.solo ? 'Saved automatically' : 'Anyone in the room can start the next day';
}

// Dev shortcut: /?solo jumps straight into a solo game (continues the save if there is one).
if (new URLSearchParams(location.search).has('solo')) {
  if (ensureWorld()) { host = new LocalHost(loadSave()); enterGame(); }
}
// Read-only handle for the browser tests and the console.
window.__game = { get host() { return host; }, get world() { return world; }, setView, openModal, get view() { return view; } };

// ---------------------------------------------------------------- guide (in-play tutorial)
// Lola Pina talks you through the first goals and points at exactly what to tap next.
$('#coach-face').innerHTML = `<svg viewBox="0 0 64 64" class="ic"><g stroke="#5a3d2e" stroke-width="3" stroke-linejoin="round">
  <circle cx="32" cy="12" r="8" fill="#e9e4ee"/><circle cx="32" cy="34" r="20" fill="#ffe3cc"/><path d="M12 32c0-16 40-16 40 0c-6-8-34-8-40 0z" fill="#e9e4ee"/>
  <circle cx="24" cy="36" r="6" fill="none"/><circle cx="40" cy="36" r="6" fill="none"/><path d="M30 36h4" fill="none"/>
  <path d="M21 36q3-3 6 0M37 36q3-3 6 0" fill="none" stroke-width="2.5"/><path d="M27 46q5 4 10 0" fill="none"/>
  <circle cx="18" cy="43" r="3.5" fill="#ffb3c0" stroke="none"/><circle cx="46" cy="43" r="3.5" fill="#ffb3c0" stroke="none"/></g></svg>`;
$('#coach-hand').innerHTML = `<svg viewBox="0 0 64 64" class="ic"><path d="M26 58c-6-6-14-14-14-20 0-4 5-5 8-2l4 4V10c0-4 7-4 7 0v18c0-4 7-4 7 0v2c0-4 7-4 7 0v3c0-4 7-4 7 0v12c0 8-6 13-12 13z" fill="#fffaf0" stroke="#5a3d2e" stroke-width="3.5" stroke-linejoin="round"/></svg>`;
$('#coach-skip').onclick = () => { prefs.coachOff = true; savePrefs(); };
$('#coach-ok').onclick = () => { prefs.coachDone = true; savePrefs(); };

function coachStep(s) {
  const st = s.story, name = escapeHtml(prefs.name || 'dear');
  const t = view === 'till' ? s.tills[viewArg] : null;
  const tillHelp = () => {
    if (!t || t.stage === 'idle' || t.stage === 'belt') return { text: 'Waiting for the next customer… they put their basket on the belt.' };
    if (t.stage === 'scan') {
      const k = t.belt.findIndex(b => !b.sc), sp = world.tills[viewArg].items[k];
      return { text: 'Tap each item on the belt. <i>Beep!</i> It hops straight into the bag. Heavy things first, fragile last.', world: sp ? [sp.position.x, sp.position.y, sp.position.z] : null };
    }
    if (t.stage === 'bag') {
      const left = t.belt.map((b, k) => [b, k]).filter(([b]) => !b.bg).sort((a, b) => P(b[0].p).wt - P(a[0].p).wt);
      return { text: 'Pack the bag: <b>heavy</b> things first, <b>fragile</b> things on top so nothing gets squished.', el: left.length ? `#till-panel [data-a=bag][data-k="${left[0][1]}"]` : null };
    }
    const hp = world.tills[viewArg] && world.tills[viewArg].hand, hw = hp && hp.visible ? [hp.position.x, hp.position.y, hp.position.z] : null;
    if (t.stage === 'pay' && t.method === 'card') return { text: 'They’re paying by card. Tap their card to swipe it on the reader.', world: hw };
    if (t.stage === 'pay') return { text: 'They’re paying with cash. Tap their money to put it in the register.', world: hw };
    if (t.stage === 'change') {
      const due = round2(t.given - t.total - t.gave);
      return { text: `Give back <b>${money(due)}</b> in change: tap the notes and coins, then <b>Give change</b>.`, el: '#cash-drawer', free: true };
    }
    return null;
  };
  if (isOpen('whole') && st !== 1 && st !== 2) return null;
  switch (st) {
    case 0:
      if (view === 'edit' && edit.armed && edit.touch && edit.ghost && edit.ghost.ok) return { text: 'Looks good! Tap <b>✓ Place here</b>.', el: '#edit-sel [data-a=confirm]' };
      if (view === 'edit') return edit.armed ? { text: 'Now tap a spot on the floor. Against the back wall looks lovely!', world: [5, 0.3, 1.5] }
        : { text: 'Pick the <b>Wooden shelf</b>.', el: '.cat-item[data-type=wood]' };
      return { text: `Welcome to your very own shop, ${name}! It’s empty for now, so let’s build it up. Tap <b>Build</b>.`, el: '#btn-edit' };
    case 1:
      if (view === 'edit') return { text: 'What a nice shelf! (Changed your mind? <b>Undo</b> gives a full refund today.) Tap <b>Done</b>.', el: '#edit-done' };
      if (isOpen('whole')) return Object.values(cart).some(q => q > 0) ? { text: 'Now tap <b>Order</b>. The truck brings it to the door.', el: '#wh-order' }
        : { text: 'Add a box of <b>Pasta</b> with the + button. Everybody loves pasta!', el: '[data-a=plus][data-p=pasta]' };
      return { text: 'A shelf needs things to sell. Let’s order from the <b>Wholesaler</b>.', el: '#btn-whole' };
    case 2:
      if (isOpen('whole')) return { text: 'Good! Close this while the truck drives over.', el: '#whole .x-btn' };
      if (!s.pallet.length) return { text: 'The delivery truck is on its way… 🚚 Watch the street!' };
      return { text: 'Your boxes are at the door! Tap them to carry them into the stockroom.', world: [D.PALLET.x + 0.5, 0.7, D.PALLET.y + 0.5] };
    case 3: {
      if (view === 'shelf') {
        if (popMode === 'pick') return { text: 'Choose what goes on this row.', el: '#sh-pop [data-a=pick]' };
        return { text: 'Tap the glowing <b>row</b> to put an item on it. Tap again for the next one, or hold to keep going!', world: shelfRowPoint(s) };
      }
      const f = s.fixtures[0];
      return f ? { text: 'Tap your shelf to stock it.', world: [fixtureCenter(f).x, 1.3, fixtureCenter(f).y + 0.1] } : null;
    }
    case 4:
      if (view === 'shelf') return { text: 'Looking good! Head back to the shop floor.', el: '#sh-back' };
      return { text: 'Hmm, it’s a bit dark in here. Flip the light switch by the door.', world: [D.LIGHT_SWITCH.x + 0.5, 1.3, 1.05] };
    case 5: return { text: `This is ${D.CAT_NAME}, our shop cat. She’s hungry! Tap the food bowl.`, world: [D.CAT_BOWL.x + 0.5, 0.25, D.CAT_BOWL.y + 0.5] };
    case 6: return { text: 'Everything’s ready. Open the shop and say hello to your first customers!', el: '#btn-day' };
    case 7: case 8: case 9:
      if (view === 'till') return tillHelp();
      if (s.tills[0].line.length && view === 'world') return { text: 'A customer is waiting! Hop on the <b>Till</b>.', el: '#btn-till' };
      return { text: 'Customers are shopping. Keep an eye on the till…' };
  }
  if (!prefs.coachDone) return { text: `You’re a natural, ${name}! Follow the <b>Next goal</b> card for what to do next. I’ll be rooting for you ♡`, ok: true };
  return null;
}

function shelfRowPoint(s) {
  const f = s.fixtures.find(f => f.id === viewArg);
  return f ? world.rowPoint(f.id, selRow) : null;
}
let coachSig = '';
// While the spotlight is on, four panels around the lit hole catch every tap, so only the highlighted
// thing (and Lola's own buttons, which sit above them) can be used. Steps marked `free` don't block.
let guideBlocking = false;
const coachBlock = $('#coach-block');
function blockAround(r) {
  guideBlocking = !!r;
  coachBlock.classList.toggle('hidden', !r);
  if (!r) return;
  const vw = innerWidth, vh = innerHeight, [top, left, right, bottom] = coachBlock.children;
  const t = Math.max(0, r.top), b = Math.min(vh, r.bottom), l = Math.max(0, r.left), rt = Math.min(vw, r.right);
  Object.assign(top.style, { left: '0px', top: '0px', width: vw + 'px', height: t + 'px' });
  Object.assign(bottom.style, { left: '0px', top: b + 'px', width: vw + 'px', height: Math.max(0, vh - b) + 'px' });
  Object.assign(left.style, { left: '0px', top: t + 'px', width: l + 'px', height: Math.max(0, b - t) + 'px' });
  Object.assign(right.style, { left: rt + 'px', top: t + 'px', width: Math.max(0, vw - rt) + 'px', height: Math.max(0, b - t) + 'px' });
}
function updateCoach(s) {
  const box = $('#coach'), hand = $('#coach-hand'), spot = $('#coach-spot');
  const c = !prefs.coachOff && host.solo !== undefined && !isOpen('summary') && !isOpen('levelup') && !isOpen('pause') ? coachStep(s) : null;
  box.classList.toggle('hidden', !c);
  if (!c) { hand.classList.add('hidden'); spot.classList.add('hidden'); blockAround(null); return; }
  box.classList.toggle('top', view !== 'world' || anyModal());
  box.classList.toggle('mid', view === 'edit' && !anyModal());
  const sig = c.text + (c.ok ? 1 : 0);
  if (sig !== coachSig) { coachSig = sig; $('#coach-text').innerHTML = iconize(c.text); $('#coach-ok').classList.toggle('hidden', !c.ok); box.classList.remove('speak'); void box.offsetWidth; box.classList.add('speak'); }
  // point the hand at a button or at something in the shop
  let x = null, y = null, w = 0, h = 0, round = false, offscreen = false;
  if (c.el) {
    const el = document.querySelector(c.el);
    const r = el && el.getBoundingClientRect();
    if (r && r.width && r.height && !el.closest('.hidden')) { x = r.left + r.width / 2; y = r.top + r.height / 2; w = r.width + 18; h = r.height + 18; }
  } else if (c.world) {
    const p = world.project(...c.world);
    if (!p.behind) { x = p.x; y = p.y; w = h = 120; round = true; }
    // Off-screen: no dimming; park the hand at the screen edge pointing the way.
    const m = 40, vw = innerWidth, vh = innerHeight;
    if (x != null && (x < m || y < m || x > vw - m || y > vh - m)) {
      x = Math.min(vw - 70, Math.max(70, x)); y = Math.min(vh - 170, Math.max(110, y));
      offscreen = true;
    }
  }
  hand.classList.toggle('hidden', x == null);
  spot.classList.toggle('hidden', x == null || offscreen);
  $('#coach-text').dataset.far = offscreen ? '1' : '';
  $('#coach').classList.toggle('far', offscreen);
  if (x != null) {
    hand.style.left = x + 'px'; hand.style.top = (y + Math.min(h / 2 - 12, 26)) + 'px';
    // spotlight: everything else is dimmed
    Object.assign(spot.style, { left: x - w / 2 + 'px', top: y - h / 2 + 'px', width: w + 'px', height: h + 'px', borderRadius: round ? '50%' : '18px' });
  }
  blockAround(x != null && !offscreen && !c.free ? { left: x - w / 2, top: y - h / 2, right: x + w / 2, bottom: y + h / 2 } : null);
}

// ---------------------------------------------------------------- main loop
let chatterT = 12;
function staffChatter(s, dt) {
  if (s.phase === 'summary' || view !== 'world') return;
  chatterT -= dt;
  if (chatterT > 0) return;
  chatterT = 14 + Math.random() * 10;
  const crew = Object.values(s.staff || {}).filter(w => w && D.STAFF_CHATTER[w.trait] && w.role !== 'bagger');
  if (!crew.length) return;
  const w = crew[Math.floor(Math.random() * crew.length)], lines = D.STAFF_CHATTER[w.trait];
  world.floatText(w.x, w.y, lines[Math.floor(Math.random() * lines.length)], '#5a4a8a', 2.0);
}
let nearAct = null;
$('#action-hint').addEventListener('click', () => { if (nearAct) { SFX.click(); nearAct.act(); } });
let last = performance.now();
const debug = new URLSearchParams(location.search).has('debug') ? createDebugOverlay() : null;
function frame(now) {
  const interval = now - last, t0 = performance.now();
  const dt = Math.min(0.05, interval / 1000);
  last = now;
  if (host && host.state && host.self) {
    const s = S();
    const paused = host.solo && anyModal() && !isOpen('summary');
    if (view === 'world' && !anyModal()) {
      let kx = 0, ky = 0;
      for (const k of keys) if (MOVE_KEYS[k]) { kx += MOVE_KEYS[k][0]; ky += MOVE_KEYS[k][1]; }
      if (kx || ky) { const l = Math.hypot(kx, ky); movePlayer(s, host.self, kx / l, ky / l, dt, playerSpeed(s)); }
      else if (walk) {
        const me = host.self;
        if (!walk.path.length) { const fn = walk.fn; walk = null; if (fn) fn(); }
        else {
          const [tx, ty] = walk.path[0];
          const dx = tx + 0.5 - me.x, dy = ty + 0.5 - me.y, d = Math.hypot(dx, dy);
          if (d < 0.12) walk.path.shift();
          else movePlayer(s, me, dx / d, dy / d, Math.min(dt, d / playerSpeed(s)), playerSpeed(s));
          walk.stuck = Math.hypot(me.x - walk.lx, me.y - walk.ly) < 0.001 ? walk.stuck + dt : 0;
          walk.lx = me.x; walk.ly = me.y;
          if (walk.stuck > 0.6) walk = null;
        }
      }
    }
    const evs = host.update(dt, paused);
    for (const ev of evs) handleEvent(ev);
    const st = S();
    publishGame({ state: st, view, modal: curModal });
    if (view === 'world') { updateHUD(); showLevelUps(); staffChatter(st, dt); }
    else if (view === 'till') updateHUD();
    else if (st.phase === 'summary') updateHUD();
    if (isOpen('whole')) renderWhole();
    if (isOpen('missions')) renderMissions();
    if (isOpen('mail')) renderMail();
    if (isOpen('today')) renderToday();
    if (isOpen('phone')) renderPhone();
    { const o = openOrder(st), chip = $('#phone-chip');
      chip.classList.toggle('hidden', !o || view !== 'world');
      if (o) setText('#phone-chip', `📞 ${o.who}'s order · ${timeLeft(st, o)} left`); }
    if (isOpen('notebook')) renderNotebook();
    if (isOpen('stockroom')) renderStockroom();
    if (isOpen('staff')) renderStaff();
    if (view === 'till') renderTill();
    if (view === 'edit') renderEdit();
    renderGhostTag();

    const me = myView();
    const near = view === 'world' && me && !anyModal() && !walk ? nearestInteract(st, me) : null;
    nearAct = near;
    const hintEl = $('#action-hint');
    if (near) {
      hintEl.classList.remove('hidden');
      const html = `<span class="tap">👆</span>${near.label}`;
      if (hintEl.dataset.src !== html) { hintEl.dataset.src = html; hintEl.innerHTML = iconize(html); }
    } else hintEl.classList.add('hidden');
    const dest = walk && walk.path.length ? walk.path[walk.path.length - 1] : null;

    world.update(st, { me: host.me, selfPos: me, solo: host.solo, view, viewArg, selRow, ghost: view === 'edit' ? edit.ghost : null, editSel: view === 'edit' ? edit.sel : null, hint: near, dest, snap: snapCam, plan: view === 'edit' && planView }, dt);
    snapCam = false;
    if (view === 'shelf') renderShelf(dt);
    updateCoach(st, dt);
  } else if (world && demo) {
    // Title / creator: the shop front with a few customers wandering in.
    step(demo, dt); demo.events.length = 0;
    if (demo.time > 250) demo.time = 40;
    world.update(demo, { me: null, selfPos: null, solo: true, view: titleView, viewArg: null }, dt);
  }
  if (debug) debug.frame(interval, performance.now() - t0, world, host?.state || demo);
  autoQuality(interval);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
