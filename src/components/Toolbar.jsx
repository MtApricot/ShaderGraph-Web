import React from "react";
import {Plus,Save,Share2,Eye,Tags,Upload} from "lucide-react";
import ToolbarMenu from './ToolbarMenu';

const presetOptions = [
    { value: 'normal', label: 'Normal' },
    { value: 'unity', label: 'Unity' },
    { value: 'blender-shader', label: 'Blender シェーダー' },
    { value: 'blender-geometry', label: 'Blender ジオメトリ' },
    { value: 'blender-compositor', label: 'Blender コンポジット' }
];

const Toolbar = ({ title,setTitle,onAdd,onSave,onShare,isViewOnly,onCategoriesClick,presetType,onPresetTypeChange,onImport,importing,saving,saveFailure,onDownloadBackup,blendWorkspace,onBlendTreeChange }) => {
    return (
        <div className="absolute top-2 left-2 z-[2100] flex max-w-[calc(100%-1rem)] flex-wrap items-center gap-1.5 sm:top-4 sm:left-4 sm:max-w-[calc(100%-2rem)] bg-[#252525] p-2 rounded-lg border border-[#444] shadow-2xl">
            <input
                value={title}
                onChange={(e) => !isViewOnly && setTitle(e.target.value)}
                disabled={isViewOnly}
                className="bg-transparent border-none focus:ring-0 font-bold px-2 w-32 min-w-0 max-w-full sm:w-48 text-sm outline-none text-white"
                placeholder="グラフ名"
            />
            <div className="hidden h-6 w-px bg-[#444] mx-1 lg:block" />
            
            {!isViewOnly && (
              <ToolbarMenu
                label="ノードプリセット"
                options={presetOptions}
                value={presetType}
                onChange={onPresetTypeChange}
                className="w-40"
              />
            )}
            <div className="hidden h-6 w-px bg-[#444] mx-1 lg:block" />
            {!isViewOnly && (
              <input
                type="file"
                accept=".shadergraph,.blend,.json"
                disabled={importing || saving}
                onChange={(e) => {
                  if (e.target.files?.[0]) {
                    onImport(e.target.files[0]);
                    e.target.value = ''; // ファイル選択をリセット
                  }
                }}
                className="hidden"
                id="shadergraph-import-input"
              />
            )}
            {!isViewOnly && (
              <button 
                onClick={() => document.getElementById('shadergraph-import-input')?.click()}
                className="p-1.5 hover:bg-orange-600 rounded transition-colors disabled:opacity-50"
                disabled={importing || saving}
                title={importing ? "読み込み中…" : "Unity (.shadergraph)・Blender (.blend / .blender.json) を読み込む"}
              >
                <Upload size={18} />
              </button>
            )}
            {importing && <span role="status" className="text-xs">読み込み中…</span>}
            <div className="hidden h-6 w-px bg-[#444] mx-1 lg:block" />
            {!isViewOnly && (
                <>
                <button onClick={onAdd} className="p-1.5 hover:bg-[#3b82f6] rounded transition-colors" title="Add Node">
                    <Plus size={18} />
                </button>
                <button onClick={onSave} disabled={saving || importing} className="p-1.5 hover:bg-green-600 rounded transition-colors disabled:opacity-50" title="Save">
                    <Save size={18} />
                </button>
                <button onClick={onCategoriesClick} className="p-1.5 hover:bg-amber-600 rounded transition-colors" title="Manage Categories">
                    <Tags size={18} />
                </button>
                </>
             )}
            <button onClick={onShare} className="p-1.5 hover:bg-purple-600 rounded transition-colors" title="Share">
                <Share2 size={18} />
            </button>
            {isViewOnly && (
                <div className="flex items-center gap-1 text-xs text-yellow-500 font-medium px-2 bg-yellow-950/30 rounded border border-yellow-800 ml-2">
                    <Eye size={14} />
                    View Only
                </div>
            )}
            {!isViewOnly && blendWorkspace?.trees.length > 1 && (
              <div className="flex min-w-0 basis-full items-center gap-2 border-t border-[#444] pt-1.5 text-xs">
                <span className="shrink-0 text-[#ccc]" title={blendWorkspace.name}>ノードツリー</span>
                <ToolbarMenu
                  label="読み込んだノードツリー"
                  value={blendWorkspace.activeIndex}
                  options={blendWorkspace.trees.map((tree, index) => ({ value: index, label: tree.label }))}
                  onChange={onBlendTreeChange}
                  disabled={importing || saving}
                  className="flex-1"
                />
              </div>
            )}
            {saveFailure && !isViewOnly && (
              <div role="alert" className="flex min-w-0 basis-full flex-wrap items-center gap-2 border-t border-[#444] pt-2 text-xs text-amber-200">
                <span className="min-w-0 flex-1">{saveFailure.message}</span>
                <button type="button" onClick={onDownloadBackup}
                  className="rounded border border-[#666] px-2 py-1 text-white hover:bg-[#444]">
                  バックアップを保存
                </button>
              </div>
            )}
        </div>
    );
};

export default Toolbar;