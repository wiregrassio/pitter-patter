<purpose>
# test/

The checks. Each is a script that runs in headless Chrome and reports lines of text, every one with its measured number.
`python3 test/run.py [--solver wasm|scalar|js] [name ...]` builds and runs them.
</purpose>

<files>
## Files

| File | Purpose |
|------|---------|
| `run.py` | The runner: builds the page, serves one document per check to headless Chrome, collects reports and pictures, writes `out/results-<solver>.txt` on a full run. |
| `lib.js` | Shared by every check: sizes, rms, the checks' own transform and `energy`. |
| `lib_page.js` | For checks that drive the page: `flush`, `shot`, and the worker's text as `K`. |
| `hook_page.js`, `hook_world.js` | The test build's two doors: `window.T` on the page, `drop` and `dump` in the worker. Absent from the shipped file. |
| `t01_waves.js`, `t05_conserve.js`, `s02_drop.js` | The solver alone, no page: frequency; energy, volume, decay; one drop's field against the oracle. |
| `t02_drop.js` | One drop through the page's worker against the oracle's field. |
| `t10_random.js` to `t14_click.js` | Behaviour: spreads, every control at both ends, frame rate (run alone), flat and asleep, the press. |
| `t20_look.js` | Pictures into `out/`, for the owner to judge. |
| `t21_parity.js` | Runs on the prototype's page and the product's; the runner compares what each handed its picture. |
| `b01_step.js`, `b02_worker.js`, `b03_draw.js` | Step time (the solver alone, and inside the page's worker) and draw time with the GPU's share. Measured, never passed or failed. |
| `x01_big.js` | Steps and frames a second at row counts up to one pillar per node, for any `--tank` size. Measured, never passed or failed. |
| `sides.py` | Lays the prototype's pictures beside the product's in `out/side-by-side.html` (stills), and the two pages running beside each other in `out/live.html`. |
| `local.env` | Ignored by git. Paths to private inputs: `ORACLE_FIELDS`, `PROTOTYPE`, `PROTOTYPE_SHOTS`, `SEAL`. |
</files>

<subdirectories>
## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `baseline/` | The solver in plain JavaScript behind the same eight verbs: what the WebAssembly is timed against. |
| `out/` | Generated and ignored: results, pictures, timing logs. |
</subdirectories>

<contracts>
## Contracts

- **Thresholds are the ones in `docs/DESIGN.md`, Verification. They are never loosened**, and the oracle's fields are
  never edited. A check that cannot pass is reported as a failure with its number.
- **A check's truth comes from outside the code under test:** the oracle, a formula written out in the check, a count of
  real frames, the prototype. `t05` sums energy itself and does not ask the solver.
- **A check whose private input is missing reports `NOT RUN`.** That is not a pass.
- **Timed checks run alone** (`t12`, `b01`, `b02`, `b03`): the runner runs them one at a time after the rest. One run is not a
  distribution; repeat before writing a number down.
- **A bare check gets the solver and nothing else of the product.** Do not reach for page code from `t01`, `t05`, `s02`.
- No tracked file names where the private inputs live. Paths go in `local.env`.
- Check numbers keep the prototype's numbering. `s` and `b` prefixes are new in the product.
</contracts>
