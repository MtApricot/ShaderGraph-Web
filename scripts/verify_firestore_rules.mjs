import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { initializeApp } from 'firebase/app';
import { collection, connectFirestoreEmulator, doc, getDoc, getDocs, getFirestore, setDoc, updateDoc } from 'firebase/firestore/lite';

const address = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080';
const [host, port] = address.split(':');
assert.ok(['127.0.0.1', 'localhost'].includes(host));
const projectId = 'demo-shadergraph';
const graphId = randomUUID();

function graphAs(uid) {
  const app = initializeApp({ projectId }, uid ?? 'viewer');
  const db = getFirestore(app);
  connectFirestoreEmulator(db, host, Number(port), uid ? { mockUserToken: { sub: uid } } : {});
  return doc(db, 'graphs', graphId);
}

const owner = graphAs('owner');
const collaborator = graphAs('collaborator');
const viewer = graphAs(null);
const graph = {
  title: 'Example Shader',
  ownerId: 'owner',
  allowEdit: true,
  nodes: [{ id: 'n1', inputs: [{ id: 'color', defaultValue: [0.1, 0.2, 0.3, 1] }] }],
  links: [],
  categories: {},
  presetType: 'blender-shader',
  updatedAt: Date.now()
};

const denied = { code: 'permission-denied' };
await assert.rejects(setDoc(viewer, graph), denied);
await assert.rejects(setDoc(collaborator, graph), denied);
await setDoc(owner, graph);
assert.deepEqual((await getDoc(viewer)).data(), graph);
await assert.rejects(getDocs(collection(viewer.firestore, 'graphs')), denied);
await updateDoc(collaborator, { title: 'Shared edit' });
await assert.rejects(updateDoc(collaborator, { allowEdit: false }), denied);
await assert.rejects(updateDoc(owner, { ownerId: 'collaborator' }), denied);
await updateDoc(owner, { allowEdit: false });
await assert.rejects(updateDoc(collaborator, { title: 'Blocked edit' }), denied);
await updateDoc(owner, { title: 'Owner edit' });
assert.equal((await getDoc(viewer)).data().title, 'Owner edit');
console.log('Firestore create, update, ownership, and sharing rules passed');
