const test = require('node:test');
const assert = require('node:assert/strict');
const sysml = require('../docs/sysml-model.js');

test('named guideword sheets share a SysML source with independent port settings', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const element = sysml.addNode(model, 'element');
  const port = sysml.addNode(model, 'port', element.id);
  const first = sysml.createGuidewordWorksheet(project, model.id, 'Hardware');
  const second = sysml.createGuidewordWorksheet(project, model.id, 'Interfaces');
  sysml.setGuidewordPortExclusion(project, second, false);
  const failure = sysml.addGuidewordFailure(project, first, element.id, { guideword: 'No / Not', name: 'Stopped' });
  const restored = sysml.normalizeProject(JSON.parse(JSON.stringify(project)));
  assert.notEqual(first, second);
  assert.deepEqual(sysml.guidewordRows(restored, first).map(row => row.id), [element.id]);
  assert.deepEqual(sysml.guidewordRows(restored, second).map(row => row.id), [element.id, port.id]);
  assert.equal(sysml.guidewordRows(restored, second)[0].failures[0].id, failure);
});

test('guideword worksheets reflect SysML nodes and persist port exclusion per model', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const other = sysml.addModel(project, 'Other system');
  const element = sysml.addNode(model, 'element');
  const port = sysml.addNode(model, 'port', element.id);
  const fn = sysml.addNode(model, 'function', element.id);
  const history = sysml.createHistory(project);
  history.apply(draft => sysml.createGuidewordWorksheet(draft, model.id));
  assert.deepEqual(sysml.guidewordRows(history.value, model.id).map(row => row.id), [element.id, fn.id]);
  const details = { guideword: 'No / Not', name: 'No flow', text: 'The valve does not open.' };
  assert.throws(() => history.apply(draft => sysml.addGuidewordFailure(draft, model.id, port.id, details)), /분석 대상/);
  const failure = history.apply(draft => sysml.addGuidewordFailure(draft, model.id, element.id, details));
  const malfunction = history.apply(draft => sysml.addGuidewordFailure(draft, model.id, fn.id, details));
  history.apply(draft => sysml.setGuidewordPortExclusion(draft, model.id, false));
  history.apply(draft => sysml.createGuidewordWorksheet(draft, model.id));
  const restored = sysml.normalizeProject(JSON.parse(JSON.stringify(history.value)));
  assert.deepEqual(restored.workspaceData.guidewordWorksheets, [{ modelId: model.id, excludePorts: false }]);
  assert.equal(restored.activeModelId, other.id);
  assert.deepEqual(sysml.guidewordRows(restored, model.id).map(row => row.id), [element.id, port.id, fn.id]);
  const nodes = sysml.getModel(restored, model.id).nodes;
  assert.deepEqual(nodes.filter(sysml.isFailureNode).map(node => [node.id, node.parentId, node.type, node.guideword]), [
    [failure, element.id, 'failure', details.guideword], [malfunction, fn.id, 'malfunction', details.guideword]
  ]);
  sysml.removeItem(sysml.getModel(restored, model.id), malfunction);
  assert.equal(sysml.guidewordRows(restored, model.id).find(row => row.id === fn.id).failures.length, 0);
  sysml.removeModel(restored, model.id);
  assert.deepEqual(sysml.normalizeProject(restored).workspaceData.guidewordWorksheets, []);
});
