// Places each domain label next to its circle without overlapping other labels or circles.
// Everything is in world units (the map's own coordinates), so callers convert pixel sizes by dividing by zoom.

const overlapsRect = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;

function overlapsCircle(box, c) {
  const nx = Math.max(box.x0, Math.min(c.cx, box.x1));
  const ny = Math.max(box.y0, Math.min(c.cy, box.y1));
  return Math.hypot(nx - c.cx, ny - c.cy) < c.r;
}

function candidatesFor({ cx, cy, r, w, h }, gap) {
  const d = r * 0.71 + gap; // diagonal offset from the centre
  const make = (anchor, x0, y0) => ({
    anchor, y: y0, x: anchor === 'middle' ? x0 + w / 2 : anchor === 'start' ? x0 : x0 + w,
    box: { x0, x1: x0 + w, y0, y1: y0 + h },
  });
  return [
    make('middle', cx - w / 2, cy - r - gap - h), // above
    make('middle', cx - w / 2, cy + r + gap), // below
    make('start', cx + r + gap, cy - h / 2), // right
    make('end', cx - r - gap - w, cy - h / 2), // left
    make('start', cx + d, cy - d - h), // above right
    make('end', cx - d - w, cy - d - h), // above left
    make('start', cx + d, cy + d), // below right
    make('end', cx - d - w, cy + d), // below left
  ];
}

// items: [{ id, cx, cy, r, w, h }] largest circles first. Returns Map(id -> { x, y, anchor }), y = top of the label.
export function placeLabels(items, gap = 6) {
  const placed = [];
  const out = new Map();
  for (const it of items) {
    // Covering another label hides text; covering the soft glow of a neighbouring domain is harmless.
    const clashes = (cand) =>
      4 * placed.filter(p => overlapsRect(cand.box, p)).length
      + items.filter(o => o.id !== it.id && overlapsCircle(cand.box, o)).length;
    let best = null;
    let bestScore = Infinity;
    for (const cand of candidatesFor(it, gap)) {
      const s = clashes(cand);
      if (s < bestScore) { best = cand; bestScore = s; }
      if (s === 0) break;
    }
    placed.push(best.box);
    out.set(it.id, { x: best.x, y: best.y, anchor: best.anchor });
  }
  return out;
}
