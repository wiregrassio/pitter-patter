// The page: controls, the worker that owns the water, and the pillars. Nothing here can write into the physics: the
// page sends settings and gets back heights above sea level, already averaged down to rows.
// Everything is drawn in millimetres at the tank's own scale (1000 mm across), with one exception: wave heights are
// multiplied by `scale` first, because real ripples are fractions of a millimetre. A pillar stands
//   cap + scale x wave   tall, where cap is `max displacement`: the drawn wave is held to within cap either side of
// sea level, so a deep trough flattens on the floor and a high crest flattens at twice cap. The cut is in the picture
// only; the water underneath is always 40 mm deep and never clipped.
// Brightness shows that same capped displacement from sea level, so it is capped too.
// Colour shows vertical velocity, like a Doppler shift: rising water is blue shifted, falling water red shifted.

/* ---------- settings ---------- */
const DEFAULTS = {
  rows: Math.min(32, TANK), wall: 0.5,
  rain: 2, wet: "off", drop: 5, dspread: 30, gspread: 30,
  stiff: 100, damp: 5, cap: 50,
  scale: 10, shimmer: 100, tint: 100, line: 6, gap: 20, theme: "dark",
};
const UNIT = { stiff: "%", rain: " /s", drop: " mm", cap: " mm", scale: " x", shimmer: "%", tint: "%", line: "% pitch", gap: "% pitch" };
const PHYSICAL = ["rain", "drop", "dspread", "gspread", "stiff", "damp", "wall"];      // what the worker is told; the rest is picture
const $ = (id) => document.getElementById(id), root = document.documentElement;
const stage = $("stage"), canvas = $("c"), gpu = renderer(canvas);
const set = { ...DEFAULTS }, KNOBS = Object.keys(DEFAULTS).filter((k) => typeof DEFAULTS[k] === "number");
const STEPS = { rows: Array.from({ length: Math.log2(TANK) - 3 }, (_, i) => 16 << i), rain: [0.25, 0.5, 1, 2, 5, 10, 20, 50, 100], damp: [0, 50, 20, 10, 5, 2, 1, 0.5] };      // damping climbs from none to a 0.5 s decay
$("rows").max = STEPS.rows.length - 1;                    // up to one pillar per node
const toSlider = (k, v) => STEPS[k] ? STEPS[k].reduce((b, x, i, a) => Math.abs(x - v) < Math.abs(a[b] - v) ? i : b, 0) : v, fromSlider = (k) => STEPS[k] ? STEPS[k][+$(k).value] : +$(k).value;
const REV = "1", hash = new URLSearchParams(location.hash.slice(1)), q = hash.get("rev") === REV ? hash : new URLSearchParams();      // addresses from another revision are ignored
for (const k of KNOBS) if (q.has(k) && Number.isFinite(+q.get(k))) { $(k).value = toSlider(k, +q.get(k)); set[k] = fromSlider(k); }
if (["dark", "light"].includes(q.get("theme"))) set.theme = q.get("theme");
if (["on", "off"].includes(q.get("wet"))) set.wet = q.get("wet");

/* ---------- the water, in its worker ---------- */
const CORE = $("core").textContent, worker = new Worker(URL.createObjectURL(new Blob([CORE], { type: "text/javascript" })));
const still = matchMedia("(prefers-reduced-motion: reduce)");
const physical = () => { const o = { calm: still.matches }; for (const k of PHYSICAL) o[k] = set[k]; if (set.wet !== "on") o.rain = 0; return o; };      // the rain switch keeps the rate and stops the drops
const stat = { steps: 0, draws: 0, ms: 0, drawMs: 0 };
let loop, cam, view = null, latest = null, drawn = null, busy = 0, awake = false, stale = true, repaint = true, paused = false, dead = false, acc = 0, nextId = 1;
const waiting = new Map();
// One way to fail: stop the water, stop drawing, and say why once.
function fail(why) { if (dead) return; dead = true; worker.terminate(); canvas.remove(); $("read").textContent = "stopped: " + why; console.error("pitter-patter stopped: " + why); }
worker.onmessage = (e) => {
  const m = e.data;
  if (m.t === "frame") { busy--; latest = m; awake = m.active; stat.steps += m.n; if (m.n) stat.ms += (m.ms - stat.ms) * 0.05; }
  const w = waiting.get(m.id); if (w) { waiting.delete(m.id); w(m); }
  loop.wake();
};
worker.onerror = (e) => fail("worker: " + e.message);
const call = (m) => new Promise((done) => { m.id = nextId++; waiting.set(m.id, done); if (m.t === "step") busy++; worker.postMessage(m); });
const tell = (m) => { worker.postMessage(m); poke(); };
const poke = () => { awake = true; stale = true; loop.wake(); };

/* ---------- pillars ---------- */
const EXT = 126, PAD = 6, MM = EXT / 1000;                 // drawing units across the tank, and per millimetre
const TOP = 200, WARM = [255, 158, 61], COOL = [61, 165, 255], TINTS = 8, SWIFT = 300;      // the view's ceiling in mm; the colours of falling and rising water; tint steps each way; the drawn speed in mm/s that gives full colour (colour up to 100% is its strength, past 100% it lowers this speed)
const BASE = 0.35;                                         // brightness of water at sea level (0 dark, 1 bright); it reaches full dark or bright at the cap
let VH = 320, up, pal, ph, tv;
function frameView() {                                     // the view holds the floor and a fixed ceiling, and nothing can be drawn outside them
  const H = TOP * MM, pts = [];
  for (const x of [-PAD, EXT + PAD]) for (const y of [-PAD, EXT + PAD]) pts.push([x, y, 0]);
  pts.push([0, 0, H], [0, EXT, H], [EXT, 0, H]);
  cam = camera(Math.PI / 4, 0.5, 388 / ((EXT + 2 * PAD) * Math.SQRT2));
  const ys = pts.map((a) => cam.to(...a)[1]);
  VH = Math.max(...ys) - Math.min(...ys) + 12;
  cam.centre(pts, 200, VH / 2); up = cam.rise;
}
// A square with rounded corners on the floor, as a ring of points, each quarter turn cut into `cuts` pieces.
function ring(x0, y0, x1, y1, r, cuts) {
  const out = [];
  [[x1 - r, y1 - r], [x0 + r, y1 - r], [x0 + r, y0 + r], [x1 - r, y0 + r]].forEach(([cx, cy], c) => { for (let i = 0; i <= cuts; i++) { const t = (c + i / cuts) * Math.PI / 2; out.push([cx + r * Math.cos(t), cy + r * Math.sin(t)]); } });
  return out;
}
// The ring as the eye sees it, split where it is widest: its upper and lower halves, each running left to right.
function halves(pts) {
  const at = pts.map((p) => cam.to(p[0], p[1], 0)), n = at.length; let l = 0, r = 0;
  at.forEach((p, i) => { if (p[0] < at[l][0]) l = i; if (p[0] > at[r][0]) r = i; });
  const walk = (a, z) => { const out = []; for (let i = a; ; i = (i + 1) % n) { out.push(at[i]); if (i === z) return out; } };
  const a = walk(l, r), z = walk(r, l).reverse(), mean = (c) => c.reduce((s, p) => s + p[1], 0) / c.length;
  return mean(a) < mean(z) ? [a, z] : [z, a];
}
// One pillar per block of nodes, standing on the floor. A pillar is one footprint slid up the screen, so its outline is
// worked out once. They are drawn from the back, a diagonal at a time: pillars on one diagonal never cover each other.
function layout() {
  frameView();
  const N = set.rows, cell = EXT / N, places = new Float32Array(4 * N * N); ph = new Float32Array(N * N); tv = new Uint16Array(N * N); drawn = new Float32Array(N * N);
  for (let d = 0, n = 0; d <= 2 * (N - 1); d++) for (let i = Math.max(0, d - N + 1); i <= Math.min(d, N - 1); i++, n++) { const j = d - i, p = cam.to(i * cell, j * cell, 0); places.set([p[0], p[1], i, j], 4 * n); }
  // The footprint: a rounded square inside its cell, and a second ring a little inside it whose near half is the
  // crease of the pillar's lid. Small pillars get fewer cuts per corner; nothing that small shows the difference.
  const f = cell * (1 - set.gap / 100), o = (cell - f) / 2, r = f * 0.236, b = f * 0.082, cuts = N > 64 ? 3 : N > 32 ? 5 : 8, c0 = cam.to(0, 0, 0), rel = (a) => a.map((p) => [p[0] - c0[0], p[1] - c0[1]]);
  const [top, bot] = halves(ring(o, o, o + f, o + f, r, cuts)), [, near] = halves(ring(o + b, o + b, o + f - b, o + f - b, r - b, cuts));
  gpu.shape({ top: rel(top), bot: rel(bot), crease: rel(near) }, places, N, [[0, 0], [EXT, 0], [EXT, EXT], [0, EXT]].map((p) => cam.to(p[0], p[1], 0)));
  resize();
}
// Each pillar's height in mm, with its displacement capped, and its brightness and colour. Brightness follows
// displacement from sea level along an S curve centred on 0: shimmer is its steepness (alpha), so a small ripple near
// sea level changes the tone more than the same change at a peak, where the curve has flattened. At shimmer 0 the curve
// is a straight line. Colour follows vertical velocity, which is a quarter cycle away from height: the rising face of a
// wave is cool (blue) and the falling face warm (amber), so the way a ring is travelling can be read. Velocity is not
// capped: a pillar flattened at the cap still shows the true colour of the water moving under it.
function sample() {
  const N = set.rows, cap = set.cap, gain = 1000 * set.scale, alpha = set.shimmer / 100 * 6, norm = alpha > 0.01 ? 1 / Math.tanh(alpha) : 0, scale = MM * up, { h, v } = view, swift = gain / SWIFT * Math.max(1, set.tint / 100), turn = 1 / Math.tanh(2);
  let sum = 0;
  for (let k = 0; k < N * N; k++) {
    const wave = gain * h[k], held = wave > cap ? cap : wave < -cap ? -cap : wave, tall = cap + held;      // the drawn displacement, capped both ways
    drawn[k] = tall; ph[k] = tall * scale; sum += wave + v[k];
    const x = held / cap, c = norm ? Math.tanh(alpha * x) * norm : x;
    const y = swift * v[k], tint = Math.round(TINTS * Math.tanh(2 * (y > 1 ? 1 : y < -1 ? -1 : y)) * turn) + TINTS;
    tv[k] = tint * 65 + Math.round(64 * (BASE + (c > 0 ? 1 - BASE : BASE) * c));
  }
  return Number.isFinite(sum);                             // one bad number anywhere poisons the sum
}
function colours() {
  root.dataset.theme = set.theme;
  const s = getComputedStyle(root); pal = Object.fromEntries(["plate", "hi", "edge", "mid", "lo"].map((k) => [k, s.getPropertyValue("--" + k).trim()]));
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), a = rgb(pal.mid), b = rgb(pal.hi), ramp = [];
  // 17 tints by 65 tones: grey in the middle row, cooler for rising water, warmer for falling
  for (let t = -TINTS; t <= TINTS; t++) { const hue = t > 0 ? COOL : WARM, m = Math.abs(t) / TINTS * Math.min(1, set.tint / 100); for (let i = 0; i <= 64; i++) ramp.push(...a.map((v, k) => { const g = v + (b[k] - v) * i / 64; return Math.round(g + (hue[k] - g) * m); }), 255); }
  gpu.ramp(new Uint8Array(ramp));
}
function draw() {
  const t0 = performance.now(), css = canvas.clientWidth / 400, pitch = EXT / set.rows * cam.scale;
  if (!sample()) return fail("the water returned a number that is not finite");
  gpu.paint({ ph, tv, pal, viewHeight: VH, thin: Math.max(0.8 / css, 0.1), thick: Math.max(set.line / 100 * pitch, 0.35 / css), lids: pitch * 1.414 * css > 9 });
  stat.draws++; stat.drawMs += (performance.now() - t0 - stat.drawMs) * 0.05;
}
function resize() {
  const v = $("view"), w = Math.max(200, Math.min(v.clientWidth - 16, (v.clientHeight - 16) * 400 / VH)), t = w * VH / 400;
  stage.style.width = w + "px"; stage.style.height = t + "px";
  const d = Math.min(devicePixelRatio || 1, 4096 / w, 4096 / t);
  canvas.width = Math.round(w * d); canvas.height = Math.round(t * d); repaint = true; loop?.wake();
}

/* ---------- controls ---------- */
// The water has two settings, stiffness and damping, and one for the picture: max displacement. The page shows the
// output, not the simulation.
function show() {
  // Stiffness is gravity, as a percent of Earth's. Damping is the time for a wave to fall to 1/e.
  // The two spreads are shown as what they come to: the standard deviation of drop size in mm and of the gap between
  // drops in seconds. Each is held as a share of its mean (0 to 50%, so nothing can go negative), and the cut at 2
  // deviations leaves 0.88 of the nominal figure, which is the number shown.
  const sizeSd = 0.88 * set.dspread / 100 * set.drop, gapSd = set.wet === "on" ? 0.88 * set.gspread / 100 / set.rain : 0;
  const said = { dspread: `${sizeSd.toFixed(2)} mm`, gspread: set.wet === "on" ? `${gapSd >= 0.1 ? gapSd.toFixed(2) : gapSd.toPrecision(2)} s` : "no rain", damp: set.damp ? set.damp + " s" : "none" };
  for (const k of KNOBS) { $(k).value = toSlider(k, set[k]); $(k).nextElementSibling.textContent = said[k] ?? set[k] + (UNIT[k] || ""); }
  $("theme").textContent = set.theme === "light" ? "dark" : "light";
  $("wet").textContent = "rain: " + set.wet; $("wet").setAttribute("aria-pressed", set.wet === "on");
}
const save = () => history.replaceState(null, "", "#" + new URLSearchParams({ rev: REV, ...set }));
const changed = () => { show(); save(); tell({ t: "set", set: physical() }); repaint = true; };
const LAID = new Set(["rows", "gap"]);
for (const k of KNOBS) $(k).addEventListener("input", () => { set[k] = fromSlider(k); if (LAID.has(k)) layout(); if (k === "tint") colours(); changed(); });
$("theme").onclick = () => { set.theme = set.theme === "light" ? "dark" : "light"; colours(); changed(); };
$("wet").onclick = () => { set.wet = set.wet === "on" ? "off" : "on"; changed(); };
$("calm").onclick = () => tell({ t: "still" });
const newSeed = () => hash.has("seed") && Number.isFinite(+hash.get("seed")) ? +hash.get("seed") : (Date.now() & 0xffffff) + 1;
$("reset").onclick = () => { Object.assign(set, DEFAULTS); colours(); layout(); tell({ t: "reset", seed: newSeed() }); changed(); };
still.addEventListener("change", changed);
// Press and hold the water to push it down under the finger, drag to move the push, let go to release it. Every pointer
// is its own finger, so several can press at once on a touch screen. A press that began on the water is followed
// wherever it goes, so the window listens for its moves and its end.
const held = new Set(), clamp01 = (v) => v < 0 ? 0 : v > 1 ? 1 : v;
const spot = (e) => { const r = stage.getBoundingClientRect(), w = cam.from((e.clientX - r.left) / r.width * 400, (e.clientY - r.top) / r.height * VH, set.cap * MM); return [w[0] / EXT, w[1] / EXT]; };
stage.addEventListener("pointerdown", (e) => {
  const [x, y] = spot(e); if (x < 0 || x > 1 || y < 0 || y > 1) return;
  e.preventDefault(); held.add(e.pointerId); tell({ t: "press", id: e.pointerId, x, y });
});
addEventListener("pointermove", (e) => { if (held.has(e.pointerId)) { const [x, y] = spot(e); tell({ t: "press", id: e.pointerId, x: clamp01(x), y: clamp01(y) }); } });
for (const end of ["pointerup", "pointercancel"]) addEventListener(end, (e) => { if (held.delete(e.pointerId)) tell({ t: "lift", id: e.pointerId }); });
stage.addEventListener("contextmenu", (e) => e.preventDefault());

/* ---------- the frame ---------- */
// The frame loop runs only while there is something to do: frame() says whether it wants another, and wake() starts
// it again. The browser calls no frames in a hidden tab, so a hidden page takes no steps.
function ticker(frame) {
  let pending = 0, last = 0;
  const tick = (now) => { pending = 0; const dt = last ? (now - last) / 1000 : 0; last = now; if (frame(dt)) pending = requestAnimationFrame(tick); else last = 0; };
  return { wake() { if (!pending && !dead) pending = requestAnimationFrame(tick); } };
}
// The water steps 60 times a second of real time, one step per request, at most two requests in flight. When the worker
// says nothing is happening the page stops asking, and stops drawing.
function frame(dt) {
  if (dead) return false;
  if (!paused && busy < 2) {
    acc = Math.min(acc + Math.min(dt, 0.05), 3 / 60);
    if (awake && acc >= 0.5 / 60) { acc -= 1 / 60; call({ t: "step", n: 1, rows: set.rows }); stale = false; }
    else if (!awake && stale) { call({ t: "step", n: 0, rows: set.rows }); stale = false; }
  }
  if (latest && latest.rows === set.rows) { view = latest; latest = null; repaint = true; }
  if (view && view.rows === set.rows && repaint) { draw(); repaint = false; }
  if (!dead) $("read").textContent = `step ${stat.ms.toFixed(1)} ms, draw ${stat.drawMs.toFixed(1)} ms${awake ? "" : ", still"}`;
  return awake || busy > 0 || stale;
}
loop = ticker(frame);
/*HOOK*/
colours(); show(); layout();
worker.postMessage({ t: "set", set: physical() }); worker.postMessage({ t: "reset", seed: newSeed() });
loop.wake();
new ResizeObserver(resize).observe($("view"));
