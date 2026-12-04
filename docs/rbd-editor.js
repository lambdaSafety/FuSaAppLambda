function createRbdEditor({ project, edit, navigate, undo, redo, showModelDialog }) {
  const el = sysmlElement;
  const navigation = el('div', 'sysml-navigation');
  const links = el('div', 'sysml-model-links');
  const panel = el('section', 'rbd-editor sysml-workspace');
  panel.innerHTML = `
    <div class="fta-toolbar">
      <h2></h2>
      <button type="button" data-action="settings">모델 편집</button>
      <span class="fta-mission"></span>
      <button type="button" data-action="arrange">Auto-rearrange</button>
      <button type="button" data-action="evaluate">RBD Evaluation</button>
      <button type="button" data-action="undo" title="실행 취소 (Ctrl+Z)">실행 취소</button>
      <button type="button" data-action="redo" title="다시 실행 (Ctrl+Shift+Z)">다시 실행</button>
    </div>
    <output class="fta-evaluation-status" aria-live="polite"></output>
    <section class="fta-layout">
      <div class="fta-viewport rbd-scroll" tabindex="0" role="region" aria-label="신뢰성 블록도">
        <div class="fta-board rbd-board"><div class="rbd-diagram"></div></div>
      </div>
      <aside class="fta-palette">
        <strong>팔레트</strong>
        <button type="button" class="rbd-palette" draggable="true" aria-pressed="true">블록</button>
        <label class="fta-role">SysML 엘리먼트 <select></select></label>
        <button type="button" class="rbd-import" draggable="true" aria-pressed="false">선택 요소 가져오기</button>
        <p>커넥터에 놓으면 직렬, 블록에 놓으면 병렬로 추가됩니다. 팔레트에서 선택한 뒤 대상을 클릭할 수도 있습니다.</p>
        <form class="fta-role rbd-block-form" hidden>
          <label>블록 이름 <input name="label" required></label>
          <label>고장률 (/h) <input name="rate" type="number" min="0" step="any" required></label>
          <p class="rbd-source" hidden></p>
          <button class="rbd-apply">적용</button>
          <button type="button" class="rbd-detach" hidden>수동 블록으로 전환</button>
          <button type="button" class="rbd-remove">삭제</button>
          <button type="button" class="rbd-cancel">취소</button>
        </form>
      </aside>
    </section>`;
  const diagram = panel.querySelector('.rbd-diagram');
  const showDeleteMenu = createDiagramDeleteMenu(panel);
  const select = panel.querySelector('select');
  const palette = panel.querySelector('.rbd-palette');
  const importButton = panel.querySelector('.rbd-import');
  const form = panel.querySelector('form');
  const sourceStatus = form.querySelector('.rbd-source');
  const apply = form.querySelector('.rbd-apply');
  const detach = form.querySelector('.rbd-detach');
  const output = panel.querySelector('output');
  const viewport = panel.querySelector('.fta-viewport');
  const board = panel.querySelector('.fta-board');
  const { controls: zoomControls, set: setZoom } = bindDiagramZoom(viewport, board);
  panel.querySelector('.fta-toolbar').append(zoomControls);
  const actions = Object.fromEntries([...panel.querySelectorAll('[data-action]')].map(button => [button.dataset.action, button]));
  const diagrams = p => p?.workspaceData.rbdDiagrams ?? [];
  const current = p => diagrams(p).find(item => item.id === selected) ?? diagrams(p)[0];
  const mime = 'application/x-fusa-rbd';
  let selected;
  let activeProject;
  let sources = [];
  let root = null;
  let displayRoot = null;
  let time;
  let locked = true;
  let source = 'palette';
  let editing;
  let editTrigger;
  let renderedRoot;
  let renderedId;
  let renderedTime;

  function appendDiagram(p, name, content = null) {
    const item = { id: SysmlModel.newId(), name, root: content };
    (p.workspaceData.rbdDiagrams ??= []).push(item);
    selected = item.id;
    return item;
  }

  const addDiagram = sysmlButton('RBD 다이어그램 추가', () => {
    if (!project()) return navigate('projects');
    const name = window.prompt('RBD 다이어그램 이름', 'RBD ' + (diagrams(project()).length + 1))?.trim();
    if (name && edit(p => appendDiagram(p, name))) navigate('safety-rbd');
  }, { icon: 'plus' });
  navigation.append(addDiagram, links);

  actions.settings.onclick = () => showModelDialog(current(project()));
  actions.evaluate.onclick = updateResult;
  actions.undo.onclick = () => {
    undo();
    (actions.undo.disabled ? viewport : actions.undo).focus();
  };
  actions.redo.onclick = () => {
    redo();
    (actions.redo.disabled ? viewport : actions.redo).focus();
  };
  actions.arrange.onclick = () => {
    draw();
    const scale = Math.min(1, viewport.clientWidth / diagram.offsetWidth, viewport.clientHeight / diagram.offsetHeight);
    setZoom(scale);
    viewport.scrollTo(0, 0);
  };

  function setSource(value) {
    source = value;
    palette.setAttribute('aria-pressed', String(value === 'palette'));
    importButton.setAttribute('aria-pressed', String(value === 'sysml'));
  }

  for (const [button, value] of [[palette, 'palette'], [importButton, 'sysml']]) {
    button.onclick = () => setSource(value);
    button.ondragstart = event => {
      setSource(value);
      event.dataTransfer.effectAllowed = 'copy';
      event.dataTransfer.setData(mime, value);
    };
  }

  function save(next) {
    if (locked) return;
    const changed = edit(p => {
      const item = current(p) ?? appendDiagram(p, 'RBD 1');
      item.root = next;
      return true;
    });
    if (!changed) output.textContent = 'RBD 변경을 저장하지 못했습니다.';
  }

  function sourceValues(node) {
    const fit = SysmlModel.predictedFailureFit(node);
    return { name: node.name, rate: fit == null ? null : fit * 1e-9 };
  }

  function add(path, mode, value = source, imported = sources[select.value]) {
    if (locked) return;
    if (value === 'sysml' && !imported) return;
    const block = value === 'sysml' ? {
      kind: 'block', ...sourceValues(imported.node), source: { modelId: imported.modelId, nodeId: imported.node.id }
    } : { kind: 'block', name: '블록', rate: 0.00001 };
    save(RbdModel.insert(root, path, mode, block));
  }

  function updateResult() {
    try {
      const value = RbdModel.evaluate(displayRoot, time);
      output.textContent = `임무 시간 ${time} h · 신뢰도 R(t) = ${value.toPrecision(8)}`;
    } catch (error) {
      output.textContent = error.message;
    }
  }

  function button(label, x, y, className) {
    const control = document.createElement('button');
    control.type = 'button';
    control.textContent = label;
    control.className = className;
    control.style.left = x + 'px';
    control.style.top = y + 'px';
    diagram.append(control);
    return control;
  }

  function dropTarget(control, path, mode) {
    control.onclick = () => add(path, mode);
    control.disabled = locked;
    control.ondragover = event => {
      if (locked || ![mime, sysmlDragType].some(type => event.dataTransfer.types.includes(type))) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = 'copy';
    };
    control.ondrop = event => {
      if (locked) return;
      if (event.dataTransfer.types.includes(sysmlDragType)) {
        event.preventDefault();
        let data;
        try { data = JSON.parse(event.dataTransfer.getData(sysmlDragType)); } catch { return; }
        const p = project();
        if (data?.kind !== 'tree' || data.type !== 'element' || data.projectId !== p?.id) return;
        const imported = sources.find(({ modelId, node }) => modelId === data.modelId && node.id === data.id);
        if (imported) add(path, mode, 'sysml', imported);
        return;
      }
      const value = event.dataTransfer.getData(mime);
      if (!['palette', 'sysml'].includes(value)) return;
      event.preventDefault();
      add(path, mode, value);
    };
  }

  const gap = 60;
  function measure(node) {
    if (node.kind === 'block') return { node, width: 150, height: 72 };
    const children = node.children.map(measure);
    const series = node.kind === 'series';
    return {
      node, children,
      width: series ? children.reduce((sum, child) => sum + child.width, gap * (children.length - 1))
        : Math.max(...children.map(child => child.width)) + 2 * gap,
      height: series ? Math.max(...children.map(child => child.height))
        : children.reduce((sum, child) => sum + child.height, 0)
    };
  }

  function draw() {
    diagram.replaceChildren();
    const layout = displayRoot && measure(displayRoot);
    const width = (layout?.width ?? 0) + 220;
    const height = layout?.height ?? 72;
    diagram.style.width = width + 'px';
    diagram.style.height = height + 'px';
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', width);
    svg.setAttribute('height', height);
    svg.setAttribute('aria-hidden', 'true');
    diagram.append(svg);

    function wire(points) {
      const line = document.createElementNS(svg.namespaceURI, 'polyline');
      line.setAttribute('points', points.map(point => point.join(',')).join(' '));
      svg.append(line);
    }

    function connector(from, to, y, path, mode = 'series') {
      wire([[from, y], [to, y]]);
      const control = button('+', (from + to) / 2, y, 'rbd-connector');
      control.setAttribute('aria-label', '직렬 블록 추가');
      control.style.width = (to - from - 8) + 'px';
      dropTarget(control, path, mode);
    }

    function place(box, x, y, path) {
      if (box.node.kind === 'block') {
        const { node } = box;
        const label = node.name + (node.sourceMissing ? ' · 원본 없음' : '');
        const block = button(label, x + box.width / 2, y, 'rbd-block');
        block.title = label + ' · 병렬 블록 추가';
        dropTarget(block, path, 'parallel');
        block.oncontextmenu = event => {
          if (!locked) showDeleteMenu(event, '블록 삭제', () => save(RbdModel.remove(root, path)));
        };
        const edit = button('편집', x + box.width / 2, y + 21, 'rbd-edit');
        edit.disabled = locked;
        edit.setAttribute('aria-label', box.node.name + ' 편집');
        edit.onclick = () => {
          editing = path;
          editTrigger = edit;
          const linked = Boolean(node.source);
          form.elements.label.value = node.name;
          form.elements.rate.value = node.rate ?? '';
          form.elements.label.readOnly = form.elements.rate.readOnly = linked;
          sourceStatus.hidden = !linked;
          apply.hidden = linked;
          detach.hidden = !linked;
          if (linked) {
            const original = path.reduce((entry, index) => entry.children[index], root);
            const importedRate = original.rate === null ? '미입력' : `${original.rate} (/h)`;
            sourceStatus.textContent = node.sourceMissing ? `SysML 원본을 찾을 수 없습니다. 가져올 당시 고장률 ${importedRate}` :
              `SysML 원본 · ${findSource(node.source).modelName} / ${node.name}`;
          }
          form.hidden = false;
          (linked ? detach : form.elements.label).focus();
        };
        return;
      }
      if (box.node.kind === 'series') {
        let left = x;
        box.children.forEach((child, index) => {
          if (index) connector(left - gap, left, y, [...path, index]);
          place(child, left, y, [...path, index]);
          left += child.width + gap;
        });
        return;
      }
      let top = y - box.height / 2;
      const right = x + box.width;
      box.children.forEach((child, index) => {
        const center = top + child.height / 2;
        const left = x + (box.width - child.width) / 2;
        wire([[x, y], [x + 12, y], [x + 12, center]]);
        connector(x + 12, left, center, [...path, index], 'before');
        connector(left + child.width, right - 12, center, [...path, index], 'after');
        wire([[right - 12, center], [right - 12, y], [right, y]]);
        place(child, left, center, [...path, index]);
        top += child.height;
      });
    }

    const middle = height / 2;
    for (const [label, x] of [['I', 24], ['O', width - 24]]) {
      const terminal = document.createElement('span');
      terminal.className = 'rbd-terminal';
      terminal.textContent = label;
      terminal.style.left = x + 'px';
      terminal.style.top = middle + 'px';
      diagram.append(terminal);
    }
    if (layout) {
      connector(40, 110, middle, [], 'before');
      place(layout, 110, middle, []);
      connector(width - 110, width - 40, middle, [], 'after');
    } else {
      connector(24, width - 24, middle, []);
    }
  }

  form.onsubmit = event => {
    event.preventDefault();
    const label = form.elements.label.value.trim();
    if (!label) return;
    const next = structuredClone(root);
    const block = editing.reduce((node, index) => node.children[index], next);
    if (block.source) return;
    block.name = label;
    block.rate = form.elements.rate.valueAsNumber;
    save(next);
  };
  detach.onclick = () => {
    const next = structuredClone(root);
    const block = editing.reduce((node, index) => node.children[index], next);
    const current = findSource(block.source);
    if (current) Object.assign(block, sourceValues(current.node));
    delete block.source;
    save(next);
  };
  form.querySelector('.rbd-remove').onclick = () => save(RbdModel.remove(root, editing));

  function cancelEdit(restoreFocus = true) {
    if (form.hidden) return false;
    form.hidden = true;
    editing = undefined;
    if (restoreFocus) (editTrigger?.isConnected ? editTrigger : viewport).focus({ preventScroll: true });
    editTrigger = undefined;
    return true;
  }
  form.querySelector('.rbd-cancel').onclick = () => cancelEdit();
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape' && !event.isComposing && cancelEdit()) event.preventDefault();
  });

  function findSource({ modelId, nodeId } = {}) {
    return sources.find(({ node, modelId: id }) => id === modelId && node.id === nodeId);
  }

  function render(p, switching, active, canUndo, canRedo) {
    if (activeProject !== p?.id) {
      activeProject = p?.id;
      selected = undefined;
    }
    const item = current(p);
    const wasLocked = locked;
    locked = switching || !p;
    addDiagram.disabled = switching;
    links.replaceChildren();
    for (const entry of diagrams(p)) {
      const button = sysmlButton(entry.name, () => activate(entry.id));
      function openSettings(event) {
        event.preventDefault();
        if (!locked) showModelDialog(entry);
      }
      button.addEventListener('contextmenu', openSettings);
      button.addEventListener('keydown', event => {
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openSettings(event);
      });
      if (active && entry === item) button.setAttribute('aria-current', 'true');
      links.append(button);
    }
    if (!active) return;

    const name = item?.name ?? (p ? 'RBD 1' : 'RBD · 프로젝트를 먼저 열어 주세요');
    panel.querySelector('h2').textContent = name;
    time = p ? SysmlModel.missionTime(p.workspaceData) : null;
    panel.querySelector('.fta-mission').textContent = p ? `Mission Time ${time} h` : '';
    actions.settings.disabled = locked || !item;
    actions.evaluate.disabled = actions.arrange.disabled = locked;
    actions.undo.disabled = locked || !canUndo;
    actions.redo.disabled = locked || !canRedo;
    palette.disabled = locked;
    const previousSource = sources[select.value];
    sources = p?.models.flatMap(model => model.nodes.filter(node => node.type === 'element')
      .map(node => ({ node, modelId: model.id, modelName: model.name }))) ?? [];
    select.replaceChildren(...sources.map(({ node, modelName }, index) => new Option(modelName + ' / ' + node.name, index)));
    const sourceIndex = sources.findIndex(({ node, modelId }) =>
      modelId === previousSource?.modelId && node.id === previousSource.node.id);
    if (sourceIndex >= 0) select.selectedIndex = sourceIndex;
    select.disabled = importButton.disabled = locked || !sources.length;
    if (!sources.length) setSource('palette');

    root = item?.root ?? null;
    displayRoot = RbdModel.resolve(root, source => {
      const item = findSource(source);
      return item && sourceValues(item.node);
    });
    const key = p && `${p.id}/${item?.id ?? ''}`;
    const shape = JSON.stringify(displayRoot);
    if (renderedId !== key || renderedRoot !== shape || wasLocked !== locked) {
      const restoreFocus = diagram.contains(document.activeElement) || form.contains(document.activeElement);
      cancelEdit(false);
      draw();
      if (restoreFocus) viewport.focus({ preventScroll: true });
      if (renderedId !== key) {
        setZoom(1);
        viewport.scrollTo(0, 0);
      }
    }
    if (renderedId !== key || renderedRoot !== shape || renderedTime !== time) output.textContent = '';
    renderedId = key;
    renderedRoot = shape;
    renderedTime = time;
  }
  function activate(id) { selected = id; navigate('safety-rbd'); }
  return { element: panel, navigation, render, activate };
}
