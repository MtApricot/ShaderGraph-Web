import assert from 'node:assert/strict';
import { BLENDER_PRESET_NODES, importBlenderGraphFile } from '../src/data/blenderNodes.js';
import { createPresetNode } from '../src/data/unityNodes.js';

const input = { id: 'inputs0', name: 'Input', valueType: 'NodeSocketFloat', multiInput: true };
const output = { id: 'outputs0', name: 'Value', valueType: 'NodeSocketFloat' };
const link = { fromNode: 'n0', fromPort: output.id, toNode: 'n2', toPort: input.id };
const sample = {
  format: 'shadergraph-web-blender',
  version: 1,
  title: '検証用ツリー',
  nodes: [
    { id: 'n0', title: 'Source A', x: -10, y: 20, inputs: [], outputs: [output] },
    { id: 'n1', title: 'Source B', x: -10, y: -20, inputs: [], outputs: [output] },
    { id: 'n2', title: 'Destination', x: 200, y: 0, inputs: [input], outputs: [] }
  ],
  links: [link, { ...link, fromNode: 'n1' }]
};

function read(data) {
  return importBlenderGraphFile({
    name: 'sample.blender.json',
    text: async () => JSON.stringify(data)
  });
}

for (const [treeType, presetType] of [
  ['ShaderNodeTree', 'blender-shader'],
  ['GeometryNodeTree', 'blender-geometry'],
  ['CompositorNodeTree', 'blender-compositor']
]) {
  const graph = await read({ ...sample, treeType });
  assert.equal(graph.presetType, presetType);
  assert.equal(graph.title, sample.title);
  assert.equal(graph.nodes[0].x, -16);
  assert.equal(graph.nodes[0].y, -32);
  assert.deepEqual(graph.nodes[2].inputs[0], input);
  assert.deepEqual(graph.links.map(({ id, ...ports }) => ports), sample.links);
  assert.equal(new Set(graph.links.map(({ id }) => id)).size, 2);
  assert.equal(createPresetNode(BLENDER_PRESET_NODES[presetType][0], 0, 0, presetType).presetType, presetType);
}

const geometry = { ...sample, treeType: 'GeometryNodeTree' };
await assert.rejects(read({ ...geometry, version: 2 }), /形式/);
await assert.rejects(read({ ...geometry, treeType: 'UnsupportedTree' }), /ノードツリー/);
await assert.rejects(read({ ...geometry, links: [{ ...link, toPort: 'missing' }] }), /不正/);
await assert.rejects(read({ ...geometry, nodes: [sample.nodes[0], sample.nodes[0]] }), /不正/);
console.log('Blender graph import checks passed');

const settings = [
  { id: 'noise_dimensions', name: 'Dimensions', value: '4D' },
  { id: 'normalize', name: 'Normalize', value: false }
];
const values = [7.25, 0, false, [0.1, 0.2, 0.3, 1], '', 12];
const noise = {
  id: 'noise', type: 'ShaderNodeTexNoise', title: 'Custom Label',
  colorTag: 'TEXTURE', x: 0, y: 10, settings, outputs: [],
  inputs: values.map((defaultValue, index) => ({ id: `in${index}`, name: `Input ${index}`, defaultValue }))
};
const cases = [
  ['ShaderNodeTree', noise, '#79461d'],
  ['GeometryNodeTree', { ...noise, colorTag: 'GEOMETRY' }, '#1d725e'],
  ['CompositorNodeTree', { ...noise, colorTag: 'FILTER' }, '#412b51'],
  ['ShaderNodeTree', { ...noise, colorTag: undefined }, '#79461d']
];
for (const [treeType, node, color] of cases) {
  const graph = await read({ ...sample, treeType, nodes: [node], links: [] });
  const [imported] = graph.nodes;
  assert.equal(imported.color, color);
  assert.deepEqual(imported.settings, settings);
  assert.deepEqual(imported.inputs.map((port) => port.defaultValue), values);
  assert.deepEqual(JSON.parse(JSON.stringify(imported)), imported);
}
for (const presetType of ['blender-shader', 'blender-geometry']) {
  const definition = BLENDER_PRESET_NODES[presetType].find(({ name }) => name === 'Noise Texture');
  const preset = createPresetNode(definition, 0, 0, presetType);
  assert.equal(preset.color, '#79461d');
  assert.equal(preset.inputs.find(({ name }) => name === 'Distortion').defaultValue, 0);
}
console.log('Blender node values and theme colors passed');
