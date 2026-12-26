// The world around the water: rain, fingers, and sleep. Everything here chooses hits; none of it is in the solver, and
// the solver does not know what a raindrop or a finger is. No DOM: this text runs in a Web Worker, below the solver.
const RHO = 1000, SIGMA = 0.072, NU = 1e-6, DEPTH = 0.04;  // water: kg/m^3, N/m, m^2/s; and how deep it is, m
const EARTH = 9.8, STEP = 1 / 60;                          // m/s^2 at stiffness 100%; seconds per step
const FINGER = 0.025, DIMPLE = 0.003, EASE = 0.08;         // a press: its width (m), how far it pushes still water down (m), and the time it takes to bear down or let go (s)
// rain drops/s; drop mm; dspread and gspread: spread of drop size and of the gap between drops, % of the mean; stiff % of Earth's gravity; damp decay time constant in s (0: none); wall bounce 0..1; calm: no rain whatever the rate.
const SETTINGS = { rain: 0, drop: 5, dspread: 30, gspread: 30, stiff: 100, damp: 5, wall: 0.5, calm: false };

function terminal(d) { return Math.max(0.1, 9.65 - 10.3 * Math.exp(-600 * d)); }      // m/s for a drop of diameter d in m, in Earth's air
function drop(d, v, g) {                                   // a drop's momentum, and the width the impact spreads it over: half the crater radius its energy can dig
  const m = RHO * Math.PI * d * d * d / 6, b = Math.PI * SIGMA, r2 = (Math.sqrt(b * b + Math.PI * RHO * g * m * v * v / 2) - b) / (Math.PI * RHO * g / 2);
  return [m * v, Math.sqrt(r2) / 2];
}
function mulberry(seed) {                                  // one seeded stream for every random quantity, so a run can be repeated
  let s = seed >>> 0;
  return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

class Rain {
  constructor(set, seed = 1) { this.set = set; this.stats = null; this.reseed(seed); }
  reseed(seed) { this.seed = seed; this.rand = mulberry(seed); this.due = null; this.rate = 0; this.hits = []; }
  // One rule for randomness: a Gaussian around the mean, redrawn if it lands more than 2 standard deviations out.
  // spread is the standard deviation as a percent of the mean, at most 50, so nothing goes negative and the mean is exact.
  gauss() { return Math.sqrt(-2 * Math.log(1 - this.rand())) * Math.cos(2 * Math.PI * this.rand()); }
  draw(mean, spread, tag) {
    let g; do g = this.gauss(); while (g > 2 || g < -2);
    const v = mean * (1 + spread / 100 * g); if (this.stats) (this.stats[tag] ||= []).push(v); return v;
  }
  // A drop is a sphere of water falling at its own terminal velocity.
  fall(d, x, y) { const [p, s] = drop(d, terminal(d), EARTH * this.set.stiff / 100); this.hits.push([x, y, p, s]); }
  advance(dt) {                                            // one step: leaves hits as (x, y, momentum, width)
    const set = this.set, rate = set.calm ? 0 : set.rain; this.hits.length = 0;
    if (!rate) { this.due = null; return; }
    if (this.due === null || rate !== this.rate) { this.due = this.rand() / rate; this.rate = rate; }
    for (this.due -= dt; this.due <= 0; this.due += this.draw(1 / rate, set.gspread, "gap")) this.fall(this.draw(set.drop / 1000, set.dspread, "d"), this.rand(), this.rand());
  }
}

class World {
  constructor(seed = 1) {
    this.set = { ...SETTINGS }; this.water = solver(); this.rain = new Rain(this.set, seed);
    this.presses = new Map(); this.steps = 0; this.readAt = -9; this.rows = 0; this.quiet = 0; this.configure({});
  }
  configure(s) { const set = this.set; Object.assign(set, s); this.quiet = 0; this.water.tune(EARTH * set.stiff / 100, set.damp, set.wall, DEPTH, NU, STEP); }
  // A press is a force, not a shape: each step it takes force x time off phi under the finger, exactly as a raindrop's
  // kick does once. Held still, the water settles into a dimple DIMPLE deep; dragged, it leaves a wake; let go, the
  // dimple springs back and rings out. The force scales with stiffness so the dimple is the same depth on any water.
  press(id, x, y) { const p = this.presses.get(id); if (p) { p.x = x; p.y = y; p.on = true; } else this.presses.set(id, { x, y, lev: 0, on: true }); this.quiet = 0; }
  lift(id) { const p = this.presses.get(id); if (p) p.on = false; }
  reset(seed = this.rain.seed) { this.presses.clear(); this.rain.reseed(seed); this.water.still(); this.quiet = 0; this.readAt = -9; }
  still() { this.water.still(); this.quiet = 0; }
  // 0 each finger takes its push off phi   1 each drop landing takes its kick off phi   2 every mode advances exactly, with damping   3 the walls
  step() {
    const w = this.water, R = this.rain, force = RHO * EARTH * this.set.stiff / 100 * DIMPLE * 2 * Math.PI * FINGER * FINGER; R.advance(STEP);
    for (const [id, p] of this.presses) {
      p.lev += ((p.on ? 1 : 0) - p.lev) * (1 - Math.exp(-STEP / EASE));
      if (!p.on && p.lev < 0.01) { this.presses.delete(id); continue; }
      w.hit(p.x, p.y, force * p.lev * STEP, FINGER);
    }
    for (const h of R.hits) w.hit(h[0], h[1], h[2], Math.max(h[3], 1 / w.nodes));      // never narrower than one node: widened, momentum kept
    w.step(); w.wall(); this.steps++;
  }
  // Heights above sea level in metres, at rows x rows: the mean of the last two steps, which removes the flicker of
  // ripples too fast for the frame rate. Their difference is each pillar's vertical velocity, in m/s.
  // Also decides whether anything is still happening.
  read(rows) {
    const N = rows * rows;
    if (this.rows !== rows) { this.rows = rows; this.cur = new Float32Array(N); this.prev = new Float32Array(N); this.readAt = -9; }
    const pair = this.steps - this.readAt === 1; if (this.steps !== this.readAt) [this.cur, this.prev] = [this.prev, this.cur];
    const c = this.cur, p = this.prev, loud = this.water.read(rows), h = new Float32Array(N), v = new Float32Array(N), rate = 1 / STEP;
    c.set(this.water.heights.subarray(0, N));
    if (pair) for (let k = 0; k < N; k++) { h[k] = 0.5 * (c[k] + p[k]); v[k] = (c[k] - p[k]) * rate; } else h.set(c);
    this.readAt = this.steps;
    const busy = (this.set.rain > 0 && !this.set.calm) || this.presses.size > 0, was = this.quiet;
    this.quiet = busy ? 0 : loud === 0 ? 240 : loud > 2e-7 ? 0 : Math.min(240, this.quiet + 1);      // flat water sleeps at once
    if (this.quiet === 240 && was < 240) this.water.still();      // under 0.2 micrometres for 4 s: call it still
    return { h, v, rows, active: this.quiet < 240, steps: this.steps };
  }
}

if (typeof WorkerGlobalScope !== "undefined" && self instanceof WorkerGlobalScope) {
  const world = new World(1);
  const on = {
    set: (m) => world.configure(m.set),
    still: () => world.still(),
    reset: (m) => world.reset(m.seed),
    press: (m) => world.press(m.id, m.x, m.y),
    lift: (m) => world.lift(m.id),
    step: (m) => {                                         // advance n steps (0: only look) and answer with a reading
      const t0 = performance.now(); for (let i = 0; i < m.n; i++) world.step();
      const t1 = performance.now(), f = world.read(m.rows); f.t = "frame"; f.id = m.id; f.n = m.n; f.ms = m.n ? (t1 - t0) / m.n : 0;
      self.postMessage(f, [f.h.buffer, f.v.buffer]);
    },
  };
  /*HOOK*/
  self.onmessage = (e) => on[e.data.t](e.data);
}
