// Exports of the domain map: CSV (one row per person), Markdown report (with method and limits), PNG image.

const BOM = '\uFEFF'; // Excel needs it to read UTF-8 accents

// A cell starting with = + - @ would be run as a formula by spreadsheets.
const csvCell = (v) => {
  let s = Array.isArray(v) ? v.join('; ') : String(v ?? '');
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function domainsToCsv(data) {
  const header = ['Domaine', 'Rôle', 'Nom', 'Catégorie ou statut', 'Publications', 'Mots-clés', 'Encadrants', 'Aussi proche de'];
  const rows = [header];
  const nameOf = new Map((data.clusters || []).map(c => [c.cluster_id, c.name]));
  for (const c of data.clusters || []) {
    for (const m of c.members || []) {
      rows.push([c.name, 'Chercheur', m.name, m.category, m.pub_count, m.keywords, '', m.secondary ? nameOf.get(m.secondary.cluster_id) : '']);
    }
    for (const s of c.students || []) {
      rows.push([c.name, 'Doctorant', s.name, s.status, '', s.keywords, [...(s.supervisors || []).map(x => x.name), ...(s.external_supervisors || [])], '']);
    }
  }
  for (const u of data.unclassified || []) rows.push(['(sans domaine)', 'Chercheur', u.name, u.category, u.pub_count, '', '', '']);
  for (const u of data.unassigned_students || []) rows.push(['(sans domaine)', 'Doctorant', u.name, u.status, '', u.keywords, '', '']);
  return BOM + rows.map(r => r.map(csvCell).join(';')).join('\r\n');
}

export function domainsToMarkdown(data) {
  const meta = data.meta || {};
  const clusters = data.clusters || [];
  const nameOf = new Map(clusters.map(c => [c.cluster_id, c.name]));
  const [from, to] = meta.year_range || [];
  const lines = [
    '# Carte des domaines de recherche du LISTIC', '',
    `Généré le ${new Date().toLocaleDateString('fr-FR')} — ${clusters.length} domaines, ${data.total_researchers ?? 0} chercheurs, ${data.total_students ?? 0} doctorants.`,
    `Granularité : ${data.granularity}. Période des publications : ${from || 'début'} à ${to || 'fin'}.`, '',
  ];
  for (const c of clusters) {
    lines.push(`## ${c.name}`, '');
    if (c.keywords?.length) lines.push(`Mots-clés dominants : ${c.keywords.join(', ')}.`);
    lines.push(`${c.size} chercheur(s), ${c.student_count || 0} doctorant(s), ${c.pub_count ?? '?'} publication(s) distinctes.`, '');
    lines.push('Chercheurs :', ...c.members.map(m => `- ${m.name} (${m.pub_count} publication(s))`), '');
    if (c.students?.length) lines.push('Doctorants :', ...c.students.map(s => `- ${s.name}`), '');
  }
  const links = (data.bridges || []).filter(b => b.copublications > 0).sort((a, b) => b.copublications - a.copublications);
  if (links.length) {
    lines.push('## Co-publications entre domaines', '', '| Domaine A | Domaine B | Publications communes | Proximité thématique |', '| --- | --- | --- | --- |');
    for (const b of links) lines.push(`| ${nameOf.get(b.cluster_a_id)} | ${nameOf.get(b.cluster_b_id)} | ${b.copublications} | ${Math.round(b.similarity)} % |`);
    lines.push('');
  }
  if ((data.projects || []).length) {
    lines.push('## Projets traversant plusieurs domaines', '');
    for (const p of data.projects.filter(x => x.cluster_ids.length > 1)) {
      lines.push(`- ${p.name}${p.period ? ` (${p.period})` : ''} : ${p.cluster_ids.map(i => nameOf.get(i)).join(', ')}`);
    }
    lines.push('');
  }
  lines.push('## Méthode et limites', '');
  if (meta.method) lines.push(`Méthode : ${meta.method}.`);
  if (meta.formula) lines.push(`Indicateur : ${meta.formula}.`);
  if (meta.sources?.length) lines.push(`Sources : ${meta.sources.join(' ; ')}.`);
  if (meta.publications_in_scope != null) {
    lines.push(`Publications attribuées prises en compte : ${meta.publications_in_scope}, dont ${meta.publications_with_keywords} avec mots-clés (seules celles-ci influencent les domaines).`);
  }
  if (meta.computed_at) lines.push(`Calcul : ${meta.computed_at}.`);
  lines.push('', ...(meta.caveats || []).map(c => `- ${c}`));
  return lines.join('\n');
}

export function downloadFile(filename, content, mime) {
  const url = URL.createObjectURL(content instanceof Blob ? content : new Blob([content], { type: `${mime};charset=utf-8` }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export async function svgToPng(svgEl, filename, { background = '#ffffff', scale = 2 } = {}) {
  const w = svgEl.clientWidth;
  const h = svgEl.clientHeight;
  const clone = svgEl.cloneNode(true);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  clone.setAttribute('width', w);
  clone.setAttribute('height', h);
  clone.setAttribute('font-family', 'system-ui, Segoe UI, Arial, sans-serif');
  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('width', '100%');
  bg.setAttribute('height', '100%');
  bg.setAttribute('fill', background);
  clone.insertBefore(bg, clone.firstChild);
  const svgUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((resolve, reject) => { img.onload = resolve; img.onerror = reject; img.src = svgUrl; });
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    ctx.scale(scale, scale);
    ctx.drawImage(img, 0, 0, w, h);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    downloadFile(filename, blob);
  } finally {
    URL.revokeObjectURL(svgUrl);
  }
}
