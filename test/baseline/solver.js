// The baseline: the same solver in plain JavaScript, behind the same surface as the WebAssembly one (tune, hit, step,
// wall, still, read, and the arrays a, phi, heights). It is the prototype's solver, kept for two reasons: it is what
// the WebAssembly is timed against, and it is a second implementation the same checks can be run on. It ships in
// nothing. SI units; see solver/src/lib.rs for the physics.
function solver() {
  const N = 256, M = 2 * N, Q = (M - N) >> 1, RHO = 1000, SIGMA = 0.072, SPONGE = 15;
  const omega = (k, depth, g) => Math.sqrt((g * k + SIGMA / RHO * k * k * k) * Math.tanh(k * depth));
  const damping = (k, nu, depth, g) => !(k > 0) ? 0 : 2 * nu * k * k + Math.sqrt(nu * omega(k, depth, g) / 2) * k / Math.sinh(Math.min(2 * k * depth, 300));

  // The transform: complex, M x M, two real arrays, in place. Two butterfly stages per pass. Rows one at a time;
  // columns with whole rows as the elements, so the inner loop runs along memory with fixed twiddles.
  const bits = Math.round(Math.log2(M)), odd = bits & 1, rev = new Uint32Array(M), C = new Float64Array(M), S = new Float64Array(M), tmp = new Float64Array(M);
  for (let i = 0; i < M; i++) { let r = 0; for (let b = 0; b < bits; b++) if (i >> b & 1) r |= 1 << (bits - 1 - b); rev[i] = r; C[i] = Math.cos(2 * Math.PI * i / M); S[i] = Math.sin(2 * Math.PI * i / M); }
  function row(re, im, o) {
    const end = o + M;
    for (let i = 0; i < M; i++) { const j = rev[i]; if (j > i) { let t = re[o + i]; re[o + i] = re[o + j]; re[o + j] = t; t = im[o + i]; im[o + i] = im[o + j]; im[o + j] = t; } }
    if (odd) for (let i = o; i < end; i += 2) { const ar = re[i], ai = im[i], br = re[i + 1], bi = im[i + 1]; re[i] = ar + br; im[i] = ai + bi; re[i + 1] = ar - br; im[i + 1] = ai - bi; }
    for (let q = odd ? 2 : 1; 4 * q <= M; q *= 4) {
      const st = M / (4 * q);
      for (let j = 0; j < q; j++) {
        const w1r = C[2 * j * st], w1i = -S[2 * j * st], w2r = C[j * st], w2i = -S[j * st];
        for (let i0 = o + j; i0 < end; i0 += 4 * q) {
          const i1 = i0 + q, i2 = i1 + q, i3 = i2 + q;
          let tr = re[i1] * w1r - im[i1] * w1i, ti = re[i1] * w1i + im[i1] * w1r;
          const b0r = re[i0] + tr, b0i = im[i0] + ti, b1r = re[i0] - tr, b1i = im[i0] - ti;
          tr = re[i3] * w1r - im[i3] * w1i; ti = re[i3] * w1i + im[i3] * w1r;
          const b2r = re[i2] + tr, b2i = im[i2] + ti, b3r = re[i2] - tr, b3i = im[i2] - ti;
          tr = b2r * w2r - b2i * w2i; ti = b2r * w2i + b2i * w2r;
          re[i0] = b0r + tr; im[i0] = b0i + ti; re[i2] = b0r - tr; im[i2] = b0i - ti;
          const xr = b3r * w2r - b3i * w2i, xi = b3r * w2i + b3i * w2r;
          re[i1] = b1r + xi; im[i1] = b1i - xr; re[i3] = b1r - xi; im[i3] = b1i + xr;
        }
      }
    }
  }
  function cols(re, im) {
    for (let i = 0; i < M; i++) {
      const j = rev[i]; if (j <= i) continue;
      const a = i * M, b = j * M;
      for (const u of [re, im]) { tmp.set(u.subarray(a, a + M)); u.copyWithin(a, b, b + M); u.set(tmp, b); }
    }
    if (odd) for (let r = 0; r < M; r += 2) {
      const a = r * M, b = a + M;
      for (let c = 0; c < M; c++) { const ar = re[a + c], ai = im[a + c], br = re[b + c], bi = im[b + c]; re[a + c] = ar + br; im[a + c] = ai + bi; re[b + c] = ar - br; im[b + c] = ai - bi; }
    }
    for (let q = odd ? 2 : 1; 4 * q <= M; q *= 4) {
      const st = M / (4 * q);
      for (let i = 0; i < M; i += 4 * q) for (let j = 0; j < q; j++) {
        const w1r = C[2 * j * st], w1i = -S[2 * j * st], w2r = C[j * st], w2i = -S[j * st];
        const o0 = (i + j) * M, o1 = o0 + q * M, o2 = o1 + q * M, o3 = o2 + q * M;
        for (let c = 0; c < M; c++) {
          const i0 = o0 + c, i1 = o1 + c, i2 = o2 + c, i3 = o3 + c;
          let tr = re[i1] * w1r - im[i1] * w1i, ti = re[i1] * w1i + im[i1] * w1r;
          const b0r = re[i0] + tr, b0i = im[i0] + ti, b1r = re[i0] - tr, b1i = im[i0] - ti;
          tr = re[i3] * w1r - im[i3] * w1i; ti = re[i3] * w1i + im[i3] * w1r;
          const b2r = re[i2] + tr, b2i = im[i2] + ti, b3r = re[i2] - tr, b3i = im[i2] - ti;
          tr = b2r * w2r - b2i * w2i; ti = b2r * w2i + b2i * w2r;
          re[i0] = b0r + tr; im[i0] = b0i + ti; re[i2] = b0r - tr; im[i2] = b0i - ti;
          const xr = b3r * w2r - b3i * w2i, xi = b3r * w2i + b3i * w2r;
          re[i1] = b1r + xi; im[i1] = b1i - xr; re[i3] = b1r - xi; im[i3] = b1i + xr;
        }
      }
    }
  }
  const forward = (re, im) => { for (let r = 0; r < M; r++) row(re, im, r * M); cols(re, im); };

  const [a, phi, MC, KS, GS] = Array.from({ length: 5 }, () => new Float64Array(M * M)), heights = new Float32Array(N * N);
  const x = new Float64Array(M), mir = new Int32Array(M), out = new Uint8Array(M), keep = new Float64Array(M), w = new Float64Array(M), gx = new Float64Array(M), gy = new Float64Array(M);
  for (let i = 0; i < M; i++) { const d = i - Q; x[i] = (i + 0.5) / N - Q / N; out[i] = d < 0 || d >= N ? 1 : 0; mir[i] = Q + Math.min(N - 1, Math.max(0, d < 0 ? -1 - d : d >= N ? 2 * N - 1 - d : d)); }
  let bounce = 0, was = "", lo = 0, hi = 0;

  function tune(g, tau, e, depth, nu, dt) {
    bounce = e; for (let i = 0; i < M; i++) w[i] = out[i] ? e : 1;
    const now = [g, tau, depth, nu, dt].join(); if (now === was) return; was = now;
    const fade = tau > 0 ? 1 / tau : 0, h = M >> 1, unit = 2 * Math.PI * N / M, inv = 1 / (M * M);
    for (let j = 0; j <= h; j++) for (let i = 0; i <= j; i++) {
      const k = unit * Math.hypot(i, j), om = omega(k, depth, g), f = Math.exp(-(damping(k, nu, depth, g) + fade) * dt) * inv;
      const c = f * Math.cos(om * dt), s = om > 0 ? f * Math.sin(om * dt) / om : 0, ks = s * k * Math.tanh(k * depth), gs = s * (g + SIGMA / RHO * k * k);
      for (const u of [i, (M - i) % M]) for (const v of [j, (M - j) % M]) for (const p of [v * M + u, u * M + v]) { MC[p] = c; KS[p] = ks; GS[p] = gs; }
    }
    for (let i = 0; i < M; i++) { const d = Math.max(-x[i], x[i] - 1, 0) / 0.5; keep[i] = Math.exp(-SPONGE * d * d * dt); }
  }
  function profile(g, c, s) {                              // one axis of a unit Gaussian and its two mirror images, weighted by the wall
    g.fill(0); lo = M; hi = -1;
    for (let m = 0; m < 3; m++) {
      const p = m === 0 ? c : m === 1 ? -c : 2 - c, wt = m ? bounce : 1; if (!wt) continue;
      const i0 = Math.max(0, Math.floor((p - 7 * s) * N + Q - 1)), i1 = Math.min(M - 1, Math.ceil((p + 7 * s) * N + Q + 1));
      for (let i = i0; i <= i1; i++) { const d = (x[i] - p) / s; g[i] += wt * Math.exp(-0.5 * d * d); }
      if (i0 < lo) lo = i0; if (i1 > hi) hi = i1;
    }
  }
  function hit(x0, y0, momentum, s) {
    const amp = -momentum / RHO / (2 * Math.PI * s * s);
    profile(gy, y0, s); const yl = lo, yh = hi; profile(gx, x0, s); const xl = lo, xh = hi;
    for (let j = yl; j <= yh; j++) { const m = amp * gy[j], r = j * M; if (m) for (let i = xl; i <= xh; i++) phi[r + i] += m * gx[i]; }
  }
  function step() {                                        // a + i phi, one transform each way
    const h = M >> 1; forward(a, phi);
    for (let j = 0; j <= h; j++) {
      const pj = (M - j) % M, top = pj === j ? h : M - 1;
      for (let i = 0; i <= top; i++) {
        const k = j * M + i, p = pj * M + (M - i) % M, c = MC[k], ks = KS[k], gs = GS[k];
        const zr = a[k], zi = phi[k], yr = a[p], yi = phi[p];
        const ar = 0.5 * (zr + yr), ai = 0.5 * (zi - yi), pr = 0.5 * (zi + yi), pi = 0.5 * (yr - zr);
        const nar = c * ar + ks * pr, nai = c * ai + ks * pi, npr = c * pr - gs * ar, npi = c * pi - gs * ai;
        a[k] = nar - npi; phi[k] = nai + npr; a[p] = nar + npi; phi[p] = npr - nai;
      }
    }
    forward(phi, a);
  }
  function wallOf(U) {                                     // margin = echo + (field - echo) * sponge
    for (let j = 0; j < M; j++) {
      const r = j * M, src = mir[j] * M, kj = keep[j], wj = w[j];
      if (out[j]) for (let i = 0; i < M; i++) { const e = U[src + mir[i]] * wj * w[i]; U[r + i] = e + (U[r + i] - e) * kj * keep[i]; }
      else {
        for (let i = 0; i < Q; i++) { const e = U[src + mir[i]] * w[i]; U[r + i] = e + (U[r + i] - e) * keep[i]; }
        for (let i = Q + N; i < M; i++) { const e = U[src + mir[i]] * w[i]; U[r + i] = e + (U[r + i] - e) * keep[i]; }
      }
    }
  }
  function read(rows) {
    const b = N / rows, norm = 1 / (b * b); let loud = 0;
    for (let J = 0; J < rows; J++) for (let I = 0; I < rows; I++) {
      let sh = 0;
      for (let j = 0; j < b; j++) { let k = (Q + J * b + j) * M + Q + I * b; for (let i = 0; i < b; i++, k++) { const v = a[k]; sh += v; if (v > loud) loud = v; else if (-v > loud) loud = -v; } }
      heights[J * rows + I] = sh * norm;
    }
    return loud;
  }
  return { nodes: N, box: M, tune, hit, step, wall: () => { wallOf(a); wallOf(phi); }, still: () => { a.fill(0); phi.fill(0); }, read, a, phi, heights };
}
