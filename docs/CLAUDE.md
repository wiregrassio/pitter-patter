<purpose>
# docs/

Pitter-Patter's design documents: the laws, the mechanism, the contract surface, the conventions, how to run and measure
it, the open work, and the decisions made while building. Phase 1 (parity with the prototype) is built; later phases are not.
</purpose>

<files>
## Files

| File | Purpose |
|------|---------|
| `PHILOSOPHY.md` | The five laws: the oracle is the authority, one field and one verb, the picture never feeds back, straight razor, the backdrop never costs the page. |
| `DESIGN.md` | The water (exact modal update), the hit, randomness, walls then wrap, the solver/worker/page split, the picture, the backdrop, verification. |
| `INTERFACE.md` | What exists: the solver's eight exports and seven imports, worker messages, the page's controls, failure and lifecycle, the test hook. The element is still `[PROPOSED]`. |
| `CONVENTIONS.md` | Layout, tooling (Rust to WebAssembly, plain JavaScript, Python and headless Chrome, no Node), naming, code style, test rules, git. |
| `OPERATION.md` | Build, test, use, requirements, and every measured number with its conditions. |
| `BACKLOG.md` | **Start here for work.** Phases 0 to 4 with their done-when and status, open decisions, design limits, deferred work, defects. |
| `rain.png` | The picture in `README.md`: rain at 32 rows, from check `t20`. |
| `DECISIONS.md` | The decision log for phases 0 and 1 and what followed: each entry states the question answered, what was assumed, and what would flip it. Append only. |
</files>

<contracts>
## Contracts

- A fact has one home: law in PHILOSOPHY, why in DESIGN, contract in INTERFACE, numbers in OPERATION, unbuilt or undecided
  in BACKLOG.
- `[PROPOSED]` marks a guess. It is removed in the change that makes the thing real, and never treated as settled before.
- A measured number without its machine, browser, build, and method is not written down.
- No em or en dashes.
</contracts>
