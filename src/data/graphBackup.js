const FORMAT = 'shadergraph-web-backup';

export function downloadGraphBackup(graph) {
  const file = new Blob([JSON.stringify({ format: FORMAT, version: 1, graph }, null, 2)], {
    type: 'application/json'
  });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${graph.title.trim().replace(/[<>:"/\\|?*]+/g, '_') || 'graph'}.shadergraph-web.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

export async function importGraphBackup(file) {
  const backup = JSON.parse((await file.text()).replace(/^\uFEFF/, ''));
  const graph = backup?.graph;
  const validPorts = (ports) => Array.isArray(ports)
    && ports.every((port) => typeof port?.id === 'string' && typeof port.name === 'string');
  if (backup?.format !== FORMAT || backup.version !== 1
    || typeof graph?.title !== 'string' || typeof graph.presetType !== 'string'
    || !Array.isArray(graph.nodes) || !Array.isArray(graph.links)
    || !graph.nodes.every((node) => typeof node?.id === 'string' && typeof node.title === 'string'
      && Number.isFinite(node.x) && Number.isFinite(node.y)
      && validPorts(node.inputs) && validPorts(node.outputs))
    || !graph.links.every((link) => link && ['fromNode', 'fromPort', 'toNode', 'toPort']
      .every((key) => typeof link[key] === 'string'))) {
    throw new Error('グラフのバックアップファイルの形式が不正です。');
  }
  return graph;
}
