export function isBlenderColorPort(port) {
  return port.valueType === 'NodeSocketColor' && port.defaultValue?.length === 4
    && Array.isArray(port.defaultValue) && port.defaultValue.every(Number.isFinite);
}

const clamp = (value) => Math.max(0, Math.min(1, value));

// Blender sockets store scene-linear RGB, while browser hex colors use sRGB.
export function blenderColorToHex([r, g, b]) {
  const rgb = [r, g, b].map((component) => {
    const linear = clamp(component);
    const srgb = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
    return Math.round(srgb * 255).toString(16).padStart(2, '0');
  });
  return '#' + rgb.join('');
}

export function hexToBlenderColor(hex, alpha) {
  const rgb = [1, 3, 5].map((offset) => {
    const srgb = Number.parseInt(hex.slice(offset, offset + 2), 16) / 255;
    return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4;
  });
  return [...rgb, alpha];
}
