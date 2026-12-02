import { Link } from 'react-router-dom';
import { ExternalLink } from 'lucide-react';

const GUTTER = 'mx-auto w-full max-w-[1440px] px-5 md:px-8 lg:px-12';

const EXPLORE = [
    { to: '/chercheurs', label: 'Chercheurs' },
    { to: '/projects', label: 'Projets' },
    { to: '/network', label: 'Réseau' },
    { to: '/global-stats', label: 'Statistiques' },
    { to: '/advanced', label: 'Vue Direction' },
];

const LEGAL = [
    { to: '/mentions-legales', label: 'Mentions légales' },
    { to: '/confidentialite', label: 'Politique de confidentialité' },
    { to: '/accessibilite', label: 'Accessibilité' },
];

const SOURCES = [
    { href: 'https://www.listic.univ-smb.fr', label: 'Site du laboratoire LISTIC' },
    { href: 'https://hal.science', label: 'HAL' },
    { href: 'https://dblp.org', label: 'DBLP' },
    { href: 'https://www.univ-smb.fr', label: 'Université Savoie Mont Blanc' },
];

const linkClass = 'text-ink-2 underline-offset-4 hover:text-ink hover:underline';

export default function SiteFooter() {
    return (
        <footer className="border-t border-rule bg-subtle">
            <div className={`${GUTTER} grid gap-10 py-14 md:grid-cols-2 lg:grid-cols-[1.6fr_1fr_1fr_1fr]`}>
                <div>
                    <p className="font-serif text-2xl font-semibold text-ink">LISTIC</p>
                    <p className="mt-3 max-w-[420px] text-sm text-ink-2">
                        Laboratoire d'Informatique, Systèmes, Traitement de l'Information et de la Connaissance.
                        Polytech Annecy-Chambéry, Université Savoie Mont Blanc.
                    </p>
                    <p className="meta mt-4 max-w-[420px]">
                        Les données affichées proviennent de sources publiques citées sur chaque page. Elles décrivent l'activité de recherche et ne servent pas à classer les personnes.
                    </p>
                </div>

                <nav aria-label="Explorer">
                    <h2 className="kicker mb-4 !font-sans">Explorer</h2>
                    <ul className="space-y-2 text-sm">
                        {EXPLORE.map(l => <li key={l.to}><Link to={l.to} className={linkClass}>{l.label}</Link></li>)}
                    </ul>
                </nav>

                <nav aria-label="Informations légales">
                    <h2 className="kicker mb-4 !font-sans">Informations</h2>
                    <ul className="space-y-2 text-sm">
                        {LEGAL.map(l => <li key={l.to}><Link to={l.to} className={linkClass}>{l.label}</Link></li>)}
                    </ul>
                </nav>

                <nav aria-label="Liens externes">
                    <h2 className="kicker mb-4 !font-sans">Sources et liens</h2>
                    <ul className="space-y-2 text-sm">
                        {SOURCES.map(l => (
                            <li key={l.href}>
                                <a href={l.href} target="_blank" rel="noopener noreferrer" className={`${linkClass} inline-flex items-center gap-1.5`}>
                                    {l.label}
                                    <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span className="sr-only">(nouvelle fenêtre)</span>
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>
            <div className="border-t border-rule">
                <div className={`${GUTTER} flex flex-col gap-2 py-5 text-sm text-ink-2 md:flex-row md:items-center md:justify-between`}>
                    <p>© {new Date().getFullYear()} LISTIC, Université Savoie Mont Blanc. Tous droits réservés.</p>
                    <p>Photo d'accueil : Guilhem Vellut, CC BY 2.0, via Wikimedia Commons.</p>
                </div>
            </div>
        </footer>
    );
}
