// S2. The solver alone, with no page: one drop of the oracle's own momentum and width at (0.3, 0.62), driven straight
// through the module's exports, 1 s and 2 s, bounce 0, 0.5, 1: within 1% rms of the oracle's fields.
let ok = true; const W = solver();
for (const e of [0, 0.5, 1]) {
  W.tune(9.81, 0, e, 0.04, 1e-6, 1 / 60); W.still(); W.hit(0.3, 0.62, REF.drop.p, REF.drop.s);
  for (const s of [1, 2]) { for (let i = 0; i < 60; i++) { W.step(); W.wall(); } const ref = f32(REF.t2[`${e}_${s}`]), err = rmsd(cut(W.a), ref) / rms(ref); ok &&= err < 0.01; out.push(`  bounce ${e}, ${s} s: rms error ${pct(err, 6)} of the oracle's field`); }
}
out.unshift(`S2 the solver alone, one drop, full field within 1% rms: ${verdict(ok)}`);
