// Hand-drawn style art made in code: product packages (canvas) and UI icons (SVG).
// Everything uses the same soft palette and warm brown ink outlines.

import { hasSpr, sprCanvas, sprURL } from './sheet.js';

const INK = '#5a3d2e';
// Products waiting for their painting (docs/ART_REQUESTS.md): they show a plain packet with their emoji.
// The content test checks every other product has art, and that these don't yet (so the list shrinks).
export const ART_PENDING = [];
// Products and icons that have a painting on the sprite sheet (the rest keep their drawn art).
const PROD_SPR = { teddy: 'p_teddy', toy_car: 'p_toy_car', blocks: 'p_blocks', beach_ball: 'p_beach_ball', rubber_duck: 'p_rubber_duck', puzzle: 'p_puzzle',
  rice: 'p_sack', flour: 'p_flourbag', soup: 'p_can', coffee: 'p_coffee', oil: 'p_oil', honey: 'p_honey', pretzel: 'p_pretzel', peanuts: 'p_peanuts',
  lolly: 'p_lolly', choc: 'p_choc', candy: 'p_candy', soda: 'p_soda', boba: 'p_bubbletea', milk: 'p_milk', cheese: 'p_cheese', eggs: 'p_eggs', apple: 'p_apple',
  banana: 'p_banana', carrot: 'p_carrot', tomato: 'p_tomato', baguette: 'p_baguette', bagel: 'p_bagel', icecream: 'p_icecream', pizza: 'p_pizza', dumpling: 'p_dumplings',
  pasta: 'p_pasta', popcorn: 'p_popcorn', cracker: 'p_cracker', cookie: 'p_cookie', juice: 'p_juice', fizz: 'p_fizz', butter: 'p_butter', avocado: 'p_avocado', bread: 'p_bread', croissant: 'p_croissant' };
const ICON_SPR = { till: 'i_till', truck: 'i_truck', staff: 'i_boy', person: 'i_girl', notebook: 'i_notebook', bulb: 'i_bulb', hammer: 'i_hammer', build: 'i_hammer',
  missions: 'i_missions', mail: 'i_mail', cat: 'i_cat', basket: 'i_basket', card: 'i_card', cash: 'i_cash', heart: 'i_heart', fire: 'i_fire', medal: 'i_medal',
  check: 'i_check', gift: 'i_gift', music: 'i_music', sound: 'i_sound', calendar: 'i_calendar', trophy: 'i_trophy',
  box: 'i_box', rain: 'i_rain', broom: 'i_broom', bag: 'i_bag', sparkle: 'i_sparkle' };
export const sheetIcon = (name) => ICON_SPR[name] && hasSpr(ICON_SPR[name]) ? `<img class="ic ic-spr" src="${sprURL(ICON_SPR[name])}" alt="" draggable="false">` : '';

// ---------------------------------------------------------------- products
// Every product has its own drawing (128×128, standing on the bottom edge), so a
// shelf of pasta never looks like a shelf of rice.
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
const ell = (g, x, y, rx, ry, rot = 0) => { g.beginPath(); g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2); };
function ink(g, fill, lw = 5) { if (fill) { g.fillStyle = fill; g.fill(); } g.lineWidth = lw; g.strokeStyle = INK; g.stroke(); }
function shine(g, x, y, w, h) { g.fillStyle = 'rgba(255,255,255,.5)'; rr(g, x, y, w, h, w / 2); g.fill(); }
const dot = (g, x, y, r, c) => { ell(g, x, y, r, r); g.fillStyle = c; g.fill(); };
function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); }
// a clipped band across the current path
function bandIn(g, pathFn, y, h, col) { g.save(); pathFn(); g.clip(); g.fillStyle = col; g.fillRect(0, y, 128, h); g.restore(); }
// a round label with an emblem drawn by fn
function badge(g, x, y, r, bg, fn) { ell(g, x, y, r, r); ink(g, bg, 3.5); g.save(); g.translate(x, y); fn(g); g.restore(); }

// small emblems drawn around (0,0)
const EMB = {
  wheat(g) { g.strokeStyle = '#c58f5a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 14); g.lineTo(0, -12); g.stroke(); for (let i = 0; i < 4; i++) { ell(g, -5, -8 + i * 6, 4, 2.6, -0.6); ink(g, '#f2c46d', 2); ell(g, 5, -8 + i * 6, 4, 2.6, 0.6); ink(g, '#f2c46d', 2); } },
  bowl(g) { g.beginPath(); g.arc(0, 0, 13, 0, Math.PI); g.closePath(); ink(g, '#fffaf0', 3); g.strokeStyle = 'rgba(90,61,46,.6)'; g.lineWidth = 2.5; for (const x of [-5, 0, 5]) { g.beginPath(); g.moveTo(x, -4); g.quadraticCurveTo(x + 3, -9, x, -14); g.stroke(); } },
  bean(g) { ell(g, 0, 0, 9, 12, 0.4); ink(g, '#8a5a3a', 3); g.strokeStyle = INK; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-3, -9); g.quadraticCurveTo(4, 0, -2, 10); g.stroke(); },
  olive(g) { g.strokeStyle = '#6a8a3a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-10, -10); g.lineTo(8, 6); g.stroke(); ell(g, -2, 4, 7, 9, -0.5); ink(g, '#8fb05a', 2.5); ell(g, 6, -6, 4, 8, 0.9); ink(g, '#a8c870', 2); },
  peanut(g) { g.beginPath(); g.ellipse(0, -6, 8, 8, 0, 0, Math.PI * 2); g.ellipse(0, 7, 8, 8, 0, 0, Math.PI * 2); ink(g, '#e0b07a', 3); g.fillStyle = '#e0b07a'; g.fillRect(-6, -4, 12, 8); g.strokeStyle = 'rgba(90,61,46,.45)'; g.lineWidth = 2; g.beginPath(); g.moveTo(-4, -8); g.lineTo(4, -4); g.moveTo(-4, 6); g.lineTo(4, 10); g.stroke(); },
  senbei(g) { ell(g, 0, 0, 13, 13); ink(g, '#e8b87a', 3); rr(g, -13, 2, 26, 9, 2); g.fillStyle = '#3e5a4a'; g.fill(); ell(g, -4, -4, 2, 2); g.fillStyle = '#c58f5a'; g.fill(); },
  orange(g) { ell(g, 0, 0, 13, 13); ink(g, '#ffb347', 3); ell(g, 0, 0, 9, 9); g.fillStyle = '#ffd98a'; g.fill(); g.strokeStyle = '#ffb347'; g.lineWidth = 2; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 9, Math.sin(a) * 9); g.stroke(); } },
  cow(g) { for (const [x, y, r] of [[-7, -4, 6], [6, 3, 7], [-2, 9, 4]]) { ell(g, x, y, r, r * 0.8, 0.4); g.fillStyle = INK; g.fill(); } },
  butterCurl(g) { g.strokeStyle = '#f5c542'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, 8, 0.2, Math.PI * 1.6); g.stroke(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke(); },
  pizza(g) { poly(g, [[0, 13], [-12, -10], [12, -10]]); ink(g, '#ffd35a', 3); rr(g, -13, -13, 26, 5, 2.5); ink(g, '#e0a45a', 2.5); for (const [x, y] of [[-3, -4], [4, -3], [0, 4]]) dot(g, x, y, 2.6, '#e8453c'); },
};

const PRODUCTS_ART = {
  pasta(g) { // clear-window pouch full of spirals
    const p = () => { g.beginPath(); g.moveTo(30, 16); g.lineTo(98, 16); g.quadraticCurveTo(104, 70, 98, 116); g.lineTo(30, 116); g.quadraticCurveTo(24, 70, 30, 16); g.closePath(); };
    p(); ink(g, '#ffd36b'); bandIn(g, p, 16, 18, '#e86c5a'); bandIn(g, p, 100, 16, '#e86c5a');
    rr(g, 38, 42, 52, 50, 12); ink(g, '#fff6dc', 3.5);
    g.strokeStyle = '#f0b43c'; g.lineWidth = 5;
    for (const [x, y] of [[50, 56], [72, 58], [56, 78], [76, 80]]) { g.beginPath(); for (let i = 0; i < 4; i++) g.arc(x + i * 3 - 5, y, 4, 0, Math.PI, i % 2); g.stroke(); }
    p(); ink(g, null); shine(g, 34, 36, 6, 50);
  },
  rice(g) { // tied sack
    g.beginPath(); g.moveTo(40, 30); g.quadraticCurveTo(22, 60, 26, 112); g.lineTo(102, 112); g.quadraticCurveTo(106, 60, 88, 30); g.closePath(); ink(g, '#fbf6ea');
    g.beginPath(); g.moveTo(44, 30); g.lineTo(52, 12); g.lineTo(64, 24); g.lineTo(76, 12); g.lineTo(84, 30); g.closePath(); ink(g, '#fbf6ea', 4);
    rr(g, 42, 26, 44, 8, 4); ink(g, '#6bbf8a', 3.5);
    badge(g, 64, 76, 20, '#6bbf8a', (g) => { g.beginPath(); g.arc(0, 2, 11, 0, Math.PI); g.closePath(); ink(g, '#fffaf0', 2.5); for (const [x, y] of [[-6, -1], [0, -4], [6, -1], [-3, -6], [3, -7]]) { ell(g, x, y, 2.2, 3.5, 0.5); g.fillStyle = '#fffaf0'; g.fill(); } });
  },
  flour(g) { // paper bag with folded top
    poly(g, [[32, 28], [96, 28], [100, 114], [28, 114]]); ink(g, '#f4e6cc');
    poly(g, [[32, 28], [96, 28], [92, 14], [36, 14]]); ink(g, '#e6d2ad', 4);
    rr(g, 34, 48, 60, 46, 8); ink(g, '#c58f5a', 3.5);
    badge(g, 64, 71, 17, '#fffaf0', EMB.wheat);
  },
  soup(g) { // short wide can with a steaming bowl
    rr(g, 26, 38, 76, 74, 10); ink(g, '#e8615a');
    rr(g, 28, 58, 72, 34, 2); g.fillStyle = '#fff3e0'; g.fill();
    ell(g, 64, 38, 38, 8); ink(g, '#d8d8de', 4); ell(g, 64, 112, 38, 6); ink(g, null, 4);
    g.save(); g.translate(64, 78); EMB.bowl(g); g.restore();
    shine(g, 32, 44, 6, 56);
  },
  coffee(g) { // dark jar, wide lid, bean label
    rr(g, 30, 16, 68, 20, 6); ink(g, '#c8935a', 4);
    rr(g, 26, 34, 76, 80, 18); ink(g, '#6a3f28');
    badge(g, 64, 74, 21, '#f4d7a8', EMB.bean);
    shine(g, 32, 42, 6, 54);
  },
  oil(g) { // tall slim bottle
    rr(g, 56, 6, 16, 14, 4); ink(g, '#6a8a3a', 4);
    g.beginPath(); g.moveTo(58, 20); g.lineTo(70, 20); g.lineTo(70, 36); g.quadraticCurveTo(84, 46, 84, 62); g.lineTo(84, 116); g.lineTo(44, 116); g.lineTo(44, 62); g.quadraticCurveTo(44, 46, 58, 36); g.closePath(); ink(g, '#b9c85a');
    rr(g, 46, 66, 36, 34, 6); ink(g, '#fff6d6', 3);
    g.save(); g.translate(64, 83); g.scale(0.8, 0.8); EMB.olive(g); g.restore();
    shine(g, 50, 44, 5, 60);
  },
  honey(g) { // hexagon jar with drips
    rr(g, 36, 16, 56, 16, 5); ink(g, '#c58f5a', 4);
    poly(g, [[34, 34], [94, 34], [104, 60], [100, 114], [28, 114], [24, 60]]); ink(g, '#f5b03c');
    g.beginPath(); g.moveTo(34, 34); g.lineTo(94, 34); g.lineTo(94, 44); for (let x = 94; x > 34; x -= 12) g.quadraticCurveTo(x - 6, 58, x - 12, 44); g.closePath(); ink(g, '#ffd36b', 3);
    for (let k = 0; k < 2; k++) { const y = 72 + k * 22; poly(g, [[56, y], [64, y - 6], [72, y], [72, y + 9], [64, y + 14], [56, y + 9]]); ink(g, '#ffe7a0', 2.5); }
    shine(g, 32, 54, 6, 44);
  },
  pretzel(g) { // orange snack bag with a big pretzel
    const p = () => { poly(g, [[26, 22], [102, 22], [98, 116], [30, 116]]); };
    p(); ink(g, '#f39a4a'); bandIn(g, p, 22, 12, '#fff1c8'); bandIn(g, p, 106, 10, '#fff1c8');
    g.strokeStyle = '#a8662e'; g.lineWidth = 9; g.lineCap = 'round';
    g.beginPath(); g.moveTo(44, 90); g.bezierCurveTo(30, 50, 64, 40, 64, 66); g.bezierCurveTo(64, 40, 98, 50, 84, 90); g.moveTo(44, 90); g.lineTo(84, 66); g.moveTo(84, 90); g.lineTo(44, 66); g.stroke();
    g.strokeStyle = '#fffaf0'; g.lineWidth = 2; for (const [x, y] of [[48, 60], [80, 60], [64, 80]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 2, y + 1); g.stroke(); }
    p(); ink(g, null);
  },
  popcorn(g) { // striped bucket overflowing
    for (const [x, y] of [[40, 34], [54, 26], [70, 26], [86, 34], [48, 42], [64, 36], [80, 42]]) { ell(g, x, y, 11, 10); ink(g, '#fff6d0', 3); }
    const p = () => poly(g, [[28, 44], [100, 44], [90, 116], [38, 116]]);
    p(); ink(g, '#ffffff');
    g.save(); p(); g.clip(); g.fillStyle = '#ef5b5b'; for (let i = 0; i < 4; i++) g.fillRect(30 + i * 20, 40, 10, 80); g.restore();
    p(); ink(g, null);
    rr(g, 46, 66, 36, 20, 6); ink(g, '#ffd36b', 3);
  },
  peanuts(g) { // round jar, peanut label
    rr(g, 34, 18, 60, 16, 5); ink(g, '#e86c5a', 4);
    rr(g, 28, 32, 72, 82, 26); ink(g, '#ecd2a6');
    badge(g, 64, 74, 20, '#fffaf0', EMB.peanut);
    shine(g, 34, 44, 6, 44);
  },
  cracker(g) { // blue bag of rice crackers
    const p = () => { g.beginPath(); g.moveTo(28, 20); g.lineTo(100, 20); g.lineTo(96, 112); g.quadraticCurveTo(64, 120, 32, 112); g.closePath(); };
    p(); ink(g, '#6fa8dc'); bandIn(g, p, 20, 12, '#fff1c8');
    badge(g, 64, 70, 24, '#fffaf0', EMB.senbei);
  },
  lolly(g) {
    rr(g, 61, 64, 6, 52, 3); ink(g, '#fffaf0', 3);
    ell(g, 64, 44, 32, 32); ink(g, '#ff8fb1');
    g.strokeStyle = '#ffe27a'; g.lineWidth = 7; g.beginPath(); for (let a = 0; a < 12; a += 0.2) g.lineTo(64 + Math.cos(a) * a * 2.2, 44 + Math.sin(a) * a * 2.2); g.stroke();
    ell(g, 64, 44, 32, 32); ink(g, null);
    shine(g, 44, 26, 6, 18);
  },
  choc(g) { // half-unwrapped bar
    rr(g, 30, 14, 68, 100, 6); ink(g, '#7a4a32');
    g.strokeStyle = '#5a3424'; g.lineWidth = 3; for (const y of [34, 54]) { g.beginPath(); g.moveTo(32, y); g.lineTo(96, y); g.stroke(); } g.beginPath(); g.moveTo(64, 16); g.lineTo(64, 64); g.stroke();
    poly(g, [[30, 64], [98, 58], [98, 114], [30, 114]]); ink(g, '#b39cd0');
    rr(g, 40, 76, 48, 24, 6); ink(g, '#fffaf0', 3);
    g.fillStyle = '#7a4a32'; g.font = '700 16px Fredoka, sans-serif'; g.textAlign = 'center'; g.fillText('choco', 64, 94);
  },
  candy(g) { // big wrapped sweet
    poly(g, [[34, 64], [10, 44], [16, 64], [10, 84]]); ink(g, '#ffd36b', 4);
    poly(g, [[94, 64], [118, 44], [112, 64], [118, 84]]); ink(g, '#ffd36b', 4);
    ell(g, 64, 64, 32, 24); ink(g, '#ff9ec4');
    g.strokeStyle = '#fff1fb'; g.lineWidth = 6; for (const x of [50, 64, 78]) { g.beginPath(); g.moveTo(x - 6, 44); g.lineTo(x + 6, 84); g.stroke(); }
    ell(g, 64, 64, 32, 24); ink(g, null);
    shine(g, 46, 48, 14, 5);
  },
  cookie(g) { // clear bag tied with a ribbon, a big choc-chip cookie inside
    g.beginPath(); g.moveTo(52, 26); g.quadraticCurveTo(20, 60, 28, 112); g.lineTo(100, 112); g.quadraticCurveTo(108, 60, 76, 26); g.closePath(); ink(g, 'rgba(225,240,250,.9)');
    ell(g, 64, 78, 30, 30); ink(g, '#d9a066', 4);
    for (const [x, y] of [[52, 68], [72, 64], [62, 86], [80, 84], [48, 90]]) { ell(g, x, y, 4, 3.5); g.fillStyle = '#5a3424'; g.fill(); }
    poly(g, [[54, 26], [74, 26], [80, 12], [64, 20], [48, 12]]); ink(g, '#ff8fb1', 3.5);
    shine(g, 36, 56, 5, 36);
  },
  soda(g) { // tall can with a wave
    rr(g, 38, 14, 52, 100, 10); ink(g, '#e8453c');
    g.save(); rr(g, 38, 14, 52, 100, 10); g.clip(); g.fillStyle = '#ffffff'; g.beginPath(); g.moveTo(30, 62); g.quadraticCurveTo(52, 46, 64, 60); g.quadraticCurveTo(78, 74, 98, 56); g.lineTo(98, 72); g.quadraticCurveTo(78, 90, 64, 76); g.quadraticCurveTo(52, 62, 30, 78); g.fill(); g.restore();
    rr(g, 38, 14, 52, 100, 10); ink(g, null);
    ell(g, 64, 16, 24, 5); ink(g, '#d8d8de', 3.5);
    for (const [x, y, r] of [[52, 94, 3], [60, 100, 2], [72, 92, 2.5]]) { ell(g, x, y, r, r); g.fillStyle = 'rgba(255,255,255,.8)'; g.fill(); }
    shine(g, 44, 22, 5, 30);
  },
  juice(g) { // juice box with a straw
    rr(g, 84, 4, 6, 26, 3); ink(g, '#ff8fb1', 3);
    rr(g, 34, 24, 60, 90, 6); ink(g, '#7cc87a');
    poly(g, [[34, 24], [94, 24], [94, 34], [34, 34]]); ink(g, '#5aa85a', 3);
    badge(g, 64, 72, 20, '#fffaf0', EMB.orange);
  },
  fizz(g) { // round glass bottle with bubbles
    rr(g, 54, 8, 20, 12, 4); ink(g, '#5fb3e6', 4);
    g.beginPath(); g.moveTo(56, 20); g.lineTo(72, 20); g.lineTo(72, 40); g.quadraticCurveTo(100, 54, 98, 84); g.quadraticCurveTo(96, 116, 64, 116); g.quadraticCurveTo(32, 116, 30, 84); g.quadraticCurveTo(28, 54, 56, 40); g.closePath(); ink(g, '#cdeefc');
    for (const [x, y, r] of [[52, 92, 6], [70, 80, 4], [62, 66, 5], [80, 98, 4], [46, 72, 3], [72, 104, 3]]) { ell(g, x, y, r, r); ink(g, 'rgba(255,255,255,.9)', 2); }
    shine(g, 38, 60, 6, 34);
  },
  boba(g) {
    g.beginPath(); g.moveTo(32, 40); g.lineTo(96, 40); g.lineTo(88, 114); g.lineTo(40, 114); g.closePath(); ink(g, '#e6c39c');
    for (const [x, y] of [[50, 104], [62, 106], [74, 104], [56, 96], [68, 96], [80, 98], [46, 96]]) dot(g, x, y, 5, '#4a2e22');
    g.beginPath(); g.arc(64, 40, 32, Math.PI, 0); g.closePath(); ink(g, 'rgba(240,250,255,.9)', 4);
    rr(g, 70, 4, 8, 40, 3); ink(g, '#ff8fb1', 3);
  },
  milk(g) { // gable-top carton with cow spots
    poly(g, [[34, 40], [64, 14], [94, 40], [94, 114], [34, 114]]); ink(g, '#ffffff');
    poly(g, [[34, 40], [64, 14], [94, 40]]); ink(g, '#5fa0d8', 4);
    rr(g, 58, 8, 12, 10, 2); ink(g, '#5fa0d8', 3);
    g.save(); g.translate(64, 78); EMB.cow(g); g.restore();
    rr(g, 38, 96, 52, 12, 4); ink(g, '#5fa0d8', 3);
  },
  cheese(g) {
    poly(g, [[16, 96], [112, 96], [112, 56]]); ink(g, '#ffd35a');
    poly(g, [[16, 96], [112, 56], [84, 34]]); ink(g, '#ffe58a');
    for (const [x, y, r] of [[84, 82], [100, 72], [62, 88], [96, 88]].map((p, i) => [...p, [7, 5, 4, 3][i]])) { ell(g, x, y, r, r * 0.8); ink(g, '#e6a92c', 2.5); }
  },
  butter(g) { // wrapped block with a butter curl
    rr(g, 16, 50, 96, 50, 8); ink(g, '#fff3b0');
    poly(g, [[16, 50], [40, 34], [112, 34], [112, 50]]); ink(g, '#ffe58a', 4);
    rr(g, 34, 60, 60, 30, 8); ink(g, '#5fa0d8', 3);
    g.save(); g.translate(64, 75); EMB.butterCurl(g); g.restore();
  },
  eggs(g) {
    // open carton: eggs sitting in their cups
    for (let i = 0; i < 4; i++) { ell(g, 27 + i * 25, 54, 11, 15); ink(g, i % 2 ? '#fffaf0' : '#f2dcb8', 4); shine(g, 22 + i * 25, 44, 4, 9); }
    g.beginPath(); g.moveTo(10, 62);
    for (let i = 0; i < 4; i++) g.quadraticCurveTo(27 + i * 25, 76, 40 + i * 25 - (i === 3 ? 0 : 0), 62);
    g.lineTo(118, 62); g.lineTo(112, 108); g.lineTo(16, 108); g.closePath(); ink(g, '#b9d4e6');
    rr(g, 40, 80, 48, 18, 5); ink(g, '#fff3c4', 3);
    ell(g, 64, 89, 5, 6); g.fillStyle = '#f2b03c'; g.fill();
  },
  apple(g) {
    g.beginPath(); g.moveTo(64, 40); g.bezierCurveTo(30, 20, 14, 70, 40, 104); g.quadraticCurveTo(52, 118, 64, 108); g.quadraticCurveTo(76, 118, 88, 104); g.bezierCurveTo(114, 70, 98, 20, 64, 40); ink(g, '#e8504a');
    rr(g, 61, 18, 6, 22, 3); ink(g, '#8a5a35', 3);
    ell(g, 80, 26, 14, 7, -0.5); ink(g, '#6bbf5a', 3);
    shine(g, 38, 52, 9, 26);
  },
  banana(g) { // a little bunch
    for (const [dy, rot] of [[8, 0.15], [0, 0], [-8, -0.15]]) {
      g.save(); g.translate(64, 70 + dy); g.rotate(rot);
      g.beginPath(); g.moveTo(-46, -18); g.quadraticCurveTo(-10, 40, 46, -8); g.quadraticCurveTo(-6, 18, -40, -26); g.closePath(); ink(g, dy ? '#ffd84a' : '#ffe066', 4);
      g.restore();
    }
    rr(g, 18, 36, 12, 12, 3); ink(g, '#8a6a2a', 3);
  },
  carrot(g) {
    for (const dx of [-12, 0, 12]) { ell(g, 64 + dx, 24, 6, 16, dx * 0.04); ink(g, '#6bbf5a', 3); }
    g.beginPath(); g.moveTo(42, 40); g.quadraticCurveTo(64, 30, 86, 40); g.lineTo(66, 120); g.quadraticCurveTo(62, 122, 60, 118); g.closePath(); ink(g, '#ff9a3c');
    g.strokeStyle = INK; g.lineWidth = 3; for (const [y, x] of [[58, 52], [76, 68], [94, 58]]) { g.beginPath(); g.moveTo(x, y); g.lineTo(x + 9, y); g.stroke(); }
  },
  tomato(g) { // flatter round, star-shaped calyx
    ell(g, 64, 74, 44, 38); ink(g, '#ff5a4a');
    g.strokeStyle = 'rgba(180,40,30,.35)'; g.lineWidth = 3; for (const x of [46, 82]) { g.beginPath(); g.moveTo(x, 44); g.quadraticCurveTo(x + (x < 64 ? -8 : 8), 74, x, 104); g.stroke(); }
    g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 6 : 18; g.lineTo(64 + Math.cos(a) * r, 40 + Math.sin(a) * r * 0.6); } g.closePath(); ink(g, '#5aa84a', 3);
    shine(g, 34, 58, 9, 22);
  },
  avocado(g) { // a cut half
    g.beginPath(); g.moveTo(64, 14); g.bezierCurveTo(90, 14, 104, 70, 100, 92); g.quadraticCurveTo(96, 118, 64, 118); g.quadraticCurveTo(32, 118, 28, 92); g.bezierCurveTo(24, 70, 38, 14, 64, 14); ink(g, '#4f7a2e');
    g.beginPath(); g.moveTo(64, 24); g.bezierCurveTo(84, 24, 94, 72, 90, 90); g.quadraticCurveTo(86, 110, 64, 110); g.quadraticCurveTo(42, 110, 38, 90); g.bezierCurveTo(34, 72, 44, 24, 64, 24); g.fillStyle = '#d8ec9a'; g.fill();
    ell(g, 64, 84, 15, 16); ink(g, '#9a6a3a', 4);
    shine(g, 58, 76, 5, 10);
  },
  bread(g) {
    g.beginPath(); g.moveTo(16, 106); g.lineTo(16, 62); g.quadraticCurveTo(16, 30, 64, 30); g.quadraticCurveTo(112, 30, 112, 62); g.lineTo(112, 106); g.closePath(); ink(g, '#d99a5a');
    g.beginPath(); g.moveTo(20, 62); g.quadraticCurveTo(20, 36, 64, 36); g.quadraticCurveTo(108, 36, 108, 62); g.lineTo(108, 70); g.lineTo(20, 70); g.closePath(); g.fillStyle = '#b97a3e'; g.fill();
    g.strokeStyle = '#f6d7a8'; g.lineWidth = 5; for (const x of [44, 64, 84]) { g.beginPath(); g.moveTo(x - 8, 50); g.lineTo(x + 6, 42); g.stroke(); }
  },
  croissant(g) {
    const segs = [[24, 84, 16, -0.6], [42, 64, 20, -0.3], [64, 56, 22, 0], [86, 64, 20, 0.3], [104, 84, 16, 0.6]];
    for (const [x, y, r, a] of segs) { ell(g, x, y, r * 0.75, r, a); ink(g, '#f0b05a', 4); }
    g.fillStyle = 'rgba(255,240,200,.55)'; for (const [x, y] of segs) { ell(g, x - 3, y - 6, 4, 6); g.fill(); }
  },
  baguette(g) { // in a paper sleeve
    g.save(); g.translate(64, 64); g.rotate(-0.6);
    rr(g, -56, -14, 112, 28, 14); ink(g, '#e0a45a');
    g.strokeStyle = '#f6d7a8'; g.lineWidth = 5; for (const x of [-34, -12, 10, 32]) { g.beginPath(); g.moveTo(x - 6, 8); g.lineTo(x + 6, -8); g.stroke(); }
    poly(g, [[-10, -18], [40, -18], [44, 18], [-14, 18]]); ink(g, '#fbf6ea', 4);
    g.strokeStyle = '#e8775a'; g.lineWidth = 3; g.beginPath(); g.moveTo(0, -10); g.lineTo(34, -10); g.moveTo(0, 10); g.lineTo(34, 10); g.stroke();
    g.restore();
  },
  bagel(g) {
    g.beginPath(); g.arc(64, 66, 44, 0, Math.PI * 2); g.arc(64, 66, 13, 0, Math.PI * 2, true); ink(g, '#d99a5a');
    g.beginPath(); g.arc(64, 60, 36, Math.PI * 1.05, Math.PI * 1.95); g.strokeStyle = '#f2c48a'; g.lineWidth = 6; g.stroke();
    g.fillStyle = '#fbf6ea'; for (let i = 0; i < 12; i++) { const t = i * 0.55; g.fillRect(64 + Math.cos(t) * 30 - 2, 66 + Math.sin(t) * 30 - 1, 4, 2.5); }
  },
  icecream(g) { // tub with a scoop and a cherry on the lid
    g.beginPath(); g.moveTo(24, 58); g.lineTo(104, 58); g.lineTo(96, 114); g.lineTo(32, 114); g.closePath(); ink(g, '#ffffff');
    bandIn(g, () => { g.beginPath(); g.moveTo(24, 58); g.lineTo(104, 58); g.lineTo(96, 114); g.lineTo(32, 114); g.closePath(); }, 78, 18, '#ffb3c7');
    rr(g, 20, 46, 88, 16, 6); ink(g, '#ff8fb1', 4);
    g.beginPath(); g.arc(64, 44, 22, Math.PI, 0); g.quadraticCurveTo(64, 52, 42, 44); ink(g, '#ffe0ea', 4);
    for (const [x, y, c] of [[54, 34, '#7ec4cf'], [68, 30, '#ffd36b'], [74, 38, '#95d5b2']]) { rr(g, x, y, 6, 3, 1.5); g.fillStyle = c; g.fill(); }
    ell(g, 64, 20, 7, 7); ink(g, '#e8453c', 3);
  },
  pizza(g) { // box with a slice window
    rr(g, 10, 40, 108, 66, 6); ink(g, '#fff3e0');
    poly(g, [[10, 40], [24, 26], [104, 26], [118, 40]]); ink(g, '#f6d7b0', 4);
    badge(g, 64, 73, 22, '#e86c5a', EMB.pizza);
  },
  dumpling(g) { // bamboo steamer with dumplings peeking
    ell(g, 64, 62, 50, 14); ink(g, '#fbf6ea', 4);
    for (const x of [40, 64, 88]) { g.beginPath(); g.arc(x, 62, 14, Math.PI, 0); g.closePath(); ink(g, '#f6f2e8', 3.5); g.strokeStyle = 'rgba(90,61,46,.5)'; g.lineWidth = 2; for (const dx of [-6, 0, 6]) { g.beginPath(); g.moveTo(x + dx, 50); g.lineTo(x + dx * 0.6, 58); g.stroke(); } }
    rr(g, 14, 62, 100, 44, 12); ink(g, '#e0b26e');
    g.strokeStyle = '#b98544'; g.lineWidth = 4; for (const y of [76, 90]) { g.beginPath(); g.moveTo(18, y); g.lineTo(110, y); g.stroke(); }
  },
};

const prodCache = new Map();
// A 128×128 canvas with the product's drawing.
export function productCanvas(id) {
  if (prodCache.has(id)) return prodCache.get(id);
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d');
  g.lineJoin = 'round'; g.lineCap = 'round';
  g.fillStyle = 'rgba(90,60,40,.16)'; ell(g, 64, 118, 40, 7); g.fill();     // soft ground shadow
  const sn = PROD_SPR[id];
  if (sn && hasSpr(sn)) {          // the painted product, standing on the bottom edge
    const s = sprCanvas(sn), k = Math.min(116 / s.width, 112 / s.height);
    g.imageSmoothingQuality = 'high';
    g.drawImage(s, 64 - s.width * k / 2, 121 - s.height * k, s.width * k, s.height * k);
  } else if (PRODUCTS_ART[id]) PRODUCTS_ART[id](g);
  else genericPack(g, PROD_ICON[id] || '🛒');   // a product with no art yet: a plain packet with its emoji
  prodCache.set(id, c);
  return c;
}
const urlCache = new Map();
export function productURL(id) {
  if (!urlCache.has(id)) urlCache.set(id, productCanvas(id).toDataURL());
  return urlCache.get(id);
}
export const pimg = (id, cls = 'pi') => `<img class="${cls}" src="${productURL(id)}" alt="" draggable="false">`;

// ---------------------------------------------------------------- UI icons (inline SVG, 64×64)
// Same look as the shop: warm ink outline, soft top-to-bottom shading, a white shine.
const SH = {
  red: ['#ffa898', '#ea6a5c'], yellow: ['#ffe79a', '#f5b43a'], blue: ['#b5e2f8', '#5fb0e0'], green: ['#b6ecc4', '#5fbf85'],
  purple: ['#ddd0ff', '#9f84e6'], cream: ['#fffdf6', '#f1dfc0'], pink: ['#ffd0de', '#ff8fb1'], brown: ['#f0c896', '#c58f5a'],
  skin: ['#fff0e2', '#f5c9a2'], orange: ['#ffcf8f', '#f28c3c'], grey: ['#eef0f4', '#b9c0cc'], dark: ['#8a6a5a', '#5a3d2e'],
};
const grad = (k) => `<linearGradient id="ig-${k}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${SH[k][0]}"/><stop offset="1" stop-color="${SH[k][1]}"/></linearGradient>`;
const F = (k) => `url(#ig-${k})`;
const SVG = (body) => `<svg viewBox="0 0 64 64" class="ic" aria-hidden="true">`
  + `<g stroke="${INK}" stroke-width="3.2" stroke-linejoin="round" stroke-linecap="round">${body}</g></svg>`;
const SHINE = (x, y, w = 8, h = 4, r = -0.5) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="${h}" transform="rotate(${r * 57} ${x} ${y})" fill="#fff" fill-opacity=".6" stroke="none"/>`;
const HEART = (x, y, s = 1, c = '#ff8fb1') => `<path transform="translate(${x} ${y}) scale(${s})" d="M0 -3c-3-5-11-2-8 4l8 7 8-7c3-6-5-9-8-4z" fill="${c}"/>`;

export const ICONS = {
  till: SVG(`<rect x="7" y="30" width="50" height="26" rx="6" fill="${F('red')}"/><rect x="13" y="12" width="38" height="20" rx="5" fill="${F('cream')}"/>
    <rect x="18" y="17" width="28" height="9" rx="2.5" fill="#9fe0c4"/><rect x="40" y="4" width="13" height="10" rx="2.5" fill="${F('yellow')}"/>
    <circle cx="19" cy="40" r="2.6" fill="${INK}" stroke="none"/><circle cx="29" cy="40" r="2.6" fill="${INK}" stroke="none"/><circle cx="39" cy="40" r="2.6" fill="${INK}" stroke="none"/>
    <rect x="16" y="46" width="30" height="5" rx="2.5" fill="${F('yellow')}"/>${SHINE(16, 34, 5, 2.2)}`, ['red', 'cream', 'yellow']),
  truck: SVG(`<rect x="4" y="16" width="36" height="30" rx="5" fill="${F('yellow')}"/><path d="M40 24h11l9 10v12H40z" fill="${F('blue')}"/><path d="M44 27h6l5 7h-11z" fill="#eaf8ff"/>
    <rect x="11" y="23" width="11" height="10" rx="2" fill="${F('brown')}"/><rect x="25" y="23" width="11" height="10" rx="2" fill="${F('brown')}"/>
    <circle cx="16" cy="48" r="7" fill="${F('dark')}"/><circle cx="16" cy="48" r="2.5" fill="#fff"/><circle cx="49" cy="48" r="7" fill="${F('dark')}"/><circle cx="49" cy="48" r="2.5" fill="#fff"/>${SHINE(12, 19, 5, 2)}`, ['yellow', 'blue', 'brown', 'dark']),
  staff: SVG(`<path d="M7 57c0-13 26-13 26 0z" fill="${F('blue')}"/><circle cx="20" cy="27" r="10" fill="${F('skin')}"/><path d="M10 25c0-10 20-10 20 0c-5-3-15-3-20 0z" fill="#7a4a2e"/>
    <path d="M31 57c0-13 26-13 26 0z" fill="${F('pink')}"/><circle cx="44" cy="25" r="10" fill="${F('skin')}"/><path d="M34 24c0-11 20-11 20 0c-4-4-16-4-20 0z" fill="#e98aa9"/>
    <circle cx="17" cy="28" r="1.4" fill="${INK}" stroke="none"/><circle cx="23" cy="28" r="1.4" fill="${INK}" stroke="none"/><circle cx="41" cy="26" r="1.4" fill="${INK}" stroke="none"/><circle cx="47" cy="26" r="1.4" fill="${INK}" stroke="none"/>`, ['blue', 'skin', 'pink']),
  notebook: SVG(`<rect x="11" y="7" width="42" height="50" rx="6" fill="${F('purple')}"/><rect x="11" y="7" width="9" height="50" rx="3" fill="#8b6ad8"/>
    <rect x="25" y="14" width="22" height="14" rx="3" fill="${F('cream')}"/>${HEART(36, 41, 1.1)}${SHINE(30, 12, 6, 2)}`, ['purple', 'cream']),
  hammer: SVG(`<rect x="27" y="22" width="10" height="38" rx="5" fill="${F('brown')}" transform="rotate(-35 32 41)"/><rect x="8" y="8" width="32" height="15" rx="5" fill="${F('grey')}" transform="rotate(-35 24 15)"/>
    <path d="M49 6l2.4 5.6 5.6 2.4-5.6 2.4L49 22l-2.4-5.6L41 14l5.6-2.4z" fill="${F('yellow')}"/>`, ['brown', 'grey', 'yellow']),
  missions: SVG(`<rect x="11" y="10" width="42" height="48" rx="7" fill="${F('cream')}"/><rect x="22" y="4" width="20" height="11" rx="4" fill="${F('blue')}"/>
    <path d="M19 27l4 4 8-8M19 42l4 4 8-8" fill="none" stroke="#3f9d6a" stroke-width="4"/><rect x="35" y="26" width="12" height="4" rx="2" fill="#dcc6a6" stroke="none"/><rect x="35" y="41" width="12" height="4" rx="2" fill="#dcc6a6" stroke="none"/>`, ['cream', 'blue']),
  mail: SVG(`<rect x="6" y="14" width="52" height="38" rx="7" fill="${F('cream')}"/><path d="M8 18l24 18 24-18" fill="none"/>${HEART(32, 32, 1)}${SHINE(14, 20, 4, 2)}`, ['cream']),
  coin: SVG(`<circle cx="32" cy="32" r="25" fill="${F('yellow')}"/><circle cx="32" cy="32" r="17" fill="#ffe9a6" stroke-width="2.5"/>
    <text x="32" y="41" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="24" fill="#b07a10" stroke="none">₱</text>${SHINE(20, 18, 6, 3)}`, ['yellow']),
  star: SVG(`<path d="M32 5l8 16.5 18 2.5-13 12.5 3.5 18L32 46l-16.5 8.5L19 36.5 6 24l18-2.5z" fill="${F('yellow')}"/>${SHINE(26, 20, 4, 2.4)}`, ['yellow']),
  clock: SVG(`<circle cx="32" cy="33" r="25" fill="${F('cream')}"/><circle cx="32" cy="33" r="25" fill="none" stroke="#e8775a" stroke-width="4"/><path d="M32 19v14l9 6" fill="none" stroke-width="4"/><circle cx="32" cy="33" r="3" fill="${INK}"/>`, ['cream']),
  people: SVG(`<path d="M13 58c0-17 38-17 38 0z" fill="${F('green')}"/><circle cx="32" cy="24" r="12" fill="${F('skin')}"/><path d="M20 22c0-12 24-12 24 0c-6-4-18-4-24 0z" fill="#e7894f"/>
    <circle cx="28" cy="26" r="1.6" fill="${INK}" stroke="none"/><circle cx="36" cy="26" r="1.6" fill="${INK}" stroke="none"/>`, ['green', 'skin']),
  pause: SVG(`<rect x="17" y="13" width="11" height="38" rx="5" fill="${F('cream')}"/><rect x="36" y="13" width="11" height="38" rx="5" fill="${F('cream')}"/>`, ['cream']),
  sun: SVG(`<path d="M32 4v8M32 52v8M4 32h8M52 32h8M12 12l6 6M46 46l6 6M12 52l6-6M46 18l6-6" fill="none" stroke="#f5b43a" stroke-width="4"/><circle cx="32" cy="32" r="14" fill="${F('yellow')}"/>
    <path d="M26 33q2 3 4 0M34 33q2 3 4 0" fill="none" stroke-width="2.4"/>${SHINE(26, 25, 4, 2)}`, ['yellow']),
  moon: SVG(`<path d="M40 7a25 25 0 1 0 17 37A21 21 0 0 1 40 7z" fill="${F('yellow')}"/><circle cx="48" cy="14" r="2.5" fill="#fff" stroke="none"/><circle cx="55" cy="25" r="1.6" fill="#fff" stroke="none"/>`, ['yellow']),
  box: SVG(`<path d="M7 21l25-10 25 10v25L32 57 7 46z" fill="${F('brown')}"/><path d="M7 21l25 10 25-10M32 31v26" fill="none"/><path d="M19 16l25 10" fill="none" stroke="#fff3d8" stroke-width="5"/>`, ['brown']),
  rain: SVG(`<path d="M16 38a10 10 0 0 1 2-20 14 14 0 0 1 27 2 9 9 0 0 1 3 18z" fill="${F('grey')}"/><path d="M20 46l-3 8M32 46l-3 8M44 46l-3 8" fill="none" stroke="#5fb0e0" stroke-width="4"/>`, ['grey']),
  cloud: SVG(`<circle cx="46" cy="20" r="9" fill="${F('yellow')}"/><path d="M14 46a10 10 0 0 1 2-20 14 14 0 0 1 27 2 9 9 0 0 1 3 18z" fill="${F('cream')}"/>`, ['yellow', 'cream']),
  bulb: SVG(`<path d="M32 6a17 17 0 0 0-10 31c2 2 3 5 3 8h14c0-3 1-6 3-8A17 17 0 0 0 32 6z" fill="${F('yellow')}"/><rect x="24" y="45" width="16" height="10" rx="3" fill="${F('grey')}"/><path d="M28 59h8" fill="none"/>${SHINE(25, 17, 4, 2.5)}`, ['yellow', 'grey']),
  broom: SVG(`<rect x="29" y="2" width="7" height="34" rx="3.5" fill="${F('brown')}" transform="rotate(20 32 20)"/><path d="M16 38h28l6 20H10z" fill="${F('yellow')}"/><path d="M18 46l-2 10M26 46l-1 10M34 46l1 10M42 46l3 10" fill="none" stroke-width="2.4"/><rect x="15" y="34" width="30" height="7" rx="3" fill="${F('red')}"/>`, ['brown', 'yellow', 'red']),
  cat: SVG(`<path d="M12 22l4-15 11 9h10l11-9 4 15c3 5 4 10 4 14 0 13-12 21-28 21S4 49 4 36c0-4 3-9 8-14z" fill="${F('orange')}"/>
    <path d="M24 36q3 3 6 0M34 36q3 3 6 0" fill="none" stroke-width="2.6"/><ellipse cx="17" cy="42" rx="4" ry="2.4" fill="#ff9aa8" stroke="none"/><ellipse cx="47" cy="42" rx="4" ry="2.4" fill="#ff9aa8" stroke="none"/><path d="M30 42l2 2 2-2" fill="none" stroke-width="2.2"/>`, ['orange']),
  basket: SVG(`<path d="M18 26a14 14 0 0 1 28 0" fill="none" stroke-width="4"/><path d="M6 26h52l-6 30H12z" fill="${F('red')}"/><path d="M20 32v18M32 32v18M44 32v18" fill="none" stroke="#fff3e8" stroke-width="3"/><rect x="4" y="22" width="56" height="8" rx="4" fill="${F('red')}"/>`, ['red']),
  bag: SVG(`<path d="M22 22a10 10 0 0 1 20 0" fill="none" stroke-width="4"/><path d="M10 20h44l4 38H6z" fill="${F('brown')}"/><circle cx="32" cy="38" r="7" fill="${F('yellow')}"/>${SHINE(14, 26, 3, 6, 0)}`, ['brown', 'yellow']),
  card: SVG(`<rect x="5" y="14" width="54" height="36" rx="7" fill="${F('blue')}"/><rect x="5" y="22" width="54" height="7" fill="${INK}" stroke="none"/><rect x="12" y="35" width="16" height="9" rx="2.5" fill="${F('yellow')}"/>`, ['blue', 'yellow']),
  cash: SVG(`<rect x="5" y="16" width="54" height="32" rx="6" fill="${F('green')}"/><circle cx="32" cy="32" r="9" fill="#e8f8ee"/><text x="32" y="37" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="14" fill="#2f7d58" stroke="none">₱</text>`, ['green']),
  heart: SVG(`${HEART(32, 30, 3.2, F('pink'))}${SHINE(22, 22, 4, 2.5)}`, ['pink']),
  fire: SVG(`<path d="M32 4c4 10 18 16 18 32a18 18 0 0 1-36 0c0-8 4-13 8-17 0 6 3 9 6 9-2-9 0-17 4-24z" fill="${F('orange')}"/><path d="M32 34c3 4 8 6 8 13a8 8 0 0 1-16 0c0-5 4-8 8-13z" fill="${F('yellow')}"/>`, ['orange', 'yellow']),
  sparkle: SVG(`<path d="M28 6l5 14 14 5-14 5-5 14-5-14-14-5 14-5z" fill="${F('yellow')}"/><path d="M50 38l2.5 6 6 2.5-6 2.5L50 55l-2.5-6-6-2.5 6-2.5z" fill="${F('pink')}"/>`, ['yellow', 'pink']),
  medal: SVG(`<path d="M18 4h10l6 18h-10zM46 4H36l-6 18h10z" fill="${F('blue')}"/><circle cx="32" cy="40" r="18" fill="${F('yellow')}"/><path d="M32 30l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z" fill="#fff6d0" stroke-width="2.4"/>`, ['blue', 'yellow']),
  check: SVG(`<circle cx="32" cy="32" r="25" fill="${F('green')}"/><path d="M20 33l8 8 16-17" fill="none" stroke="#fff" stroke-width="6"/>`, ['green']),
  music: SVG(`<path d="M24 46V14l28-6v32" fill="none" stroke-width="4"/><ellipse cx="18" cy="47" rx="8" ry="6" fill="${F('purple')}"/><ellipse cx="46" cy="41" rx="8" ry="6" fill="${F('purple')}"/>`, ['purple']),
  sound: SVG(`<path d="M8 24h10l14-12v40L18 40H8z" fill="${F('blue')}"/><path d="M40 22q6 10 0 20M47 16q11 16 0 32" fill="none" stroke-width="4"/>`, ['blue']),
  gift: SVG(`<rect x="8" y="24" width="48" height="12" rx="3" fill="${F('pink')}"/><rect x="12" y="36" width="40" height="22" rx="3" fill="${F('pink')}"/><path d="M32 24v34" fill="none" stroke="${INK}"/><rect x="28" y="24" width="8" height="34" fill="${F('yellow')}"/><path d="M32 24c-6-12-18-8-12 0zM32 24c6-12 18-8 12 0z" fill="${F('yellow')}"/>`, ['pink', 'yellow']),
};
// more icons, same style
Object.assign(ICONS, {
  shelf: SVG(`<rect x="8" y="6" width="48" height="54" rx="5" fill="${F('brown')}"/><rect x="13" y="12" width="38" height="12" rx="2" fill="#fff3e0"/><rect x="13" y="30" width="38" height="12" rx="2" fill="#fff3e0"/><rect x="13" y="48" width="38" height="8" rx="2" fill="#fff3e0"/>
    <rect x="16" y="14" width="7" height="9" rx="1.5" fill="${F('red')}" stroke-width="2"/><rect x="26" y="15" width="7" height="8" rx="1.5" fill="${F('yellow')}" stroke-width="2"/><rect x="36" y="32" width="8" height="9" rx="1.5" fill="${F('blue')}" stroke-width="2"/><rect x="18" y="32" width="8" height="9" rx="1.5" fill="${F('green')}" stroke-width="2"/>`),
  build: SVG(`<rect x="6" y="40" width="22" height="18" rx="3" fill="${F('orange')}"/><rect x="30" y="40" width="22" height="18" rx="3" fill="${F('yellow')}"/><rect x="18" y="22" width="22" height="18" rx="3" fill="${F('blue')}"/><path d="M44 6l2.4 5.6 5.6 2.4-5.6 2.4L44 22l-2.4-5.6L36 14l5.6-2.4z" fill="${F('pink')}"/>`),
  mug: SVG(`<path d="M44 26h5a8 8 0 0 1 0 16h-5" fill="none" stroke-width="4"/><path d="M10 22h36v24a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10z" fill="${F('cream')}"/><path d="M22 6q4 5 0 10M32 6q4 5 0 10" fill="none" stroke="#c58f5a" stroke-width="3"/>${HEART(28, 38, 0.8)}`),
  person: SVG(`<path d="M12 58c0-17 40-17 40 0z" fill="${F('blue')}"/><circle cx="32" cy="24" r="13" fill="${F('skin')}"/><path d="M19 22c0-13 26-13 26 0c-6-5-20-5-26 0z" fill="#7a4a2e"/><circle cx="27" cy="26" r="1.8" fill="${INK}" stroke="none"/><circle cx="37" cy="26" r="1.8" fill="${INK}" stroke="none"/>`),
  calc: SVG(`<rect x="12" y="5" width="40" height="54" rx="7" fill="${F('purple')}"/><rect x="18" y="11" width="28" height="12" rx="2.5" fill="#d9f5e8"/>${[0, 1, 2].map(r => [0, 1, 2].map(c => `<rect x="${18 + c * 10}" y="${29 + r * 9}" width="7" height="6" rx="1.5" fill="${c === 2 && r === 2 ? '#ff8f80' : '#fffaf0'}" stroke-width="2"/>`).join('')).join('')}`),
  thumb: SVG(`<path d="M8 30h10v26H8z" fill="${F('blue')}"/><path d="M18 30l10-18c4-6 10-2 8 4l-3 10h16c4 0 6 4 5 7l-5 18c-1 3-3 5-6 5H18z" fill="${F('skin')}"/>`),
  party: SVG(`<path d="M8 58l12-38 26 26z" fill="${F('yellow')}"/><path d="M14 40l12 12M17 30l17 17" fill="none" stroke="#ff8fb1" stroke-width="4"/><circle cx="44" cy="12" r="4" fill="${F('pink')}"/><circle cx="54" cy="26" r="3.5" fill="${F('blue')}"/><path d="M34 8q4 6-2 10M50 40q6-2 8 4" fill="none" stroke-width="3"/>`),
  cap: SVG(`<path d="M4 26L32 14l28 12-28 12z" fill="${F('dark')}"/><path d="M16 32v12c0 6 32 6 32 0V32L32 38z" fill="${F('dark')}"/><path d="M54 28v16" fill="none" stroke="${INK}" stroke-width="3"/><circle cx="54" cy="46" r="3.5" fill="${F('yellow')}"/>`),
  sofa: SVG(`<rect x="10" y="16" width="44" height="22" rx="8" fill="${F('pink')}"/><rect x="4" y="30" width="12" height="20" rx="5" fill="${F('pink')}"/><rect x="48" y="30" width="12" height="20" rx="5" fill="${F('pink')}"/><rect x="14" y="34" width="36" height="16" rx="4" fill="#ffe0ea"/><path d="M10 50v6M54 50v6" fill="none" stroke-width="4"/>`),
  question: SVG(`<circle cx="32" cy="32" r="25" fill="${F('blue')}"/><path d="M24 25a8 8 0 1 1 11 7c-2 1-3 3-3 6" fill="none" stroke="#fff" stroke-width="5"/><circle cx="32" cy="46" r="3" fill="#fff" stroke="none"/>`),
  plate: SVG(`<ellipse cx="32" cy="38" rx="26" ry="14" fill="${F('cream')}"/><ellipse cx="32" cy="36" rx="16" ry="8" fill="#fffaf0" stroke-width="2.4"/><path d="M8 8v14M4 8v8q4 6 8 0V8M56 6c-6 4-6 14 0 18v12" fill="none" stroke-width="3"/>`),
  sponge: SVG(`<rect x="8" y="22" width="48" height="28" rx="8" fill="${F('yellow')}"/><rect x="8" y="40" width="48" height="10" rx="4" fill="${F('green')}"/><circle cx="20" cy="30" r="2.5" fill="#e0a43a" stroke="none"/><circle cx="34" cy="28" r="2" fill="#e0a43a" stroke="none"/><circle cx="44" cy="33" r="2.5" fill="#e0a43a" stroke="none"/>${SHINE(40, 12, 4, 4, 0)}${SHINE(50, 8, 2.5, 2.5, 0)}`),
  walk: SVG(`<circle cx="36" cy="10" r="6" fill="${F('skin')}"/><path d="M34 18l-6 16 8 8-4 14M28 34l-8 18M30 22l-10 6M34 22l10 8" fill="none" stroke-width="5"/>`),
  scanner: SVG(`<path d="M6 16h40a6 6 0 0 1 6 6v6a6 6 0 0 1-6 6H32l-6 22H14l4-22h-6a6 6 0 0 1-6-6v-6a6 6 0 0 1 6-6z" fill="${F('yellow')}"/><path d="M52 20l8-4M52 28l8 4" fill="none" stroke="#e8453c" stroke-width="3"/><rect x="12" y="20" width="20" height="6" rx="2" fill="#d9f5e8" stroke-width="2"/>`),
  case: SVG(`<path d="M24 16v-6h16v6" fill="none" stroke-width="4"/><rect x="6" y="16" width="52" height="38" rx="7" fill="${F('brown')}"/><path d="M6 32h52" fill="none"/><rect x="28" y="28" width="8" height="8" rx="2" fill="${F('yellow')}"/>`),
  calendar: SVG(`<rect x="7" y="12" width="50" height="46" rx="7" fill="${F('cream')}"/><rect x="7" y="12" width="50" height="14" rx="6" fill="${F('red')}"/><path d="M20 6v12M44 6v12" fill="none" stroke-width="4"/><path d="M18 36h6M30 36h6M42 36h6M18 47h6M30 47h6" fill="none" stroke="#c9b8a6" stroke-width="4"/>`),
  lock: SVG(`<path d="M20 28v-8a12 12 0 0 1 24 0v8" fill="none" stroke-width="5"/><rect x="12" y="28" width="40" height="30" rx="7" fill="${F('yellow')}"/><circle cx="32" cy="41" r="4" fill="${INK}"/><path d="M32 44v6" fill="none" stroke-width="4"/>`),
  pin: SVG(`<circle cx="32" cy="22" r="14" fill="${F('red')}"/><path d="M32 36v22" fill="none" stroke-width="4"/>${SHINE(27, 17, 4, 2.5)}`),
  plant: SVG(`<path d="M32 36c-4-12-16-14-22-10 6 2 10 8 22 10zM32 36c2-14 14-20 22-16-6 2-10 10-22 16zM32 36c0-12 0-20 0-28" fill="${F('green')}"/><path d="M16 36h32l-4 22H20z" fill="${F('orange')}"/><rect x="13" y="32" width="38" height="8" rx="3" fill="${F('orange')}"/>`),
  drop: SVG(`<path d="M32 4C24 18 14 28 14 40a18 18 0 0 0 36 0c0-12-10-22-18-36z" fill="${F('blue')}"/>${SHINE(24, 38, 3, 6, 0)}`),
  trophy: SVG(`<path d="M18 10h28v14a14 14 0 0 1-28 0z" fill="${F('yellow')}"/><path d="M18 14H8q0 14 12 14M46 14h10q0 14-12 14" fill="none" stroke-width="3.5"/><path d="M28 38h8v8h-8z" fill="${F('yellow')}"/><rect x="18" y="46" width="28" height="10" rx="3" fill="${F('brown')}"/>${SHINE(25, 17, 2.5, 5, 0)}`),
  cart: SVG(`<path d="M4 10h8l8 32h30l6-22H16" fill="none" stroke-width="4"/><path d="M15 20h41l-6 22H20z" fill="${F('blue')}"/><circle cx="24" cy="52" r="5" fill="${F('dark')}"/><circle cx="46" cy="52" r="5" fill="${F('dark')}"/>`),
  shop: SVG(`<rect x="9" y="26" width="46" height="32" rx="3" fill="${F('cream')}"/><path d="M6 14h52l4 14H2z" fill="${F('red')}"/><path d="M15 14l-3 14M27 14l-2 14M37 14l2 14M49 14l3 14" fill="none" stroke="#fff" stroke-width="4"/><rect x="25" y="38" width="14" height="20" rx="2" fill="${F('blue')}"/><rect x="13" y="34" width="9" height="9" rx="2" fill="#cdeefc" stroke-width="2.4"/><rect x="42" y="34" width="9" height="9" rx="2" fill="#cdeefc" stroke-width="2.4"/>`),
  scroll: SVG(`<rect x="12" y="10" width="40" height="44" rx="4" fill="${F('cream')}"/><rect x="8" y="6" width="48" height="10" rx="5" fill="${F('brown')}"/><rect x="8" y="48" width="48" height="10" rx="5" fill="${F('brown')}"/><path d="M20 26h24M20 34h24M20 42h14" fill="none" stroke="#c9b8a6" stroke-width="3"/><circle cx="44" cy="42" r="5" fill="${F('red')}"/>`),
  crown: SVG(`<path d="M8 48L4 18l16 12 12-20 12 20 16-12-4 30z" fill="${F('yellow')}"/><rect x="8" y="46" width="48" height="10" rx="3" fill="${F('yellow')}"/><circle cx="32" cy="34" r="4" fill="${F('pink')}"/>`),
  tag: SVG(`<path d="M6 30V10a4 4 0 0 1 4-4h20l28 28-24 24z" fill="${F('yellow')}"/><circle cx="18" cy="18" r="4.5" fill="#fff"/><text x="34" y="40" text-anchor="middle" font-family="Fredoka, sans-serif" font-weight="700" font-size="16" fill="#b07a10" stroke="none" transform="rotate(45 34 36)">₱</text>`),
  chart: SVG(`<rect x="6" y="6" width="52" height="52" rx="8" fill="${F('cream')}"/><rect x="14" y="34" width="8" height="16" rx="2" fill="${F('blue')}"/><rect x="28" y="24" width="8" height="26" rx="2" fill="${F('green')}"/><rect x="42" y="14" width="8" height="36" rx="2" fill="${F('pink')}"/>`),
  home: SVG(`<path d="M6 30L32 8l26 22" fill="${F('red')}"/><rect x="12" y="28" width="40" height="30" rx="3" fill="${F('cream')}"/><rect x="26" y="40" width="12" height="18" rx="2" fill="${F('brown')}"/><path d="M4 32L32 8l28 24" fill="none" stroke-width="5"/>`),
  key: SVG(`<circle cx="20" cy="32" r="12" fill="${F('yellow')}"/><circle cx="20" cy="32" r="4" fill="#fff"/><path d="M32 32h26M50 32v10M42 32v8" fill="none" stroke-width="5"/>`),
  flower: SVG(`<path d="M32 36v22" fill="none" stroke="#5fbf85" stroke-width="4"/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="32" cy="16" rx="8" ry="11" fill="${F('pink')}" transform="rotate(${a} 32 26)"/>`).join('')}<circle cx="32" cy="26" r="6" fill="${F('yellow')}"/>`),
  chair: SVG(`<rect x="16" y="6" width="32" height="26" rx="6" fill="${F('brown')}"/><rect x="12" y="30" width="40" height="9" rx="3" fill="${F('brown')}"/><path d="M16 39v19M48 39v19" fill="none" stroke-width="5"/>`),
  jar: SVG(`<rect x="16" y="6" width="32" height="10" rx="3" fill="${F('red')}"/><rect x="12" y="16" width="40" height="42" rx="12" fill="${F('yellow')}"/><rect x="18" y="28" width="28" height="16" rx="4" fill="#fffaf0" stroke-width="2.4"/>`),
  fish: SVG(`<path d="M8 32q16-20 36 0-20 20-36 0z" fill="${F('orange')}"/><path d="M44 32l14-12v24z" fill="${F('orange')}"/><circle cx="20" cy="29" r="2.5" fill="${INK}" stroke="none"/>`),
  hourglass: SVG(`<rect x="12" y="4" width="40" height="8" rx="3" fill="${F('brown')}"/><rect x="12" y="52" width="40" height="8" rx="3" fill="${F('brown')}"/><path d="M18 12h28c0 12-10 14-10 20s10 8 10 20H18c0-12 10-14 10-20S18 24 18 12z" fill="#e8f6ff"/><path d="M24 46h16l-8-8z" fill="${F('yellow')}" stroke-width="2"/>`),
  point: SVG(`<path d="M22 58c-6-6-12-12-12-18 0-4 5-5 8-2l4 4V10c0-4 7-4 7 0v18c0-4 7-4 7 0v2c0-4 7-4 7 0v3c0-4 7-4 7 0v12c0 8-6 13-12 13z" fill="${F('cream')}"/>`),
  ice: SVG(`<rect x="10" y="12" width="40" height="40" rx="9" fill="${F('blue')}" transform="rotate(-8 30 32)"/>${SHINE(24, 22, 6, 3)}`),
  sleep: SVG(`<path d="M40 7a25 25 0 1 0 17 37A21 21 0 0 1 40 7z" fill="${F('purple')}"/><text x="46" y="24" font-family="Fredoka, sans-serif" font-weight="700" font-size="14" fill="${INK}" stroke="none">z</text>`),
});
export const icon = (name) => sheetIcon(name) || ICONS[name] || '';
// Shared gradients, injected once at the top of the page (ids must resolve to a rendered <svg>).
export const iconDefs = () => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>${Object.keys(SH).map(grad).join('')}</defs></svg>`;

// Emoji in game text → our drawn icons, so toasts and labels match the art.
const EMOJI_ICON = {
  '🚚': 'truck', '📦': 'box', '☀️': 'sun', '🌧️': 'rain', '⛅': 'cloud', '🌙': 'moon', '💡': 'bulb', '🧹': 'broom', '🐱': 'cat', '🐈': 'cat',
  '🧺': 'basket', '🛍️': 'bag', '💳': 'card', '💵': 'cash', '⭐': 'star', '🏅': 'medal', '📋': 'missions', '💌': 'mail', '💛': 'heart', '💕': 'heart',
  '🔥': 'fire', '✨': 'sparkle', '✅': 'check', '🧾': 'till', '🎁': 'gift', '🪙': 'coin', '💰': 'coin',
  '🗄️': 'shelf', '🏗️': 'build', '☕': 'mug', '🧑': 'person', '👥': 'staff', '🧮': 'calc', '👍': 'thumb', '🎉': 'party', '🎓': 'cap',
  '🛋️': 'sofa', '❔': 'question', '❓': 'question', '🍽️': 'plate', '🧽': 'sponge', '🚶': 'walk', '🔫': 'scanner', '💼': 'case', '📅': 'calendar',
  '🗓️': 'calendar', '🔒': 'lock', '📌': 'pin', '✉️': 'mail', '😴': 'sleep', '🙋': 'person', '🔨': 'hammer', '🤍': 'heart', '♥': 'heart', '❤️': 'heart',
  '🪴': 'plant', '🌷': 'flower', '🌼': 'flower', '💧': 'drop', '🏆': 'trophy', '🛒': 'cart', '🏪': 'shop', '📜': 'scroll', '👑': 'crown', '🏷️': 'tag',
  '📊': 'chart', '🏠': 'home', '🔑': 'key', '🪑': 'chair', '🫙': 'jar', '🐠': 'fish', '⏳': 'hourglass', '👉': 'point', '👆': 'point', '🧊': 'ice',
  '🎵': 'music', '🌟': 'star', '📒': 'notebook', '💸': 'cash', '🧤': 'sponge', '🧻': 'box', '👣': 'walk', '😺': 'cat', '😻': 'cat', '🤖': 'person',
};
// product emoji → the product's own drawing
let PROD_EMOJI = null, PROD_ICON = {};
export function setProductEmoji(list) { PROD_EMOJI = Object.fromEntries(list.map(p => [p.icon, p.id])); PROD_ICON = Object.fromEntries(list.map(p => [p.id, p.icon])); }
// Stand-in art for a new product until it has a painted sprite (PROD_SPR) or a drawing (PRODUCTS_ART):
// a cream packet with a coloured band and the product's emoji, so it's clearly that item, not another.
function genericPack(g, emoji) {
  const p = () => { g.beginPath(); g.roundRect(28, 18, 72, 98, 12); };
  p(); ink(g, '#fff5e1');
  g.save(); p(); g.clip(); g.fillStyle = '#9fd3bd'; g.fillRect(28, 18, 72, 20); g.restore(); p(); g.stroke();
  g.font = '44px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(emoji, 64, 78);
}
const EMOJI_RE = /\p{Extended_Pictographic}\uFE0F?/gu;
export const iconize = (html) => String(html).replace(EMOJI_RE, (e) => {
  const k = EMOJI_ICON[e] || EMOJI_ICON[e.replace('\uFE0F', '')] || EMOJI_ICON[e + '\uFE0F'];
  if (k) return `<span class="ic-inline">${icon(k)}</span>`;
  const p = PROD_EMOJI && (PROD_EMOJI[e] || PROD_EMOJI[e.replace('\uFE0F', '')]);
  if (p) return `<img class="ic-inline" src="${productURL(p)}" alt="" draggable="false">`;
  return e;
});
