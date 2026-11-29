const test = require('node:test');
const assert = require('node:assert/strict');
const sysml = require('../docs/sysml-model.js');

test('Failure Net follows directed dependencies through failure modes and malfunctions', () => {
  const project = sysml.createProject();
  const model = sysml.addModel(project, 'System');
  const [source, cause, focus, effect, end, other] = [
    'failure', 'malfunction', 'failure', 'malfunction', 'failure', 'failure'
  ].map(type => sysml.addNode(model, type));
  const element = sysml.addNode(model, 'element');
  const dependency = (from, to) => sysml.connect(model, from.id, to.id, null, 'dependency');
  dependency(source, cause);
  dependency(cause, focus);
  dependency(focus, effect);
  dependency(effect, end);
  dependency(source, other);
  dependency(element, focus);
  sysml.connect(model, other.id, focus.id);

  let net = sysml.failureNet(model, focus.id);
  assert.deepEqual(net.causes.map(edge => edge.sourceId), [cause.id]);
  assert.deepEqual(net.effects.map(edge => edge.targetId), [effect.id]);
  assert.deepEqual(net.layers.map(({ node, layer }) => [node.id, layer]), [
    [source.id, -2], [cause.id, -1], [focus.id, 0], [effect.id, 1], [end.id, 2]
  ]);
  assert.equal(net.edges.length, 4);

  const feedback = dependency(effect, cause);
  const restored = sysml.getModel(sysml.normalizeProject(JSON.parse(JSON.stringify(project))));
  net = sysml.failureNet(restored, focus.id);
  assert.equal(net.layers.length, 5);
  assert.equal(net.edges.length, 5);
  assert.ok(net.edges.some(edge => edge.id === feedback.id));
  sysml.removeItem(restored, cause.id);
  assert.equal(sysml.failureNet(restored, focus.id).causes.length, 0);
});
