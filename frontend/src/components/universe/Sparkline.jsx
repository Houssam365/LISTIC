import React from 'react';

// Publications per year (distinct titles) as small bars: shows when a domain was active.
export default function Sparkline({ byYear = {}, color = '#1f7a4a' }) {
  const years = Object.keys(byYear).map(Number).sort((a, b) => a - b);
  if (!years.length) return null;
  const last = years[years.length - 1];
  const first = Math.max(years[0], last - 19);
  const span = [];
  for (let y = first; y <= last; y += 1) span.push(y);
  const max = Math.max(...span.map(y => byYear[y] || 0), 1);
  return (
    <div>
      <svg viewBox={`0 0 ${span.length * 10} 36`} className="w-full h-9" role="img"
        aria-label={`Publications par année, de ${first} à ${last}`} preserveAspectRatio="none">
        {span.map((y, i) => {
          const n = byYear[y] || 0;
          const h = n ? Math.max(2, (n / max) * 34) : 0;
          return (
            <rect key={y} x={i * 10 + 1} y={36 - h} width="8" height={h} rx="1.5" fill={color} fillOpacity="0.8">
              <title>{`${y} : ${n} publication${n > 1 ? 's' : ''}`}</title>
            </rect>
          );
        })}
      </svg>
      <div className="flex justify-between text-[0.8125rem] text-slate-500"><span>{first}</span><span>{last}</span></div>
    </div>
  );
}
