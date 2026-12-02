import React from 'react';

export default function Chip({ children, color }) {
  return (
    <span className="text-[0.8125rem] px-2 py-0.5 rounded-full border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200"
      style={color ? { backgroundColor: `${color}22`, borderColor: `${color}55` } : undefined}>
      {children}
    </span>
  );
}
