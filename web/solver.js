// The solver's bytes become a solver: its eight exports, and views of the three arrays in its memory. The module asks
// its host for seven functions of Math and nothing else. WASM is the module, in base64, and TANK the nodes across its tank, both placed above this text
// by the build.
function solver() {
  const NODES = TANK, BOX = 2 * NODES;                     // nodes across the tank (the build says how many), and across the box that holds it
  const bytes = Uint8Array.from(atob(WASM), (c) => c.charCodeAt(0));
  const x = new WebAssembly.Instance(new WebAssembly.Module(bytes), { Math }).exports, at = x.field();
  return {
    nodes: NODES, box: BOX,
    tune: x.tune, hit: x.hit, step: x.step, wall: x.wall, still: x.still, read: x.read,
    a: new Float64Array(x.memory.buffer, at, BOX * BOX),                       // height above rest, m
    phi: new Float64Array(x.memory.buffer, at + 8 * BOX * BOX, BOX * BOX),     // surface potential
    heights: new Float32Array(x.memory.buffer, x.heights(), NODES * NODES),    // what read() fills, m
  };
}
