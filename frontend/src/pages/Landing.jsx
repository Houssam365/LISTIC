import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BarChart3, BookOpen, ChevronDown, Eye, FileText, FolderOpen, LayoutGrid, Link2, Network, Pause, Play, Scale, Search, ShieldCheck, Table2, Users } from 'lucide-react';
import { animate, motion, useInView, useReducedMotion, useScroll, useSpring, useTransform } from 'framer-motion';
import api from '../lib/api';
import SiteFooter from '../components/SiteFooter';
import ResearchBackdrop from '../components/ResearchBackdrop';

const PANEL_BACKDROPS = ['orbits', 'chart', 'network', 'waves', 'lattice'];

const SECTIONS = [
    {
        to: '/chercheurs', title: 'Chercheurs', text: 'Profils, publications et thèses des membres du laboratoire.',
        features: [
            { icon: Search, h: 'Recherche et filtres', t: 'Recherche par nom, filtre par catégorie, tri, affichage en liste ou en cartes.' },
            { icon: FileText, h: 'Fiche chercheur', t: 'Statistiques, graphiques commentés, co-auteurs, publications récentes et doctorants.' },
            { icon: LayoutGrid, h: 'Groupes personnels', t: 'Regroupez des chercheurs à la souris ou au clavier, avec annulation.' },
        ],
    },
    {
        to: '/projects', title: 'Projets', text: 'Projets nationaux, régionaux, internationaux et d\'incubation.',
        features: [
            { icon: FolderOpen, h: 'Quatre familles', t: 'Nationaux, régionaux, internationaux et incubation, dans une liste recherchable.' },
            { icon: BookOpen, h: 'Publications liées', t: 'Les données dérivées de HAL sont étiquetées avec leur source.' },
            { icon: Users, h: 'Équipes', t: 'Les chercheurs impliqués sont rattachés à chaque projet.' },
        ],
    },
    {
        to: '/network', title: 'Réseau', text: 'Collaborations entre chercheurs, partenaires et institutions.',
        features: [
            { icon: Network, h: 'Arbre de relations', t: 'Un schéma à déplier, où chaque nœud porte son type écrit en toutes lettres.' },
            { icon: Search, h: 'Liste de nœuds', t: 'Une liste cherchable équivalente au schéma, utilisable au clavier.' },
            { icon: Eye, h: 'Légende', t: 'Chaque lien est expliqué dans une légende en texte.' },
        ],
    },
    {
        to: '/global-stats', title: 'Statistiques', text: 'Production scientifique et thématiques dans le temps.',
        features: [
            { icon: BarChart3, h: 'Questions plutôt que métriques', t: 'Chaque graphique répond à une question posée en français.' },
            { icon: Table2, h: 'Tableau de données', t: 'Un tableau alternatif accompagne chaque graphique.' },
            { icon: Link2, h: 'Source et période', t: 'La source, la période et l\'unité sont toujours indiquées.' },
        ],
    },
    {
        to: '/advanced', title: 'Vue Direction', text: 'Activité agrégée du laboratoire et couverture des données.',
        features: [
            { icon: BarChart3, h: 'Activité agrégée', t: 'Une vue d\'ensemble du laboratoire, sans classement individuel.' },
            { icon: ShieldCheck, h: 'Couverture des données', t: 'Ce qui est renseigné, ce qui manque, et d\'où cela vient.' },
        ],
    },
];

const PRINCIPLES = [
    { icon: Link2, h: 'Chaque chiffre cite sa source', t: 'HAL, DBLP ou le site du laboratoire : la provenance et la période sont affichées à côté de la donnée.' },
    { icon: Eye, h: 'Les manques sont visibles', t: 'Une donnée absente est signalée comme telle. Elle n\'est jamais remplacée par zéro.' },
    { icon: Scale, h: 'Aucun classement de personnes', t: 'Les indicateurs décrivent l\'activité collective. Ils ne notent ni ne comparent les chercheurs.' },
];

const STATEMENT = 'Un point d\'entrée unique vers les chercheurs, les projets, les publications et les collaborations du laboratoire, pour comprendre ce qui est produit, avec qui, et d\'après quelles sources.';

const GUTTER = 'relative z-10 mx-auto w-full max-w-[1440px] px-5 md:px-8 lg:px-12';
const EASE = [0.22, 1, 0.36, 1];

// Frame-driven scroll: the target is re-read each frame, so layout shifts and
// scroll-linked animations cannot interrupt it; user input cancels it.
function scrollToId(id, instant, el = document.getElementById(id)) {
    if (!el) return;
    const top = () => el.getBoundingClientRect().top + window.scrollY;
    if (instant) { window.scrollTo({ top: top(), behavior: 'instant' }); return; }
    const from = window.scrollY;
    const duration = 1200;
    const start = performance.now();
    let frame;
    const stop = () => {
        cancelAnimationFrame(frame);
        ['wheel', 'touchstart', 'keydown'].forEach(ev => window.removeEventListener(ev, stop));
    };
    ['wheel', 'touchstart', 'keydown'].forEach(ev => window.addEventListener(ev, stop, { passive: true }));
    const step = (now) => {
        const p = Math.min(1, (now - start) / duration);
        const eased = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
        window.scrollTo({ top: from + (top() - from) * eased, behavior: 'instant' });
        if (p < 1) frame = requestAnimationFrame(step); else stop();
    };
    frame = requestAnimationFrame(step);
}

// Reveals children on entering the viewport; static under reduced motion.
function Reveal({ children, delay = 0, y = 28, className = '', as = 'div' }) {
    const reduce = useReducedMotion();
    const Tag = motion[as];
    if (reduce) return <Tag className={className}>{children}</Tag>;
    return (
        <Tag
            className={className}
            initial={{ opacity: 0, y }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: '-10% 0px' }}
            transition={{ duration: 0.8, delay, ease: EASE }}
        >
            {children}
        </Tag>
    );
}

function HeroLine({ children, delay, className = '', as = 'p' }) {
    const reduce = useReducedMotion();
    const Tag = motion[as];
    return (
        <Tag
            className={className}
            initial={reduce ? false : { opacity: 0, y: 36 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.9, delay, ease: EASE }}
        >
            {children}
        </Tag>
    );
}

// A 1px rule that draws itself from left to right.
function RuleLine({ delay = 0, className = 'bg-rule' }) {
    const reduce = useReducedMotion();
    return (
        <motion.div
            aria-hidden="true"
            className={`h-px origin-left ${className}`}
            initial={reduce ? false : { scaleX: 0 }}
            whileInView={{ scaleX: 1 }}
            viewport={{ once: true, margin: '-8% 0px' }}
            transition={{ duration: 1, delay, ease: EASE }}
        />
    );
}

// Counts up once visible. A missing value shows an em dash, never zero.
function CountUp({ value }) {
    const ref = useRef(null);
    const inView = useInView(ref, { once: true, margin: '-10% 0px' });
    const reduce = useReducedMotion();
    useEffect(() => {
        if (value == null || !ref.current) return undefined;
        if (!inView || reduce) { ref.current.textContent = String(value); return undefined; }
        const controls = animate(0, value, {
            duration: 1.6,
            ease: EASE,
            onUpdate: (v) => { if (ref.current) ref.current.textContent = String(Math.round(v)); },
        });
        return () => controls.stop();
    }, [value, inView, reduce]);
    return <span ref={ref} className="tabular">{value == null ? '—' : reduce ? value : 0}</span>;
}

function Word({ word, progress, range }) {
    const opacity = useTransform(progress, range, [0.22, 1]);
    return <motion.span style={{ opacity }} className="mr-[0.25em] inline-block">{word}</motion.span>;
}

// Words light up one by one as the sentence scrolls through the viewport.
function ScrollStatement({ text }) {
    const reduce = useReducedMotion();
    const ref = useRef(null);
    const { scrollYProgress } = useScroll({ target: ref, offset: ['start 0.85', 'end 0.45'] });
    const words = text.split(' ');
    return (
        <p ref={ref} className="font-serif text-[clamp(1.75rem,4vw,3.5rem)] font-semibold leading-[1.2] text-ink">
            {words.map((w, i) => (
                reduce
                    ? <span key={i} className="mr-[0.25em] inline-block">{w}</span>
                    : <Word key={i} word={w} progress={scrollYProgress} range={[i / words.length, Math.min(1, (i + 1) / words.length)]} />
            ))}
        </p>
    );
}

function Panel({ section, index, onActive }) {
    const alt = index % 2 === 1;
    return (
        <motion.section
            id={index === 0 ? 'parcourir' : undefined}
            aria-label={section.title}
            onViewportEnter={() => onActive(index)}
            viewport={{ amount: 0.5 }}
            className={`relative flex min-h-[80svh] items-center overflow-hidden ${alt ? 'bg-subtle' : 'bg-canvas'}`}
        >
            <ResearchBackdrop variant={PANEL_BACKDROPS[index % PANEL_BACKDROPS.length]} seed={index + 3} className="text-action opacity-[0.16]" />
            <div className={`${GUTTER} grid items-center gap-12 py-20 lg:grid-cols-2 lg:gap-20 lg:pr-24`}>
                <div className={alt ? 'lg:order-2' : ''}>
                    <Reveal as="p" className="kicker mb-5">{index === 0 ? 'Parcourir le site' : 'Section'}</Reveal>
                    <Reveal as="h2" delay={0.08} className="text-[clamp(2.75rem,6vw,5.5rem)] leading-[1]">{section.title}</Reveal>
                    <Reveal as="p" delay={0.16} className="mt-6 max-w-[520px] text-xl text-ink-2">{section.text}</Reveal>
                    <Reveal delay={0.24}>
                        <Link to={section.to} className="btn-primary group mt-10">
                            Ouvrir {section.title.toLowerCase()}
                            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                        </Link>
                    </Reveal>
                </div>
                <ul className="rounded-lg border border-rule bg-surface">
                    {section.features.map(({ icon: Icon, h, t }, i) => (
                        <Reveal as="li" key={h} delay={0.12 + i * 0.1} className={`flex gap-4 p-6 ${i > 0 ? 'border-t border-rule' : ''}`}>
                            <Icon className="mt-1 h-5 w-5 shrink-0 text-action" aria-hidden="true" />
                            <div>
                                <h3 className="text-lg font-semibold text-ink">{h}</h3>
                                <p className="mt-1 text-ink-2">{t}</p>
                            </div>
                        </Reveal>
                    ))}
                </ul>
            </div>
        </motion.section>
    );
}

export default function Landing() {
    const reduce = useReducedMotion();
    const heroRef = useRef(null);
    const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
    const imageY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '18%']);
    const contentY = useTransform(scrollYProgress, [0, 1], ['0%', reduce ? '0%' : '-12%']);
    const contentOpacity = useTransform(scrollYProgress, [0, 0.7], [1, reduce ? 1 : 0]);
    const scrimOpacity = useTransform(scrollYProgress, [0, 1], [0.62, reduce ? 0.62 : 0.85]);

    const { scrollYProgress: pageProgress } = useScroll();
    const barScale = useSpring(pageProgress, { stiffness: 120, damping: 28, restDelta: 0.001 });

    const [active, setActive] = useState(null);
    const [atEnd, setAtEnd] = useState(false);
    useEffect(() => {
        const onScroll = () => setAtEnd(window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 8);
        window.addEventListener('scroll', onScroll, { passive: true });
        return () => window.removeEventListener('scroll', onScroll);
    }, []);
    const nextSlide = () => {
        const next = [...document.querySelectorAll('main section, main footer')]
            .find(el => el.getBoundingClientRect().top > 40);
        if (next) scrollToId(null, reduce, next);
        return Boolean(next);
    };

    const [playing, setPlaying] = useState(false);
    useEffect(() => {
        if (!playing) return undefined;
        const stop = (e) => { if (e.key === 'Escape') setPlaying(false); };
        window.addEventListener('keydown', stop);
        const advance = () => { if (!nextSlide()) setPlaying(false); };
        advance();
        const timer = setInterval(advance, 6500);
        return () => {
            clearInterval(timer);
            window.removeEventListener('keydown', stop);
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [playing]);
    const [counts, setCounts] = useState({ researchers: null, projects: null });
    useEffect(() => {
        let alive = true;
        api.get('/researchers').then(r => { if (alive) setCounts(c => ({ ...c, researchers: r.data.length })); }).catch(() => {});
        api.get('/projects').then(r => { if (alive) setCounts(c => ({ ...c, projects: r.data.length })); }).catch(() => {});
        return () => { alive = false; };
    }, []);

    const FIGURES = [
        { label: 'Chercheurs référencés', value: counts.researchers },
        { label: 'Projets référencés', value: counts.projects },
        { label: 'Familles de projets', value: 4, note: 'Nationaux, régionaux, internationaux, incubation' },
    ];

    return (
        <div>
            {!atEnd && (
                <div className="fixed bottom-6 right-6 z-[60] flex flex-col items-end gap-2">
                    {!reduce && (
                        <button type="button" onClick={() => setPlaying(p => !p)} aria-pressed={playing} className="btn-secondary">
                            {playing ? <Pause className="h-4 w-4" aria-hidden="true" /> : <Play className="h-4 w-4" aria-hidden="true" />}
                            {playing ? 'Pause' : 'Lecture automatique'}
                        </button>
                    )}
                    <button
                        type="button"
                        onClick={nextSlide}
                        aria-label="Aller à la section suivante"
                        className="btn-primary group"
                    >
                        Défiler
                        <motion.span
                            aria-hidden="true"
                            animate={reduce ? undefined : { y: [0, 4, 0] }}
                            transition={{ duration: 1.8, repeat: Infinity, ease: 'easeInOut' }}
                        >
                            <ChevronDown className="h-5 w-5" />
                        </motion.span>
                    </button>
                </div>
            )}
            {!reduce && (
                <motion.div
                    aria-hidden="true"
                    className="fixed inset-x-0 top-0 z-[55] h-[3px] origin-left bg-[#9dd6ae]"
                    style={{ scaleX: barScale }}
                />
            )}

            <section ref={heroRef} className="relative flex h-[100svh] min-h-[560px] flex-col justify-end overflow-hidden text-white">
                <motion.img
                    src="/campus.jpg"
                    alt="Façade vitrée de Polytech Annecy-Chambéry"
                    className="absolute inset-0 h-[115%] w-full object-cover"
                    style={{ y: imageY }}
                    initial={reduce ? false : { scale: 1.14 }}
                    animate={{ scale: 1 }}
                    transition={{ duration: 2.4, ease: EASE }}
                />
                {/* Uniform scrim keeps white text above 4.5:1 on any part of the photo. */}
                <motion.div className="absolute inset-0 bg-black" style={{ opacity: scrimOpacity }} aria-hidden="true" />
                <ResearchBackdrop variant="network" seed={11} className="text-white opacity-[0.28]" />

                <motion.div className={`${GUTTER} relative pb-24 pt-32 md:pb-28`} style={{ y: contentY, opacity: contentOpacity }}>
                    <HeroLine delay={0.3} className="mb-4 text-[0.8125rem] font-semibold uppercase tracking-[0.12em] text-white">
                        Université Savoie Mont Blanc
                    </HeroLine>
                    <HeroLine as="h1" delay={0.45} className="max-w-[14ch] text-[clamp(3rem,8vw,7.5rem)] leading-[0.98] !text-white">
                        Laboratoire LISTIC
                    </HeroLine>
                    <HeroLine delay={0.65} className="mt-6 max-w-[640px] text-lg text-white">
                        Informatique, systèmes, traitement de l'information et de la connaissance. Un point d'entrée unique vers les chercheurs, les projets, les publications et les collaborations du laboratoire.
                    </HeroLine>
                    <motion.div
                        initial={reduce ? false : { opacity: 0, y: 24 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.9, delay: 0.85, ease: EASE }}
                    >
                        {/* Literal colours: the dark-mode remap would otherwise recolour bg-white. */}
                        <Link to="/chercheurs" className="btn group mt-8 bg-[#ffffff] !text-[#0c140f] hover:bg-[#e9eee7]">
                            Explorer les chercheurs
                            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                        </Link>
                    </motion.div>
                    <HeroLine delay={1.1} className="mt-10 text-[0.8125rem] text-white">
                        Polytech Annecy-Chambéry. Photo : Guilhem Vellut, CC BY 2.0, via Wikimedia Commons.
                    </HeroLine>
                </motion.div>
            </section>

            <section id="chiffres" aria-labelledby="chiffres-titre" className="relative overflow-hidden scroll-mt-0 border-b border-rule bg-surface">
                <ResearchBackdrop variant="lattice" className="text-action opacity-[0.14]" />
                <div className={`${GUTTER} py-20 md:py-28`}>
                    <Reveal as="p" className="kicker mb-3">En chiffres</Reveal>
                    <Reveal as="h2" delay={0.06} className="mb-12 text-[clamp(1.65rem,2.4vw,2.5rem)] leading-tight">
                        <span id="chiffres-titre">Le laboratoire dans le catalogue</span>
                    </Reveal>
                    <dl className="grid gap-px overflow-hidden rounded-lg border border-rule bg-rule md:grid-cols-3">
                        {FIGURES.map((f, i) => (
                            <Reveal key={f.label} delay={i * 0.1} className="bg-surface p-8 md:p-10">
                                <dd className="font-serif text-[clamp(3.5rem,8vw,7rem)] font-semibold leading-none text-action"><CountUp value={f.value} /></dd>
                                <dt className="mt-4 text-lg font-semibold text-ink">{f.label}</dt>
                                {f.note && <p className="meta mt-1">{f.note}</p>}
                            </Reveal>
                        ))}
                    </dl>
                    <Reveal as="p" delay={0.3} className="meta mt-4">Décomptes d'après les fiches du site LISTIC présentes dans la base. Un tiret signifie que la donnée n'est pas disponible.</Reveal>
                </div>
            </section>

            <section aria-label="Présentation" className="relative overflow-hidden bg-canvas">
                <ResearchBackdrop variant="waves" className="text-action opacity-[0.16]" />
                <div className={`${GUTTER} py-28 md:py-40`}>
                    <Reveal as="p" className="kicker mb-8">Notre approche</Reveal>
                    <ScrollStatement text={STATEMENT} />
                </div>
            </section>

            <div className="relative">
                {SECTIONS.map((s, i) => <Panel key={s.to} section={s} index={i} onActive={setActive} />)}
                <nav aria-label="Progression des sections" className="pointer-events-none absolute inset-y-0 right-4 hidden lg:block xl:right-8">
                    <ul className="pointer-events-auto sticky top-[42vh] flex flex-col gap-3">
                        {SECTIONS.map((s, i) => (
                            <li key={s.to}>
                                <a
                                    href={i === 0 ? '#parcourir' : undefined}
                                    onClick={(e) => { if (i !== 0) { e.preventDefault(); scrollToId(null, reduce, document.querySelector(`[aria-label="${s.title}"]`)); } }}
                                    aria-label={`Aller à ${s.title}`}
                                    aria-current={active === i ? 'true' : undefined}
                                    className="flex items-center justify-end gap-3"
                                >
                                    <span className={`text-sm transition-opacity duration-300 ${active === i ? 'font-semibold text-ink opacity-100' : 'opacity-0'}`}>{s.title}</span>
                                    <span className={`block h-3 rounded-full border border-action transition-all duration-300 ${active === i ? 'w-8 bg-action' : 'w-3'}`} />
                                </a>
                            </li>
                        ))}
                    </ul>
                </nav>
            </div>

            <section aria-labelledby="principes-titre" className="relative overflow-hidden border-t border-rule bg-surface">
                <ResearchBackdrop variant="network" seed={29} className="text-action opacity-[0.14]" />
                <div className={`${GUTTER} py-24 md:py-32`}>
                    <Reveal as="p" className="kicker mb-3">Principes</Reveal>
                    <Reveal as="h2" delay={0.06} className="mb-14 max-w-[20ch] text-[clamp(2rem,4vw,3.5rem)] leading-tight">
                        <span id="principes-titre">Des données lisibles, sourcées et honnêtes</span>
                    </Reveal>
                    <ul className="grid gap-10 md:grid-cols-3">
                        {PRINCIPLES.map(({ icon: Icon, h, t }, i) => (
                            <Reveal as="li" key={h} delay={i * 0.1} className="border-t-2 border-action pt-6">
                                <Icon className="mb-4 h-6 w-6 text-action" aria-hidden="true" />
                                <h3 className="text-xl font-semibold text-ink">{h}</h3>
                                <p className="mt-2 text-ink-2">{t}</p>
                            </Reveal>
                        ))}
                    </ul>
                </div>
            </section>

            <section aria-labelledby="cta-titre" className="relative overflow-hidden bg-action text-on-action">
                <ResearchBackdrop variant="network" seed={5} className="text-on-action opacity-[0.3]" />
                <ResearchBackdrop variant="orbits" className="text-on-action opacity-[0.25]" />
                <div className={`${GUTTER} py-28 md:py-40`}>
                    <Reveal as="h2" className="max-w-[18ch] text-[clamp(2.5rem,6vw,5.5rem)] leading-[1.02] !text-on-action">
                        <span id="cta-titre">Explorer les travaux du laboratoire</span>
                    </Reveal>
                    <RuleLine className="my-10 bg-on-action/40" />
                    <Reveal delay={0.1} className="flex flex-wrap gap-4">
                        <Link to="/chercheurs" className="btn group bg-on-action !text-action hover:opacity-90">
                            Parcourir les chercheurs
                            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true" />
                        </Link>
                        <Link to="/projects" className="btn border border-on-action !text-on-action hover:bg-on-action/10">Voir les projets</Link>
                    </Reveal>
                </div>
            </section>

            <SiteFooter />
        </div>
    );
}
