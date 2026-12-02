import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Menu, Moon, Sun, X } from 'lucide-react';

const LINKS = [
    { to: '/chercheurs', label: 'Chercheurs' },
    { to: '/projects', label: 'Projets' },
    { to: '/network', label: 'Réseau' },
    { to: '/global-stats', label: 'Statistiques' },
    { to: '/advanced', label: 'Vue Direction' },
];

const HERO_BTN = '!border-white !text-white hover:!bg-white/20';

function ThemeButton({ theme, toggleTheme, onHero }) {
    const dark = theme === 'dark';
    return (
        <button
            type="button"
            onClick={toggleTheme}
            className={`btn-secondary !px-3 ${onHero ? HERO_BTN : ''}`}
            aria-label={dark ? 'Passer au thème clair' : 'Passer au thème sombre'}
        >
            {dark ? <Sun className="h-4 w-4" aria-hidden="true" /> : <Moon className="h-4 w-4" aria-hidden="true" />}
            <span className="hidden sm:inline">{dark ? 'Clair' : 'Sombre'}</span>
        </button>
    );
}

export default function Navbar({ theme, toggleTheme }) {
    const [openPath, setOpenPath] = useState(null);
    const location = useLocation();
    // The sheet is open only on the route where it was opened, so navigation closes it.
    const open = openPath === location.pathname;
    const onHero = location.pathname === '/';
    const setOpen = (value) => setOpenPath(value ? location.pathname : null);
    const triggerRef = useRef(null);
    const sheetRef = useRef(null);

    // Modal behaviour: trap focus, close on Escape, restore focus, lock scroll.
    useEffect(() => {
        if (!open) return undefined;
        const sheet = sheetRef.current;
        const focusables = () => sheet.querySelectorAll('a[href], button:not([disabled])');
        focusables()[0]?.focus();
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        const trigger = triggerRef.current;

        const onKey = (e) => {
            if (e.key === 'Escape') { setOpen(false); return; }
            if (e.key !== 'Tab') return;
            const items = focusables();
            const first = items[0];
            const last = items[items.length - 1];
            if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
            else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
        };
        document.addEventListener('keydown', onKey);
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = previousOverflow;
            trigger?.focus();
        };
    }, [open]);

    const desktopLink = ({ isActive }) =>
        `px-3 h-16 inline-flex items-center border-b-2 text-[0.9375rem] transition-colors duration-150 ${
            onHero
                ? (isActive ? 'border-white font-semibold text-white' : 'border-transparent text-white/90 hover:text-white hover:border-white/60')
                : (isActive ? 'border-action font-semibold text-ink' : 'border-transparent text-ink-2 hover:text-ink hover:border-rule')
        }`;

    return (
        <header className={onHero ? 'absolute inset-x-0 top-0 z-50' : 'sticky top-0 z-50 border-b border-rule bg-surface'}>
            <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center justify-between px-5 md:px-8 lg:px-12">
                <Link to="/" className={`font-serif text-xl font-semibold tracking-tight ${onHero ? 'text-white' : 'text-ink'}`}>
                    LISTIC <span className={`font-sans text-[0.9375rem] font-normal ${onHero ? 'text-white/85' : 'text-muted'}`}>Intelligence</span>
                </Link>

                <nav aria-label="Navigation principale" className="hidden md:flex md:items-center">
                    {LINKS.map(l => (
                        <NavLink key={l.to} to={l.to} className={desktopLink}>{l.label}</NavLink>
                    ))}
                </nav>

                <div className="flex items-center gap-2">
                    <ThemeButton theme={theme} toggleTheme={toggleTheme} onHero={onHero} />
                    <button
                        ref={triggerRef}
                        type="button"
                        className={`btn-secondary md:hidden ${onHero ? HERO_BTN : ''}`}
                        aria-expanded={open}
                        aria-controls="mobile-menu"
                        onClick={() => setOpen(true)}
                    >
                        <Menu className="h-5 w-5" aria-hidden="true" /> Menu
                    </button>
                </div>
            </div>

            {open && (
                <div
                    id="mobile-menu"
                    ref={sheetRef}
                    role="dialog"
                    aria-modal="true"
                    aria-label="Menu"
                    className="fixed inset-0 z-[60] flex flex-col bg-canvas md:hidden"
                >
                    <div className="flex h-16 items-center justify-between border-b border-rule bg-surface px-5">
                        <span className="font-serif text-xl font-semibold text-ink">LISTIC</span>
                        <button type="button" className="btn-secondary" onClick={() => setOpen(false)}>
                            <X className="h-5 w-5" aria-hidden="true" /> Fermer
                        </button>
                    </div>
                    <nav aria-label="Navigation principale" className="flex-1 overflow-y-auto px-5 py-4">
                        <ul>
                            <li className="rule-row">
                                <NavLink to="/" end className={({ isActive }) => `flex min-h-[56px] items-center justify-between font-serif text-2xl ${isActive ? 'text-action' : 'text-ink'}`}>
                                    {({ isActive }) => <>Accueil {isActive && <span className="meta">Page actuelle</span>}</>}
                                </NavLink>
                            </li>
                            {LINKS.map(l => (
                                <li key={l.to} className="rule-row">
                                    <NavLink to={l.to} className={({ isActive }) => `flex min-h-[56px] items-center justify-between font-serif text-2xl ${isActive ? 'text-action' : 'text-ink'}`}>
                                        {({ isActive }) => <>{l.label} {isActive && <span className="meta">Page actuelle</span>}</>}
                                    </NavLink>
                                </li>
                            ))}
                        </ul>
                    </nav>
                </div>
            )}
        </header>
    );
}
