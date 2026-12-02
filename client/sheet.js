// The painted sprite sheets (public/art/*.webp) and where each sprite sits on them: [x, y, w, h, sheet, scale].
// The sheets are made from art-src/raw/*.jpg by scripts/art/clean-sheets.ts, which also rewrites these boxes.
// A sprite's size in the shop is its height × scale (in the old 1376-px sheet units), so art can change resolution.
export const SPR = {
  boy_carry2: [1746, 52, 188, 361, 0, 0.4931],
  girl_scan: [1947, 62, 268, 348, 0, 0.4943],
  girl_wave: [2221, 42, 240, 365, 0, 0.4685],
  cust_grandma: [65, 477, 254, 335, 0, 0.4955],
  cust_beanie: [332, 478, 130, 335, 0, 0.4925],
  cust_mum: [506, 485, 149, 328, 0, 0.497],
  cust_kid: [694, 539, 129, 274, 0, 0.4964],
  cust_office: [861, 475, 170, 337, 0, 0.4955],
  cust_raincoat: [1058, 486, 159, 326, 0, 0.4816],
  p_pretzel: [1974, 820, 91, 106, 0, 0.4906],
  p_peanuts: [2091, 818, 76, 108, 0, 0.4907],
  p_lolly: [2198, 820, 91, 107, 0, 0.486],
  p_choc: [2300, 818, 85, 110, 0, 0.4909],
  p_soda: [2416, 820, 64, 106, 0, 0.4906],
  p_candy: [2502, 826, 107, 98, 0, 0.4796],
  p_bubbletea: [2640, 803, 63, 128, 0, 0.4844],
  cat_walk: [420, 895, 201, 153, 0, 0.4967],
  cat_pounce: [624, 880, 158, 178, 0, 0.4888],
  cat_leap: [819, 857, 241, 194, 0, 0.4897],
  p_milk: [1336, 944, 78, 118, 0, 0.5],
  p_carrot: [1897, 953, 98, 101, 0, 0.4851],
  p_cheese: [1441, 962, 79, 86, 0, 0.4884],
  p_eggs: [1536, 972, 110, 75, 0, 0.4933],
  p_apple: [1660, 958, 86, 93, 0, 0.4839],
  p_banana: [1767, 957, 105, 97, 0, 0.4845],
  p_tomato: [2009, 959, 93, 92, 0, 0.4891],
  p_baguette: [2119, 948, 102, 117, 0, 0.4957],
  p_bagel: [2235, 960, 100, 91, 0, 0.5055],
  p_icecream: [2355, 960, 91, 93, 0, 0.4946],
  p_pizza: [2462, 953, 129, 106, 0, 0.5],
  p_dumplings: [2603, 959, 116, 97, 0, 0.4845],
  o_cloud: [2493, 1099, 118, 67, 0, 0.4925],
  f_shelf: [76, 1109, 160, 221, 0, 0.4977],
  f_fridge: [635, 1109, 132, 216, 0, 0.4954],
  f_dairy: [794, 1109, 134, 216, 0, 0.4954],
  coin_stack: [1774, 1209, 57, 51, 0, 0.5098],
  o_lamp: [2316, 1092, 39, 160, 0, 0.4875],
  o_sunrain: [2612, 1087, 105, 164, 0, 0.4939],
  x_bag: [399, 1356, 118, 150, 0, 0.5],
  x_box: [542, 1365, 133, 140, 0, 0.4929],
  x_pallet: [689, 1399, 164, 107, 0, 0.4953],
  x_boxes: [872, 1352, 92, 147, 0, 0.4966],
  f_till: [987, 1340, 157, 169, 0, 0.4911],
  x_clean: [1308, 1326, 169, 181, 0, 0.4917],
  i_music: [2285, 1413, 97, 94, 0, 0.5106],
  i_sound: [2396, 1413, 99, 94, 0, 0.5106],
  i_calendar: [2507, 1412, 99, 96, 0, 0.5],
  // the shopkeepers: four views each (art/chars.webp) and actions (art/actions.webp)
  boy_front: [106, 54, 303, 696, 1, 0.2558],
  boy_3q: [878, 53, 298, 699, 1, 0.2561],
  boy_side: [1537, 53, 289, 696, 1, 0.2558],
  boy_back: [2353, 55, 299, 688, 1, 0.2558],
  girl_front: [109, 855, 298, 639, 1, 0.256],
  girl_3q: [899, 855, 279, 641, 1, 0.2568],
  girl_side: [1550, 854, 239, 640, 1, 0.2556],
  girl_back: [2368, 855, 296, 637, 1, 0.256],
  boy_walk1: [93, 65, 305, 638, 2, 0.254],
  boy_walk2: [561, 66, 298, 628, 2, 0.254],
  boy_carry1: [1023, 65, 313, 641, 2, 0.2528],
  boy_scan: [1442, 65, 309, 640, 2, 0.2532],
  boy_wave: [1905, 63, 331, 643, 2, 0.2536],
  girl_mop: [2259, 83, 411, 649, 2, 0.2545],
  girl_walk1: [91, 870, 332, 616, 2, 0.2556],
  girl_walk2: [551, 870, 331, 613, 2, 0.256],
  girl_carry1: [1016, 875, 337, 612, 2, 0.2556],
  girl_scan2: [1421, 872, 366, 615, 2, 0.256],
  girl_wave2: [1918, 878, 313, 610, 2, 0.2556],
  girl_mop2: [2302, 874, 377, 619, 2, 0.256],
  // more sheets (cats, props, icons, extras)
  cat_sit: [149, 61, 365, 441, 4, 0.1859],
  cat_sit_side: [775, 55, 446, 470, 4, 0.1702],
  cat_nap: [2251, 168, 393, 294, 4, 0.1905],
  p_sack: [104, 540, 226, 258, 4, 0.2132],
  p_flourbag: [530, 539, 209, 260, 4, 0.2115],
  p_can: [975, 539, 186, 254, 4, 0.2008],
  p_can_green: [1361, 539, 156, 241, 4, 0.4979],
  p_coffee: [1764, 539, 143, 243, 4, 0.2181],
  p_oil: [2154, 517, 112, 275, 4, 0.2255],
  p_honey: [2494, 547, 184, 233, 4, 0.2189],
  x_basket: [88, 103, 356, 331, 5, 0.2266],
  x_basket_full: [524, 83, 358, 351, 5, 0.4986],
  x_cart: [965, 64, 357, 392, 5, 0.2092],
  x_cart_full: [1409, 63, 357, 393, 5, 0.4987],
  x_scanner: [1870, 92, 319, 361, 5, 0.1939],
  x_broom: [2263, 33, 181, 408, 5, 0.5],
  x_bucket: [2503, 248, 178, 187, 5, 0.4973],
  note_1000: [78, 518, 389, 211, 5, 0.1943],
  note_500: [531, 518, 391, 211, 5, 0.1943],
  note_200: [987, 518, 391, 211, 5, 0.1943],
  note_100: [1441, 518, 389, 211, 5, 0.1706],
  note_50: [1895, 518, 390, 211, 5, 0.1706],
  coin_pile: [2354, 508, 331, 233, 5, 0.5021],
  o_suncloud: [2279, 784, 420, 270, 5, 0.5074],
  o_truck: [68, 805, 403, 270, 5, 0.226],
  o_bike: [538, 828, 373, 244, 5, 0.1804],
  o_bench: [987, 849, 374, 214, 5, 0.1916],
  o_tree: [1435, 778, 245, 300, 5, 0.25],
  o_planter: [1739, 872, 388, 200, 5, 0.185],
  i_till: [70, 99, 296, 293, 6, 0.1638],
  i_truck: [406, 99, 295, 293, 6, 0.1638],
  i_boy: [740, 99, 295, 293, 6, 0.1638],
  i_girl: [1074, 99, 296, 293, 6, 0.1638],
  i_notebook: [1408, 99, 296, 293, 6, 0.1638],
  i_hammer: [1742, 99, 295, 293, 6, 0.1638],
  i_missions: [2075, 99, 296, 293, 6, 0.1638],
  i_mail: [2410, 99, 297, 293, 6, 0.1638],
  i_box: [70, 486, 296, 293, 6, 0.4983],
  i_rain: [406, 486, 295, 293, 6, 0.4983],
  i_bulb: [741, 486, 294, 293, 6, 0.1638],
  i_broom: [1074, 486, 296, 293, 6, 0.4983],
  i_cat: [1408, 486, 296, 293, 6, 0.1638],
  i_basket: [1741, 486, 296, 293, 6, 0.1638],
  i_bag: [2075, 486, 296, 293, 6, 0.4983],
  i_card: [2410, 486, 296, 293, 6, 0.1638],
  i_cash: [70, 871, 296, 293, 6, 0.1638],
  i_heart: [406, 871, 294, 293, 6, 0.1638],
  i_fire: [740, 871, 295, 293, 6, 0.1638],
  i_sparkle: [1074, 871, 296, 293, 6, 0.5017],
  i_medal: [1409, 871, 294, 293, 6, 0.1638],
  i_check: [1742, 871, 295, 293, 6, 0.1638],
  i_gift: [2075, 871, 296, 293, 6, 0.1638],
  i_trophy: [2410, 871, 296, 293, 6, 0.1638],
  p_pasta: [89, 815, 263, 304, 7, 0.5033],
  p_popcorn: [392, 817, 219, 299, 7, 0.4983],
  p_cracker: [638, 821, 268, 293, 7, 0.4983],
  p_cookie: [933, 822, 232, 294, 7, 0.5034],
  p_juice: [1214, 820, 185, 295, 7, 0.5017],
  p_fizz: [1435, 815, 124, 302, 7, 0.5033],
  p_butter: [1590, 860, 292, 214, 7, 0.5],
  p_avocado: [1904, 847, 208, 242, 7, 0.4959],
  p_bread: [2139, 861, 270, 215, 7, 0.5023],
  p_croissant: [2435, 862, 256, 212, 7, 0.5],
  coin_5: [89, 1166, 350, 328, 7, 0.061],
  coin_1: [497, 1179, 315, 302, 7, 0.5033],
  coin_025: [869, 1210, 248, 241, 7, 0.5021],
  // shop fixtures (art/fixtures.webp), used as build-catalogue pictures
  f_shelf_empty: [90, 45, 359, 512, 8, 0.5],
  f_shelf_full: [543, 44, 380, 510, 8, 0.502],
  f_candy: [1015, 45, 356, 512, 8, 0.502],
  f_cooler: [1459, 46, 308, 508, 8, 0.5],
  f_produce: [1871, 46, 356, 509, 8, 0.5029],
  f_bread: [2311, 41, 366, 515, 8, 0.5029],
  f_vending: [592, 900, 354, 588, 8, 0.5017],
  f_checkout: [1019, 987, 504, 502, 8, 0.504],
  f_freezer: [72, 1049, 472, 439, 8, 0.5011],
  f_register: [1816, 1096, 357, 393, 8, 0.5038],
  f_boxes: [2268, 1042, 414, 445, 8, 0.4989],
  f_terminal: [1589, 1228, 182, 260, 8, 0.5038],
  // staff (art/staff.webp) and extras (extra2.webp)
  staff_cashier: [232, 77, 417, 662, 3, 0.2598],
  staff_janitor: [886, 66, 480, 666, 3, 0.2582],
  staff_porter: [1586, 66, 300, 675, 3, 0.2548],
  staff_stocker: [2240, 72, 343, 668, 3, 0.2575],
  staff_buyer: [222, 804, 364, 677, 3, 0.2541],
  staff_opener: [884, 805, 378, 676, 3, 0.2544],
  staff_bagger: [1550, 804, 378, 678, 3, 0.2537],
  staff_courier: [2205, 792, 322, 688, 3, 0.25],
  boy_mop: [295, 102, 882, 1349, 9, 0.1415],
  coin_20: [1634, 384, 830, 814, 9, 0.4939],
};
const SRCS = ["art/sheet.webp","art/chars.webp","art/actions.webp","art/staff.webp","art/cats.webp","art/props.webp","art/icons.webp","art/extras.webp","art/fixtures.webp","art/extra2.webp"];
const imgs = [];
// The game waits for the sheets before it starts, but never for long: on a slow or stalled connection it
// starts after SHEET_WAIT ms with its drawn art, and the sheets keep loading and are used once they arrive.
const SHEET_WAIT = 8000;
export const sheetReady = Promise.race([
  Promise.all(SRCS.map((src, i) => new Promise((res) => {
    const im = new Image();
    im.onload = () => { imgs[i] = im; res(true); };
    im.onerror = () => res(false);          // the game falls back to its drawn art
    im.src = src;
  }))),
  new Promise((res) => setTimeout(() => res(false), SHEET_WAIT)),
]);
// Sprites drawn in code, in the painted style, for things the sheets don't have (or got wrong).
// name → [width, height, scale, draw(g, w, h)]; they behave like sheet sprites everywhere.
const INK = '#4a2c22';
// A slightly tilted coin like the painted ones: an edge underneath, a ring, a centre, a shine and the value.
function drawCoin(g, W, H, ring, ringEdge, centre, text, textCol) {
  const cx = W / 2, cy = H * 0.46, rx = W * 0.46, ry = H * 0.42, depth = H * 0.07, lw = W * 0.022;
  g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = lw;
  const ell = (y, sx, sy) => { g.beginPath(); g.ellipse(cx, y, rx * sx, ry * sy, 0, 0, Math.PI * 2); };
  g.fillStyle = ringEdge; ell(cy + depth, 1, 1); g.fill(); g.stroke();
  g.fillRect(cx - rx, cy, rx * 2, depth);
  g.beginPath(); g.moveTo(cx - rx, cy); g.lineTo(cx - rx, cy + depth); g.moveTo(cx + rx, cy); g.lineTo(cx + rx, cy + depth); g.stroke();
  g.fillStyle = ring; ell(cy, 1, 1); g.fill(); g.stroke();
  g.lineWidth = lw * 0.6; ell(cy, 0.9, 0.9); g.stroke();
  g.fillStyle = centre; ell(cy, 0.62, 0.62); g.fill(); g.lineWidth = lw * 0.8; g.stroke();
  g.save(); ell(cy, 1, 1); g.clip();                       // a soft diagonal shine
  g.fillStyle = 'rgba(255,255,255,.28)'; g.beginPath(); g.moveTo(cx - rx * 0.2, cy - ry); g.lineTo(cx + rx * 0.25, cy - ry); g.lineTo(cx - rx * 0.35, cy + ry); g.lineTo(cx - rx * 0.8, cy + ry); g.fill();
  g.restore();
  g.font = `700 ${Math.round(H * 0.3)}px Fredoka, Nunito, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.lineWidth = lw * 0.9; g.strokeStyle = INK; g.strokeText(text, cx, cy + H * 0.02); g.fillStyle = textCol; g.fillText(text, cx, cy + H * 0.02);
}
const DRAWN = {
  // ₱10: silver ring, gold centre (the ₱20 on the sheet is the other way round, so they're easy to tell apart)
  coin_10: [316, 300, 0.5, (g, w, h) => drawCoin(g, w, h, '#d9dde3', '#a9afb8', '#f2cf6c', '₱10', '#a8740f')],
};
// how much a sprite is scaled to match the main sheet's size
export const sprScale = (name) => (DRAWN[name] ? DRAWN[name][2] : SPR[name] && SPR[name][5]) || 1;
export const hasSpr = (name) => !!(DRAWN[name] || (SPR[name] && imgs[SPR[name][4] || 0]));
const cache = new Map();
// A canvas holding one sprite (optionally mirrored), with a little padding.
export function sprCanvas(name, mirror = false) {
  const k = name + (mirror ? '|m' : '');
  if (cache.has(k)) return cache.get(k);
  if (DRAWN[name]) {
    const [w, h, , draw] = DRAWN[name], c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); if (mirror) { g.translate(w, 0); g.scale(-1, 1); }
    draw(g, w, h); cache.set(k, c); return c;
  }
  const b = SPR[name]; const im = b && imgs[b[4] || 0]; if (!im) return null;
  const [x, y, w, h] = b, P = 2, c = document.createElement('canvas');
  c.width = w + P * 2; c.height = h + P * 2;
  const g = c.getContext('2d');
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(im, x, y, w, h, P, P, w, h);
  cache.set(k, c);
  return c;
}
const urls = new Map();
export function sprURL(name) {
  if (!urls.has(name)) { const c = sprCanvas(name); if (!c) return ''; urls.set(name, c.toDataURL()); }
  return urls.get(name);
}
