const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const RbdModel = require('../docs/rbd-model.js');
const SysmlModel = require('../docs/sysml-model.js');

test('RBD inserts series and parallel blocks and persists the resulting reliability model', () => {
  const block = (name, rate) => ({ kind: 'block', name, rate });
  const a = block('A', 0.01);
  const b = block('B', 0.02);
  const c = block('C', 0.03);
  const d = block('D', 0.04);
  const e = block('E', 0.05);

  let tree = RbdModel.insert(null, [], 'series', a);
  tree = RbdModel.insert(tree, [], 'after', b);
  tree = RbdModel.insert(tree, [0], 'parallel', c);
  tree = RbdModel.insert(tree, [1], 'series', d);
  tree = RbdModel.insert(tree, [0, 1], 'before', e);

  const project = SysmlModel.createProject('RBD');
  project.workspaceData.rbd = tree;
  const migrated = SysmlModel.normalizeProject(JSON.parse(JSON.stringify(project)));
  assert.equal(migrated.workspaceData.rbdDiagrams[0].name, 'RBD 1');
  migrated.workspaceData.rbdDiagrams.push({ id: 'second', name: 'RBD 2', root: null });
  const diagrams = SysmlModel.normalizeProject(JSON.parse(JSON.stringify(migrated))).workspaceData.rbdDiagrams;
  assert.equal(diagrams.length, 2);
  const restored = diagrams[0].root;
  assert.deepEqual(restored, tree);
  assert.deepEqual(tree.children[0].children[1].children, [e, c]);
  assert.deepEqual(tree.children.slice(1), [d, b]);

  const time = 10;
  const expected = (1 - (1 - Math.exp(-0.1)) * (1 - Math.exp(-0.8))) * Math.exp(-0.6);
  assert.ok(Math.abs(RbdModel.reliability(restored, time) - expected) < 1e-12);
  assert.deepEqual(RbdModel.remove(tree, [0, 1]).children, [a, d, b]);
  assert.equal(RbdModel.reliability(null, time), 1);
  assert.ok(Number.isNaN(RbdModel.reliability(block('SysML', null), time)));
});

test('project history restores the selected RBD diagram after a block is added', () => {
  const project = SysmlModel.createProject('RBD');
  project.workspaceData.rbdDiagrams = [
    { id: 'first', name: 'RBD 1', root: null },
    { id: 'second', name: 'RBD 2', root: null }
  ];
  const history = SysmlModel.createHistory(project);
  const block = { kind: 'block', name: 'Block', rate: 0 };
  history.apply(draft => {
    const diagram = draft.workspaceData.rbdDiagrams[1];
    diagram.root = RbdModel.insert(diagram.root, [], 'series', block);
  });
  assert.deepEqual(history.value.workspaceData.rbdDiagrams[1].root, block);
  history.undo();
  assert.deepEqual(history.value.workspaceData.rbdDiagrams, project.workspaceData.rbdDiagrams);
  history.redo();
  assert.deepEqual(history.value.workspaceData.rbdDiagrams[1].root, block);
});

test('SysML-linked RBD blocks preserve identity and use current source rate, with missing and repeated source errors', () => {
  const project = SysmlModel.createProject('Linked blocks');
  const sourceModel = SysmlModel.addModel(project, 'System');
  const item = SysmlModel.addNode(sourceModel, 'element');
  item.predictedFit = 200;
  const source = { modelId: sourceModel.id, nodeId: item.id };
  const linked = { kind: 'block', name: 'Imported name', rate: 0.001, source };
  const manual = { kind: 'block', name: 'Manual block', rate: 0.002 };
  project.workspaceData.rbdDiagrams = [{ id: 'rbd', name: 'Linked RBD', root: { kind: 'series', children: [linked, manual] } }];
  const restored = SysmlModel.normalizeProject(JSON.parse(JSON.stringify(project)));
  const root = restored.workspaceData.rbdDiagrams[0].root;
  assert.deepEqual(root.children, [linked, manual]);

  const node = SysmlModel.getModel(restored, source.modelId).nodes[0];
  const lookup = reference => reference.modelId === source.modelId && reference.nodeId === node.id && {
    name: node.name, rate: SysmlModel.predictedFailureFit(node) * 1e-9
  };
  node.name = 'Renamed element';
  node.predictedFit = 500;
  const live = RbdModel.resolve(root, lookup);
  assert.equal(live.children[0].name, node.name);
  assert.ok(Math.abs(RbdModel.evaluate(live, 10) - Math.exp(-10 * (500e-9 + manual.rate))) < 1e-12);
  assert.equal(root.children[0].rate, linked.rate);
  assert.throws(() => RbdModel.evaluate(RbdModel.resolve(root, () => null), 10), /Imported name.*원본/);
  assert.throws(() => RbdModel.evaluate(RbdModel.resolve(root, () => ({ name: node.name, rate: null })), 10), /고장률/);
  const duplicate = RbdModel.resolve({ kind: 'parallel', children: [linked, linked] }, lookup);
  assert.throws(() => RbdModel.evaluate(duplicate, 10), /동일한 SysML 요소/);

  const invalid = RbdModel.normalize({ ...linked, source: { modelId: source.modelId } });
  assert.throws(() => RbdModel.evaluate(RbdModel.resolve(invalid, () => ({ name: 'Wrong source', rate: 0 })), 10), /원본/);
});

test('every workspace menu has exactly one contextual help section', () => {
  const read = name => fs.readFileSync(require.resolve('../docs/' + name), 'utf8');
  const menu = read('workspace.js').split('function createRbdCalculator')[0];
  const categories = read('worksheet-controls.js');
  const menuIds = [...menu.matchAll(/\bid: '([\w-]+)'/g), ...categories.matchAll(/\bid: '(collection-[\w-]+)'/g)]
    .map(match => match[1]).sort();
  const help = require('node:vm').runInNewContext(read('workspace-help.js') + '\nworkspaceHelpSource');
  const helpIds = [...help.matchAll(/^## .+ \{#([\w-]+)\}$/gm)]
    .map(match => match[1]).sort();
  assert.deepEqual(helpIds, menuIds);
});
