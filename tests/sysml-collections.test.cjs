const test = require('node:test');
const assert = require('node:assert/strict');
const sysml = require('../docs/sysml-model.js');

test('project collections retain typed entries and valid measure links through save and history', () => {
  const history = sysml.createHistory(sysml.createProject());
  assert.equal(history.value.workspaceData.collections, undefined);
  history.apply(draft => {
    draft.workspaceData.collections = {
      events: [{ id: 'hazard-1', type: 'Hazard', name: ' Overheating ', source: 'HARA' },
        { id: 'mode-1', type: 'Failure mode', name: 'Fan stopped' }],
      measures: [{ id: 'mechanism-1', type: 'Safety mechanism', name: 'Thermal cutoff',
        eventIds: ['hazard-1', 'mode-1', 'hazard-1', 'unknown'] }]
    };
  });
  const saved = sysml.normalizeProject(JSON.parse(JSON.stringify(history.value))).workspaceData.collections;
  assert.deepEqual(saved.events.map(item => item.name), ['Overheating', 'Fan stopped']);
  assert.deepEqual(saved.measures[0].eventIds, ['hazard-1', 'mode-1']);
  history.apply(draft => { draft.workspaceData.collections.events.pop(); });
  assert.deepEqual(history.value.workspaceData.collections.measures[0].eventIds, ['hazard-1']);
  history.undo();
  assert.deepEqual(history.value.workspaceData.collections, saved);
});
