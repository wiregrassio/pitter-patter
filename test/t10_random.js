// 10. The two spreads: measured deviation of drop size (mm) and of the gap between drops (s) against the figures the
// page shows beside the sliders, within 5%; means within 2%. The worker's Rain alone, 5000 s at 20 drops/s.
let ok = true;
for (const [ds, gs] of [[30, 30], [50, 10], [10, 50]]) {
  T.set.wet = "on"; put("rain", 20); put("drop", 5); put("dspread", ds); put("gspread", gs);
  const shown = (id) => parseFloat($(id).nextElementSibling.textContent), R = new K.Rain({ ...K.SETTINGS, rain: 20, drop: 5, dspread: ds, gspread: gs }, 9); R.stats = {};
  for (let i = 0; i < 300000; i++) R.advance(1 / 60);
  const mean = (a) => { let m = 0; for (const x of a) m += x; return m / a.length; }, d = R.stats.d.map((x) => x * 1000), g = R.stats.gap;
  const good = Math.abs(sd(d) / shown("dspread") - 1) < 0.05 && Math.abs(sd(g) / shown("gspread") - 1) < 0.05 && Math.abs(mean(d) / 5 - 1) < 0.02 && Math.abs(mean(g) / 0.05 - 1) < 0.02; ok &&= good;
  out.push(`  size: shown ${shown("dspread")} mm, measured ${sd(d).toFixed(3)} mm (mean ${mean(d).toFixed(3)}); timing: shown ${shown("gspread")} s, measured ${sd(g).toFixed(4)} s (mean ${mean(g).toFixed(4)}) ${verdict(good)}`);
}
out.unshift(`10 spreads match what the page shows: ${verdict(ok)}`);
