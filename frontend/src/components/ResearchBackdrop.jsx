import { useMemo } from 'react';
import { motion, useReducedMotion } from 'framer-motion';

const W = 1200;
const H = 600;
const LOOP = { repeat: Infinity, ease: 'easeInOut' };

// Deterministic generator so decorations never change between renders.
function rng(seed) {
    let a = seed;
    return () => {
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

// Collaboration network: drifting nodes, drawn links, data packets travelling along them.
function Network({ seed, reduce }) {
    const { nodes, edges } = useMemo(() => {
        const r = rng(seed);
        const ns = Array.from({ length: 24 }, () => ({ x: 40 + r() * (W - 80), y: 40 + r() * (H - 80), r: 2.5 + r() * 4 }));
        const seen = new Set();
        const es = [];
        ns.forEach((n, i) => {
            ns.map((m, j) => ({ j, d: (m.x - n.x) ** 2 + (m.y - n.y) ** 2 }))
                .filter(o => o.j !== i).sort((a, b) => a.d - b.d).slice(0, 2)
                .forEach(({ j }) => {
                    const key = i < j ? `${i}-${j}` : `${j}-${i}`;
                    if (!seen.has(key)) { seen.add(key); es.push({ a: ns[i], b: ns[j], key, delay: r() * 6, rest: 2 + r() * 5 }); }
                });
        });
        return { nodes: ns, edges: es };
    }, [seed]);
    return (
        <motion.g
            animate={reduce ? undefined : { x: [0, 16, -12, 0], y: [0, -12, 14, 0] }}
            transition={{ duration: 28, ...LOOP }}
        >
            {edges.map(e => (
                <motion.line
                    key={e.key} x1={e.a.x} y1={e.a.y} x2={e.b.x} y2={e.b.y} strokeWidth="1"
                    initial={reduce ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }}
                    viewport={{ once: true }} transition={{ duration: 1.6, delay: e.delay / 3 }}
                />
            ))}
            {nodes.map((n, i) => (
                <g key={i}>
                    <circle cx={n.x} cy={n.y} r={n.r} fill="currentColor" stroke="none" />
                    {!reduce && i % 3 === 0 && (
                        <motion.circle
                            cx={n.x} cy={n.y} strokeWidth="1"
                            animate={{ r: [n.r, n.r * 5], opacity: [0.7, 0] }}
                            transition={{ duration: 3.6, delay: i * 0.4, repeat: Infinity, ease: 'easeOut' }}
                        />
                    )}
                </g>
            ))}
            {!reduce && edges.slice(0, 9).map(e => (
                <motion.circle
                    key={`p-${e.key}`} r="3" fill="currentColor" stroke="none"
                    animate={{ cx: [e.a.x, e.b.x], cy: [e.a.y, e.b.y], opacity: [0, 1, 1, 0] }}
                    transition={{ duration: 3.2, delay: e.delay, repeat: Infinity, repeatDelay: e.rest, ease: 'easeInOut' }}
                />
            ))}
        </motion.g>
    );
}

// Molecular lattice: hexagons that light up in a travelling wave.
function Lattice({ reduce }) {
    const cells = useMemo(() => {
        const s = 34;
        const out = [];
        for (let row = 0; row < 11; row++) {
            for (let col = 0; col < 18; col++) {
                const x = 40 + col * s * 1.75 + (row % 2) * s * 0.875;
                const y = 30 + row * s * 1.52;
                const pts = Array.from({ length: 6 }, (_, k) => {
                    const ang = (Math.PI / 3) * k + Math.PI / 6;
                    return `${(x + s * 0.9 * Math.cos(ang)).toFixed(1)},${(y + s * 0.9 * Math.sin(ang)).toFixed(1)}`;
                }).join(' ');
                out.push({ pts, d: (col + row) * 0.25, key: `${row}-${col}` });
            }
        }
        return out;
    }, []);
    return (
        <g strokeWidth="1">
            {cells.map(c => (
                <motion.polygon
                    key={c.key} points={c.pts} opacity={0.18}
                    animate={reduce ? undefined : { opacity: [0.12, 0.9, 0.12] }}
                    transition={{ duration: 7, delay: c.d, repeat: Infinity, ease: 'easeInOut' }}
                />
            ))}
        </g>
    );
}

// Signal traces drifting sideways.
function Waves({ reduce }) {
    const paths = useMemo(() => [0, 1, 2, 3, 4].map(i => {
        const amp = 26 + i * 9;
        const period = 300;
        let d = '';
        for (let x = -period; x <= W + period; x += 10) {
            const y = H / 2 + (i - 2) * 62 + Math.sin(((x + i * 55) / period) * Math.PI * 2) * amp;
            d += `${d ? 'L' : 'M'}${x} ${y.toFixed(1)}`;
        }
        return { d, dur: 14 + i * 3 };
    }), []);
    return (
        <g strokeWidth="1.2">
            {paths.map((p, i) => (
                <motion.path
                    key={i} d={p.d} opacity={0.35 + i * 0.1}
                    animate={reduce ? undefined : { x: [0, -300] }}
                    transition={{ duration: p.dur, repeat: Infinity, ease: 'linear' }}
                />
            ))}
        </g>
    );
}

// Atom-like orbits with electrons travelling along each ellipse.
function Orbits({ reduce }) {
    const cx = 760;
    const cy = 300;
    const rings = [{ rx: 120, ry: 44, tilt: 0 }, { rx: 200, ry: 74, tilt: 60 }, { rx: 280, ry: 104, tilt: 120 }, { rx: 360, ry: 140, tilt: 30 }];
    return (
        <g strokeWidth="1">
            <circle cx={cx} cy={cy} r="9" fill="currentColor" stroke="none" />
            {rings.map((o, i) => {
                const frames = Array.from({ length: 25 }, (_, k) => (k / 24) * Math.PI * 2);
                return (
                    <g key={i} transform={`rotate(${o.tilt} ${cx} ${cy})`}>
                        <ellipse cx={cx} cy={cy} rx={o.rx} ry={o.ry} opacity="0.7" />
                        {!reduce && (
                            <motion.circle
                                r="5" fill="currentColor" stroke="none"
                                initial={{ cx: cx + o.rx, cy }}
                                animate={{ cx: frames.map(a => cx + o.rx * Math.cos(a)), cy: frames.map(a => cy + o.ry * Math.sin(a)) }}
                                transition={{ duration: 10 + i * 4, repeat: Infinity, ease: 'linear' }}
                            />
                        )}
                    </g>
                );
            })}
        </g>
    );
}

// Results chart: bars growing, trend line drawn, points appearing.
function Chart({ reduce }) {
    const bars = [90, 140, 120, 190, 230, 210, 290, 340];
    const base = 520;
    const x0 = 560;
    const step = 70;
    const trend = bars.map((h, i) => `${i ? 'L' : 'M'}${x0 + i * step + 22} ${base - h - 40}`).join('');
    return (
        <g strokeWidth="1.2">
            <line x1={x0 - 30} y1={base} x2={x0 + bars.length * step + 20} y2={base} />
            <line x1={x0 - 30} y1={base} x2={x0 - 30} y2={110} />
            {bars.map((h, i) => (
                <motion.rect
                    key={i} x={x0 + i * step} y={base - h} width="44" height={h} opacity="0.55"
                    style={{ transformOrigin: `${x0 + i * step + 22}px ${base}px` }}
                    initial={reduce ? false : { scaleY: 0 }} whileInView={{ scaleY: 1 }}
                    viewport={{ once: true }} transition={{ duration: 1.1, delay: i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                />
            ))}
            <motion.path
                d={trend} strokeWidth="2.2"
                initial={reduce ? false : { pathLength: 0 }} whileInView={{ pathLength: 1 }}
                viewport={{ once: true }} transition={{ duration: 2, delay: 0.6, ease: 'easeInOut' }}
            />
            {bars.map((h, i) => (
                <motion.circle
                    key={`d-${i}`} cx={x0 + i * step + 22} cy={base - h - 40} r="5" fill="currentColor"
                    initial={reduce ? false : { scale: 0 }} whileInView={{ scale: 1 }}
                    style={{ transformOrigin: `${x0 + i * step + 22}px ${base - h - 40}px` }}
                    viewport={{ once: true }} transition={{ duration: 0.4, delay: 0.8 + i * 0.15 }}
                />
            ))}
        </g>
    );
}

// Decorative only: colour and strength come from the caller (text-* and opacity-* classes).
export default function ResearchBackdrop({ variant = 'network', seed = 1, className = '' }) {
    const reduce = useReducedMotion();
    return (
        <svg
            aria-hidden="true" focusable="false" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice"
            className={`pointer-events-none absolute inset-0 h-full w-full ${className}`}
            fill="none" stroke="currentColor"
        >
            {variant === 'network' && <Network seed={seed} reduce={reduce} />}
            {variant === 'lattice' && <Lattice reduce={reduce} />}
            {variant === 'waves' && <Waves reduce={reduce} />}
            {variant === 'orbits' && <Orbits reduce={reduce} />}
            {variant === 'chart' && <Chart reduce={reduce} />}
        </svg>
    );
}
