<purpose>
# solver/

The water: a Rust crate, `no_std`, no dependencies, no allocator, compiled to one WebAssembly module of about 10 KB.
Linear waves on a 256 node tank inside a 512 periodic box, advanced exactly one mode at a time. It knows nothing of rain,
pointers, pages, or time.
</purpose>

<files>
## Files

| File | Purpose |
|------|---------|
| `Cargo.toml` | The crate: `cdylib`, release profile tuned for one small module (`lto`, one codegen unit, `panic = "abort"`). No dependencies, and none are to be added. |
| `Cargo.lock` | Generated; lists only this crate. |
| `rustfmt.toml` | Defaults, pinned. `cargo fmt --check` is a build gate. |
| `src/lib.rs` | The tank and the eight exports: `tune`, `hit`, `step`, `wall`, `still`, `read`, `heights`, `field`. Imports seven functions of the host's `Math`. |
| `src/fft.rs` | The transform: radix 2, two stages merged per pass, rows then columns, forward only. |
| `src/lane.rs` | `Wide`: two `f64` at a time under `simd128`, one without. Every hot loop is written once over it. |
</files>

<contracts>
## Contracts

- **The oracle decides.** A change here is right when `python3 test/run.py` passes on all three solvers, thresholds
  untouched (`docs/DESIGN.md`, Verification).
- **One field, one verb.** No second load, no branch in the update, nothing that knows what a raindrop is. A new effect
  is a new way of choosing hits, written in `web/world.js`.
- **The tank's size is fixed at compile time:** 256 nodes, or any power of two from 16 up by the
  `TANK` environment variable (`build.py --tank`); anything else fails the build. Only 256 is checked against the oracle.
- **No guards.** Arguments are not validated. `tune` must be called first.
- **Same bits with and without vectors.** The lane type rounds each lane as a lone `f64`. Keep the order of operations
  the same in both, and do not use fused multiply-add. This was checked bit for bit during the port; no check holds it now.
- **Compiled only in the container** (`build.py`). Nothing Rust is installed on the host.
- The exports are documented in `docs/INTERFACE.md`; change both together. `web/solver.js` repeats the field's size.
</contracts>
