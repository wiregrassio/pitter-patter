// B3. Draw time with the GPU's share in it, run with nothing beside it. Check 12 times the page's side of a draw, which
// ends when the commands are handed over. Here each draw is followed by reading one pixel back, which cannot return
// until the GPU has finished the frame, so the figure is the whole cost. 20 /s rain after 4 s; 200 draws per row count,
// timed in blocks of 20 because the clock is coarse.
T.set.wet = "on"; put("rain", 20); await flush(); T.send({ t: "reset", seed: 3 }); out.push("B3 draw time, page and GPU together, per draw over 10 blocks of 20:");
for (const rows of [32, 64, 128]) {
  put("rows", rows); await T.run(240); await T.run(1); await raf(); await raf(); for (let i = 0; i < 20; i++) T.finish();
  const t = []; for (let b = 0; b < 10; b++) { const t0 = performance.now(); for (let i = 0; i < 20; i++) T.finish(); t.push((performance.now() - t0) / 20); } t.sort((x, y) => x - y);
  out.push(`  rows ${rows}: median ${t[5].toFixed(2)} ms, fastest block ${t[0].toFixed(2)}, slowest ${t[9].toFixed(2)}`);
}
out.push(`  WebGL2 on ${T.gpu()}`);
