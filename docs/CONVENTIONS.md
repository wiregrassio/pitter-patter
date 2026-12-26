# Conventions

Repository, code, test, and documentation conventions. Not the design law (that is `docs/PHILOSOPHY.md`), but review
enforces them all the same. Set by decision and, since phase 1, by the code.

<layout>

## Repository layout

| Path | Holds |
|---|---|
| `docs/` | The six design documents and the decision log. |
| `solver/` | The Rust crate that becomes the WebAssembly module. |
| `web/` | The page: the solver's wrapper, worker glue, camera, renderer and shaders, controls. |
| `test/` | The Python runner, the check scripts, the two test hooks, and the JavaScript baseline solver. `test/out/` is generated and ignored. |
| `build.py` | Compiles the solver, embeds it, writes `dist/`. `dist/` is generated and ignored. |

Every directory has a `CLAUDE.md` that maps it, written when the directory is created.

</layout>

<tooling>

## Language and tooling

- **Solver:** Rust, `no_std`, target `wasm32-unknown-unknown`, zero dependencies.
- **Build environments run in Docker.** Rust is not installed on the host and is not to be. The solver is compiled in an
  official Rust container at a pinned image tag, with the repo mounted, so a measured number names its compiler by commit.
  Any other build tool that is not already on the host runs the same way.
- **Page:** plain JavaScript files, joined by the build into one script, and GLSL. No TypeScript, no bundler, no framework, no package manager.
- **Build and test:** Python 3 standard library and headless Chrome. The oracle alone needs numpy.
- **No Node on the build machine, and none is to be installed.** Anything that seems to need it needs a different plan.
- **Nothing is installed on the host without the owner's go-ahead.** A container image is not a host install.
- **Gates:** the dash scan, `cargo fmt --check`, `cargo clippy -- -D warnings` (all three run by `build.py`), and the full test
  run. All must pass before a change is called done.

</tooling>

<naming>

## Naming

- Solver verbs are single imperative words a non-engineer understands: `seed`, `tune`, `hit`, `step`, `still`, `read`. A
  name that needs two words is a sign the operation is doing two things.
- Settings are named for what a person sees, not for the simulation: stiffness and damping, never gravity and tau, on any
  surface a user touches.
- Units are in the name or the comment wherever a number crosses a boundary: metres inside the solver, millimetres on the
  page.

</naming>

<code-style>

## Code style

- Comments say why, or state a unit or an invariant. They do not narrate the code.
- No fallback values. A missing capability or a non-finite number stops the element (law 4). No `catch` that continues.
- No third-party source, copied or adapted. The prototype leaned on a third-party kernel for its camera and frame loop;
  none of that is ported.
- No em or en dashes anywhere: code, comments, docs, commit messages. The build asserts it.
- No symlinks.
- No network at run time: no fonts, no analytics, no fetch. The shipped file works from disk.

</code-style>

<tests>

## Test conventions

- **The oracle is never edited, and thresholds are never loosened.** Thresholds are the ones in `docs/DESIGN.md`,
  Verification.
- **Every check prints its measured number**, pass or fail. A run reports failures as failures; a check that cannot run
  says so and counts as not passed.
- **A check's truth must come from outside the code under test:** the oracle, a closed-form value, a file hash, a count of
  real frames. A check that compares the product with a value the product produced proves nothing.
- **Timed checks run alone.** Frame-rate and step-time checks are not run beside other tests (the prototype measured 38
  to 59 frames a second for the same build depending on what else was running).
- **Measured numbers carry their conditions:** machine, browser and mode (headless or not), build, method.
- **Pictures are for the owner.** The builder produces them; it does not grade them.
- Check numbers keep the prototype's numbering (`t01`, `t02`, `t05`, `t10` to `t14`, `t20`) so a result can be traced to
  its ancestor.

</tests>

<documentation>

## Documentation conventions

| Document | Owns |
|---|---|
| `docs/PHILOSOPHY.md` | The laws. |
| `docs/DESIGN.md` | Mechanism and why. |
| `docs/INTERFACE.md` | The contract surface. Only what exists, once code exists. |
| `docs/OPERATION.md` | Build, use, and every measured number. |
| `docs/BACKLOG.md` | Phases, open decisions, limits, deferred work, defects. Where open work starts. |
| `docs/CONVENTIONS.md` | This file. |
| `docs/DECISIONS.md` | The builder's decision log: the question answered, what was assumed, what would flip it. |

A fact has one home. `[PROPOSED]` marks a guess and is removed in the same change that makes it real. Light-XML section
tags, shortest-complete prose, real paths.

</documentation>

<git>

## Git conventions

- Commit and push only on the owner's word.
- Private working material (the prototype, the oracle until it is published, handoff notes) stays out of git through
  the local exclude file, not through `.gitignore`, so tracked files never name it.
- No personal details, credentials, or machine-specific paths in tracked files. This repo is meant to become public.

</git>
