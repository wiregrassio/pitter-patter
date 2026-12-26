// The camera: one parallel projection from the world onto the screen, and its inverse on a level plane. The world is
// turned about the vertical, then seen from above at a slant, so depth across the ground is squashed by `squash` (the
// sine of the camera's elevation) and height is squashed by its cosine. Nothing is nearer or farther: sizes do not
// change with distance, which is why one footprint outline serves every pillar.
function camera(turn, squash, scale) {
  const c = Math.cos(turn), s = Math.sin(turn), lift = Math.sqrt(1 - squash * squash); let ox = 0, oy = 0;
  const to = (x, y, z) => [ox + scale * (x * c - y * s), oy + scale * ((x * s + y * c) * squash - z * lift)];
  return {
    scale, rise: scale * lift,                             // screen units per world unit along the ground's axes, and per unit of height
    to,
    from(sx, sy, z) { const u = (sx - ox) / scale, v = ((sy - oy) / scale + z * lift) / squash; return [u * c + v * s, v * c - u * s]; },      // the point at height z under a screen point
    centre(points, cx, cy) {                               // slide the view so the box around these world points is centred on (cx, cy)
      ox = oy = 0; const at = points.map((p) => to(...p)), mid = (k) => (Math.min(...at.map((p) => p[k])) + Math.max(...at.map((p) => p[k]))) / 2;
      [ox, oy] = [cx - mid(0), cy - mid(1)];
    },
  };
}
