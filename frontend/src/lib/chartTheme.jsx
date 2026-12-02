// Shared recharts styling. Data colours are tokens (see index.css) so they adapt to light and dark.
// Colour is an identifier only: always pair it with a label, legend, or data table.
export const PALETTE = ['rgb(var(--c1))', 'rgb(var(--c2))', 'rgb(var(--c3))', 'rgb(var(--c4))', 'rgb(var(--c5))', 'rgb(var(--c6))'];

export const chartText = 'text-ink-2';

export const gridProps = {
    stroke: 'rgb(var(--rule))',
    strokeOpacity: 1,
};

export const axisProps = {
    axisLine: false,
    tickLine: false,
    tick: { fill: 'currentColor', fontSize: 12 },
};

export const cursorProps = { fill: 'rgb(var(--subtle))', fillOpacity: 1 };

export function ChartTooltip({ active, payload, label, unit }) {
    if (!active || !payload || !payload.length) return null;
    return (
        <div className="rounded border border-control bg-surface px-3 py-2 text-sm text-ink">
            <p className="mb-1 font-semibold">{label ?? payload[0].name}</p>
            {payload.map((p, i) => (
                <p key={i} className="flex items-center gap-2 text-ink-2">
                    <span className="inline-block h-2 w-2 rounded-sm" style={{ background: p.color || p.payload?.fill }} />
                    <span>{p.name}</span>
                    <span className="ml-auto font-semibold tabular">{p.value}{unit || ''}</span>
                </p>
            ))}
        </div>
    );
}

// Flat, translucent area fill (no gradient).
export function GradientDef({ id, color }) {
    return (
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.14} />
            <stop offset="100%" stopColor={color} stopOpacity={0.14} />
        </linearGradient>
    );
}
