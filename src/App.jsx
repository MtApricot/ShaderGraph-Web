import React, { useState, useEffect, useMemo } from 'react';
import { db, auth } from './api/firebase';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc, addDoc, collection } from 'firebase/firestore';
import { useGraph } from './hooks/useGraph';
import Toolbar from './components/Toolbar';
import Canvas from './components/Canvas';
import Inspector from './components/Inspector';
import ShareModal from './components/ShareModal';
import CategoryManager from './components/CategoryManager';
import NodeSearchModal from './components/NodeSearchModal';
import { createPresetNode, importShaderGraphFile } from './data/unityNodes';
import { importBlenderGraphFile, parseBlenderGraph } from './data/blenderNodes';
import BlendTreeDialog from './components/BlendTreeDialog';

const NODE_WIDTH = 200;
const NODE_MARGIN = 20;

const estimateNodeHeight = (node) => {
  const inputCount = Array.isArray(node?.inputs) ? node.inputs.length : 0;
  const outputCount = Array.isArray(node?.outputs) ? node.outputs.length : 0;
  const rowCount = Math.max(inputCount, outputCount, 1);
  return 52 + rowCount * 32;
};

const isOverlapping = (a, b) => {
  const ax1 = a.x - NODE_MARGIN;
  const ay1 = a.y - NODE_MARGIN;
  const ax2 = a.x + NODE_WIDTH + NODE_MARGIN;
  const ay2 = a.y + estimateNodeHeight(a) + NODE_MARGIN;

  const bx1 = b.x - NODE_MARGIN;
  const by1 = b.y - NODE_MARGIN;
  const bx2 = b.x + NODE_WIDTH + NODE_MARGIN;
  const by2 = b.y + estimateNodeHeight(b) + NODE_MARGIN;

  return ax1 < bx2 && ax2 > bx1 && ay1 < by2 && ay2 > by1;
};

const findFreeNodePosition = (desiredX, desiredY, existingNodes, probeNode) => {
  const base = { ...probeNode, x: desiredX, y: desiredY };
  if (!existingNodes.some((n) => isOverlapping(base, n))) {
    return { x: desiredX, y: desiredY };
  }

  for (let attempt = 1; attempt <= 220; attempt += 1) {
    const ring = Math.floor((attempt - 1) / 10) + 1;
    const step = (attempt - 1) % 10;
    const cand = {
      ...probeNode,
      x: desiredX + (step - 5) * 44,
      y: desiredY + ring * 36
    };

    if (!existingNodes.some((n) => isOverlapping(cand, n))) {
      return { x: cand.x, y: cand.y };
    }
  }

  return { x: desiredX, y: desiredY };
};

export default function App() {
  const graph = useGraph();
  const [user, setUser] = useState(null);
  const [graphId, setGraphId] = useState(null);
  const [title, setTitle] = useState("名称未設定のシェーダー");
  const [allowEdit, setAllowEdit] = useState(true);
  const [ownerId, setOwnerId] = useState(null);
  const [showShare, setShowShare] = useState(false);
  const [showCategoryManager, setShowCategoryManager] = useState(false);
  const [showNodeSearchModal, setShowNodeSearchModal] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [forceViewOnly, setForceViewOnly] = useState(false);
  const [canvasScale, setCanvasScale] = useState(1);
  const [canvasOffset, setCanvasOffset] = useState({ x: 0, y: 0 });
  const [presetType, setPresetType] = useState('normal');
  const [importing, setImporting] = useState(false);
  const [blendProject, setBlendProject] = useState(null);
  const [categories, setCategories] = useState({
    input: '#3b82f6',
    math: '#d97706',
    effect: '#6366f1',
    master: '#10b981'
  });

  useEffect(() => {
    signInAnonymously(auth);
    onAuthStateChanged(auth, setUser);

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    const editParam = params.get('edit');
    setForceViewOnly(editParam === 'false');
    if (id) {
      setGraphId(id);
      getDoc(doc(db, 'graphs', id)).then(snap => {
        if (snap.exists()) {
          const data = snap.data();
          graph.setNodes(data.nodes);
          graph.setLinks(data.links);
          setTitle(data.title || "名称未設定のシェーダー");
          setAllowEdit(data.allowEdit ?? true);
          setPresetType(data.presetType || 'normal');
          setOwnerId(data.ownerId);
          if (data.categories) {
            setCategories(data.categories);
          }
          // 初期表示: 読み込んだノードに合わせてフィット
          setTimeout(() => {
            fitToNodes(data.nodes);
            // focusNode パラメータがあればそのノードにズーム
            const params2 = new URLSearchParams(window.location.search);
            const focusNode = params2.get('focusNode');
            if (focusNode) {
              const node = (data.nodes || []).find(n => n.id === focusNode);
              if (node) fitToNode(node);
            }
          }, 0);
        }
        setIsLoading(false);
      }).catch((err) => {
        console.error('Error loading graph:', err);
        setIsLoading(false);
      });
    } else {
      setAllowEdit(true);
      setOwnerId(null);
      setIsLoading(false);
    }
  }, []);

  const fitToNodes = (nodes) => {
    if (!nodes || nodes.length === 0) return;
    const canvasEl = document.getElementById('graph-canvas');
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    const padding = 40; // px

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    nodes.forEach((n) => {
      const h = estimateNodeHeight(n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + NODE_WIDTH);
      maxY = Math.max(maxY, n.y + h);
    });

    const contentW = Math.max(10, maxX - minX);
    const contentH = Math.max(10, maxY - minY);

    const scaleX = (rect.width - padding * 2) / contentW;
    const scaleY = (rect.height - padding * 2) / contentH;
    const s = Math.min(scaleX, scaleY, 2.5);
    // center
    const centerX = minX + contentW / 2;
    const centerY = minY + contentH / 2;

    const offsetX = rect.width / 2 - s * centerX;
    const offsetY = rect.height / 2 - s * centerY;

    setCanvasScale(s);
    setCanvasOffset({ x: Number(offsetX.toFixed(2)), y: Number(offsetY.toFixed(2)) });
  };

  const fitToNode = (node) => {
    if (!node) return;
    const canvasEl = document.getElementById('graph-canvas');
    if (!canvasEl) return;
    const rect = canvasEl.getBoundingClientRect();
    const padding = 40;
    const nodeH = estimateNodeHeight(node);
    const contentW = NODE_WIDTH;
    const contentH = nodeH;
    const scaleX = (rect.width - padding * 2) / contentW;
    const scaleY = (rect.height - padding * 2) / contentH;
    const s = Math.min(scaleX, scaleY, 2.5);
    const centerX = node.x + contentW / 2;
    const centerY = node.y + contentH / 2;
    const offsetX = rect.width / 2 - s * centerX;
    const offsetY = rect.height / 2 - s * centerY;

    setCanvasScale(Number(s.toFixed(2)));
    setCanvasOffset({ x: Number(offsetX.toFixed(2)), y: Number(offsetY.toFixed(2)) });
  };

  const handleSave = async () => {
    if (!user) return;

    if (graphId) {
      const graphRef = doc(db, 'graphs', graphId);
      const latestSnap = await getDoc(graphRef);
      if (!latestSnap.exists()) {
        alert('グラフが見つかりませんでした。');
        return;
      }

      const latest = latestSnap.data();
      const latestOwnerId = latest.ownerId || null;
      const latestAllowEdit = latest.allowEdit ?? true;
      const isOwnerNow = latestOwnerId === user.uid;
      const canEditNow = isOwnerNow || latestAllowEdit;

      if (!canEditNow || forceViewOnly) {
        alert('このグラフを編集する権限がありません。');
        return;
      }

      const data = {
        nodes: graph.nodes,
        links: graph.links,
        title,
        categories,
        presetType,
        // 共有設定はオーナーだけが変更できる
        allowEdit: isOwnerNow ? allowEdit : latestAllowEdit,
        ownerId: latestOwnerId,
        updatedAt: Date.now()
      };

      await setDoc(graphRef, data);
    } else {
      const data = {
        nodes: graph.nodes,
        links: graph.links,
        title,
        categories,
        presetType,
        allowEdit,
        ownerId: user.uid,
        updatedAt: Date.now()
      };

      const ref = await addDoc(collection(db, 'graphs'), data);
      setGraphId(ref.id);
      setOwnerId(user.uid);
      window.history.pushState({}, '', `?id=${ref.id}`);
    }
    alert("Saved!");
  };

  const handleAllowEditChange = async (nextAllowEdit) => {
    setAllowEdit(nextAllowEdit);

    if (!graphId || !user || user.uid !== ownerId) return;

    try {
      await setDoc(
        doc(db, 'graphs', graphId),
        { allowEdit: nextAllowEdit, updatedAt: Date.now() },
        { merge: true }
      );
    } catch (err) {
      console.error('Error updating share setting:', err);
      alert('共有設定の保存に失敗しました。');
    }
  };

  const isViewOnly = useMemo(() => {
    if (forceViewOnly) return true;
    if (!graphId) return false;
    if (user?.uid === ownerId) return false;
    return !allowEdit;
  }, [forceViewOnly, graphId, user, ownerId, allowEdit]);

  const updatePort = (nodeId, type, index, value) => {
    graph.setNodes(graph.nodes.map((node) => {
      if (node.id !== nodeId) return node;
      const ports = [...node[type]];
      ports[index] = { ...ports[index], name: value };
      return { ...node, [type]: ports };
    }));
  };

  const addPort = (nodeId, type) => {
    graph.setNodes(graph.nodes.map((node) => {
      if (node.id !== nodeId) return node;
      return {
        ...node,
        [type]: [...node[type], { id: `p${Date.now()}`, name: 'New Port' }]
      };
    }));
  };

  const removePort = (nodeId, type, index) => {
    const targetNode = graph.nodes.find((node) => node.id === nodeId);
    if (!targetNode || !targetNode[type][index]) return;
    const removedPort = targetNode[type][index];

    graph.setNodes(graph.nodes.map((node) => {
      if (node.id !== nodeId) return node;
      return {
        ...node,
        [type]: node[type].filter((_, portIndex) => portIndex !== index)
      };
    }));

    graph.setLinks(graph.links.filter((link) => {
      if (type === 'inputs') {
        return !(link.toNode === nodeId && link.toPort === removedPort.id);
      }
      return !(link.fromNode === nodeId && link.fromPort === removedPort.id);
    }));
  };

  const applyImportedGraph = ({ nodes, links, title: importedTitle, presetType: importedPreset }) => {
    graph.setNodes(nodes);
    graph.setLinks(links);
    graph.setSelectedNodeId(null);
    graph.setSelectedLinkId(null);
    graph.setDraggingNodeId(null);
    graph.setActiveLink(null);
    setPresetType(importedPreset || 'unity');
    fitToNodes(nodes);
    if (importedTitle) setTitle(importedTitle);
    setGraphId(null);
    setOwnerId(user?.uid || null);
    setAllowEdit(true);
    alert(`${importedTitle} がインポートされました！\nノード数: ${nodes.length}, 接続線数: ${links.length}`);
  };

  const handleImportGraph = async (file) => {
    setImporting(true);
    try {
      if (/\.blend$/i.test(file.name)) {
        if (file.size === 0 || file.size > 512 * 1024 * 1024) {
          throw new Error('.blend ファイルは 512 MiB 以下で、空でないものを選択してください。');
        }
        const response = await fetch('/api/import-blend', {
          method: 'POST',
          headers: { 'Content-Type': 'application/octet-stream' },
          body: file
        });
        if (!response.headers.get('Content-Type')?.includes('application/json')) {
          throw new Error('.blend の読み込みには、Blender をインストールした端末で Web アプリを起動してください。');
        }
        const { graphs, error } = await response.json();
        if (!response.ok) throw new Error(error);
        if (!Array.isArray(graphs) || graphs.length === 0) {
          throw new Error('この .blend には対応するノードツリーがありません。');
        }
        setBlendProject({ name: file.name, graphs });
        return;
      }

      const imported = await (/\.json$/i.test(file.name)
        ? importBlenderGraphFile(file)
        : importShaderGraphFile(file));
      applyImportedGraph(imported);
    } catch (error) {
      alert(`インポートエラー: ${error.message}`);
    } finally {
      setImporting(false);
    }
  };

  const handleSelectBlendTree = (tree) => {
    try {
      const imported = parseBlenderGraph(tree);
      setBlendProject(null);
      applyImportedGraph(imported);
    } catch (error) {
      alert(`インポートエラー: ${error.message}`);
    }
  };

  const handleAddNodeAtCenter = () => {
    if (presetType.startsWith('blender-')) {
      setShowNodeSearchModal(true);
      return;
    }

    const canvasEl = document.getElementById('graph-canvas');
    if (!canvasEl) {
      graph.addNode();
      return;
    }

    const rect = canvasEl.getBoundingClientRect();
    const centerX = (rect.width / 2 - canvasOffset.x) / canvasScale;
    const centerY = (rect.height / 2 - canvasOffset.y) / canvasScale;

    const desiredX = centerX - 100;
    const desiredY = centerY - 40;
    const pos = findFreeNodePosition(
      desiredX,
      desiredY,
      graph.nodes,
      { inputs: [{ id: 'in1' }], outputs: [{ id: 'out1' }] }
    );

    graph.addNode(pos);
  };

  const handleSelectPresetNode = (nodeData) => {
    const canvasEl = document.getElementById('graph-canvas');
    if (!canvasEl) {
      return;
    }

    const rect = canvasEl.getBoundingClientRect();
    const centerX = (rect.width / 2 - canvasOffset.x) / canvasScale;
    const centerY = (rect.height / 2 - canvasOffset.y) / canvasScale;

    const draftNode = createPresetNode(nodeData, centerX - 100, centerY - 40, presetType);
    const pos = findFreeNodePosition(draftNode.x, draftNode.y, graph.nodes, draftNode);
    const newNode = { ...draftNode, x: pos.x, y: pos.y };
    graph.setNodes([...graph.nodes, newNode]);
    graph.setSelectedNodeId(newNode.id);
    setShowNodeSearchModal(false);
  };

  if (isLoading) {
    return <div className="h-screen w-screen bg-[#2b2b2b] flex items-center justify-center text-white">Loading...</div>;
  }

  return (
    <div className="flex h-screen w-screen overflow-hidden text-[#e0e0e0]">
      <Toolbar 
        title={title} setTitle={setTitle} 
        onAdd={handleAddNodeAtCenter} onSave={handleSave} onShare={() => setShowShare(true)}
        isViewOnly={isViewOnly}
        onCategoriesClick={() => setShowCategoryManager(true)}
        presetType={presetType}
        onPresetTypeChange={setPresetType}
        onImport={handleImportGraph}
        importing={importing}
      />
      <Canvas
        graph={graph}
        isViewOnly={isViewOnly}
        scale={canvasScale}
        onScaleChange={setCanvasScale}
        offset={canvasOffset}
        onOffsetChange={setCanvasOffset}
        onMouseDown={() => graph.setSelectedNodeId(null)}
        onSpaceKeyPress={presetType !== 'normal' ? () => setShowNodeSearchModal(true) : undefined}
        onFitAll={() => fitToNodes(graph.nodes)}
      />
      
      <Inspector 
        selectedNode={graph.nodes.find(n => n.id === graph.selectedNodeId)}
        links={graph.links}
        updateNode={graph.updateNode} deleteNode={graph.deleteNode}
        updatePort={updatePort}
        addPort={addPort}
        removePort={removePort}
        isViewOnly={isViewOnly} onClose={() => graph.setSelectedNodeId(null)}
        categories={categories}
        onCategoriesChange={setCategories}
        onOpenCategories={() => setShowCategoryManager(true)}
      />
      {blendProject && (
        <BlendTreeDialog
          project={blendProject}
          onSelect={handleSelectBlendTree}
          onClose={() => setBlendProject(null)}
        />
      )}
      {showShare && (
        <ShareModal
          graphId={graphId}
          allowEdit={allowEdit}
          setAllowEdit={handleAllowEditChange}
          ownerId={ownerId}
          user={user}
          onClose={() => setShowShare(false)}
        />
      )}
      <CategoryManager
        categories={categories}
        onCategoriesChange={setCategories}
        isViewOnly={isViewOnly}
        isOpen={showCategoryManager}
        onClose={() => setShowCategoryManager(false)}
      />
      {showNodeSearchModal && (
        <NodeSearchModal
          onSelectNode={handleSelectPresetNode}
          onClose={() => setShowNodeSearchModal(false)}
          presetType={presetType}
        />
      )}
    </div>
    );
}