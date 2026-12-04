const test = require('node:test');
const assert = require('node:assert/strict');
const sysml = require('../docs/sysml-model.js');

test('named FMEAs preserve separate rows and linked model identities through project history and JSON', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  sysml.addNode(model, 'element');
  const first = { id: 'first', kind: 'fmea', name: 'Hardware', modelId: model.id, relatedId: 'second', rows: [] };
  const second = { id: 'second', kind: 'fmea', name: 'Software', rows: [] };
  project.workspaceData.analysisModels = [first, second];
  project.workspaceData.fmea = [{ failure: 'Existing manual record' }];
  const history = sysml.createHistory(project);
  history.apply(draft => {
    const record = draft.workspaceData.analysisModels[0];
    const target = { fmea: record.rows };
    sysml.deriveFmeaWorksheet(draft, model.id, target);
    record.rows = target.fmea;
  });
  const restored = sysml.normalizeProject(JSON.parse(JSON.stringify(history.value)));
  assert.equal(restored.workspaceData.analysisModels[0].relatedId, second.id);
  assert.equal(restored.workspaceData.analysisModels[0].rows.length, 1);
  assert.deepEqual(restored.workspaceData.analysisModels[1].rows, []);
  assert.deepEqual(restored.workspaceData.fmea, project.workspaceData.fmea);
  history.undo();
  assert.deepEqual(history.value.workspaceData.analysisModels[0].rows, []);
});

test('Failure Net follows directed dependencies through failure modes and malfunctions', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const [source, cause, focus, effect, end, other] = [
    'failure', 'malfunction', 'failure', 'malfunction', 'failure', 'failure'
  ].map(type => sysml.addNode(model, type));
  const element = sysml.addNode(model, 'element');
  const dependency = (from, to) => sysml.connect(model, from.id, to.id, null, 'dependency');
  dependency(source, cause);
  dependency(cause, focus);
  dependency(focus, effect);
  dependency(effect, end);
  dependency(source, other);
  dependency(element, focus);
  sysml.connect(model, other.id, focus.id);

  let net = sysml.failureNet(model, focus.id);
  assert.deepEqual(net.causes.map(edge => edge.sourceId), [cause.id]);
  assert.deepEqual(net.effects.map(edge => edge.targetId), [effect.id]);
  assert.deepEqual(net.layers.map(({ node, layer }) => [node.id, layer]), [
    [source.id, -2], [cause.id, -1], [focus.id, 0], [effect.id, 1], [end.id, 2]
  ]);
  assert.equal(net.edges.length, 4);

  const feedback = dependency(effect, cause);
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(project))));
  net = sysml.failureNet(restored, focus.id);
  assert.equal(net.layers.length, 5);
  assert.equal(net.edges.length, 5);
  assert.ok(net.edges.some(edge => edge.id === feedback.id));
  sysml.removeItem(restored, cause.id);
  assert.equal(sysml.failureNet(restored, focus.id).causes.length, 0);
});

test('FMEA derivation appends model rows and preserves existing assessments on repeated runs', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'Cooling system');
  const pump = sysml.addNode(model, 'element');
  pump.name = 'Pump';
  const circulate = sysml.addNode(model, 'function', pump.id);
  circulate.name = 'Circulate coolant';
  const stopped = sysml.addNode(model, 'failure', pump.id);
  stopped.name = 'Pump stopped';
  const noFlow = sysml.addNode(model, 'malfunction', circulate.id);
  noFlow.name = 'No coolant flow';
  const sensor = sysml.addNode(model, 'element');
  sensor.name = 'Temperature sensor';
  sysml.connect(model, stopped.id, noFlow.id, null, 'dependency');
  project.workspaceData.fmea = [{ structure: 'Manual row', s: 7 }];

  assert.deepEqual(sysml.deriveFmeaWorksheet(project, model.id), { total: 3, added: 3 });
  const [manual, cause, effect, unassessed] = project.workspaceData.fmea;
  assert.deepEqual(manual, { structure: 'Manual row', s: 7 });
  assert.equal(cause.effect, 'No coolant flow');
  assert.equal(effect.cause, 'Pump stopped');
  assert.equal(effect.element, 'Pump');
  assert.equal(effect.function, 'Circulate coolant');
  assert.equal(effect.failure, 'No coolant flow');
  assert.equal(unassessed.element, 'Temperature sensor');
  assert.equal(unassessed.s, undefined);
  effect.s = 8;
  effect.prevention = 'Manual prevention';

  const restored = sysml.normalizeProject(JSON.parse(JSON.stringify(project)));
  assert.deepEqual(sysml.deriveFmeaWorksheet(restored, model.id), { total: 3, added: 0 });
  assert.equal(restored.workspaceData.fmea[2].s, 8);
  assert.equal(restored.workspaceData.fmea[2].prevention, 'Manual prevention');
  assert.equal(restored.workspaceData.fmea.length, 4);
});

test('FMEA reports source edits and deletion while preserving overrides and legacy assessments', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'Cooling system');
  const pump = sysml.addNode(model, 'element');
  pump.name = 'Pump';
  const failure = sysml.addNode(model, 'failure', pump.id);
  failure.name = 'Stopped';
  sysml.deriveFmeaWorksheet(project, model.id);
  const restored = sysml.normalizeProject(JSON.parse(JSON.stringify(project)));
  const live = sysml.getModel(restored);
  const [row] = restored.workspaceData.fmea;
  row.failure = 'Reviewed wording';
  row.s = 8;
  row.detection = 'Test action';
  assert.deepEqual(sysml.reviewFmeaSources(restored, [row]), []);

  live.nodes[0].name = 'Updated pump';
  live.nodes[1].name = 'No flow';
  const [finding] = sysml.reviewFmeaSources(restored, [row]);
  assert.deepEqual(finding.changes, [
    { key: 'element', before: 'Pump', after: 'Updated pump', worksheet: 'Pump', keep: false },
    { key: 'failure', before: 'Stopped', after: 'No flow', worksheet: 'Reviewed wording', keep: true }
  ]);
  const legacy = { ...row };
  delete legacy.sysmlBaseline;
  const [legacyFinding] = sysml.reviewFmeaSources(restored, [legacy]);
  assert.equal(legacyFinding.legacy, true);
  assert.ok(legacyFinding.changes.every(change => change.keep));

  Object.assign(row, finding.update);
  assert.equal(row.element, 'Updated pump');
  assert.equal(row.failure, 'Reviewed wording');
  assert.equal(row.s, 8);
  assert.equal(row.detection, 'Test action');
  assert.deepEqual(sysml.reviewFmeaSources(restored, [row]), []);
  sysml.removeItem(live, failure.id);
  assert.deepEqual(sysml.reviewFmeaSources(restored, [row]), [{ index: 0, missing: true }]);
});

test('FMEA reports changes to containment and dependencies even when the displayed names match', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const [first, second] = [sysml.addNode(model, 'element'), sysml.addNode(model, 'element')];
  first.name = second.name = 'Same element';
  const focus = sysml.addNode(model, 'failure', first.id);
  const [firstCause, secondCause] = [sysml.addNode(model, 'failure'), sysml.addNode(model, 'failure')];
  firstCause.name = secondCause.name = 'Same failure';
  const dependency = sysml.connect(model, firstCause.id, focus.id, null, 'dependency');
  sysml.deriveFmeaWorksheet(project, model.id);
  const row = project.workspaceData.fmea.find(row => row.sysmlSource.nodeId === focus.id);

  sysml.setParent(model, focus.id, second.id);
  sysml.removeItem(model, dependency.id);
  sysml.connect(model, secondCause.id, focus.id, null, 'dependency');
  const [finding] = sysml.reviewFmeaSources(project, [row]);
  assert.deepEqual(finding.changes, []);
  assert.deepEqual(finding.topology, ['owners', 'causes']);
  assert.deepEqual(finding.update.sysmlTopology, { owners: [second.id], causes: [secondCause.id], effects: [] });
});
