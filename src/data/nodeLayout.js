export const NODE_WIDTH = 200;
const HEADER_HEIGHT = 28;
const BORDER_WIDTH = 2;
const PORT_PADDING = 8;
const PORT_HEIGHT = 24;
const PORT_GAP = 8;

export const usesStackedPorts = (node) => node.presetType?.startsWith('blender-');
export const nodeHeaderHeight = HEADER_HEIGHT;

export function nodeHeight(node) {
  const rows = usesStackedPorts(node)
    ? node.inputs.length + node.outputs.length
    : Math.max(node.inputs.length, node.outputs.length);
  return BORDER_WIDTH * 2 + HEADER_HEIGHT + PORT_PADDING * 2
    + Math.max(0, rows * (PORT_HEIGHT + PORT_GAP) - PORT_GAP);
}

export function portCenterY(node, direction, index) {
  const precedingRows = direction === 'input' && usesStackedPorts(node) ? node.outputs.length : 0;
  return BORDER_WIDTH + HEADER_HEIGHT + PORT_PADDING + PORT_HEIGHT / 2
    + (precedingRows + index) * (PORT_HEIGHT + PORT_GAP);
}
