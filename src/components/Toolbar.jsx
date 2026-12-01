import React from "react";
import {Plus,Save,Share2,Eye,Tags,Upload} from "lucide-react";

const Toolbar = ({ title,setTitle,onAdd,onSave,onShare,isViewOnly,onCategoriesClick,presetType,onPresetTypeChange,onImport,importing }) => {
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
              <select 
                value={presetType}
                onChange={(e) => onPresetTypeChange(e.target.value)}
                className="bg-[#3d3d3d] text-white text-xs px-2 py-1 rounded border border-[#555] hover:border-[#888] transition"
                title="Select node preset type"
              >
                <option value="normal">Normal</option>
                <option value="unity">Unity</option>
                <optgroup label="Blender">
                  <option value="blender-shader">Blender シェーダー</option>
                  <option value="blender-geometry">Blender ジオメトリ</option>
                  <option value="blender-compositor">Blender コンポジット</option>
                </optgroup>
              </select>
            )}
            <div className="hidden h-6 w-px bg-[#444] mx-1 lg:block" />
            {!isViewOnly && (
              <input
                type="file"
                accept=".shadergraph,.blend,.json"
                disabled={importing}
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
                disabled={importing}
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
                <button onClick={onSave} className="p-1.5 hover:bg-green-600 rounded transition-colors" title="Save">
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
        </div>
    );
};

export default Toolbar;