# Interface

What Pitter-Patter exposes. Pre-code: nothing here is frozen. Every item tagged `[PROPOSED]` is an educated guess taken from
the working surface of the private prototype the product is ported from; the decision lives in `docs/BACKLOG.md` under Open decisions. When code lands,
this file is rewritten to describe only what exists, each row citing where it is enforced.

<boundaries>

## The boundaries

Three, from the inside out. Each is a closed vocabulary (law 2): if a thing cannot be said in it, it cannot be done.

| Boundary | Between | Carries |
|---|---|---|
| Solver exports | the WebAssembly module and whatever drives it | numbers and pointers into the module's memory |
| Worker messages | the worker and the page | settings, pointer hits, readings |
| The element | a web page and Pitter-Patter | attributes and nothing else |

</boundaries>

<solver>

## Solver exports

`[PROPOSED]` Plain functions, no binding generator, no strings, no allocation visible to the caller. Units are SI: metres,
seconds, kilograms. Positions are fractions of the field side, 0 to 1.

| Verb | Shape | Meaning |
|---|---|---|
| `seed` | `(seed: u32)` | Clear the field to flat and restart the random stream. |
| `tune` | `(gravity, tau, bounce)` | Set gravity in m/s^2, the shared decay time constant in seconds (0 means none), and wall bounce 0 to 1 (phase 1 only; gone when the field wraps). Rebuilds the per-mode multipliers. |
| `rain` | `(rate, size, size_spread, gap_spread)` | Drops per second, mean diameter in metres, the two spreads as shares of their means. Rate 0 is no rain. |
| `hit` | `(x, y, momentum, width)` | Add one Gaussian parcel of momentum. The only load. |
| `step` | `()` | Advance one step: due raindrops become hits, then every mode advances exactly. |
| `still` | `()` | Clear the field to flat, keep the stream. |
| `read` | `(rows) -> peak` | Fill the reading buffers with `rows x rows` block-mean heights and velocities; return the largest height magnitude. |
| `heights`, `velocities` | `() -> ptr` | Where the reading buffers are in the module's memory (`f32`). |
| `field` | `() -> ptr` | Where `a` and `phi` are. For tests against the oracle; the page never calls it (law 3). |

Not in the vocabulary, on purpose: anything about pillars, pointers, time of day, sleep, or the look.

**Trust.** The solver trusts its caller. Arguments are not validated or clamped (law 4): a negative width or a `rows`
that does not divide the field is the caller's bug and may produce non-finite output, which the element treats as fatal.

</solver>

<worker>

## Worker messages

`[PROPOSED]` The prototype's messages, minus what phase 3 removes.

| To worker | Fields | Meaning |
|---|---|---|
| `set` | the physical settings | Apply `tune` and `rain`. |
| `reset` | `seed` | `seed`. |
| `still` | | `still`. |
| `hit` | `x`, `y`, `momentum`, `width` | One hit, from a wake or a stone. Replaces the prototype's `press`, `lift`, and `drop`. |
| `step` | `n`, `rows` | Tests only: advance `n` steps now and reply with a reading. |
| `dump` | | Tests only: reply with `a` and `phi`. |

| To page | Fields | Meaning |
|---|---|---|
| reading | `h`, `v`, `rows`, `active`, `steps` | Heights in metres, velocities in m/s, whether the water is awake, the step count. |

The worker owns the step clock and sleep. A page that stops listening loses readings; nothing queues (law 5).

</worker>

<element>

## The element

`[PROPOSED]` `<pitter-patter>`, a custom element. Attributes are the whole interface; names and ranges come from the
prototype's controls as the owner last set them.

| Attribute | Range | Default | Meaning |
|---|---|---|---|
| `rain` | `on`, `off` | `off` | Whether drops fall. |
| `rate` | 0.25 to 100 per second, ladder | 2 | Drops per second over the field. |
| `drop` | 2.5 to 25 mm | 5 | Mean drop diameter. |
| `size-spread`, `timing-spread` | 0 to 50 percent of the mean | 30 | Shown to people as the real deviation in mm and seconds. |
| `stiffness` | 10 to 100 percent | 100 | Gravity as a share of Earth's. |
| `damping` | none, 50, 20, 10, 5, 2, 1, 0.5 s | 5 | Decay time constant. None is allowed (law 4). |
| `rows` | 16, 32, 64, 128 | 32 | Pillars across. Becomes a pitch when the field scrolls. |
| `max-displacement` | 5 to 100 mm | 50 | Cap on the drawn wave, up and down. |
| `scale` | 1 to 25 times | 10 | Display gain on the wave. |
| `shimmer` | 0 to 200 percent | 100 | Steepness of the brightness curve. Rescaling to 0 to 100 with 50 as today's 100 is an open decision. |
| `colour` | 0 to 200 percent | 100 in phase 1; 0 (mono) proposed for the product | Velocity tint. |
| `line`, `gap` | percent of pitch | 6, 20 | Stroke weight and space between pillars. |
| `theme` | `dark`, `light` | `dark` | |
| `pointer` | `off`, `wake`, `stone` | undecided | Phase 3. Phase 1 has the prototype's press instead. |
| `wall-bounce` | 0 to 1 | 0.5 | Phase 1 only. |
| `seed` | integer | from the clock | Reproduces a run. |
| `backdrop` | present or absent | absent | Fill the window behind the page and scroll with it. Phase 2. |

**Failure.** One behaviour for every unmet requirement (no WebGL2, no WebAssembly, no worker, a non-finite reading): the
element stops, draws nothing, and reports once on the console with the reason. A fallback renderer is an open decision,
not part of the first build.

**Lifecycle.** Connected: start asleep on flat water. Hidden tab or reduced motion: no steps. Disconnected: the worker is
terminated; nothing is saved, and reconnecting starts fresh.

</element>

<test-hook>

## Test hook

`[PROPOSED]` The prototype exposes `window.T` (`pause`, `run(n)`, `dump()`, `core()`, `stat`, `set`, `where`, `send`) for
the headless runner. The product keeps an equivalent that is present only in the test build, so the shipped element has no
door into the field.

</test-hook>
