// 5. Bounce 1, viscosity 0, 10 s: energy within 0.1%; volume drift against the volume one 5 mm drop displaces at its
// deepest. Then a 2 s decay time constant for 2 s: energy at e^-2. The solver alone; energy is summed here, from the
// field, by this check's own transform.
const W = solver(), sum = (a) => { let s = 0; for (const x of a) s += x; return s; };
W.tune(9.81, 0, 1, 0.04, 0, 1 / 60); W.hit(0.3, 0.62, REF.drop.p, REF.drop.s);
const e0 = energy(W.a, W.phi), v0 = sum(cut(W.a)); let dent = 0;
for (let i = 0; i < 600; i++) { W.step(); W.wall(); if (i < 30) { let s = 0; for (const x of cut(W.a)) if (x < 0) s -= x; dent = Math.max(dent, s); } }
const e = energy(W.a, W.phi) / e0, v = Math.abs(sum(cut(W.a)) - v0) / dent;
W.tune(9.81, 2, 1, 0.04, 0, 1 / 60); W.still(); W.hit(0.3, 0.62, REF.drop.p, REF.drop.s); const u0 = energy(W.a, W.phi); for (let i = 0; i < 120; i++) { W.step(); W.wall(); } const kept = energy(W.a, W.phi) / u0, want = Math.exp(-2);
out.push(`  damping, time constant 2 s, after 2 s: energy ${kept.toFixed(6)} of the start, expected e^-2 = ${want.toFixed(6)} (height falls to 1/e) ${verdict(Math.abs(kept / want - 1) < 1e-3)}`);
out.push(`5 bounce 1, no viscosity, 10 s: ${verdict(Math.abs(e - 1) < 1e-3 && v < 1e-6)}`, `  energy kept ${e.toFixed(8)}`, `  volume drift ${v.toExponential(2)} of the drop's dent`);
