<purpose>
# test/baseline/

The solver in plain JavaScript, behind the same surface as the WebAssembly one. It ships in nothing. It exists to be
timed against (`--solver js`) and as a second implementation the same checks run on.
</purpose>

<files>
## Files

| File | Purpose |
|------|---------|
| `solver.js` | `solver()`: `tune`, `hit`, `step`, `wall`, `still`, `read`, and the arrays `a`, `phi`, `heights`. The prototype's solver, restated. |
</files>

<contracts>
## Contracts

- **Same verbs, same order of arithmetic as `solver/src/`.** The two produced the same field to the last bit when compared
  during the port; no check holds them to that now. A change to the physics is made in both or the baseline is retired.
- Not a fallback. No build of the product includes it.
</contracts>
