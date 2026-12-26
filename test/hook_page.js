// Test build only, placed inside the page's script: the door the check scripts drive the page through. The shipped
// page has no such door, and so no way from outside into the field.
window.T = {
  glue: () => new Function(CORE + "\nreturn { Rain, SETTINGS };")(),      // the worker's own text, for the checks that need its rain
  call, stat, set, top: TOP, tank: TANK,
  pause: (on) => { paused = on; }, run: (n) => call({ t: "step", n, rows: set.rows }), dump: () => call({ t: "dump" }), send: (m) => worker.postMessage(m),
  drawn: () => drawn, tones: () => tv, heights: () => ph, view: () => view,
  where: (x, y) => { const p = cam.to(x * EXT, y * EXT, set.cap * MM), r = stage.getBoundingClientRect(); return [r.left + p[0] / 400 * r.width, r.top + p[1] / VH * r.height]; },
  png: () => { draw(); return canvas.toDataURL(); },       // drawn and read in one task, before the browser hands the frame on
  finish: () => { draw(); const g = gpu.gl; g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4)); },      // draw, then wait for the GPU to have done it
  gpu: () => { const g = gpu.gl, x = g.getExtension("WEBGL_debug_renderer_info"); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); },
};
window.$ = $; window.toSlider = toSlider;
