const TREE_PRESETS = new Map([
  ['ShaderNodeTree', 'blender-shader'],
  ['GeometryNodeTree', 'blender-geometry'],
  ['CompositorNodeTree', 'blender-compositor']
]);

const treeLabels = new Map([
  ['ShaderNodeTree', 'シェーダー'],
  ['GeometryNodeTree', 'ジオメトリ'],
  ['CompositorNodeTree', 'コンポジット']
]);

export function blendTreeLabel(tree) {
  return `${treeLabels.get(tree.treeType)} · ${tree.label || tree.title}（${tree.nodes.length} ノード）`;
}

// Blender 5.0.1's default dark node theme.
const NODE_COLORS = new Map(Object.entries({
  NONE: '#303030',
  INPUT: '#82354c',
  OUTPUT: '#3e232a',
  CONVERTER: '#246283',
  COLOR: '#6e6e23',
  VECTOR: '#3c3c83',
  FILTER: '#412b51',
  MATTE: '#5a3838',
  DISTORT: '#3e5a5b',
  TEXTURE: '#79461d',
  SHADER: '#2b652b',
  SCRIPT: '#203c3c',
  GEOMETRY: '#1d725e',
  ATTRIBUTE: '#1d2546',
  GROUP: '#374725',
  INTERFACE: '#1d1d1d'
}));

// Older Blender versions and older JSON exports lack a color tag.
function legacyColorTag(type) {
  if (/^NodeGroup(Input|Output)$/.test(type)) return 'INTERFACE';
  if (/NodeGroup$/.test(type)) return 'GROUP';
  if (/Node(?:Output|Composite$|Viewer$)/.test(type)) return 'OUTPUT';
  if (/^ShaderNode(?:TexCoord|Value|RGB$)/.test(type)) return 'INPUT';
  if (/^ShaderNodeTex/.test(type)) return 'TEXTURE';
  if (/^ShaderNode(?:Bsdf|MixShader|AddShader|Emission|Volume|Background|Subsurface)/.test(type)) return 'SHADER';
  if (/^GeometryNode(?:Input|ObjectInfo|CollectionInfo|SceneTime)/.test(type)
    || /^CompositorNode(?:RLayers|Image)/.test(type)) return 'INPUT';
  if (/^GeometryNode/.test(type)) return 'GEOMETRY';
  if (/^CompositorNode(?:Blur|Bilateralblur|Glare|Filter|DilateErode)/.test(type)) return 'FILTER';
  if (/^CompositorNode(?:AlphaOver|ColorBalance|HueSat|Mix)/.test(type)) return 'COLOR';
  if (/Node(?:Math|ValToRGB|MapRange|Separate|Combine)/.test(type)) return 'CONVERTER';
  return 'NONE';
}

export function blenderNodeColor(tag, type = '') {
  return NODE_COLORS.get(tag ?? legacyColorTag(type)) || NODE_COLORS.get('NONE');
}

const isScalar = (value) => typeof value === 'boolean' || typeof value === 'string' || Number.isFinite(value);
const isValue = (value) => isScalar(value)
  || (Array.isArray(value) && value.length > 0 && value.every(Number.isFinite));

function preset(name, category, subCategory, inputs, outputs, tag = subCategory.toUpperCase(), defaults = {}) {
  const ports = (names) => names.map((name) => ({
    name,
    ...(Object.hasOwn(defaults, name) && { defaultValue: defaults[name] }),
    ...(Array.isArray(defaults[name]) && defaults[name].length === 4 && { valueType: 'NodeSocketColor' })
  }));
  return { name, category, subCategory, color: blenderNodeColor(tag), inputs: ports(inputs), outputs: ports(outputs) };
}

const noiseTexture = preset(
  'Noise Texture', 'Procedural', 'Texture',
  ['Vector', 'Scale', 'Detail', 'Roughness', 'Lacunarity', 'Distortion'], ['Factor', 'Color'],
  'TEXTURE', { Scale: 5, Detail: 2, Roughness: 0.5, Lacunarity: 2, Distortion: 0 }
);

export const BLENDER_PRESET_NODES = {
  'blender-shader': [
    preset('Principled BSDF', 'Artistic', 'Shader',
      ['Base Color', 'Metallic', 'Roughness', 'IOR', 'Alpha', 'Normal'], ['BSDF'],
      'SHADER', { 'Base Color': [0.8, 0.8, 0.8, 1], Metallic: 0, Roughness: 0.5, IOR: 1.5, Alpha: 1 }),
    preset('Diffuse BSDF', 'Artistic', 'Shader', ['Color', 'Roughness', 'Normal'], ['BSDF']),
    preset('Mix Shader', 'Artistic', 'Shader', ['Fac', 'Shader', 'Shader'], ['Shader']),
    preset('Image Texture', 'Input', 'Texture', ['Vector'], ['Color', 'Alpha']),
    preset('Texture Coordinate', 'Input', 'Input', [], ['Generated', 'Normal', 'UV', 'Object', 'Camera', 'Window', 'Reflection']),
    noiseTexture,
    preset('Color Ramp', 'Channel', 'Converter', ['Fac'], ['Color', 'Alpha']),
    preset('Material Output', 'Utility', 'Output', ['Surface', 'Volume', 'Displacement', 'Thickness'], [])
  ],
  'blender-geometry': [
    noiseTexture,
    preset('Group Input', 'Input', 'Group', [], ['Geometry'], 'INTERFACE'),
    preset('Group Output', 'Utility', 'Group', ['Geometry'], [], 'INTERFACE'),
    preset('Cube', 'Procedural', 'Mesh Primitives', ['Size', 'Vertices X', 'Vertices Y', 'Vertices Z'], ['Mesh', 'UV Map'], 'GEOMETRY'),
    preset('Transform Geometry', 'Utility', 'Geometry', ['Geometry', 'Translation', 'Rotation', 'Scale'], ['Geometry']),
    {
      ...preset('Join Geometry', 'Utility', 'Geometry', [], ['Geometry']),
      inputs: [{ name: 'Geometry', multiInput: true }]
    },
    preset('Set Position', 'Utility', 'Geometry', ['Geometry', 'Selection', 'Position', 'Offset'], ['Geometry']),
    preset('Instance on Points', 'Procedural', 'Instances', ['Points', 'Selection', 'Instance', 'Pick Instance', 'Instance Index', 'Rotation', 'Scale'], ['Instances'], 'GEOMETRY'),
    preset('Realize Instances', 'Utility', 'Instances', ['Geometry', 'Selection', 'Realize All', 'Depth'], ['Geometry'], 'GEOMETRY')
  ],
  'blender-compositor': [
    preset('Render Layers', 'Input', 'Input', [], ['Image', 'Alpha']),
    preset('Image', 'Input', 'Input', [], ['Image', 'Alpha']),
    preset('Blur', 'Artistic', 'Filter', ['Image', 'Size'], ['Image']),
    preset('Glare', 'Artistic', 'Filter', ['Image', 'Threshold', 'Strength'], ['Image', 'Glare']),
    preset('Alpha Over', 'Channel', 'Color', ['Factor', 'Background', 'Foreground'], ['Image']),
    preset('Group Output', 'Utility', 'Output', ['Image'], [], 'INTERFACE'),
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
        multiInput: port.multiInput === true,
        ...(isValue(port.defaultValue) && { defaultValue: port.defaultValue })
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
      color: blenderNodeColor(node.colorTag, node.type),
      settings: Array.isArray(node.settings) ? node.settings.filter((setting) =>
        isText(setting?.id) && isText(setting.name) && isScalar(setting.value)).map(({ id, name, value }) => ({ id, name, value })) : [],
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

const valueFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 2,
  useGrouping: false
});

export function formatBlenderValue(value) {
  if (Array.isArray(value)) {
    return `(${value.map((component) => formatBlenderValue(component)).join(', ')})`;
  }
  if (typeof value === 'boolean') return value ? 'オン' : 'オフ';
  if (typeof value === 'number') {
    const formatted = valueFormatter.format(value);
    return formatted === '-0' ? '0' : formatted;
  }
  return value === '' ? '空文字列' : value;
}
