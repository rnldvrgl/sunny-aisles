// Step 2 of the sprite pipeline. Usage: node tools/build-atlas.mjs <sliceOutDir> <projectRoot>
// NAMES maps the slicer's box numbers (see overlay.png) to the names the game uses.
// boxes.json (from slice.mjs) + names -> public/art/sheet.png + public/sheet.js
import fs from 'node:fs';
const [DIR, PROJ] = process.argv.slice(2);
const boxes = JSON.parse(fs.readFileSync(`${DIR}/boxes.json`, 'utf8'));
const NAMES = {
  0: 'boy_front', 1: 'boy_3q', 2: 'boy_side', 3: 'boy_back', 4: 'boy_walk1', 5: 'boy_walk2', 6: 'boy_carry1', 7: 'boy_carry2',
  8: 'girl_scan', 9: 'girl_wave', 10: 'girl_mop',
  11: 'cust_grandma', 12: 'cust_beanie', 13: 'cust_mum', 14: 'cust_kid', 15: 'cust_office', 16: 'cust_raincoat',
  17: 'staff_janitor', 18: 'staff_porter', 19: 'staff_stocker', 20: 'staff_buyer', 21: 'staff_opener', 22: 'staff_bagger', 23: 'staff_courier',
  24: 'p_sack', 25: 'p_flourbag', 26: 'p_can', 27: 'p_coffee', 28: 'p_oil', 29: 'p_honey', 30: 'p_pretzel', 31: 'p_peanuts', 32: 'p_lolly', 33: 'p_choc', 34: 'p_soda', 35: 'p_candy', 36: 'p_bubbletea',
  37: 'cat_sit', 38: 'cat_sit_side', 39: 'cat_walk', 40: 'cat_pounce', 41: 'cat_leap', 42: 'cat_nap',
  43: 'p_milk', 44: 'p_carrot', 45: 'p_cheese', 46: 'p_eggs', 47: 'p_apple', 48: 'p_banana', 49: 'p_tomato', 50: 'p_baguette', 51: 'p_bagel', 52: 'p_icecream', 53: 'p_pizza', 54: 'p_dumplings',
  55: 'note_1000', 56: 'note_500', 57: 'note_200', 58: 'o_cloud', 59: 'f_shelf', 60: 'f_shelf_full', 61: 'f_candy', 62: 'f_fridge', 63: 'f_dairy', 64: 'f_produce', 65: 'f_freezer',
  66: 'note_100', 67: 'note_50', 68: 'coin_20', 69: 'coin_10', 70: 'coin_5', 71: 'coin_stack',
  72: 'o_truck', 73: 'o_bike', 74: 'o_bench', 75: 'o_lamp', 76: 'o_tree', 77: 'o_planter', 78: 'o_sunrain',
  79: 'i_till', 80: 'i_truck', 81: 'i_boy', 82: 'i_girl', 83: 'i_notebook', 84: 'i_bulb', 85: 'i_hammer', 86: 'i_missions', 87: 'i_mail', 88: 'i_cat', 89: 'i_basket',
  90: 'x_basket', 91: 'x_cart', 92: 'x_bag', 93: 'x_box', 94: 'x_pallet', 95: 'x_boxes', 96: 'f_till', 97: 'x_scanner', 98: 'x_clean',
  99: 'i_card', 100: 'i_cash', 101: 'i_heart', 102: 'i_fire', 103: 'i_medal', 104: 'i_check', 105: 'i_gift', 106: 'i_music', 107: 'i_sound', 108: 'i_calendar', 109: 'i_trophy',
};
if (boxes.length !== 110) throw new Error('expected 110 boxes, got ' + boxes.length);
const SPR = {}; for (const [i, n] of Object.entries(NAMES)) SPR[n] = boxes[i];
fs.mkdirSync(`${PROJ}/public/art`, { recursive: true });
fs.copyFileSync(`${DIR}/keyed.png`, `${PROJ}/public/art/sheet.png`);
const rows = Object.entries(SPR).map(([n, b]) => `  ${n}: [${b.join(', ')}],`).join('\n');
fs.writeFileSync(`${PROJ}/public/sheet.js`, `// The painted sprite sheet (public/art/sheet.png, background removed) and where each sprite sits on it.
// Regenerate the boxes with the slicer if the sheet changes; names are what the game asks for.
export const SPR = {
${rows}
};
const SRC = 'art/sheet.png';
let img = null;
export const sheetReady = new Promise((res) => {
  const im = new Image();
  im.onload = () => { img = im; res(true); };
  im.onerror = () => res(false);          // the game falls back to its drawn art
  im.src = SRC;
});
export const hasSpr = (name) => !!(img && SPR[name]);
const cache = new Map();
// A canvas holding one sprite (optionally mirrored), with a little padding.
export function sprCanvas(name, mirror = false) {
  const k = name + (mirror ? '|m' : '');
  if (cache.has(k)) return cache.get(k);
  const b = SPR[name]; if (!img || !b) return null;
  const [x, y, w, h] = b, P = 2, c = document.createElement('canvas');
  c.width = w + P * 2; c.height = h + P * 2;
  const g = c.getContext('2d');
  if (mirror) { g.translate(c.width, 0); g.scale(-1, 1); }
  g.drawImage(img, x, y, w, h, P, P, w, h);
  cache.set(k, c);
  return c;
}
const urls = new Map();
export function sprURL(name) {
  if (!urls.has(name)) { const c = sprCanvas(name); if (!c) return ''; urls.set(name, c.toDataURL()); }
  return urls.get(name);
}
`);
// contact sheet for checking facing directions
fs.writeFileSync(`${DIR}/names.json`, JSON.stringify(SPR));
console.log('sprites', Object.keys(SPR).length);
