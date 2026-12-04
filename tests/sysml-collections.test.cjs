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

test('projects retain Error ratings and named measure collections alongside legacy entries', () => {
  const project = sysml.createProject();
  project.workspaceData.collections = {
    events: [
      { id: 'error-1', type: 'Error', name: 'Incorrect calibration', severity: 8, occurrence: '3', collectionId: 'calibration' },
      { id: 'hazard-1', type: 'Hazard', name: 'Overheating', severity: 11, collectionId: 'calibration' }
    ],
    eventCollections: [{ id: 'calibration', type: 'Error', name: ' Calibration errors ' }],
    measureCollections: [
      { id: 'thermal', name: ' Thermal controls ' },
      { id: 'interlocks', name: 'Interlocks', scope: 'mechanisms' }
    ],
    measures: [
      { id: 'legacy', type: 'Detection measure', name: 'Inspect wiring' },
      { id: 'cutoff', type: 'Safety mechanism', name: 'Thermal cutoff',
        collectionId: 'thermal', detection: '5', occurrence: 2, eventIds: ['error-1'] },
      { id: 'old', type: 'Prevention measure', name: 'Guardrail', collectionId: 'missing', occurrence: 0 }
    ]
  };
  const saved = sysml.normalizeProject(JSON.parse(JSON.stringify(project))).workspaceData.collections;
  assert.equal(saved.events[0].type, 'Error');
  assert.equal(saved.events[0].severity, 8);
  assert.equal(saved.events[0].occurrence, 3);
  assert.equal(saved.events[0].collectionId, 'calibration');
  assert.equal(saved.events[1].severity, undefined);
  assert.equal(saved.events[1].collectionId, undefined);
  assert.deepEqual(saved.eventCollections, [{ id: 'calibration', type: 'Error', name: 'Calibration errors' }]);
  assert.deepEqual(saved.measureCollections, [
    { id: 'thermal', name: 'Thermal controls' },
    { id: 'interlocks', name: 'Interlocks', scope: 'mechanisms' }
  ]);
  assert.equal(saved.measures[0].collectionId, undefined);
  assert.equal(saved.measures[1].collectionId, 'thermal');
  assert.equal(saved.measures[1].occurrence, 2);
  assert.equal(saved.measures[1].detection, 5);
  assert.deepEqual(saved.measures[1].eventIds, ['error-1']);
  assert.equal(saved.measures[2].collectionId, undefined);
  assert.equal(saved.measures[2].occurrence, undefined);
  assert.equal(saved.measures[0].detection, undefined);
});

test('collection imports reuse stable SysML references after a rename and retain a recognized legacy row', () => {
  const project = sysml.createProject();
  const source = { modelId: 'm-1', nodeId: 'f-1' };
  const existing = { id: 'event', type: 'Failure mode', name: 'Reviewed failure', severity: 9, source: 'SysML / Old name / f-1' };
  const first = { type: 'Failure mode', name: 'New source name', source: 'SysML / Changed name / f-1', sysmlSource: source };
  const data = sysml.normalizeCollections({ events: [existing] });
  assert.deepEqual(sysml.importCollectionFailures(data, [first]), { added: 0, linked: 1, ambiguous: 0 });
  project.workspaceData.collections = data;
  const restored = sysml.normalizeProject(JSON.parse(JSON.stringify(project))).workspaceData.collections;
  assert.deepEqual(restored.events[0].sysmlSource, source);
  assert.equal(restored.events[0].id, existing.id);
  assert.equal(restored.events[0].name, existing.name);
  assert.equal(restored.events[0].severity, 9);
  assert.equal(restored.events[0].source, existing.source);
  assert.deepEqual(sysml.importCollectionFailures(restored, [first]), { added: 0, linked: 0, ambiguous: 0 });

  const another = { ...first, source: 'SysML / Another model / f-1', sysmlSource: { modelId: 'm-2', nodeId: 'f-1' } };
  assert.deepEqual(sysml.importCollectionFailures(restored, [first, another]), { added: 1, linked: 0, ambiguous: 0 });
  const ambiguous = sysml.normalizeCollections({ events: [existing] });
  assert.deepEqual(sysml.importCollectionFailures(ambiguous, [first, another]), { added: 0, linked: 0, ambiguous: 2 });
  const exact = sysml.normalizeCollections({ events: [{ ...existing, source: another.source }] });
  assert.deepEqual(sysml.importCollectionFailures(exact, [first, another]), { added: 1, linked: 1, ambiguous: 0 });
  assert.deepEqual(exact.events[0].sysmlSource, another.sysmlSource);
});
