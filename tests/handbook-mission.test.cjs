const test = require('node:test');
const assert = require('node:assert/strict');
const catalogs = require('../docs/failure-rate-handbooks.js');
const mission = require('../docs/handbook-mission.js');
const sysml = require('../docs/sysml-model.js');

test('IEC 61709 Annex D weights each condition independently and persists the profile snapshot', () => {
  const catalog = catalogs['IEC 61709:2017'];
  const values = {
    lambda_ref: 100, amount: 1, Theta_max: 125, nominalCycle: 1, rho: .1,
    operatingCycles: [{ ambient: 80, self: 0, tau: .5 }, { ambient: 25, self: 0, tau: .25 }]
  };
  assert.equal(catalog.calculate('metal-film', values).fit, 106.75);
  assert.throws(() => catalog.calculate('metal-film', { ...values, nominalCycle: 3 }), /정상 스트레스/);
  const model = catalog.models.find(entry => entry.id === 'metal-film');
  assert.ok(catalog.inputKeys(model, {}).includes('Theta_ambient'));
  assert.ok(!catalog.inputKeys(model, values).includes('Theta_ambient'));
  const project = sysml.createProject();
  const system = sysml.addModel(project, 'System');
  const node = sysml.addNode(system, 'element');
  node.failureRateSource = 'handbook';
  node.handbookSettings = { handbook: catalog.label, modelId: 'metal-film', missionProfile: 'Road', inputs: values };
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(project)))).nodes[0];
  assert.deepEqual(restored.handbookSettings.inputs.operatingCycles, values.operatingCycles);
  assert.equal(sysml.predictedFailureFit(restored), 106.75);
});

test('profile import leaves unestablished TR on/off amplitudes and case temperatures for the user', () => {
  const profile = {
    cycles: [{ ambient: 70, self: 5, power: 2, tau: .25 }],
    phases: [{ type: 'OnOff', cycles: 600, outside: 20 }, { type: 'Dormant', cycles: 20, rise: 8 }]
  };
  const result = mission.profileRows(profile, 'tr-duty', 'case');
  assert.deepEqual(result.operatingCycles, [{ ambient: undefined, self: 5, power: 2, tau: .25 }]);
  assert.deepEqual(result.thermalCycles, [{ annualCycles: 600, deltaT: undefined }, { annualCycles: 20, deltaT: 8 }]);
  const mil = catalogs['MIL-HDBK-217F Notice 2'].models.find(entry => entry.id === 'panel-meter');
  assert.equal(mission.profileKind(mil, {}), undefined);
});

test('IEC 61709 switch and relay choose qualified electrical stress table cells', () => {
  const catalog = catalogs['IEC 61709:2017'];
  const input = {
    lambda_ref: 10, amount: 2, esRegion: 1, esCoating: 1, esLoad: 0, esSupply: 0
  };
  assert.equal(catalog.calculate('switch-higher-load', input).fit, 400);
  assert.throws(() => catalog.calculate('switch-higher-load', { ...input, esLoad: 2 }), /부하/);
  const relay = {
    ...input, support: 0, switching: 20, switchingRef: 10, Theta_max: 125,
    operatingCycles: [{ ambient: 40, tau: .5 }], nominalCycle: 1, rho: .1
  };
  assert.equal(catalog.calculate('relay-general-purpose', relay).fit, 440);
});

test('IEC per-state voltage and MIL lamp profile use their own time bases', () => {
  const iec = catalogs['IEC 61709:2017'];
  const base = { amount: 1, lambda_ref: 100, Theta_max: 125, U_rat: 100, U_op: 50 };
  const conditions = {
    ...base, rho: .1, nominalCycle: 1,
    operatingCycles: [{ ambient: 40, self: 0, tau: .5, operatingVoltage: 70 }, { ambient: 40, self: 0, tau: .5 }]
  };
  const result = iec.calculate('ceramic', conditions);
  const first = iec.calculate('ceramic', { ...base, Theta_ambient: 40, deltaTheta: 0, U_op: 70 });
  assert.equal(result.fit, (first.fit + 100) / 2);
  assert.equal(result.inputs.U_op, 50);
  const mil = catalogs['MIL-HDBK-217F Notice 2'];
  const lamp = { amount: 1, U_rat: 6, milApplication: 0, milEnvironment: 0 };
  const onProfile = { ...lamp, milEquipmentDuty: .4,
    operatingCycles: [{ tau: .2, lampOn: true }, { tau: .2, lampOn: false }] };
  assert.equal(mil.calculate('aviation-lamp', onProfile).fit,
    mil.calculate('aviation-lamp', { ...lamp, milUtilization: .5 }).fit);
  assert.throws(() => mil.calculate('aviation-lamp', { ...onProfile, milEquipmentDuty: .1 }), /시간 비율/);
});

test('SN continuous legacy temperature model can use the mean of all active operating rows', () => {
  const sn = catalogs['SN 29500'];
  const active = {
    amount: 2, Theta_max: 125,
    operatingCycles: [{ ambient: 40, self: 5, tau: .25 }, { ambient: 60, self: 5, tau: .25 }]
  };
  assert.equal(sn.calculate('metal-film', active).fit, .4);
  assert.deepEqual(sn.calculate('metal-film', active).inputs.operatingCycles, active.operatingCycles);
  assert.throws(() => sn.calculate('metal-film', { ...active, Theta_max: 60 }), /허용치/);
});
