"""Build the page and run the checks in headless Chrome. python3 test/run.py [--solver wasm|scalar|js] [--tank nodes] [name ...]

wasm is the product. scalar is the same Rust built without vectors, and js is the JavaScript baseline: both exist to be
measured against, and both must pass the same checks.

Each check is a script that runs inside a real browser and reports lines of text, every one with its measured number.
Results print, and a full run is kept in test/out/results-<solver>.txt.

Two kinds of check. A "bare" check gets an empty document holding the solver and nothing else of the product: the
solver alone, with no page. A "page" check gets the whole page, built with the two test hooks.

Private inputs come from test/local.env (ignored by git), one NAME=path per line:
  ORACLE_FIELDS    the oracle's reference fields, a script that defines REF
  PROTOTYPE        the prototype's built page, for the parity check and the baseline timing
  SEAL             a sha256 list that must still verify before and after the run
A check whose input is missing reports NOT RUN, which is not a pass."""
import base64, http.server, os, shutil, subprocess, sys, threading, urllib.parse
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

T = Path(__file__).resolve().parent; ROOT = T.parent; OUT = T / "out"
sys.path.insert(0, str(ROOT))
import build

CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
LIMIT = 100                                               # seconds a check may take before it is called NO REPORT
# name, kind, needs the oracle's fields
CHECKS = [("t01_waves", "bare", True), ("t05_conserve", "bare", True), ("s02_drop", "bare", True), ("t02_drop", "page", True),
          ("t10_random", "page", False), ("t11_finite", "page", False), ("t13_flat", "page", False), ("t14_click", "page", False), ("t20_look", "page", False)]
ALONE = [("t12_fps", "page", False), ("b01_step", "bare", False), ("b02_worker", "page", False), ("b03_draw", "page", False), ("x01_big", "page", False)]      # timed, so each runs with nothing beside it
PRE = ('const out=[],raf=()=>new Promise(requestAnimationFrame),wait=(n)=>new Promise(r=>setTimeout(r,n)),'
       'put=(k,v)=>{$(k).value=toSlider(k,v);$(k).dispatchEvent(new Event("input"))},'
       'sd=(a)=>{let m=0,v=0;for(const x of a)m+=x;m/=a.length;for(const x of a)v+=(x-m)**2;return Math.sqrt(v/a.length)};await wait(500);')


def local():
    f = T / "local.env"
    return dict(line.split("=", 1) for line in f.read_text().splitlines() if "=" in line and not line.startswith("#")) if f.exists() else {}


def browse(html, name):
    """Serve one document to headless Chrome and return what its script reports. Pictures it posts land in test/out/."""
    html = html.replace("<script>", '<script>window.onerror=(m,_,l)=>{fetch("/r?"+encodeURIComponent("ERR "+m+" @"+l))};</script><script>', 1).encode()
    done = threading.Event(); res = []

    class H(http.server.BaseHTTPRequestHandler):
        def do_GET(s):
            if s.path.startswith("/r?"): res.append(urllib.parse.unquote(s.path[3:])); done.set()
            s.send_response(200); s.send_header("Content-Type", "text/html; charset=utf-8"); s.end_headers(); s.wfile.write(html if s.path == "/" else b"")
        def do_POST(s):
            head, _, d = s.rfile.read(int(s.headers["Content-Length"])).decode().partition("|")
            if head == "report": res.append(d); done.set()
            else: (OUT / (os.path.basename(head) + ".png")).write_bytes(base64.b64decode(d.split(",")[1]))
            s.send_response(200); s.end_headers()
        def log_message(s, *a): pass

    srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), H); threading.Thread(target=srv.serve_forever, daemon=True).start()
    prof = OUT / ("prof-" + name)
    p = subprocess.Popen([CHROME, "--headless=new", f"--user-data-dir={prof}", "--no-first-run", "--force-device-scale-factor=2", "--window-size=1400,900",
                          f"http://127.0.0.1:{srv.server_port}/"], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    done.wait(LIMIT); p.terminate(); p.wait(10); srv.shutdown(); shutil.rmtree(prof, ignore_errors=True)
    return res[0] if res else "NO REPORT"


def harness(html, script):
    """Put a check's script at the end of a document. It reports by POST, so a long report is not cut short."""
    tail = '<script>(async()=>{' + PRE + script + ';await fetch("/",{method:"POST",body:"report|"+out.join("\\n")})})().catch(e=>fetch("/r?ERR "+encodeURIComponent(e.stack)))</script></body>'
    assert html.count("</body>") == 1
    return html.replace("</body>", tail)


def run(check, wasm, env):
    name, kind, refs = check
    if refs and "ORACLE_FIELDS" not in env: return f"{name}:\nNOT RUN: no ORACLE_FIELDS in test/local.env"
    lib = (T / "lib.js").read_text() + (Path(env["ORACLE_FIELDS"]).read_text() if refs else "")
    if kind == "bare":
        water = build.core(wasm).split("\n// The world around the water")[0]      # the solver's text and nothing after it
        html = "<!doctype html><html><head><meta charset=\"utf-8\"></head><body><script>" + water + "</script></body></html>"
    else:
        html = build.page(wasm, hook=True); lib += (T / "lib_page.js").read_text()
    return name + ":\n" + browse(harness(html, lib + (T / (name + ".js")).read_text()), name)


def sealed(env):
    if "SEAL" not in env: return "seal: NOT RUN: no SEAL in test/local.env"
    r = subprocess.run(["shasum", "-a", "256", "-c", env["SEAL"], "--quiet"], cwd=ROOT, capture_output=True, text=True)
    return "seal: " + ("intact" if r.returncode == 0 and not r.stdout.strip() else "BROKEN\n" + r.stdout + r.stderr)


def prototype(env):
    """Check 12, unchanged, on the prototype's own page: the baseline the product's frame and draw times are set against."""
    if "PROTOTYPE" not in env: return "p12_prototype:\nNOT RUN: no PROTOTYPE in test/local.env"
    return "p12_prototype:\n" + browse(harness(Path(env["PROTOTYPE"]).read_text(), (T / "lib.js").read_text() + (T / "t12_fps.js").read_text()), "p12")


def parity(wasm, env):
    """The same script on the prototype and on the product: do they hand the picture the same numbers?"""
    import json
    if "PROTOTYPE" not in env: return "t21_parity:\nNOT RUN: no PROTOTYPE in test/local.env"
    script = (T / "lib.js").read_text() + (T / "t21_parity.js").read_text()
    old = browse(harness(Path(env["PROTOTYPE"]).read_text(), script), "t21-old"); new = browse(harness(build.page(wasm, hook=True), script), "t21-new")
    try: a, b = json.loads(old), json.loads(new)
    except ValueError: return f"t21_parity:\nFAIL: no numbers to compare\n  prototype: {old[:300]}\n  product: {new[:300]}"
    lines = []; ok = True
    for scene in a:
        p, q = a[scene], b[scene]; n = len(p["drawn"])
        dh = max(abs(x - y) for x, y in zip(p["drawn"], q["drawn"])); dp = max(abs(x - y) for x, y in zip(p["ph"], q["ph"])); tones = sum(x != y for x, y in zip(p["tones"], q["tones"]))
        ok = ok and dh < 1e-3 and tones == 0
        lines.append(f"  {scene}: {n} pillars; height differs by at most {dh:.2e} mm, screen height by {dp:.2e} units; {tones} of {n} tones differ")
    return "t21_parity:\n" + f"21 the picture's numbers match the prototype's, pillar for pillar: {'PASS' if ok else 'FAIL'}\n" + "\n".join(lines)


if __name__ == "__main__":
    args = sys.argv[1:]; kind = "wasm"
    if "--solver" in args: i = args.index("--solver"); kind = args[i + 1]; del args[i:i + 2]
    if "--tank" in args: i = args.index("--tank"); build.TANK = int(args[i + 1]); del args[i:i + 2]      # another size of tank: only the x and b checks mean anything on it
    env = local(); OUT.mkdir(exist_ok=True); build.dashes()
    wasm = None if kind == "js" else build.solver(simd=kind == "wasm")
    pick = lambda jobs: [j for j in jobs if not args or any(w in j[0] for w in args)]
    res = [sealed(env)]
    with ThreadPoolExecutor(3) as ex: res += list(ex.map(lambda c: run(c, wasm, env), pick(CHECKS)))
    res += [run(c, wasm, env) for c in pick(ALONE)]
    if any(w in "p12_prototype" for w in args): res.append(prototype(env))      # only when asked for: it measures the prototype, not this build
    if not args or any(w in "t21_parity" for w in args): res.append(parity(wasm, env))
    res.append(sealed(env))
    version = subprocess.run([CHROME, "--version"], capture_output=True, text=True).stdout.strip()
    text = f"solver: {kind}, tank {build.TANK}" + (f", {len(wasm)} bytes" if wasm else "") + f"; {version}, headless, device scale 2, window 1400 x 900\n\n" + "\n\n".join(res)
    print(text)
    if not args and build.TANK == 256: (OUT / f"results-{kind}.txt").write_text(text + "\n")
