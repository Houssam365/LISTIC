import React from 'react';
import { Info } from 'lucide-react';

// Provenance of the map: what it is computed from, how, and what it cannot say.
export default function HowToRead({ meta }) {
  if (!meta) return null;
  const withKw = meta.publications_with_keywords ?? 0;
  const inScope = meta.publications_in_scope ?? 0;
  const coverage = inScope ? Math.round((withKw / inScope) * 100) : 0;
  const [from, to] = meta.year_range || [];
  return (
    <details className="rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5 text-xs text-slate-600 dark:text-slate-300">
      <summary className="cursor-pointer px-4 py-2.5 font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-2">
        <Info className="w-3.5 h-3.5" /> Comment lire cette carte
      </summary>
      <div className="px-4 pb-4 space-y-2 leading-relaxed">
        <p>
          Chaque cercle est un <strong>domaine</strong> : un groupe de chercheurs dont les publications partagent des mots-clés HAL.
          Deux domaines proches sur la carte traitent de sujets voisins. La taille d'un point indique le nombre de publications
          attribuées, pas la qualité d'un travail. Les doctorants (étoiles) suivent leurs encadrants.
        </p>
        <p>
          Les <strong>co-publications</strong> (liens pleins) montrent qui a déjà écrit ensemble. La <strong>proximité thématique</strong> (liens pointillés)
          mesure des sujets communs. Un domaine très proche thématiquement mais sans co-publication est une piste de rapprochement.
        </p>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 pt-1">
          <dt className="font-semibold">Méthode</dt><dd>{meta.method}</dd>
          <dt className="font-semibold">Indicateur</dt><dd>{meta.formula}</dd>
          <dt className="font-semibold">Sources</dt><dd>{(meta.sources || []).join(' ; ')}</dd>
          <dt className="font-semibold">Période</dt><dd>{from || 'début'} à {to || 'fin'}</dd>
          <dt className="font-semibold">Données</dt>
          <dd>{inScope} publications attribuées, dont {withKw} ({coverage} %) avec mots-clés : seules ces dernières définissent les domaines.</dd>
          <dt className="font-semibold">Calcul</dt><dd>{meta.computed_at ? new Date(meta.computed_at).toLocaleString('fr-FR') : '—'}</dd>
        </dl>
        {(meta.caveats || []).length > 0 && (
          <ul className="list-disc pl-5 text-slate-500">
            {meta.caveats.map(c => <li key={c}>{c}</li>)}
          </ul>
        )}
      </div>
    </details>
  );
}
