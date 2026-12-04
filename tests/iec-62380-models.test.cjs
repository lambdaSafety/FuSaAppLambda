const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../docs/iec-62380-models.js');

const byId = id => models.find(model => model.id === id);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= 1e-9 * Math.max(1, expected),
  `${actual} differs from ${expected}`);
const thermalCycles = [{ annualCycles: 0, deltaT: 0 }];
const quiet = { amount: 1, operatingCycles: [{ ambient: 30, tau: 1 }], thermalCycles };
const icInputs = {
  amount: 1, trPopulation: 2e7, trManufactured: 2024,
  trSubstrate: 0, trPackageMethod: 1, trPackageOption: 0, trPackageMaterial: 0, trPins: 80,
  trPitch: 3, trWidth: .8, trResistanceMethod: 0, trThermalR: 80, trMaxJunction: 175,
  trPowerMethod: 0, power: 1, trInterface: 0,
  operatingCycles: [{ ambient: 32, tau: .02 }, { ambient: 60, tau: .015 }, { ambient: 85, tau: .023 }],
  thermalCycles: [
    { annualCycles: 670, deltaT: 80 / 3 + 55 }, { annualCycles: 1340, deltaT: 80 / 3 + 45 },
    { annualCycles: 30, deltaT: 10 }
  ]
};

test('IEC/TR 62380 §7 EPROM uses the chosen die, package and mission profile', () => {
  const ic = byId('tr-ic-09');
  const result = ic.calculate(icInputs);
  close(result.fit, 1513.1423920629757);
  assert.deepEqual(result.inputs.thermalCycles, icInputs.thermalCycles);
  assert.equal(ic.operatingBasis(icInputs), 'ambient');
  const eos = ic.calculate({ ...icInputs, trInterface: 1, trEnvironment: 4 });
  close(eos.fit, result.fit + 100);
  assert.equal(ic.inputKeys(icInputs).includes('trEnvironment'), false);
  assert.equal(ic.inputKeys({ ...icInputs, trInterface: 1 }).includes('trEnvironment'), true);
  assert.throws(() => ic.calculate({ ...icInputs, trPins: 81 }), /핀 수/);
  assert.throws(() => ic.calculate({ ...icInputs, trMaxJunction: 100 }), /접합온도/);
  assert.throws(() => ic.calculate({ ...icInputs, trPackageMaterial: 2 }), /패키지 재질/);
});

test('IEC/TR 62380 §7 table package, fallback resistance and electrical branches', () => {
  const ic = byId('tr-ic-21');
  const inputs = {
    ...icInputs, trPopulation: 1000, trManufactured: 1998, trSupplyClassVoltage: 12,
    trPackageMethod: 0, trPackageOption: 2, trPins: 32,
    trResistanceMethod: 3, trThermalPackage: 3, trMaxJunction: 150, operatingCycles: [{ ambient: 55, tau: .25 }],
    thermalCycles: [{ annualCycles: 10000, deltaT: 10 }]
  };
  const result = ic.calculate(inputs);
  const factors = new Map(result.factors);
  close(factors.get('λ₃ (FIT)'), .023 * 32 ** 1.5);
  close(factors.get('열저항 (°C/W)'), .28 * (15 + 1760 / 35));
  assert.equal(ic.operatingBasis(inputs), 'case');
  assert.equal(ic.inputKeys(inputs).includes('trWidth'), false);
  assert.throws(() => ic.calculate({ ...inputs, trSupplyClassVoltage: 30 }), /전압/);
  assert.throws(() => ic.calculate({ ...inputs, trThermalPackage: 6 }), /패키지/);
  assert.throws(() => byId('tr-ic-34').calculate({ ...icInputs, trMmicPower: .1 }), /MMIC/);
  assert.equal(byId('tr-ic-27'), undefined);
});

test('IEC/TR 62380 §§11–13 select base values and weight running and cycling stresses separately', () => {
  close(byId('tr-res-rs').calculate({ ...quiet, ratedPower: 1, power: 0 }).fit, .1);
  close(byId('tr-res-array-125').calculate({ ...quiet, ratedPower: 1, power: 0, resistorCount: 4 }).fit, .02);
  assert.throws(() => byId('tr-res-rs').calculate({
    ...quiet, operatingCycles: [{ ambient: 150, tau: 1 }], ratedPower: 1, power: .1
  }), /감쇄/);
  close(byId('tr-res-pot-125').calculate({
    ...quiet, ratedPower: 1, voltage: 0, resistance: 100, loadResistance: 100, rotations: 10
  }).fit, .06);
  close(byId('tr-ind-fixed').calculate({ ...quiet, lossPower: 0, surface: .2 }).fit, .2);
  close(byId('tr-passive-xo').calculate({
    ...quiet, operatingCycles: [{ tau: .5 }], thermalCycles: [{ annualCycles: 1, deltaT: 1 }]
  }).fit, 5.03);
  assert.throws(() => byId('tr-passive-xo').calculate({ ...quiet, operatingCycles: [{ tau: 1 }, { tau: .25 }] }), /시간 비율/);
});

test('IEC/TR 62380 §16 distinguishes current-ratio, contact-count and material branches', () => {
  const inputs = { ...quiet, coating: 2, activeContacts: 4, contactCurrent: 1, nominalCurrent: 2 };
  close(byId('tr-connector-circular').calculate(inputs).fit, 3);
  close(byId('tr-connector-circular').calculate({ ...inputs, contactCurrent: 1.01 }).fit, 6);
  close(byId('tr-connector-coax').calculate(inputs).fit, 2.1);
  assert.throws(() => byId('tr-connector-coax').calculate({ ...inputs, coating: 3 }), /도금/);
  assert.throws(() => byId('tr-connector-circular').calculate({ ...inputs, contactCurrent: 2.01 }), /정격/);
});

test('IEC/TR 62380 §6 calculates the equipped PCB and hybrid terms separately', () => {
  const board = { ...quiet, boardArea: 1, boardLayers: 2, boardHoles: 0, trackWidth: 5,
    trackMethod: 1, componentConnections: 6, smdFit: 5 };
  close(byId('tr-equipped-pcb').calculate({ ...board, throughFit: 6,
    manualSolders: 2, insulationTransfers: 0, crimps: 0, wraps: 0, pressFits: 0 }).fit, 12.033);
  close(byId('tr-hybrid').calculate({ ...board, hybridTopology: 0, hybridSpan: 1,
    mountingExpansion: 12, hybridExpansion: 12, crossovers: 1, depositedCaps: 1,
    thickLoose: 0, thickMedium: 1, thickTight: 0, thinLoose: 0, thinMedium: 0, thinTight: 1 }).fit,
  5 + .037 + .015 + .08 + .1);
});
