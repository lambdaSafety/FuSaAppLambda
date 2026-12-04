const test = require('node:test');
const assert = require('node:assert/strict');
const models = require('../docs/sn-29500-models.js');

const model = id => models.find(entry => entry.id === id);
const close = (actual, expected, tolerance = 1e-10) =>
  assert.ok(Math.abs(actual - expected) <= tolerance, `${actual} must be within ${tolerance} of ${expected}`);

test('SN Part 5 wired connections use the specified conductor size and reference limit', () => {
  assert.equal(model('sn5-solder-machine').calculate({amount: 20}).fit, .6);
  assert.equal(model('sn5-crimp-machine').calculate({amount: 4, conductorArea: 0.05}).fit, 1);
  assert.throws(() => model('sn5-crimp-machine').calculate({amount: 4, conductorArea: 300.01}), /단면적/);
  assert.equal(model('sn5-coaxial').calculate({contactCount: 4, amount: 2}).fit, 24);
});

test('SN Part 5 mixed contacts take the less favorable material per connected contact', () => {
  const connector = model('sn5-plug-without-load');
  const values = {amount: 2, contactCount: 4, contactKind: 1, materialA: 1, materialB: 2, contactForce: 201};
  const estimate = connector.calculate(values);
  assert.equal(estimate.baseFit, .3);
  assert.equal(estimate.fit, 2.4);
  assert.throws(() => connector.calculate({...values, contactForce: 200}), /초과/);
  assert.throws(() => connector.calculate({...values, materialA: 5}), /선택/);
});

test('SN Part 10 lamps select a supported voltage/lifetime table pair and apply duty optionally', () => {
  const lamp = model('sn10-traffic-high');
  const values = {amount: 2, lampLife: 8000, lampVoltageRatio: 1.05, snStressMode: 1, snDuty: .5};
  assert.deepEqual(lamp.inputKeys(values), ['lampLife', 'lampVoltageRatio', 'snStressMode', 'snDuty', 'amount']);
  assert.equal(lamp.calculate(values).baseFit, 22000);
  close(lamp.calculate(values).fit, 44440);
  assert.equal(lamp.calculate({...values, snStressMode: 0}).fit, 88000);
  assert.throws(() => lamp.calculate({...values, lampVoltageRatio: .8}), /전압/);
  assert.throws(() => model('sn10-halogen').calculate(values), /수명/);
  assert.throws(() => lamp.calculate({...values, snDuty: 1.5}), /비율/);
});

test('SN Part 4 capacitor quality, operating voltage and temperature change the fit', () => {
  const cap = model('sn4-cap-ks');
  const values = {
    amount: 1, snStressMode: 0, snQuality: 1, Theta_max: 125, U_op: 5, U_rat: 10,
    operatingCycles: [{ambient: 20, self: 5, tau: .2, power: 1}, {ambient: 50, self: 5, tau: .2, power: 1}]
  };
  assert.equal(cap.calculate(values).fit, 2);
  assert.deepEqual(cap.calculate(values).inputs.operatingCycles, values.operatingCycles);
  assert.equal(cap.calculate({...values, snQuality: 0}).fit, 1);
  close(cap.calculate({...values, U_op: 6}).fit, 2 * Math.exp(4 * (.6 ** 1.29 - .5 ** 1.29)));
  assert.throws(() => cap.calculate({...values, U_op: 11}), /전압/);
  assert.throws(() => cap.calculate({...values, operatingCycles: [{ambient: 120, self: 7, tau: 1}]}), /허용 최고/);
  assert.throws(() => cap.calculate({...values, operatingCycles: [{ambient: 40, self: 0, tau: 0}]}), /합/);
  assert.throws(() => cap.calculate({...values, operatingCycles: [{ambient: 40, self: 0, tau: .6}, {ambient: 41, self: 0, tau: .6}]}), /합/);
  assert.equal(model('sn4-cap-variable'), undefined);
});

test('SN Part 4 equation (4.6) uses wait-state λ_ref π_T without stressed voltage or quality multipliers', () => {
  const cap = model('sn4-cap-al-liquid');
  const values = {
    amount: 3, snStressMode: 1, snQuality: 1, Theta_max: 125, U_op: 8, U_rat: 10,
    operatingCycles: [{ambient: 40, self: 0, tau: 1}], snDuty: .5, Theta_0: 40
  };
  assert.equal(cap.calculate(values).fit, 18.75);
  assert.equal(cap.calculate({...values, snDuty: 0}).fit, 7.5);
  assert.equal(cap.calculate({...values, snDuty: 1}).fit, 30);
  const metalFilm = model('sn4-intermittent-metal-film');
  close(metalFilm.calculate({...values, amount: 1, Theta_0: 55,
    operatingCycles: [{ambient: 40, self: 15, tau: 1}]}).fit, .105);
  assert.equal(model('sn4-other-fuse').calculate({amount: 2}).fit, 50);
});

test('SN Part 7 reproduces the plastic relay example using Table 5', () => {
  const relay = model('sn7-low-plastic');
  const values = {
    relayForce: 15, relayRegion: 1, relayVoltage: 0, relayCurrent: 0, relayMaxVoltage: 48,
    relayRatedCurrent: .1, relayLoad: 0, relayEnvironment: 0, relayStructure: 0, relayTempMethod: 1,
    Theta_max: 125, operatingCycles: [{ambient: 70, self: 10, tau: .5}], relayCriteria: 0,
    contactCount: 2, amount: 1
  };
  assert.equal(relay.calculate(values).fit, 14.4);
  assert.ok(!relay.inputKeys(values).includes('snDuty'));
  assert.throws(() => relay.calculate({...values, relayRegion: 2}), /영역/);
  assert.throws(() => relay.calculate({...values, relayVoltage: .5}), /경계/);
  assert.throws(() => relay.calculate({...values, relayEnvironment: 1}), /환경/);
  assert.throws(() => relay.calculate({...values, relayLoad: 2}), /부하/);
});

test('SN Part 7 general-purpose contact coating, load and supply select the applicable cells', () => {
  const relay = model('sn7-gp-dust-low');
  const values = {
    relayForce: 15, relayRegion: 1, relayVoltage: .1, relayCurrent: .05, relayMaxVoltage: 48,
    relayRatedCurrent: 1, relayLoad: 0, relayEnvironment: 0, relayStructure: 0, relayTempMethod: 0,
    Theta_max: 125, operatingCycles: [{ambient: 40, self: 0, tau: .5}], relayCriteria: 0,
    relaySupply: 1, relayGold: 1, snStressMode: 0, contactCount: 2, amount: 1
  };
  assert.equal(relay.calculate(values).fit, 200);
  assert.equal(relay.calculate({...values, relayGold: 0}).fit, 1000);
  assert.equal(relay.calculate({...values, snStressMode: 1, snDuty: 0, Theta_0: 40}).fit, 4);
  assert.throws(() => relay.calculate({...values, relayForce: 20}), /접촉력/);
  assert.equal(relay.calculate({
    ...values, relayRegion: 3, relayVoltage: 12, relayCurrent: .2, relayLoad: 2, relayTungsten: 1
  }).fit, 100);
});
