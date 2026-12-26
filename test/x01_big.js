// X1. What the machine carries: row counts up to one pillar per node, under 100 drops/s of 5 mm. Run alone. Measured,
// never passed or failed. Steps and frames are counted over 6 s after 3 s to settle; one step is the worker's own
// timing, one draw is the page's time inside its draw call (the GPU's share shows only in the frames counted).
T.set.wet = "on"; put("rain", 100); put("drop", 5); const lines = [];
for (const rows of [16, 32, 128, 256, 512, 1024].filter((r) => r <= T.tank)) { put("rows", rows); await wait(3000); const a = { ...T.stat }, t0 = performance.now(); await wait(6000); const s = (performance.now() - t0) / 1000;
  lines.push(`  rows ${rows} (${rows * rows} pillars): water steps ${((T.stat.steps - a.steps) / s).toFixed(2)} /s, frames drawn ${((T.stat.draws - a.draws) / s).toFixed(2)} /s, one step ${T.stat.ms.toFixed(2)} ms, one draw ${T.stat.drawMs.toFixed(2)} ms`); }
out.push(`X1 tank ${T.tank} nodes, box ${2 * T.tank}, 100 drops/s:`, ...lines, `  headless=${/Headless/.test(navigator.userAgent)}; WebGL2 on ${T.gpu()}`);
