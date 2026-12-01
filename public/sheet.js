// The painted sprite sheet (public/art/sheet.png, background removed) and where each sprite sits on it.
// Regenerate the boxes with the slicer if the sheet changes; names are what the game asks for.
export const SPR = {
  boy_front: [45, 26, 78, 179],
  boy_3q: [157, 25, 74, 182],
  boy_side: [261, 25, 73, 181],
  boy_back: [367, 29, 80, 175],
  boy_walk1: [531, 29, 87, 171],
  boy_walk2: [643, 29, 89, 170],
  boy_carry1: [763, 29, 88, 173],
  boy_carry2: [874, 29, 81, 178],
  girl_scan: [980, 34, 115, 172],
  girl_wave: [1117, 33, 99, 171],
  girl_mop: [1230, 33, 109, 175],
  cust_grandma: [37, 239, 113, 166],
  cust_beanie: [164, 241, 63, 165],
  cust_mum: [250, 243, 74, 163],
  cust_kid: [343, 269, 63, 136],
  cust_office: [425, 238, 85, 167],
  cust_raincoat: [524, 248, 78, 157],
  staff_janitor: [658, 222, 115, 164],
  staff_porter: [774, 222, 75, 165],
  staff_stocker: [871, 224, 80, 163],
  staff_buyer: [963, 224, 83, 163],
  staff_opener: [1053, 224, 86, 163],
  staff_bagger: [1159, 224, 75, 163],
  staff_courier: [1251, 222, 76, 165],
  p_sack: [656, 406, 49, 55],
  p_flourbag: [713, 407, 46, 55],
  p_can: [770, 409, 34, 51],
  p_coffee: [822, 408, 32, 53],
  p_oil: [873, 402, 26, 62],
  p_honey: [918, 410, 42, 51],
  p_pretzel: [975, 409, 46, 52],
  p_peanuts: [1034, 408, 35, 53],
  p_lolly: [1087, 409, 34, 52],
  p_choc: [1137, 408, 42, 54],
  p_soda: [1194, 409, 32, 52],
  p_candy: [1237, 412, 52, 47],
  p_bubbletea: [1304, 402, 32, 62],
  cat_sit: [35, 441, 68, 82],
  cat_sit_side: [111, 442, 88, 80],
  cat_walk: [208, 446, 99, 76],
  cat_pounce: [308, 439, 79, 87],
  cat_leap: [405, 428, 119, 95],
  cat_nap: [539, 465, 75, 56],
  p_milk: [660, 470, 39, 59],
  p_carrot: [937, 475, 48, 49],
  p_cheese: [712, 480, 40, 42],
  p_eggs: [760, 484, 52, 37],
  p_apple: [820, 478, 43, 45],
  p_banana: [873, 477, 52, 47],
  p_tomato: [993, 478, 46, 45],
  p_baguette: [1047, 472, 51, 58],
  p_bagel: [1105, 478, 49, 46],
  p_icecream: [1164, 478, 45, 46],
  p_pizza: [1217, 475, 63, 53],
  p_dumplings: [1286, 478, 57, 47],
  note_1000: [662, 553, 72, 41],
  note_500: [739, 553, 72, 41],
  note_200: [815, 553, 72, 41],
  o_cloud: [1232, 547, 58, 33],
  f_shelf: [37, 552, 79, 110],
  f_shelf_full: [129, 552, 83, 108],
  f_candy: [224, 552, 78, 108],
  f_fridge: [313, 552, 67, 107],
  f_dairy: [392, 552, 67, 107],
  f_produce: [478, 551, 78, 108],
  f_freezer: [568, 559, 67, 95],
  note_100: [648, 599, 57, 36],
  note_50: [709, 599, 56, 36],
  coin_20: [771, 600, 31, 30],
  coin_10: [810, 603, 26, 25],
  coin_5: [845, 605, 23, 20],
  coin_stack: [877, 601, 27, 26],
  o_truck: [915, 562, 88, 61],
  o_bike: [1010, 577, 64, 44],
  o_bench: [1079, 581, 63, 41],
  o_lamp: [1145, 544, 19, 78],
  o_tree: [1168, 547, 55, 75],
  o_planter: [1224, 586, 63, 37],
  o_sunrain: [1291, 541, 51, 81],
  i_till: [740, 649, 49, 48],
  i_truck: [795, 649, 50, 48],
  i_boy: [851, 649, 49, 48],
  i_girl: [906, 649, 50, 48],
  i_notebook: [962, 649, 49, 48],
  i_bulb: [1018, 649, 49, 48],
  i_hammer: [1073, 649, 49, 48],
  i_missions: [1129, 649, 49, 48],
  i_mail: [1184, 649, 49, 48],
  i_cat: [1239, 649, 49, 48],
  i_basket: [1294, 649, 49, 48],
  x_basket: [37, 673, 74, 75],
  x_cart: [113, 668, 74, 82],
  x_bag: [196, 674, 60, 75],
  x_box: [267, 679, 67, 69],
  x_pallet: [340, 695, 82, 53],
  x_boxes: [431, 672, 46, 73],
  f_till: [488, 667, 77, 83],
  x_scanner: [575, 675, 61, 70],
  x_clean: [645, 660, 85, 89],
  i_card: [740, 702, 49, 48],
  i_cash: [795, 702, 50, 48],
  i_heart: [851, 702, 49, 48],
  i_fire: [906, 702, 50, 48],
  i_medal: [962, 702, 49, 48],
  i_check: [1017, 702, 50, 48],
  i_gift: [1073, 702, 49, 48],
  i_music: [1129, 702, 49, 48],
  i_sound: [1184, 702, 49, 48],
  i_calendar: [1239, 702, 49, 48],
  i_trophy: [1294, 702, 49, 48],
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
