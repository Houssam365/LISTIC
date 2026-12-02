import { useState, useEffect, useMemo, useRef } from 'react';
import { Search } from 'lucide-react';
import ExportWidget from '../components/ExportWidget';
import api from '../lib/api';

const GUTTER = 'mx-auto w-full max-w-[1360px] px-5 md:px-8 lg:px-12';
const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function Meta({ label, children }) {
    if (!children) return null;
    return (
        <div className="border-t border-rule py-3">
            <dt className="kicker mb-1">{label}</dt>
            <dd className="text-ink">{children}</dd>
        </div>
    );
}

export default function ProjectDashboard() {
    const [projects, setProjects] = useState([]);
    const [loadingList, setLoadingList] = useState(true);
    const [listError, setListError] = useState(false);
    const [selectedProject, setSelectedProject] = useState(null);
    const [stats, setStats] = useState(null);
    const [loading, setLoading] = useState(false);
    const [statsError, setStatsError] = useState(false);
    const [filter, setFilter] = useState('');
    const detailRef = useRef(null);

    useEffect(() => {
        api.get('/projects')
            .then(res => { setProjects(res.data); setLoadingList(false); })
            .catch(() => { setListError(true); setLoadingList(false); });
    }, []);

    const handleProjectClick = async (project) => {
        setSelectedProject(project);
        setStats(null);
        setStatsError(false);
        setLoading(true);
        detailRef.current?.focus();
        try {
            const uid = project._unique_id || project.NOM;
            const res = await api.get(`/project/${uid}`);
            setStats(res.data.stats);
        } catch {
            setStatsError(true);
        } finally {
            setLoading(false);
        }
    };

    const filteredProjects = useMemo(() => {
        const q = norm(filter);
        return projects.filter(p => !q || norm(p.NOM).includes(q) || norm(p['MOTS CLÉS']).includes(q));
    }, [projects, filter]);

    const hal = stats?.hal;
    const p = selectedProject;

    return (
        <div className={`${GUTTER} pb-20`}>
            <header className="pt-12 pb-8 md:pt-16">
                <p className="kicker mb-3">Projets</p>
                <h1 className="text-[clamp(2rem,3vw,3rem)] leading-[1.08]">Projets de recherche</h1>
                <p className="mt-3 max-w-[720px] text-ink-2">Projets régionaux, nationaux, internationaux et d’incubation du laboratoire.</p>
            </header>

            <div className="grid gap-10 lg:grid-cols-12">
                <section aria-label="Liste des projets" className="lg:col-span-5">
                    <label htmlFor="projet-q" className="field-label">Rechercher un projet</label>
                    <div className="relative">
                        <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted" aria-hidden="true" />
                        <input id="projet-q" type="search" className="field !pl-10" placeholder="Nom ou mots-clés"
                            value={filter} onChange={e => setFilter(e.target.value)} />
                    </div>
                    <p className="mt-3 mb-2 text-sm text-ink-2" role="status" aria-live="polite">
                        {loadingList ? 'Chargement…' : `${filteredProjects.length} projet${filteredProjects.length > 1 ? 's' : ''}`}
                    </p>

                    {listError && <p role="alert" className="border border-danger p-4 text-danger">Impossible de charger les projets. Rechargez la page.</p>}
                    {!loadingList && !listError && filteredProjects.length === 0 && (
                        <p className="border-t border-rule py-6 text-ink-2">Aucun projet ne correspond à cette recherche.</p>
                    )}

                    <ul className="border-t border-rule">
                        {filteredProjects.map(item => {
                            const active = selectedProject === item;
                            return (
                                <li key={item._unique_id || item.NOM} className="rule-row">
                                    <button
                                        type="button" onClick={() => handleProjectClick(item)} aria-current={active ? 'true' : undefined}
                                        className={`block w-full px-2 py-4 text-left ${active ? 'bg-selected' : 'hover:bg-subtle'}`}
                                    >
                                        <span className="flex items-start justify-between gap-3">
                                            <span className="font-semibold text-ink">{item.NOM}</span>
                                            <span className="meta shrink-0">{item.type || 'Projet'}</span>
                                        </span>
                                        <span className="mt-1 block line-clamp-2 text-sm text-ink-2">{item['MOTS CLÉS'] || 'Aucun mot-clé renseigné'}</span>
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </section>

                <article ref={detailRef} tabIndex={-1} aria-label="Détail du projet" className="lg:col-span-7 outline-none">
                    {!p ? (
                        <div className="border-t border-rule pt-6">
                            <h2 className="text-2xl">Sélectionnez un projet</h2>
                            <p className="mt-2 text-ink-2">Choisissez un projet dans la liste pour afficher ses partenaires, ses financeurs et les publications associées.</p>
                        </div>
                    ) : (
                        <div className="space-y-8">
                            <div>
                                <div className="flex flex-wrap items-start justify-between gap-3">
                                    <p className="kicker">{p.type || 'Projet de recherche'}{p['PÉRIODE'] ? ` · ${p['PÉRIODE']}` : ''}</p>
                                    <ExportWidget
                                        data={{ project: p, stats }}
                                        jsonFilename={`${p.NOM}_report`}
                                        csvOptions={[
                                            { label: 'Publications détectées', data: hal?.recent_publications, filename: `${p.NOM}_publications`, description: 'Liste des publications trouvées' },
                                            { label: 'Contributeurs', data: hal?.top_authors ? Object.entries(hal.top_authors).map(([name, count]) => ({ name, count })) : [], filename: `${p.NOM}_contributors`, description: 'Auteurs principaux' },
                                        ]}
                                    />
                                </div>
                                <h2 className="mt-2 text-[clamp(1.75rem,2.6vw,2.5rem)] leading-[1.1]">{p.NOM}</h2>
                                {p['MOTS CLÉS'] && <p className="mt-3 max-w-[65ch] text-lg text-ink-2">{p['MOTS CLÉS']}</p>}
                            </div>

                            <dl>
                                <Meta label="Partenaires">{p['PARTENAIRES']}</Meta>
                                <Meta label="Financeurs">{p['FINANCEURS']}</Meta>
                            </dl>

                            <section aria-labelledby="hal-h">
                                <h3 id="hal-h" className="text-xl">Publications associées</h3>
                                <p className="meta mt-1">Source : HAL (API ouverte), correspondance par acronyme du projet. Le résultat peut être incomplet.</p>
                                {loading && <p className="mt-4 text-ink-2" role="status">Chargement des publications…</p>}
                                {statsError && <p role="alert" className="mt-4 border border-danger p-4 text-danger">Impossible de récupérer les données HAL pour ce projet.</p>}
                                {!loading && !statsError && stats && !hal?.found && (
                                    <p className="mt-4 border-t border-rule pt-4 text-ink-2">Aucune publication publique n’a été trouvée sur HAL pour cet acronyme.</p>
                                )}
                                {hal?.found && (
                                    <>
                                        <p className="mt-4 text-ink"><span className="font-serif text-4xl font-semibold tabular">{hal.total_publications}</span> publications trouvées</p>

                                        {hal.top_authors && (
                                            <div className="mt-6">
                                                <h4 className="font-semibold">Auteurs les plus fréquents</h4>
                                                <p className="meta">D’après les publications détectées pour ce projet. Cette liste n’est pas un classement.</p>
                                                <ul className="mt-2 border-t border-rule">
                                                    {Object.entries(hal.top_authors).slice(0, 5).map(([name, count]) => (
                                                        <li key={name} className="rule-row flex justify-between gap-3 py-2 text-sm">
                                                            <span className="truncate">{name}</span>
                                                            <span className="tabular text-ink-2">{count} publication{count > 1 ? 's' : ''}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {hal.recent_publications?.length > 0 && (
                                            <ul className="mt-6 border-t border-rule">
                                                {hal.recent_publications.map((doc, i) => (
                                                    <li key={i} className="rule-row py-4">
                                                        <p className="font-semibold text-ink">{doc.title_s && doc.title_s[0]}</p>
                                                        <p className="meta mt-1">{doc.producedDateY_i}{doc.journalTitle_s ? ` · ${doc.journalTitle_s}` : ''} · HAL</p>
                                                    </li>
                                                ))}
                                            </ul>
                                        )}
                                    </>
                                )}
                            </section>
                        </div>
                    )}
                </article>
            </div>
        </div>
    );
}
