# Pitter-Patter

Rain on water, for the back of a web page. A field of pillars that rises and falls with real water waves: drops land,
rings spread, long waves outrun short ones, and fine ripples race ahead on surface tension, because the waves are solved
from the actual equations and not faked.

**Status: phase 1 of 4.** The water runs: a 1 m tank with walls, rain, and a press, as one page that opens from disk,
drawn at anything from 16 by 16 pillars to one pillar for each of the solver's 65,536 nodes. The
solver is Rust compiled to WebAssembly and the picture is hand-written WebGL2, a port of a private JavaScript prototype
with nothing added. Not built yet: the wrapped field that scrolls with a page, the pointer's wake, and the packaged
custom element. There is nothing to install today.

## Why it is different

Most ripple effects on the web average each point with its neighbours. That gives rings, but every wave travels at one
speed, which real water never does. Pitter-Patter treats the surface as what it is, a sum of waves, and moves each one
forward exactly on every step. The result is checked against an independent reference solver: wave frequencies agree
to better than 0.00001 percent and the full field after a raindrop to 0.000003 percent rms (`docs/OPERATION.md` has the
numbers and how they were taken).

## The ideas

| Idea | Meaning |
|---|---|
| One field | The water is two arrays: height and surface potential. |
| One verb | Everything that disturbs it is a hit: a parcel of momentum at a place. Rain, a stone, a pointer's wake. |
| Exact step | Each wave mode is advanced exactly, at any step length. |
| Picture apart | Pillar height, brightness, and colour are computed from a copy. Nothing seen can change the water. |
| No dependencies | No libraries, no framework, no third-party code. |

## Build and test

```
python3 build.py              # compiles the solver in a pinned Rust container, writes dist/pitter-patter.html
python3 test/run.py           # every check, in headless Chrome
python3 build.py --tank 512   # the same page on a tank of another size: any power of two from 16 up
```

Needs Docker, Python 3, and Chrome; nothing is installed on the host. The physics checks also need the oracle's
reference fields, which are not in this repository yet, and say so when they cannot run. Details: `docs/OPERATION.md`.

## Documents

- `docs/PHILOSOPHY.md`: the five laws the design answers to.
- `docs/DESIGN.md`: how the water, the picture, and the backdrop work, and why.
- `docs/INTERFACE.md`: the solver, worker, and page surfaces as built, and the proposed element.
- `docs/OPERATION.md`: measured numbers.
- `docs/BACKLOG.md`: the plan, the open decisions, and the limits.
- `docs/DECISIONS.md`: what the builder decided along the way, and what would reverse each decision.

## Limits

Linear water of even depth. No splashes, no breaking waves, no objects. See `docs/BACKLOG.md`.

## License

Not yet chosen.
