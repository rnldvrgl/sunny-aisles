// Cozy audio, synthesized in the browser (no sound files):
// soft kalimba / marimba / bell voices with a little room echo, a gentle lo-fi
// music loop that follows the time of day, and rain ambience.

let ctx = null, master, sfxBus, musicBus, ambBus, verbIn, noiseBuf;
let sfxOn = true, musicOn = true, mood = 'prep', ambience = null, ambNode = null;
let timer = null, nextT = 0, step16 = 0, bar = 0;

function makeImpulse(sec = 2.4) {
  const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, n, ctx.sampleRate);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2);
  }
  return b;
}
function init() {
  if (ctx) return true;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return false; }
  const comp = ctx.createDynamicsCompressor();
  comp.threshold.value = -18; comp.ratio.value = 3;
  const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 7000;
  master = ctx.createGain(); master.gain.value = 0.85;
  master.connect(soft).connect(comp).connect(ctx.destination);
  const verb = ctx.createConvolver(); verb.buffer = makeImpulse();
  verbIn = ctx.createGain(); verbIn.gain.value = 0.32;
  verbIn.connect(verb).connect(master);
  sfxBus = ctx.createGain(); sfxBus.gain.value = sfxOn ? 0.75 : 0; sfxBus.connect(master); sfxBus.connect(verbIn);
  musicBus = ctx.createGain(); musicBus.gain.value = musicOn ? 0.3 : 0; musicBus.connect(master); musicBus.connect(verbIn);
  ambBus = ctx.createGain(); ambBus.gain.value = sfxOn ? 1 : 0; ambBus.connect(master);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  startMusic();
  if (ambience) setAmbience(ambience, true);
  return true;
}
// Browsers only allow sound after a tap or key press.
for (const ev of ['pointerdown', 'keydown']) window.addEventListener(ev, () => { if (init() && ctx.state === 'suspended') ctx.resume(); }, { passive: true });

// ---------------------------------------------------------------- voices
const now = () => ctx.currentTime;
function env(g, t, a, peak, dec) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + a + dec);
}
function osc(type, f, t, dur, bus, peak, a = 0.005, dec = dur, lp = 0) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  env(g, t, a, peak, dec);
  let node = o;
  if (lp) { const f2 = ctx.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = lp; o.connect(f2); node = f2; }
  node.connect(g).connect(bus);
  o.start(t); o.stop(t + a + dec + 0.05);
  return o;
}
// kalimba: warm sine with a quick bright "tine" partial
function pluck(f, t, vol = 0.18, dur = 0.9, bus = sfxBus) {
  osc('sine', f, t, dur, bus, vol, 0.004, dur);
  osc('sine', f * 5.4, t, 0.08, bus, vol * 0.18, 0.002, 0.08);
  osc('triangle', f * 2, t, dur * 0.4, bus, vol * 0.12, 0.004, dur * 0.4, 2400);
}
// marimba: round and woody
function marimba(f, t, vol = 0.2, bus = sfxBus) {
  osc('sine', f, t, 0.5, bus, vol, 0.003, 0.5);
  osc('sine', f * 4, t, 0.06, bus, vol * 0.25, 0.002, 0.06);
}
// little bell / glockenspiel sparkle
function bell(f, t, vol = 0.09, bus = sfxBus) {
  osc('sine', f, t, 1.4, bus, vol, 0.003, 1.4);
  osc('sine', f * 2.76, t, 0.5, bus, vol * 0.3, 0.003, 0.5);
}
// bubbly pop (UI taps, items landing)
function pop(f, t, vol = 0.12, drop = 0.55, bus = sfxBus) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * drop, t + 0.09);
  env(g, t, 0.004, vol, 0.1);
  o.connect(g).connect(bus); o.start(t); o.stop(t + 0.15);
}
// filtered noise: paper rustles, brushes, swishes
function noise(t, dur, freq, q, vol, bus = sfxBus, type = 'bandpass') {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); env(g, t, 0.006, vol, dur);
  s.connect(f).connect(g).connect(bus); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}
const N = (m) => 440 * Math.pow(2, (m - 69) / 12);       // midi → Hz
const arp = (notes, gap = 0.09, vol = 0.16, t0 = 0) => notes.forEach((m, i) => pluck(N(m), now() + t0 + i * gap, vol, 1.1));

// ---------------------------------------------------------------- sound effects
const SFX = {
  beep: () => { pluck(N(88), now(), 0.09, 0.25); },
  cash: () => { pluck(N(84), now(), 0.16, 0.8); pluck(N(88), now() + 0.09, 0.16, 1); bell(N(96), now() + 0.16, 0.06); },
  coin: () => bell(N(91 + Math.floor(Math.random() * 3)), now(), 0.07),
  stock: () => pop(620, now(), 0.12, 1.3),
  takeBack: () => pop(520, now(), 0.12, 0.6),
  unload: () => { marimba(N(67), now()); marimba(N(72), now() + 0.12); noise(now(), 0.12, 900, 0.8, 0.05); },
  delivery: () => { bell(N(76), now(), 0.12); bell(N(72), now() + 0.32, 0.12); },
  enter: () => { bell(N(88), now(), 0.05); bell(N(84), now() + 0.18, 0.05); },
  pet: () => { pluck(N(81), now(), 0.12); pluck(N(85), now() + 0.08, 0.12); noise(now(), 0.6, 120, 2, 0.04, sfxBus, 'lowpass'); },
  mission: () => arp([72, 76, 79, 84], 0.09),
  achievement: () => { arp([72, 76, 79, 84, 88], 0.08); bell(N(96), now() + 0.45, 0.08); },
  levelUp: () => { arp([67, 72, 76, 79, 84], 0.1, 0.18); bell(N(91), now() + 0.5, 0.09); bell(N(96), now() + 0.62, 0.07); },
  unlock: () => arp([76, 79, 83], 0.1),
  place: () => { marimba(N(55), now(), 0.22); noise(now(), 0.05, 1800, 1.5, 0.05); },
  open: () => { bell(N(84), now(), 0.1); arp([72, 76, 79, 84], 0.12, 0.13, 0.05); },
  closing: () => arp([79, 76, 72], 0.16, 0.13),
  dayEnd: () => arp([76, 72, 67, 64], 0.2, 0.13),
  mail: () => { bell(N(83), now(), 0.09); bell(N(88), now() + 0.12, 0.09); },
  click: () => pop(900, now(), 0.05, 0.7),
  scrub: () => noise(now(), 0.09, 2500 + Math.random() * 1500, 1.2, 0.07),
  clean: () => { [84, 88, 91].forEach((m, i) => bell(N(m), now() + i * 0.06, 0.05)); },
  spill: () => pop(420, now(), 0.16, 0.35),
  lights: () => { noise(now(), 0.025, 3000, 3, 0.12); marimba(N(60), now() + 0.02, 0.1); },
  bagged: () => { noise(now(), 0.1, 1800, 0.7, 0.07); pop(300, now() + 0.03, 0.08, 0.8); },
  squish: () => { const o = osc('sine', 330, now(), 0.35, sfxBus, 0.13, 0.005, 0.35); o.frequency.exponentialRampToValueAtTime(140, now() + 0.3); },
  perfectBag: () => { bell(N(84), now(), 0.08); bell(N(91), now() + 0.08, 0.08); },
  prep: () => arp([72, 74, 76, 79, 84], 0.07, 0.14),
  friend: () => { arp([76, 81, 85, 88], 0.09); bell(N(93), now() + 0.4, 0.06); },
  hired: () => arp([72, 79, 84, 88], 0.08),
  stockTick: (n, cap) => pop(520 + (n / cap) * 520, now(), 0.1, 1.25),
};

// ---------------------------------------------------------------- music: a slow lo-fi loop
// F major, I – vi – IV – V, 72 bpm. A soft electric-piano pad, a round bass, a kalimba tune,
// brushes while the shop is open, and a sleepier version at night.
const CHORDS = [[53, 57, 60, 64], [50, 53, 57, 60], [46, 50, 53, 57], [48, 52, 55, 58]];   // Fmaj7 Dm7 Bbmaj7 C7
const ROOTS = [41, 38, 34, 36];
const SCALE = [65, 67, 69, 72, 74, 77, 79, 81];   // F pentatonic-ish, upper
// fixed tune so the loop feels familiar: [step16, scale index] per bar pair
const TUNE = [
  [[0, 2], [4, 3], [6, 4], [10, 3], [12, 2]], [[0, 1], [6, 2], [8, 0], [12, 1]],
  [[0, 3], [3, 4], [6, 5], [8, 4], [12, 3]], [[0, 4], [4, 3], [8, 2], [10, 1], [14, 0]],
  [[0, 5], [4, 6], [6, 5], [10, 4], [12, 3]], [[0, 2], [6, 3], [8, 2], [12, 0]],
  [[0, 3], [2, 2], [4, 1], [8, 2], [12, 4]], [[0, 2], [8, 0]],
];
function epiano(m, t, dur, vol) {
  const f = N(m);
  osc('sine', f, t, dur, musicBus, vol, 0.02, dur);
  osc('triangle', f * 1.003, t, dur * 0.6, musicBus, vol * 0.35, 0.02, dur * 0.6, 1400);
}
function scheduleStep(t) {
  const night = mood === 'night', open = mood === 'open';
  const spb = 60 / (night ? 60 : 72), s16 = spb / 4;
  const b = bar % 8, chord = CHORDS[b % 4], st = step16 % 16;
  if (st === 0) {
    chord.forEach((m, i) => epiano(m, t + i * 0.012, spb * 3.6, night ? 0.05 : 0.06));
    osc('sine', N(ROOTS[b % 4]), t, spb * 1.8, musicBus, 0.16, 0.02, spb * 1.8);
  }
  if (st === 8) {
    osc('sine', N(ROOTS[b % 4] + (b % 2 ? 7 : 12)), t, spb * 1.6, musicBus, 0.11, 0.02, spb * 1.6);
    if (!night) chord.slice(1).forEach((m) => epiano(m + 12, t, spb * 1.2, 0.025));
  }
  for (const [pos, k] of TUNE[b]) if (pos === st && (!night || pos % 8 === 0)) pluck(N(SCALE[k]), t, night ? 0.07 : 0.085, 1.4, musicBus);
  if (open) {
    if (st % 4 === 2) noise(t, 0.05, 7000, 0.7, 0.025, musicBus, 'highpass');       // shaker
    if (st === 4 || st === 12) noise(t, 0.12, 2200, 0.5, 0.03, musicBus);          // brush
    if (st === 0) osc('sine', 70, t, 0.18, musicBus, 0.12, 0.004, 0.18);           // soft kick
  }
  if (Math.random() < 0.06) noise(t, 0.01, 4500, 4, 0.02, musicBus);                // vinyl crackle
  step16++;
  if (step16 % 16 === 0) bar++;
  return s16;
}
function startMusic() {
  if (timer) return;
  nextT = now() + 0.2;
  timer = setInterval(() => {
    if (!ctx || ctx.state !== 'running') return;
    if (nextT < now() - 1) nextT = now() + 0.05;   // tab was asleep
    while (nextT < now() + 0.3) nextT += scheduleStep(nextT);
  }, 60);
}

// ---------------------------------------------------------------- ambience
export function setAmbience(kind, force) {
  if (kind === ambience && !force) return;
  ambience = kind;
  if (!ctx) return;
  if (ambNode) { const n = ambNode; n.g.gain.setTargetAtTime(0.0001, now(), 0.6); setTimeout(() => { try { n.s.stop(); } catch { /* already stopped */ } }, 3000); ambNode = null; }
  if (kind !== 'rain') return;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 300;
  const g = ctx.createGain(); g.gain.value = 0.0001; g.gain.setTargetAtTime(0.07, now(), 1.2);
  s.connect(lp).connect(hp).connect(g).connect(ambBus); s.start();
  ambNode = { s, g };
}

// ---------------------------------------------------------------- public API
export const audio = {
  play(name, ...args) { if (!sfxOn || !ctx || ctx.state !== 'running' || !SFX[name]) return; try { SFX[name](...args); } catch { /* ignore */ } },
  has: (name) => !!SFX[name],
  setSfx(on) { sfxOn = on; if (ctx) { sfxBus.gain.setTargetAtTime(on ? 0.75 : 0, now(), 0.05); ambBus.gain.setTargetAtTime(on ? 1 : 0, now(), 0.2); } },
  setMusic(on) { musicOn = on; if (ctx) musicBus.gain.setTargetAtTime(on ? 0.3 : 0, now(), 0.4); },
  setMood(m) { mood = m; },
};
