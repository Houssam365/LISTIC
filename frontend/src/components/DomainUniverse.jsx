import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion as Motion, useReducedMotion } from 'framer-motion';
import { Plus, Minus, Maximize2, Expand, Shrink, Star, X, Layers, GraduationCap, Download, Briefcase } from 'lucide-react';
import { computeLayout } from '../lib/clusterLayout';
import { STAR_PATH, roleLabel, statusLabel, colorOfCluster as colorOf } from '../lib/universeTheme';
import { searchUniverse } from '../lib/universeSearch';
import { placeLabels } from '../lib/labelPlacement';
import { domainsToCsv, domainsToMarkdown, downloadFile, svgToPng } from '../lib/clusterExport';
import Chip from './universe/Chip';
import UniverseSearch from './universe/UniverseSearch';
import ClusterPanel from './universe/ClusterPanel';
import PersonPanel from './universe/PersonPanel';
import HowToRead from './universe/HowToRead';

function useIsDark() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  useEffect(() => {
    const obs = new MutationObserver(() => setDark(document.documentElement.classList.contains('dark')));
    obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
    return () => obs.disconnect();
  }, []);
  return dark;
}

const ctrlCls = 'w-8 h-8 rounded-lg flex items-center justify-center bg-white/80 dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/20  transition';
const btnCls = 'px-2.5 py-1 rounded-lg text-[0.8125rem] font-semibold border border-slate-200 dark:border-white/10 bg-white/70 dark:bg-white/5 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-white/10 transition inline-flex items-center gap-1';
const stamp = () => new Date().toISOString().slice(0, 10);

// "A · B · C" -> short lines so that labels stay narrow.
function wrapName(name = '', max = 30) {
  const lines = [];
  for (const part of name.split(' · ')) {
    const last = lines[lines.length - 1];
    if (last && `${last} · ${part}`.length <= max) lines[lines.length - 1] = `${last} · ${part}`;
    else lines.push(part);
  }
  return lines.slice(0, 3).map(l => (l.length > max + 4 ? `${l.slice(0, max + 3)}…` : l));
}

export default function DomainUniverse({
  clusters, bridges = [], unassignedStudents = [], unclassified = [],
  collaborations = [], projects = [], meta = null, granularity = null,
  granularitySetting = null, onGranularityChange = null, loading = false,
}) {
  const dark = useIsDark();
  const reduce = useReducedMotion();
  const rootRef = useRef(null);
  const wrapRef = useRef(null);
  const svgRef = useRef(null);
  const sizeRef = useRef({ w: 900, h: 680 });
  const [size, setSize] = useState({ w: 900, h: 680 });
  const [full, setFull] = useState(false);
  const [manual, setManual] = useState(null);
  const [animate, setAnimate] = useState(true);
  const [sel, setSel] = useState(null);
  const [hover, setHover] = useState(null);
  const [query, setQuery] = useState('');
  const [showList, setShowList] = useState(false);
  const [projectId, setProjectId] = useState('');
  const [showStars, setShowStars] = useState(true);
  const [showLinks, setShowLinks] = useState(true);
  const [showLabels, setShowLabels] = useState(true);
  const [showCollabs, setShowCollabs] = useState(false);
  const [notice, setNotice] = useState('');
  const drag = useRef(null);

  const layout = useMemo(() => computeLayout(clusters, bridges), [clusters, bridges]);
  const clusterById = useMemo(() => new Map(clusters.map(c => [c.cluster_id, c])), [clusters]);
  const people = useMemo(() => {
    const nodes = new Map();
    const stars = new Map();
    for (const c of layout.clusters) {
      for (const n of c.nodes) nodes.set(n.id, n);
      for (const s of c.stars) stars.set(s.id, s);
    }
    return { nodes, stars, allNodes: [...nodes.values()], allStars: [...stars.values()] };
  }, [layout]);
  const collabEdges = useMemo(
    () => collaborations.filter(e => people.nodes.has(e.a) && people.nodes.has(e.b)),
    [collaborations, people],
  );

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return undefined;
    const ro = new ResizeObserver(([e]) => {
      const next = { w: e.contentRect.width, h: e.contentRect.height };
      const prev = sizeRef.current;
      sizeRef.current = next;
      // A hand-set camera stays centred when the frame is resized (e.g. full screen).
      setManual(m => (m ? { ...m, x: m.x + (next.w - prev.w) / 2, y: m.y + (next.h - prev.h) / 2 } : m));
      setSize(next);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const canFull = typeof document !== 'undefined' && !!document.fullscreenEnabled;
  useEffect(() => {
    const onChange = () => setFull(document.fullscreenElement === rootRef.current);
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);
  const toggleFull = useCallback(() => {
    if (document.fullscreenElement) document.exitFullscreen();
    else rootRef.current?.requestFullscreen().catch(() => setNotice('Le navigateur a refusé le plein écran.'));
  }, []);

  const fitView = useMemo(() => {
    const b = layout.bounds;
    if (!isFinite(b.w) || b.w <= 0) return { x: 0, y: 0, k: 1 };
    const k = Math.min(size.w / (b.w + 110), size.h / (b.h + 170), 1.6);
    return { k, x: size.w / 2 - ((b.minX + b.maxX) / 2) * k, y: size.h / 2 - ((b.minY + b.maxY) / 2) * k };
  }, [layout, size]);
  const view = manual ?? fitView;
  const fitRef = useRef(fitView);
  useEffect(() => { fitRef.current = fitView; });
  const setView = useCallback((u) => setManual(prev => {
    const base = prev ?? fitRef.current;
    return typeof u === 'function' ? u(base) : u;
  }), []);
  const fit = useCallback(() => { setAnimate(true); setManual(null); }, []);

  // New data: forget the previous selection and camera.
  const [prevLayout, setPrevLayout] = useState(layout);
  if (prevLayout !== layout) {
    setPrevLayout(layout);
    setSel(null);
    setManual(null);
  }

  const zoomToCluster = useCallback((id) => {
    const c = layout.byId.get(id);
    if (!c) return;
    const k = Math.min(size.w - 320, size.h) / (c.r * 2 + 50);
    setAnimate(true);
    setView({ k, x: (size.w - 300) / 2 - c.cx * k, y: size.h / 2 - c.cy * k });
  }, [layout, size, setView]);

  const select = useCallback((s) => {
    if (s?.type === 'project') {
      setProjectId(prev => (prev === s.id ? '' : s.id));
      return;
    }
    setSel(s);
    if (s?.type === 'cluster') zoomToCluster(s.id);
  }, [zoomToCluster]);

  // wheel zoom (non-passive so the page does not scroll)
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = svg.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      setAnimate(false);
      setView(v => {
        const k = Math.max(0.15, Math.min(6, v.k * Math.exp(-e.deltaY * 0.0015)));
        const r = k / v.k;
        return { k, x: px - (px - v.x) * r, y: py - (py - v.y) * r };
      });
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [setView]);

  const zoomBy = (f) => {
    setAnimate(true);
    setView(v => {
      const k = Math.max(0.15, Math.min(6, v.k * f));
      const r = k / v.k;
      return { k, x: size.w / 2 - (size.w / 2 - v.x) * r, y: size.h / 2 - (size.h / 2 - v.y) * r };
    });
  };

  const onPointerDown = (e) => {
    if (e.target.closest('[data-hit]')) return;
    drag.current = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
    svgRef.current.setPointerCapture(e.pointerId);
    setAnimate(false);
  };
  const onPointerMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    setView(v => ({ ...v, x: d.vx + dx, y: d.vy + dy }));
  };
  const onPointerUp = () => {
    if (drag.current && !drag.current.moved) setSel(null);
    drag.current = null;
  };

  // Search (people, keywords, thesis subjects, domains, projects) and project filter.
  const results = useMemo(() => searchUniverse(query, { clusters, projects }), [query, clusters, projects]);
  const project = useMemo(() => projects.find(p => (p.id ?? p.name) === projectId) ?? null, [projects, projectId]);
  const matches = useMemo(() => {
    const byProject = project ? new Set(project.member_ids) : null;
    const bySearch = results?.ids ?? null;
    if (bySearch && byProject) return new Set([...bySearch].filter(id => byProject.has(id)));
    return bySearch || byProject;
  }, [results, project]);
  const domainHits = results?.domainIds;

  const onQuery = (v) => { setQuery(v); setShowList(true); };
  const pick = (hit) => {
    setShowList(false);
    select({ type: hit.type, id: hit.id });
    if (hit.type !== 'cluster') zoomToCluster(hit.clusterId);
  };

  const activeCluster = sel?.type === 'cluster' ? sel.id
    : sel?.type === 'person' ? people.nodes.get(sel.id)?.clusterId
      : sel?.type === 'star' ? people.stars.get(sel.id)?.clusterId : null;

  const dim = (clusterId, id) => {
    if (matches) return matches.has(id) ? 1 : 0.18;
    if (activeCluster != null && clusterId !== activeCluster) return 0.28;
    return 1;
  };

  const stars = useMemo(() => {
    const field = [];
    let s = 7;
    for (let i = 0; i < 90; i++) {
      s = (s * 9301 + 49297) % 233280;
      const a = s / 233280;
      s = (s * 9301 + 49297) % 233280;
      const b = s / 233280;
      s = (s * 9301 + 49297) % 233280;
      field.push({ x: a * 100, y: b * 100, r: 0.4 + (s / 233280) * 1.1, o: 0.2 + (s / 233280) * 0.6 });
    }
    return field;
  }, []);

  const txt = dark ? '#e2e8f0' : '#1e293b';
  const halo = dark ? '#0b1020' : '#ffffff';
  const sub = dark ? '#94a3b8' : '#64748b';
  const totalStars = people.allStars.length;
  const totalPeople = people.allNodes.length;
  const k = view.k;
  const labelBase = (px) => px / Math.max(k, 0.0001);

  // Domain labels: narrow, and moved around the circle so they never overlap each other or another domain.
  const labels = useMemo(() => {
    if (!showLabels) return [];
    const kk = Math.max(k, 0.0001);
    const items = layout.clusters.map(c => {
      const d = clusterById.get(c.id);
      const active = activeCluster === c.id;
      const fs = (active ? 16 : 14) / kk;
      const subSize = kk > 0.55 || active ? 10.5 / kk : 0;
      const subText = `${d?.size ?? 0} chercheur${d?.size > 1 ? 's' : ''}${d?.student_count ? ` · ${d.student_count} doctorant${d.student_count > 1 ? 's' : ''}` : ''}`;
      const lines = wrapName(d?.name);
      const w = Math.max(...lines.map(l => l.length * fs * 0.58), subSize ? subText.length * subSize * 0.55 : 0);
      const h = lines.length * fs * 1.2 + (subSize ? subSize * 1.4 : 0);
      return { id: c.id, cx: c.cx, cy: c.cy, r: c.r, w, h, lines, fs, subSize, subText, active };
    });
    const pos = placeLabels(items, 8 / kk);
    return items.map(it => ({ ...it, ...pos.get(it.id) }));
  }, [layout, clusterById, k, activeCluster, showLabels]);

  const coauthorsOf = (id) => collabEdges
    .filter(e => e.a === id || e.b === id)
    .map(e => {
      const other = people.nodes.get(e.a === id ? e.b : e.a);
      return { id: other.id, name: other.name, clusterId: other.clusterId, count: e.count, last_year: e.last_year };
    })
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name, 'fr'));

  const panel = (() => {
    if (!sel) return null;
    if (sel.type === 'cluster') {
      const c = clusterById.get(sel.id);
      if (!c) return null;
      return <ClusterPanel cluster={c} clusters={clusters} bridges={bridges} projects={projects} colorOf={colorOf} onSelect={select} />;
    }
    if (sel.type === 'person') {
      const node = people.nodes.get(sel.id);
      if (!node) return null;
      const sec = node.secondary ? clusterById.get(node.secondary.cluster_id) : null;
      return (
        <PersonPanel
          node={node} cluster={clusterById.get(node.clusterId)}
          secondary={sec ? { cluster_id: sec.cluster_id, name: sec.name } : null}
          students={people.allStars.filter(s => (s.supervisors || []).some(x => x.id === node.id))}
          coauthors={coauthorsOf(node.id)}
          projects={projects.filter(p => p.member_ids.includes(node.id))}
          why={results?.reasons.get(node.id)}
          colorOf={colorOf} onSelect={select}
        />
      );
    }
    const st = people.stars.get(sel.id);
    if (!st) return null;
    const c = clusterById.get(st.clusterId);
    return (
      <div className="space-y-4">
        <div>
          <span className="text-[0.8125rem] uppercase tracking-wider text-slate-500 flex items-center gap-1"><Star className="w-3 h-3" /> Doctorant</span>
          <h4 className="font-bold text-slate-900 dark:text-white">{st.name}</h4>
          <p className="text-xs text-slate-500">{statusLabel(st.status)}{st.start_date ? ` · depuis ${st.start_date}` : ''}{st.defense_date ? ` · soutenance ${st.defense_date}` : ''}</p>
          {results?.reasons.get(st.id)?.length > 0 && <p className="text-[0.8125rem] text-indigo-500 mt-1">Trouvé via : {results.reasons.get(st.id).join(' · ')}</p>}
        </div>
        {st.subject && <p className="text-xs text-slate-700 dark:text-slate-200 leading-relaxed">{st.subject}</p>}
        <button onClick={() => select({ type: 'cluster', id: st.clusterId })} className="text-xs flex items-center gap-2 text-slate-700 dark:text-slate-200 hover:underline">
          <span className="w-2.5 h-2.5 rounded-full" style={{ background: colorOf(st.clusterId) }} />{c?.name}
        </button>
        <p className="text-[0.8125rem] text-slate-500">
          {st.assigned_by === 'supervisor' ? 'Domaine déduit des encadrants.' : 'Domaine déduit des mots-clés (aucun encadrant LISTIC identifié).'}
        </p>
        {(st.supervisors.length > 0 || st.external_supervisors.length > 0) && (
          <div>
            <p className="text-[0.8125rem] font-semibold text-slate-500 mb-1.5">Encadrement</p>
            {st.supervisors.map(s => (
              <button key={s.id} onClick={() => select({ type: 'person', id: s.id })} className="block w-full text-left text-xs px-2 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-white/10 text-slate-700 dark:text-slate-200">
                {s.name} <span className="text-slate-500">· {roleLabel[s.role] || s.role}</span>
              </button>
            ))}
            {st.external_supervisors.map(n => <p key={n} className="text-xs px-2 py-1 text-slate-500">{n} · externe</p>)}
          </div>
        )}
        {st.keywords?.length > 0 && <div className="flex flex-wrap gap-1.5">{st.keywords.map(kw => <Chip key={kw}>{kw}</Chip>)}</div>}
        <Link to={`/researcher/${st.id}`} className="inline-flex text-xs font-semibold px-3 py-1.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition">Voir le profil</Link>
      </div>
    );
  })();

  const hoveredNode = hover?.type === 'person' ? people.nodes.get(hover.id) : null;
  const hoveredStar = hover?.type === 'star' ? people.stars.get(hover.id) : null;
  const toggle = (label, val, set) => (
    <button onClick={() => set(!val)} aria-pressed={val}
      className={`px-2.5 py-1 rounded-lg text-[0.8125rem] font-semibold border transition ${val ? 'bg-indigo-600 text-white border-indigo-500' : 'bg-white/70 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-white/10'}`}>
      {label}
    </button>
  );

  const exportData = {
    clusters, bridges, unclassified, unassigned_students: unassignedStudents, collaborations, projects, meta, granularity,
    total_researchers: totalPeople, total_students: totalStars,
  };
  const exportImage = async () => {
    setNotice('');
    try {
      await svgToPng(svgRef.current, `carte-domaines-listic-${stamp()}.png`, { background: dark ? '#0b1020' : '#f1f5f9' });
    } catch {
      setNotice("L'export de l'image a échoué dans ce navigateur.");
    }
  };

  // Curve between two domains, bent to one side so the thematic and co-publication links do not overlap.
  const bridgePath = (A, B, bend) => {
    const dx = B.cx - A.cx;
    const dy = B.cy - A.cy;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d;
    const uy = dy / d;
    const sx = A.cx + ux * A.r;
    const sy = A.cy + uy * A.r;
    const ex = B.cx - ux * B.r;
    const ey = B.cy - uy * B.r;
    const mx = (sx + ex) / 2 - uy * d * bend;
    const my = (sy + ey) / 2 + ux * d * bend;
    return { d: `M${sx},${sy} Q${mx},${my} ${ex},${ey}`, lx: 0.25 * sx + 0.5 * mx + 0.25 * ex, ly: 0.25 * sy + 0.5 * my + 0.25 * ey };
  };

  return (
    <div ref={rootRef} className={full ? 'h-screen flex flex-col gap-3 p-4 overflow-hidden bg-slate-50 dark:bg-slate-950' : 'space-y-3'}>
      <div className="flex flex-wrap items-center gap-2">
        <div onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setShowList(false); }}
          onKeyDown={(e) => { if (e.key === 'Escape') setShowList(false); }}>
          <UniverseSearch query={query} onQuery={onQuery} results={showList ? results : null} onPick={pick} />
        </div>
        {projects.length > 0 && (
          <select value={projectId} onChange={e => setProjectId(e.target.value)} aria-label="Filtrer par projet"
            className="py-1.5 px-2 text-xs max-w-56 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white outline-none">
            <option value="">Tous les projets</option>
            {projects.map(p => <option key={p.id ?? p.name} value={p.id ?? p.name}>{p.name} ({p.member_ids.length})</option>)}
          </select>
        )}
        {toggle('Doctorants', showStars, setShowStars)}
        {toggle('Liens entre domaines', showLinks, setShowLinks)}
        {toggle('Co-publications', showCollabs, setShowCollabs)}
        {toggle('Étiquettes', showLabels, setShowLabels)}
        {full && onGranularityChange && (
          <label className="flex items-center gap-2 text-[0.8125rem] text-slate-500 whitespace-nowrap">
            Grands domaines
            <input type="range" min="0.05" max="0.95" step="0.05" value={granularitySetting ?? granularity ?? 0.4}
              onChange={e => onGranularityChange(+e.target.value)} aria-label="Granularité des domaines"
              className="w-40 accent-indigo-500 cursor-pointer" />
            Domaines fins
          </label>
        )}
        <span className="ml-auto text-[0.8125rem] text-slate-500">{layout.clusters.length} domaines · {totalPeople} chercheurs · {totalStars} doctorants</span>
      </div>

      {project && (
        <div className="flex flex-wrap items-center gap-2 px-3 py-2 rounded-xl text-xs border border-indigo-500/30 bg-indigo-500/5 text-slate-700 dark:text-slate-200">
          <Briefcase className="w-3.5 h-3.5" />
          <strong>{project.name}</strong>
          <span className="text-slate-500">
            {[project.type, project.period, project.funders].filter(Boolean).join(' · ')}
          </span>
          <span>
            {project.member_ids.length} chercheur{project.member_ids.length > 1 ? 's' : ''} sur la carte
            {project.other_members ? `, ${project.other_members} hors carte` : ''}
            {' · '}{project.cluster_ids.length} domaine{project.cluster_ids.length > 1 ? 's' : ''} : {project.cluster_ids.map(i => clusterById.get(i)?.name).filter(Boolean).join(' / ')}
          </span>
          <button onClick={() => setProjectId('')} aria-label="Retirer le filtre projet" className="ml-auto p-0.5 rounded text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10"><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      <div ref={wrapRef} className={`relative rounded-2xl overflow-hidden border border-slate-200 dark:border-white/10 select-none ${full ? 'flex-1 min-h-0' : ''}`}
        style={{ height: full ? undefined : 680, background: dark ? 'radial-gradient(ellipse at 50% 40%, #131a3a 0%, #090c1c 70%)' : 'radial-gradient(ellipse at 50% 40%, #ffffff 0%, #e6ebf6 80%)' }}>
        <svg ref={svgRef} width={size.w} height={size.h} className={`block touch-none cursor-grab active:cursor-grabbing transition-opacity ${loading ? 'opacity-50' : ''}`}
          onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
          <defs>
            {layout.clusters.map(c => (
              <radialGradient key={c.id} id={`glow-${c.id}`}>
                <stop offset="0%" stopColor={colorOf(c.id)} stopOpacity={dark ? 0.2 : 0.16} />
                <stop offset="70%" stopColor={colorOf(c.id)} stopOpacity={dark ? 0.08 : 0.07} />
                <stop offset="100%" stopColor={colorOf(c.id)} stopOpacity={dark ? 0.02 : 0.02} />
              </radialGradient>
            ))}
            <filter id="star-glow" x="-100%" y="-100%" width="300%" height="300%">
              <feGaussianBlur stdDeviation="1.6" result="b" />
              <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
            </filter>
          </defs>

          {dark && stars.map((s, i) => (
            <circle key={i} cx={`${s.x}%`} cy={`${s.y}%`} r={s.r} fill="#cbd5e1" opacity={s.o} />
          ))}

          <g style={{
            transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})`, transformOrigin: '0 0',
            transition: animate && !reduce ? 'transform 0.7s cubic-bezier(.2,.8,.2,1)' : 'none',
          }}>
            {/* domains */}
            {layout.clusters.map(c => {
              const col = colorOf(c.id);
              const active = activeCluster === c.id || domainHits?.has(c.id);
              return (
                <g key={c.id} opacity={activeCluster != null && activeCluster !== c.id && !matches ? 0.55 : 1}>
                  <circle data-hit cx={c.cx} cy={c.cy} r={c.r} fill={`url(#glow-${c.id})`}
                    stroke={col} strokeOpacity={active ? 0.95 : 0.4} strokeWidth={active ? 2 : 1.2} strokeDasharray={active ? undefined : '5 5'}
                    vectorEffect="non-scaling-stroke" className="cursor-pointer"
                    onClick={(e) => { e.stopPropagation(); select({ type: 'cluster', id: c.id }); }} />
                </g>
              );
            })}

            {/* links between domains: dotted = thematic proximity, solid = co-publications */}
            {showLinks && bridges.map((b, i) => {
              const A = layout.byId.get(b.cluster_a_id);
              const B = layout.byId.get(b.cluster_b_id);
              if (!A || !B) return null;
              const focus = activeCluster === b.cluster_a_id || activeCluster === b.cluster_b_id;
              if (activeCluster != null && !focus) return null;
              const copubs = b.copublications || 0;
              const thematic = b.similarity >= 30 ? bridgePath(A, B, 0.08) : null;
              const collab = copubs >= (focus ? 1 : 3) ? bridgePath(A, B, -0.08) : null;
              return (
                <g key={i} pointerEvents="none">
                  {thematic && (
                    <path d={thematic.d} fill="none" stroke={sub} strokeOpacity={focus ? 0.8 : 0.35} strokeWidth={1 + b.similarity / 40}
                      strokeDasharray="2 6" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                  )}
                  {collab && (
                    <>
                      <path d={collab.d} fill="none" stroke={txt} strokeOpacity={focus ? 0.55 : 0.28} strokeWidth={1 + Math.log2(1 + copubs) * 0.5}
                        strokeLinecap="round" vectorEffect="non-scaling-stroke" />
                      {(focus || k > 0.6) && (
                        <text x={collab.lx} y={collab.ly} textAnchor="middle" fontSize={labelBase(10)} fill={txt} fillOpacity={0.85}
                          stroke={halo} strokeWidth={labelBase(3)} paintOrder="stroke">{copubs}</text>
                      )}
                    </>
                  )}
                </g>
              );
            })}

            {/* researcher -> secondary domain links */}
            {showLinks && people.allNodes.filter(n => n.secondary).map(n => {
              const T = layout.byId.get(n.secondary.cluster_id);
              if (!T) return null;
              if (activeCluster != null && activeCluster !== n.clusterId && activeCluster !== T.id) return null;
              return (
                <line key={`s-${n.id}`} x1={n.ax} y1={n.ay} x2={T.cx} y2={T.cy} stroke={colorOf(T.id)} strokeOpacity={0.35}
                  strokeWidth={1} strokeDasharray="3 4" vectorEffect="non-scaling-stroke" pointerEvents="none" />
              );
            })}

            {/* co-publications between researchers: all (2+) when asked, always for the selected person or domain */}
            {collabEdges.map(e => {
              const A = people.nodes.get(e.a);
              const B = people.nodes.get(e.b);
              const mine = sel?.type === 'person' && (sel.id === e.a || sel.id === e.b);
              const inDomain = activeCluster != null && (A.clusterId === activeCluster || B.clusterId === activeCluster);
              const visible = sel?.type === 'person' ? mine : inDomain ? (showCollabs || sel?.type === 'cluster') : showCollabs && e.count >= 2;
              if (!visible) return null;
              return (
                <line key={`c-${e.a}-${e.b}`} x1={A.ax} y1={A.ay} x2={B.ax} y2={B.ay} stroke={mine ? txt : sub}
                  strokeOpacity={mine ? 0.75 : 0.4} strokeWidth={0.8 + Math.min(e.count, 10) * 0.35}
                  vectorEffect="non-scaling-stroke" strokeLinecap="round" pointerEvents="none" />
              );
            })}

            {/* researchers */}
            {people.allNodes.map(n => {
              const col = colorOf(n.clusterId);
              const isSel = sel?.type === 'person' && sel.id === n.id;
              const isHit = matches?.has(n.id);
              const showName = showLabels && (k > 1.15 || isSel || isHit || (activeCluster === n.clusterId && k > 0.8));
              return (
                <g key={n.id} opacity={dim(n.clusterId, n.id)} style={{ transition: 'opacity .3s' }}>
                  <circle data-hit cx={n.ax} cy={n.ay} r={n.r} fill={col} fillOpacity={dark ? 0.85 : 0.9}
                    stroke={isSel || isHit ? txt : halo} strokeWidth={isSel || isHit ? 2.5 : 1.5} vectorEffect="non-scaling-stroke"
                    className="cursor-pointer" onMouseEnter={() => setHover({ type: 'person', id: n.id })} onMouseLeave={() => setHover(null)}
                    onClick={(e) => { e.stopPropagation(); select({ type: 'person', id: n.id }); }}>
                    <title>{n.name}</title>
                  </circle>
                  {showName && (
                    <text x={n.ax} y={n.ay + n.r + labelBase(11)} textAnchor="middle" fontSize={labelBase(10.5)} fill={txt}
                      stroke={halo} strokeWidth={labelBase(3)} paintOrder="stroke" pointerEvents="none">{n.name}</text>
                  )}
                </g>
              );
            })}

            {/* doctoral students as orbiting stars */}
            {showStars && people.allStars.map(s => {
              const col = colorOf(s.clusterId);
              const defended = s.status === 'defended';
              const fill = defended ? '#fbbf24' : (dark ? '#fef08a' : '#a3b18a');
              const isSel = sel?.type === 'star' && sel.id === s.id;
              const isHit = matches?.has(s.id);
              const deg = (s.phase * 180) / Math.PI;
              return (
                <g key={s.id} opacity={dim(s.clusterId, s.id)} style={{ transition: 'opacity .3s' }}>
                  <circle cx={s.ax} cy={s.ay} r={s.orbit} fill="none" stroke={col} strokeOpacity={0.18} strokeWidth={0.8}
                    strokeDasharray="1 3" vectorEffect="non-scaling-stroke" pointerEvents="none" />
                  <g transform={`rotate(${deg} ${s.ax} ${s.ay})`}>
                    {!reduce && (
                      <animateTransform attributeName="transform" type="rotate" from={`${deg} ${s.ax} ${s.ay}`}
                        to={`${deg + 360} ${s.ax} ${s.ay}`} dur={`${s.speed}s`} repeatCount="indefinite" />
                    )}
                    <g transform={`translate(${s.ax + s.orbit} ${s.ay}) scale(${isSel || isHit ? 1.5 : 1})`}
                      filter={defended ? undefined : 'url(#star-glow)'}>
                      <path data-hit d={STAR_PATH} fill={fill} fillOpacity={defended ? 0.7 : 1} stroke={col} strokeWidth={1}
                        vectorEffect="non-scaling-stroke" className="cursor-pointer"
                        onMouseEnter={() => setHover({ type: 'star', id: s.id })} onMouseLeave={() => setHover(null)}
                        onClick={(e) => { e.stopPropagation(); select({ type: 'star', id: s.id }); }}>
                        <title>{s.name}</title>
                      </path>
                    </g>
                  </g>
                </g>
              );
            })}

            {/* domain labels */}
            {labels.map(L => {
              const anchor = L.anchor;
              const stroke = { stroke: halo, strokeWidth: L.fs * 0.25, paintOrder: 'stroke' };
              return (
                <g key={`l-${L.id}`} pointerEvents="none" opacity={activeCluster != null && !L.active ? 0.5 : 1}>
                  {L.lines.map((line, i) => (
                    <text key={line} x={L.x} y={L.y + i * L.fs * 1.2 + L.fs * 0.9} textAnchor={anchor} fontSize={L.fs}
                      fontWeight="700" fill={colorOf(L.id)} {...stroke}>{line}</text>
                  ))}
                  {L.subSize > 0 && (
                    <text x={L.x} y={L.y + L.lines.length * L.fs * 1.2 + L.subSize * 0.95} textAnchor={anchor} fontSize={L.subSize}
                      fill={sub} stroke={halo} strokeWidth={L.subSize * 0.28} paintOrder="stroke">{L.subText}</text>
                  )}
                </g>
              );
            })}

            {(hoveredNode || hoveredStar) && (() => {
              const o = hoveredNode || hoveredStar;
              const y = hoveredNode ? o.ay - o.r - labelBase(8) : o.ay - o.orbit - labelBase(12);
              return (
                <text x={o.ax} y={y} textAnchor="middle" fontSize={labelBase(12)} fontWeight="700" fill={txt}
                  stroke={halo} strokeWidth={labelBase(4)} paintOrder="stroke" pointerEvents="none">{o.name}</text>
              );
            })()}
          </g>
        </svg>

        {loading && (
          <div className="absolute top-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full text-[0.8125rem] font-semibold bg-indigo-600 text-white shadow">
            Recalcul des domaines…
          </div>
        )}

        {/* zoom controls */}
        <div className="absolute top-3 left-3 flex flex-col gap-1.5">
          <button onClick={() => zoomBy(1.4)} aria-label="Zoom +" title="Zoom +" className={ctrlCls}><Plus className="w-4 h-4" /></button>
          <button onClick={() => zoomBy(1 / 1.4)} aria-label="Zoom -" title="Zoom -" className={ctrlCls}><Minus className="w-4 h-4" /></button>
          <button onClick={() => { setSel(null); fit(); }} aria-label="Tout voir" title="Tout voir" className={ctrlCls}><Maximize2 className="w-4 h-4" /></button>
          {canFull && (
            <button onClick={toggleFull} aria-label={full ? 'Quitter le plein écran' : 'Plein écran'} title={full ? 'Quitter le plein écran (Échap)' : 'Plein écran'}
              className={`${ctrlCls} mt-2`}>
              {full ? <Shrink className="w-4 h-4" /> : <Expand className="w-4 h-4" />}
            </button>
          )}
        </div>

        {/* legend */}
        <div className="absolute bottom-3 left-3 px-3 py-2 rounded-xl bg-white/80 dark:bg-black/40 border border-slate-200 dark:border-white/10 text-[0.8125rem] text-slate-600 dark:text-slate-300 space-y-1">
          <div className="flex items-center gap-2"><span className="w-3 h-3 rounded-full bg-indigo-500 inline-block" /> Chercheur (taille = publications attribuées)</div>
          <div className="flex items-center gap-2">
            <svg width="12" height="12" viewBox="-6 -6 12 12"><path d={STAR_PATH} fill="#facc15" stroke="#1f7a4a" strokeWidth="0.8" /></svg>
            Doctorant, en orbite autour de son encadrant
          </div>
          <div className="flex items-center gap-2"><span className="w-5 border-t-2 border-dotted border-slate-400 inline-block" /> Proximité thématique entre domaines</div>
          <div className="flex items-center gap-2"><span className="w-5 border-t-2 border-slate-500 inline-block" /> Co-publications (nombre indiqué)</div>
          <div className="text-slate-500">Molette : zoom · Glisser : déplacer · Clic : détails</div>
        </div>

        {/* detail panel */}
        <AnimatePresence>
          {panel && (
            <Motion.aside key={`${sel.type}-${sel.id}`} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 24 }}
              transition={{ duration: 0.25 }}
              className="absolute top-3 right-3 bottom-3 w-80 p-4 overflow-y-auto rounded-2xl bg-white/90 dark:bg-slate-900/85 border border-slate-200 dark:border-white/10">
              <button onClick={() => setSel(null)} aria-label="Fermer" className="absolute top-2.5 right-2.5 p-1 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/10">
                <X className="w-4 h-4" />
              </button>
              {panel}
            </Motion.aside>
          )}
        </AnimatePresence>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span className="text-[0.8125rem] text-slate-500 flex items-center gap-1"><Download className="w-3.5 h-3.5" /> Exporter</span>
        <button className={btnCls} onClick={() => downloadFile(`domaines-listic-${stamp()}.csv`, domainsToCsv(exportData), 'text/csv')}>Tableur (CSV)</button>
        <button className={btnCls} onClick={() => downloadFile(`domaines-listic-${stamp()}.md`, domainsToMarkdown(exportData), 'text/markdown')}>Rapport (Markdown)</button>
        <button className={btnCls} onClick={exportImage}>Image (PNG)</button>
        {notice && <span className="text-[0.8125rem] text-red-500">{notice}</span>}
      </div>

      {!full && <HowToRead meta={meta} />}

      {!full && (unclassified.length > 0 || unassignedStudents.length > 0) && (
        <div className="grid md:grid-cols-2 gap-3 text-xs">
          {unclassified.length > 0 && (
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5">
              <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5"><Layers className="w-3.5 h-3.5" /> Sans domaine ({unclassified.length})</p>
              <p className="text-slate-500 mb-2">Pas assez de mots-clés HAL pour être placés de façon fiable.</p>
              <div className="flex flex-wrap gap-1.5">
                {unclassified.map(u => <Link key={u.id} to={`/researcher/${u.id}`}><Chip>{u.name}</Chip></Link>)}
              </div>
            </div>
          )}
          {unassignedStudents.length > 0 && (
            <div className="p-3 rounded-xl border border-slate-200 dark:border-white/10 bg-white dark:bg-white/5">
              <p className="font-semibold text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5"><GraduationCap className="w-3.5 h-3.5" /> Doctorants non placés ({unassignedStudents.length})</p>
              <p className="text-slate-500 mb-2">Ni encadrant du laboratoire identifié, ni mots-clés exploitables.</p>
              <div className="flex flex-wrap gap-1.5">
                {unassignedStudents.map(u => <Chip key={u.id}>{u.name}</Chip>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
