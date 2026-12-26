// 11. Every slider at both ends with rain falling, 1.2 s each, then everything at its top for 10 s: all finite, and every
// pillar inside 0..max height.
let ok = true; T.set.wet = "on"; put("rain", 20); put("drop", 5);
const check = async (label) => { T.pause(true); await T.run(0); await raf(); await raf(); const d = await T.dump(); let lo = Infinity, hi = -Infinity; for (const x of T.drawn()) { lo = Math.min(lo, x); hi = Math.max(hi, x); }
  const good = finite(d.a) && finite(d.phi) && finite(T.drawn()) && lo >= 0 && hi <= 2 * T.set.cap; ok &&= good; out.push(`  ${label}: ${good ? "finite" : "BAD"}, pillars ${lo.toFixed(1)} to ${hi.toFixed(1)} mm, cap ${T.set.cap} (limit 0 to ${2 * T.set.cap})`); T.pause(false); };
for (const k of ["rows", "wall", "rain", "drop", "dspread", "gspread", "stiff", "damp", "cap", "scale", "shimmer", "tint", "line", "gap"]) for (const end of ["min", "max"]) {
  const keep = $(k).value; $(k).value = $(k)[end]; $(k).dispatchEvent(new Event("input")); await wait(1200); await check(`${k} ${T.set[k]}`); $(k).value = keep; $(k).dispatchEvent(new Event("input"));
}
for (const [k, v] of [["rain", 100], ["drop", 25], ["dspread", 50], ["gspread", 50], ["damp", 0], ["wall", 1], ["scale", 25], ["cap", 5], ["stiff", 10]]) put(k, v);
await wait(10000); await check("everything at its top, no damping, bounce 1, 10 s");
out.unshift(`11 both ends of every slider: ${verdict(ok)}`);
