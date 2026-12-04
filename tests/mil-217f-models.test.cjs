const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../docs/mil-217f-models.js');

const get = id => models.find(model => model.id === id);
const approx = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-10, actual + ' vs ' + expected);
const circuit = {
  complexity: 0, deviceTechnology: 0, packageType: 0, functionalPins: 8, milEnvironment: 0,
  procurementQuality: 1, yearsProduced: 2, junctionMethod: 0, junctionTemp: 25, maxJunctionTemp: 125, amount: 1
};

test('MIL 5.1 computes C1 and C2 terms using their distinct branches and leaves PLA/PAL gap unavailable', () => {
  const bipolar = get('mil-bipolar-digital');
  approx(bipolar.calculate(circuit).fit, 1000 * (.0025 * .1 + 2.8e-4 * 8 ** 1.08 * .5));
  const mosPla = get('mil-mos-pla');
  assert.deepEqual(mosPla.choices.complexity.map(x => x[1]), ['1–500', '501–1000', '2001–5000', '5001–20000']);
  assert.throws(() => mosPla.calculate({ ...circuit, complexity: 900 }), /복잡도/);
  assert.ok(!mosPla.inputKeys(circuit).includes('deviceTechnology'));
});

test('MIL shared factors expose conditional package temperature and quality screening, save only active inputs', () => {
  const model = get('mil-bipolar-digital');
  const values = {
    ...circuit, procurementQuality: 4, screeningMaterial: 1, screeningGroup12: 0, screeningGroup3: 0,
    screeningGroup5: 0, screeningGroup6: 1, screeningGroup8: 0, screeningGroup9: 0, screeningGroup11: 0,
    screeningGroup4: 1, junctionMethod: 1, caseTemperatureMethod: 1, thermalResistanceMethod: 1,
    ceramicPackage: 0, dieArea: 15000, appliedPower: .5
  };
  const result = model.calculate(values);
  assert.ok(!Object.hasOwn(result.inputs, 'screeningGroup4'));
  assert.ok(!Object.hasOwn(result.inputs, 'junctionTemp'));
  assert.equal(Object.fromEntries(result.factors)['T_J (°C)'], 40.5);
  approx(Object.fromEntries(result.factors)['π_Q'], 2 + 87 / 7);
  assert.throws(() => model.calculate({ ...values, screeningGroup12: 1 }), /스크리닝/);
  assert.throws(() => model.calculate({ ...circuit, packageType: 4, milEnvironment: 1, controlledEnvironment: 0 }), /비기밀/);
});

test('MIL 5.2 applies EEPROM lifetime, cycling technology and ECC with size validation', () => {
  const eeprom = get('mil-mos-eeprom-textured');
  const memory = { ...circuit, complexity: 1, memorySize: 64000, programmingCycles: 400000,
    onChipEcc: 1, lifetimeHours: 10000, junctionTemp: 30 };
  const result = eeprom.calculate(memory);
  approx(Object.fromEntries(result.factors)['λ_cyc (10⁶ h당 고장 수)'], (.30 + 1.1) * .72);
  const doubled = eeprom.calculate({ ...memory, lifetimeHours: 20000 });
  approx(Object.fromEntries(doubled.factors)['λ_cyc (10⁶ h당 고장 수)'], 2 * (.30 + 1.1) * .72);
  assert.throws(() => eeprom.calculate({ ...memory, memorySize: 1024 }), /메모리 크기/);
  assert.throws(() => eeprom.calculate({ ...memory, programmingCycles: 500001 }), /500,000/);
});

test('MIL 5.3 separates die, package and ESD prediction from 5.4 GaAs application', () => {
  const vlsi = get('mil-vlsi-logic');
  const vlsiInput = {
    ...circuit, gateCount: 60001, manufacturingProcess: 0, cmosDieArea: .21, featureSize: 2,
    physicalPins: 40, esdMethod: 1, esdClass: 0
  };
  approx(vlsi.calculate(vlsiInput).fit, 1000 * (.16 * .55 * .1 + (.0022 + 1.72e-5 * 40) * .5 + .065));
  assert.throws(() => vlsi.calculate({ ...vlsiInput, gateCount: 60000 }), /게이트/);
  const gaas = get('mil-gaas-mmic');
  approx(gaas.calculate({ ...circuit, gaasApplication: 1, channelTemp: 150, maxJunctionTemp: 175 }).fit,
    1000 * (4.5 * .1 * 3 + 2.8e-4 * 8 ** 1.08 * .5));
});

test('MIL 6.1 and 9.1 enforce rating and use the correct condition-dependent factors', () => {
  const diode = get('mil-diode-high-voltage-stack');
  const diodeInput = { ...circuit, contactConstruction: 0, reverseVoltage: 30, ratedReverseVoltage: 100, junctionCount: 2 };
  approx(diode.calculate(diodeInput).fit, .005 * 1000 * .054 * 2);
  assert.throws(() => diode.calculate({ ...diodeInput, reverseVoltage: 101 }), /역전압/);
  const suppressor = get('mil-diode-suppressor');
  assert.ok(!suppressor.inputKeys.includes('reverseVoltage'));
  approx(suppressor.calculate({ ...circuit, contactConstruction: 0 }).fit, 1.3);
  const resistor = get('mil-resistor-11');
  const resistorInput = { appliedPower: .5, ratedPower: 1, caseTemperature: 25, maxCaseTemp: 90,
    milEnvironment: 0, procurementQuality: 3, amount: 1 };
  approx(resistor.calculate(resistorInput).fit, .0017 * 1000 * .5 ** .39 * .54 * Math.exp(2.04 * .5));
  assert.throws(() => resistor.calculate({ ...resistorInput, caseTemperature: 100 }), /정격/);
  assert.ok(!get('mil-resistor-11804').inputKeys.includes('caseTemperature'));
  assert.equal(models.length, 58);
  assert.equal(new Set(models.map(model => model.id)).size, models.length);
});

test('a MIL microcircuit settings snapshot round-trips without a generic mission profile', () => {
  const { 'MIL-HDBK-217F Notice 2': catalog } = require('../docs/failure-rate-handbooks.js');
  const sysml = require('../docs/sysml-model.js');
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'MIL system');
  const item = sysml.addNode(model, 'element');
  const result = catalog.calculate('mil-bipolar-digital', circuit);
  item.failureRateSource = 'handbook';
  item.handbookSettings = { handbook: catalog.label, modelId: 'mil-bipolar-digital', inputs: result.inputs };
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(project)))).nodes[0];
  assert.deepEqual(restored.handbookSettings.inputs, result.inputs);
  assert.equal(sysml.predictedFailureFit(restored), result.fit);
});

