"""Lay the prototype's pictures beside the product's, for the owner to judge. python3 test/sides.py

Reads PROTOTYPE_SHOTS (a directory of the prototype's pictures) from test/local.env and the product's pictures from
test/out/ (written by check t20), and writes test/out/side-by-side.html plus one joined picture per scene. Those are
stills. With PROTOTYPE set too it writes test/out/live.html: the two pages running beside each other, each with its own
controls and its own rain. The pages are generated and ignored; they are the only place the private paths appear.
Nothing here grades the pictures."""
import subprocess, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).resolve().parent))
import run

SCENES = [("drop-0.2s", "one 5 mm drop, 0.2 s"), ("drop-0.6s", "one 5 mm drop, 0.6 s"), ("drop-1.2s", "one 5 mm drop, 1.2 s"), ("rain-16", "rain 20 /s, 16 rows"),
          ("rain-32", "rain 20 /s, 32 rows"), ("rain-64", "rain 20 /s, 64 rows"), ("cap-10mm", "rain 20 /s, max displacement 10 mm")]
STYLE = "body{margin:0;background:#08090a;color:#d0d6e0;font:12px/1.4 ui-monospace,Menlo,monospace}h2{font-size:12px;font-weight:400;margin:14px 16px 4px}.p{display:flex}.p div{flex:1;min-width:0;padding:0 4px}img{width:100%;display:block;background:#08090a}"

if __name__ == "__main__":
    env = run.local()
    if "PROTOTYPE_SHOTS" not in env: sys.exit("NOT RUN: no PROTOTYPE_SHOTS in test/local.env")
    old = Path(env["PROTOTYPE_SHOTS"]); pair = lambda name: f'<div class="p"><div>prototype (Canvas 2D)<img src="{(old / name).as_uri()}.png"></div><div>product (WebGL2)<img src="{name}.png"></div></div>'
    head = f'<!doctype html><meta charset="utf-8"><title>Pitter-Patter: prototype beside product</title><style>{STYLE}</style>'
    (run.OUT / "side-by-side.html").write_text(head + "".join(f"<h2>{label}</h2>{pair(name)}" for name, label in SCENES))
    for name, label in SCENES:                             # one joined picture per scene, taken by the browser
        one = run.OUT / f"pair-{name}.html"; one.write_text(head + pair(name))
        subprocess.run([run.CHROME, "--headless=new", f"--screenshot={run.OUT / ('pair-' + name + '.png')}", "--window-size=2120,680", "--hide-scrollbars", one.as_uri()], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=True)
        one.unlink()
    print("test/out/side-by-side.html and", len(SCENES), "joined pictures")
    if "PROTOTYPE" in env:                                 # the two pages themselves, running; set each one's controls by hand
        frame = lambda label, src: f'<div>{label}<iframe src="{src}"></iframe></div>'
        live = "html,body{height:100%}.p{height:calc(100% - 20px)}.p div{display:flex;flex-direction:column}iframe{flex:1;border:0;width:100%}"
        (run.OUT / "live.html").write_text(head + f"<style>{live}</style>" + f'<div class="p">{frame("prototype (Canvas 2D)", Path(env["PROTOTYPE"]).as_uri())}{frame("product (WebGL2)", (run.ROOT / "dist" / "pitter-patter.html").as_uri())}</div>')
        print("test/out/live.html")
