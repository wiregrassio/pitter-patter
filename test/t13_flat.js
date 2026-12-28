// 13. With the rain off and the water stilled: flat at sea level; no steps and no redraws when still.
await wait(1500); const s0 = { ...T.stat }; let lo = Infinity, hi = -Infinity; for (const x of T.drawn()) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
await wait(3000); const ok = lo === T.set.cap && hi === T.set.cap && T.stat.draws === s0.draws && T.stat.steps === s0.steps;
out.push(`13 flat and asleep with the rain off: ${verdict(ok)}`, `  pillars ${lo} to ${hi} mm (sea level ${T.set.cap} mm)`, `  draws since opening ${s0.draws}, steps ${s0.steps}; over the next 3 s: ${T.stat.draws - s0.draws} draws, ${T.stat.steps - s0.steps} steps`);
