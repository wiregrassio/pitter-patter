//! The water. Linear waves on water of even depth, advanced exactly, one mode at a time.
//!
//! SI units throughout: metres, seconds, kilograms. The tank is 1 m wide and sits in the middle of a periodic box twice
//! its width; the margin around it is where the walls are made. State is two arrays over the box: `a`, height above
//! rest, and `phi`, the surface potential, which stands for the water moving underneath.
//!
//!   a' = K phi,   phi' = -G a,   K = k tanh(k depth),   G = g + (sigma / rho) k^2
//!
//! Each mode is a harmonic oscillator, so a step of any length is a rotation times a decay: no stability limit, no
//! error that grows with the step.
//!
//! The module has no page, no clock, and no allocator. It trusts its caller: nothing is validated or clamped. Its only
//! imports are seven functions of the host's `Math`, because `core` has no transcendental functions and the crate
//! depends on nothing.
#![no_std]

mod fft;
mod lane;

use core::panic::PanicInfo;
use lane::{Lane, Wide};

#[link(wasm_import_module = "Math")]
unsafe extern "C" {
    safe fn sqrt(x: f64) -> f64;
    safe fn exp(x: f64) -> f64;
    safe fn sin(x: f64) -> f64;
    safe fn cos(x: f64) -> f64;
    safe fn tanh(x: f64) -> f64;
    safe fn sinh(x: f64) -> f64;
    safe fn hypot(x: f64, y: f64) -> f64;
}

#[panic_handler]
fn panic(_: &PanicInfo) -> ! {
    core::arch::wasm32::unreachable()
}

/// The tank's size is fixed when the crate is compiled: the `TANK` environment variable, or 256 without it.
const fn size(given: Option<&str>) -> usize {
    let Some(text) = given else { return 256 };
    let (digits, mut n, mut i) = (text.as_bytes(), 0, 0);
    while i < digits.len() {
        assert!(digits[i].is_ascii_digit(), "TANK must be a whole number");
        n = n * 10 + (digits[i] - b'0') as usize;
        i += 1;
    }
    n
}

/// Nodes across the tank, and across the box that holds it. 256 is the product, and the only size held to the oracle.
pub const N: usize = size(option_env!("TANK"));
const _: () = assert!(
    N.is_power_of_two() && N >= 16,
    "the tank must be a power of two, 16 nodes or more"
);
pub const M: usize = 2 * N;
/// Width of the margin on each side of the tank, in nodes.
const Q: usize = (M - N) / 2;
const MM: usize = M * M;

/// Water: density kg/m^3, surface tension N/m.
const RHO: f64 = 1000.0;
const SIGMA: f64 = 0.072;
/// How fast the outer edge of the margin forgets, per second.
const SPONGE: f64 = 15.0;

#[repr(C)]
struct Tank {
    // `a` then `phi`, adjacent: `field` hands out one pointer to both.
    a: [f64; MM],
    phi: [f64; MM],
    // Per mode, for one step: the cosine, and the sine over omega times K and times G, each with the decay folded in.
    c: [f64; MM],
    ks: [f64; MM],
    gs: [f64; MM],
    fft: fft::Tables,
    /// Node centres in tank widths: 0 to 1 is the tank.
    x: [f64; M],
    /// The tank node a margin node mirrors.
    mir: [usize; M],
    out: [bool; M],
    /// How much of the difference from the echo a margin node keeps over one step.
    keep: [f64; M],
    /// The echo's weight along one axis: the bounce in the margin, 1 in the tank.
    w: [f64; M],
    gx: [f64; M],
    gy: [f64; M],
    heights: [f32; N * N],
    bounce: f64,
    g: f64,
    tau: f64,
    depth: f64,
    nu: f64,
    dt: f64,
    laid: bool,
}

static mut TANK: Tank = unsafe { core::mem::zeroed() };

fn tank() -> &'static mut Tank {
    // One thread, one tank, and no export calls another: this is the only live reference.
    let only = &raw mut TANK;
    unsafe { &mut *only }
}

fn omega(k: f64, depth: f64, g: f64) -> f64 {
    sqrt((g * k + SIGMA / RHO * k * k * k) * tanh(k * depth))
}

/// Amplitude decay rate of one mode, per second: viscosity in the bulk plus drag on the bottom.
fn damping(k: f64, nu: f64, depth: f64, g: f64) -> f64 {
    if k <= 0.0 {
        return 0.0;
    }
    let reach = 2.0 * k * depth;
    2.0 * nu * k * k
        + sqrt(nu * omega(k, depth, g) / 2.0) * k / sinh(if reach < 300.0 { reach } else { 300.0 })
}

fn floor(v: f64) -> i32 {
    let t = v as i32;
    if (t as f64) > v { t - 1 } else { t }
}

fn ceil(v: f64) -> i32 {
    let t = v as i32;
    if (t as f64) < v { t + 1 } else { t }
}

impl Tank {
    /// What never changes: the transform's tables, where the nodes are, and which tank node each margin node mirrors.
    fn lay(&mut self) {
        self.fft.fill();
        let n = N as f64;
        for i in 0..M {
            self.x[i] = (i as f64 + 0.5) / n - Q as f64 / n;
            let d = i as isize - Q as isize;
            self.out[i] = d < 0 || d >= N as isize;
            let m = if d < 0 {
                -1 - d
            } else if d >= N as isize {
                2 * N as isize - 1 - d
            } else {
                d
            };
            self.mir[i] = Q + m.clamp(0, N as isize - 1) as usize;
        }
        self.laid = true;
    }

    fn modes(&mut self) {
        let (g, tau, depth, nu, dt) = (self.g, self.tau, self.depth, self.nu, self.dt);
        let fade = if tau > 0.0 { 1.0 / tau } else { 0.0 };
        let h = M / 2;
        let unit = 2.0 * core::f64::consts::PI * N as f64 / M as f64;
        let inv = 1.0 / MM as f64;
        for j in 0..=h {
            for i in 0..=j {
                let k = unit * hypot(i as f64, j as f64);
                let w = omega(k, depth, g);
                let f = exp(-(damping(k, nu, depth, g) + fade) * dt) * inv;
                let c = f * cos(w * dt);
                let s = if w > 0.0 { f * sin(w * dt) / w } else { 0.0 };
                let ks = s * k * tanh(k * depth);
                let gs = s * (g + SIGMA / RHO * k * k);
                for u in [i, (M - i) % M] {
                    for v in [j, (M - j) % M] {
                        for p in [v * M + u, u * M + v] {
                            self.c[p] = c;
                            self.ks[p] = ks;
                            self.gs[p] = gs;
                        }
                    }
                }
            }
        }
        for i in 0..M {
            let x = self.x[i];
            let mut d = if -x > x - 1.0 { -x } else { x - 1.0 };
            if d < 0.0 {
                d = 0.0;
            }
            d /= 0.5;
            self.keep[i] = exp(-SPONGE * d * d * dt);
        }
    }

    /// One axis of a unit Gaussian and its two mirror images, the images weighted by the wall. Returns the span it
    /// touched.
    fn profile(g: &mut [f64; M], x: &[f64; M], c: f64, s: f64, e: f64) -> (usize, usize) {
        g.fill(0.0);
        let (mut lo, mut hi) = (M as i32, -1);
        let n = N as f64;
        for m in 0..3 {
            let (p, w) = match m {
                0 => (c, 1.0),
                1 => (-c, e),
                _ => (2.0 - c, e),
            };
            if w == 0.0 {
                continue;
            }
            let i0 = floor((p - 7.0 * s) * n + Q as f64 - 1.0).max(0);
            let i1 = ceil((p + 7.0 * s) * n + Q as f64 + 1.0).min(M as i32 - 1);
            let mut i = i0;
            while i <= i1 {
                let d = (x[i as usize] - p) / s;
                g[i as usize] += w * exp(-0.5 * d * d);
                i += 1;
            }
            if i0 < lo {
                lo = i0;
            }
            if i1 > hi {
                hi = i1;
            }
        }
        (lo as usize, hi as usize)
    }

    fn hit(&mut self, x0: f64, y0: f64, momentum: f64, s: f64) {
        let amp = -momentum / RHO / (2.0 * core::f64::consts::PI * s * s);
        let (yl, yh) = Self::profile(&mut self.gy, &self.x, y0, s, self.bounce);
        let (xl, xh) = Self::profile(&mut self.gx, &self.x, x0, s, self.bounce);
        let mut j = yl;
        while j <= yh {
            let m = amp * self.gy[j];
            if m != 0.0 {
                let r = j * M;
                let mut i = xl;
                while i <= xh {
                    self.phi[r + i] += m * self.gx[i];
                    i += 1;
                }
            }
            j += 1;
        }
    }

    /// Every mode advances one step, exactly. `a + i phi` is one complex field, so it is one transform each way.
    fn step(&mut self) {
        let h = M / 2;
        let (a, phi) = (self.a.as_mut_ptr(), self.phi.as_mut_ptr());
        unsafe {
            self.fft.forward(a, phi);
            // A mode and its mirror, (-i, -j), are updated together. Rows 0 and h are their own mirrors and are walked
            // half way; every other row is walked whole against its mirror row, which runs the other way.
            for j in 0..=h {
                let pj = (M - j) % M;
                if pj == j {
                    for i in 0..=h {
                        self.modes_at::<f64>(j * M + i, j * M + (M - i) % M);
                    }
                } else {
                    self.modes_at::<f64>(j * M, pj * M);
                    let mut i = 1;
                    while i + Wide::WIDTH <= M {
                        self.modes_at::<Wide>(j * M + i, pj * M + M - i);
                        i += Wide::WIDTH;
                    }
                    while i < M {
                        self.modes_at::<f64>(j * M + i, pj * M + M - i);
                        i += 1;
                    }
                }
            }
            // The inverse is the forward transform with the parts swapped; the 1 / M^2 is folded into the modes.
            self.fft.forward(phi, a);
        }
    }

    /// The exact update of the modes at `k` upward and their mirrors at `p` downward.
    #[inline(always)]
    unsafe fn modes_at<L: Lane>(&mut self, k: usize, p: usize) {
        let (a, phi) = (self.a.as_mut_ptr(), self.phi.as_mut_ptr());
        unsafe {
            let (c, ks, gs) = (
                L::load(self.c.as_ptr().add(k)),
                L::load(self.ks.as_ptr().add(k)),
                L::load(self.gs.as_ptr().add(k)),
            );
            let (zr, zi) = (L::load(a.add(k)), L::load(phi.add(k)));
            let (yr, yi) = (L::load_down(a.add(p)), L::load_down(phi.add(p)));
            // The two real fields, untangled: a's mode is (ar, ai), phi's is (pr, pi).
            let half = L::splat(0.5);
            let (ar, ai, pr, pi) = (
                half * (zr + yr),
                half * (zi - yi),
                half * (zi + yi),
                half * (yr - zr),
            );
            let (nar, nai) = (c * ar + ks * pr, c * ai + ks * pi);
            let (npr, npi) = (c * pr - gs * ar, c * pi - gs * ai);
            (nar - npi).store(a.add(k));
            (nai + npr).store(phi.add(k));
            (nar + npi).store_down(a.add(p));
            (npr - nai).store_down(phi.add(p));
        }
    }

    /// margin = echo + (field - echo) x sponge, where the echo is the tank's mirror image scaled by the bounce.
    fn wall(&mut self, phi: bool) {
        let u = if phi { &mut self.phi } else { &mut self.a };
        let (mir, out, keep, w) = (&self.mir, &self.out, &self.keep, &self.w);
        for j in 0..M {
            let (r, src, kj, wj) = (j * M, mir[j] * M, keep[j], w[j]);
            if out[j] {
                for i in 0..M {
                    let e = u[src + mir[i]] * wj * w[i];
                    u[r + i] = e + (u[r + i] - e) * kj * keep[i];
                }
            } else {
                for i in (0..Q).chain(Q + N..M) {
                    let e = u[src + mir[i]] * w[i];
                    u[r + i] = e + (u[r + i] - e) * keep[i];
                }
            }
        }
    }

    fn read(&mut self, rows: usize) -> f64 {
        let b = N / rows;
        let norm = 1.0 / (b * b) as f64;
        let mut loud = 0.0;
        for jj in 0..rows {
            for ii in 0..rows {
                let mut sum = 0.0;
                for j in 0..b {
                    let k = (Q + jj * b + j) * M + Q + ii * b;
                    for v in &self.a[k..k + b] {
                        sum += v;
                        if *v > loud {
                            loud = *v;
                        } else if -v > loud {
                            loud = -v;
                        }
                    }
                }
                self.heights[jj * rows + ii] = (sum * norm) as f32;
            }
        }
        loud
    }
}

/// Set the water: gravity in m/s^2, a decay time constant in seconds shared by every mode (0: none), the wall's bounce
/// 0 to 1, depth in metres, kinematic viscosity in m^2/s, and the step in seconds. Rebuilds the per-mode multipliers
/// when any but the bounce changed. Must be called before anything else.
#[unsafe(no_mangle)]
pub extern "C" fn tune(g: f64, tau: f64, bounce: f64, depth: f64, nu: f64, dt: f64) {
    let t = tank();
    let first = !t.laid;
    if first {
        t.lay();
    }
    t.bounce = bounce;
    for i in 0..M {
        t.w[i] = if t.out[i] { bounce } else { 1.0 };
    }
    if first || g != t.g || tau != t.tau || depth != t.depth || nu != t.nu || dt != t.dt {
        (t.g, t.tau, t.depth, t.nu, t.dt) = (g, tau, depth, nu, dt);
        t.modes();
    }
}

/// The one load: a Gaussian parcel of momentum (kg m/s) of the given width (m, one standard deviation) at a place
/// given in tank widths. Its mirror images in the walls land with it.
#[unsafe(no_mangle)]
pub extern "C" fn hit(x: f64, y: f64, momentum: f64, width: f64) {
    tank().hit(x, y, momentum, width);
}

/// Advance every mode one step. Knows nothing of walls: alone, the box is periodic.
#[unsafe(no_mangle)]
pub extern "C" fn step() {
    tank().step();
}

/// Make the walls: rewrite the margin from the tank's mirror image. Called after `step` when the tank has walls.
#[unsafe(no_mangle)]
pub extern "C" fn wall() {
    let t = tank();
    t.wall(false);
    t.wall(true);
}

/// Flat water.
#[unsafe(no_mangle)]
pub extern "C" fn still() {
    let t = tank();
    t.a.fill(0.0);
    t.phi.fill(0.0);
}

/// Fill `heights` with `rows` x `rows` block means of the tank's height in metres, and return the largest height
/// magnitude of any node. `rows` must divide the node count.
#[unsafe(no_mangle)]
pub extern "C" fn read(rows: u32) -> f64 {
    tank().read(rows as usize)
}

/// Where the block means are: `f32`, row by row.
#[unsafe(no_mangle)]
pub extern "C" fn heights() -> *const f32 {
    tank().heights.as_ptr()
}

/// Where the field is: `a` (box x box `f64`, row by row), then `phi` the same. For checking against the oracle and for
/// setting a state directly; a page has no use for it.
#[unsafe(no_mangle)]
pub extern "C" fn field() -> *mut f64 {
    tank().a.as_mut_ptr()
}
