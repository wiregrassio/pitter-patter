// Shared by every check. N nodes across the tank, M across the box.
const N = 256, M = 512;
const f32 = (s) => { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return new Float32Array(u.buffer); };
const rms = (a) => { let s = 0; for (const x of a) s += x * x; return Math.sqrt(s / a.length); };
const rmsd = (a, b) => { let s = 0; for (let i = 0; i < a.length; i++) s += (a[i] - b[i]) ** 2; return Math.sqrt(s / a.length); };
const cut = (U, m = M, n = N) => { const q = (m - n) >> 1, o = new Float64Array(n * n); for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) o[j * n + i] = U[(j + q) * m + q + i]; return o; };
const verdict = (ok) => ok ? "PASS" : "FAIL", pct = (x, d = 3) => (100 * x).toFixed(d) + "%";
const finite = (a) => { for (const x of a) if (!Number.isFinite(x)) return false; return true; };
// The checks' own transform, kept apart from the product's on purpose: plain radix 2, one line at a time.
function line(re, im, o, st) {
  for (let i = 1, j = 0; i < M; i++) { let b = M >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { const a = o + i * st, c = o + j * st; let t = re[a]; re[a] = re[c]; re[c] = t; t = im[a]; im[a] = im[c]; im[c] = t; } }
  for (let len = 2; len <= M; len <<= 1) for (let i = 0; i < M; i += len) for (let k = 0; k < len / 2; k++) {
    const w = -2 * Math.PI * k / len, wr = Math.cos(w), wi = Math.sin(w), a = o + (i + k) * st, b = a + len / 2 * st, tr = re[b] * wr - im[b] * wi, ti = re[b] * wi + im[b] * wr;
    re[b] = re[a] - tr; im[b] = im[a] - ti; re[a] += tr; im[a] += ti;
  }
}
const spectrum = (u) => { const re = Float64Array.from(u), im = new Float64Array(M * M); for (let r = 0; r < M; r++) line(re, im, r * M, 1); for (let c = 0; c < M; c++) line(re, im, c, M); return [re, im]; };
// Joules in the tank, from the field itself: gravity and surface tension hold the height's share, the moving water the
// potential's. Meaningful with bounce 1, when the box is the tank and its mirror images.
function energy(a, phi, g = 9.81, depth = 0.04) {
  const A = spectrum(a), P = spectrum(phi), h = M >> 1, unit = 2 * Math.PI * N / M; let sum = 0;
  for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) {
    const k = unit * Math.hypot(i > h ? i - M : i, j > h ? j - M : j), p = j * M + i;
    sum += (g + 0.072 / 1000 * k * k) * (A[0][p] ** 2 + A[1][p] ** 2) + k * Math.tanh(k * depth) * (P[0][p] ** 2 + P[1][p] ** 2);
  }
  return 1000 / 2 * sum / (M * M) / (N * N) / 4;
}
