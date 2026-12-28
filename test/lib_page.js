// For checks that drive the page. T is the test hook; K is the worker's own text, instantiated here for its rain.
const K = T.glue();
const flush = async () => { T.pause(true); await T.run(0); };
const shot = async (name) => { await raf(); await raf(); await raf(); await fetch("/", { method: "POST", body: name + "|" + T.png() }); };
// The checks start from their own settings and still water, whatever the page opens with: no rain, 32 rows, a 50 mm cap,
// scale 10, full colour. A check that wants rain or other settings says so itself.
T.set.wet = "off"; for (const [k, v] of [["rows", 32], ["cap", 50], ["scale", 10], ["tint", 100]]) put(k, v);
T.send({ t: "still" }); await wait(300);
