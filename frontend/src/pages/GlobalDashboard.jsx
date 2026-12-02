import { useEffect, useState } from 'react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import api from '../lib/api';
import ExportWidget from '../components/ExportWidget';
import ChartBlock from '../components/ChartBlock';
import { PALETTE as COLORS, gridProps, axisProps, cursorProps, ChartTooltip } from '../lib/chartTheme';

const GUTTER = 'mx-auto w-full max-w-[1360px] px-5 md:px-8 lg:px-12';

const DOC_TYPE_MAPPING = {
    ART: 'Article de revue', COMM: 'Communication', OUV: 'Ouvrage', COUV: 'Chapitre d’ouvrage',
    DOUV: 'Direction d’ouvrage / actes', PATENT: 'Brevet', OTHER: 'Autre publication', UNDEFINED: 'Non défini',
    THESE: 'Thèse', HDR: 'HDR', REPORT: 'Rapport', POSTER: 'Poster', VIDEO: 'Vidéo', SOFTWARE: 'Logiciel',
    LECTURE: 'Cours', MAP: 'Carte', IMG: 'Image', SON: 'Son', PRESCONF: 'Conférence invitée',
    CREPORT: 'Rapport de recherche', ETHESE: 'Thèse (électronique)', MEM: 'Mémoire étudiant',
    PROCEEDINGS: 'Actes', ISSUE: 'Numéro spécial', BLOG: 'Billet de blog', NOTICE: 'Notice', TRAD: 'Traduction',
};

const LANG_MAPPING = { en: 'Anglais', fr: 'Français', es: 'Espagnol', de: 'Allemand', it: 'Italien' };

const tick = (size = 12) => ({ fill: 'currentColor', fontSize: size });
const trunc = (n) => (v) => (v.length > n ? `${v.substring(0, n)}…` : v);

function HBar({ data, name, width, tickSize = 12, trimAt, barSize = 18 }) {
    return (
        <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid {...gridProps} horizontal={false} />
                <XAxis type="number" allowDecimals={false} {...axisProps} />
                <YAxis type="category" dataKey="name" width={width} {...axisProps} tick={tick(tickSize)} interval={0} tickFormatter={trimAt ? trunc(trimAt) : undefined} />
                <Tooltip content={<ChartTooltip />} cursor={cursorProps} />
                <Bar dataKey="value" name={name} fill={COLORS[0]} radius={[0, 4, 4, 0]} barSize={barSize} isAnimationActive={false} />
            </BarChart>
        </ResponsiveContainer>
    );
}

export default function GlobalDashboard() {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);
    const [yearStart, setYearStart] = useState(2010);
    const [yearEnd, setYearEnd] = useState(new Date().getFullYear());

    useEffect(() => {
        const timer = setTimeout(async () => {
            setLoading(true);
            setError(false);
            try {
                const response = await api.get('/global-stats', { params: { start_year: yearStart, end_year: yearEnd } });
                setData(response.data.hal);
            } catch {
                setError(true);
            } finally {
                setLoading(false);
            }
        }, 500);
        return () => clearTimeout(timer);
    }, [yearStart, yearEnd]);

    const period = `${yearStart}–${yearEnd}`;
    const invalidRange = yearStart > yearEnd;

    let typeRows = [];
    let langRows = [];
    if (data) {
        const mappedTypes = (data.types || []).map(t => ({ ...t, name: DOC_TYPE_MAPPING[t.name] || t.name }));
        const rest = mappedTypes.slice(6).reduce((acc, c) => acc + c.value, 0);
        typeRows = mappedTypes.length ? [...mappedTypes.slice(0, 6), ...(rest ? [{ name: 'Autres', value: rest }] : [])] : [];
        const total = (data.languages || []).reduce((a, c) => a + c.value, 0);
        langRows = (data.languages || [])
            .map(l => ({ ...l, name: LANG_MAPPING[l.name] || l.name.toUpperCase() }))
            .filter(l => l.value > 0 && (total > 0 ? l.value / total >= 0.01 : true));
    }
    const structureRows = data?.structures
        ? data.structures.filter(s => !s.name.toLowerCase().includes('savoie mont blanc') && s.name.toLowerCase() !== 'usmb').slice(0, 10)
        : [];

    return (
        <div className={`${GUTTER} pb-20`}>
            <header className="pt-12 pb-8 md:pt-16">
                <p className="kicker mb-3">Statistiques</p>
                <h1 className="text-[clamp(2rem,3vw,3rem)] leading-[1.08]">Production scientifique du laboratoire</h1>
                <p className="mt-3 max-w-[720px] text-ink-2">Publications, mots-clés et types de documents d’après HAL. Chaque graphique répond à une question et dispose d’un tableau de données.</p>
            </header>

            <section aria-label="Période" className="mb-10 flex flex-wrap items-end justify-between gap-4 border-y border-rule py-5">
                <div className="flex flex-wrap items-end gap-4">
                    <div>
                        <label htmlFor="y0" className="field-label">Année de début</label>
                        <input id="y0" type="number" inputMode="numeric" className="field w-32" value={yearStart}
                            onChange={(e) => setYearStart(parseInt(e.target.value, 10) || yearStart)} aria-invalid={invalidRange} />
                    </div>
                    <div>
                        <label htmlFor="y1" className="field-label">Année de fin</label>
                        <input id="y1" type="number" inputMode="numeric" className="field w-32" value={yearEnd}
                            onChange={(e) => setYearEnd(parseInt(e.target.value, 10) || yearEnd)} aria-invalid={invalidRange} />
                    </div>
                    <p role="status" aria-live="polite" className="pb-3 text-sm text-ink-2">{loading ? 'Mise à jour des données…' : `Période affichée : ${period}`}</p>
                </div>
                {data && (
                    <ExportWidget
                        data={data}
                        jsonFilename="listic_global_stats"
                        csvOptions={[
                            { label: 'Publications par année', data: data.years, filename: 'global_publications_timeline', description: 'Effectifs annuels' },
                            { label: 'Types de documents', data: data.types, filename: 'global_doc_types', description: 'Répartition par type' },
                            { label: 'Mots-clés', data: data.keywords, filename: 'global_keywords', description: 'Thématiques les plus fréquentes' },
                            { label: 'Revues et conférences', data: data.journals, filename: 'global_journals', description: 'Lieux de publication' },
                            { label: 'Structures partenaires', data: data.structures, filename: 'global_structures', description: 'Laboratoires partenaires' },
                        ]}
                    />
                )}
            </section>
            {invalidRange && <p role="alert" className="mb-6 border border-warning p-3 text-warning">L’année de début est postérieure à l’année de fin.</p>}

            {error && <p role="alert" className="border border-danger p-4 text-danger">Impossible de charger les statistiques. Vérifiez que le serveur est disponible.</p>}
            {!data && loading && <p className="text-ink-2" role="status">Chargement des statistiques…</p>}

            {data && (
                <div className="space-y-14">
                    <ChartBlock title="Combien de publications par année ?" source="HAL" period={period} unit="publications par an" rows={data.years} nameLabel="Année" valueLabel="Publications">
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={data.years} margin={{ top: 8, right: 16, left: -8, bottom: 0 }}>
                                <CartesianGrid {...gridProps} vertical={false} />
                                <XAxis dataKey="name" {...axisProps} tick={tick()} />
                                <YAxis allowDecimals={false} {...axisProps} tick={tick()} />
                                <Tooltip content={<ChartTooltip />} cursor={{ stroke: COLORS[0] }} />
                                <Area type="linear" dataKey="value" name="Publications" stroke={COLORS[0]} strokeWidth={2} fill={COLORS[0]} fillOpacity={0.12}
                                    dot={{ fill: COLORS[0], r: 3, strokeWidth: 0 }} activeDot={{ r: 5, strokeWidth: 0 }} isAnimationActive={false} />
                            </AreaChart>
                        </ResponsiveContainer>
                    </ChartBlock>

                    <ChartBlock title="Quels types de documents publie-t-on ?" source="HAL" period={period} unit="documents" rows={typeRows} nameLabel="Type de document" valueLabel="Documents" height={360}>
                        <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={typeRows} layout="vertical" margin={{ top: 5, right: 16, left: 0, bottom: 5 }}>
                                <CartesianGrid {...gridProps} horizontal={false} />
                                <XAxis type="number" allowDecimals={false} {...axisProps} tick={tick()} />
                                <YAxis type="category" dataKey="name" width={190} {...axisProps} tick={tick()} interval={0} />
                                <Tooltip content={<ChartTooltip />} cursor={cursorProps} />
                                <Bar dataKey="value" name="Documents" fill={COLORS[0]} radius={[0, 4, 4, 0]} barSize={22} isAnimationActive={false} />
                            </BarChart>
                        </ResponsiveContainer>
                    </ChartBlock>

                    <ChartBlock title="Quelles thématiques reviennent le plus ?" description="Les 20 mots-clés les plus fréquents dans les publications." source="HAL" period={period} unit="occurrences" rows={(data.keywords || []).slice(0, 20)} nameLabel="Mot-clé" valueLabel="Occurrences" height={560}>
                        <HBar data={(data.keywords || []).slice(0, 20)} name="Occurrences" width={160} />
                    </ChartBlock>

                    <ChartBlock title="Où publie-t-on ?" description="Les 8 revues et conférences les plus fréquentes." source="HAL" period={period} unit="publications" rows={(data.journals || []).slice(0, 8)} nameLabel="Revue ou conférence" valueLabel="Publications" height={420}>
                        <HBar data={(data.journals || []).slice(0, 8)} name="Publications" width={240} trimAt={36} barSize={22} />
                    </ChartBlock>

                    <ChartBlock title="Dans quelles langues publie-t-on ?" description="Langues représentant au moins 1 % des documents." source="HAL" period={period} unit="documents" rows={langRows} nameLabel="Langue" valueLabel="Documents" height={260}>
                        <HBar data={langRows} name="Documents" width={110} barSize={22} />
                    </ChartBlock>

                    <ChartBlock title="Avec quelles structures co-publie-t-on ?" description="Les 10 structures les plus fréquentes, hors université de tutelle." source="HAL" period={period} unit="co-publications" rows={structureRows} nameLabel="Structure" valueLabel="Co-publications" height={480}>
                        <HBar data={structureRows} name="Co-publications" width={300} trimAt={46} barSize={22} />
                    </ChartBlock>
                </div>
            )}
        </div>
    );
}
