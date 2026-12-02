import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import api from '../lib/api';
import ResearcherCard from '../components/ResearcherCard';
import Initials from '../components/Initials';
import { categoryLabel, counts } from '../lib/cardTheme';

const GUTTER = 'mx-auto w-full max-w-[1360px] px-5 md:px-8 lg:px-12';
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Home() {
    const [researchers, setResearchers] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [params, setParams] = useSearchParams();

    const query = params.get('q') || '';
    const category = params.get('categorie') || 'all';
    const sort = params.get('tri') || 'nom';
    const view = params.get('vue') || 'liste';

    const setParam = (key, value, fallback) => {
        const next = new URLSearchParams(params);
        if (!value || value === fallback) next.delete(key); else next.set(key, value);
        setParams(next, { replace: true });
    };

    useEffect(() => {
        // /cards includes pub_count and project_count from the local DB; fall back to the basic endpoint.
        api.get('/api/researchers/cards')
            .then(res => { setResearchers(res.data); setLoading(false); })
            .catch(() => api.get('/researchers')
                .then(r => { setResearchers(r.data); setLoading(false); })
                .catch(() => { setError(true); setLoading(false); }));
    }, []);

    const categories = useMemo(() => [...new Set(researchers.map(r => r.category).filter(Boolean))].sort(), [researchers]);

    const filtered = useMemo(() => {
        const q = norm(query);
        const list = researchers.filter(r =>
            (category === 'all' || r.category === category) &&
            (!q || norm(r.name).includes(q) || norm(r.email).includes(q)));
        const byName = (a, b) => a.name.localeCompare(b.name, 'fr');
        return list.sort(sort === 'categorie'
            ? (a, b) => (a.category || '').localeCompare(b.category || '', 'fr') || byName(a, b)
            : byName);
    }, [researchers, query, category, sort]);

    const hasFilters = Boolean(query) || category !== 'all';
    const reset = () => setParams(new URLSearchParams(), { replace: true });

    return (
        <div className="pb-20">
            <section className={`${GUTTER} pt-12 pb-8 md:pt-16`}>
                <p className="kicker mb-3">Annuaire</p>
                <h1 className="text-[clamp(2rem,3vw,3rem)] leading-[1.08]">Les chercheurs du laboratoire</h1>
                <p className="mt-3 max-w-[720px] text-ink-2">Profils, publications et projets des membres du LISTIC.</p>
            </section>

            <section aria-label="Recherche et filtres" className="border-y border-rule bg-surface py-5">
                <div className={`${GUTTER} flex flex-col gap-4 lg:flex-row lg:items-end`}>
                    <div className="flex-1">
                        <label htmlFor="q" className="field-label">Rechercher un chercheur</label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted" aria-hidden="true" />
                            <input
                                id="q" type="search" className="field !pl-10"
                                placeholder="Nom ou adresse e-mail"
                                value={query} onChange={e => setParam('q', e.target.value, '')}
                            />
                        </div>
                    </div>
                    <div>
                        <label htmlFor="cat" className="field-label">Catégorie</label>
                        <select id="cat" className="field lg:w-56" value={category} onChange={e => setParam('categorie', e.target.value, 'all')}>
                            <option value="all">Toutes</option>
                            {categories.map(c => <option key={c} value={c}>{categoryLabel(c)}</option>)}
                        </select>
                    </div>
                    <div>
                        <label htmlFor="tri" className="field-label">Trier par</label>
                        <select id="tri" className="field lg:w-44" value={sort} onChange={e => setParam('tri', e.target.value, 'nom')}>
                            <option value="nom">Nom</option>
                            <option value="categorie">Catégorie</option>
                        </select>
                    </div>
                    <div role="group" aria-label="Affichage" className="flex">
                        {[['liste', 'Liste'], ['cartes', 'Cartes']].map(([v, l]) => (
                            <button
                                key={v} type="button" aria-pressed={view === v}
                                onClick={() => setParam('vue', v, 'liste')}
                                className={`btn border border-control first:rounded-r-none last:rounded-l-none last:border-l-0 ${view === v ? 'bg-selected font-semibold text-ink' : 'text-ink-2 hover:bg-subtle'}`}
                            >{l}</button>
                        ))}
                    </div>
                </div>
            </section>

            <section className={`${GUTTER} pt-6`}>
                <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
                    <p className="text-sm text-ink-2" role="status" aria-live="polite">
                        {loading ? 'Chargement…' : `${filtered.length} chercheur${filtered.length > 1 ? 's' : ''}`}
                    </p>
                    {hasFilters && (
                        <>
                            <ul className="flex flex-wrap gap-2">
                                {query && <li className="rounded border border-control px-2 py-0.5 text-sm">Recherche : « {query} »</li>}
                                {category !== 'all' && <li className="rounded border border-control px-2 py-0.5 text-sm">Catégorie : {categoryLabel(category)}</li>}
                            </ul>
                            <button type="button" onClick={reset} className="btn-text text-sm">Réinitialiser</button>
                        </>
                    )}
                </div>

                {error && (
                    <p role="alert" className="border border-danger p-4 text-danger">
                        Impossible de charger les chercheurs. Vérifiez que le serveur est disponible, puis rechargez la page.
                    </p>
                )}

                {!loading && !error && filtered.length === 0 && (
                    <div className="border-t border-rule py-12">
                        <h2 className="text-2xl">Aucun résultat</h2>
                        <p className="mt-2 text-ink-2">Aucun chercheur ne correspond à ces critères.</p>
                        <button type="button" onClick={reset} className="btn-secondary mt-4">Réinitialiser les filtres</button>
                    </div>
                )}

                {!error && filtered.length > 0 && view === 'liste' && (
                    <ul className="border-t border-rule">
                        {filtered.map(r => (
                            <li key={r._unique_id} className="rule-row">
                                <Link to={`/researcher/${r._unique_id}`} className="group grid items-center gap-x-4 gap-y-1 py-4 md:grid-cols-12 hover:bg-subtle">
                                    <span className="flex items-center gap-3 md:col-span-5">
                                        <Initials name={r.name} />
                                        <span className="break-words font-semibold text-ink">{r.name}</span>
                                    </span>
                                    <span className="meta md:col-span-3">{categoryLabel(r.category)}</span>
                                    <span className="text-sm tabular text-ink-2 md:col-span-3">{counts(r).join(' · ')}</span>
                                    <ArrowRight className="hidden h-5 w-5 justify-self-end text-action md:block" aria-hidden="true" />
                                </Link>
                            </li>
                        ))}
                    </ul>
                )}

                {!error && filtered.length > 0 && view === 'cartes' && (
                    <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
                        {filtered.map(r => (
                            <ResearcherCard key={r._unique_id} r={r} showContact profileHref={`/researcher/${r._unique_id}`} />
                        ))}
                    </div>
                )}
            </section>
        </div>
    );
}
