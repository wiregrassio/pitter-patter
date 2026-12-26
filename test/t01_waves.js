// 1. Frequency of single waves: within 0.1% of the oracle at Earth gravity, and of the dispersion formula at other
// gravities and depths (written out here, apart from the solver). One box mode each, no viscosity, walls off.
// The solver alone: no page.
let ok = true; const W = solver(), theory = (k, d, g) => Math.sqrt((g * k + 0.072 / 1000 * k ** 3) * Math.tanh(k * d));
const measure = (m, depth, g) => {
  const dt = 1 / 960, cs = new Float64Array(M), c = [];
  W.tune(g, 0, 1, depth, 0, dt); W.still();
  for (let i = 0; i < M; i++) cs[i] = Math.cos(Math.PI * m * ((i + 0.5) / N));
  for (let j = 0; j < M; j++) W.a.set(cs, j * M);
  const amp = () => { let s = 0; for (let i = 0; i < M; i++) s += W.a[5 * M + i] * cs[i]; return s; };
  c.push(amp()); for (let s = 0; s < 64; s++) { W.step(); c.push(amp()); }
  let num = 0, den = 0; for (let j = 1; j < c.length - 1; j++) { num += c[j] * (c[j + 1] + c[j - 1]); den += 2 * c[j] * c[j]; }
  return Math.acos(num / den) / dt;
};
for (const w of REF.waves) { const om = measure(w.m, 0.04, 9.81), err = om / w.omega - 1; ok &&= Math.abs(err) < 1e-3; out.push(`  Earth, 40 mm deep, ${w.cm.toFixed(2)} cm: ${(om / 2 / Math.PI).toFixed(4)} Hz, oracle ${(w.omega / 2 / Math.PI).toFixed(4)} Hz, error ${pct(err, 5)}`); }
for (const [g, d] of [[1.6, 0.04], [25, 0.04], [9.8, 0.005], [9.8, 0.1]]) for (const m of [40, 4]) { const om = measure(m, d, g), th = theory(Math.PI * m, d, g), err = om / th - 1; ok &&= Math.abs(err) < 1e-3; out.push(`  g ${g}, ${d * 1000} mm deep, ${(200 / m).toFixed(0)} cm: ${(om / 2 / Math.PI).toFixed(4)} Hz, formula ${(th / 2 / Math.PI).toFixed(4)} Hz, error ${pct(err, 5)}`); }
out.unshift(`1 wave frequency within 0.1%: ${verdict(ok)}`);
