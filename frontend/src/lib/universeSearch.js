// Topic and name search over the cluster map.
// Every hit says why it matched. Ordering uses match strength, then the name:
// never publication counts or any other measure of people.

const fold = (s) => String(s ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

const SCORE = { nameStart: 5, nameContains: 4, domain: 3, keyword: 2.5, subject: 1.5, project: 1 };

export function searchUniverse(query, { clusters = [], projects = [] }) {
  const q = fold(query).trim();
  if (q.length < 2) return null;

  const hits = new Map();
  const add = (id, type, name, clusterId, score, reason) => {
    const key = `${type}:${id}`;
    const hit = hits.get(key) ?? { id, type, name, clusterId, score: 0, reasons: [] };
    hit.score = Math.max(hit.score, score);
    if (reason && !hit.reasons.includes(reason)) hit.reasons.push(reason);
    hits.set(key, hit);
  };
  const byName = (type, item, clusterId) => {
    const name = fold(item.name);
    if (!name.includes(q)) return false;
    const starts = name.startsWith(q) || name.split(/[\s-]+/).some(t => t.startsWith(q));
    add(item.id, type, item.name, clusterId, starts ? SCORE.nameStart : SCORE.nameContains, 'nom');
    return true;
  };
  const byKeyword = (type, item, clusterId) => {
    const kw = (item.keywords || []).find(k => fold(k).includes(q));
    if (kw) add(item.id, type, item.name, clusterId, SCORE.keyword, `mot-clé : ${kw}`);
  };

  for (const c of clusters) {
    const domainKw = (c.keywords || []).find(k => fold(k).includes(q));
    if (fold(c.name).includes(q) || domainKw) {
      add(c.cluster_id, 'cluster', c.name, c.cluster_id, SCORE.domain, domainKw ? `mot-clé dominant : ${domainKw}` : 'nom du domaine');
    }
    for (const m of c.members || []) {
      byName('person', m, c.cluster_id);
      byKeyword('person', m, c.cluster_id);
    }
    for (const s of c.students || []) {
      byName('star', s, c.cluster_id);
      byKeyword('star', s, c.cluster_id);
      if (fold(s.subject).includes(q)) add(s.id, 'star', s.name, c.cluster_id, SCORE.subject, 'sujet de thèse');
    }
  }

  const clusterOf = new Map();
  for (const c of clusters) for (const m of c.members || []) clusterOf.set(m.id, { name: m.name, cluster: c.cluster_id });
  for (const p of projects) {
    if (!fold(p.name).includes(q)) continue;
    for (const id of p.member_ids || []) {
      const m = clusterOf.get(id);
      if (m) add(id, 'person', m.name, m.cluster, SCORE.project, `projet : ${p.name}`);
    }
  }

  const list = [...hits.values()].sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, 'fr'));
  return {
    list,
    ids: new Set(list.filter(h => h.type !== 'cluster').map(h => h.id)),
    domainIds: new Set(list.filter(h => h.type === 'cluster').map(h => h.id)),
    reasons: new Map(list.filter(h => h.type !== 'cluster').map(h => [h.id, h.reasons])),
  };
}
