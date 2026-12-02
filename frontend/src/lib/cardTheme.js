// Category colours are identifiers only (marker/legend). They never encode rank or quality.
export const THEMES = [
    { test: /enseignant/, from: '#1F6B46', to: '#1F6B46' },
    { test: /doctorant/, from: '#0E716B', to: '#0E716B' },
    { test: /emerit/, from: '#557B43', to: '#557B43' },
    { test: /associ/, from: '#7A6F32', to: '#7A6F32' },
    { test: /benevole/, from: '#3A7F69', to: '#3A7F69' },
    { test: /administratif/, from: '#6B7464', to: '#6B7464' },
];
const FALLBACK = { from: '#6B7464', to: '#6B7464' };

export function themeFor(category) {
    const key = (category || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    return THEMES.find(t => t.test.test(key)) || FALLBACK;
}

export function initials(name = '') {
    const parts = name.trim().split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}

const plural = (n, one, many) => `${n} ${n > 1 ? many : one}`;

export function categoryLabel(category) {
    return (category || '').replace(/_/g, ' ');
}

export function counts(r) {
    const parts = [];
    if (typeof r.pub_count === 'number') parts.push(plural(r.pub_count, 'publication', 'publications'));
    if (r.project_count > 0) parts.push(plural(r.project_count, 'projet', 'projets'));
    if (r.phd_count > 0) parts.push(plural(r.phd_count, 'thèse', 'thèses'));
    return parts;
}
