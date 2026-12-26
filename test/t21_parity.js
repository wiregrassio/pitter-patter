// 21. Runs unchanged on the prototype's page and on the product's. Two scenes with a fixed seed; for each, what the
// picture was handed for every pillar: its height in mm, its height on screen, its tone. The runner compares the two.
T.pause(true); await T.run(0); const scenes = {}, tones = () => T.tones ? T.tones() : tv;
const take = async (name) => { await T.run(1); await T.run(1); await raf(); await raf(); await raf(); scenes[name] = { drawn: Array.from(T.drawn()), tones: Array.from(tones()), ph: Array.from(T.heights ? T.heights() : ph) }; };
T.send({ t: "reset", seed: 3 }); T.send({ t: "drop", d: 0.005, x: 0.5, y: 0.5 }); await T.run(36); await take("one drop, 0.6 s, 32 rows");
T.set.wet = "on"; put("rain", 20); T.send({ t: "reset", seed: 3 }); await T.run(240); await take("rain 20 /s, 4 s, 32 rows");
put("rows", 64); await T.run(2); await take("rain 20 /s, 64 rows");
out.push(JSON.stringify(scenes));
