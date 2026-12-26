# Contributing

What any change must respect. Exact commands are in `docs/OPERATION.md`.

## The rules that decide a review

From `docs/PHILOSOPHY.md`:

1. **The oracle is the authority.** Physics is checked against an independent reference solver. A failing check is fixed in
   the product or reported; it is never satisfied by editing the oracle, loosening a threshold, or comparing the product
   with itself.
2. **One field, one verb.** A new effect is a new way of choosing hits, outside the solver. A change that adds a second
   kind of load or a branch in the update is a different project.
3. **The picture never feeds back.** Display code works on a copy of the readings.
4. **Straight razor.** No dependency, no copied third-party source, no fallback path, no clamp added to protect a caller.
5. **The backdrop never costs the page.** Nothing on the main thread that scales with the field; asleep when still.

From `docs/CONVENTIONS.md`: Rust (`no_std`, zero dependencies) for the solver, plain JavaScript and GLSL for the page,
Python and headless Chrome for build and test, no Node. No em or en dashes anywhere. No symlinks. No network at run time.

## What a change must not break

- Every check in `docs/DESIGN.md`, Verification, passes with its stated threshold, on all three builds of the solver
  (`python3 test/run.py`, then `--solver scalar`, then `--solver js`).
- Still water takes zero steps and zero draws.

## Tests

Three layers (`docs/DESIGN.md`, Verification): the solver alone against the oracle; behaviour in headless Chrome; pictures
for a human to judge. Every check prints its measured number. Timed checks run alone. A number that goes into a document
names its machine, browser, build, and method.

## Docs

A fact has one home (`docs/CLAUDE.md`). Remove a `[PROPOSED]` tag in the same change that makes the thing real. Every new
directory gets a `CLAUDE.md`.
