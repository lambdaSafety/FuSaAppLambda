const test = require('node:test');
const assert = require('node:assert/strict');
const handbook = require('../docs/iec-61709.js');
const sysml = require('../docs/sysml-model.js');

const conditions = {
  lambda_ref: 100, amount: 1, Theta_ambient: 40, deltaTheta: 15, Theta_max: 125,
  U_op: 30, U_rat: 100
};

test('IEC 61709 factors match selected values in Tables 38, 40, 43 and 46', () => {
  const close = (value, expected, tolerance) => assert.ok(Math.abs(value - expected) < tolerance,
    `${value} differs from ${expected} by more than ${tolerance}`);
  const cap = handbook.calculate('ceramic', { ...conditions, deltaTheta: 10 });
  close(cap.pi_U, 0.45, 0.005);
  close(cap.pi_T, 1.5, 0.02);
  close(handbook.calculate('metal-film', { ...conditions, deltaTheta: 40 }).pi_T, 1.8, 0.05);
  close(handbook.calculate('wire-wound', conditions).pi_T, 0.5, 0.02);
  close(handbook.calculate('emc-high', { ...conditions, deltaTheta: 70 }).pi_T, 4.8, 0.05);

  assert.equal(new Set(handbook.models.map(model => model.id)).size, handbook.models.length);
  for (const model of handbook.models) {
    const result = handbook.calculate(model.id, {
      ...conditions, deltaTheta: model.Theta_ref - conditions.Theta_ambient,
      Theta_max: Math.max(conditions.Theta_max, model.Theta_ref),
      U_op: model.voltage ? conditions.U_rat * model.voltage[0] : 0,
      voltageRatio: 1
    });
    assert.equal(result.fit, 100, model.id);
  }
  assert.throws(() => handbook.calculate('ceramic', { ...conditions, U_op: 101 }), /전압/);
  assert.throws(() => handbook.calculate('metal-film', { ...conditions, deltaTheta: 90 }), /온도/);
  assert.throws(() => handbook.calculate('metal-film', { ...conditions, amount: 1.5 }), /정수/);
});

test('IEC 61709 §7 transistor and diode factors match Tables 21, 23 and 24', () => {
  const transistor = handbook.calculate('bipolar-universal', { ...conditions, U_op: 80, deltaTheta: 30 });
  assert.ok(Math.abs(transistor.pi_U - 1.26) < 0.01);
  assert.ok(Math.abs(transistor.pi_T - 1.8) < 0.05);
  assert.equal(transistor.Theta_op, 70);
  const diode = handbook.calculate('schottky-diode', { ...conditions, deltaTheta: 30 });
  assert.ok(Math.abs(diode.pi_T - 1.9) < 0.06);
  assert.equal(diode.pi_U, 1);
  assert.ok(!Object.hasOwn(diode.inputs, 'U_op'));
  assert.throws(() => handbook.calculate('gaas-high', conditions), /온도/);
});

test('IEC 61709 Table 43 takes priority for listed resistor temperatures', () => {
  for (const [model, temperature, expected] of [
    ['metal-film', 25, 0.49], ['metal-film', 20, 0.49], ['metal-film', 80, 1.8],
    ['wire-wound', 25, 0.25], ['wire-wound', 125, 2.6]
  ]) {
    const result = handbook.calculate(model, { ...conditions, Theta_ambient: temperature, deltaTheta: 0 });
    assert.equal(result.pi_T, expected);
    assert.equal(result.pi_T_source, '표 43');
  }
  const between = handbook.calculate('metal-film', { ...conditions, Theta_ambient: 56, deltaTheta: 0 });
  assert.equal(between.pi_T_source, '식 (6)');
  assert.ok(between.pi_T > 1);
});

test('the English catalogue covers clauses 6–20 and lamps use the supported Table 61 bins', () => {
  assert.deepEqual(handbook.categories.map(category => Number(category.source.match(/^§(\d+)/)[1])),
    Array.from({ length: 15 }, (_, index) => index + 6));
  assert.equal(handbook.models.find(model => model.id === 'metal-film').label, 'Metal film');
  assert.ok(handbook.models.every(model => handbook.categories.some(category => category.label === model.category)));
  assert.equal(handbook.calculate('halogen-lamp', { ...conditions, voltageRatio: 1.1, amount: 2 }).fit, 600);
  assert.equal(handbook.calculate('incandescent-lamp', { ...conditions, voltageRatio: 0.7 }).fit, 2);
  assert.throws(() => handbook.calculate('halogen-lamp', { ...conditions, voltageRatio: 0.9 }), /표 61/);
});

test('handbook FIT survives project serialization and flows through failure modes and FTA', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const owner = sysml.addNode(model, 'element');
  const mode = sysml.addNode(model, 'failure', owner.id);
  const history = sysml.createHistory(project);
  history.apply(draft => {
    const [item, failure] = sysml.getModel(draft).nodes;
    item.predictedFit = 7;
    item.failureRateSource = 'handbook';
    item.handbookSettings = { handbook: 'IEC 61709:2017', modelId: 'metal-film',
      inputs: { ...conditions, amount: 2 }, referenceSource: 'Manufacturer data' };
    failure.failurePercent = 25;
  });
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(history.value))));
  assert.equal(sysml.predictedFailureFit(restored.nodes[0]), 200);
  assert.equal(sysml.failureModeFit(restored, restored.nodes.find(node => node.id === mode.id)), 50);
  const tree = { nodes: [], connectors: [] };
  sysml.addFaultTreeSource(tree, restored, restored.nodes[0], 0, 0);
  assert.equal(tree.nodes[0].failureRate, 200 * 1e-9);
  assert.equal(tree.nodes[1].failureRate, 50 * 1e-9);
  assert.deepEqual(tree.connectors, [{ sourceId: tree.nodes[1].id, targetId: tree.nodes[0].id }]);
  delete restored.nodes[0].failureRateSource;
  assert.equal(sysml.predictedFailureFit(restored.nodes[0]), 7);
});
