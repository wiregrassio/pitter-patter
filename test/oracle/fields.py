"""Run the oracle at the product's lattice (256 nodes) and write test/out/refs.js, the fields the checks compare against.
Run: python3 test/oracle/fields.py (needs numpy)     The oracle is imported, never edited."""
import base64, json
from pathlib import Path
import numpy as np
import reference as R

OUT = Path(__file__).resolve().parent.parent / "out"

def b64(u): return base64.b64encode(np.ascontiguousarray(u, dtype="<f4").tobytes()).decode()
ref = {}
ms = [235, 167, 117, 67, 40, 20, 10, 4]                 # box modes: wavelength = 2 m / m
ref["waves"] = [{"m": m, "cm": 200 / m, "omega": float(R.omega(np.pi * m))} for m in ms]
d = 0.005; v = float(R.terminal(d)); p, s = R.drop(d, v); ref["drop"] = {"d": d, "v": v, "p": float(p), "s": float(s)}
ref["t2"] = {}                                          # one 5 mm drop at terminal speed, after 1 s and 2 s, at three wall settings
for e in (0, 0.5, 1):
    t = R.Tank(256, e); t.hit(.3, .62, p, s)
    for T in (1, 2):
        for _ in range(60): t.step()
        ref["t2"]["%g_%d" % (e, T)] = b64(t.height())
    print("bounce", e, flush=True)
OUT.mkdir(exist_ok=True)
(OUT / "refs.js").write_text("const REF = " + json.dumps(ref) + ";\n")
print("wrote", OUT / "refs.js")
