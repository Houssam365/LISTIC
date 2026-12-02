// Deterministic layout for the "domain universe" map.
// Domains are circles packed so that similar domains sit next to each other;
// researchers fill each domain on a sunflower (Vogel) spiral; doctoral students
// orbit their supervisor as stars.

const GOLDEN = 2.399963229728653;
const GAP = 26;

export function nodeRadius(pubCount) {
  return Math.max(9, Math.min(22, 7 + Math.sqrt(pubCount || 0) * 1.1));
}

function layoutCluster(cluster) {
  const members = [...cluster.members].sort((a, b) => {
    const sa = a.secondary ? 1 : 0;
    const sb = b.secondary ? 1 : 0;
    return sa - sb || (b.fit || 0) - (a.fit || 0);
  });
  const radii = members.map(m => nodeRadius(m.pub_count));
  const maxR = Math.max(...radii, 9);
  const c = (2 * maxR + 16) / 1.75;
  const nodes = members.map((m, k) => {
    const d = members.length === 1 ? 0 : c * Math.sqrt(k + 0.5);
    const a = k * GOLDEN;
    return { ...m, r: radii[k], x: Math.cos(a) * d, y: Math.sin(a) * d, clusterId: cluster.cluster_id };
  });
  let extent = 0;
  for (const n of nodes) extent = Math.max(extent, Math.hypot(n.x, n.y) + n.r);

  const nodeById = new Map(nodes.map(n => [n.id, n]));
  const orbitCount = new Map();
  const stars = [];
  const free = [];
  for (const st of cluster.students || []) {
    const sup = (st.supervisors || [])
      .filter(s => s.cluster_id === cluster.cluster_id && nodeById.has(s.id))
      .sort((a, b) => (a.role === 'director' ? -1 : 0) - (b.role === 'director' ? -1 : 0))[0];
    if (sup) {
      const host = nodeById.get(sup.id);
      const i = orbitCount.get(host.id) || 0;
      orbitCount.set(host.id, i + 1);
      stars.push({
        ...st, host: host.id, clusterId: cluster.cluster_id,
        orbit: host.r + 8 + Math.floor(i / 3) * 8, phase: (i % 3) * 2.094 + (host.x * 0.01),
        speed: 14 + (i % 3) * 3, cx: host.x, cy: host.y,
      });
      extent = Math.max(extent, Math.hypot(host.x, host.y) + host.r + 8 + Math.floor(i / 3) * 8 + 6);
    } else {
      free.push(st);
    }
  }
  const ring = extent + 16;
  free.forEach((st, i) => {
    stars.push({
      ...st, host: null, clusterId: cluster.cluster_id,
      orbit: ring, phase: (i / Math.max(1, free.length)) * Math.PI * 2 + 0.5, speed: 40 + (i % 4) * 5,
      cx: 0, cy: 0,
    });
  });
  const r = (free.length ? ring + 8 : extent) + 22;
  return { id: cluster.cluster_id, r, nodes, stars };
}

export function computeLayout(clusters, bridges = []) {
  const simMap = new Map();
  for (const b of bridges) {
    const s = (b.similarity || 0) / 100;
    simMap.set(`${b.cluster_a_id}|${b.cluster_b_id}`, s);
    simMap.set(`${b.cluster_b_id}|${b.cluster_a_id}`, s);
  }
  const sim = (a, b) => simMap.get(`${a}|${b}`) || 0;

  const laid = clusters.map(layoutCluster).sort((a, b) => b.r - a.r);
  const placed = [];
  for (const c of laid) {
    if (!placed.length) { c.cx = 0; c.cy = 0; placed.push(c); continue; }
    let best = null;
    for (const p of placed) {
      for (let deg = 0; deg < 360; deg += 12) {
        const ang = (deg * Math.PI) / 180;
        const d = p.r + c.r + GAP;
        const x = p.cx + Math.cos(ang) * d;
        const y = p.cy + Math.sin(ang) * d;
        if (placed.some(q => Math.hypot(q.cx - x, q.cy - y) < q.r + c.r + GAP - 1)) continue;
        let cost = 0.12 * Math.hypot(x, y);
        for (const q of placed) cost += (0.35 + 1.6 * sim(c.id, q.id)) * Math.hypot(q.cx - x, q.cy - y);
        if (!best || cost < best.cost) best = { x, y, cost };
      }
    }
    c.cx = best ? best.x : 0;
    c.cy = best ? best.y : 0;
    placed.push(c);
  }

  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const c of placed) {
    minX = Math.min(minX, c.cx - c.r); maxX = Math.max(maxX, c.cx + c.r);
    minY = Math.min(minY, c.cy - c.r); maxY = Math.max(maxY, c.cy + c.r);
  }
  const byId = new Map();
  for (const c of placed) {
    for (const n of c.nodes) { n.ax = c.cx + n.x; n.ay = c.cy + n.y; }
    for (const s of c.stars) { s.ax = c.cx + s.cx; s.ay = c.cy + s.cy; }
    byId.set(c.id, c);
  }
  return {
    clusters: placed, byId,
    bounds: { minX, minY, maxX, maxY, w: maxX - minX, h: maxY - minY },
  };
}
