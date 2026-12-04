const assert = require('node:assert/strict');
const test = require('node:test');
const catalogs = require('../docs/failure-rate-handbooks.js');
const sysml = require('../docs/sysml-model.js');

test('SN 29500 uses table FIT and temperature correction for thirteen models', () => {
  const sn = catalogs['SN 29500'];
  assert.equal(sn.models.filter(model => model.temperature).length, 13);
  const values = { Theta_ambient: 40, deltaTheta: 15, Theta_max: 125, amount: 2 };
  assert.equal(sn.calculate('metal-film', values).fit, 0.4);
  const elevated = sn.calculate('metal-film', { ...values, deltaTheta: 40 });
  assert.ok(Math.abs(elevated.pi_T - 1.8) < .05);
  assert.throws(() => sn.calculate('metal-film', { ...values, deltaTheta: 90 }), /온도/);
});

test('MIL connection predictions convert failures per million hours to FIT and survive save', () => {
  const mil = catalogs['MIL-HDBK-217F Notice 2'];
  assert.equal(mil.models.filter(model => model.category === 'Connections').length, 9);
  const inputs = { pi_E: 2, amount: 10 };
  assert.ok(Math.abs(mil.calculate('crimp', inputs).fit - 5.2) < 1e-12);
  assert.throws(() => mil.calculate('crimp', { amount: 10 }), /환경/);
  for (const [id, expected] of [['weld', .015], ['solderless-wrap', .0068], ['reflow', .069]]) {
    assert.ok(Math.abs(mil.calculate(id, { milEnvironment: 0, amount: 1 }).fit - expected) < 1e-12);
  }
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const item = sysml.addNode(model, 'element');
  item.failureRateSource = 'handbook';
  item.handbookSettings = { handbook: mil.label, modelId: 'crimp', inputs, fit: 1 };
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(project)))).nodes[0];
  assert.equal(restored.handbookSettings.handbook, mil.label);
  assert.ok(Math.abs(sysml.predictedFailureFit(restored) - 5.2) < 1e-12);
  item.handbookSettings.handbook = 'Unknown handbook';
  assert.equal(sysml.predictedFailureFit(sysml.getModel(sysml.normalizeProject(project)).nodes[0]), null);
});

test('MIL selects compatible table factors and applies analytic base-rate equations', () => {
  const mil = catalogs['MIL-HDBK-217F Notice 2'];
  let count = 0;
  for (const model of mil.models.filter(model => /^§(?:17|18|19|20|21|22|23)\./.test(model.section))) {
    const combinations = Object.entries(model.choices ?? {}).reduce((active, [key, options]) =>
      active.flatMap(inputs => options.map(([id]) => ({ ...inputs, [key]: id }))), [{}]);
    for (const inputs of combinations) {
      const result = mil.calculate(model.id, {
        amount: 1, frequencyMHz: 1, U_rat: 6, milUtilization: .5, fiberKm: 1, ...inputs
      });
      assert.ok(Number.isFinite(result.fit) && result.fit > 0, model.id);
      count++;
    }
  }
  assert.equal(count, 627);
  assert.ok(Math.abs(mil.calculate('panel-meter', {
    milApplication: 1, milFunction: 2, milQuality: 1, milEnvironment: 1, amount: 1
  }).fit - 90 * 1.7 * 2.8 * 3.4 * 4) < 1e-9);
  assert.throws(() => mil.calculate('panel-meter', {
    milApplication: 0, milFunction: 0, milQuality: 0, milEnvironment: 13, amount: 1
  }), /사용 환경/);
  assert.equal(mil.calculate('quartz', { milQuality: 1, milEnvironment: 1, frequencyMHz: 1, amount: 1 }).fit, 13 * 2.1 * 3);
  const lamp = mil.calculate('aviation-lamp', { milApplication: 1, milEnvironment: 0, U_rat: 6, milUtilization: .10, amount: 1 });
  assert.ok(Math.abs(lamp.baseFit - 750) < 10);
  assert.ok(Math.abs(lamp.fit - lamp.baseFit * .72 * 3.3) < 1e-9);
});

test('IEC/TR 62380 §§17–19 calculate base, EOS and multi-phase cycling terms', () => {
  const tr = catalogs['IEC/TR 62380:2004'];
  assert.equal(tr.models.filter(model => /^§(?:17|18|19)\./.test(model.section)).length, 19);
  assert.equal(tr.calculate('li-ion', { amount: 2 }).fit, 300);
  assert.equal(tr.calculate('ptc', { electricalEnvironment: 4, amount: 2 }).fit, 210);
  assert.equal(tr.calculate('fuse', { amount: 2 }).fit, 20);
  assert.throws(() => tr.calculate('varistor', { electricalEnvironment: 8, amount: 1 }), /전기 환경/);
  const thermalCycles = [{ annualCycles: 1, deltaT: 1 }, { annualCycles: 10000, deltaT: 2 }];
  const expectedSum = 1 + 1.7 * 10000 ** .60 * 2 ** .68;
  for (const [id, base, k] of [['lcd-small', 50, .025], ['solid-state-lamp', 2, .0027], ['converter-medium', 130, .003]]) {
    assert.ok(Math.abs(tr.calculate(id, { thermalCycles, amount: 1 }).fit - base * (1 + k * expectedSum)) < 1e-8);
  }
  assert.throws(() => tr.calculate('lcd-small', { amount: 1, thermalCycles: [] }), /한 행/);
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const item = sysml.addNode(model, 'element');
  item.failureRateSource = 'handbook';
  item.handbookSettings = { handbook: tr.label, modelId: 'converter-low', inputs: { amount: 1, thermalCycles } };
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(project)))).nodes[0];
  assert.deepEqual(restored.handbookSettings.inputs.thermalCycles, thermalCycles);
  assert.equal(sysml.predictedFailureFit(restored), tr.calculate('converter-low', { amount: 1, thermalCycles }).fit);
});
