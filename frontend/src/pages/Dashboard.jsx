import { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../lib/api';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar } from 'recharts';
import ExportWidget from '../components/ExportWidget';
import ChartBlock from '../components/ChartBlock';
import { PALETTE as COLORS, gridProps, axisProps, cursorProps, ChartTooltip } from '../lib/chartTheme';
import { categoryLabel } from '../lib/cardTheme';

const GUTTER = 'mx-auto w-full max-w-[1360px] px-5 md:px-8 lg:px-12';

const DOC_TYPE_MAPPING = {
    ART: 'Article de revue', COMM: 'Communication', OUV: 'Ouvrage', COUV: 'Chapitre d’ouvrage',
    DOUV: 'Direction d’ouvrage / actes', PATENT: 'Brevet', OTHER: 'Autre publication', UNDEFINED: 'Non défini',
    THESE: 'Thèse', HDR: 'HDR', REPORT: 'Rapport', POSTER: 'Poster', VIDEO: 'Vidéo', SOFTWARE: 'Logiciel',
    LECTURE: 'Cours', PRESCONF: 'Conférence invitée', CREPORT: 'Rapport de recherche', ETHESE: 'Thèse (électronique)',
    MEM: 'Mémoire étudiant', PROCEEDINGS: 'Actes', ISSUE: 'Numéro spécial',
};

const tick = { fill: 'currentColor', fontSize: 12 };
const trunc = (v) => (v.length > 24 ? `${v.substring(0, 24)}…` : v);
const toRows = (obj, n = 10) => Object.entries(obj || {}).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value).slice(0, n);

function HBar({ rows, name, width = 170, color = COLORS[0] }) {
    return (
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={rows} layout="vertical" margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...axisProps} tick={tick} />
                <YAxis type="category" dataKey="name" width={width} {...axisProps} tick={tick} interval={0} tickFormatter={trunc} />
                <Tooltip content={<ChartTooltip />} cursor={cursorProps} />
                <Bar dataKey="value" name={name} fill={color} radius={[0, 4, 4, 0]} barSize={16} isAnimationActive={false} />
            </BarChart>
        </ResponsiveContainer>
    );
}

export default function Dashboard() {
    const { id } = useParams();
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [dbStats, setDbStats] = useState(null);
    const [phdStudents, setPhdStudents] = useState([]);

    const [startYear, setStartYear] = useState('');
    const [endYear, setEndYear] = useState('');
    const [selectedKeyword, setSelectedKeyword] = useState('');
    const [allKeywords, setAllKeywords] = useState([]);

    const fetchData = (params) => {
        setLoading(true);
        api.get(`/researcher/${id}`, { params })
            .then(res => { setData(res.data); setLoading(false); })
            .catch(() => { setError('Impossible de charger les données de ce chercheur.'); setLoading(false); });
    };

    useEffect(() => {
        setStartYear('');
        setEndYear('');
        setSelectedKeyword('');
        setAllKeywords([]);
        setDbStats(null);
        setError(null);

        setLoading(true);
        api.get(`/researcher/${id}`)
            .then(res => { setData(res.data); setPhdStudents(res.data.phd_students || []); setLoading(false); })
            .catch(() => { setError('Impossible de charger les données de ce chercheur.'); setLoading(false); });

        api.get(`/api/researchers/${id}/publications`)
            .then(res => setDbStats({ pub_count: res.data.total }))
            .catch(() => {});
    }, [id]);

    useEffect(() => {
        if (data?.stats?.hal && allKeywords.length === 0) {
            const keys = Object.keys(data.stats.hal.top_keywords || {});
            if (keys.length > 0) setAllKeywords(keys);
        }
    }, [data, allKeywords.length]);

    const apply = (e) => {
        e?.preventDefault();
        fetchData({ start_year: startYear || undefined, end_year: endYear || undefined, keyword: selectedKeyword || undefined });
    };
    const clear = () => {
        setStartYear(''); setEndYear(''); setSelectedKeyword('');
        fetchData({});
    };

    if (error) {
        return (
            <div className={`${GUTTER} py-16`}>
                <p role="alert" className="border border-danger p-4 text-danger">{error}</p>
                <Link to="/chercheurs" className="btn-text mt-4">Retour aux chercheurs</Link>
            </div>
        );
    }
    if (loading && !data) return <p className={`${GUTTER} py-16 text-ink-2`} role="status">Chargement du profil…</p>;
    if (!data) return null;

    const { profile, stats } = data;
    const hal = stats.hal;
    const dblp = stats.dblp;
    const sourceStats = hal.found ? hal : dblp;
    const sourceName = hal.found ? 'HAL' : 'DBLP';

    const yearRows = Object.entries(sourceStats.years_distribution || {})
        .map(([year, count]) => ({ name: year, value: count }))
        .sort((a, b) => a.name - b.name);
    const allTypes = Object.entries(sourceStats.types_distribution || {})
        .map(([name, value]) => ({ name: DOC_TYPE_MAPPING[name] || name, value }))
        .sort((a, b) => b.value - a.value);
    const rest = allTypes.slice(5).reduce((a, c) => a + c.value, 0);
    const typeRows = rest > 0 ? [...allTypes.slice(0, 5), { name: 'Autres', value: rest }] : allTypes.slice(0, 5);
    const keywordRows = toRows(sourceStats.top_keywords);
    const venueRows = toRows(sourceStats.top_venues || sourceStats.top_journals);
    const collabRows = toRows(sourceStats.top_collaborators);
    const period = yearRows.length ? `${yearRows[0].name}–${yearRows[yearRows.length - 1].name}` : 'toutes années';
    const pubCount = dbStats ? dbStats.pub_count : hal.total_publications;
    const activePhd = phdStudents.filter(d => d.status !== 'defended').length;

    return (
        <div className={`${GUTTER} pb-20`}>
            <Link to="/chercheurs" className="btn-text mt-8">
                <ArrowLeft className="h-4 w-4" aria-hidden="true" /> Retour aux chercheurs
            </Link>

            <header className="border-b border-rule pb-8 pt-6">
                <p className="kicker mb-3">{categoryLabel(profile.category) || 'Chercheur'}</p>
                <h1 className="text-[clamp(2rem,3.4vw,3.5rem)] leading-[1.08]">{profile.name}</h1>
                <dl className="mt-6 grid max-w-3xl grid-cols-2 gap-x-8 gap-y-4 sm:grid-cols-4">
                    <div><dt className="meta">Publications</dt><dd className="font-serif text-3xl font-semibold tabular">{pubCount ?? '–'}</dd></div>
                    {hal.top_collaborators && <div><dt className="meta">Co-auteurs</dt><dd className="font-serif text-3xl font-semibold tabular">{Object.keys(hal.top_collaborators).length}</dd></div>}
                    {phdStudents.length > 0 && <div><dt className="meta">Doctorants actifs</dt><dd className="font-serif text-3xl font-semibold tabular">{activePhd}</dd></div>}
                    {profile.office && <div><dt className="meta">Bureau</dt><dd className="text-lg">{profile.office}</dd></div>}
                </dl>
                <p className="meta mt-3">Publications : entrepôt HAL local. Les effectifs décrivent l’activité, ils ne mesurent pas la qualité.</p>
                {profile.url_listic && (
                    <a href={profile.url_listic} target="_blank" rel="noreferrer" className="btn-secondary mt-5">
                        Page sur le site du LISTIC <ExternalLink className="h-4 w-4" aria-hidden="true" /><span className="sr-only"> (nouvel onglet)</span>
                    </a>
                )}
            </header>

            <form onSubmit={apply} aria-label="Filtres" className="my-8 flex flex-wrap items-end justify-between gap-4">
                <div className="flex flex-wrap items-end gap-4">
                    <div>
                        <label htmlFor="d-y0" className="field-label">Depuis l’année</label>
                        <input id="d-y0" type="number" inputMode="numeric" placeholder="2015" className="field w-32" value={startYear} onChange={e => setStartYear(e.target.value ? parseInt(e.target.value, 10) : '')} />
                    </div>
                    <div>
                        <label htmlFor="d-y1" className="field-label">Jusqu’à l’année</label>
                        <input id="d-y1" type="number" inputMode="numeric" placeholder="2025" className="field w-32" value={endYear} onChange={e => setEndYear(e.target.value ? parseInt(e.target.value, 10) : '')} />
                    </div>
                    <div>
                        <label htmlFor="d-kw" className="field-label">Thématique</label>
                        <select id="d-kw" className="field w-56" value={selectedKeyword} onChange={e => setSelectedKeyword(e.target.value)}>
                            <option value="">Toutes</option>
                            {allKeywords.map(kw => <option key={kw} value={kw}>{kw}</option>)}
                        </select>
                    </div>
                    <button type="submit" className="btn-primary">Appliquer</button>
                    {(startYear || endYear || selectedKeyword) && <button type="button" onClick={clear} className="btn-secondary">Réinitialiser</button>}
                </div>
                <ExportWidget
                    data={data}
                    jsonFilename={`${profile.name.replace(/\s+/g, '_')}_stats`}
                    csvOptions={[
                        { label: 'Publications par année', data: yearRows, filename: `${profile.name}_timeline`, description: 'Effectifs annuels' },
                        { label: 'Publications récentes', data: sourceStats.recent_publications, filename: `${profile.name}_recent_pubs`, description: 'Liste' },
                        { label: 'Thématiques', data: keywordRows, filename: `${profile.name}_keywords`, description: 'Fréquence' },
                        { label: 'Co-auteurs', data: collabRows, filename: `${profile.name}_collaborators`, description: 'Co-auteurs fréquents' },
                    ]}
                />
            </form>
            <p role="status" aria-live="polite" className="sr-only">{loading ? 'Mise à jour…' : ''}</p>

            {!hal.found && !dblp.found && (
                <p className="mb-8 border border-warning p-4 text-warning">Aucune statistique détaillée n’a été trouvée pour ce chercheur dans les bases publiques (HAL, DBLP).</p>
            )}

            <div className="space-y-14">
                <ChartBlock title="Combien de publications par année ?" source={sourceName} period={period} unit="publications par an" rows={yearRows} nameLabel="Année" valueLabel="Publications" height={280}>
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={yearRows} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                            <CartesianGrid {...gridProps} vertical={false} />
                            <XAxis dataKey="name" {...axisProps} tick={tick} />
                            <YAxis allowDecimals={false} {...axisProps} tick={tick} />
                            <Tooltip content={<ChartTooltip />} cursor={{ stroke: COLORS[0] }} />
                            <Area type="linear" dataKey="value" name="Publications" stroke={COLORS[0]} strokeWidth={2} fill={COLORS[0]} fillOpacity={0.12} dot={{ fill: COLORS[0], r: 3, strokeWidth: 0 }} isAnimationActive={false} />
                        </AreaChart>
                    </ResponsiveContainer>
                </ChartBlock>

                <ChartBlock title="Quels types de documents ?" source={sourceName} period={period} unit="documents" rows={typeRows} nameLabel="Type" valueLabel="Documents" height={260}>
                    <HBar rows={typeRows} name="Documents" width={190} />
                </ChartBlock>

                <ChartBlock title="Sur quelles thématiques ?" description="Les 10 mots-clés les plus fréquents." source={sourceName} period={period} unit="occurrences" rows={keywordRows} nameLabel="Mot-clé" valueLabel="Occurrences" height={400}>
                    <HBar rows={keywordRows} name="Occurrences" />
                </ChartBlock>

                <ChartBlock title="Dans quels lieux de publication ?" description="Revues et conférences les plus fréquentes." source={sourceName} period={period} unit="publications" rows={venueRows} nameLabel="Revue ou conférence" valueLabel="Publications" height={400}>
                    <HBar rows={venueRows} name="Publications" />
                </ChartBlock>

                <section aria-labelledby="co-h" className="border-t border-rule pt-6">
                    <h2 id="co-h" className="text-2xl">Avec quels co-auteurs ?</h2>
                    <p className="meta mt-1">Source : {sourceName} · Unité : articles co-signés. Cette liste décrit des collaborations, pas une performance.</p>
                    {collabRows.length === 0 ? <p className="mt-4 text-ink-2">Aucune information sur les co-auteurs.</p> : (
                        <ul className="mt-4 grid gap-x-10 border-t border-rule md:grid-cols-2">
                            {collabRows.map(c => (
                                <li key={c.name} className="rule-row flex justify-between gap-3 py-2 text-sm">
                                    <span className="truncate" title={c.name}>{c.name}</span>
                                    <span className="tabular text-ink-2">{c.value} article{c.value > 1 ? 's' : ''}</span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

                <section aria-labelledby="rp-h" className="border-t border-rule pt-6">
                    <h2 id="rp-h" className="text-2xl">Publications récentes</h2>
                    <p className="meta mt-1">Source : {sourceName}. Les liens ouvrent la publication ou, à défaut, une recherche Google Scholar.</p>
                    {!sourceStats.recent_publications?.length ? <p className="mt-4 text-ink-2">Aucune publication récente trouvée.</p> : (
                        <ul className="mt-4 border-t border-rule">
                            {sourceStats.recent_publications.map((pub, i) => {
                                const title = pub.title || pub.title_s?.[0];
                                return (
                                    <li key={i} className="rule-row grid gap-x-4 py-3 sm:grid-cols-[4rem_1fr]">
                                        <span className="tabular text-ink-2">{pub.year || pub.producedDateY_i}</span>
                                        <span>
                                            <a href={pub.url || `https://scholar.google.com/scholar?q=${encodeURIComponent(title || '')}`} target="_blank" rel="noreferrer" className="font-semibold text-action underline underline-offset-2">
                                                {title}<span className="sr-only"> (nouvel onglet)</span>
                                            </a>
                                            <span className="meta block">{pub.venue || pub.journalTitle_s}</span>
                                        </span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </section>

                {phdStudents.length > 0 && (
                    <section aria-labelledby="phd-h" className="border-t border-rule pt-6">
                        <h2 id="phd-h" className="text-2xl">Doctorants encadrés <span className="tabular text-ink-2">({phdStudents.length})</span></h2>
                        <ul className="mt-4 border-t border-rule">
                            {phdStudents.map((doc, i) => (
                                <li key={i} className="rule-row py-3">
                                    <p className="flex flex-wrap items-baseline gap-x-3">
                                        <span className="font-semibold">{doc.name}</span>
                                        <span className="rounded border border-control px-2 text-sm text-ink-2">{doc.status === 'defended' ? 'Soutenu' : 'En cours'}</span>
                                    </p>
                                    {doc.sujet && doc.sujet !== 'Non trouve' && <p className="mt-1 text-ink-2">{doc.sujet}</p>}
                                    <p className="meta mt-1">
                                        {[doc.start_date && `Depuis ${doc.start_date.substring(0, 7)}`, doc.theme && doc.theme !== 'Non trouve' && doc.theme, doc.defense_date && `Soutenance : ${doc.defense_date}`].filter(Boolean).join(' · ')}
                                    </p>
                                </li>
                            ))}
                        </ul>
                    </section>
                )}
            </div>
        </div>
    );
}
