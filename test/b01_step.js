// B1. Step time, the solver alone on an empty document, run with nothing beside it. One 5 mm drop in the default
// water. Chrome's clock is coarse (0.1 ms), so steps are timed ten at a time: 40 blocks of ten whole steps (modes,
// then walls) after 50 steps to warm up, then 40 blocks of ten with the modes alone. Figures are per step.
const W = solver(); W.tune(9.8, 5, 0.5, 0.04, 1e-6, 1 / 60); W.hit(0.3, 0.62, 5.98e-4, 0.012);
const stats = (a) => { a.sort((x, y) => x - y); const n = a.length; return `median ${a[n >> 1].toFixed(2)} ms, mean ${(a.reduce((s, x) => s + x, 0) / n).toFixed(2)}, fastest block ${a[0].toFixed(2)}, slowest ${a[n - 1].toFixed(2)}`; };
const blocks = (one) => { const t = []; for (let b = 0; b < 40; b++) { const t0 = performance.now(); for (let i = 0; i < 10; i++) one(); t.push((performance.now() - t0) / 10); } return t; };
for (let i = 0; i < 50; i++) { W.step(); W.wall(); }
const whole = blocks(() => { W.step(); W.wall(); }), modes = blocks(() => W.step());
out.push(`B1 step time, solver alone, ${W.box} x ${W.box} box, per step over 40 blocks of 10:`, `  whole step: ${stats(whole)}`, `  modes alone: ${stats(modes)}`, `  field still finite: ${finite(W.a)}`);
