// Performance overlay, shown only with ?debug in the URL.
// fps and frame interval (average and worst over the last half second), CPU time spent in our frame code,
// three.js draw calls / triangles for the last frame (shadow passes included), GPU resources and entities.
const PANEL_CSS = 'position:fixed;left:50%;top:max(4px,env(safe-area-inset-top));transform:translateX(-50%);z-index:9999;' +
  'pointer-events:none;font:11px/1.35 ui-monospace,Consolas,monospace;color:#fffdf8;background:rgba(40,28,22,.78);' +
  'padding:4px 8px;border-radius:8px;white-space:pre;text-align:left';
const UPDATE_MS = 500;

export function createDebugOverlay() {
  const el = document.createElement('div');
  el.id = 'debug-overlay';
  el.style.cssText = PANEL_CSS;
  document.body.append(el);
  let span = 0, frames = 0, worst = 0, work = 0;

  return {
    // intervalMs: time since the previous frame; workMs: time our frame code took.
    frame(intervalMs, workMs, world, state) {
      frames++; span += intervalMs; work += workMs;
      worst = Math.max(worst, intervalMs);
      if (span < UPDATE_MS) return;
      const r = world?.renderer?.info;
      let objects = 0;
      world?.scene?.traverse(() => objects++);
      const ents = state ? `cust ${state.customers.length} · players ${Object.keys(state.players).length} · fix ${state.fixtures.length + state.decor.length} · staff ${Object.keys(state.staff).length}` : '';
      el.textContent = [
        `${(frames * 1000 / span).toFixed(0)} fps · ${(span / frames).toFixed(1)} ms avg · ${worst.toFixed(1)} worst · cpu ${(work / frames).toFixed(1)} ms`,
        r ? `draws ${r.render.calls} · tris ${(r.render.triangles / 1000).toFixed(1)}k · tex ${r.memory.textures} · geo ${r.memory.geometries} · obj ${objects} · dpr ${world.renderer.getPixelRatio()}` : 'no renderer',
        ents,
      ].filter(Boolean).join('\n');
      span = 0; frames = 0; worst = 0; work = 0;
    },
  };
}
