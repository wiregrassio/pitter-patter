<purpose>
# docs/

Pitter-Patter's design documents: the laws, the mechanism, the contract surface, the conventions, how to run and measure
it, and the open work. Pre-code: written from a working prototype and the owner's decisions, before any product code.
</purpose>

<files>
## Files

| File | Purpose |
|------|---------|
| `PHILOSOPHY.md` | The five laws: the oracle is the authority, one field and one verb, the picture never feeds back, straight razor, the backdrop never costs the page. |
| `DESIGN.md` | The water (exact modal update), the hit, randomness, walls then wrap, the solver/worker/page split, the picture, the backdrop, verification. |
| `INTERFACE.md` | Solver exports, worker messages, the element's attributes, failure and lifecycle. All `[PROPOSED]` until code exists. |
| `CONVENTIONS.md` | Layout, tooling (Rust to WebAssembly, plain JavaScript, Python and headless Chrome, no Node), naming, code style, test rules, git. |
| `OPERATION.md` | Placeholders for build and use, and every measured number with its conditions. |
| `BACKLOG.md` | **Start here for work.** Phases 0 to 4 with their done-when, open decisions, design limits, deferred work, defects. |
</files>

<contracts>
## Contracts

- A fact has one home: law in PHILOSOPHY, why in DESIGN, contract in INTERFACE, numbers in OPERATION, unbuilt or undecided
  in BACKLOG.
- `[PROPOSED]` marks a guess. It is removed in the change that makes the thing real, and never treated as settled before.
- A measured number without its machine, browser, build, and method is not written down.
- No em or en dashes.
</contracts>
