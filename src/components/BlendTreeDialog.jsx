import React, { useState } from 'react';
import Modal from './Modal';

export default function BlendTreeDialog({ project, onSelect, onClose }) {
  const [selected, setSelected] = useState(() => new Set(project.trees.map((_, index) => index)));
  const allSelected = selected.size === project.trees.length;

  const toggleTree = (index) => {
    setSelected((previous) => {
      const next = new Set(previous);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  return (
    <Modal titleId="blend-tree-title" onClose={onClose}>
      <form
        className="flex min-h-0 min-w-0 flex-col gap-3 p-4 group-data-[compact=true]/modal:gap-1 group-data-[compact=true]/modal:p-2 [@media(max-height:240px)]:gap-1 [@media(max-height:240px)]:p-2"
        onSubmit={(event) => {
          event.preventDefault();
          if (selected.size) onSelect(project.trees.filter((_, index) => selected.has(index)));
        }}
      >
        <div className="min-w-0 shrink-0">
          <h2 id="blend-tree-title" className="font-semibold">読み込むノードツリー</h2>
          <p className="truncate text-xs text-[#bbb] group-data-[compact=true]/modal:hidden [@media(max-height:240px)]:hidden" title={project.name}>{project.name}</p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-x-2 text-xs">
          <span aria-live="polite" className="text-[#bbb]">{selected.size} / {project.trees.length} 件選択</span>
          <button type="button" className="rounded px-2 py-1 text-blue-200 hover:bg-[#3a3a3a]"
            onClick={() => setSelected(new Set(allSelected ? [] : project.trees.map((_, index) => index)))}>
            {allSelected ? '選択をすべて解除' : 'すべて選択'}
          </button>
        </div>
        <div data-modal-scroll role="group" aria-label="読み込むツリーの一覧"
          className="min-h-0 space-y-1 overflow-y-auto overscroll-contain rounded-lg border border-[#444] bg-[#1e1e1e] p-1 [touch-action:pan-y]">
          {project.trees.map((tree, index) => (
            <label key={index} className={`flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-xs hover:bg-[#333] ${selected.has(index) ? 'bg-blue-500/10 text-blue-100' : 'text-[#ddd]'}`}>
              <input type="checkbox" checked={selected.has(index)} onChange={() => toggleTree(index)}
                className="h-4 w-4 shrink-0 accent-blue-500" />
              <span className="min-w-0 break-words">{tree.label}</span>
            </label>
          ))}
        </div>
        <div className="flex shrink-0 justify-end gap-2 text-xs sm:text-sm">
          <button type="button" onClick={onClose} className="rounded-md px-2.5 py-1.5 text-[#ddd] hover:bg-[#444]">
            キャンセル
          </button>
          <button type="submit" disabled={!selected.size}
            className="rounded-md bg-blue-700 px-2.5 py-1.5 hover:bg-blue-600 disabled:opacity-40">
            {allSelected ? 'すべて読み込む' : '選択分を読み込む'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
