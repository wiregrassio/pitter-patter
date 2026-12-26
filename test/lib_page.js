// For checks that drive the page. T is the test hook; K is the worker's own text, instantiated here for its rain.
const K = T.glue();
const flush = async () => { T.pause(true); await T.run(0); };
const shot = async (name) => { await raf(); await raf(); await raf(); await fetch("/", { method: "POST", body: name + "|" + T.png() }); };
