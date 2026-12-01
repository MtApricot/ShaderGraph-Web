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
    dialog.current.showModal();
  }, []);

  return (
    <dialog
      ref={dialog}
      onCancel={onClose}
      className="w-[min(32rem,90vw)] rounded-lg border border-[#555] bg-[#2d2d2d] p-5 text-white backdrop:bg-black/60"
    >
      <form onSubmit={(event) => {
        event.preventDefault();
        onSelect(project.graphs[Number(index)]);
      }}>
        <h2 className="mb-1 font-semibold">読み込むノードツリー</h2>
        <p className="mb-4 break-all text-sm text-[#bbb]">{project.name}</p>
        <label className="sr-only" htmlFor="blend-tree-select">ノードツリー</label>
        <select
          id="blend-tree-select"
          value={index}
          onChange={(event) => setIndex(event.target.value)}
          className="w-full rounded border border-[#666] bg-[#222] p-2 text-sm"
        >
          {project.graphs.map((tree, i) => (
            <option key={i} value={i}>
              {treeLabels[tree.treeType]} · {tree.label || tree.title}（{tree.nodes.length} ノード）
            </option>
          ))}
        </select>
        <div className="mt-5 flex justify-end gap-2 text-sm">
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
