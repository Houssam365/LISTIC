import React from 'react';
import { Search, X } from 'lucide-react';

// Search over people, doctoral subjects, keywords, domains and projects, with the reason of each match.
export default function UniverseSearch({ query, onQuery, results, onPick }) {
  const list = results?.list.slice(0, 8) ?? [];
  const kind = { cluster: 'Domaine', person: 'Chercheur', star: 'Doctorant' };
  return (
    <div className="relative">
      <Search className="absolute left-2.5 top-2 w-3.5 h-3.5 text-slate-500" />
      <input value={query} onChange={e => onQuery(e.target.value)} placeholder="Personne, mot-clé, sujet, projet…"
        aria-label="Rechercher dans la carte"
        className="pl-8 pr-7 py-1.5 w-72 text-xs rounded-lg bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none" />
      {query && (
        <button onClick={() => onQuery('')} aria-label="Effacer la recherche" className="absolute right-1.5 top-1.5 p-0.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10">
          <X className="w-3.5 h-3.5" />
        </button>
      )}
      {results && (
        <div className="absolute z-20 mt-1 w-96 max-h-72 overflow-y-auto rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-slate-900 p-1">
          {list.length === 0 && <p className="text-xs text-slate-500 px-2 py-2">Aucun résultat.</p>}
          {list.map(h => (
            <button key={`${h.type}-${h.id}`} onClick={() => onPick(h)}
              className="w-full text-left px-2 py-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10">
              <span className="text-xs text-slate-800 dark:text-slate-100">{h.name}</span>
              <span className="ml-2 text-[0.8125rem] uppercase tracking-wide text-slate-500">{kind[h.type]}</span>
              <span className="block text-[0.8125rem] text-slate-500">trouvé via : {h.reasons.join(' · ')}</span>
            </button>
          ))}
          {results.list.length > list.length && (
            <p className="text-[0.8125rem] text-slate-500 px-2 py-1">+ {results.list.length - list.length} autres, surlignés sur la carte.</p>
          )}
        </div>
      )}
    </div>
  );
}
