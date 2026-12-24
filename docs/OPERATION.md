# Operation

Building, using, and measuring Pitter-Patter. Pre-code: there is no product to build yet. This file holds what is true
today (what the private JavaScript prototype measured) and placeholders the builder fills in with exact commands as
each exists. Every measured number for the project lives here, with the conditions that produced it.

<build>

## Build

Placeholder. Exact commands go here when they exist: toolchain install and pin, solver build, page build, where the output
lands.

</build>

<use>

## Use

Placeholder. How a page includes the element, the attribute table by reference to `docs/INTERFACE.md`, and the backdrop
mode.

</use>

<requirements>

## Requirements

Placeholder for what the code enforces. Intended: a browser with WebGL2, WebAssembly, and workers; nothing else. An unmet
requirement stops the element with one console message (`docs/PHILOSOPHY.md`, law 4).

</requirements>

<measured>

## Measured numbers

### The prototype (the baseline to beat or match)

Conditions for every row: the prototype's last version, built 2026-12-24, one self-contained file of 68 KB; Apple M4, macOS 15.7.2; Chrome 159 headless at device
scale 2, window 1400 by 900; solver in plain JavaScript in a worker on a 512 by 512 box at 60 steps a second; Canvas 2D
drawing; rain at 100 drops a second of 5 mm. Method: check `t12`, 3 s settle then 8 s counted, run alone. One
run per row, so these are single samples, not distributions.

| Rows | Steps per second | Frames per second | One step | One draw |
|---|---|---|---|---|
| 32 | 59.99 | 59.99 | 6.89 ms | 0.72 ms |
| 64 | 59.99 | 59.87 | 6.53 ms | 2.49 ms |
| 128 | 59.74 | 59.37 | 8.17 ms | 8.33 ms |

The 128 row figure is not stable. Other runs of the same build on the same machine measured 47.4 frames a second with
other tests running beside it, and 37.5 run alone with a 13.8 ms draw. Treat 128 rows on Canvas 2D as at its limit.

Physics, same build, against the oracle:

| Check | Measured | Threshold |
|---|---|---|
| Single-wave frequency, 0.85 to 50 cm | error under 0.00001 percent | 0.1 percent |
| Full field after one 5 mm drop, 1 s and 2 s, bounce 0, 0.5, 1 | 0.0000 percent rms | 1 percent rms |
| Energy kept, bounce 1, no losses, 10 s | 1.00000000 | within 0.1 percent |
| Energy left after one damping time constant (2 s, constant 2 s) | 0.135335 of the start | `e^-2` = 0.135335, height at `1/e` |
| Drop size and timing deviations as shown against as drawn | within 1 percent | 5 percent |

### Estimates, not measurements

Nothing below has been built or run. Each was derived from the baseline above and is here so it can be checked and then
replaced by a measurement or deleted.

| Claim | Basis |
|---|---|
| A wrapped 256 by 256 box costs about a quarter of the 512 box per step (about 1.8 ms in JavaScript) | a quarter of the nodes, no wall step |
| The solver in WebAssembly with SIMD is 2 to 4 times faster than the JavaScript one | general experience, no run |
| The whole shipped file is 15 to 30 KB, under 10 KB compressed | the prototype is 68 KB with a third-party kernel and controls included |
| A mid-range phone is 3 to 5 times slower than the M4 | assumption |

### The product

Placeholder. First entries owed by phase 1: step time of the WebAssembly solver against the JavaScript one on the same
box, same machine, same method; draw time of the WebGL2 renderer at 32, 64, and 128 rows; size of the module and of the
built file.

</measured>
