# Art sources

`raw/` holds the painted sheets as they come from the image generator: 2752×1536 JPEGs with a
checkerboard painted where the background should be see-through. They are not in git (about 22 MB).

To rebuild the game's sheets after changing one:

```
node scripts/art/clean-sheets.ts          # every sheet
node scripts/art/clean-sheets.ts chars    # just raw/chars.jpg
```

This removes the checkerboard, writes `client/public/art/<name>.webp`, and updates the sprite boxes in
`client/sheet.js` (a sprite keeps its size in the shop). Keep each drawing in roughly the same spot on
the sheet when making a new version, so its box can be found again. New poses or views need a new
entry in `SPR` (sheet.js) and in `SPR_SETS` (render3d.js).
