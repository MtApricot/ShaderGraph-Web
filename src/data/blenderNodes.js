const TREE_PRESETS = new Map([
  ['ShaderNodeTree', 'blender-shader'],
  ['GeometryNodeTree', 'blender-geometry'],
  ['CompositorNodeTree', 'blender-compositor']
]);

function preset(name, category, subCategory, inputs, outputs) {
  const ports = (names) => names.map((name) => ({ name }));
  return { name, category, subCategory, inputs: ports(inputs), outputs: ports(outputs) };
}

export const BLENDER_PRESET_NODES = {
  'blender-shader': [
    preset('Principled BSDF', 'Artistic', 'Shader', ['Base Color', 'Metallic', 'Roughness', 'IOR', 'Alpha', 'Normal'], ['BSDF']),
    preset('Diffuse BSDF', 'Artistic', 'Shader', ['Color', 'Roughness', 'Normal'], ['BSDF']),
    preset('Mix Shader', 'Artistic', 'Shader', ['Fac', 'Shader', 'Shader'], ['Shader']),
    preset('Image Texture', 'Input', 'Texture', ['Vector'], ['Color', 'Alpha']),
    preset('Texture Coordinate', 'Input', 'Input', [], ['Generated', 'Normal', 'UV', 'Object', 'Camera', 'Window', 'Reflection']),
    preset('Noise Texture', 'Procedural', 'Texture', ['Vector', 'Scale', 'Detail', 'Roughness', 'Lacunarity', 'Distortion'], ['Fac', 'Color']),
    preset('Color Ramp', 'Channel', 'Converter', ['Fac'], ['Color', 'Alpha']),
    preset('Material Output', 'Utility', 'Output', ['Surface', 'Volume', 'Displacement', 'Thickness'], [])
  ],
  'blender-geometry': [
    preset('Group Input', 'Input', 'Group', [], ['Geometry']),
    preset('Group Output', 'Utility', 'Group', ['Geometry'], []),
    preset('Cube', 'Procedural', 'Mesh Primitives', ['Size', 'Vertices X', 'Vertices Y', 'Vertices Z'], ['Mesh', 'UV Map']),
    preset('Transform Geometry', 'Utility', 'Geometry', ['Geometry', 'Translation', 'Rotation', 'Scale'], ['Geometry']),
    {
      ...preset('Join Geometry', 'Utility', 'Geometry', [], ['Geometry']),
      inputs: [{ name: 'Geometry', multiInput: true }]
    },
    preset('Set Position', 'Utility', 'Geometry', ['Geometry', 'Selection', 'Position', 'Offset'], ['Geometry']),
    preset('Instance on Points', 'Procedural', 'Instances', ['Points', 'Selection', 'Instance', 'Pick Instance', 'Instance Index', 'Rotation', 'Scale'], ['Instances']),
    preset('Realize Instances', 'Utility', 'Instances', ['Geometry', 'Selection', 'Realize All', 'Depth'], ['Geometry'])
  ],
  'blender-compositor': [
    preset('Render Layers', 'Input', 'Input', [], ['Image', 'Alpha']),
    preset('Image', 'Input', 'Input', [], ['Image', 'Alpha']),
    preset('Blur', 'Artistic', 'Filter', ['Image', 'Size'], ['Image']),
    preset('Glare', 'Artistic', 'Filter', ['Image', 'Threshold', 'Strength'], ['Image', 'Glare']),
    preset('Alpha Over', 'Channel', 'Color', ['Factor', 'Background', 'Foreground'], ['Image']),
    preset('Group Output', 'Utility', 'Output', ['Image'], []),
    preset('Composite', 'Utility', 'Output', ['Image', 'Alpha', 'Z'], []),
    preset('Viewer', 'Utility', 'Output', ['Image'], [])
  ]
};

const isText = (value) => typeof value === 'string' && value.length > 0;

export async function importBlenderGraphFile(file) {
  return parseBlenderGraph(JSON.parse((await file.text()).replace(/^\uFEFF/, '')),
    file.name.replace(/(?:\.blender)?\.json$/i, ''));
}

export function parseBlenderGraph(data, fallbackTitle = 'Blender') {
  if (data?.format !== 'shadergraph-web-blender' || data.version !== 1) {
    throw new Error('Blender から書き出した ShaderGraph-Web 形式の JSON を選択してください。');
  }

  const presetType = TREE_PRESETS.get(data.treeType);
  if (!presetType || !Array.isArray(data.nodes) || !Array.isArray(data.links)) {
    throw new Error('対応する Blender ノードツリーが見つかりません。');
  }

  const invalidGraph = () => new Error('Blender JSON のノード、ポート、接続のデータが不正です。');
  const nodePorts = new Map();
  const readPorts = (ports, ids) => {
    if (!Array.isArray(ports)) throw invalidGraph();
    return ports.map((port) => {
      if (!isText(port?.id) || typeof port.name !== 'string' || ids.has(port.id)) throw invalidGraph();
      ids.add(port.id);
      return {
        id: port.id,
        name: port.name,
        valueType: isText(port.valueType) ? port.valueType : null,
        multiInput: port.multiInput === true
      };
    });
  };

  const nodes = data.nodes.map((node) => {
    if (!isText(node?.id) || nodePorts.has(node.id) || !isText(node.title)
      || !Number.isFinite(node.x) || !Number.isFinite(node.y)) throw invalidGraph();
    const inputs = new Set();
    const outputs = new Set();
    nodePorts.set(node.id, { inputs, outputs });
    return {
      id: node.id,
      title: node.title,
      x: node.x * 1.6,
      y: -node.y * 1.6,
      cat: 'effect',
      color: '#6366f1',
      presetType,
      blenderType: isText(node.type) ? node.type : null,
      inputs: readPorts(node.inputs, inputs),
      outputs: readPorts(node.outputs, outputs)
    };
  });

  const links = data.links.map((link, index) => {
    if (!nodePorts.get(link?.fromNode)?.outputs.has(link.fromPort)
      || !nodePorts.get(link?.toNode)?.inputs.has(link.toPort)) throw invalidGraph();
    const { fromNode, fromPort, toNode, toPort } = link;
    return { id: `blender-link-${index}`, fromNode, fromPort, toNode, toPort };
  });

  return {
    nodes,
    links,
    presetType,
    title: isText(data.title) ? data.title : fallbackTitle
  };
}
