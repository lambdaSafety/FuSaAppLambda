const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

function zoomFixture() {
  function element() {
    return Object.assign(new EventTarget(), {
      attributes: {},
      children: [],
      setAttribute(name, value) { this.attributes[name] = value; },
      append(child) { this.children.push(child); }
    });
  }
  const source = fs.readFileSync(require.resolve('../docs/sysml-canvas.js'), 'utf8');
  const bind = vm.runInNewContext(source + '\nbindDiagramZoom', { document: { createElement: element } });
  const viewport = Object.assign(element(), {
    clientWidth: 500, clientHeight: 300, clientLeft: 2, clientTop: 3,
    scrollLeft: 400, scrollTop: 300,
    getBoundingClientRect: () => ({ left: 10, top: 20 })
  });
  const surface = { style: {} };
  const zoom = bind(viewport, surface);
  const [out, reset, inButton] = zoom.controls.children;
  return { zoom, viewport, surface, out, reset, inButton };
}

function wheel(viewport, options) {
  const event = Object.assign(new Event('wheel', { cancelable: true }), {
    clientX: 112, clientY: 103, deltaY: -1, ...options
  });
  viewport.dispatchEvent(event);
  return event.defaultPrevented;
}

test('command wheel zoom anchors to the cursor and plain wheel keeps native scrolling', () => {
  const { zoom, viewport, surface, reset } = zoomFixture();
  assert.equal(wheel(viewport), false);
  assert.equal(zoom.get(), 1);
  assert.equal(wheel(viewport, { ctrlKey: true, deltaY: 0 }), true);
  assert.equal(zoom.get(), 1);
  assert.equal(wheel(viewport, { ctrlKey: true }), true);
  assert.equal(surface.style.zoom, 1.15);
  assert.equal(reset.textContent, '115%');
  assert.ok(Math.abs((viewport.scrollLeft + 100) / zoom.get() - 500) < 1e-9);
  assert.ok(Math.abs((viewport.scrollTop + 80) / zoom.get() - 380) < 1e-9);
  assert.equal(wheel(viewport, { metaKey: true, deltaY: 1 }), true);
  assert.equal(zoom.get(), 1);
  assert.ok(Math.abs(viewport.scrollLeft - 400) < 1e-9);
  assert.ok(Math.abs(viewport.scrollTop - 300) < 1e-9);
});

test('zoom buttons anchor to the center, restore 100 percent, and respect scale limits', () => {
  const { zoom, viewport, reset, out, inButton } = zoomFixture();
  const click = element => element.dispatchEvent(new Event('click'));
  click(inButton);
  assert.ok(Math.abs((viewport.scrollLeft + 250) / zoom.get() - 650) < 1e-9);
  assert.ok(Math.abs((viewport.scrollTop + 150) / zoom.get() - 450) < 1e-9);
  for (let count = 0; count < 20; count++) click(inButton);
  assert.equal(zoom.get(), 3);
  assert.equal(reset.textContent, '300%');
  click(reset);
  assert.equal(zoom.get(), 1);
  assert.equal(reset.textContent, '100%');
  for (let count = 0; count < 20; count++) click(out);
  assert.equal(zoom.get(), 0.25);
  assert.equal(reset.textContent, '25%');
});
