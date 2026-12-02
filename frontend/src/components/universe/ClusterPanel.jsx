import React from 'react';
import { ExternalLink, Link2, Star, Tag, Briefcase } from 'lucide-react';
import Chip from './Chip';
import Sparkline from './Sparkline';

const heading = 'text-[0.8125rem] font-semibold text-slate-500 mb-1.5 flex items-center gap-1';
const row = 'w-full text-left text-xs px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200';
const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);

export default function ClusterPanel({ cluster, clusters, bridges, projects, colorOf, onSelect }) {
  const col = colorOf(cluster.cluster_id);
  const nameOf = (id) => clusters.find(c => c.cluster_id === id)?.name;
  const neighbours = bridges
    .filter(b => b.cluster_a_id === cluster.cluster_id || b.cluster_b_id === cluster.cluster_id)
    .map(b => ({
      other: b.cluster_a_id === cluster.cluster_id ? b.cluster_b_id : b.cluster_a_id,
      sim: b.similarity, copubs: b.copublications || 0, common: b.common_keywords,
    }))
    .sort((a, b) => b.copubs - a.copubs || b.sim - a.sim)
    .slice(0, 5);
  const interfaceMembers = cluster.members.filter(m => m.secondary);
  const domainProjects = projects.filter(p => p.cluster_ids.includes(cluster.cluster_id));
  const recent = (cluster.recent_publications || []).filter(p => p.title);

  return (
    <div className="space-y-4">
      <div>
        <div className="flex items-center gap-2 mb-1"><span className="w-3 h-3 rounded-full" style={{ background: col }} /><span className="text-[0.8125rem] uppercase tracking-wider text-slate-500">Domaine</span></div>
        <h4 className="font-bold text-slate-900 dark:text-white leading-snug">{cluster.name}</h4>
        <p className="text-xs text-slate-500 mt-1">
          {cluster.size} chercheur{cluster.size > 1 ? 's' : ''} · {cluster.student_count} doctorant{cluster.student_count > 1 ? 's' : ''} · cohérence thématique {Math.round(cluster.cohesion * 100)}%
        </p>
      </div>

      {cluster.pub_count > 0 && (
        <div>
          <p className={heading}>{cluster.pub_count} publication{cluster.pub_count > 1 ? 's' : ''} distinctes, par année</p>
          <Sparkline byYear={cluster.by_year} color={col} />
        </div>
      )}

      {cluster.keywords.length > 0 && (
        <div>
          <p className={heading}><Tag className="w-3 h-3" /> Mots-clés dominants</p>
          <div className="flex flex-wrap gap-1.5">{cluster.keywords.map(kw => <Chip key={kw} color={col}>{kw}</Chip>)}</div>
        </div>
      )}

      <div>
        <p className={heading}>Chercheurs</p>
        <div className="space-y-0.5">
          {cluster.members.map(m => (
            <button key={m.id} onClick={() => onSelect({ type: 'person', id: m.id })}
              className="w-full flex items-center justify-between text-left text-xs px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200">
              <span className="truncate">{m.name}</span><span className="text-slate-500 ml-2">{m.pub_count}</span>
            </button>
          ))}
        </div>
      </div>

      {interfaceMembers.length > 0 && (
        <div>
          <p className={heading}><Link2 className="w-3 h-3" /> À l'interface d'autres domaines</p>
          {interfaceMembers.map(m => (
            <button key={m.id} onClick={() => onSelect({ type: 'person', id: m.id })} className={row}>
              {m.name} <span className="text-slate-500">→ {nameOf(m.secondary.cluster_id)}</span>
            </button>
          ))}
        </div>
      )}

      {cluster.students.length > 0 && (
        <div>
          <p className={heading}><Star className="w-3 h-3" /> Doctorants</p>
          <div className="space-y-0.5">
            {cluster.students.map(s => (
              <button key={s.id} onClick={() => onSelect({ type: 'star', id: s.id })} className={`${row} truncate`}>{s.name}</button>
            ))}
          </div>
        </div>
      )}

      {neighbours.length > 0 && (
        <div>
          <p className={heading}><Link2 className="w-3 h-3" /> Domaines voisins</p>
          <div className="space-y-1">
            {neighbours.map(r => (
              <button key={r.other} onClick={() => onSelect({ type: 'cluster', id: r.other })} className={row}>
                <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(r.other) }} />
                {nameOf(r.other)}
                <span className="block text-[0.8125rem] text-slate-500 pl-3.5">
                  {r.copubs} co-publication{r.copubs > 1 ? 's' : ''} · proximité thématique {Math.round(r.sim)}%
                </span>
                {r.common?.length > 0 && <span className="block text-[0.8125rem] text-slate-500 pl-3.5">Sujets communs : {r.common.join(', ')}</span>}
              </button>
            ))}
          </div>
        </div>
      )}

      {domainProjects.length > 0 && (
        <div>
          <p className={heading}><Briefcase className="w-3 h-3" /> Projets ({domainProjects.length})</p>
          {domainProjects.map(p => (
            <button key={p.id ?? p.name} onClick={() => onSelect({ type: 'project', id: p.id ?? p.name })} className={row}>
              {p.name}
              <span className="block text-[0.8125rem] text-slate-500">
                {[p.type, p.period, p.cluster_ids.length > 1 ? `${p.cluster_ids.length} domaines` : null].filter(Boolean).join(' · ')}
              </span>
            </button>
          ))}
        </div>
      )}

      {recent.length > 0 && (
        <div>
          <p className={heading}>Publications récentes</p>
          <ul className="space-y-1.5">
            {recent.map(p => (
              <li key={`${p.id}-${p.title}`} className="text-xs text-slate-700 dark:text-slate-200 leading-snug">
                {safeUrl(p.url)
                  ? <a href={safeUrl(p.url)} target="_blank" rel="noreferrer" className="hover:underline inline-flex items-start gap-1">{p.title}<ExternalLink className="w-3 h-3 mt-0.5 shrink-0" /></a>
                  : p.title}
                {p.year && <span className="text-slate-500"> ({p.year})</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
