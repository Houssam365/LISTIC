import React from 'react';
import { Link } from 'react-router-dom';
import { Link2, Users, Lightbulb } from 'lucide-react';
import Chip from './Chip';

const heading = 'text-[0.8125rem] font-semibold text-slate-500 mb-1.5 flex items-center gap-1';
const row = 'block w-full text-left text-xs px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200';

export default function PersonPanel({ node, cluster, secondary, students, coauthors, projects, why, colorOf, onSelect }) {
  return (
    <div className="space-y-4">
      <div>
        <span className="text-[0.8125rem] uppercase tracking-wider text-slate-500">Chercheur</span>
        <h4 className="font-bold text-slate-900 dark:text-white">{node.name}</h4>
        <p className="text-xs text-slate-500">{node.category} · {node.pub_count} publication{node.pub_count > 1 ? 's' : ''}</p>
        {why?.length > 0 && <p className="text-[0.8125rem] text-indigo-500 mt-1">Trouvé via : {why.join(' · ')}</p>}
      </div>
      <button onClick={() => onSelect({ type: 'cluster', id: node.clusterId })} className="text-xs flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:underline">
        <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorOf(node.clusterId) }} />{cluster?.name}
      </button>
      {secondary && (
        <button onClick={() => onSelect({ type: 'cluster', id: secondary.cluster_id })} className="text-xs flex items-center gap-2 text-slate-600 dark:text-slate-300 hover:underline">
          <Link2 className="w-3 h-3" />Aussi proche de : {secondary.name}
        </button>
      )}
      {node.keywords?.length > 0 && <div className="flex flex-wrap gap-1.5">{node.keywords.map(kw => <Chip key={kw}>{kw}</Chip>)}</div>}

      {coauthors.length > 0 && (
        <div>
          <p className={heading}><Users className="w-3 h-3" /> Co-auteurs au laboratoire ({coauthors.length})</p>
          {coauthors.slice(0, 8).map(c => (
            <button key={c.id} onClick={() => onSelect({ type: 'person', id: c.id })} className={row}>
              <span className="inline-block w-2 h-2 rounded-full mr-1.5" style={{ background: colorOf(c.clusterId) }} />
              {c.name}
              <span className="text-slate-500"> · {c.count} publication{c.count > 1 ? 's' : ''}{c.last_year ? `, dernière en ${c.last_year}` : ''}</span>
            </button>
          ))}
          {coauthors.length > 8 && <p className="text-[0.8125rem] text-slate-500 px-2">+ {coauthors.length - 8} autres</p>}
        </div>
      )}

      {node.suggestions?.length > 0 && (
        <div>
          <p className={heading}><Lightbulb className="w-3 h-3" /> Pistes de collaboration</p>
          {node.suggestions.map(s => (
            <button key={s.id} onClick={() => onSelect({ type: 'person', id: s.id })} className={row}>
              {s.name} <span className="text-slate-500">· proximité {s.similarity}%</span>
              <span className="block text-[0.8125rem] text-slate-500">Sujets communs : {s.shared_keywords.join(', ')}</span>
            </button>
          ))}
          <p className="text-[0.8125rem] text-slate-500 px-2 mt-1">
            Proximité thématique calculée sur les mots-clés, sans co-publication à ce jour. Piste à valider avec les personnes, pas une recommandation.
          </p>
        </div>
      )}

      {projects.length > 0 && (
        <div>
          <p className={heading}>Projets</p>
          {projects.map(p => (
            <button key={p.id ?? p.name} onClick={() => onSelect({ type: 'project', id: p.id ?? p.name })} className={row}>
              {p.name}<span className="text-slate-500">{p.period ? ` · ${p.period}` : ''}</span>
            </button>
          ))}
        </div>
      )}

      {students.length > 0 && (
        <div>
          <p className={heading}>Doctorants encadrés</p>
          {students.map(s => (
            <button key={s.id} onClick={() => onSelect({ type: 'star', id: s.id })} className={row}>{s.name}</button>
          ))}
        </div>
      )}
      <Link to={`/researcher/${node.id}`} className="inline-flex text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition">Voir le profil</Link>
    </div>
  );
}
