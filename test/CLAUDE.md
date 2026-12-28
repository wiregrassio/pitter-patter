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
| `b01_step.js`, `b02_worker.js`, `b03_draw.js` | Step time (the solver alone, and inside the page's worker) and draw time with the GPU's share. Measured, never passed or failed. |
| `x01_big.js` | Steps and frames a second at row counts up to one pillar per node, for any `--tank` size. Measured, never passed or failed. |
</files>

<subdirectories>
## Subdirectories

| Directory | Purpose |
|-----------|---------|
| `oracle/` | The oracle: `reference.py`, the reference solver in Python with numpy, never edited; `fields.py` runs it and writes `out/refs.js` for the checks. |
| `baseline/` | The solver in plain JavaScript behind the same eight verbs: what the WebAssembly is timed against. |
| `out/` | Generated and ignored: results, pictures, timing logs. |
</subdirectories>

<contracts>
## Contracts

- **Thresholds are the ones in `docs/DESIGN.md`, Verification. They are never loosened**, and the oracle's fields are
  never edited. A check that cannot pass is reported as a failure with its number.
- **A check's truth comes from outside the code under test:** the oracle, a formula written out in the check, a count of
  real frames. `t05` sums energy itself and does not ask the solver.
- **A check whose oracle fields are missing reports `NOT RUN`.** That is not a pass. `python3 test/oracle/fields.py` makes them.
- **Page checks start from their own settings, not the page's defaults:** rain off, 32 rows, 50 mm cap, scale 10, full
  colour, still water (`lib_page.js`). A check that wants otherwise sets it.
- **Timed checks run alone** (`t12`, `b01`, `b02`, `b03`): the runner runs them one at a time after the rest. One run is not a
  distribution; repeat before writing a number down.
- **A bare check gets the solver and nothing else of the product.** Do not reach for page code from `t01`, `t05`, `s02`.
- Check numbers keep the prototype's numbering. `s` and `b` prefixes are new in the product.
</contracts>
