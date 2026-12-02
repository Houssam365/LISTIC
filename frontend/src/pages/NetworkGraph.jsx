import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
    ReactFlow,
    Controls,
    Background,
    MiniMap,
    useNodesState,
    useEdgesState,
    useReactFlow,
    ReactFlowProvider
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import dagre from 'dagre';
import { Search, Download, Zap } from 'lucide-react';

import api from '../lib/api';
import GraphCustomNode from '../components/GraphCustomNode';
import NetworkSubNav from '../components/NetworkSubNav';
import Galaxy3D from '../components/Galaxy3D';
import { nodeTypeLabel } from '../lib/networkTypes';

const nodeTypes = {
    custom: GraphCustomNode,
};

// Dagre layout helper
const dagreGraph = new dagre.graphlib.Graph();
dagreGraph.setDefaultEdgeLabel(() => ({}));

const nodeWidth = 200;
const nodeHeight = 80;

const getLayoutedElements = (nodes, edges, direction = 'LR') => {
    dagreGraph.setGraph({ rankdir: direction, ranksep: 100, nodesep: 50 });

    nodes.forEach((node) => {
        dagreGraph.setNode(node.id, { width: nodeWidth, height: nodeHeight });
    });

    edges.forEach((edge) => {
        dagreGraph.setEdge(edge.source, edge.target);
    });

    dagre.layout(dagreGraph);

    const layoutedNodes = nodes.map((node) => {
        const nodeWithPosition = dagreGraph.node(node.id);
        return {
            ...node,
            position: {
                x: nodeWithPosition.x - nodeWidth / 2,
                y: nodeWithPosition.y - nodeHeight / 2,
            },
        };
    });

    return { nodes: layoutedNodes, edges };
};

const initialNodes = [
    {
        id: 'root',
        type: 'custom',
        data: { label: 'LISTIC', type: 'root', color: '#1F6B46' },
        position: { x: 0, y: 0 },
    },
];

const initialEdges = [];

function NetworkGraphInner() {
    const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);
    
    const [loading, setLoading] = useState(false);
    const [expandedNodes, setExpandedNodes] = useState(new Set());
    const [info, setInfo] = useState("Activez le nœud LISTIC pour commencer.");
    const [researcherCache, setResearcherCache] = useState({});
    const [showGalaxy, setShowGalaxy] = useState(false);
    const [activeId, setActiveId] = useState(null);
    
    const [searchQuery, setSearchQuery] = useState('');
    const [showSearchResults, setShowSearchResults] = useState(false);

    const { setCenter, fitView } = useReactFlow();

    // Center on initialization
    useEffect(() => {
        const { nodes: layoutedNodes } = getLayoutedElements(nodes, edges);
        setNodes(layoutedNodes);
        setTimeout(() => fitView({ padding: 0.2, duration: 800 }), 100);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    // Filter nodes based on search
    const searchResults = useMemo(() => {
        if (!searchQuery.trim()) return [];
        return nodes
            .filter(n => n.data.label.toLowerCase().includes(searchQuery.toLowerCase()))
            .slice(0, 10);
    }, [searchQuery, nodes]);

    const zoomToNode = useCallback((node) => {
        setCenter(node.position.x + nodeWidth / 2, node.position.y + nodeHeight / 2, {
            zoom: 1.5,
            duration: 800,
        });
        
        setShowSearchResults(false);
        setInfo(`Navigué vers: ${node.data.label}`);
        
        // Temporarily highlight node
        setNodes(nds => nds.map(n => ({
            ...n,
            selected: n.id === node.id
        })));
        
        
        setTimeout(() => {
            setNodes(nds => nds.map(n => ({ ...n, selected: false })));
        }, 3000);
    }, [setCenter, setNodes]);

    const expandToElement = useCallback(async (type, item) => {
        setLoading(true);
        // Ensure root expansion path is captured locally
        let currentNodes = [...nodes];
        let currentEdges = [...edges];
        const newNodesMap = new Map(currentNodes.map(n => [n.id, n]));
        const newEdgesSet = new Set(currentEdges.map(e => e.id));

        const localAddNodes = (sourceId, customNodesList) => {
            const existingIds = new Set(Array.from(newNodesMap.values()).map(n => n.id));
            const filtered = customNodesList.filter(n => !newNodesMap.has(n.id)).map(n => ({
                id: n.id, type: 'custom', 
                data: { label: n.name, subLabel: n.subLabel, type: n.type, color: n.color, raw: n.data || n, ...n }, 
                position: {x: 0, y: 0}
            }));
            
            filtered.forEach(n => newNodesMap.set(n.id, n));
            
            filtered.forEach(n => {
                const edgeId = `e-${sourceId}-${n.id}`;
                if (!newEdgesSet.has(edgeId)) {
                    newEdgesSet.add(edgeId);
                    currentEdges.push({ 
                        id: edgeId, source: sourceId, target: n.id, animated: false, 
                        style: { stroke: n.data.color, strokeWidth: 2 }
                    });
                }
            });
            setExpandedNodes(prev => new Set(prev).add(sourceId));
        };

        try {
            if (type === 'researcher') {
                localAddNodes('root', [
                    { id: 'group-researchers', name: 'Chercheurs', color: '#1F6B46', type: 'group_researchers' },
                    { id: 'group-projects', name: 'Projets', color: '#3A7F69', type: 'group_projects_global' }
                ]);

                const resRes = await api.get('/researchers');
                const researchers = resRes.data;
                const categories = [...new Set(researchers.map(r => r.category || 'Uncategorized'))];
                localAddNodes('group-researchers', categories.map(cat => ({
                    id: `cat-${cat}`, name: cat, color: '#0E716B', type: 'category', raw_category: cat
                })));
                
                const categoryName = item.category || 'Uncategorized';
                const cacheUpdate = {};
                researchers.forEach(r => {
                    const cat = r.category || 'Uncategorized';
                    if (!cacheUpdate[cat]) cacheUpdate[cat] = [];
                    cacheUpdate[cat].push(r);
                });
                setResearcherCache(prev => ({ ...prev, ...cacheUpdate }));

                const categoryResearchers = cacheUpdate[categoryName] || [];
                localAddNodes(`cat-${categoryName}`, categoryResearchers.map(r => ({
                    id: r._unique_id, name: r.name, subLabel: r.status, color: '#1F6B46', type: 'researcher', data: r
                })));

                const finalNodes = Array.from(newNodesMap.values());
                const layouted = getLayoutedElements(finalNodes, currentEdges);
                setNodes(layouted.nodes);
                setEdges(layouted.edges);
                
                setTimeout(() => {
                    const targetNode = layouted.nodes.find(n => n.id === item._unique_id);
                    if (targetNode) zoomToNode(targetNode);
                }, 150);

            } else if (type === 'project') {
                localAddNodes('root', [
                    { id: 'group-researchers', name: 'Chercheurs', color: '#1F6B46', type: 'group_researchers' },
                    { id: 'group-projects', name: 'Projets', color: '#3A7F69', type: 'group_projects_global' }
                ]);

                const resProj = await api.get('/projects');
                const projects = resProj.data;
                setResearcherCache(prev => ({ ...prev, allProjects: projects }));

                localAddNodes('group-projects', [
                    { id: 'proj-collaborators-hal', name: 'Collaborateurs (HAL)', color: '#557B43', type: 'proj_collab_hal' },
                    { id: 'proj-partners', name: 'Partenaires', color: '#6B7464', type: 'proj_partners_group' },
                    { id: 'proj-funders', name: 'Financeurs', color: '#0E716B', type: 'proj_funders_group' },
                    { id: 'proj-by-category', name: 'Par Catégorie', color: '#3A7F69', type: 'proj_by_category' }
                ]);

                const pType = item.type || 'Autres';
                const types = [...new Set(projects.map(p => p.type || 'Autres'))];
                localAddNodes('proj-by-category', types.map(t => ({
                    id: `proj-type-${t}`, name: t, color: '#3A7F69', type: 'project_category', raw_type: t
                })));
                
                localAddNodes(`proj-type-${pType}`, [
                    { id: `cat-${pType}-collab-hal`, name: 'Collaborateurs (HAL)', color: '#557B43', type: 'cat_collab_hal', categoryName: pType },
                    { id: `cat-${pType}-partners`, name: 'Partenaires', color: '#6B7464', type: 'cat_partners', categoryName: pType },
                    { id: `cat-${pType}-funders`, name: 'Financeurs', color: '#0E716B', type: 'cat_funders', categoryName: pType },
                    { id: `cat-${pType}-projects-list`, name: 'Liste des Projets', color: '#3A7F69', type: 'cat_projects_list', categoryName: pType }
                ]);

                const pCache = {};
                projects.forEach(p => {
                    const t = p.type || 'Autres';
                    if (!pCache[t]) pCache[t] = [];
                    pCache[t].push(p);
                });
                
                const catProjects = pCache[pType] || [];
                setResearcherCache(prev => ({ ...prev, ...pCache, [`cat-projects-${pType}`]: catProjects }));
                
                localAddNodes(`cat-${pType}-projects-list`, catProjects.map(p => ({
                    id: p._unique_id || `proj-${p.NOM}`, name: p.NOM, color: '#3A7F69', type: 'item_project_global', data: p
                })));

                const finalNodes = Array.from(newNodesMap.values());
                const layouted = getLayoutedElements(finalNodes, currentEdges);
                setNodes(layouted.nodes);
                setEdges(layouted.edges);
                
                setTimeout(() => {
                    const targetId = item._unique_id || `proj-${item.NOM}`;
                    const targetNode = layouted.nodes.find(n => n.id === targetId);
                    if (targetNode) zoomToNode(targetNode);
                }, 150);
            }
        } catch(err) {
            console.error("Auto expand error", err);
            setInfo("Erreur de navigation.");
        } finally {
            setLoading(false);
        }
    }, [nodes, edges, zoomToNode]);

    const exportGraphData = useCallback(() => {
        const exportData = {
            nodes: nodes.map(n => ({
                id: n.id,
                name: n.data.label,
                type: n.data.type,
                color: n.data.color,
                ...(n.data.raw ? { data: n.data.raw } : {})
            })),
            links: edges.map(e => ({
                source: e.source,
                target: e.target
            })),
            exportDate: new Date().toISOString(),
            totalNodes: nodes.length,
            totalEdges: edges.length
        };

        const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `network-graph-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        setInfo(`Graphe exporté: ${nodes.length} nœuds, ${edges.length} liens.`);
    }, [nodes, edges]);

    const applyLayout = useCallback((newNodes, newEdges) => {
        const layouted = getLayoutedElements(newNodes, newEdges);
        setNodes(layouted.nodes);
        setEdges(layouted.edges);
        // Fit view nicely after layout changes
        setTimeout(() => {
             fitView({ padding: 0.2, duration: 800 });
        }, 50);
    }, [setNodes, setEdges, fitView]);

    const addNodesAndLinks = useCallback((sourceNodeId, customNodesList) => {
        setNodes(prevNodes => {
            setEdges(prevEdges => {
                const existingNodeIds = new Set(prevNodes.map(n => n.id));
                const filteredNewNodes = customNodesList
                    .filter(n => !existingNodeIds.has(n.id))
                    .map(n => ({
                        id: n.id,
                        type: 'custom',
                        data: {
                            label: n.name,
                            subLabel: n.subLabel,
                            type: n.type,
                            color: n.color,
                            raw: n.data || n, 
                            ...n // store extra props
                        },
                        position: { x: 0, y: 0 }, // Dagre will position it
                    }));

                const newEdgesArray = filteredNewNodes.map(n => ({
                    id: `e-${sourceNodeId}-${n.id}`,
                    source: sourceNodeId,
                    target: n.id,
                    animated: false,
                    style: { stroke: n.data.color, strokeWidth: 2 }
                }));

                const finalNodes = [...prevNodes, ...filteredNewNodes];
                const finalEdges = [...prevEdges, ...newEdgesArray];
                
                applyLayout(finalNodes, finalEdges);
                return prevNodes; // We handle update in applyLayout, so this dummy return avoids react flow conflicts.
            });
            return prevNodes;
        });
    }, [applyLayout, setNodes, setEdges]);


    const removeNodeAndDescendants = useCallback((nodeId) => {
        setEdges(prevEdges => {
            setNodes(prevNodes => {
                const toRemove = new Set([nodeId]);
                let changed = true;
                while (changed) {
                    changed = false;
                    prevEdges.forEach(edge => {
                        if (toRemove.has(edge.source) && !toRemove.has(edge.target)) {
                            toRemove.add(edge.target);
                            changed = true;
                        }
                    });
                }
                toRemove.delete(nodeId); // Keep clicked node

                setExpandedNodes(prev => {
                    const next = new Set(prev);
                    toRemove.forEach(id => next.delete(id));
                    next.delete(nodeId);
                    return next;
                });

                const remainingNodes = prevNodes.filter(n => !toRemove.has(n.id));
                const remainingEdges = prevEdges.filter(e => !toRemove.has(e.source) && !toRemove.has(e.target));
                
                applyLayout(remainingNodes, remainingEdges);
                return prevNodes;
            });
            return prevEdges;
        });
    }, [applyLayout, setNodes, setEdges]);


    // Massive Node Click Handler ported from ForceGraph logic
    const handleNodeClick = useCallback(async (event, node) => {
        const id = node.id;
        const type = node.data.type;
        const name = node.data.label;

        // Toggle Expand/Collapse
        if (expandedNodes.has(id)) {
            removeNodeAndDescendants(id);
            setInfo(`Replié : ${name}.`);
            return;
        }

        setExpandedNodes(prev => new Set(prev).add(id));
        const customData = node.data;

        try {
            // 1. Root
            if (type === 'root') {
                const newNodes = [
                    { id: 'group-researchers', name: 'Chercheurs', color: '#1F6B46', type: 'group_researchers' },
                    { id: 'group-projects', name: 'Projets', color: '#3A7F69', type: 'group_projects_global' }
                ];
                addNodesAndLinks(id, newNodes);
                setInfo("Nœud LISTIC déplié. Choisissez Chercheurs ou Projets.");
                return;
            }

            // 2. Global Projects
            if (type === 'group_projects_global') {
                setLoading(true);
                const res = await api.get('/projects');
                const projects = res.data;
                setResearcherCache(prev => ({ ...prev, allProjects: projects }));

                const newNodes = [
                    { id: 'proj-collaborators-hal', name: 'Collaborateurs (HAL)', color: '#557B43', type: 'proj_collab_hal' },
                    { id: 'proj-partners', name: 'Partenaires', color: '#6B7464', type: 'proj_partners_group' },
                    { id: 'proj-funders', name: 'Financeurs', color: '#0E716B', type: 'proj_funders_group' },
                    { id: 'proj-by-category', name: 'Par Catégorie', color: '#3A7F69', type: 'proj_by_category' }
                ];
                addNodesAndLinks(id, newNodes);
                setInfo("Choisissez: Collaborateurs HAL, Partenaires, Financeurs ou Par Catégorie.");
                setLoading(false);
                return;
            }

            // 2.1 Projects by Category
            if (type === 'proj_by_category') {
                const projects = researcherCache.allProjects || [];
                const types = [...new Set(projects.map(p => p.type || 'Autres'))];

                const newNodes = types.map(t => ({
                    id: `proj-type-${t}`, name: t, color: '#3A7F69', type: 'project_category', raw_type: t
                }));

                const cacheUpdate = {};
                projects.forEach(p => {
                    const t = p.type || 'Autres';
                    if (!cacheUpdate[t]) cacheUpdate[t] = [];
                    cacheUpdate[t].push(p);
                });
                setResearcherCache(prev => ({ ...prev, ...cacheUpdate }));
                addNodesAndLinks(id, newNodes);
                setInfo("Choisissez une catégorie de projet.");
                return;
            }

            // 2.2 Partners Group
            if (type === 'proj_partners_group') {
                const projects = researcherCache.allProjects || [];
                const partnerMap = {};
                projects.forEach(p => {
                    const partnersStr = p.PARTENAIRES || '';
                    if (!partnersStr.trim()) return;
                    const partners = partnersStr.split(',').map(s => s.trim()).filter(Boolean);
                    partners.forEach(partner => {
                        if (!partnerMap[partner]) partnerMap[partner] = [];
                        partnerMap[partner].push(p);
                    });
                });
                setResearcherCache(prev => ({ ...prev, partnerProjects: partnerMap }));

                const newNodes = Object.keys(partnerMap).slice(0, 30).map(partner => ({
                    id: `partner-${partner.replace(/\s+/g, '_')}`, name: partner, color: '#7A6F32', type: 'item_partner', partnerName: partner
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`${Object.keys(partnerMap).length} partenaires trouvés.`);
                return;
            }

            // 2.3 Partner Item -> Projects
            if (type === 'item_partner') {
                const partnerName = customData.partnerName;
                const projects = (researcherCache.partnerProjects || {})[partnerName] || [];
                const newNodes = projects.map(p => ({
                    id: `partner-proj-${p._unique_id}`, name: p.NOM, subLabel: 'Project', color: '#7A6F32', type: 'item_project_leaf', data: p
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`${projects.length} projets avec ${partnerName}.`);
                return;
            }

            if (type === 'proj_funders_group') {
                 const projects = researcherCache.allProjects || [];
                 const funderMap = {};
                 projects.forEach(p => {
                     const fundersStr = p.FINANCEURS || '';
                     if (!fundersStr.trim()) return;
                     const funders = fundersStr.split(',').map(s => s.trim()).filter(Boolean);
                     funders.forEach(funder => {
                         if (!funderMap[funder]) funderMap[funder] = [];
                         funderMap[funder].push(p);
                     });
                 });
                 setResearcherCache(prev => ({ ...prev, funderProjects: funderMap }));
 
                 const newNodes = Object.keys(funderMap).slice(0, 30).map(funder => ({
                     id: `funder-${funder.replace(/\s+/g, '_')}`, name: funder, color: '#0E716B', type: 'item_funder', funderName: funder
                 }));
                 addNodesAndLinks(id, newNodes);
                 setInfo(`${Object.keys(funderMap).length} financeurs trouvés.`);
                 return;
             }
 
             if (type === 'item_funder') {
                 const funderName = customData.funderName;
                 const projects = (researcherCache.funderProjects || {})[funderName] || [];
                 const newNodes = projects.map(p => ({
                     id: `funder-proj-${p._unique_id}`, name: p.NOM, subLabel: 'Project', color: '#0E716B', type: 'item_project_leaf', data: p
                 }));
                 addNodesAndLinks(id, newNodes);
                 setInfo(`${projects.length} projets financés par ${funderName}.`);
                 return;
             }

            // 2.6 Collaborators HAL (Global)
            if (type === 'proj_collab_hal') {
                setLoading(true);
                setInfo("Chargement des collaborateurs depuis HAL...");
                try {
                    const halUrl = `https://api.archives-ouvertes.fr/search/?q=structAcronym_s:"LISTIC"&wt=json&rows=0&facet=true&facet.field=authFullName_s&facet.limit=30&facet.mincount=5`;
                    const response = await fetch(halUrl);
                    const data = await response.json();
                    const authorFacet = data.facet_counts?.facet_fields?.authFullName_s || [];
                    const collaborators = [];
                    for (let i = 0; i < authorFacet.length; i += 2) {
                        collaborators.push({ name: authorFacet[i], count: authorFacet[i + 1] });
                    }
                    const newNodes = collaborators.map(c => ({
                        id: `hal-collab-${c.name.replace(/\s+/g, '_')}`, name: c.name, subLabel: `Docs: ${c.count}`, color: '#3A7F69', type: 'item_collab', collabName: c.name
                    }));
                    addNodesAndLinks(id, newNodes);
                    setInfo(`${collaborators.length} collaborateurs HAL trouvés.`);
                } catch (e) {
                    console.error(e);
                    setInfo("Erreur de chargement HAL.");
                } finally {
                    setLoading(false);
                }
                return;
            }

            // Category Expand
            if (type === 'project_category') {
                const categoryName = customData.raw_type;
                const catProjects = researcherCache[categoryName] || [];
                setResearcherCache(prev => ({ ...prev, [`cat-projects-${categoryName}`]: catProjects }));

                const newNodes = [
                    { id: `cat-${categoryName}-collab-hal`, name: 'Collaborateurs (HAL)', color: '#557B43', type: 'cat_collab_hal', categoryName },
                    { id: `cat-${categoryName}-partners`, name: 'Partenaires', color: '#6B7464', type: 'cat_partners', categoryName },
                    { id: `cat-${categoryName}-funders`, name: 'Financeurs', color: '#0E716B', type: 'cat_funders', categoryName },
                    { id: `cat-${categoryName}-projects-list`, name: 'Liste des Projets', color: '#3A7F69', type: 'cat_projects_list', categoryName }
                ];
                addNodesAndLinks(id, newNodes);
                setInfo(`Catégorie ${name}: Choisissez une vue.`);
                return;
            }

            if (type === 'cat_projects_list') {
                const catProjects = researcherCache[`cat-projects-${customData.categoryName}`] || [];
                const newNodes = catProjects.map(p => ({
                    id: p._unique_id || `proj-${p.NOM}`, name: p.NOM, color: '#3A7F69', type: 'item_project_global', data: p
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`${catProjects.length} projets ${customData.categoryName}.`);
                return;
            }

            if (type === 'cat_partners') {
                const catProjects = researcherCache[`cat-projects-${customData.categoryName}`] || [];
                const partnerMap = {};
                catProjects.forEach(p => {
                    const partnersStr = p.PARTENAIRES || '';
                    if (!partnersStr.trim()) return;
                    const partners = partnersStr.split(',').map(s => s.trim()).filter(Boolean);
                    partners.forEach(partner => {
                        if (!partnerMap[partner]) partnerMap[partner] = [];
                        partnerMap[partner].push(p);
                    });
                });
                setResearcherCache(prev => ({ ...prev, [`cat-partner-projects-${customData.categoryName}`]: partnerMap }));
                const newNodes = Object.keys(partnerMap).map(partner => ({
                    id: `cat-partner-${customData.categoryName}-${partner.replace(/\s+/g, '_')}`, name: partner, color: '#7A6F32', type: 'cat_item_partner', partnerName: partner, categoryName: customData.categoryName
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`${Object.keys(partnerMap).length} partenaires pour ${customData.categoryName}.`);
                return;
            }

            if (type === 'cat_item_partner') {
                const partnerMap = researcherCache[`cat-partner-projects-${customData.categoryName}`] || {};
                const projects = partnerMap[customData.partnerName] || [];
                const newNodes = projects.map(p => ({
                    id: `cat-partner-proj-${customData.categoryName}-${p._unique_id}`, name: p.NOM, color: '#7A6F32', type: 'item_project_leaf', data: p
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`${projects.length} projets avec ${customData.partnerName}.`);
                return;
            }

            if (type === 'cat_funders') {
                 const catProjects = researcherCache[`cat-projects-${customData.categoryName}`] || [];
                 const funderMap = {};
                 catProjects.forEach(p => {
                     const fundersStr = p.FINANCEURS || '';
                     if (!fundersStr.trim()) return;
                     const funders = fundersStr.split(',').map(s => s.trim()).filter(Boolean);
                     funders.forEach(funder => {
                         if (!funderMap[funder]) funderMap[funder] = [];
                         funderMap[funder].push(p);
                     });
                 });
                 setResearcherCache(prev => ({ ...prev, [`cat-funder-projects-${customData.categoryName}`]: funderMap }));
                 const newNodes = Object.keys(funderMap).map(funder => ({
                     id: `cat-funder-${customData.categoryName}-${funder.replace(/\s+/g, '_')}`, name: funder, color: '#0E716B', type: 'cat_item_funder', funderName: funder, categoryName: customData.categoryName
                 }));
                 addNodesAndLinks(id, newNodes);
                 setInfo(`${Object.keys(funderMap).length} financeurs pour ${customData.categoryName}.`);
                 return;
            }
 
            if (type === 'cat_item_funder') {
                 const funderMap = researcherCache[`cat-funder-projects-${customData.categoryName}`] || {};
                 const projects = funderMap[customData.funderName] || [];
                 const newNodes = projects.map(p => ({
                     id: `cat-funder-proj-${customData.categoryName}-${p._unique_id}`, name: p.NOM, color: '#0E716B', type: 'item_project_leaf', data: p
                 }));
                 addNodesAndLinks(id, newNodes);
                 setInfo(`${projects.length} projets avec ${customData.funderName}.`);
                 return;
            }

            if (type === 'cat_collab_hal') {
                const catProjects = researcherCache[`cat-projects-${customData.categoryName}`] || [];
                if (catProjects.length === 0) {
                    setInfo("Aucun projet dans cette catégorie."); return;
                }
                setLoading(true);
                try {
                    const projectNames = catProjects.map(p => p.NOM).join('" OR "');
                    const halUrl = `https://api.archives-ouvertes.fr/search/?q=text:("${encodeURIComponent(projectNames)}")&wt=json&rows=0&facet=true&facet.field=authFullName_s&facet.limit=30&facet.mincount=1`;
                    const response = await fetch(halUrl);
                    const data = await response.json();
                    const authorFacet = data.facet_counts?.facet_fields?.authFullName_s || [];
                    const collaborators = [];
                    for (let i = 0; i < authorFacet.length; i += 2) {
                        collaborators.push({ name: authorFacet[i], count: authorFacet[i + 1] });
                    }
                    const newNodes = collaborators.map(c => ({
                        id: `cat-hal-collab-${customData.categoryName}-${c.name.replace(/\s+/g, '_')}`, name: c.name, subLabel: `Docs: ${c.count}`, color: '#3A7F69', type: 'item_collab', collabName: c.name
                    }));
                    addNodesAndLinks(id, newNodes);
                    setInfo(`${collaborators.length} collaborateurs HAL trouvés.`);
                } catch (e) {
                    console.error(e);
                    setInfo("Erreur de chargement HAL.");
                } finally {
                    setLoading(false);
                }
                return;
            }

            // Researchers
            if (type === 'group_researchers') {
                setLoading(true);
                try {
                    const res = await api.get('/researchers');
                    const researchers = res.data;
                    const categories = [...new Set(researchers.map(r => r.category || 'Uncategorized'))];
                    const newNodes = categories.map(cat => ({
                        id: `cat-${cat}`, name: cat, color: '#0E716B', type: 'category', raw_category: cat
                    }));
                    const cacheUpdate = {};
                    researchers.forEach(r => {
                        const cat = r.category || 'Uncategorized';
                        if (!cacheUpdate[cat]) cacheUpdate[cat] = [];
                        cacheUpdate[cat].push(r);
                    });
                    setResearcherCache(prev => ({ ...prev, ...cacheUpdate }));
                    addNodesAndLinks(id, newNodes);
                    setInfo("Chercheurs dépliés. Choisissez une catégorie.");
                } catch (err) {
                    console.error(err);
                    setInfo("Erreur de chargement des chercheurs.");
                } finally {
                    setLoading(false);
                }
                return;
            }

            if (type === 'category') {
                const categoryResearchers = researcherCache[customData.raw_category] || [];
                const newNodes = categoryResearchers.map(r => ({
                    id: r._unique_id, name: r.name, subLabel: r.status, color: '#1F6B46', type: 'researcher', data: r
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`Chercheurs de la catégorie ${name}.`);
                return;
            }

            if (type === 'researcher') {
                const newNodes = [
                    { id: `p-proj-${id}`, name: 'Publications', color: '#6B7464', type: 'researcher_projects', parentId: id },
                    { id: `p-collab-${id}`, name: 'Collaborateurs', color: '#557B43', type: 'researcher_collabs', parentId: id }
                ];
                addNodesAndLinks(id, newNodes);
                setInfo(`Chargement des données de ${name}…`);
                try {
                    const res = await api.get(`/researcher/${id}`);
                    setResearcherCache(prev => ({ ...prev, [`details-${id}`]: res.data }));
                    setInfo(`Données chargées pour ${name}. Dépliez les sous-nœuds.`);
                } catch (e) {
                    console.error(e);
                    setInfo(`Erreur de chargement pour ${name}.`);
                }
                return;
            }

            if (type === 'researcher_projects') {
                const parentId = customData.parentId;
                const details = researcherCache[`details-${parentId}`];
                if (!details || !details.stats) { setInfo("Données manquantes."); return; }
                const stats = details.stats.hal.found ? details.stats.hal : details.stats.dblp;
                const pubs = stats?.recent_publications || [];
                const newNodes = pubs.slice(0, 5).map((pub, idx) => {
                    let rawTitle = pub.title_s || pub.title || 'Untitled Publication';
                    if (Array.isArray(rawTitle)) rawTitle = rawTitle[0];
                    let authors = pub.authFullName_s || [];
                    if (!Array.isArray(authors)) authors = [authors];
                    return {
                        id: `pub-${parentId}-${idx}`, name: rawTitle, authors, color: '#7A6F32', type: 'item_project'
                    };
                });
                addNodesAndLinks(id, newNodes);
                setInfo(`${pubs.length} publications récentes.`);
                return;
            }

            if (type === 'item_project') {
                const authors = customData.authors || [];
                const newNodes = authors.map((authorName) => ({
                    id: `author-${id}-${authorName.replace(/\s+/g, '_')}`, name: authorName, color: '#3A7F69', type: 'item_collab', collabName: authorName
                }));
                addNodesAndLinks(id, newNodes);
                setInfo(`${authors.length} auteurs.`);
                return;
            }

            if (type === 'researcher_collabs') {
                const parentId = customData.parentId;
                const details = researcherCache[`details-${parentId}`];
                if (!details || !details.stats) { setInfo("Données manquantes."); return; }
                const stats = details.stats.hal.found ? details.stats.hal : details.stats.dblp;
                const collabs = Object.entries(stats?.top_collaborators || {}).slice(0, 10);
                const newNodes = collabs.map(([collabName]) => ({
                    id: `collab-${parentId}-${collabName.replace(/\s+/g, '_')}`, name: collabName, color: '#3A7F69', type: 'item_collab', collabName
                }));
                addNodesAndLinks(id, newNodes);
                setInfo("Collaborateurs dépliés.");
                return;
            }

            if (type === 'item_collab') {
                const collabName = customData.collabName || customData.label;
                setInfo(`Chargement des données de ${collabName}…`);
                setLoading(true);
                try {
                    const halUrl = `https://api.archives-ouvertes.fr/search/?q=authFullName_t:"${encodeURIComponent(collabName)}"&wt=json&fl=title_s,producedDateY_i,docType_s,keyword_s,authFullName_s,journalTitle_s&rows=50&sort=producedDateY_i%20desc`;
                    const response = await fetch(halUrl);
                    const data = await response.json();
                    const docs = data.response?.docs || [];
                    if (docs.length === 0) {
                        setInfo(`Aucune publication trouvée pour ${collabName}.`); setLoading(false); return;
                    }
                    const coAuthors = [];
                    docs.forEach(d => {
                        if (d.authFullName_s) {
                            const authors = Array.isArray(d.authFullName_s) ? d.authFullName_s : [d.authFullName_s];
                            authors.forEach(auth => {
                                if (auth.toLowerCase() !== collabName.toLowerCase()) {
                                    coAuthors.push(auth);
                                }
                            });
                        }
                    });
                    const collabCounts = {};
                    coAuthors.forEach(name => { collabCounts[name] = (collabCounts[name] || 0) + 1; });
                    const topCollaborators = Object.entries(collabCounts).sort((a,b)=>b[1]-a[1]).slice(0,10).reduce((acc, [k,v])=>{acc[k]=v;return acc}, {});

                    setResearcherCache(prev => ({
                        ...prev, [`details-${id}`]: { stats: { hal: { found: true, recent_publications: docs.slice(0,5), top_collaborators: topCollaborators } } }
                    }));

                    const newNodes = [
                        { id: `p-proj-${id}`, name: 'Publications', color: '#6B7464', type: 'researcher_projects', parentId: id },
                        { id: `p-collab-${id}`, name: 'Collaborateurs', color: '#557B43', type: 'researcher_collabs', parentId: id }
                    ];
                    addNodesAndLinks(id, newNodes);
                    setInfo(`${docs.length} publications chargées pour ${collabName}.`);
                } catch (e) {
                    console.error(e);
                    setInfo(`Erreur de chargement pour ${collabName}.`);
                } finally {
                    setLoading(false);
                }
                return;
            }

        } catch (e) {
            console.error(e);
        }
    }, [expandedNodes, addNodesAndLinks, removeNodeAndDescendants, researcherCache]);

    const activate = useCallback((node) => {
        setActiveId(node.id);
        handleNodeClick(null, node);
    }, [handleNodeClick]);

    const activeNode = nodes.find(n => n.id === activeId);
    const activeLinks = activeNode ? edges.filter(e => e.source === activeNode.id || e.target === activeNode.id).length : 0;
    const listedNodes = (searchQuery.trim() ? searchResults : nodes.slice(0, 200));

    return (
        <>
        <div className="mx-auto w-full max-w-[1440px] px-5 pb-10 md:px-8">
            <header className="pb-6 pt-10">
                <p className="kicker mb-3">Réseau</p>
                <h1 className="text-[clamp(2rem,3vw,3rem)] leading-[1.08]">Réseau de collaborations</h1>
                <p className="mt-3 max-w-[720px] text-ink-2">
                    Chaque nœud est une entité (chercheur, projet, partenaire…) ; chaque lien indique une relation d’appartenance ou de collaboration. Activez un nœud pour le déplier ou le replier.
                </p>
            </header>

            <NetworkSubNav onSelectElement={expandToElement} />

            <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
                <section aria-label="Graphe" className="relative h-[70vh] min-h-[420px] overflow-hidden rounded-lg border border-rule bg-surface">
                    <ReactFlow
                        nodes={nodes}
                        edges={edges}
                        onNodesChange={onNodesChange}
                        onEdgesChange={onEdgesChange}
                        onNodeClick={(e, node) => { setActiveId(node.id); handleNodeClick(e, node); }}
                        nodeTypes={nodeTypes}
                        fitView
                        fitViewOptions={{ padding: 0.2 }}
                        minZoom={0.1}
                        maxZoom={2}
                        proOptions={{ hideAttribution: true }}
                    >
                        <Background gap={24} size={1} />
                        <Controls showInteractive={false} />
                        <MiniMap nodeColor={(n) => n.data?.color || '#1F6B46'} pannable zoomable ariaLabel="Aperçu du graphe" />
                    </ReactFlow>
                    {loading && <p role="status" className="absolute bottom-4 left-4 z-10 rounded border border-control bg-surface px-3 py-2 text-sm">Chargement des données…</p>}
                </section>

                <aside aria-label="Détail et liste des nœuds" className="flex max-h-[70vh] min-h-[420px] flex-col rounded-lg border border-rule bg-surface">
                    <div className="border-b border-rule p-4">
                        <p role="status" aria-live="polite" className="text-sm text-ink-2">{info}</p>
                        <div className="mt-3 flex flex-wrap gap-2">
                            <button type="button" className="btn-secondary" onClick={() => fitView({ padding: 0.2, duration: 0 })}>Recentrer</button>
                            <button type="button" className="btn-secondary" onClick={exportGraphData}><Download className="h-4 w-4" aria-hidden="true" /> Exporter JSON</button>
                            <button type="button" className="btn-secondary" onClick={() => setShowGalaxy(true)} title="Vue 3D exploratoire"><Zap className="h-4 w-4" aria-hidden="true" /> Vue 3D</button>
                        </div>
                    </div>

                    {activeNode && (
                        <div className="border-b border-rule p-4">
                            <p className="meta">{nodeTypeLabel(activeNode.data.type)}</p>
                            <p className="font-serif text-xl font-semibold">{activeNode.data.label}</p>
                            {activeNode.data.subLabel && <p className="text-ink-2">{activeNode.data.subLabel}</p>}
                            <p className="meta mt-1">{activeLinks} lien{activeLinks > 1 ? 's' : ''} · {expandedNodes.has(activeNode.id) ? 'déplié' : 'replié'}</p>
                        </div>
                    )}

                    <div className="p-4 pb-2">
                        <label htmlFor="net-q" className="field-label">Rechercher un nœud</label>
                        <div className="relative">
                            <Search className="pointer-events-none absolute left-3 top-3.5 h-5 w-5 text-muted" aria-hidden="true" />
                            <input id="net-q" type="search" className="field !pl-10" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
                        </div>
                        <p className="meta mt-2">{nodes.length} nœud{nodes.length > 1 ? 's' : ''} · {edges.length} lien{edges.length > 1 ? 's' : ''}</p>
                    </div>

                    <ul className="flex-1 overflow-y-auto border-t border-rule" aria-label="Liste des nœuds">
                        {listedNodes.length === 0 && <li className="p-4 text-ink-2">Aucun nœud ne correspond.</li>}
                        {listedNodes.map((n) => (
                            <li key={n.id} className="rule-row">
                                <button
                                    type="button" onClick={() => { activate(n); zoomToNode(n); }} aria-current={n.id === activeId ? 'true' : undefined}
                                    className={`flex w-full items-start gap-3 px-4 py-3 text-left ${n.id === activeId ? 'bg-selected' : 'hover:bg-subtle'}`}
                                >
                                    <span aria-hidden="true" className="mt-1.5 h-3 w-3 shrink-0 rounded-sm" style={{ background: n.data.color }} />
                                    <span className="min-w-0">
                                        <span className="block break-words text-sm font-semibold text-ink">{n.data.label}</span>
                                        <span className="meta block">{nodeTypeLabel(n.data.type)}{expandedNodes.has(n.id) ? ' · déplié' : ''}</span>
                                    </span>
                                </button>
                            </li>
                        ))}
                    </ul>
                </aside>
            </div>
        </div>

        {showGalaxy && <Galaxy3D onClose={() => setShowGalaxy(false)} />}
        </>
    );
}

export default function NetworkGraph() {
    return (
        <ReactFlowProvider>
            <NetworkGraphInner />
        </ReactFlowProvider>
    );
}
