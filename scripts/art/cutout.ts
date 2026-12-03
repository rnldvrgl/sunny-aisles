// Background removal for painted sprite sheets, run inside a browser page (page.evaluate): flood the light,
// colourless background from the edges (the dark outlines stop it), optionally clear checkerboard patches
// trapped inside drawings, shave the JPEG fringe, soften the cut, and list the drawings (8-connected
// components) with their boxes. Used by clean-sheets.ts and slice-sheets.ts.
// trapped: also clear flat background-toned patches inside drawings. Right for sheets with a painted
// checkerboard; wrong for a plain white background (it would punch holes in white shelves and labels).
export const PAGE_FN = async ({ url, trapped = true }: { url: string; trapped?: boolean }) => {
  const img = new Image(); img.src = url; await img.decode();
  const W = img.width, H = img.height;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  const id = g.getImageData(0, 0, W, H), d = id.data, N = W * H;
  const lum = (i: number) => (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 3;
  const chroma = (i: number) => Math.max(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]) - Math.min(d[i * 4], d[i * 4 + 1], d[i * 4 + 2]);
  const bgLike = (i: number) => chroma(i) <= 22 && lum(i) >= 168;
  const clear = new Uint8Array(N);
  // 1) flood from the edges through checker-like pixels
  const q = new Int32Array(N); let qh = 0, qt = 0;
  const push = (i: number) => { if (!clear[i] && bgLike(i)) { clear[i] = 1; q[qt++] = i; } };
  for (let x = 0; x < W; x++) { push(x); push((H - 1) * W + x); }
  for (let y = 0; y < H; y++) { push(y * W); push(y * W + W - 1); }
  while (qh < qt) { const i = q[qh++], x = i % W; if (x > 0) push(i - 1); if (x < W - 1) push(i + 1); if (i >= W) push(i - W); if (i < N - W) push(i + W); }
  // 2) trapped checker: learn the two checker greys from what step 1 removed, then clear flat patches
  //    of exactly those greys inside drawings (a mop head or a white label is textured or another tone)
  const hist = new Float64Array(256);
  for (let i = 0; i < N; i++) if (clear[i]) hist[Math.round(lum(i))]++;
  const peakA = hist.indexOf(Math.max(...hist));
  const hist2 = hist.map((v, l) => Math.abs(l - peakA) < 8 ? 0 : v);
  const peakB = hist2.indexOf(Math.max(...hist2));
  const tone = (i: number) => chroma(i) <= 12 && (Math.abs(lum(i) - peakA) <= 5 || Math.abs(lum(i) - peakB) <= 5);
  // flat: the 5x5 around it is the same tone (checker squares are big and smooth)
  const flat = (i: number) => { const x = i % W, y = (i - x) / W, l = lum(i);
    for (let dy = -2; dy <= 2; dy += 2) for (let dx = -2; dx <= 2; dx += 2) { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue; if (Math.abs(lum(ny * W + nx) - l) > 4) return false; }
    return true; };
  const cand = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (!clear[i] && tone(i) && flat(i)) cand[i] = 1;
  const seen = new Uint8Array(N);
  if (trapped) for (let s = 0; s < N; s++) {
    if (!cand[s] || seen[s]) continue;
    const comp: number[] = []; qh = qt = 0; q[qt++] = s; seen[s] = 1;
    while (qh < qt) { const i = q[qh++]; comp.push(i); const x = i % W;
      for (const n of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) if (n >= 0 && n < N && cand[n] && !seen[n]) { seen[n] = 1; q[qt++] = n; } }
    if (comp.length >= 250) for (const i of comp) clear[i] = 1;
  }
  // grow cleared patches over their soft checker-toned borders (left out of 'flat' at the edges)
  for (let pass = 0; pass < (trapped ? 3 : 0); pass++) { const add: number[] = [];
    for (let i = 0; i < N; i++) { if (clear[i] || !tone(i)) continue; const x = i % W;
      if ((x > 0 && clear[i - 1]) || (x < W - 1 && clear[i + 1]) || (i >= W && clear[i - W]) || (i < N - W && clear[i + W])) add.push(i); }
    for (const i of add) clear[i] = 1; }
  // 3) shave the light fringe the JPEG leaves around outlines (two passes, looser test)
  for (let pass = 0; pass < 2; pass++) {
    const add: number[] = [];
    for (let i = 0; i < N; i++) {
      if (clear[i]) continue;
      const x = i % W;
      const nearClear = (x > 0 && clear[i - 1]) || (x < W - 1 && clear[i + 1]) || (i >= W && clear[i - W]) || (i < N - W && clear[i + W]);
      if (nearClear && chroma(i) <= 34 && lum(i) >= 150) add.push(i);
    }
    for (const i of add) clear[i] = 1;
  }
  for (let i = 0; i < N; i++) if (clear[i]) d[i * 4 + 3] = 0;
  // soften the cut edge: opaque pixels next to cleared ones get partial alpha
  for (let i = 0; i < N; i++) {
    if (clear[i]) continue;
    const x = i % W;
    const n = (x > 0 && clear[i - 1] ? 1 : 0) + (x < W - 1 && clear[i + 1] ? 1 : 0) + (i >= W && clear[i - W] ? 1 : 0) + (i < N - W && clear[i + W] ? 1 : 0);
    if (n) d[i * 4 + 3] = n >= 3 ? 110 : n === 2 ? 170 : 220;
  }
  g.putImageData(id, 0, 0);
  // 4) drawings: 8-connected opaque components (bounding boxes and sizes)
  const lab = new Int32Array(N).fill(-1); const comps: { x0: number; y0: number; x1: number; y1: number; n: number }[] = [];
  for (let s = 0; s < N; s++) {
    if (clear[s] || lab[s] >= 0) continue;
    const k = comps.length, b = { x0: W, y0: H, x1: 0, y1: 0, n: 0 }; qh = qt = 0; q[qt++] = s; lab[s] = k;
    while (qh < qt) {
      const i = q[qh++], x = i % W, y = (i - x) / W; b.n++;
      if (x < b.x0) b.x0 = x; if (x > b.x1) b.x1 = x; if (y < b.y0) b.y0 = y; if (y > b.y1) b.y1 = y;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        const n = ny * W + nx; if (!clear[n] && lab[n] < 0) { lab[n] = k; q[qt++] = n; }
      }
    }
    comps.push(b);
  }
  return { W, H, webp: c.toDataURL('image/webp', 0.9), comps: comps.filter(b => b.n >= 60) };
};

