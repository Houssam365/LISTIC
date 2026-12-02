import { useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import SiteFooter from '../components/SiteFooter';

const PAGES = {
    '/mentions-legales': {
        title: 'Mentions légales',
        blocks: [
            ['Éditeur', 'Le site est édité par le laboratoire LISTIC (Laboratoire d\'Informatique, Systèmes, Traitement de l\'Information et de la Connaissance), Polytech Annecy-Chambéry, Université Savoie Mont Blanc. Le responsable de la publication est la direction du laboratoire.'],
            ['Contact', 'Les demandes se font par les coordonnées publiées sur le site du laboratoire (www.listic.univ-smb.fr).'],
            ['Propriété intellectuelle', 'Les textes, la structure et le code de ce site sont la propriété du laboratoire, sauf mention contraire. Les publications, titres et résumés cités restent la propriété de leurs auteurs et éditeurs et sont référencés d\'après HAL, DBLP et le site du laboratoire. La photo de la page d\'accueil est de Guilhem Vellut, sous licence CC BY 2.0, via Wikimedia Commons.'],
            ['Exactitude des données', 'Les informations sont issues de sources publiques et peuvent être incomplètes ou en retard. Quand une donnée manque, elle est indiquée comme manquante et non remplacée par zéro. Pour signaler une erreur, contactez le laboratoire.'],
            ['Responsabilité', 'Les chiffres et regroupements affichés sont des aides à l\'exploration. Ils ne constituent pas une évaluation individuelle et ne doivent pas servir à classer des personnes.'],
        ],
    },
    '/confidentialite': {
        title: 'Politique de confidentialité',
        blocks: [
            ['Données personnelles traitées', 'Le site présente des informations professionnelles déjà publiques sur les membres du laboratoire : nom, équipe ou catégorie, publications, projets et collaborations. Il ne demande aucun compte et ne collecte aucune donnée sur les visiteurs.'],
            ['Cookies et stockage local', 'Le site n\'utilise aucun cookie de suivi ni outil de mesure d\'audience. Le navigateur conserve uniquement, sur votre appareil, votre choix de thème clair ou sombre et les groupes de chercheurs que vous créez. Ces données ne sont jamais envoyées au serveur et vous pouvez les effacer depuis les paramètres du navigateur.'],
            ['Vos droits', 'Conformément au règlement général sur la protection des données (RGPD) et à la loi Informatique et Libertés, toute personne dont les informations apparaissent sur le site peut demander l\'accès, la rectification ou la suppression de ces informations en s\'adressant au laboratoire.'],
            ['Services tiers', 'Les données sont récupérées auprès de HAL, DBLP et du site du laboratoire. Les liens externes mènent à des sites qui ont leur propre politique de confidentialité.'],
        ],
    },
    '/accessibilite': {
        title: 'Accessibilité',
        blocks: [
            ['Engagement', 'Le laboratoire vise la conformité au référentiel WCAG 2.2 niveau AA. Le site propose un lien d\'accès direct au contenu, une navigation au clavier, des focus visibles, des thèmes clair et sombre et le respect de la préférence « réduire les animations ».'],
            ['Graphiques', 'Chaque graphique est accompagné d\'un titre, de sa source, de sa période et d\'un tableau de données alternatif.'],
            ['Limites connues', 'Certains écrans internes, notamment parmi les vues avancées, n\'ont pas encore été revus pour l\'accessibilité. Aucun audit externe n\'a été réalisé à ce jour.'],
            ['Signaler un problème', 'Si un contenu est inaccessible, écrivez au laboratoire en précisant la page concernée et votre outil d\'assistance. Une alternative vous sera proposée.'],
        ],
    },
};

export default function Legal() {
    const { pathname } = useLocation();
    const page = PAGES[pathname];
    useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
    if (!page) return null;
    return (
        <div>
            <article className="mx-auto w-full max-w-[820px] px-5 pb-20 pt-16 md:px-8">
                <nav aria-label="Fil d'Ariane" className="meta mb-6">
                    <Link to="/" className="underline underline-offset-4">Accueil</Link> / {page.title}
                </nav>
                <h1 className="text-[clamp(2.25rem,5vw,3.5rem)] leading-tight">{page.title}</h1>
                <p className="meta mt-3">Dernière mise à jour : décembre 2026</p>
                <div className="mt-10 space-y-8">
                    {page.blocks.map(([h, t]) => (
                        <section key={h}>
                            <h2 className="mb-2 text-2xl">{h}</h2>
                            <p className="text-ink-2">{t}</p>
                        </section>
                    ))}
                </div>
            </article>
            <SiteFooter />
        </div>
    );
}
