const test = require('node:test');
const assert = require('node:assert/strict');
const { rate, criticality, partition, summarize } = require('../docs/failure-assessment.js');

const manual = {
  rateMethod: 'manual', componentKey: 'X', componentFit: '100', rateEvidence: 'Test basis',
  mechanism: 'Monitor', diagnosticEvidence: 'Coverage test'
};
const approximately = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-12, String(actual));

function entry(domain, details) {
  const row = { ...manual, ...details };
  const input = rate(row);
  return { row, input, parts: partition(row, input.modeFit, domain) };
}

test('FMECA uses the SysML mode FIT once and distinguishes blank inputs from zero', () => {
  const input = rate({ sysmlSource: {} }, { fit: 50, percent: 40, modeFit: 20 });
  const row = { beta: '10', severity: '4', occurrence: '5' };
  const result = criticality(row, input, { hours: '100' });
  assert.equal(result.qualitative, 'H');
  approximately(result.cm, 2e-7);
  assert.equal(criticality(row, input, { hours: '' }).cm, null);
  assert.equal(criticality({ ...row, beta: '0' }, input, { hours: '100' }).cm, 0);
  assert.equal(criticality(row, input, { hours: '100', matrix: 'H' }).qualitative, null);
});

test('IEC classifies an independently entered safe part and shows SFF and DC denominators', () => {
  const result = summarize([entry('iec', {
    failure: 'X fails', modePercent: '100', classification: 'dangerous', safePercent: '20', coverage: '56.25'
  })], 'iec');
  assert.deepEqual(result.issues, []);
  assert.deepEqual(result.metrics, [
    { name: 'SFF', numerator: 65, denominator: 100, value: 0.65 },
    { name: 'DC', numerator: 45, denominator: 80, value: 0.5625 }
  ]);
});

test('ISO separates residual FIT from latent FIT after applying two diagnostic coverages', () => {
  const entries = [
    entry('iso', { failure: 'A', modePercent: '30', classification: 'single' }),
    entry('iso', {
      failure: 'B', modePercent: '50', classification: 'protected', coverage: '90',
      latentCoverage: '80', latentMechanism: 'Self test', latentEvidence: 'Fault injection'
    }),
    entry('iso', { failure: 'C', modePercent: '20', classification: 'safe' })
  ];
  const result = summarize(entries, 'iso');
  assert.deepEqual(result.issues, []);
  assert.equal(result.totals.residual, 5);
  assert.equal(result.totals.latent, 9);
  approximately(result.metrics[0].value, 0.65);
  approximately(result.metrics[1].value, 56 / 65);
  assert.equal(partition({ ...entries[1].row, latentCoverage: '' }, 50, 'iso'), null);
});

test('FMEDA suppresses metrics for incomplete allocation and duplicate modes', () => {
  const incomplete = entry('iec', { failure: 'A', modePercent: '50', classification: 'safe' });
  const missing = summarize([incomplete], 'iec');
  assert.match(missing.issues.join(' '), /100%/);
  assert.equal(missing.metrics[0].value, null);
  const duplicate = summarize([incomplete, incomplete], 'iec');
  assert.match(duplicate.issues.join(' '), /중복/);
  assert.equal(duplicate.metrics[0].value, null);
});
