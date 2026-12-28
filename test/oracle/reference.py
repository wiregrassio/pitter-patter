"""Reference for the water. Slow, small, and the authority on numbers: the product must agree with this, not the reverse.
Run: python3 reference.py (needs numpy)     SI units; the tank is 1 m wide.

State, on a box twice the tank's width with the tank in the middle: a = height minus the resting shape W, and phi, the
surface potential.   a' = K phi,   phi' = -G a,   K = k tanh(k depth),   G = g + (sigma/rho) k^2.
"""
import numpy as np
G0, RHO, SIGMA, NU, DEPTH, DT = 9.81, 1000.0, 0.072, 1e-6, 0.04, 1 / 60
SPONGE = 15.0                                   # per second, at the outer edge of the margin

def omega(k, depth=DEPTH): return np.sqrt((G0 * k + SIGMA / RHO * k**3) * np.tanh(k * depth))

def damping(k, nu=NU, depth=DEPTH):
    """Amplitude decay rate: viscosity in the bulk plus drag on the bottom."""
    k = np.asarray(k, float); s = np.sinh(np.minimum(2 * k * depth, 300))
    return 2 * nu * k**2 + np.where(k > 0, np.sqrt(nu * omega(k, depth) / 2) * k / np.where(k > 0, s, 1), 0)

def terminal(d): return np.maximum(0.1, 9.65 - 10.3 * np.exp(-600 * d))     # m/s, d in m (Atlas)

def drop(d, v):
    """Momentum, and the width the impact spreads it over: half the crater radius its energy can dig."""
    m = RHO * np.pi * d**3 / 6; b = np.pi * SIGMA; r2 = (np.sqrt(b * b + np.pi * RHO * G0 * m * v * v / 2) - b) / (np.pi * RHO * G0 / 2)
    return m * v, np.sqrt(r2) / 2

class Tank:
    def __init__(self, n=128, bounce=1.0, nu=NU, depth=DEPTH, dt=DT, cells=2):
        self.n, self.e, self.dt, self.cells = n, bounce, dt, cells
        M = cells * n; self.q = q = (M - n) // 2; self.x = x = (np.arange(M) + 0.5) / n - q / n
        kk = 2 * np.pi * np.fft.fftfreq(M, 1 / n); k = np.hypot(*np.meshgrid(kk, kk)); w = omega(k, depth); f = np.exp(-damping(k, nu, depth) * dt)
        K = k * np.tanh(k * depth); G = G0 + SIGMA / RHO * k**2; safe = np.where(w > 0, w, 1)
        self.K, self.G, self.C, self.KS, self.GS = K, G, f * np.cos(w * dt), f * np.where(w > 0, K * np.sin(w * dt) / safe, 0), f * np.where(w > 0, G * np.sin(w * dt) / safe, 0)
        i = np.arange(M) - q; out = (i < 0) | (i >= n); self.mir = np.clip(np.where(i < 0, -1 - i, np.where(i >= n, 2 * n - 1 - i, i)), 0, n - 1)
        edge = np.where(out, bounce, 1.0); self.weight = np.outer(edge, edge); self.out = np.add.outer(out, out) > 0
        away = SPONGE * (np.maximum(np.maximum(-x, x - 1), 0) / 0.5)**2; self.keep = np.exp(-np.add.outer(away, away) * dt)
        self.a, self.phi, self.W = (np.zeros((M, M)) for _ in range(3))
    def bump(self, x0, y0, s):
        """A unit Gaussian and its mirror images, each weighted by the walls it was reflected in."""
        g = lambda c: sum(w * np.exp(-(self.x - p)**2 / 2 / s**2) for p, w in ((c, 1), (-c, self.e), (2 - c, self.e)))
        return np.outer(g(y0), g(x0))
    def hit(self, x0, y0, momentum, s): self.phi -= momentum / RHO / (2 * np.pi * s * s) * self.bump(x0, y0, s)
    def rest_on(self, W): self.a += self.W - W; self.W = W          # the hills moved: the water has not, yet
    def wall(self, U):
        q, n = self.q, self.n; E = U[q:q + n, q:q + n][np.ix_(self.mir, self.mir)] * self.weight
        return np.where(self.out, (U - E) * self.keep + E, U)
    def step(self):
        A, P = np.fft.fft2(self.a), np.fft.fft2(self.phi)
        self.a, self.phi = np.fft.ifft2(self.C * A + self.KS * P).real, np.fft.ifft2(self.C * P - self.GS * A).real
        if self.cells == 2: self.a, self.phi = self.wall(self.a), self.wall(self.phi)
    def tank(self, U): q, n = self.q, self.n; return U[q:q + n, q:q + n]
    def height(self): return self.tank(self.a + self.W)
    def energy(self):
        """Joules in the tank per unit of its cosine modes. Meaningful with bounce 1."""
        A, P = np.fft.fft2(self.a), np.fft.fft2(self.phi); return RHO / 2 * float(np.sum(self.G * np.abs(A)**2 + self.K * np.abs(P)**2)) / (self.cells * self.n)**2 / self.n**2 / self.cells**2

def rms(u): return float(np.sqrt(np.mean(u**2)))

if __name__ == "__main__":
    k = 2 * np.pi / np.array([0.0085, 0.012, 0.0171, 0.03, 0.05, 0.1, 0.2, 0.5, 1.0])
    print("wave: length cm, phase cm/s, group cm/s, Hz, half-life s")
    for q in k:
        d = q * 1e-4; print("  %5.2f %5.1f %5.1f %5.1f %6.2f" % (200 * np.pi / q, 100 * omega(q) / q, 100 * (omega(q + d) - omega(q - d)) / 2 / d, omega(q) / 2 / np.pi, np.log(2) / damping(q)))
    print("drop: mm, m/s, crater width s mm, dip mm, ring at 10 cm mm (256 nodes, bounce 0)")
    for D, v in ((1, None), (1.5, None), (2, None), (5, None), (5, 2.0)):
        v = float(terminal(D / 1e3)) if v is None else v; p, s = drop(D / 1e3, v); s = max(s, 1 / 256); t = Tank(256, 0, dt=1 / 240); t.hit(.5 + 1/512, .5 + 1/512, p, s); dip = ring = 0
        for i in range(140): t.step(); h = t.height(); dip = min(dip, h[128, 128]); ring = max(ring, abs(h[128, 128 + 26]))
        print("  %.1f %.2f %.1f %.3f %.4f" % (D, v, s * 1e3, dip * 1e3, ring * 1e3))
    p, s = drop(.005, 9.14); s = .012
    def pool(**kw):
        t = Tank(**kw); t.hit(.3, .62, p, s); return t
    t = pool(n=64, bounce=1, nu=0); e0 = t.energy(); v0 = t.height().sum(); [t.step() for _ in range(600)]
    print("bounce 1, no viscosity, 10 s: energy kept %.6f, volume drift %.1e" % (t.energy() / e0, abs(t.height().sum() - v0)))
    for T in (60, 120):
        o, far, w = pool(n=64, bounce=0), pool(n=64, bounce=0, cells=8), pool(n=64, bounce=1)
        for _ in range(T): o.step(); far.step(); w.step()
        print("bounce 0 against an 8x plane, %d s: error %.4f of a walled tank's motion" % (T / 60, rms(o.height() - far.height()) / rms(w.height())))
    # one hill crossing the tank, in small steps as the truth
    def cross(speed, dt, bounce=0):
        t = Tank(64, bounce, dt=dt); X = lambda s: .1 + speed * s; t.W = .002 * t.bump(X(0), .5, .06); m = round(.8 / speed / dt)
        for i in range(m): t.rest_on(.002 * t.bump(X((i + .5) * dt), .5, .06)); t.step()
        t.rest_on(.002 * t.bump(X(m * dt), .5, .06)); return t
    for sp in (.1, .25, .5, .8):
        a, b = cross(sp, 1 / 60), cross(sp, 1 / 960); print("hill at %.0f cm/s: wake peak %.1f%% of hill, height reached %.0f%%, 60 Hz error %.4f" % (sp * 100, 100 * abs(b.tank(b.a)).max() / .002, 100 * b.height().max() / .002, rms(a.height() - b.height()) / rms(b.height())))
    t = Tank(64, 1); t.rest_on(.002 * t.bump(.5, .5, .06)); print("bounce 1: volume while a hill grows %.1e" % abs(t.height().sum()))
