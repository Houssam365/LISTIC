import { useId, useState } from 'react';

// One chart = one question. The table below is a full alternative to the graphic.
export default function ChartBlock({ title, description, source, period, unit = 'publications', rows, valueLabel = 'Nombre', nameLabel = 'Catégorie', height = 320, children }) {
    const [showTable, setShowTable] = useState(false);
    const id = useId();
    const hasRows = Array.isArray(rows) && rows.length > 0;

    return (
        <section aria-labelledby={`${id}-t`} className="border-t border-rule pt-6">
            <h2 id={`${id}-t`} className="text-2xl">{title}</h2>
            {description && <p className="mt-1 max-w-[65ch] text-ink-2">{description}</p>}
            <p className="meta mt-1">
                {[source && `Source : ${source}`, period && `Période : ${period}`, unit && `Unité : ${unit}`].filter(Boolean).join(' · ')}
            </p>

            {!hasRows ? (
                <p className="mt-4 text-ink-2">Aucune donnée disponible pour cette période. Une absence de donnée n’est pas un zéro.</p>
            ) : (
                <>
                    <div
                        role="img" tabIndex={0}
                        aria-label={`${title}. ${rows.length} valeurs. Le tableau de données ci-dessous donne le détail.`}
                        className="mt-4 w-full text-ink-2" style={{ height }}
                    >
                        {children}
                    </div>
                    <button type="button" className="btn-secondary mt-4" aria-expanded={showTable} aria-controls={`${id}-tbl`} onClick={() => setShowTable(v => !v)}>
                        {showTable ? 'Masquer le tableau' : 'Afficher le tableau de données'}
                    </button>
                    {showTable && (
                        <div id={`${id}-tbl`} className="mt-3 max-h-96 overflow-auto border border-rule">
                            <table className="w-full text-left text-sm">
                                <caption className="sr-only">{title}</caption>
                                <thead className="sticky top-0 bg-subtle">
                                    <tr>
                                        <th scope="col" className="px-3 py-2 font-semibold">{nameLabel}</th>
                                        <th scope="col" className="px-3 py-2 text-right font-semibold">{valueLabel}</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {rows.map((r, i) => (
                                        <tr key={i} className="border-t border-rule">
                                            <th scope="row" className="px-3 py-2 font-normal">{r.name}</th>
                                            <td className="px-3 py-2 text-right tabular">{r.value}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    )}
                </>
            )}
        </section>
    );
}
