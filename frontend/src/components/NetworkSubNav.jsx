import { useState, useEffect } from 'react';
import api from '../lib/api';

export default function NetworkSubNav({ onSelectElement }) {
    const [researchers, setResearchers] = useState([]);
    const [projects, setProjects] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(false);

    useEffect(() => {
        (async () => {
            try {
                const [resRes, projRes] = await Promise.all([api.get('/researchers'), api.get('/projects')]);
                setResearchers([...resRes.data].sort((a, b) => a.name.localeCompare(b.name, 'fr')));
                setProjects([...projRes.data].sort((a, b) => a.NOM.localeCompare(b.NOM, 'fr')));
            } catch {
                setError(true);
            } finally {
                setLoading(false);
            }
        })();
    }, []);

    if (error) return <p role="alert" className="mb-4 border border-danger p-3 text-danger">Impossible de charger les chercheurs et les projets.</p>;

    return (
        <div className="mb-4 flex flex-wrap items-end gap-4" aria-busy={loading}>
            <div className="min-w-[240px] flex-1 sm:max-w-sm">
                <label htmlFor="net-res" className="field-label">Aller à un chercheur</label>
                <select
                    id="net-res" className="field" defaultValue="" disabled={loading}
                    onChange={(e) => {
                        const r = researchers.find(x => x._unique_id === e.target.value);
                        if (r) onSelectElement('researcher', r);
                        e.target.value = '';
                    }}
                >
                    <option value="" disabled>Choisir un chercheur</option>
                    {researchers.map(r => (
                        <option key={r._unique_id} value={r._unique_id}>{r.name}{r.category ? ` (${r.category.replace(/_/g, ' ')})` : ''}</option>
                    ))}
                </select>
            </div>
            <div className="min-w-[240px] flex-1 sm:max-w-sm">
                <label htmlFor="net-proj" className="field-label">Aller à un projet</label>
                <select
                    id="net-proj" className="field" defaultValue="" disabled={loading}
                    onChange={(e) => {
                        const p = projects.find(x => x._unique_id === e.target.value);
                        if (p) onSelectElement('project', p);
                        e.target.value = '';
                    }}
                >
                    <option value="" disabled>Choisir un projet</option>
                    {projects.map(p => (
                        <option key={p._unique_id} value={p._unique_id}>{p.NOM}{p.type ? ` (${p.type})` : ''}</option>
                    ))}
                </select>
            </div>
        </div>
    );
}
