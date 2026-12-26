// 20. Pictures into test/out/, for the owner's eye: one 5 mm drop, then steady rain, at the default 32 rows; rain at
// 16 and 64; and rain with the cap at 10 mm. Two single steps before each shot, so velocity (and so colour) exists.
await flush(); const fresh = () => T.send({ t: "reset", seed: 3 });
fresh(); T.send({ t: "drop", d: 0.005, x: 0.5, y: 0.5 }); let at = 0; for (const [n, name] of [[12, "0.2"], [36, "0.6"], [72, "1.2"]]) { await T.run(n - at); at = n; await T.run(1); await T.run(1); await shot("drop-" + name + "s"); }
T.set.wet = "on"; put("rain", 20); fresh(); await T.run(240); await T.run(1); await T.run(1); await shot("rain-32");
for (const rows of [16, 64]) { put("rows", rows); await T.run(2); await T.run(1); await T.run(1); await shot("rain-" + rows); }
put("rows", 32); put("cap", 10); fresh(); await T.run(240); await T.run(1); await T.run(1); await shot("cap-10mm");
out.push("20 look: pictures written");
