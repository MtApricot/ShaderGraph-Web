export const MIN_SCALE = 0.02;
export const MAX_SCALE = 2.5;

export const clampScale = (scale) => Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale));

export function zoomOffset(offset, fromScale, toScale, anchor) {
  const ratio = toScale / fromScale;
  return {
    x: anchor.x - (anchor.x - offset.x) * ratio,
    y: anchor.y - (anchor.y - offset.y) * ratio
  };
}
