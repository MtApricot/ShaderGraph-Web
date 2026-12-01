import React, { useEffect, useRef, useState } from 'react';

const treeLabels = {
  ShaderNodeTree: 'シェーダー',
  GeometryNodeTree: 'ジオメトリ',
  CompositorNodeTree: 'コンポジット'
};

export default function BlendTreeDialog({ project, onSelect, onClose }) {
  const dialog = useRef(null);
  const [index, setIndex] = useState('0');

  useEffect(() => {
    const element = dialog.current;
    const blockMovement = (event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    const movementEvents = ['wheel', 'touchmove', 'gesturestart', 'gesturechange', 'gestureend'];
    element.showModal();
    movementEvents.forEach((type) =>
      document.addEventListener(type, blockMovement, { capture: true, passive: false }));
    return () => {
      movementEvents.forEach((type) => document.removeEventListener(type, blockMovement, true));
      element.close();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby="blend-tree-title"
      onCancel={onClose}
      className="fixed inset-0 m-auto w-[min(32rem,calc(100%-2rem))] touch-none overflow-clip rounded-lg border border-[#555] bg-[#2d2d2d] p-0 text-white backdrop:bg-black/60"
    >
      <form
        className="flex min-w-0 flex-col gap-3 p-4 [@media(max-height:220px)]:gap-1.5 [@media(max-height:220px)]:p-2"
        onSubmit={(event) => {
          event.preventDefault();
          onSelect(project.graphs[Number(index)]);
        }}
      >
        <div className="min-w-0">
          <h2 id="blend-tree-title" className="mb-1 font-semibold">読み込むノードツリー</h2>
          <p className="mb-2 truncate text-sm text-[#bbb] [@media(max-height:220px)]:mb-1" title={project.name}>{project.name}</p>
          <label className="sr-only" htmlFor="blend-tree-select">ノードツリー</label>
          <select
            id="blend-tree-select"
            value={index}
            onChange={(event) => setIndex(event.target.value)}
            className="w-full min-w-0 truncate rounded border border-[#666] bg-[#222] p-2 text-sm"
          >
            {project.graphs.map((tree, i) => (
              <option key={i} value={i}>
                {treeLabels[tree.treeType]} · {tree.label || tree.title}（{tree.nodes.length} ノード）
              </option>
            ))}
          </select>
        </div>
        <div className="flex shrink-0 flex-wrap justify-end gap-2 text-sm">
          <button type="button" onClick={onClose} className="rounded px-3 py-2 hover:bg-[#444]">
            キャンセル
          </button>
          <button type="submit" className="rounded bg-blue-700 px-3 py-2 hover:bg-blue-600">
            読み込む
          </button>
        </div>
      </form>
    </dialog>
  );
}
