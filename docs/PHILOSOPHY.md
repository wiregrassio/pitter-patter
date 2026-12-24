# Philosophy

This is the project's constitution. Every architectural choice traces to one of the laws below. A design that contradicts
a law is a bug in the design, not an argument to relax the law.

The context that produced these rules: Pitter-Patter is rain on water, drawn as a field of pillars behind a web page. Two
things can go wrong, and both are worse than not shipping. The first is a backdrop that costs the page: one that janks the
scroll, holds a core while nothing moves, or drains a phone. The second is a physics claim that is not true. The project's
whole reason to exist beside the many ripple effects on the web is that its waves are the real linear water waves, solved
exactly and checked against an independent reference. A number that was nudged to pass makes the claim false, and a false
claim is the product failing. Pre-code: the laws are settled, the mechanisms that will embody them are described in
`docs/DESIGN.md`.

<the-oracle>

## 1. The oracle is the authority

**Every physics number answers to a reference the builder cannot write. When the product and the oracle disagree, the
product is wrong.**

The oracle is an independent solver in another language, with its own transform, written
before any product code. Frequencies, full fields after a drop, energy, and decay are compared against it or against the
closed-form value, with thresholds stated in `docs/DESIGN.md` (Verification) and never loosened. The oracle is frozen: it
is never edited to fit the product.

A check that cannot pass is reported, with its number, as a failure. It is not reworded, re-thresholded, or made to pass
by a value the product itself supplies. If the oracle looks wrong, work stops and the owner hears why. This is forging
versus fixing applied to physics: the verifier sits outside the write authority of the thing it verifies.

Measured claims follow the same rule. A speed, a size, or a frame rate appears in a document only with the machine, the
browser, and the method that produced it. An estimate is labelled an estimate.

</the-oracle>

<one-field-one-verb>

## 2. One field, one verb

**The water is one linear field. Everything that disturbs it is the same operation: a hit, a Gaussian parcel of momentum
at a place.**

The field is two arrays, height above rest and surface potential, advanced exactly for every wave mode on every step. Rain
is hits at seeded places and times. A stone is one large hit. A wake is a trail of hits whose momentum follows the
pointer's travel. The prototype's press was a hit repeated every step. None of these is a second primitive, and none needs
the solver to know what a raindrop or a pointer is.

The payoff is a surface small enough to test completely. The solver's vocabulary is a handful of verbs (seed, tune, hit,
step, still, read). A new effect is a new way of choosing hits, written outside the solver, and it inherits the solver's
proof for free. When a proposed feature would need a second field, a second kind of load, or a branch inside the update,
it is a different problem (an uneven bottom is one: see `docs/BACKLOG.md`) and does not grow this primitive.

</one-field-one-verb>

<picture-never-feeds-back>

## 3. The picture never feeds back

**The solver has no page, and nothing the eye sees can change the water.**

The solver is numbers in and numbers out: no DOM, no canvas, no clock, no pointer events. It runs in a worker and hands
the page block-averaged heights and velocities. Everything after that (the cap on drawn displacement, scale, shimmer,
colour, line, gap, how many pillars) is arithmetic on a copy. The page never holds the field.

This is what lets one field serve any look, lets the same solver bytes be tested without a page, and keeps the oracle's
verdict meaningful: no slider on the picture side can make a correct field wrong or a wrong field look correct to a test.
Loudness is the standing temptation. Real rain is faint, and the honest way to make it louder is a display gain marked as
such, never a quiet change to the physics.

</picture-never-feeds-back>

<straight-razor>

## 4. Straight razor

**No guard, no fallback, no dependency. A setting does what it says, and there is one path through the code.**

No libraries at run time or build time beyond the compiler: the solver crate depends on nothing, the page code imports
nothing, and no third-party source is copied in. Every byte shipped is one the project wrote and can explain.

No guards on the owner's behalf. Damping set to none means waves on a wrapped field never die, and that is the caller's
choice to make. Inputs are not clamped to keep the result pretty. The one clamp in the system is the drawn displacement
cap, and it is a look, on the picture side of law 3.

No silent second path. A wrong value from the solver (a non-finite height) stops the element; it is not smoothed over, and
no default stands in for a missing input. Whether a browser without the renderer's requirements gets a second renderer is
not settled (`docs/BACKLOG.md`, Open decisions); if one is ever added it is a second product, tested as fully as the first.

</straight-razor>

<never-cost-the-page>

## 5. The backdrop never costs the page

**The page's scroll and input come first. The water yields, sleeps, and stops; the page never waits on it.**

The solver runs off the main thread. Water that is still costs nothing: a flat field takes no steps and triggers no
redraws. A hidden tab stops the clock. Reduced-motion is honoured. Scrolling moves a view across
a field that wraps, so a long page costs the same as a short one, and only what is visible is drawn. The element never
captures a touch that would scroll the page.

When the machine cannot keep up, the water falls behind and drops steps; it does not queue them, and it does not slow the
page to catch up. Forward motion belongs to the page.

</never-cost-the-page>

---

<how-the-laws-relate>

## How the laws relate

One field with one verb (2) is what makes the oracle (1) sufficient: a single update and a single kind of load can be
checked completely, and every effect built from hits inherits that check. The picture never feeding back (3) keeps the
checked thing and the seen thing separate, so tuning the look cannot disturb the proof. The straight razor (4) keeps the
set of paths at one, which is the only reason "it passed" means "it works": there is no fallback that the tests did not
exercise. Never costing the page (5) is the one law that faces outward, and the others make it cheap to keep: a solver
with no page (3) moves to a worker without change, and a single small primitive (2) is small enough to sleep, stop, and
restart with no state worth saving.

</how-the-laws-relate>
