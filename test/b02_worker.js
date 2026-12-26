// B2. Step time inside the page's worker, run with nothing beside it, to separate two things check 12 mixes: what a
// step costs, and what pacing does to it. Rain at 100 drops/s of 5 mm. First 5 batches of 120 steps back to back (the
// worker never idles), then 240 single steps asked for one per frame at 60 a second, as the page itself does.
T.set.wet = "on"; put("rain", 100); put("drop", 5); await flush(); await T.run(60);
const batch = []; for (let i = 0; i < 5; i++) batch.push((await T.run(120)).ms);
const paced = []; for (let i = 0; i < 240; i++) { await raf(); paced.push((await T.run(1)).ms); }
T.set.wet = "off"; put("rain", 100); await T.run(1); const dry = []; for (let i = 0; i < 5; i++) dry.push((await T.run(120)).ms);
const mean = (a) => a.reduce((s, x) => s + x, 0) / a.length, med = (a) => a.slice().sort((x, y) => x - y)[a.length >> 1];
out.push("B2 step time in the worker:", `  back to back, rain 100 /s: ${batch.map((x) => x.toFixed(2)).join(", ")} ms per step over 120 steps each`,
  `  back to back, no rain: ${dry.map((x) => x.toFixed(2)).join(", ")} ms`, `  one per frame, rain 100 /s: median ${med(paced).toFixed(2)} ms, mean ${mean(paced).toFixed(2)} over 240 steps (0.1 ms clock)`);
