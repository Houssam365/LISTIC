// Shared constants for the "domain universe" map and its panels.

export const COLORS = [
  '#1f7a4a', '#14a88c', '#a3b18a', '#7f9a4a', '#3fae5b', '#6b9e3a',
  '#65a30d', '#9ab83a', '#7cb518', '#166534', '#4aa88c', '#8fb339',
];

export const STAR_PATH = 'M0,-5.2 L1.5,-1.6 L5.2,-1.4 L2.3,0.9 L3.2,4.6 L0,2.6 L-3.2,4.6 L-2.3,0.9 L-5.2,-1.4 L-1.5,-1.6 Z';

export const roleLabel = { director: 'Directeur', co_director: 'Co-directeur', co_advisor: 'Co-encadrant' };

export const statusLabel = (s) => (s === 'defended' ? 'Soutenue' : s === 'active' ? 'En cours' : s || '—');

export const colorOfCluster = (id) => COLORS[id % COLORS.length];
