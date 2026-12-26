// Test build only, placed inside the worker's message table: two doors the shipped worker does not have.
// drop: one drop of a given diameter (m) at a given place, landing before the next step.   dump: the whole field.
on.drop = (m) => { const w = world.water, [p, s] = drop(m.d, terminal(m.d), EARTH * world.set.stiff / 100); w.hit(m.x, m.y, p, Math.max(s, 1 / w.nodes)); world.quiet = 0; };
on.dump = (m) => { const w = world.water; self.postMessage({ t: "dump", id: m.id, a: w.a.slice(), phi: w.phi.slice(), steps: world.steps }); };
