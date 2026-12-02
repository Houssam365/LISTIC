import { Link } from 'react-router-dom';
import { ArrowUpRight, Mail, Phone, Building } from 'lucide-react';
import { counts, categoryLabel } from '../lib/cardTheme';
import Initials from './Initials';

export default function ResearcherCard({ r, selected = false, showContact = false, profileHref, onSelect }) {
    const interactive = Boolean(onSelect);
    const stats = counts(r);

    return (
        <div
            onClick={onSelect}
            onKeyDown={interactive ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect(); } } : undefined}
            role={interactive ? 'button' : undefined}
            tabIndex={interactive ? 0 : undefined}
            aria-pressed={interactive ? selected : undefined}
            className={`group flex h-full flex-col rounded-lg border p-5 transition-colors duration-150
                ${selected ? 'border-action bg-selected' : 'border-rule bg-surface hover:bg-subtle'}
                ${interactive ? 'cursor-pointer' : ''}`}
        >
            <div className="mb-3 flex items-center gap-3">
                <Initials name={r.name} />
                <div className="min-w-0">
                    <h3 className="break-words text-base font-semibold text-ink">{r.name}</h3>
                    <p className="meta">{categoryLabel(r.category)}</p>
                </div>
            </div>

            {stats.length > 0 && <p className="mb-3 text-sm tabular text-ink-2">{stats.join(' · ')}</p>}

            {showContact && (
                <div className="mb-3 space-y-1 text-sm text-ink-2">
                    {r.email && (
                        <div className="flex items-center gap-2"><Mail className="h-4 w-4 shrink-0" aria-hidden="true" /><span className="break-all">{r.email.replace(/ -@- | @ | @ /g, '@')}</span></div>
                    )}
                    {r.phone && (
                        <div className="flex items-center gap-2"><Phone className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{Array.isArray(r.phone) ? r.phone[0] : r.phone}</span></div>
                    )}
                    {r.office && (
                        <div className="flex items-center gap-2"><Building className="h-4 w-4 shrink-0" aria-hidden="true" /><span>{r.office}</span></div>
                    )}
                </div>
            )}

            <div className="mt-auto pt-2">
                {profileHref ? (
                    <Link to={profileHref} onClick={(e) => e.stopPropagation()} className="btn-text text-sm">
                        Profil complet <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </Link>
                ) : (
                    <span className="inline-flex items-center gap-1 text-sm font-semibold text-action">
                        Voir le profil <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                    </span>
                )}
            </div>
        </div>
    );
}
