// Example of adding more sliced sheets to public/sheet.js after the first atlas (names per sheet, in slicer order).
// Add the sliced sheets 49, 50 (top), 53, 54, 55 to public/sheet.js (run from the project root).
import fs from 'node:fs';
const SP = process.argv[2];
const f = 'public/sheet.js'; let s = fs.readFileSync(f, 'utf8');
const old = JSON.parse(fs.readFileSync(`${SP}/sheet46/names.json`, 'utf8'));
const K = 178 / 346;                                  // character art -> main sheet size
const SHEETS = [
  { n: 49, file: 'staff.png', names: ['staff_cashier', 'staff_janitor', 'staff_porter', 'staff_stocker', 'staff_buyer', 'staff_opener', 'staff_bagger', 'staff_courier'], scale: K },
  { n: 50, file: 'cats.png', names: [null, 'cat_sit', 'cat_sit_side', 'cat_nap', 'p_sack', 'p_flourbag', 'p_can', 'p_can_green', 'p_coffee', 'p_oil', 'p_honey'], scale: null },
  { n: 53, file: 'props.png', names: ['x_basket', 'x_basket_full', 'x_cart', 'x_cart_full', 'x_scanner', 'x_broom', 'x_bucket', 'note_1000', 'note_500', 'note_200', 'note_100', 'note_50', 'coin_pile', null, null, null, 'o_suncloud', 'o_truck', 'o_bike', 'o_bench', 'o_tree', 'o_planter'] },
  { n: 54, file: 'icons.png', names: ['i_till', 'i_truck', 'i_boy', 'i_girl', 'i_notebook', 'i_hammer', 'i_missions', 'i_mail', 'i_box', 'i_rain', 'i_bulb', 'i_broom', 'i_cat', 'i_basket', 'i_bag', 'i_card', 'i_cash', 'i_heart', 'i_fire', 'i_sparkle', 'i_medal', 'i_check', 'i_gift', 'i_trophy'] },
  { n: 55, file: 'extras.png', names: [null, null, null, null, null, null, null, 'p_pasta', 'p_popcorn', 'p_cracker', 'p_cookie', 'p_juice', 'p_fizz', 'p_butter', 'p_avocado', 'p_bread', 'p_croissant', 'coin_5', 'coin_1', 'coin_025'] },
];
const srcs = ['art/sheet.png', 'art/chars.png', 'art/actions.png'];
const rows = [];
for (const sh of SHEETS) {
  const boxes = JSON.parse(fs.readFileSync(`${SP}/s${sh.n}/boxes.json`, 'utf8'));
  if (boxes.length < sh.names.length) throw new Error(`sheet ${sh.n}: ${boxes.length} boxes`);
  fs.copyFileSync(`${SP}/s${sh.n}/keyed.png`, `public/art/${sh.file}`);
  const idx = srcs.push('art/' + sh.file) - 1;
  sh.names.forEach((name, i) => {
    if (!name) return;
    const b = boxes[i];
    // cats keep the size they had; characters share one scale; products/icons/money are fitted anyway
    let k = sh.scale ?? (old[name] ? old[name][3] / b[3] : 1);
    s = s.replace(new RegExp(`\\n  ${name}: \\[[^\\]]*\\],`), '');          // the newer drawing wins
    rows.push(`  ${name}: [${b.join(', ')}, ${idx}, ${+k.toFixed(4)}],`);
  });
}
s = s.replace(/\n};\nconst SRCS = \[[^\]]*\];/, `\n  // more sheets (art/staff.png, cats.png, props.png, icons.png, extras.png)\n${rows.join('\n')}\n};\nconst SRCS = ${JSON.stringify(srcs).replace(/,/g, ', ')};`);
if (!s.includes('art/extras.png')) throw new Error('SRCS not replaced');
fs.writeFileSync(f, s);
console.log('added', rows.length, 'sprites from', SHEETS.length, 'sheets');
