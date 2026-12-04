const assert = require('node:assert/strict');
const test = require('node:test');
const SysmlModel = require('../docs/sysml-model.js');

const symbol = (id, type, fields = {}) => ({ id, type, name: id, x: 0, y: 0, ...fields });

test('FTA gate and event settings survive the project round trip', () => {
  const project = SysmlModel.createProject('FTA');
  project.diagrams = [{ id: 'first', name: 'First', connectors: [], nodes: [
    ...SysmlModel.faultTreeGateTypes.map(type => symbol(type, type)),
    symbol('basic', 'event', { eventKind: 'basic' }),
    symbol('condition', 'conditional'),
    symbol('dormant', 'dormant'),
    symbol('unknown', 'undeveloped', { probability: 0.07 }),
    symbol('house', 'house', { houseOn: false }),
    symbol('zero', 'zero'),
    symbol('transfer-in', 'transfer', {
      transferDirection: 'in', transferTargetDiagramId: 'second', transferTargetId: 'transfer-out'
    })
  ] }, { id: 'second', name: 'Second', connectors: [], nodes: [
    symbol('transfer-out', 'transfer', { transferDirection: 'out' }),
    symbol('legacy', 'transfer')
  ] }];
  Object.assign(project.diagrams[0].nodes.find(node => node.id === 'spare'), {
    spareMode: 'warm', standbyFactor: 0.25, spareRequired: 2
  });

  const saved = SysmlModel.normalizeProject(JSON.parse(JSON.stringify(project)));
  const node = id => saved.diagrams.flatMap(diagram => diagram.nodes).find(item => item.id === id);
  assert.equal(node('basic').eventKind, 'basic');
  assert.equal(node('condition').probabilityModel, 'fixed');
  assert.equal(node('condition').probability, null);
  assert.equal(node('dormant').exponentialMode, 'monitoring');
  assert.equal(node('unknown').probability, 0.07);
  assert.equal(node('house').houseOn, false);
  assert.equal(node('transfer-in').transferTargetDiagramId, 'second');
  assert.equal(node('transfer-in').transferTargetId, 'transfer-out');
  assert.equal(node('transfer-out').transferDirection, 'out');
  assert.equal(node('legacy').transferDirection, undefined);
  assert.equal(node('spare').spareMode, 'warm');
  assert.equal(node('spare').standbyFactor, 0.25);
  assert.equal(node('spare').spareRequired, 2);
  assert.deepEqual(SysmlModel.normalizeProject(saved), saved);
});

test('FTA auto-arrange preserves left-to-right input order across diagram levels', () => {
  const diagram = {
    nodes: [
      symbol('later', 'event', { x: 700 }),
      symbol('tied', 'event', { x: 700 }),
      symbol('parent', 'pand', { x: 500 }),
      symbol('earlier', 'event', { x: 300 }),
      symbol('other', 'event', { x: 100 })
    ],
    connectors: [
      { sourceId: 'tied', targetId: 'parent' },
      { sourceId: 'later', targetId: 'parent' },
      { sourceId: 'earlier', targetId: 'parent' },
      { sourceId: 'other', targetId: 'tied' },
      { sourceId: 'earlier', targetId: 'other' }
    ]
  };
  const nodes = Object.fromEntries(diagram.nodes.map(node => [node.id, node]));
  SysmlModel.arrangeFaultTree(diagram);
  assert.ok(nodes.earlier.x < nodes.later.x);
  assert.equal(nodes.later.x, nodes.tied.x);
  assert.notEqual(nodes.later.y, nodes.tied.y);
  assert.ok(nodes.earlier.y > nodes.later.y);
});

test('legacy SysML imports with a unary OR reopen with a direct failure-mode link', () => {
  const project = SysmlModel.createProject('Legacy FTA');
  const model = SysmlModel.addModel(project, 'System');
  const element = SysmlModel.addNode(model, 'element');
  const failure = SysmlModel.addNode(model, 'failure', element.id);
  const diagram = {
    id: 'legacy-diagram', name: 'Legacy diagram',
    nodes: [
      symbol('element', 'event', { source: { modelId: model.id, nodeId: element.id } }),
      symbol('generated-or', 'or', { name: 'OR 게이트' }),
      symbol('failure', 'event', { source: { modelId: model.id, nodeId: failure.id } }),
      symbol('manual-or', 'or')
    ],
    connectors: [
      { sourceId: 'generated-or', targetId: 'element' },
      { sourceId: 'failure', targetId: 'generated-or' },
      { sourceId: 'failure', targetId: 'manual-or' }
    ]
  };
  project.diagrams = [diagram];
  const saved = SysmlModel.normalizeProject(project).diagrams[0];
  assert.deepEqual(saved.nodes.map(node => node.id), ['element', 'failure', 'manual-or']);
  assert.deepEqual(saved.connectors, [
    { sourceId: 'failure', targetId: 'element' },
    { sourceId: 'failure', targetId: 'manual-or' }
  ]);
});
