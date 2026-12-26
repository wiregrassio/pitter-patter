//! The transform: complex, box by box points, held as two real arrays, in place, forward only (the caller gets the
//! inverse by swapping the parts). Radix 2 with two stages merged per pass. Rows are transformed one at a time, each
//! fitting the nearest cache; columns are transformed with whole rows as the elements, so the inner loop runs along
//! memory with fixed twiddles. Both inner loops run over `Wide`: along a row that is neighbouring butterflies with
//! neighbouring twiddles, down the columns it is neighbouring columns with one twiddle.

use crate::lane::{Lane, Wide};
use crate::{M, cos, sin};

const ODD: bool = M.trailing_zeros() & 1 == 1;
/// The span of the first merged pass.
const FIRST: usize = if ODD { 2 } else { 1 };

pub struct Tables {
    rev: [usize; M],
    /// For the merged pass of span q, butterfly j's four factors are at `[q + j]` of each array: the spans are distinct
    /// powers of two, so the passes do not overlap. In order: the inner stage's cosine and minus sine, then the outer's.
    w: [[f64; M]; 4],
}

/// Two merged stages on four values a quarter-span apart.
#[inline(always)]
unsafe fn quad<L: Lane>(re: *mut f64, im: *mut f64, i: [usize; 4], w: [L; 4]) {
    let [w1r, w1i, w2r, w2i] = w;
    unsafe {
        let (r0, m0, r1, m1) = (
            L::load(re.add(i[0])),
            L::load(im.add(i[0])),
            L::load(re.add(i[1])),
            L::load(im.add(i[1])),
        );
        let (r2, m2, r3, m3) = (
            L::load(re.add(i[2])),
            L::load(im.add(i[2])),
            L::load(re.add(i[3])),
            L::load(im.add(i[3])),
        );
        let (tr, ti) = (r1 * w1r - m1 * w1i, r1 * w1i + m1 * w1r);
        let (b0r, b0i, b1r, b1i) = (r0 + tr, m0 + ti, r0 - tr, m0 - ti);
        let (tr, ti) = (r3 * w1r - m3 * w1i, r3 * w1i + m3 * w1r);
        let (b2r, b2i, b3r, b3i) = (r2 + tr, m2 + ti, r2 - tr, m2 - ti);
        let (tr, ti) = (b2r * w2r - b2i * w2i, b2r * w2i + b2i * w2r);
        (b0r + tr).store(re.add(i[0]));
        (b0i + ti).store(im.add(i[0]));
        (b0r - tr).store(re.add(i[2]));
        (b0i - ti).store(im.add(i[2]));
        let (xr, xi) = (b3r * w2r - b3i * w2i, b3r * w2i + b3i * w2r);
        (b1r + xi).store(re.add(i[1]));
        (b1i - xr).store(im.add(i[1]));
        (b1r - xi).store(re.add(i[3]));
        (b1i + xr).store(im.add(i[3]));
    }
}

/// One plain stage on two values.
#[inline(always)]
unsafe fn pair<L: Lane>(re: *mut f64, im: *mut f64, i: usize, j: usize) {
    unsafe {
        let (ar, ai, br, bi) = (
            L::load(re.add(i)),
            L::load(im.add(i)),
            L::load(re.add(j)),
            L::load(im.add(j)),
        );
        (ar + br).store(re.add(i));
        (ai + bi).store(im.add(i));
        (ar - br).store(re.add(j));
        (ai - bi).store(im.add(j));
    }
}

impl Tables {
    pub fn fill(&mut self) {
        let bits = M.trailing_zeros();
        let turn = |i: usize| 2.0 * core::f64::consts::PI * i as f64 / M as f64;
        for i in 0..M {
            self.rev[i] = i.reverse_bits() >> (usize::BITS - bits);
        }
        let mut q = FIRST;
        while 4 * q <= M {
            let st = M / (4 * q);
            for j in 0..q {
                let (inner, outer) = (turn(2 * j * st), turn(j * st));
                self.w[0][q + j] = cos(inner);
                self.w[1][q + j] = -sin(inner);
                self.w[2][q + j] = cos(outer);
                self.w[3][q + j] = -sin(outer);
            }
            q *= 4;
        }
    }

    #[inline(always)]
    unsafe fn factors<L: Lane>(&self, at: usize) -> [L; 4] {
        unsafe {
            [
                L::load(self.w[0].as_ptr().add(at)),
                L::load(self.w[1].as_ptr().add(at)),
                L::load(self.w[2].as_ptr().add(at)),
                L::load(self.w[3].as_ptr().add(at)),
            ]
        }
    }

    /// One row of M points, starting at the pointers.
    unsafe fn row(&self, re: *mut f64, im: *mut f64) {
        unsafe {
            for i in 0..M {
                let j = self.rev[i];
                if j > i {
                    core::ptr::swap(re.add(i), re.add(j));
                    core::ptr::swap(im.add(i), im.add(j));
                }
            }
            if ODD {
                for i in (0..M).step_by(2) {
                    pair::<f64>(re, im, i, i + 1);
                }
            }
            let mut q = FIRST;
            while 4 * q <= M {
                if q >= Wide::WIDTH {
                    for j in (0..q).step_by(Wide::WIDTH) {
                        let w = self.factors::<Wide>(q + j);
                        for i in (j..M).step_by(4 * q) {
                            quad(re, im, [i, i + q, i + 2 * q, i + 3 * q], w);
                        }
                    }
                } else {
                    let w = self.factors::<f64>(q);
                    for i in (0..M).step_by(4 * q) {
                        quad(re, im, [i, i + q, i + 2 * q, i + 3 * q], w);
                    }
                }
                q *= 4;
            }
        }
    }

    /// Every column at once: the same passes, with whole rows as the elements.
    unsafe fn cols(&self, re: *mut f64, im: *mut f64) {
        unsafe {
            for i in 0..M {
                let j = self.rev[i];
                if j > i {
                    core::ptr::swap_nonoverlapping(re.add(i * M), re.add(j * M), M);
                    core::ptr::swap_nonoverlapping(im.add(i * M), im.add(j * M), M);
                }
            }
            if ODD {
                for r in (0..M).step_by(2) {
                    for c in (0..M).step_by(Wide::WIDTH) {
                        pair::<Wide>(re, im, r * M + c, (r + 1) * M + c);
                    }
                }
            }
            let mut q = FIRST;
            while 4 * q <= M {
                for i in (0..M).step_by(4 * q) {
                    for j in 0..q {
                        let w = self.factors::<f64>(q + j).map(Wide::splat);
                        let o = (i + j) * M;
                        for c in (0..M).step_by(Wide::WIDTH) {
                            quad(
                                re,
                                im,
                                [o + c, o + q * M + c, o + 2 * q * M + c, o + 3 * q * M + c],
                                w,
                            );
                        }
                    }
                }
                q *= 4;
            }
        }
    }

    /// Unscaled, in place. `re` and `im` each point at M x M values.
    pub unsafe fn forward(&self, re: *mut f64, im: *mut f64) {
        unsafe {
            for r in 0..M {
                self.row(re.add(r * M), im.add(r * M));
            }
            self.cols(re, im);
        }
    }
}
