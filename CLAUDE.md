<purpose>
# Pitter-Patter

Rain on water as a web page backdrop: real linear water waves solved exactly by modes and checked against an independent
oracle, drawn as a field of pillars. Phase 1 is built: the solver in Rust (WebAssembly), the picture in WebGL2, no third-party
code, at parity with a JavaScript prototype that lives outside this repository. Phases 2 to 4 are not started. `README.md` is the overview; `docs/BACKLOG.md` is where open
work starts.
</purpose>

<contracts>
## Contracts

1. **The oracle is the authority.** An independent reference solver decides every physics number. Product disagrees: product
   is wrong. Never edit it or loosen a threshold to pass; if it looks wrong, stop and tell the owner.
2. **The oracle and the prototype are private working material, not in this repository.** Nothing from them is copied into
   a tracked path without the owner's word. Publishing the oracle is owed before a public claim rests on it
   (`docs/BACKLOG.md`).
3. **One field, one verb.** Every disturbance is a hit on the one field. No second primitive in the solver.
4. **The solver has no page; the picture never changes the water.** Display settings act on a copy.
5. **Straight razor.** No dependencies, no third-party source, no silent fallback, no guards on the caller's behalf.
6. **The backdrop never costs the page.** Off the main thread, asleep when still or hidden, never blocks scroll.
7. **Later phases are guesses.** `[PROPOSED]` marks one; never treat one as settled. Open decisions in `docs/BACKLOG.md` are the
   owner's.
8. **Build environments run in Docker; nothing is installed on the host.** Rust compiles in a pinned Rust container.
   Python standard library and headless Chrome on the host for build glue and tests. No Node.
9. **Measured numbers carry their conditions and live in `docs/OPERATION.md`.** Estimates are labelled.
10. **No em or en dashes, no symlinks, no network at run time.** Commit and push only on the owner's word.
</contracts>

<files>
## Files

| File | Purpose |
|------|---------|
| `CLAUDE.md` | This file. Agent entry point and map. |
| `README.md` | Human overview: what it is, why it is different, status. |
| `CONTRIBUTING.md` | What a change must respect and how it is checked. |
| `.gitignore` | Ignores build output, generated test output, and `test/local.env`. |
| `build.py` | The build: the dash gate, the Rust container, `cargo fmt` and `clippy` gates, the solver, then `dist/pitter-patter.html`. `--scalar` builds without vectors; `--tank <nodes>` builds a tank of another size. |
| `Dockerfile` | The build environment: the official Rust image at a pinned digest plus the `wasm32-unknown-unknown` target. |
</files>

<subdirectories>
## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `docs/` | Philosophy, design, interface, conventions, operation, backlog, decision log. |
| `solver/` | The Rust crate that becomes the WebAssembly module: the water and nothing else. |
| `web/` | The page: solver wrapper, worker glue (rain, press, sleep), camera, WebGL2 renderer, controls. |
| `test/` | The runner, the checks, the two test hooks, and the JavaScript baseline solver. |
</subdirectories>

<notes>
## Notes

Build: `python3 build.py`. Test: `python3 test/run.py` (`docs/OPERATION.md`). `dist/`, `target/`, and `test/out/` are generated.

Remote: `git@github.com:wiregrassio/pitter-patter.git` (`origin`). No license yet. Commit and push only on the owner's word.
</notes>
