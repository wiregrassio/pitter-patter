# Backlog

Where open work starts. Phases in order, the decisions still open, the permanent limits, deferred work with its trigger,
and known defects. Phases 0 and 1 are built. Laws are
`docs/PHILOSOPHY.md` by number.

<phases>

## Phases

Each phase ends with every earlier check still passing and its own numbers in `docs/OPERATION.md`.

### Phase 0: ground (done)

- A pinned Rust container (Docker) that compiles the solver to `wasm32-unknown-unknown`. Nothing installed on the host.
- Repository skeleton, `build.py`, the headless Chrome test runner, the dash gate.
- Camera and frame loop written fresh. No third-party code.

Done when: an empty element builds to one file, opens from disk in headless Chrome, and the runner reports on it.

Status: done, with one reading of the wording. What builds is a page, not yet a custom element; the element is phase 4
(`docs/DECISIONS.md`, D07).

### Phase 1: parity (built)

Recreate exactly what the prototype's last version does, in the new languages: the solver in Rust as WebAssembly, the picture in WebGL2,
the same controls with the same ranges and defaults, the tank with walls, the press. No new behaviour and none removed.

Done when:
- Every check in `docs/DESIGN.md`, Verification, passes against the new build, thresholds unchanged: `t01` waves, `t02` drop field, `t05`
  energy and decay, `t10` spreads, `t11` every control at both ends, `t12` frame rate, `t13` flat and asleep, `t14` press.
- The solver alone, with no page, matches the oracle fields.
- Side-by-side pictures of old and new exist for the owner to judge (`t20`).
- Step time old against new, draw time, and file sizes are measured and recorded.

Status, with numbers in `docs/OPERATION.md`:
- Every check passes on the product build, thresholds unchanged, and on the scalar and JavaScript builds of the solver.
- The solver alone matches the oracle's fields (`s02`).
- What the picture is handed matches the prototype's pillar for pillar, exactly (`t21`).
- Side-by-side pictures exist (`python3 test/sides.py`). The owner ran the product on 2026-12-25 and called the look
  good; a point-by-point verdict against the prototype's pictures was not given. Known differences a close look will
  find: line joins and ends are not Canvas 2D's round ones, and the background is opaque.
- Added after parity, on the owner's word: the rows control reaches 256, one pillar per node (the prototype stopped at
  128), and the tank's size is a build option (`docs/DECISIONS.md`, D25 and D26).
- Not done, and not checkable from the builder's seat: a real touch screen, a phone, any browser but Chrome.

### Phase 2: the field

Wrap the water and let it scroll. Decided by the owner: the field wraps, and it scrolls with the page both up and down.
The 256 by 256 periodic box, no walls and no margin; the backdrop mode filling the window behind the content; the view
sliding over the field with page scroll; only visible pillars drawn, so page length does not change the load; a step rate
the owner picks (30 a second may be enough). Mechanism: `docs/DESIGN.md`, Boundaries and The backdrop.

Done when: the wrapped solver matches the oracle's periodic case; scrolling a long page costs the same per frame as a
short one, measured; a hidden tab and still water take zero steps; walls are deleted or kept by an explicit decision.

### Phase 3: the pointer and the look

Decided by the owner. Remove the press-and-drag. Add the wake: always on, no click needed, force equal to the speed the
pointer is moving, so a still pointer leaves no sign and a moving one leaves a wake across the page. The wake is optional.
Add a second mode where a click is like throwing a stone in a pond. Make mono the default look for rain; colour stays as
an option (it is best when the settings get strange). Mechanism: `docs/DESIGN.md`, The hit.

Done when: a still pointer leaves the field bit-identical to no pointer; wake and stone are each only hits (law 2); the
owner has tuned wake strength and stone size by eye.

### Phase 4: the package

The custom element as one file, a demo page with the controls, a README with measured numbers, a license, the oracle published.

Done when: a stranger can add one script and one tag to a page and get the backdrop, and every number in the README is in
`docs/OPERATION.md` with its conditions.

</phases>

<open-decisions>

## Open decisions

The owner's to make, and none of them blocks phases 0 and 1. Getting parity running on the owner's machine comes first;
these wait until the phase that needs them. Do not raise them early. Until one is made, the recommendation stands as
`[PROPOSED]` in the other documents.

| Decision | Recommendation | Why it is open |
|---|---|---|
| License | Apache-2.0 | Not chosen. Needed before the first public push. |
| Walls after the field wraps | Delete | Two boundary modes are two products (law 4). The walled tank would survive only in the private prototype. |
| Publishing the oracle | Track the oracle and a script that regenerates its reference fields, before phase 4 | The prototype and the oracle are private and outside this repository, so a clone cannot run the physics checks or the parity check: they report `NOT RUN`. The claims rest on the oracle; putting a copy in a tracked path is the owner's act, not the builder's. |
| Renderer fallback | None | The owner will come back to this. Not before phase 4. |
| Shimmer and colour ranges | 0 to 100 with 50 where 100 is today | Asked and not yet answered. A relabel: the look at default is unchanged. |
| The JavaScript baseline solver | Keep, under `test/baseline/` | It makes the Rust-against-JavaScript number reproducible and is a second implementation for the checks. It is also a second solver to keep in step (`docs/DECISIONS.md`, D06). |
| Step rate | 30 per second, drawn every frame | Exact stepping makes it free of error; the pointer responds one frame later. Owner said 30 may be enough. |
| Millimetres per CSS pixel in backdrop mode | Undecided | Sets pillar size on screen and how much of a tile one screen shows. |
| Touch: scroll against wake | Undecided | A drag that scrolls the page is taken by the browser. Whether scroll motion itself should leave a wake is a design call. |
| Default pointer mode | Undecided | Wake, stone, or off. |
| Wake strength and stone size | By eye, with the owner | Looks, not physics. |
| Publishing to npm | Deferred | Needs a tool this machine does not have and will not get. A script tag and a file work without it. |
| The name | `pitter-patter` | Not checked for availability anywhere. |

</open-decisions>

<design-limits>

## Design limits

Permanent choices and what they cost.

### Physics

- **Linear water only.** No breaking waves, crowns, jets, bubbles, or second bodies. The surface is one continuous sheet.
  Violent impacts are drawn as the linear response to their momentum.
- **Even depth.** Depth is one multiplier per wave mode. An uneven bottom is a different solver (see Deferred work), not a
  setting.
- **A drop's own water is ignored.** At terminal speed its momentum dominates its volume.
- **Drops narrower than one node are drawn one node wide** (3.9 mm on the prototype's grid), so their ripples start
  slightly too broad.
- **Large drops are not rain.** Real drops break up above about 6 mm. The slider reaches 25 mm (8 g, a crater about
  42 mm wide) because the owner wants the range; the terminal-speed formula is being used outside where it was fitted.
- **Real rain is faint.** A 5 mm drop dents water about 1.7 mm. The picture is made louder by a display gain (scale), on
  the picture side of law 3, never by changing the physics.

### The wrapped field

- **Ripples wrap.** What leaves one edge enters the opposite one.
- **Damping at none rings forever** on a wrapped field. Allowed, at the caller's risk (law 4).
- **The field repeats.** Scroll one tile and the same patch returns, changed only by the time that passed.

### The element

- **Needs WebAssembly's 128-bit vectors and WebGL2.** A browser without either gets nothing and one console line.
- **No degraded mode.** A browser without the requirements gets nothing and one console line, unless a fallback renderer is
  later decided on (Open decisions).
- **Nothing is saved.** Disconnect, reload, or a hidden tab long enough to be discarded all start from flat water.
- **Steps are dropped, never queued,** when the machine falls behind.
- **Not tested on a real touch screen or a phone GPU** from this machine. Headless Chrome with synthetic pointer events
  is the limit of what the builder can check; the rest needs the owner's hands.

</design-limits>

<deferred>

## Deferred work

### Uneven bottom

Depth that varies across the field, the successor to the prototype's puddles. Needs a shallow-water solver (loses the
short-wave physics) or a blended-depth spectral method (costly). A second primitive under law 2.

**When:** when the owner wants it enough to accept a second solver and a second oracle.

### Swell

A slow background wave under the rain. Expressible as initial conditions or as hits; no solver change expected.

**When:** after phase 3, if the rain alone looks too still.

### Native wallpaper and screen saver

A macOS screen saver or live desktop, an iOS app. iOS has no public way to run a live lock-screen wallpaper.

**When:** after phase 4, as a separate project consuming the same solver.

### The arena: Pitter-Patter as the engine, rain as one demo

The owner's direction, recorded and not built. All `[PROPOSED]`. What exists is a 2D field solver in Rust and a renderer
that draws whatever field it is handed: a convenient, accurate way to show things moving on the surface of a liquid.
Rain on a tank is the first demo of it, not the product. A source is a point with an x and y that pushes on the field
(today's press, moved by code instead of a finger); what moves the points is up to the demo. The work is to break
things and learn from what breaks. A slow frame rate is a result, not a failure.

**Everything is a slider.** Grid size, rows drawn, step rate, a frame rate cap, cores used. Defaults are safe for a
phone (the cap starts low, around 15 frames a second); the user turns them up and the engine takes what it is given.
Each size tried gets its measured number in `docs/OPERATION.md`: 256, 512, 1024, with step time and frames per second.
The grid size is a build option today (`build.py --tank`, any power of two from 16 up), not yet a run-time setting.

**Demos, cheapest first:**
- **Oscillators.** Placed points that push up and down at a set frequency, each radiating rings; several interfere. A
  speaker simulator. One sinusoidal hit per step per source; no solver change.
- **Orbiting bodies.** Two or three points that attract each other, each a held press that moves. They radiate, spiral
  in, and merge; the field settles for a second or two, then three more launch from the perimeter. How the bodies act
  on each other, and how fast they lose energy, are our rules and are knobs. Three bodies being chaotic is the point.
- **Rain.** What is built today.

**Native resolution.** Tried and settled by the owner on 2026-12-26 (`docs/OPERATION.md`, Larger tanks). The product
stays a 256 tank drawn at up to 256 rows: a 512 tank at 512 rows stutters on a laptop (50 frames a second), and 1024
runs at a quarter speed. What the owner saw, by rows: 16 and 32 read as pillars and are the stylised looks, 32 the
default and the pick for a page backdrop; 64 is the least liked, neither stylised nor detailed, kept so the control has
no gap; from 128 up the picture reads as a surface, and 256 is the pick for detail. Since pillars at 256 already read
as a mesh and hold 60 frames a second, a mesh renderer is not needed. A wrapped field has no margin, so a wrapped 512
field would cost about what the walled 256 tank costs today.

**Small tanks.** A 16 or 32 node tank steps in hundredths of a millisecond: a kiosk screen or a microcontroller class
of machine. Not tried on one.

**Where it runs.** The solver is plain Rust; the browser is the convenient display. The same crate can build native and
use every core, or run on a server and send frames or fields to a browser. The owner's desktop (16 cores, two GPUs) is
the headroom when the laptop runs out.

**When:** the owner's word. Phases 2 to 4 above were written for the backdrop alone and need rereading against this
before any is started. This reopens "Objects" below.

### Objects, wind, slanted rain

In an earlier prototype, cut on purpose. Objects as wave sources are reopened by the arena, above.

**When:** not planned.

</deferred>

<defects>

## Known defects

None known. Things a reader might take for defects, and are not:

- A clone without the oracle's reference fields cannot run `t01`, `t02`, `t05`, `s02`, or `t21`. See Open decisions.
- The step time the page shows is higher than the solver's back-to-back time (`docs/OPERATION.md`).

</defects>
