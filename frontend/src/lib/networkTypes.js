// Human-readable node kinds shown as text on every node and in the node list (colour is never the only cue).
export const NODE_TYPE_LABELS = {
    root: 'Laboratoire',
    group_researchers: 'Groupe',
    group_projects_global: 'Groupe',
    category: 'Catégorie',
    researcher: 'Chercheur',
    researcher_projects: 'Publications',
    researcher_collabs: 'Collaborations',
    item_project: 'Publication',
    item_collab: 'Co-auteur',
    proj_collab_hal: 'Collaborations HAL',
    proj_partners_group: 'Partenaires',
    proj_funders_group: 'Financeurs',
    proj_by_category: 'Catégories de projets',
    project_category: 'Catégorie de projet',
    item_partner: 'Partenaire',
    item_funder: 'Financeur',
    item_project_global: 'Projet',
    item_project_leaf: 'Projet',
    cat_collab_hal: 'Collaborations HAL',
    cat_partners: 'Partenaires',
    cat_funders: 'Financeurs',
    cat_projects_list: 'Projets',
    cat_item_partner: 'Partenaire',
    cat_item_funder: 'Financeur',
};

export const nodeTypeLabel = (t) => NODE_TYPE_LABELS[t] || 'Nœud';
