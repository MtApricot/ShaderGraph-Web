import { useState } from 'react';

const HISTORY_LIMIT = 60;
const resolve = (value, current) => typeof value === 'function' ? value(current) : value;

export const useGraph = (initialNodes = [], initialLinks = []) => {
  const [state, setState] = useState(() => ({
    present: { nodes: initialNodes, links: initialLinks },
    past: []
  }));
  const { nodes, links } = state.present;
  const [selectedNodeId, setSelectedNodeId] = useState(null);
  const [selectedLinkId, setSelectedLinkId] = useState(null);
  const [draggingNodeId, setDraggingNodeId] = useState(null);
  const [activeLink, setActiveLink] = useState(null);

  const editGraph = (apply) => {
    setState((current) => {
      const { present, past } = current;
      const next = apply(present);
      if (next.nodes === present.nodes && next.links === present.links) return current;
      return { present: next, past: [...past.slice(1 - HISTORY_LIMIT), present] };
    });
  };

  const replaceGraph = (nodes, links, history = []) => {
    setState({ present: { nodes, links }, past: history });
  };

  const undo = () => {
    if (state.past.length === 0) return;
    setState((current) => current.past.length === 0 ? current : {
      present: current.past[current.past.length - 1],
      past: current.past.slice(0, -1)
    });
    const previous = state.past[state.past.length - 1];
    setSelectedNodeId((id) => previous.nodes.some((node) => node.id === id) ? id : null);
    setSelectedLinkId(null);
  };

  const setNodes = (next) => editGraph((present) => ({
    ...present, nodes: resolve(next, present.nodes)
  }));
  const setLinks = (next) => editGraph((present) => ({
    ...present, links: resolve(next, present.links)
  }));

  const addNode = (position = {}) => {
    const x = typeof position.x === 'number' ? position.x : 50;
    const y = typeof position.y === 'number' ? position.y : 50;
    const id = `n${Date.now()}`;
    setNodes((current) => [...current, {
      id, x, y, title: 'New Node', cat: 'math', color: '#d97706',
      inputs: [{ id: 'in1', name: 'In' }],
      outputs: [{ id: 'out1', name: 'Out' }]
    }]);
    setSelectedNodeId(id);
    setSelectedLinkId(null);
  };

  const deleteNode = (id) => {
    editGraph((present) => ({
      nodes: present.nodes.filter((node) => node.id !== id),
      links: present.links.filter((link) => link.fromNode !== id && link.toNode !== id)
    }));
    if (selectedNodeId === id) setSelectedNodeId(null);
    setSelectedLinkId(null);
  };

  const updateNode = (id, data) => {
    setNodes((current) => current.map((node) => node.id === id ? { ...node, ...data } : node));
  };

  return {
    nodes, setNodes,
    links, setLinks,
    selectedNodeId, setSelectedNodeId,
    selectedLinkId, setSelectedLinkId,
    draggingNodeId, setDraggingNodeId,
    activeLink, setActiveLink,
    addNode, deleteNode, updateNode,
    editGraph, replaceGraph, undo, history: state.past
  };
};
