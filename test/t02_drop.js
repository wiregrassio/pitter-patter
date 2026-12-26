// 2. One 5 mm drop at (0.3, 0.62) through the live worker, 1 s and 2 s, bounce 0, 0.5, 1: within 1% rms of the oracle's fields.
let ok = true; await flush();
for (const e of [0, 0.5, 1]) {
  T.send({ t: "set", set: { stiff: 9.81 / 9.8 * 100, damp: 0, wall: e } }); T.send({ t: "reset", seed: 1 }); T.send({ t: "drop", d: 0.005, x: 0.3, y: 0.62 });
  for (const s of [1, 2]) { await T.run(60); const d = await T.dump(), ref = f32(REF.t2[`${e}_${s}`]), err = rmsd(cut(d.a), ref) / rms(ref); ok &&= err < 0.01; out.push(`  bounce ${e}, ${s} s: rms error ${pct(err, 6)} of the oracle's field`); }
}
out.unshift(`2 one drop, full field within 1% rms: ${verdict(ok)}`);
