import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { db, auth } from './api/firebase';
import { onAuthStateChanged, signInAnonymously } from 'firebase/auth';
import { doc, getDoc, setDoc, addDoc, collection, updateDoc } from 'firebase/firestore';
import { useGraph } from './hooks/useGraph';
import Toolbar from './components/Toolbar';
import GraphToast from './components/GraphToast';
import Canvas from './components/Canvas';
import Inspector from './components/Inspector';
import ShareModal from './components/ShareModal';
import CategoryManager from './components/CategoryManager';
import NodeSearchModal from './components/NodeSearchModal';
import { createPresetNode, importShaderGraphFile } from './data/unityNodes';
import { blendTreeLabel, importBlenderGraphFile, parseBlenderGraph } from './data/blenderNodes';
import BlendTreeDialog from './components/BlendTreeDialog';

import { NODE_WIDTH, nodeHeight } from './data/nodeLayout';

import { clampScale } from './data/canvasZoom';
import { downloadGraphBackup, importGraphBackup } from './data/graphBackup';

let pendingSignIn;
function ensureGraphUser() {
  if (!pendingSignIn) {
    pendingSignIn = auth.authStateReady()
      .then(async () => auth.currentUser || (await signInAnonymously(auth)).user)
      .finally(() => { pendingSignIn = null; });
  }
  return pendingSignIn;
}

function saveErrorMessage(error) {
  switch (error.code) {
    case 'permission-denied':
      return 'Firestore が保存を拒否しました。保存先プロジェクトのセキュリティルールと、このグラフの編集権限を確認してください。';
    case 'auth/operation-not-allowed':
      return 'Firebase で匿名ログインが無効なため保存できません。';
    case 'auth/network-request-failed':
    case 'unavailable':
      return '保存先に接続できません。ネットワーク接続を確認して再試行してください。';
    default:
      return error.code ? `グラフを保存できませんでした（${error.code}）。` : 'グラフを保存できませんでした。';
  }
}

const NODE_MARGIN = 20;

const isOverlapping = (a, b) => {
  const ax1 = a.x - NODE_MARGIN;
  const ay1 = a.y - NODE_MARGIN;
  const ax2 = a.x + NODE_WIDTH + NODE_MARGIN;
  const ay2 = a.y + nodeHeight(a) + NODE_MARGIN;

  const bx1 = b.x - NODE_MARGIN;
  const by1 = b.y - NODE_MARGIN;
  const bx2 = b.x + NODE_WIDTH + NODE_MARGIN;
  const by2 = b.y + nodeHeight(b) + NODE_MARGIN;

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
  const viewport = useRef(null);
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
  const [blendWorkspace, setBlendWorkspace] = useState(null);
  const [saving, setSaving] = useState(false);
  const [saveFailure, setSaveFailure] = useState(null);
  const [notice, setNotice] = useState(null);
  const dismissNotice = useCallback(() => setNotice(null), []);
  const modalOpen = Boolean(blendProject || showCategoryManager || showShare);
  const [categories, setCategories] = useState({
    input: '#3b82f6',
    math: '#d97706',
    effect: '#6366f1',
    master: '#10b981'
  });

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, setUser);
    const ready = ensureGraphUser().catch((error) => {
      console.error('Firebase sign-in failed:', error);
    });

    const params = new URLSearchParams(window.location.search);
    const id = params.get('id');
    const editParam = params.get('edit');
    setForceViewOnly(editParam === 'false');
    if (id) {
      setGraphId(id);
      ready.then(() => getDoc(doc(db, 'graphs', id))).then(snap => {
        if (snap.exists()) {
          const data = snap.data();
          graph.replaceGraph(data.nodes, data.links);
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
    return unsubscribe;
  }, []);

  useEffect(() => {
    const surface = viewport.current;
    const visible = window.visualViewport;
    if (!surface || !visible || modalOpen) return;

    const syncViewport = () => {
      surface.dataset.narrow = String(visible.width < 768);
      surface.style.width = `${visible.width}px`;
      surface.style.height = `${visible.height}px`;
      surface.style.left = `${visible.offsetLeft}px`;
      surface.style.top = `${visible.offsetTop}px`;
    };
    syncViewport();
    visible.addEventListener('resize', syncViewport);
    visible.addEventListener('scroll', syncViewport);
    return () => {
      visible.removeEventListener('resize', syncViewport);
      visible.removeEventListener('scroll', syncViewport);
    };
  }, [isLoading, modalOpen]);

  const fitToNodes = (nodes) => {
    const canvas = document.getElementById('graph-canvas');
    if (!canvas || !nodes?.length) return;
    const { width, height } = canvas.getBoundingClientRect();
    if (!width || !height) return;

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (const node of nodes) {
      minX = Math.min(minX, node.x);
      minY = Math.min(minY, node.y);
      maxX = Math.max(maxX, node.x + NODE_WIDTH);
      maxY = Math.max(maxY, node.y + nodeHeight(node));
    }
    const padding = Math.min(40, width / 8, height / 8);
    const scale = clampScale(Math.min(
      (width - padding * 2) / (maxX - minX),
      (height - padding * 2) / (maxY - minY)
    ));
    setCanvasScale(scale);
    setCanvasOffset({
      x: width / 2 - scale * (minX + maxX) / 2,
      y: height / 2 - scale * (minY + maxY) / 2
    });
  };

  const fitToNode = (node) => {
    if (node) fitToNodes([node]);
  };

  const handleSave = async () => {
    if (isViewOnly || saving || importing) return;
    setSaving(true);
    setSaveFailure(null);
    dismissNotice();
    const snapshot = { nodes: graph.nodes, links: graph.links, title, categories, presetType };

    try {
      const currentUser = await ensureGraphUser();
      if (graphId) {
        const graphRef = doc(db, 'graphs', graphId);
        const latestSnap = await getDoc(graphRef);
        if (!latestSnap.exists()) {
          setSaveFailure({ message: '保存先のグラフが見つかりません。', graph: snapshot });
          return;
        }

        const latest = latestSnap.data();
        const latestOwnerId = latest.ownerId || null;
        const latestAllowEdit = latest.allowEdit ?? true;
        const isOwnerNow = latestOwnerId === currentUser.uid;
        const canEditNow = isOwnerNow || latestAllowEdit;

        if (!canEditNow || forceViewOnly) {
          setSaveFailure({ message: 'このグラフを編集する権限がありません。', graph: snapshot });
          return;
        }

        const data = {
          ...snapshot,
          // 共有設定はオーナーだけが変更できる
          ...(isOwnerNow && { allowEdit }),
          updatedAt: Date.now()
        };

        await updateDoc(graphRef, data);
      } else {
        const data = {
          ...snapshot,
          allowEdit,
          ownerId: currentUser.uid,
          updatedAt: Date.now()
        };

        const ref = await addDoc(collection(db, 'graphs'), data);
        setGraphId(ref.id);
        setOwnerId(currentUser.uid);
        if (blendWorkspace) syncGraphUrl(ref.id);
        else window.history.pushState({}, '', `?id=${ref.id}`);
      }
      setNotice({
        kind: 'success',
        title: 'グラフを保存しました',
        detail: snapshot.title.trim() || '名称未設定のグラフ'
      });
    } catch (error) {
      console.error('Error saving graph:', error);
      setSaveFailure({ message: saveErrorMessage(error), graph: snapshot });
    } finally {
      setSaving(false);
    }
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

  const updatePort = (nodeId, type, index, changes) => {
    if (isViewOnly) return;
    graph.setNodes((nodes) => nodes.map((node) => {
      if (node.id !== nodeId) return node;
      const ports = [...node[type]];
      if (!ports[index]) return node;
      ports[index] = { ...ports[index], ...changes };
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

    graph.editGraph(({ nodes, links }) => ({
      nodes: nodes.map((node) => node.id !== nodeId ? node : {
        ...node,
        [type]: node[type].filter((_, portIndex) => portIndex !== index)
      }),
      links: links.filter((link) => type === 'inputs'
        ? !(link.toNode === nodeId && link.toPort === removedPort.id)
        : !(link.fromNode === nodeId && link.fromPort === removedPort.id))
    }));
  };

  const syncGraphUrl = (id) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set('id', id);
    else url.searchParams.delete('id');
    url.searchParams.delete('focusNode');
    window.history.replaceState(null, '', url);
  };

  const showGraph = (data, draft) => {
    setSaveFailure(null);
    graph.replaceGraph(data.nodes, data.links, draft?.history);
    graph.setSelectedNodeId(draft?.selectedNodeId ?? null);
    graph.setSelectedLinkId(null);
    graph.setDraggingNodeId(null);
    graph.setActiveLink(null);
    setPresetType(data.presetType || 'unity');
    if (draft) {
      setCanvasScale(draft.canvasScale);
      setCanvasOffset(draft.canvasOffset);
    } else {
      fitToNodes(data.nodes);
    }
    setTitle(data.title ?? "名称未設定のシェーダー");
    setGraphId(draft?.graphId ?? null);
    setOwnerId(draft?.ownerId ?? user?.uid ?? null);
    setAllowEdit(draft?.allowEdit ?? true);
    syncGraphUrl(draft?.graphId);
  };

  const handleImportGraph = async (file) => {
    if (saving || importing || isViewOnly) return;
    setImporting(true);
    dismissNotice();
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
        const trees = graphs.map((tree) => ({
          data: parseBlenderGraph(tree),
          label: blendTreeLabel(tree)
        }));
        setBlendProject({ name: file.name, trees });
        return;
      }

      const readGraph = /\.shadergraph-web\.json$/i.test(file.name) ? importGraphBackup
        : /\.json$/i.test(file.name) ? importBlenderGraphFile : importShaderGraphFile;
      const imported = await readGraph(file);
      setBlendWorkspace(null);
      showGraph(imported);
      if (imported.categories && typeof imported.categories === 'object' && !Array.isArray(imported.categories)) {
        setCategories(imported.categories);
      }
      setNotice({
        kind: 'success',
        title: 'グラフを読み込みました',
        detail: `${imported.title || file.name} · ${imported.nodes.length} ノード · ${imported.links.length} 接続`
      });
    } catch (error) {
      setNotice({
        kind: 'error',
        title: '読み込みに失敗しました',
        detail: error.message
      });
    } finally {
      setImporting(false);
    }
  };

  const handleOpenBlendWorkspace = (trees) => {
    if (!blendProject || !trees.length) return;
    setBlendWorkspace({ name: blendProject.name, trees, activeIndex: 0 });
    setBlendProject(null);
    showGraph(trees[0].data);
    setNotice({
      kind: 'success',
      title: `${trees.length} 件のノードツリーを読み込みました`,
      detail: blendProject.name
    });
  };

  const handleSwitchBlendTree = (index) => {
    if (!blendWorkspace || isViewOnly || saving || importing || index === blendWorkspace.activeIndex) return;
    const next = blendWorkspace.trees[index];
    if (!next) return;

    const trees = [...blendWorkspace.trees];
    const current = trees[blendWorkspace.activeIndex];
    trees[blendWorkspace.activeIndex] = {
      ...current,
      data: { nodes: graph.nodes, links: graph.links, title, presetType },
      draft: {
        graphId, ownerId, allowEdit, canvasScale, canvasOffset, selectedNodeId: graph.selectedNodeId,
        history: graph.history
      }
    };
    setBlendWorkspace({ ...blendWorkspace, trees, activeIndex: index });
    showGraph(next.data, next.draft);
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
    canvasEl.focus({ preventScroll: true });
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
    requestAnimationFrame(() => canvasEl.focus({ preventScroll: true }));
  };

  if (isLoading) {
    return <div className="h-screen w-screen bg-[#2b2b2b] flex items-center justify-center text-white">Loading...</div>;
  }

  return (
    <div ref={viewport} className="group absolute inset-0 flex h-full w-full flex-col overflow-hidden text-[#e0e0e0] md:flex-row data-[narrow=true]:flex-col">
      <div className="relative isolate flex min-h-0 min-w-0 flex-1">
        <Toolbar
          title={title} setTitle={setTitle}
          onAdd={handleAddNodeAtCenter} onSave={handleSave}
          onShare={() => {
            if (graphId) setShowShare(true);
            else alert('共有するツリーを先に保存してください。');
          }}
          isViewOnly={isViewOnly}
          onCategoriesClick={() => setShowCategoryManager(true)}
          presetType={presetType}
          onPresetTypeChange={setPresetType}
          onImport={handleImportGraph}
          importing={importing}
          saving={saving}
          saveFailure={saveFailure}
          onDownloadBackup={() => downloadGraphBackup(saveFailure.graph)}
          blendWorkspace={window.self === window.top ? blendWorkspace : null}
          onBlendTreeChange={handleSwitchBlendTree}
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
      </div>
      <Inspector
        key={graph.selectedNodeId}
        selectedNode={graph.nodes.find(n => n.id === graph.selectedNodeId)}
        links={graph.links}
        updateNode={graph.updateNode} deleteNode={graph.deleteNode}
        updatePort={updatePort}
        addPort={addPort}
        removePort={removePort}
        isViewOnly={isViewOnly} onClose={() => graph.setSelectedNodeId(null)}
        categories={categories}
        onOpenCategories={() => setShowCategoryManager(true)}
      />
      {blendProject && (
        <BlendTreeDialog
          project={blendProject}
          onSelect={handleOpenBlendWorkspace}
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
      {notice && <GraphToast notice={notice} onDismiss={dismissNotice} />}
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