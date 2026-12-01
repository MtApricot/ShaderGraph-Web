import fs from 'fs/promises';
import path from 'path';

const filePath = path.resolve(process.cwd(), 'SG_Wave_02.shadergraph');

const splitConcatenatedJsonObjects = (content) => {
  const objects = [];
  let depth = 0;
  let startIndex = -1;
  let inString = false;
  let isEscaped = false;

  for (let index = 0; index < content.length; index++) {
    const char = content[index];

    if (inString) {
      if (isEscaped) {
        isEscaped = false;
      } else if (char === '\\') {
        isEscaped = true;
      } else if (char === '"') {
        inString = false;
      }
      continue;
    }

    if (char === '"') {
      inString = true;
      continue;
    }

    if (char === '{') {
      if (depth === 0) {
        startIndex = index;
      }
      depth++;
      continue;
    }

    if (char === '}') {
      depth--;
      if (depth === 0 && startIndex !== -1) {
        objects.push(content.slice(startIndex, index + 1));
        startIndex = -1;
      }
    }
  }

  return objects;
};

(async () => {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const chunks = splitConcatenatedJsonObjects(raw);
    console.log('chunks:', chunks.length);

    const parsed = chunks.map((c, i) => {
      try { return JSON.parse(c); } catch (e) { return { error: e.message, index: i }; }
    });

    const objects = parsed.filter(p => p && !p.error);
    console.log('parsed objects:', objects.length);

    const objectMap = new Map();
    objects.forEach((obj) => {
      const objectId = obj.m_ObjectId || obj.m_Id;
      if (objectId) objectMap.set(objectId, obj);
    });

    console.log('objectMap size:', objectMap.size);

    const graphData = objects.find((obj) => obj?.m_Type === 'UnityEditor.ShaderGraph.GraphData' || (Array.isArray(obj?.m_Nodes) && Array.isArray(obj?.m_Edges))) || objects[0] || {};
    console.log('graphData keys sample:', Object.keys(graphData).slice(0,10));
  } catch (e) {
    console.error(e);
    process.exit(1);
  }
})();
