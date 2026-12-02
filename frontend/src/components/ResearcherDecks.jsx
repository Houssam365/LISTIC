import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Plus, RotateCcw, Undo2, X } from 'lucide-react';
import ResearcherCard from './ResearcherCard';
import { themeFor, categoryLabel } from '../lib/cardTheme';

const KEY = 'listic.card-decks';

function load() {
    try {
        const v = JSON.parse(localStorage.getItem(KEY));
        return { custom: v?.custom || [], assign: v?.assign || {} };
    } catch {
        return { custom: [], assign: {} };
    }
}

const catId = (r) => `cat:${r.category || 'autres'}`;

export default function ResearcherDecks({ researchers, selectedId, onOpen }) {
    const [init] = useState(load);
    const [custom, setCustom] = useState(init.custom);
    const [assign, setAssign] = useState(init.assign);
    const [history, setHistory] = useState([]);
    const [expanded, setExpanded] = useState(() => new Set());
    const [picked, setPicked] = useState(() => new Set());
    const [over, setOver] = useState(null);
    const [adding, setAdding] = useState(false);
    const [newName, setNewName] = useState('');
    const [status, setStatus] = useState('');
    const dragIds = useRef([]);

    useEffect(() => {
        localStorage.setItem(KEY, JSON.stringify({ custom, assign }));
    }, [custom, assign]);

    const decks = useMemo(() => {
        const map = new Map();
        custom.forEach(c => map.set(c.id, { id: c.id, name: c.name, auto: false, items: [], color: '#557B43' }));
        for (const r of researchers) {
            const id = catId(r);
            if (!map.has(id)) map.set(id, { id, name: categoryLabel(r.category) || 'Autres', auto: true, items: [], color: themeFor(r.category).from });
        }
        for (const r of researchers) (map.get(assign[r._unique_id]) || map.get(catId(r))).items.push(r);
        return [...map.values()];
    }, [researchers, custom, assign]);

    const deckName = (id) => decks.find(d => d.id === id)?.name || '';

    const move = (ids, gid) => {
        setHistory(h => [...h, assign]);
        setAssign(a => {
            const n = { ...a };
            ids.forEach(id => { n[id] = gid; });
            return n;
        });
        setExpanded(s => new Set(s).add(gid));
        setPicked(new Set());
        setStatus(`${ids.length} fiche${ids.length > 1 ? 's' : ''} déplacée${ids.length > 1 ? 's' : ''} vers « ${deckName(gid)} ».`);
    };

    const undo = () => {
        if (!history.length) return;
        setAssign(history[history.length - 1]);
        setHistory(history.slice(0, -1));
        setStatus('Dernier déplacement annulé.');
    };

    const togglePick = (id) => setPicked(s => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id); else n.add(id);
        return n;
    });
    const toggleDeck = (id) => setExpanded(s => {
        const n = new Set(s);
        if (n.has(id)) n.delete(id); else n.add(id);
        return n;
    });

    const addDeck = () => {
        const name = newName.trim();
        if (!name) return;
        const id = `custom:${Date.now()}`;
        setCustom(c => [{ id, name }, ...c]);
        setExpanded(s => new Set(s).add(id));
        setNewName('');
        setAdding(false);
    };
    const removeDeck = (id) => {
        setCustom(c => c.filter(d => d.id !== id));
        setAssign(a => Object.fromEntries(Object.entries(a).filter(([, g]) => g !== id)));
    };
    const reset = () => { setHistory(h => [...h, assign]); setCustom([]); setAssign({}); setPicked(new Set()); };

    return (
        <div className="space-y-6 pb-24">
            <div className="flex flex-wrap items-center gap-2">
                {adding ? (
                    <form onSubmit={(e) => { e.preventDefault(); addDeck(); }} className="flex flex-wrap items-end gap-2">
                        <div>
                            <label htmlFor="deck-name" className="field-label">Nom du groupe</label>
                            <input id="deck-name" autoFocus value={newName} onChange={e => setNewName(e.target.value)} className="field w-56" />
                        </div>
                        <button className="btn-primary" type="submit">Créer</button>
                        <button className="btn-secondary" type="button" onClick={() => setAdding(false)}>Annuler</button>
                    </form>
                ) : (
                    <button className="btn-secondary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" aria-hidden="true" /> Nouveau groupe</button>
                )}
                <button className="btn-secondary" onClick={() => setExpanded(new Set(decks.map(d => d.id)))}>Tout déplier</button>
                <button className="btn-secondary" onClick={() => setExpanded(new Set())}>Tout replier</button>
                <button className="btn-secondary" onClick={undo} disabled={!history.length}><Undo2 className="h-4 w-4" aria-hidden="true" /> Annuler</button>
                <button className="btn-secondary" onClick={reset}><RotateCcw className="h-4 w-4" aria-hidden="true" /> Regrouper par catégorie</button>
            </div>
            <p className="meta">Cochez des fiches puis choisissez un groupe, utilisez le sélecteur « Déplacer vers » de chaque fiche, ou glissez-déposez à la souris.</p>
            <p role="status" aria-live="polite" className="sr-only">{status}</p>

            {decks.map((deck) => {
                const open = expanded.has(deck.id);
                const isOver = over === deck.id;
                return (
                    <section
                        key={deck.id}
                        aria-label={`Groupe ${deck.name}`}
                        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; if (over !== deck.id) setOver(deck.id); }}
                        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOver(o => (o === deck.id ? null : o)); }}
                        onDrop={(e) => { e.preventDefault(); setOver(null); move(dragIds.current, deck.id); }}
                        className={`border-t pt-4 ${isOver ? 'border-action bg-selected' : 'border-rule'}`}
                    >
                        <div className="mb-3 flex flex-wrap items-center gap-3">
                            <button onClick={() => toggleDeck(deck.id)} className="flex min-h-[44px] min-w-0 flex-1 items-center gap-3 text-left" aria-expanded={open}>
                                <span aria-hidden="true" className="h-3 w-3 shrink-0 rounded-sm" style={{ background: deck.color }} />
                                <span className="min-w-0">
                                    <span className="block truncate font-serif text-xl font-semibold capitalize text-ink">{deck.name}</span>
                                    <span className="meta block">{deck.items.length} fiche{deck.items.length > 1 ? 's' : ''}{deck.auto ? '' : ' · groupe personnalisé'}</span>
                                </span>
                                <ChevronDown className={`ml-1 h-5 w-5 text-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`} aria-hidden="true" />
                            </button>
                            {deck.items.length > 0 && (
                                <button className="btn-secondary" onClick={() => setPicked(s => new Set([...s, ...deck.items.map(r => r._unique_id)]))}>Tout sélectionner</button>
                            )}
                            {!deck.auto && (
                                <button className="btn-secondary" onClick={() => removeDeck(deck.id)}><X className="h-4 w-4" aria-hidden="true" /> Supprimer le groupe</button>
                            )}
                        </div>

                        {open && (deck.items.length ? (
                            <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))' }}>
                                {deck.items.map((r) => {
                                    const id = r._unique_id;
                                    const isPicked = picked.has(id);
                                    return (
                                        <div
                                            key={id}
                                            draggable
                                            className="flex flex-col gap-2"
                                            onDragStart={(e) => {
                                                dragIds.current = isPicked ? [...picked] : [id];
                                                e.dataTransfer.effectAllowed = 'move';
                                                e.dataTransfer.setData('text/plain', dragIds.current.join(','));
                                            }}
                                            onDragEnd={() => setOver(null)}
                                        >
                                            <ResearcherCard
                                                r={r}
                                                selected={isPicked || selectedId === id}
                                                onSelect={() => onOpen(r)}
                                            />
                                            <div className="flex items-center gap-3">
                                                <label className="flex min-h-[44px] items-center gap-2 text-sm text-ink-2">
                                                    <input type="checkbox" checked={isPicked} onChange={() => togglePick(id)} className="h-5 w-5 accent-[rgb(var(--action))]" />
                                                    Sélectionner
                                                </label>
                                                <select
                                                    aria-label={`Déplacer ${r.name} vers`}
                                                    className="field !min-h-[44px] flex-1 !py-0 text-sm"
                                                    value=""
                                                    onChange={(e) => { if (e.target.value) move([id], e.target.value); }}
                                                >
                                                    <option value="">Déplacer vers…</option>
                                                    {decks.filter(d => d.id !== deck.id).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                                                </select>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        ) : (
                            <p className="border border-dashed border-control p-6 text-center text-ink-2">Ce groupe est vide. Déplacez-y des fiches.</p>
                        ))}
                    </section>
                );
            })}

            {picked.size > 0 && (
                <div role="region" aria-label="Sélection" className="sticky bottom-3 z-30 mx-auto flex w-fit max-w-full flex-wrap items-center gap-2 border border-control bg-surface px-4 py-3">
                    <span className="font-semibold text-ink">{picked.size} sélectionnée{picked.size > 1 ? 's' : ''}</span>
                    <label htmlFor="move-picked" className="meta">Déplacer vers</label>
                    <select id="move-picked" className="field !w-auto" value="" onChange={(e) => { if (e.target.value) move([...picked], e.target.value); }}>
                        <option value="">Choisir un groupe…</option>
                        {decks.map(d => <option key={d.id} value={d.id}>{d.name}</option>)}
                    </select>
                    <button className="btn-secondary" onClick={() => setPicked(new Set())}>Désélectionner</button>
                </div>
            )}
        </div>
    );
}
