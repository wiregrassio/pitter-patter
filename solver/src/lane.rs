//! One or two numbers at a time. Every hot loop is written once, over `Wide`: a pair of `f64` when the module is built
//! with WebAssembly's 128-bit vectors, a single `f64` when it is not. Each lane is rounded exactly as a lone `f64`
//! would be, so the two builds give the same field to the last bit.

use core::ops::{Add, Mul, Sub};

pub trait Lane: Copy + Add<Output = Self> + Sub<Output = Self> + Mul<Output = Self> {
    /// How many `f64` one value holds.
    const WIDTH: usize;
    fn splat(x: f64) -> Self;
    /// Read `WIDTH` numbers upward from `p`.
    unsafe fn load(p: *const f64) -> Self;
    /// Read `WIDTH` numbers downward from `p`: the first lane is `*p`, the next is the one before it.
    unsafe fn load_down(p: *const f64) -> Self;
    unsafe fn store(self, p: *mut f64);
    unsafe fn store_down(self, p: *mut f64);
}

impl Lane for f64 {
    const WIDTH: usize = 1;
    #[inline(always)]
    fn splat(x: f64) -> f64 {
        x
    }
    #[inline(always)]
    unsafe fn load(p: *const f64) -> f64 {
        unsafe { *p }
    }
    #[inline(always)]
    unsafe fn load_down(p: *const f64) -> f64 {
        unsafe { *p }
    }
    #[inline(always)]
    unsafe fn store(self, p: *mut f64) {
        unsafe { *p = self }
    }
    #[inline(always)]
    unsafe fn store_down(self, p: *mut f64) {
        unsafe { *p = self }
    }
}

#[cfg(not(target_feature = "simd128"))]
pub type Wide = f64;
#[cfg(target_feature = "simd128")]
pub type Wide = pair::Pair;

#[cfg(target_feature = "simd128")]
mod pair {
    use super::Lane;
    use core::arch::wasm32::*;
    use core::ops::{Add, Mul, Sub};

    #[derive(Clone, Copy)]
    pub struct Pair(v128);

    impl Add for Pair {
        type Output = Pair;
        #[inline(always)]
        fn add(self, o: Pair) -> Pair {
            Pair(f64x2_add(self.0, o.0))
        }
    }
    impl Sub for Pair {
        type Output = Pair;
        #[inline(always)]
        fn sub(self, o: Pair) -> Pair {
            Pair(f64x2_sub(self.0, o.0))
        }
    }
    impl Mul for Pair {
        type Output = Pair;
        #[inline(always)]
        fn mul(self, o: Pair) -> Pair {
            Pair(f64x2_mul(self.0, o.0))
        }
    }
    impl Lane for Pair {
        const WIDTH: usize = 2;
        #[inline(always)]
        fn splat(x: f64) -> Pair {
            Pair(f64x2_splat(x))
        }
        #[inline(always)]
        unsafe fn load(p: *const f64) -> Pair {
            unsafe { Pair(v128_load(p as *const v128)) }
        }
        #[inline(always)]
        unsafe fn load_down(p: *const f64) -> Pair {
            let up = unsafe { v128_load(p.sub(1) as *const v128) };
            Pair(i64x2_shuffle::<1, 0>(up, up))
        }
        #[inline(always)]
        unsafe fn store(self, p: *mut f64) {
            unsafe { v128_store(p as *mut v128, self.0) }
        }
        #[inline(always)]
        unsafe fn store_down(self, p: *mut f64) {
            unsafe { v128_store(p.sub(1) as *mut v128, i64x2_shuffle::<1, 0>(self.0, self.0)) }
        }
    }
}
