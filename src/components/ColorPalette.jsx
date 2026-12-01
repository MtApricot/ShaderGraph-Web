import React, { useState } from 'react';

const ColorPalette = ({ color, label, onColorChange, isViewOnly }) => {
  const [showPicker, setShowPicker] = useState(false);
  const [draft, setDraft] = useState(null);
  const size = 200;

  const selectColor = (hex) => {
    if (hex.toLowerCase() !== color.toLowerCase()) onColorChange(hex);
    setDraft(null);
    setShowPicker(false);
  };

  // SVG ベースの円形カラーピッカー（複数の円環で構成）
  const generateColorWheel = () => {
    const slices = [];
    const rings = 5;
    
    for (let ring = 0; ring < rings; ring++) {
      const r1 = (ring / rings) * size / 2;
      const r2 = ((ring + 1) / rings) * size / 2;
      
      for (let i = 0; i < 360; i += 6) {
        const angle1 = (i - 90) * Math.PI / 180;
        const angle2 = (i + 6 - 90) * Math.PI / 180;
        const x1 = size / 2 + r1 * Math.cos(angle1);
        const y1 = size / 2 + r1 * Math.sin(angle1);
        const x2 = size / 2 + r1 * Math.cos(angle2);
        const y2 = size / 2 + r1 * Math.sin(angle2);
        const x3 = size / 2 + r2 * Math.cos(angle2);
        const y3 = size / 2 + r2 * Math.sin(angle2);
        const x4 = size / 2 + r2 * Math.cos(angle1);
        const y4 = size / 2 + r2 * Math.sin(angle1);

        // 明度は環の深さで変わる（外側が暗い）
        const light = 50 - (ring / rings) * 30;
        const hslColor = `hsl(${i}, 100%, ${light}%)`;
        
        slices.push(
          <path
            key={`${ring}-${i}`}
            d={`M ${x1} ${y1} L ${x2} ${y2} L ${x3} ${y3} L ${x4} ${y4} Z`}
            fill={hslColor}
            stroke="none"
            onClick={() => selectColor(hslToHex(i, 100, light))}
            className="cursor-pointer hover:brightness-110 transition-all"
          />
        );
      }
    }
    return slices;
  };

  const commitHex = () => {
    const hex = draft?.trim();
    if (hex && /^#?[0-9a-f]{6}$/i.test(hex)) {
      selectColor(hex.startsWith('#') ? hex : `#${hex}`);
    } else {
      setDraft(null);
    }
  };

  return (
    <div className="space-y-2">
      <div className="flex items-center gap-2">
        {isViewOnly ? (
          <>
            <span className="h-7 w-10 rounded border border-[#555]" style={{ backgroundColor: color }} />
            <span className="font-mono text-white">{color.toUpperCase()}</span>
          </>
        ) : (
          <>
            <button
              type="button"
              aria-label={`${label} のカラーパレット`}
              aria-expanded={showPicker}
              title="カラーパレット"
              className="h-7 w-10 shrink-0 rounded border border-[#666] hover:border-white"
              style={{ backgroundColor: color }}
              onClick={() => setShowPicker((open) => !open)}
            />
            <input
              type="text"
              aria-label={`${label} の16進カラーコード`}
              value={draft ?? color.toUpperCase()}
              onChange={(event) => setDraft(event.target.value)}
              onBlur={commitHex}
              onKeyDown={(event) => {
                if (event.key === 'Enter') event.currentTarget.blur();
              }}
              className="min-w-0 flex-1 rounded border border-[#444] bg-[#2a2a2a] px-2 py-1.5 font-mono text-xs outline-none focus:border-[#3b82f6]"
            />
          </>
        )}
      </div>

      {showPicker && !isViewOnly && (
        <div className="bg-[#2a2a2a] border border-[#444] rounded p-3 space-y-2">
          <p className="text-[10px] text-[#888] uppercase font-semibold mb-2">Color Wheel</p>
          <svg viewBox={`0 0 ${size} ${size}`} width={size} className="aspect-square max-w-full rounded border border-[#333]">
            {generateColorWheel()}
          </svg>
          
          <div className="flex items-center gap-2 mt-2 pt-2 border-t border-[#333]">
            <p className="text-[10px] text-[#888] uppercase font-semibold">Quick</p>
            <div className="flex flex-wrap gap-2">
              {['#3b82f6','#ef4444','#10b981','#f59e0b','#8b5cf6','#ec4899','#06b6d4','#eab308'].map(p => (
                <button key={p} type="button" aria-label={p} onClick={() => selectColor(p)} className="w-5 h-5 rounded border border-[#555] hover:scale-110 transition-transform" style={{ backgroundColor: p }} />
              ))}
            </div>
          </div>
          <label className="flex items-center gap-2 text-[#ccc]">
            <input type="color" value={color} onChange={(event) => onColorChange(event.target.value)} />
            カスタムカラー
          </label>
        </div>
      )}
    </div>
  );
};

function hslToHex(h, s, l) {
  const c = ((1 - Math.abs(2 * l / 100 - 1)) * s) / 100;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l / 100 - c / 2;
  let r = 0, g = 0, b = 0;

  if (h >= 0 && h < 60) [r, g, b] = [c, x, 0];
  else if (h >= 60 && h < 120) [r, g, b] = [x, c, 0];
  else if (h >= 120 && h < 180) [r, g, b] = [0, c, x];
  else if (h >= 180 && h < 240) [r, g, b] = [0, x, c];
  else if (h >= 240 && h < 300) [r, g, b] = [x, 0, c];
  else if (h >= 300 && h < 360) [r, g, b] = [c, 0, x];

  r = Math.round((r + m) * 255).toString(16).padStart(2, '0');
  g = Math.round((g + m) * 255).toString(16).padStart(2, '0');
  b = Math.round((b + m) * 255).toString(16).padStart(2, '0');

  return `#${r}${g}${b}`.toUpperCase();
}

export default ColorPalette;
