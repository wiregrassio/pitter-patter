# Decisions

The builder's decision log for phases 0 and 1, kept as the work went. Each entry follows rule 42 of the owner's design
canon: state the question that was actually answered, name the assumptions that move the answer, and say what would flip
it. Entries are appended, not rewritten; a reversed decision gets a new entry that names the old one. Every entry is the
builder's call unless it says "owner". The owner can overturn any of them.

Format: **Question** (as the builder read it). **Chose.** **Assumed** (unstated things the choice rests on). **Flips if**
(the fact or preference that reverses it). **Cost of being wrong.**

<log>

## D01. Where do `sqrt`, `exp`, `sin`, `cos`, `tanh`, `sinh` come from in a `no_std` solver?

- **Question:** the solver must be `no_std` with zero dependencies, and `core` in the pinned compiler has no `sqrt` or
  any transcendental function (measured: `f64::sqrt` does not resolve in `core` on rustc 1.99.1). Which of three ways
  supplies them: import from the host, write them by hand in Rust, or give up `no_std` and use `std`?
- **Chose:** import seven functions from the host's `Math` (`sqrt`, `exp`, `sin`, `cos`, `tanh`, `sinh`, `hypot`). The
  module's import object is literally `{ Math }`.
- **Assumed:** "no dependencies" means no code the project did not write is compiled in. A host import adds zero bytes.
  Also assumed: the hot path must not call out. It does not: the step uses tables; imports are called only when tuning
  and once per sample of a hit's Gaussian.
- **Why not the others:** hand-written `exp` and `sin` are new numerical code with their own error to prove, sitting
  under a physics claim checked to 0.1 percent. `std` contradicts a settled convention.
- **Side effect, wanted:** the per-mode multipliers are computed by the same `Math` the prototype used, in the same
  order of operations, so the Rust field can be compared with the JavaScript one bit for bit.
- **Flips if:** the solver must run in a host with no `Math` (a native wallpaper, phase "deferred"), or the owner reads
  "the solver has no page" as "the module has no imports". Then: hand-written functions, with their own check.
- **Cost of being wrong:** small. Seven functions, one file.

## D02. Does the solver know about rain?

- **Question:** the design left open whether the seeded rain lives in the solver or in the worker glue, "whichever
  keeps the exported verb set smaller".
- **Chose:** the glue. The solver has no random stream, no `seed`, and no `rain` verb. Rain, the press, the drop's
  terminal speed and crater width, and sleep are all JavaScript in the worker, choosing hits.
- **Assumed:** law 2 ("none needs the solver to know what a raindrop is") outranks the proposed interface table, which
  had `seed` and `rain` as solver verbs.
- **Flips if:** rain at very high rates makes the JavaScript side measurable in the step time. At 100 drops a second it
  is not expected to be; `t12` will say.
- **Cost of being wrong:** moving about 30 lines across the boundary.

## D03. The solver's verbs

- **Question:** what is the smallest export set that serves the page and every carried check?
- **Chose:** eight exports. `tune(gravity, tau, bounce, depth, viscosity, dt)`, `hit(x, y, momentum, width)`, `step()`,
  `wall()`, `still()`, `read(rows) -> peak`, and two pointers, `field()` and `heights()`.
- **Changed from the proposal:** `tune` takes six numbers, not three, because the frequency check runs at other depths,
  with no viscosity, and at a 1/960 s step. `step` advances the modes only and `wall` is its own verb, because the
  frequency check needs the periodic box with walls off, and because phase 2 deletes walls: it becomes "stop calling
  `wall`". Velocity is not computed in the solver: the glue differences two readings, as the prototype did. `seed` and
  `rain` are gone (D02).
- **Assumed:** a test-only path inside the shipped bytes is worse than one more verb.
- **Flips if:** the owner wants `step` to mean "one whole step, walls included" at the boundary.

## D04. Field size is a compile-time constant

- **Question:** does the module allocate, or take a size at run time?
- **Chose:** neither. 256 nodes of tank in a 512 box, fixed in the source; all state is one zeroed static (about 21 MB of
  linear memory, none of it in the file).
- **Assumed:** phase 1 only ever runs this size, which is true of every carried check. Phase 2 changes the constant.
- **Flips if:** two sizes must coexist in one build.

## D05. Skipped the Canvas 2D stepping stone

- **Question:** the handoff's build order says: first port the page to the project's own JavaScript on Canvas 2D with a
  fresh camera, run every check, then change the solver, then the renderer. Is the Canvas 2D renderer worth writing
  fresh (rounded footprints, hull, crease, painter's order) only to delete it?
- **Chose:** no. Step 1 is done with the JavaScript solver and the WebGL2 renderer together. The checks that prove the
  harness (`t01` to `t14`) read numbers, not pixels, so they do not depend on which renderer is behind them.
- **Assumed:** the purpose of that step was to prove the harness and to have a JavaScript baseline, not to own a second
  renderer. Both purposes are kept: the JavaScript solver is in `test/baseline/` and every check runs against it.
- **What is lost:** a like-for-like "our Canvas 2D against our WebGL2" draw time. The draw-time baseline is the
  prototype's own page instead, measured by the same runner.
- **Flips if:** the owner wants the Canvas 2D renderer as a fallback (an open decision, recommendation "none").
- **This departs from the written build order.** Flagged in the report.

## D06. The JavaScript solver stays in the tree, under `test/`

- **Question:** once the WebAssembly solver passes, is the JavaScript one deleted?
- **Chose:** kept as `test/baseline/solver.js`, behind the same eight-verb surface, built into a test page with
  `--solver js`. It ships in nothing.
- **Assumed:** the article needs the Rust-against-JavaScript number to be reproducible by a reader, which needs the
  baseline to exist in the repository.
- **Flips if:** the owner reads law 4 ("one path") as covering test instruments. Then delete it after the numbers are
  recorded and say the baseline is historical.

## D07. Phase 1 is a page, not a custom element

- **Question:** phase 0 says "an empty element builds to one file"; phase 4 says "the custom element as one file". Is
  phase 1 built as `<pitter-patter>` with attributes?
- **Chose:** no. Phase 1 is the prototype's page with its control panel. The element is phase 4.
- **Assumed:** "exact parity, nothing added" outranks the wording of phase 0.
- **Flips if:** the owner wants the attribute surface exercised early.

## D08. The page still drives the step clock

- **Question:** the proposed interface has the worker own the clock. Parity?
- **Chose:** the prototype's way: the page asks for one step per frame, at most two requests in flight. `step` is
  therefore a product message, not a test-only one.
- **Flips if:** phase 2, where the step rate is the owner's open decision.

## D09. The test door exists only in the test build

- **Question:** how do checks reach the field without the shipped page having a way in?
- **Chose:** two small hook files under `test/`, spliced into the page script and the worker's message table by the
  build when asked. The shipped file has neither. The page's script is wrapped in a block, so it leaves no globals.
- **Consequence:** the checks run on a build that differs from the shipped one by those two files. The solver bytes are
  identical in both.

## D10. Checks that need only the solver run with no page

- **Question:** what does "the solver alone, with no page" mean on a machine with no Node and no other WebAssembly host?
- **Chose:** headless Chrome on an empty document that holds the module and the check, and none of the product's page
  or worker code. `t01` (frequency) and `t05` (energy, volume, decay) run this way, plus a new `s02`: the drop field
  against the oracle, driven through the exports directly.
- **Assumed:** "no page" means "none of the page's code", not "no browser".
- **Flips if:** a standalone WebAssembly runtime is allowed on the host or in a container. That would be a stronger
  statement and is cheap to add later.

## D11. Energy is computed by the check, not by the product

- **Question:** the prototype's energy check called the solver's own `energy()`. Port it?
- **Chose:** no `energy` export. The check transforms the dumped field with its own small transform and sums the
  energy itself. Threshold unchanged (0.1 percent).
- **Assumed:** the convention "a check's truth must come from outside the code under test" applies. This is a stricter
  check than the prototype's, not a looser one.
- **Flips if:** never, short of the convention changing.

## D12. Pointer capture replaced by window listeners

- **Question:** the prototype wrapped `setPointerCapture` and `history.replaceState` in `try`/`catch` that continue. The
  conventions forbid a `catch` that continues. Which wins under "exact parity"?
- **Chose:** the convention. A press that starts on the water is followed by listeners on the window, which needs no
  capture and cannot throw on a synthetic pointer. `replaceState` is called bare.
- **Assumed:** parity is about what a person sees, and a drag that leaves the stage behaves the same either way.
- **Unverified:** real touch hardware. Only synthetic pointer events in headless Chrome.
- **Flips if:** a browser is found where the window listeners lose a drag that capture would have kept.

## D13. A non-finite reading stops the page

- **Question:** law 4 says a non-finite height stops the element; the prototype did not check. Add it under parity?
- **Chose:** yes. One sum per frame over the reading; if it is not finite the worker is terminated, the canvas removed,
  and one console line printed. Same path for a worker error and for a missing WebGL2.
- **Assumed:** a settled law outranks "nothing added".

## D14. Edges are analytic, on top of the browser's multisampling

- **Question:** how does a hand-written renderer draw the prototype's fine lines (down to 0.35 CSS pixels)?
- **Chose:** each line is a strip one pixel wider than the line; the fragment's distance from the centre gives its
  coverage, capped so a line narrower than a pixel never reaches full strength. The context also asks for the
  browser's own antialiasing, which smooths the fills.
- **Assumed:** the look is judged by eye (`t20`), so this needs to be close, not identical. Joins and caps are mitred and
  butt, where Canvas 2D drew round; at these widths the difference is under a pixel.
- **Flips if:** the owner sees it in the side-by-sides.

## D15. Fewer cuts per corner on small pillars

- **Question:** a rounded footprint needs points. How many at 128 rows, where a pillar is a few pixels wide?
- **Chose:** 8 cuts per quarter turn up to 32 rows, 5 at 64, 3 at 128.
- **Assumed:** invisible at that size; it is a cost knob, not a look.
- **Flips if:** `t12` shows the vertex count does not matter, in which case use 8 everywhere and delete the rule.

## D16. Where the checks find the oracle's fields (replaced by D29)

- **Chose:** a local file of paths, while the oracle sat outside the repository. D29 tracks the oracle and removes it.

## D17. The product is the vector build; one source serves both

- **Question:** the handoff says scalar first, measure, "only then try SIMD". Having measured, which build ships, and
  does the source fork into a scalar path and a vector path?
- **Measured first** (solver alone, per step, numbers in `docs/OPERATION.md`): JavaScript about 6.0 ms, Rust scalar about
  4.8 ms, Rust with hand-placed two-lane vectors about 3.2 ms. All three give the oracle's field to the same digits.
- **Chose:** ship the vector build. The source does not fork: every hot loop is written once over a lane type that is two
  `f64` under `simd128` and one without. `build.py --scalar` and `test/run.py --solver scalar` build the same source at
  lane width 1.
- **Assumed:** every browser the product could meet has `simd128` (Chrome 91, Firefox 89, per the engines' own notes;
  Safari was not checked from a primary source here). A browser without it cannot instantiate the module and the
  page stops with one message, which is the settled failure rule, not a fallback.
- **Assumed:** fused multiply-add ("relaxed SIMD") is off the table. It would change the last bit and break the exact
  comparison with the prototype, and its shipping status was not confirmed.
- **Flips if:** a target browser lacks `simd128`. Then the scalar build is the product and the vector build is deleted;
  the source already supports it.

## D18. Compiler auto-vectorisation was tried and rejected

- **Question:** is `-C target-feature=+simd128` on the plain scalar loops enough?
- **Measured:** no. It was slower than scalar: about 5.5 ms against 4.9 ms per step, one run each, same bench.
- **Chose:** explicit lanes (D17). The scalar loops no longer exist, so this number cannot be reproduced from the
  current source; it is recorded as a single historical sample and labelled so.
- **Not investigated:** why. A guess (runtime alias checks on raw pointers, or a poor choice in the row loop) would be
  only a guess.

## D19. Two step times are reported, and they answer different questions

- **Question:** "how long does a step take" has two honest answers that differ by about a millisecond. Which goes in
  the documents?
- **Measured:** the same solver takes about 3.2 to 3.4 ms per step run back to back, and reads about 4.2 to 5.3 ms when
  the page asks for one step per frame. The JavaScript baseline shows the same gap.
- **Chose:** report both, named. "Back to back" is what the arithmetic costs and is the fair figure for comparing
  solvers. "One per frame" is what the page experiences and is the figure that matters for law 5.
- **Assumed, unverified:** the gap comes from the processor between bursts (clock scaling, a slower core, or cold
  caches). Nothing here measures which. The claim made is only that pacing changes the reading.
- **Flips if:** someone compares a paced number with a back-to-back one. That is the wrong-question failure this log
  exists to prevent.

## D20. Lid creases end with a square reach instead of a round cap

- **Question:** the prototype's crease lines ended in round caps that met the outline. The first WebGL2 version ended
  them flat and left a visible gap.
- **Chose:** each open line reaches half its width past its last point. Closer to the prototype by eye; not identical.
- **Flips if:** the owner sees it in the side-by-sides. A true round cap is a few more triangles.

## D21. A working note kept until phase 1 was judged (closed)

- **Chose:** keep a handoff note until the owner had seen the result. Since removed.

## D22. Timing the prototype today instead of quoting it

- **Question:** the draw-time baseline in the documents was measured in an earlier session. Quote it, or measure again?
- **Chose:** measure again. The runner serves the prototype's own page and runs check 12 on it unchanged, on the same
  machine and browser and in the same session as the product's runs.
- **Assumed:** the prototype's page is the fair Canvas 2D baseline (see D05).

## D23. No browser multisampling; this amends D14

- **Question:** D14 asked the browser for its own antialiasing on top of the analytic edges. Is the second mechanism
  earning its cost?
- **Looked:** with it off, the pictures at 32 and 64 rows show no stair-stepping the builder could find at 4x zoom. The
  analytic edge does the visible work; the fill's own edge sits under the line's centre.
- **Measured, weakly:** draw time with the GPU's share (`b03`) went from about 3 to about 1 to 2 ms at 32 rows, but that
  bench is noisy enough (64 rows read slower than 128 in the same run) that it does not decide anything alone.
- **Chose:** off. One mechanism, not two, and a multisampled buffer at this size is memory and fill cost the page pays
  every frame (law 5).
- **Assumed:** the remaining aliasing (a fill edge under a line thinner than a pixel, at 128 rows) is invisible. The
  builder does not grade pictures; this is a guess about the owner's eye.
- **Flips if:** the owner sees jagged fills in the side-by-sides. It is one word in `web/render.js`.

## D24. The GPU-inclusive draw time is reported with its spread and not leaned on

- **Question:** check 12's "one draw" stops the clock when the commands are handed to the GPU. Is that the draw time?
- **Chose:** report two figures, named. "Page side" is what check 12 measures and is what competes with scrolling on
  the main thread. "With the GPU" (`b03`) reads a pixel back after each draw to force the frame to finish.
- **Caveat stated with the number:** the read-back adds its own round trip and behaves erratically in headless Chrome.
  The claim that the renderer keeps up rests on frames per second counted over 8 s, not on either draw figure.
- **Flips if:** a GPU timer query is available and trusted; that would replace `b03`.

## D25. The tank's size is a build option, 256 unless told otherwise (owner)

- **Question:** the owner asked what the laptop could carry at 512 and 1024 nodes, then, having settled on 256, whether
  to keep the means of building other sizes.
- **Chose (owner, 2026-12-26):** keep it. With no flag the solver is 256 nodes. `build.py --tank <nodes>` builds any
  other power of two, and nothing under 16.
- **How:** the crate reads `TANK` from the build's environment into a constant and refuses, at compile time, a size
  that is not a power of two or is under 16. One number, no list of allowed sizes, no run-time branch. The build writes
  the same number above the worker's and the page's scripts.
- **Assumed:** a build-time size is enough for now. A run-time size needs an allocator or a largest-case static, and the
  owner said compile time is fine.
- **Not done:** no size but 256 is held to the oracle; its reference fields are 512 by 512. No upper limit is set;
  memory decides (1024 nodes took about 1 GB in the browser).
- **Flips if:** the size has to change while the page runs, or a second size becomes a product and needs its own
  oracle case.

## D26. The rows control reaches one pillar per node (owner)

- **Question:** the prototype drew at most 128 rows on a 256 node tank. Having seen 256 and 512, where should the
  control stop?
- **Chose (owner, 2026-12-26):** 16, 32, 64, 128, 256 on the product; default still 32. 64 stays although it is the
  owner's least liked, so the control has no gap.
- **This departs from parity by one added step.** `t21` compares the prototype's row counts and still passes; `t11` now
  runs 256 rows as the control's far end and passes.
- **Measured:** 60 steps and 60 frames a second at 256 rows (`docs/OPERATION.md`).
- **Flips if:** a phone cannot hold 256 rows; then the far end becomes a setting of the build or the device.

## D27. A running side-by-side with the prototype (removed by D29)

- **Chose:** a generated page showing the prototype and the product running beside each other, for the owner's eye.
  Removed with the prototype.

## D28. Apache-2.0 (owner)

- **Question:** the repository had no license and is about to be public.
- **Chose (owner, 2026-12-28):** Apache-2.0, the license of the sibling Rust projects. `LICENSE` at the root, named in
  `README.md` and in the crate's manifest.
## D29. The oracle is tracked; the prototype and its checks are retired (owner)

- **Question:** the oracle and the prototype sat outside the repository, so a clone could not run the physics checks and
  the docs pointed at things a reader could not find.
- **Chose (owner, 2026-12-28):** the oracle moves to `test/oracle/` (its two header lines reworded, nothing else), with a
  script that writes the fields the checks use; numpy is the price of running the tests. The prototype stays out, so
  the parity check, the prototype's frame-rate baseline, the side-by-side pages, and the hash seal are removed.
- **Checked:** the generated fields equal the ones used throughout the build, value for value.
- **Lost:** nothing now holds the three solver builds to the same bits, or the picture's numbers to the prototype's.
  Both held when last measured (`docs/OPERATION.md`). Earlier entries that name those checks describe the build as it
  was.
## D30. The page opens raining, at full detail, in mono (owner)

- **Question:** what should a first visitor see?
- **Chose (owner, 2026-12-28):** rain on, 256 rows, cap 25 mm, scale 25, colour 0. The rest as before. The owner found
  this the most approachable start.
- **Consequence for the checks:** the page no longer opens still, so the page checks set their own start (rain off, 32
  rows, cap 50 mm, scale 10, colour 100, still water) and measure what they measured before. `t13` now says "with the
  rain off" where it said "at its default".
- **On a phone (owner's reading, 2026-12-28):** an iPhone 15 Pro showed about 5 to 5.2 ms a step and about 1 ms a draw
  on the page's own readout, level with the laptop or slightly ahead. One device, read by eye.
- **Flips if:** slower phones struggle; then the opening row count drops and the rest stays.

</log>
