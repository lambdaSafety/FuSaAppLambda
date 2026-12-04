const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');
const model = require('../docs/sysml-model.js');

const runtime = vm.createContext({});
for (const file of ['expo-model.js', 'markov-model.js', 'markov-analysis.js', 'fta-analysis.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../docs', file), 'utf8'), runtime);
}
const { evaluateFaultTree, faultTreeCutSets } = runtime;

function tree(type, missionTime) {
  const nodes = ['a', 'b', 'c', 'middle', 'gate', 'top'].map(id => ({
    id, name: id, x: 0, y: 0, type: id === 'gate' ? type : 'event', threshold: 2
  }));
  const connectors = [['a', 'middle'], ['middle', 'gate'], ['b', 'gate'], ['c', 'gate'], ['gate', 'top']]
    .map(([sourceId, targetId]) => ({ sourceId, targetId }));
  const project = model.createProject();
  project.workspaceData.missionTime = missionTime;
  project.diagrams = [{ id: 'fta', name: 'FTA', nodes, connectors }];
  return model.normalizeProject(project).diagrams[0];
}

function near(actual, expected) {
  assert.ok(Math.abs(actual - expected) < 1e-12, `${actual} differs from ${expected}`);
}

test('SysML drops connect source events and expand an element through an OR gate', () => {
  const project = model.createProject();
  const system = model.addModel(project, 'System');
  const element = model.addNode(system, 'element');
  element.predictedFit = 200;
  const first = model.addNode(system, 'failure', element.id);
  first.failurePercent = 75;
  const second = model.addNode(system, 'failure', element.id);
  second.failurePercent = 25;
  const port = model.addNode(system, 'port', element.id);
  port.predictedFit = 20;
  const portMode = model.addNode(system, 'failure', port.id);
  portMode.failurePercent = 0;
  const parent = { id: 'parent', type: 'and', name: 'AND', x: 0, y: 0 };
  const diagram = { id: 'fta', name: 'FTA', nodes: [parent], connectors: [] };
  project.diagrams = [diagram];
  const elementEvent = model.addFaultTreeSource(diagram, system, element, 10, 10, parent.id);
  const [gate, firstEvent, secondEvent] = diagram.nodes.slice(2);
  const direct = model.addFaultTreeSource(diagram, system, portMode, 10, 10, parent.id);
  assert.equal(model.addFaultTreeSource(diagram, system, portMode, 0, 0, elementEvent.id), undefined);
  assert.equal(gate.type, 'or');
  assert.deepEqual(diagram.connectors.map(edge => [edge.sourceId, edge.targetId]), [
    [elementEvent.id, parent.id], [gate.id, elementEvent.id], [firstEvent.id, gate.id],
    [secondEvent.id, gate.id], [direct.id, parent.id]
  ]);
  const saved = model.normalizeProject(JSON.parse(JSON.stringify(project))).diagrams[0];
  const [savedFirst, savedSecond, savedDirect] = saved.nodes.slice(3);
  assert.deepEqual(savedFirst.source, { modelId: system.id, nodeId: first.id });
  near(savedFirst.failureRate, 150e-9);
  near(savedSecond.failureRate, 50e-9);
  assert.equal(savedDirect.failureRate, 0);
  const results = evaluateFaultTree(saved);
  near(results.get(elementEvent.id).probability, -Math.expm1(-200e-9 * saved.missionTime));
});

test('SysML drop retains a missing mode rate and names the event during evaluation', () => {
  const project = model.createProject();
  const system = model.addModel(project, 'System');
  const mode = model.addNode(system, 'failure');
  mode.name = 'Unrated failure';
  const diagram = { id: 'fta', name: 'FTA', nodes: [], connectors: [] };
  project.diagrams = [diagram];
  model.addFaultTreeSource(diagram, system, mode, 10, 10);
  const saved = model.normalizeProject(project).diagrams[0];
  assert.equal(saved.nodes[0].failureRate, null);
  assert.throws(() => evaluateFaultTree(saved), /Unrated failure.*고장률/);
});

test('legacy events get a default rate and gate CDF and PDF propagate to the TLE', () => {
  const rate = 0.00001;
  const time = 8000;
  const survival = Math.exp(-rate * time);
  const p = 1 - survival;
  const f = rate * survival;
  for (const [type, probability, frequency] of [
    ['or', 1 - survival ** 3, 3 * f * survival ** 2],
    ['and', p ** 3, 3 * f * p ** 2],
    ['voting', 3 * p ** 2 - 2 * p ** 3, 6 * f * p * survival]
  ]) {
    const diagram = tree(type);
    assert.equal(diagram.nodes[0].failureRate, rate);
    assert.equal(diagram.missionTime, time);
    const result = evaluateFaultTree(diagram);
    for (const id of ['a', 'middle']) {
      near(result.get(id).probability, p);
      near(result.get(id).frequency, f);
    }
    near(result.get('top').probability, probability);
    near(result.get('top').frequency, frequency);
  }
});

test('saved project mission time overrides existing tree times', () => {
  const project = model.createProject();
  project.diagrams = [tree('or', 10000)];
  project.workspaceData.missionTime = 2500.5;
  const restored = model.normalizeProject(JSON.parse(JSON.stringify(project)));
  assert.equal(restored.workspaceData.missionTime, 2500.5);
  assert.equal(restored.diagrams[0].missionTime, 2500.5);
  near(evaluateFaultTree(restored.diagrams[0]).get('a').probability, -Math.expm1(-0.00001 * 2500.5));
});

test('zero rates, impossible thresholds and repeated inputs are handled explicitly', () => {
  const diagram = tree('voting', 0);
  for (const node of diagram.nodes) node.failureRate = 0;
  const result = evaluateFaultTree(diagram);
  assert.equal(result.get('a').frequency, 0);
  assert.equal(result.get('top').probability, 0);
  assert.equal(result.get('top').frequency, 0);
  diagram.nodes.find(node => node.id === 'gate').threshold = 4;
  assert.throws(() => evaluateFaultTree(diagram), /초과/);
  diagram.nodes.find(node => node.id === 'gate').threshold = 2;
  diagram.connectors.push({ sourceId: 'a', targetId: 'gate' });
  for (const node of diagram.nodes.slice(0, 3)) {
    Object.assign(node, { probabilityModel: 'fixed', probability: 0.2 });
  }
  // Voting has four signals (A, B, C, A), so either A or both B and C suffice.
  const shared = evaluateFaultTree(diagram);
  near(shared.get('top').probability, 0.2 + 0.8 * 0.2 ** 2);
  const [{ rows }] = faultTreeCutSets(diagram, [diagram.nodes.at(-1)], shared);
  assert.deepEqual(Array.from(rows, row => row.names.join(',')), ['a', 'b,c']);
});

test('separate FTA basic events for the same SysML source cannot be combined as independent inputs', () => {
  const diagram = tree('and');
  const [a, b, c] = diagram.nodes;
  for (const node of [a, b, c]) {
    Object.assign(node, { probabilityModel: 'fixed', probability: 0.1 });
  }
  a.source = { modelId: 'system', nodeId: 'mode' };
  b.source = { ...a.source };
  assert.throws(() => evaluateFaultTree(diagram), /gate.*‘a’.*‘b’.*동일한 SysML 고장/);

  b.source.modelId = 'another-system';
  near(evaluateFaultTree(diagram).get('top').probability, 0.001);

  diagram.connectors.find(edge => edge.sourceId === 'b').sourceId = 'a';
  near(evaluateFaultTree(diagram).get('top').probability, 0.01);
});

test('minimal cut sets for two-input OR and AND and three-input voting', () => {
  for (const [type, expected] of [
    ['or', ['a', 'b']],
    ['and', ['a,b']],
    ['voting', ['a,b', 'a,c', 'b,c']]
  ]) {
    const diagram = tree(type, 1000);
    if (type !== 'voting') {
      diagram.nodes = diagram.nodes.filter(node => node.id !== 'c');
      diagram.connectors = diagram.connectors.filter(edge => edge.sourceId !== 'c');
    }
    const results = evaluateFaultTree(diagram);
    const [{ rows }] = faultTreeCutSets(diagram, diagram.nodes.filter(node => node.id === 'top'), results);
    assert.deepEqual(Array.from(rows, row => row.names.join(',')).sort(), expected);
    for (const row of rows) {
      assert.equal(row.order, type === 'or' ? 1 : 2);
      near(row.probability, (-Math.expm1(-0.01)) ** row.order);
    }
  }
});

test('mixed probability models feed the top event and cut set', () => {
  const diagram = tree('and', 1000);
  Object.assign(diagram.nodes[0], { probabilityModel: 'fixed', probability: 0.2 });
  Object.assign(diagram.nodes[1], { probabilityModel: 'derived', derivedPercent: 25 });
  const result = evaluateFaultTree(diagram);
  const p = -Math.expm1(-0.01);
  const f = 0.00001 * Math.exp(-0.01);
  assert.equal(result.get('a').frequency, 0);
  assert.equal(result.get('b').probability, 0.25);
  assert.equal(result.get('b').frequency, 0);
  near(result.get('top').probability, 0.05 * p);
  near(result.get('top').frequency, 0.05 * f);
  const [{ rows }] = faultTreeCutSets(diagram, [diagram.nodes.find(node => node.id === 'top')], result);
  near(rows[0].probability, 0.05 * p);
});

test('repair and monitoring reuse the reliability probability and entry frequency conventions', () => {
  const diagram = tree('or', 1000);
  const [repair, monitoring] = diagram.nodes;
  Object.assign(repair, { exponentialMode: 'repair', failureRate: 0.001, repairRate: 0.004 });
  Object.assign(monitoring, { exponentialMode: 'monitoring', failureRate: 0.002, inspectionInterval: 250 });
  const result = evaluateFaultTree(diagram);
  const repairProbability = 0.2 * -Math.expm1(-5);
  near(result.get('a').probability, repairProbability);
  near(result.get('a').frequency, 0.001 * (1 - repairProbability));
  near(result.get('b').probability, -Math.expm1(-0.5));
  near(result.get('b').frequency, 0.002 * Math.exp(-0.5));

  const project = model.createProject();
  project.diagrams = [diagram];
  const saved = model.normalizeProject(JSON.parse(JSON.stringify(project))).diagrams[0];
  assert.equal(saved.nodes[0].repairRate, 0.004);
  assert.equal(saved.nodes[1].inspectionInterval, 250);
  monitoring.derivedPercent = 101;
  assert.throws(() => model.normalizeProject(project), /0~100%/);
});

function gateDiagram(type, inputs, properties = {}, time = 5) {
  const gate = { id: 'gate', name: type.toUpperCase(), type, ...properties };
  const source = inputs.map(([kind, fields], index) => ({
    id: 'input-' + index, name: 'Input ' + index, type: kind, x: index * 100, ...fields
  }));
  return {
    id: 'main', missionTime: time, nodes: [...source, gate],
    connectors: source.map(node => ({ sourceId: node.id, targetId: gate.id }))
  };
}

const fixed = (probability, type = 'event') => [type, { probabilityModel: 'fixed', probability }];
const exponential = failureRate => ['event', { probabilityModel: 'exponential', exponentialMode: 'non-repair', failureRate }];

test('static gates implement their truth conditions and validate input counts', () => {
  for (const [type, inputs, expected, fields] of [
    ['or', [fixed(0.2), fixed(0.3)], 0.44],
    ['and', [fixed(0.2), fixed(0.3)], 0.06],
    ['voting', [fixed(0.2), fixed(0.3)], 0.06, { threshold: 2 }],
    ['xor', [fixed(0.2), fixed(0.3)], 0.38],
    ['not', [fixed(0.2)], 0.8],
    ['nor', [fixed(0.2), fixed(0.3)], 0.56],
    ['nand', [fixed(0.2), fixed(0.3)], 0.94],
    ['inhibit', [fixed(0.2), fixed(0.3, 'conditional')], 0.06]
  ]) {
    const diagram = gateDiagram(type, inputs, fields);
    const results = evaluateFaultTree(diagram);
    near(results.get('gate').probability, expected);
    const [cutSets] = faultTreeCutSets(diagram, [diagram.nodes.at(-1)], results);
    if (['xor', 'not', 'nor', 'nand'].includes(type)) {
      assert.match(cutSets.reason, /최소 컷셋/);
      assert.equal(cutSets.rows.length, 0);
    }
    diagram.connectors.pop();
    assert.throws(() => evaluateFaultTree(diagram), /입력 수/);
  }
  assert.throws(() => evaluateFaultTree(gateDiagram('inhibit', [fixed(0.2), fixed(0.3)])), /조건 이벤트/);
  assert.throws(() => evaluateFaultTree(gateDiagram('xor', [fixed(0.2), fixed(0.3), fixed(0.4)])), /정확히 2개/);
});

test('house and zero events are constants and undeveloped events need an explicit probability', () => {
  const diagram = gateDiagram('or', [['house', { houseOn: true }], ['zero', {}]]);
  const results = evaluateFaultTree(diagram);
  assert.equal(results.get('gate').probability, 1);
  const [{ rows }] = faultTreeCutSets(diagram, [diagram.nodes.at(-1)], results);
  assert.equal(rows[0].order, 0);
  assert.equal(rows[0].probability, 1);
  diagram.nodes[0].houseOn = false;
  assert.equal(evaluateFaultTree(diagram).get('gate').probability, 0);
  diagram.nodes[0].type = 'undeveloped';
  diagram.nodes[0].probabilityModel = 'fixed';
  diagram.nodes[0].probability = null;
  assert.throws(() => evaluateFaultTree(diagram), /Input 0.*이벤트 확률/);
});

test('continuous repair can enter a complemented event', () => {
  const [type, fields] = exponential(0.2);
  const diagram = gateDiagram('not', [[type, { ...fields, exponentialMode: 'repair', repairRate: 0.3 }]]);
  const results = evaluateFaultTree(diagram);
  const failed = 0.4 * -Math.expm1(-2.5);
  near(results.get('gate').probability, 1 - failed);
  near(results.get('gate').frequency, 0.3 * failed);
  near(results.get('gate').recovery, 0.2 * (1 - failed));
});

test('cross-diagram transfer shares the original event and detects reference cycles', () => {
  const source = {
    id: 'source', missionTime: 5,
    nodes: [
      { id: 'basic', name: 'Shared', type: 'event', probabilityModel: 'fixed', probability: 0.35 },
      { id: 'out', name: 'Out', type: 'transfer', transferDirection: 'out' }
    ],
    connectors: [{ sourceId: 'basic', targetId: 'out' }]
  };
  const reference = ['transfer', { transferDirection: 'in', transferTargetDiagramId: 'source', transferTargetId: 'out' }];
  const main = gateDiagram('or', [reference, reference]);
  let results = evaluateFaultTree(main, [main, source]);
  near(results.get('gate').probability, 0.35);
  const [{ rows }] = faultTreeCutSets(main, [main.nodes.at(-1)], results, [main, source]);
  assert.deepEqual(Array.from(rows, row => row.names.join(',')), ['Shared']);

  main.nodes.at(-1).type = 'xor';
  results = evaluateFaultTree(main, [main, source]);
  assert.equal(results.get('gate').probability, 0);

  source.nodes.push({ id: 'cycle', name: 'Cycle', type: 'transfer', transferDirection: 'in', transferTargetId: 'out' });
  source.connectors[0].sourceId = 'cycle';
  assert.throws(() => evaluateFaultTree(main, [main, source]), /순환/);
});

test('PAND and SEQ assign probability only to the specified left-to-right sequence', () => {
  const diagram = gateDiagram('pand', [exponential(0.2), exponential(0.1)]);
  const expected = -Math.expm1(-0.5) - -Math.expm1(-1.5) / 3;
  const result = evaluateFaultTree(diagram).get('gate');
  near(result.probability, expected);
  near(result.frequency, 0.1 * Math.exp(-0.5) * -Math.expm1(-1));
  diagram.connectors.reverse();
  near(evaluateFaultTree(diagram).get('gate').probability, expected);
  diagram.nodes[0].x = 200;
  near(evaluateFaultTree(diagram).get('gate').probability, -Math.expm1(-1) - 2 * -Math.expm1(-1.5) / 3);
  const conditioned = gateDiagram('pand', [exponential(0.2), fixed(0.4, 'conditional'), exponential(0.1)]);
  const conditionedResult = evaluateFaultTree(conditioned).get('gate');
  near(conditionedResult.probability, 0.4 * result.probability);
  near(conditionedResult.frequency, 0.4 * result.frequency);
  assert.throws(() => evaluateFaultTree(gateDiagram('pand', [exponential(0.2), fixed(0.4, 'conditional')])), /순서를 평가할 입력/);
  assert.throws(() => evaluateFaultTree(gateDiagram('seq', [exponential(0.2), exponential(0.2)])), /3개 이상/);
  const seq = gateDiagram('seq', Array.from({ length: 3 }, () => exponential(0.2)));
  const seqResult = evaluateFaultTree(seq);
  near(seqResult.get('gate').probability, (-Math.expm1(-1)) ** 3 / 6);
  const [cutSets] = faultTreeCutSets(seq, [seq.nodes.at(-1)], seqResult);
  assert.match(cutSets.reason, /최소 컷셋/);
  assert.throws(() => evaluateFaultTree(gateDiagram('pand', [fixed(0.2), exponential(0.3)])), /비수리 지수분포/);
});

test('SPARE models cold, warm and hot operation and validates required active components', () => {
  const fixedFactor = 0.5;
  const input = [exponential(0.2), exponential(0.2)];
  for (const [spareMode, probability, frequency] of [
    ['cold', 1 - 2 * Math.exp(-1), 0.2 * Math.exp(-1)],
    ['warm', 1 - (3 * Math.exp(-1) - 2 * Math.exp(-1.5)), 0.6 * (Math.exp(-1) - Math.exp(-1.5))],
    ['hot', (-Math.expm1(-1)) ** 2, 0.4 * Math.exp(-1) * -Math.expm1(-1)]
  ]) {
    const diagram = gateDiagram('spare', input, { spareMode, standbyFactor: fixedFactor });
    const result = evaluateFaultTree(diagram).get('gate');
    near(result.probability, probability);
    near(result.frequency, frequency);
  }
  const rates = [exponential(0.2), exponential(0.1)];
  const cold = gateDiagram('spare', rates, { spareMode: 'cold' });
  near(evaluateFaultTree(cold).get('gate').probability, 1 - (2 * Math.exp(-0.5) - Math.exp(-1)));
  assert.throws(() => evaluateFaultTree(gateDiagram('spare', input, { spareRequired: 3 })), /입력 수 2.*초과/);
});
