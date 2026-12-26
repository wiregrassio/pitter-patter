"""Build Pitter-Patter. python3 build.py [--scalar] [--tank nodes]

Compiles the solver to WebAssembly inside the pinned Rust container (nothing is installed on the host), checks the
gates, and writes dist/pitter-patter.html: one file that opens from disk, with the module embedded and the worker
started from a Blob. The test runner imports this file to make its own builds, which differ from the shipped one only
by the two hook files in test/.

--tank builds a tank of another size than the product's 256 nodes (a power of two, 16 or more) and writes
dist/pitter-patter-<nodes>.html beside the product. No check holds any size but 256 to the oracle."""
import base64, subprocess, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
IMAGE = "pitter-patter-build"
WASM = HERE / "target/wasm32-unknown-unknown/release/pitter_patter_solver.wasm"
SOURCES = ["build.py", "Dockerfile", "solver/Cargo.toml", "solver/src", "web", "test", "docs", "README.md", "CLAUDE.md", "CONTRIBUTING.md"]
TANK = 256                                                # nodes across the tank; the solver is compiled for one size
TEXT = {".py", ".rs", ".js", ".html", ".md", ".toml", ""}


def read(path): return (HERE / path).read_text()


def docker(*command, flags=""):
    """Run a command in the build container with the repository mounted at /work. The crate reads the tank's size from
    TANK and refuses one that is not a power of two or is under 16."""
    size = [] if TANK == 256 else ["-e", f"TANK={TANK}"]
    subprocess.run(["docker", "run", "--rm", "-v", f"{HERE}:/work", "-w", "/work/solver", "-e", f"RUSTFLAGS={flags}", *size, IMAGE, *command], check=True)


def dashes():
    """The dash gate: no em or en dash in anything the project wrote."""
    bad = []
    for root in SOURCES:
        top = HERE / root
        for f in ([top] if top.is_file() else sorted(top.rglob("*"))):
            if f.is_file() and f.suffix in TEXT and "out" not in f.relative_to(HERE).parts:
                text = f.read_text()
                bad += [f"{f.relative_to(HERE)}:{n}" for n, line in enumerate(text.splitlines(), 1) if "\u2013" in line or "\u2014" in line]
    assert not bad, "em or en dash in " + ", ".join(bad)


def solver(simd=True, gates=True):
    """Compile the solver and return the module's bytes. The product uses WebAssembly's 128-bit vectors; simd=False
    builds the same source one number at a time, for measuring what the vectors buy."""
    subprocess.run(["docker", "build", "-q", "-t", IMAGE, str(HERE)], check=True, stdout=subprocess.DEVNULL)
    if gates:
        docker("cargo", "fmt", "--check")
        docker("cargo", "clippy", "--release", "--target", "wasm32-unknown-unknown", "--target-dir", "/work/target", "--", "-D", "warnings")
    docker("cargo", "build", "--release", "--target", "wasm32-unknown-unknown", "--target-dir", "/work/target", flags="-C target-feature=+simd128" if simd else "")
    return WASM.read_bytes()


def core(wasm=None, hook=False):
    """The worker's text: the solver, then the world around it. wasm=None gives the JavaScript baseline solver."""
    if wasm is None: water = read("test/baseline/solver.js")
    else: water = f'const WASM = "{base64.b64encode(wasm).decode()}", TANK = {TANK};\n' + read("web/solver.js")
    return water + "\n" + read("web/world.js").replace("/*HOOK*/", read("test/hook_world.js") if hook else "")


def page(wasm=None, hook=False):
    """The whole page as one string."""
    script = f"const TANK = {TANK};\n" + "\n".join(read("web/" + f) for f in ("camera.js", "render.js", "page.js")).replace("/*HOOK*/", read("test/hook_page.js") if hook else "")
    out = read("web/page.html")
    for slot, text in (("/*CORE*/", core(wasm, hook)), ("/*PAGE*/", script)):
        assert "</script" not in text and out.count(slot) == 1, slot
        out = out.replace(slot, text)
    assert "/*HOOK*/" not in out
    return out


if __name__ == "__main__":
    dashes()
    if "--tank" in sys.argv: TANK = int(sys.argv[sys.argv.index("--tank") + 1])
    wasm = solver(simd="--scalar" not in sys.argv)
    out = page(wasm)
    name = "" if TANK == 256 else f"-{TANK}"
    (HERE / "dist").mkdir(exist_ok=True)
    (HERE / f"dist/pitter-patter{name}.html").write_text(out)
    (HERE / f"dist/solver{name}.wasm").write_bytes(wasm)
    print(f"dist/solver{name}.wasm {len(wasm)} bytes\ndist/pitter-patter{name}.html {len(out.encode())} bytes")
