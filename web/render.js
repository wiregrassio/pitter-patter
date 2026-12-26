// The picture's machine: WebGL2, written by hand. Every pillar is one instance in one draw call. A pillar is a single
// outline slid up the screen: the upper half of its footprint's silhouette rides at the pillar's height, the lower half
// stays on the floor, and the fill between them hides whatever stands behind. Heights and tones arrive in a small
// texture, one texel per pillar, replaced each frame. Edges are drawn in the shader: each line is a strip a pixel
// wider than itself, and the fragment's distance from the line's centre decides how much of the pixel it covers.
// Pillars are drawn from the back, so there is no depth buffer.
const VERTEX = `#version 300 es
in vec2 aPos, aOut, aBase, aCell;      // aPos: a point of the outline; aOut: which way is outward there; aBase: where the pillar stands; aCell: its texel
in vec3 aWhat;                         // side of a line (-1 inner edge, +1 outer, 0 for a fill); 1 if the point rides at the pillar's height; kind
uniform sampler2D uData, uRamp;
uniform vec3 uPlate, uMid, uEdge;
uniform vec2 uView;                    // the view's size in drawing units
uniform float uPx, uHalf, uLids;       // device pixels per drawing unit; half a line's width in drawing units; whether creases are drawn
flat out vec3 vColour; flat out float vFill, vHalf; out float vAcross;
void main() {
  vec2 d = texelFetch(uData, ivec2(aCell), 0).rg;                              // height on screen, and tone
  int kind = int(aWhat.z), tone = int(d.g);
  float reach = uHalf + 0.5 / uPx;
  vec2 p = aBase + aPos - vec2(0.0, aWhat.y * d.r) + aOut * aWhat.x * reach;
  vColour = kind == 0 ? uPlate : kind == 1 ? texelFetch(uRamp, ivec2(tone % 65, tone / 65), 0).rgb : kind == 2 ? uMid : uEdge;
  vFill = kind == 0 ? 1.0 : 0.0; vHalf = uHalf * uPx; vAcross = aWhat.x * reach * uPx;
  gl_Position = kind == 2 && uLids == 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(p.x / uView.x * 2.0 - 1.0, 1.0 - p.y / uView.y * 2.0, 0.0, 1.0);
}`;
const FRAGMENT = `#version 300 es
precision highp float;
flat in vec3 vColour; flat in float vFill, vHalf; in float vAcross;
out vec4 colour;
void main() {                          // a line narrower than a pixel never covers one whole
  colour = vec4(vColour, vFill > 0.5 ? 1.0 : clamp(vHalf + 0.5 - abs(vAcross), 0.0, min(1.0, 2.0 * vHalf)));
}`;

function renderer(canvas) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false });
  if (!gl) throw new Error("pitter-patter: this browser has no WebGL2");
  const compile = (type, text) => { const s = gl.createShader(type); gl.shaderSource(s, text); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("pitter-patter: shader: " + gl.getShaderInfoLog(s)); return s; };
  const prog = gl.createProgram(); gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERTEX)); gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAGMENT)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error("pitter-patter: shader: " + gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  const A = (n) => gl.getAttribLocation(prog, n), U = (n) => gl.getUniformLocation(prog, n);
  const texture = (unit, name) => { const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); gl.uniform1i(U(name), unit); return t; };
  texture(0, "uData"); texture(1, "uRamp");
  gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
  const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);

  // A mesh is points with their outward directions and what they are, plus one record per instance.
  function mesh() {
    const vao = gl.createVertexArray(), bufs = [gl.createBuffer(), gl.createBuffer(), gl.createBuffer()]; let count = 0, copies = 0;
    return {
      load(points, index, places) {                        // points: x, y, outx, outy, side, rides, kind   places: x, y, column, row
        gl.bindVertexArray(vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, bufs[0]); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(points), gl.STATIC_DRAW);
        [["aPos", 2, 0], ["aOut", 2, 8], ["aWhat", 3, 16]].forEach(([n, size, off]) => { gl.enableVertexAttribArray(A(n)); gl.vertexAttribPointer(A(n), size, gl.FLOAT, false, 28, off); });
        gl.bindBuffer(gl.ARRAY_BUFFER, bufs[1]); gl.bufferData(gl.ARRAY_BUFFER, places, gl.STATIC_DRAW);
        [["aBase", 0], ["aCell", 8]].forEach(([n, off]) => { gl.enableVertexAttribArray(A(n)); gl.vertexAttribPointer(A(n), 2, gl.FLOAT, false, 16, off); gl.vertexAttribDivisor(A(n), 1); });
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, bufs[2]); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(index), gl.STATIC_DRAW);
        count = index.length; copies = places.length / 4;
      },
      draw() { gl.bindVertexArray(vao); gl.drawElementsInstanced(gl.TRIANGLES, count, gl.UNSIGNED_SHORT, 0, copies); },
    };
  }
  // A line through points, as a strip of quads. Each point is pushed out both ways along the mean of its two edges'
  // normals, stretched so the strip keeps its width round a bend.
  function line(pts, closed, kind, rides, points, index) {
    // Where a point that rides meets its twin on the floor, the edge between them has no length here: it is the
    // pillar's upright side, so its normal is level.
    const n = pts.length, first = points.length / 7, norm = (i, j) => { const x = pts[j][1] - pts[i][1], y = pts[i][0] - pts[j][0], l = Math.hypot(x, y); return l ? [x / l, y / l] : [rides[i] - rides[j], 0]; };
    for (let i = 0; i < n; i++) {
      const before = closed || i > 0 ? norm((i + n - 1) % n, i) : null, after = closed || i < n - 1 ? norm(i, (i + 1) % n) : null, a = before || after, b = after || before;
      let x = a[0] + b[0], y = a[1] + b[1]; const l = Math.hypot(x, y); x /= l; y /= l; const k = 1 / (x * a[0] + y * a[1]);
      // An open line's two ends reach half a width past their last point, as a round cap would: the shader multiplies
      // this direction by the side, so the side is folded into the lengthwise part to cancel it.
      const cap = before && after ? 0 : before ? 1 : -1, tx = -y * cap, ty = x * cap;
      for (const side of [-1, 1]) points.push(pts[i][0], pts[i][1], x * k + side * tx, y * k + side * ty, side, rides[i], kind);
    }
    for (let i = 0; i < (closed ? n : n - 1); i++) { const a = first + 2 * i, b = first + 2 * ((i + 1) % n); index.push(a, a + 1, b, b, a + 1, b + 1); }
  }
  const pillars = mesh(), floor = mesh();
  let rows = 0, data = null;

  return {
    gl,
    // foot: the footprint's outline on screen relative to where a pillar stands, as its upper and lower halves (each
    // running left to right) and the crease of its lid.   places: one record per pillar, back to front.
    shape(foot, places, n, corners) {
      const points = [], index = [], rim = [...foot.top, ...foot.bot.slice().reverse()], rides = rim.map((_, i) => i < foot.top.length ? 1 : 0), cx = rim.reduce((s, p) => s + p[0], 0) / rim.length, cy = rim.reduce((s, p) => s + p[1], 0) / rim.length;
      // Screen y runs down, so the rim as given runs clockwise on screen and line() pushes outward on its +1 side.
      for (let i = 0; i < rim.length; i++) points.push(rim[i][0], rim[i][1], 0, 0, 0, rides[i], 0);
      for (let i = 1; i + 1 < rim.length; i++) index.push(0, i, i + 1);
      line(rim, true, 1, rides, points, index); line(foot.crease, false, 2, foot.crease.map(() => 1), points, index);
      pillars.load(points, index, places);
      const fp = [], fi = []; line(corners, true, 3, [0, 0, 0, 0], fp, fi); floor.load(fp, fi, new Float32Array(4));
      rows = n; data = new Float32Array(2 * n * n);
      gl.activeTexture(gl.TEXTURE0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG32F, n, n, 0, gl.RG, gl.FLOAT, data);
    },
    ramp(bytes) { gl.activeTexture(gl.TEXTURE1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 65, bytes.length / 260, 0, gl.RGBA, gl.UNSIGNED_BYTE, bytes); },
    // ph: each pillar's height on screen, in drawing units.   tv: each pillar's tone, an index into the ramp.
    paint({ ph, tv, pal, viewHeight, thin, thick, lids }) {
      for (let k = 0; k < rows * rows; k++) { data[2 * k] = ph[k]; data[2 * k + 1] = tv[k]; }
      gl.activeTexture(gl.TEXTURE0); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, rows, rows, gl.RG, gl.FLOAT, data);
      gl.viewport(0, 0, canvas.width, canvas.height);
      const plate = rgb(pal.plate); gl.clearColor(...plate, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform3f(U("uPlate"), ...plate); gl.uniform3f(U("uMid"), ...rgb(pal.mid)); gl.uniform3f(U("uEdge"), ...rgb(pal.edge));
      gl.uniform2f(U("uView"), 400, viewHeight); gl.uniform1f(U("uPx"), canvas.width / 400); gl.uniform1f(U("uLids"), lids ? 1 : 0);
      gl.uniform1f(U("uHalf"), thin / 2); floor.draw();
      gl.uniform1f(U("uHalf"), thick / 2); pillars.draw();
    },
  };
}
