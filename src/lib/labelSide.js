// ─── WHERE A CORNER'S NAME GOES ─────────────────────────────────────────────
// A name printed at a fixed offset lands ON the road wherever the road runs that
// way. This picks the side of the road facing away from the middle of the circuit
// and returns the unit direction to it, so the name sits on open ground.

const mid = (pts) => {
  let x = 0, y = 0;
  for (const p of pts) { x += p.x; y += p.y; }
  return { x: x / pts.length, y: y / pts.length };
};

// `pts` = the closed outline as [{x, y}] on screen axes (y down), `i` the corner's
// index in it, `reach` how many points either side set the road's direction.
export function labelSide(pts, i, centre = mid(pts), reach = 3) {
  const n = pts.length;
  const a = pts[Math.max(0, i - reach)], b = pts[Math.min(n - 1, i + reach)];
  const tx = b.x - a.x, ty = b.y - a.y, len = Math.hypot(tx, ty) || 1;
  let nx = -ty / len, ny = tx / len;
  if ((pts[i].x - centre.x) * nx + (pts[i].y - centre.y) * ny < 0) { nx = -nx; ny = -ny; }
  return { nx, ny };
}

// SVG text placement `gap` out from (x, y) along that direction.
export function labelAt(x, y, { nx, ny }, gap, fontSize) {
  return {
    x: x + nx * gap,
    y: y + ny * (gap + fontSize * 0.35) + fontSize * 0.35,
    textAnchor: Math.abs(nx) < 0.35 ? "middle" : nx > 0 ? "start" : "end",
  };
}

export { mid as outlineCentre };
