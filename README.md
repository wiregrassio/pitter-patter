# Pitter-Patter

Rain on water, for the back of a web page. A field of pillars that rises and falls with real water waves: drops land,
rings spread, long waves outrun short ones, and fine ripples race ahead on surface tension, because the waves are solved
from the actual equations and not faked.

**Status: pre-code.** A working JavaScript prototype exists (private, not in this repository). The product, a port to Rust
(WebAssembly) and WebGL2 packaged as one custom element, is not built yet. Nothing here can be installed today.

## Why it is different

Most ripple effects on the web average each point with its neighbours. That gives rings, but every wave travels at one
speed, which real water never does. Pitter-Patter treats the surface as what it is, a sum of waves, and moves each one
forward exactly on every step. The result is checked against an independent reference solver: in the prototype, wave
frequencies agree to better than 0.00001 percent and the full field after a raindrop to 0.0000 percent rms
(`docs/OPERATION.md` has the numbers and how they were taken).

## The ideas

| Idea | Meaning |
|---|---|
| One field | The water is two arrays: height and surface potential. |
| One verb | Everything that disturbs it is a hit: a parcel of momentum at a place. Rain, a stone, a pointer's wake. |
| Exact step | Each wave mode is advanced exactly, at any step length. |
| Picture apart | Pillar height, brightness, and colour are computed from a copy. Nothing seen can change the water. |
| No dependencies | No libraries, no framework, no third-party code. |

## Build and test

Not yet. Commands will be in `docs/OPERATION.md` when they exist.

## Documents

- `docs/PHILOSOPHY.md`: the five laws the design answers to.
- `docs/DESIGN.md`: how the water, the picture, and the backdrop work, and why.
- `docs/INTERFACE.md`: the proposed element, worker, and solver surfaces.
- `docs/OPERATION.md`: measured numbers.
- `docs/BACKLOG.md`: the plan, the open decisions, and the limits.

## Limits

Linear water of even depth. No splashes, no breaking waves, no objects. See `docs/BACKLOG.md`.

## License

Not yet chosen.
