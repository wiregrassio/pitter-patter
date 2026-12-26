// 12. 60 fps at 32 and at 64 rows; 128 rows is measured and reported, not held to 60 with 100 drops/s of 5 mm.
// Run alone. Steps and frames are counted over 8 s after 3 s to settle; one step is the worker's own timing of a
// step (rain, hits, modes, walls), one draw is the page's time inside its draw call, both smoothed over about 20.
T.set.wet = "on"; put("rain", 100); put("drop", 5); const lines = []; let ok = true;
for (const rows of [32, 64, 128]) { put("rows", rows); await wait(3000); const a = { ...T.stat }, t0 = performance.now(); await wait(8000); const s = (performance.now() - t0) / 1000, st = (T.stat.steps - a.steps) / s, dr = (T.stat.draws - a.draws) / s; if (rows <= 64) ok &&= st > 59 && dr > 59;
  lines.push(`  rows ${rows}: water steps ${st.toFixed(2)} /s, frames drawn ${dr.toFixed(2)} /s, one step ${T.stat.ms.toFixed(2)} ms, one draw ${T.stat.drawMs.toFixed(2)} ms`); }
out.push(`12 60 fps, 100 drops/s: ${verdict(ok)}`, ...lines, `  headless=${/Headless/.test(navigator.userAgent)}; ${T.gpu ? "WebGL2 on " + T.gpu() : "the prototype's page: Canvas 2D, JavaScript solver"}`);
