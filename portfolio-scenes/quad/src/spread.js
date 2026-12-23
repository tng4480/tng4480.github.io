// Start-up work in slices, so the chapter already on screen keeps its frames.
// Browsers slow a hidden tab's timers to one a second, and nobody is watching it: no pauses there.
const next = () => document.hidden ? null : new Promise(resolve => setTimeout(resolve, 0));
const BUDGET = 6;
let since = 0;
// Give the browser a turn, but only once this slice is used up.
export async function pause() { if (performance.now() - since < BUDGET) return; await next(); since = performance.now(); }
export async function rest() { await next(); since = performance.now(); }
// Run a builder written as steps; returns what the builder returns.
export async function spread(steps) { for (;;) { const s = steps.next(); if (s.done) return s.value; await pause(); } }
// Submit every program these objects need under this scene's lights, a few at a time, then wait for the driver to
// link them in parallel. Drawing before that would hold the thread until each one is done.
export async function compile(r, ...passes) {
  const waits = [];
  for (const [root, cam, scene = root] of passes) {
    await submit(r, root, cam, scene, waits);
  }
  await Promise.all(waits);
}
async function submit(r, root, cam, scene, waits) {
  const seen = new Set(), list = [];
  root.traverse(o => { if (!o.isMesh || Array.isArray(o.material)) return; const k = o.material.uuid + (o.isInstancedMesh ? 'i' : ''); if (!seen.has(k)) { seen.add(k); list.push(o); } });
  for (const o of list) { const one = o.children.length ? Object.assign(o.clone(false), { material: o.material }) : o; waits.push(r.compileAsync(one, cam, scene)); await pause(); }
}
