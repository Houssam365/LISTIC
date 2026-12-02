import { initials } from '../lib/cardTheme';

export default function Initials({ name, size = 'h-11 w-11' }) {
    return (
        <span aria-hidden="true" className={`${size} flex shrink-0 items-center justify-center rounded-full bg-subtle text-sm font-semibold text-ink-2`}>
            {initials(name)}
        </span>
    );
}
