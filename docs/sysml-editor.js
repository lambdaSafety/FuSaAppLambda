const edgeLabels = Object.freeze({ connector: '커넥터', dependency: 'Dependency' });

function sysmlElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function sysmlButton(label, action, { icon, className, iconOnly } = {}) {
  const button = sysmlElement('button', className);
  button.type = 'button';
  if (icon) button.append(createSysmlIcon(icon));
  if (iconOnly) {
    button.title = label;
    button.setAttribute('aria-label', label);
  } else {
    button.append(document.createTextNode(label));
  }
  button.addEventListener('click', action);
  return button;
}

function createSysmlEditor({ edit, renameModel, removeModel, refreshSelection, missionProfiles }) {
  const { types, modelKinds, limits } = SysmlModel;
  const element = sysmlElement('section', 'sysml-editor');
  const toolbar = sysmlElement('div', 'sysml-editor-toolbar');
  const heading = sysmlElement('h2');
  const modelKind = sysmlElement('span', 'sysml-model-kind');
  const headingGroup = sysmlElement('div', 'sysml-editor-heading');
  headingGroup.append(createSysmlIcon('model'), heading, modelKind);
  const tools = sysmlElement('div', 'sysml-actions');
  const linkButton = sysmlButton('연결', () => linking && relation === 'connector' ? stopLink() : startLink(), { icon: 'connector' });
  const arrangeButton = sysmlButton('Auto Arrange', () => {
    edit(SysmlModel.arrange);
    canvas.setCenter(null);
  }, { icon: 'arrange' });
  arrangeButton.title = '캔버스에 배치된 항목 자동 정렬';
  tools.append(linkButton, arrangeButton, sysmlButton('모델 편집', renameModel),
    sysmlButton('모델 삭제', removeModel, { className: 'sysml-delete' }));
  toolbar.append(headingGroup, tools);

  const panes = sysmlElement('div', 'sysml-panes');
  const workArea = sysmlElement('div', 'sysml-work-area');
  const workHeader = sysmlElement('div', 'sysml-pane-heading');
  const canvasHeading = sysmlElement('h3', '', '다이어그램');
  const canvasStatus = sysmlElement('p', 'sysml-canvas-status');
  canvasStatus.setAttribute('role', 'status');
  workHeader.append(canvasHeading, canvasStatus);

  const sidebar = sysmlElement('aside', 'sysml-properties');
  const splitter = sysmlElement('div', 'sysml-palette-splitter');
  splitter.tabIndex = 0;
  splitter.setAttribute('role', 'separator');
  splitter.setAttribute('aria-orientation', 'vertical');
  splitter.setAttribute('aria-label', '팔레트 및 속성 폭');
  splitter.title = '드래그하거나 ← → 키로 폭 조절';
  const widthKey = 'weblambda.sysml.palette-width';
  const minWidth = 176;
  const maxWidth = 448;
  const maxVisibleWidth = () => Math.max(minWidth, Math.min(maxWidth, Math.floor(panes.clientWidth * .55)));
  let paletteWidth = 240;
  try {
    const storedWidth = Number(localStorage.getItem(widthKey));
    if (Number.isFinite(storedWidth) && storedWidth >= minWidth) paletteWidth = Math.min(maxWidth, storedWidth);
  } catch {}
  function showPaletteWidth(width) {
    paletteWidth = width;
    panes.style.setProperty('--sysml-palette-width', width + 'px');
    splitter.setAttribute('aria-valuenow', String(width));
  }
  function savePaletteWidth() {
    try { localStorage.setItem(widthKey, String(paletteWidth)); } catch {}
  }
  function resizePalette(width) {
    showPaletteWidth(Math.max(minWidth, Math.min(maxVisibleWidth(), Math.round(width))));
  }
  splitter.setAttribute('aria-valuemin', String(minWidth));
  splitter.setAttribute('aria-valuemax', String(maxWidth));
  showPaletteWidth(paletteWidth);
  let drag;
  splitter.onpointerdown = event => {
    if (event.button !== 0 || drag) return;
    drag = { pointer: event.pointerId, x: event.clientX, width: sidebar.getBoundingClientRect().width };
    splitter.focus();
    splitter.setPointerCapture(event.pointerId);
    event.preventDefault();
  };
  splitter.onpointermove = event => {
    if (drag?.pointer === event.pointerId) resizePalette(drag.width + drag.x - event.clientX);
  };
  splitter.onlostpointercapture = event => {
    if (drag?.pointer !== event.pointerId) return;
    drag = null;
    savePaletteWidth();
  };
  splitter.onkeydown = event => {
    const width = sidebar.getBoundingClientRect().width;
    const sizes = { ArrowLeft: width + 16, ArrowRight: width - 16, Home: minWidth, End: maxVisibleWidth() };
    if (!Object.hasOwn(sizes, event.key)) return;
    event.preventDefault();
    resizePalette(sizes[event.key]);
    savePaletteWidth();
  };
  const palette = sysmlElement('div', 'sysml-palette');
  const paletteHeader = sysmlElement('div', 'sysml-pane-heading');
  paletteHeader.append(sysmlElement('h3', '', '팔레트'));
  const paletteItems = sysmlElement('div', 'sysml-palette-items');
  const propertyHeader = sysmlElement('div', 'sysml-pane-heading');
  propertyHeader.append(sysmlElement('h3', '', '속성'));
  const properties = sysmlElement('div', 'sysml-property-fields');
  palette.append(paletteHeader, paletteItems);
  sidebar.append(palette, propertyHeader, properties);

  const menu = sysmlElement('div', 'sysml-context-menu');
  menu.hidden = true;
  menu.setAttribute('role', 'menu');
  menu.setAttribute('aria-label', '모델 항목 메뉴');

  let model = null;
  let selection = null;
  let linking = false;
  let connectFrom = null;
  let connectorParentId = null;
  let relation = 'connector';
  let message = '';
  let restoreFocus = null;
  let inspectorKey = '';

  const fields = [];

  const canvas = createSysmlCanvas({
    kindIcon: createSysmlIcon,
    onDrop: drop,
    onSelect: (item) => {
      if (linking && !connectFrom && item?.kind === 'node') startLink(item.id, connectorParentId, relation);
      else select(item);
    },
    onMove: (id, { x, y }, targetId) => {
      selection = { kind: 'node', id };
      edit((draft) => SysmlModel.moveNode(draft, id, x, y, targetId));
    },
    onResize: (id, size) => {
      selection = { kind: 'node', id };
      edit(draft => Object.assign(draft.nodes.find(node => node.id === id), size));
    },
    onConnect: connect,
    onLinkCancelled: () => stopLink(),
    onCanvasMenu: showMenu
  });
  tools.append(canvas.zoomControls);
  workArea.append(workHeader, canvas.element);
  panes.append(workArea, splitter, sidebar);
  element.append(toolbar, panes, menu);

  function setMessage(text) {
    message = text;
    paintCanvas();
  }

  function paintCanvas() {
    if (!model) return;
    const from = model.nodes.find((node) => node.id === connectFrom);
    const count = model.nodes.filter((node) => node.x !== null).length;
    canvasStatus.textContent = message || (linking
      ? (from ? `${from.name} → 연결할 항목을 선택하세요.` : '시작 항목을 선택하세요.')
      : `${count}개 배치 · 연결 ${model.connectors.length}개`);
    linkButton.setAttribute('aria-pressed', String(linking && relation === 'connector'));
    arrangeButton.disabled = !count;
    canvas.render({ model, selection, connectFrom, linking });
  }

  function newPoint(size, nodes = model.nodes) {
    const center = canvas.getCenter();
    const x = Math.max(0, Math.min(limits.maxCoordinate, center.x - size.width / 2));
    let y = Math.max(0, center.y - size.height / 2);
    const sameColumn = nodes.filter((node) => node.x !== null && node.x - 16 < x + size.width && x < node.x + node.width + 16)
      .sort((first, second) => first.y - second.y);
    for (const node of sameColumn) {
      if (y + size.height + 16 <= node.y) break;
      y = Math.max(y, node.y + node.height + 16);
    }
    return { x: Math.round(x), y: Math.round(Math.min(y, limits.maxCoordinate)) };
  }

  function createNode(type, requestedParent, point, useRootFallback = false) {
    let parentId = requestedParent;
    if (useRootFallback && !SysmlModel.allowedTypes(model, parentId).includes(type)) parentId = null;
    const node = edit((draft) => SysmlModel.addNode(draft, type, parentId, point));
    if (node) {

      select({ kind: 'node', id: node.id });
      if (point) canvas.centerOn(node.id);
    }
  }

  function startLink(id = null, parentId = id, nextRelation = 'connector') {
    relation = nextRelation;
    connectorParentId = parentId;
    linking = true;
    connectFrom = id;
    setMessage('');
  }

  function stopLink(render = true) {
    linking = false;
    connectFrom = null;
    connectorParentId = null;
    message = '';
    if (render) paintCanvas();
  }

  function connect(sourceId, targetId) {
    if (SysmlModel.duplicateConnection(model, sourceId, targetId, relation)) {
      stopLink();
      window.alert('두 항목 사이에 이미 커넥터가 있습니다.');
      return;
    }
    const edge = edit((draft) => {
      for (const id of new Set([sourceId, targetId])) {
        const node = draft.nodes.find((item) => item.id === id);
        if (node?.x === null) {
          const point = newPoint(node, draft.nodes);
          SysmlModel.moveNode(draft, id, point.x, point.y);
        }
      }
      return SysmlModel.connect(draft, sourceId, targetId, connectorParentId, relation);
    });
    stopLink(false);
    select(edge ? { kind: 'edge', id: edge.id } : null);
  }

  function select(item) {
    selection = item;
    message = '';
    refreshSelection();
    renderProperties();
    paintCanvas();
  }

  function selectTree(item) {
    if (linking && item?.kind === 'node') {
      if (connectFrom) connect(connectFrom, item.id);
      else startLink(item.id, connectorParentId, relation);
      return;
    }
    select(item);
    if (item?.kind === 'node') canvas.centerOn(item.id);
  }

  function drop(item, point, nodeId) {
    if (item.kind === 'palette') {
      if (item.type in edgeLabels) startLink(nodeId, nodeId, item.type);
      else if (types[item.type]) createNode(item.type, nodeId || selectedNodeId(), point, true);
    } else if (item.kind === 'tree' && item.modelId === model.id && model.nodes.some((node) => node.id === item.id)) {
      edit((draft) => SysmlModel.moveNode(draft, item.id, point.x, point.y, nodeId));
      select({ kind: 'node', id: item.id });
    }
  }

  function selectedNodeId() {
    return selection?.kind === 'node' ? selection.id : null;
  }

  const paletteTypes = [...Object.keys(types), ...Object.keys(edgeLabels)];
  for (const type of paletteTypes) {
    const label = edgeLabels[type] ?? types[type].label;
    const item = sysmlButton('', () => {
      if (type in edgeLabels) startLink(selectedNodeId(), selection?.id ?? null, type);
      else createNode(type, selection?.id ?? null, newPoint(types[type]), true);
    }, { icon: type });
    item.append(sysmlElement('span', 'sysml-palette-label', label));
    item.draggable = true;
    item.title = `${label} 추가 · 클릭하거나 캔버스로 끌어 놓기`;
    item.addEventListener('dragstart', (event) => setSysmlDragData(event, { kind: 'palette', type }));
    paletteItems.append(item);
  }

  function showMenu(event, parentId, point = null, edgeId = null) {
    event.preventDefault();
    menu.replaceChildren();
    restoreFocus = document.activeElement;
    const row = (label, action, icon) => {
      const button = sysmlButton(label, () => {
        hideMenu();
        action();
      }, { icon });
      button.setAttribute('role', 'menuitem');
      menu.append(button);
    };
    const itemId = edgeId ?? parentId;
    if (!edgeId && SysmlModel.isFailureNode(model.nodes.find(node => node.id === itemId))) {
      row('Failure Net', () => showFailureNet(itemId), 'dependency');
    }
    for (const type of SysmlModel.allowedTypes(model, itemId)) {
      row(`${types[type].label} 추가`, () => createNode(type, itemId, point), type);
    }
    for (const [type, label] of Object.entries(edgeLabels)) {
      row(`${label} 추가`, () => startLink(parentId, itemId, type), type);
    }
    if (itemId) row('항목 삭제', () => deleteItem(itemId));
    else if (!point) {
      row('모델 편집', renameModel);
      row('모델 삭제', removeModel);
    }
    const trigger = event.currentTarget?.getBoundingClientRect?.();
    const x = event.clientX || trigger?.left || 8;
    const y = event.clientY || trigger?.bottom || 8;
    menu.hidden = false;
    menu.style.left = `${Math.max(8, Math.min(x, window.innerWidth - menu.offsetWidth - 8))}px`;
    menu.style.top = `${Math.max(8, Math.min(y, window.innerHeight - menu.offsetHeight - 8))}px`;
    menu.querySelector('button')?.focus();
  }

  function hideMenu(focus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    if (focus && restoreFocus?.isConnected) restoreFocus.focus();
  }

  document.addEventListener('pointerdown', (event) => {
    if (!menu.contains(event.target)) hideMenu();
  });
  menu.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      hideMenu(true);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const buttons = [...menu.querySelectorAll('button')];
      const delta = event.key === 'ArrowDown' ? 1 : -1;
      buttons[(buttons.indexOf(document.activeElement) + buttons.length + delta) % buttons.length]?.focus();
    }
  });

  function deleteItem(id) {
    const item = [...model.nodes, ...model.connectors].find(candidate => candidate.id === id);
    if (item && [...model.nodes, ...model.connectors].some(candidate => candidate.parentId === id) &&
        !window.confirm(`‘${item.name || "커넥터"}’과 하위 항목을 삭제할까요?`)) return;
    edit((draft) => SysmlModel.removeItem(draft, id));
  }

  function failureContext(node, items) {
    const names = [];
    for (let parent = items.get(node.parentId); parent; parent = items.get(parent.parentId)) {
      if (parent.name) names.unshift(parent.name);
    }
    return names.join(' › ');
  }

  function showFailureNet(rootId) {
    const dialog = sysmlElement('dialog', 'sysml-dialog failure-net-dialog');
    const title = sysmlElement('h2', '', 'Failure Net');
    title.id = 'sysml-failure-net-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const viewport = sysmlElement('div', 'failure-net-viewport');
    viewport.tabIndex = 0;
    viewport.setAttribute('role', 'region');
    viewport.setAttribute('aria-label', '고장 원인과 결과 연결망');
    const diagram = sysmlElement('div', 'failure-net-diagram');
    viewport.append(diagram);
    const zoom = bindDiagramZoom(viewport, diagram);
    const description = sysmlElement('p', 'sysml-prompt');
    const actions = sysmlElement('div', 'sysml-actions');
    actions.append(sysmlButton('닫기', () => dialog.close()));
    dialog.append(title, description, zoom.controls, viewport, actions);
    const items = new Map([...model.nodes, ...model.connectors].map(item => [item.id, item]));

    function draw(id) {
      const net = SysmlModel.failureNet(model, id);
      description.textContent = items.get(id).name + (net.edges.length
        ? ' · 오른쪽 원인에서 왼쪽 결과로 흐릅니다. 고장을 선택하면 그 고장을 중심으로 다시 표시합니다.'
        : ' · 연결된 원인 또는 결과가 없습니다.');
      const columns = new Map();
      for (const { node, layer } of net.layers) {
        if (!columns.has(layer)) columns.set(layer, []);
        columns.get(layer).push(node);
      }
      const layers = [...columns.keys()].sort((a, b) => b - a);
      const maxRows = Math.max(...[...columns.values()].map(column => column.length));
      const width = layers.length * 286 + 20;
      const height = maxRows * 112 + 20;
      Object.assign(diagram.style, { width: width + 'px', height: height + 'px' });
      const cards = document.createDocumentFragment();
      const points = new Map();
      for (const [column, layer] of layers.entries()) {
        const nodes = columns.get(layer);
        nodes.forEach((node, index) => {
          const x = column * 286 + 20;
          const y = (maxRows - nodes.length) * 56 + index * 112 + 20;
          points.set(node.id, { x, y });
          const card = sysmlButton('', () => { draw(node.id); viewport.focus(); }, { className: 'failure-net-card' });
          const context = failureContext(node, items);
          card.title = [context, node.name].filter(Boolean).join(' › ');
          card.setAttribute('aria-pressed', String(node.id === id));
          Object.assign(card.style, { left: x + 'px', top: y + 'px' });
          if (context) card.append(sysmlElement('span', 'failure-net-context', context));
          const label = sysmlElement('strong', '', node.name);
          label.prepend(createSysmlIcon(node.type));
          card.append(label, sysmlElement('span', 'failure-net-context', types[node.type].label));
          cards.append(card);
        });
      }
      function svg(tag, attrs) {
        const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
        for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
        return el;
      }
      const arrows = svg('svg', { width, height, 'aria-hidden': 'true' });
      const defs = svg('defs', {});
      const marker = svg('marker', { id: 'failure-net-arrow', viewBox: '0 0 10 10',
        refX: 9, refY: 5, markerWidth: 6, markerHeight: 6, orient: 'auto' });
      marker.append(svg('path', { d: 'M0 0L10 5L0 10Z', fill: '#516b7b' }));
      defs.append(marker);
      arrows.append(defs);
      for (const edge of net.edges) {
        const from = points.get(edge.sourceId);
        const to = points.get(edge.targetId);
        const offset = from.x > to.x ? 53 : 39;
        const startY = from.y + offset;
        const endY = to.y + offset;
        let path;
        if (from.x === to.x) {
          const x = from.x + 220;
          const targetY = startY === endY ? endY - 21 : endY;
          path = `M ${x} ${startY} C ${x + 40} ${startY}, ${x + 40} ${targetY}, ${x} ${targetY}`;
        } else {
          const startX = from.x < to.x ? from.x + 220 : from.x;
          const endX = from.x < to.x ? to.x : to.x + 220;
          const middle = (startX + endX) / 2;
          path = `M ${startX} ${startY} C ${middle} ${startY}, ${middle} ${endY}, ${endX} ${endY}`;
        }
        arrows.append(svg('path', { d: path, fill: 'none', stroke: '#516b7b',
          'stroke-width': 1.7, 'marker-end': 'url(#failure-net-arrow)' }));
      }
      diagram.replaceChildren(arrows, cards);
      const center = points.get(id);
      viewport.scrollTo((center.x + 110) * zoom.get() - viewport.clientWidth / 2,
        (center.y + 42) * zoom.get() - viewport.clientHeight / 2);
    }

    dialog.addEventListener('close', () => { dialog.remove(); restoreFocus?.focus(); }, { once: true });
    document.body.append(dialog);
    dialog.showModal();
    draw(rootId);
    viewport.focus({ preventScroll: true });
  }

  function renderFailureRelations(container, item) {
    const net = SysmlModel.failureNet(model, item.id);
    const items = new Map([...model.nodes, ...model.connectors].map(entry => [entry.id, entry]));
    container.replaceChildren(sysmlElement('legend', '', '관련 고장'));
    for (const [label, edges, endpoint, isCause] of [
      ['원인', net.causes, 'sourceId', true], ['결과', net.effects, 'targetId', false]
    ]) {
      const row = sysmlElement('div', 'failure-relations-row');
      row.append(sysmlElement('strong', '', label));
      const linked = new Set(edges.map(edge => edge[endpoint]));
      if (linked.size) {
        const list = sysmlElement('ul');
        for (const id of linked) {
          const other = items.get(id);
          const caption = [failureContext(other, items), other.name].filter(Boolean).join(' › ');
          const li = sysmlElement('li');
          li.append(sysmlButton(caption, () => selectTree({ kind: 'node', id }), { icon: other.type }));
          list.append(li);
        }
        row.append(list);
      } else row.append(sysmlElement('p', 'sysml-prompt', '연결 없음'));
      const options = model.nodes.filter(node => node.id !== item.id && SysmlModel.isFailureNode(node) && !linked.has(node.id));
      if (options.length) {
        const picker = sysmlElement('select');
        picker.setAttribute('aria-label', label + ' 고장 선택');
        picker.add(new Option(label + ' 고장 선택', ''));
        for (const node of options) picker.add(new Option([failureContext(node, items), node.name].filter(Boolean).join(' › '), node.id));
        const add = sysmlButton(label + ' 추가', () => {
          if (!picker.value) return;
          const [source, target] = isCause ? [picker.value, item.id] : [item.id, picker.value];
          edit(draft => SysmlModel.connect(draft, source, target, null, 'dependency'));
        });
        add.disabled = true;
        picker.onchange = () => { add.disabled = !picker.value; };
        const controls = sysmlElement('div', 'failure-relation-controls');
        controls.append(picker, add);
        row.append(controls);
      }
      container.append(row);
    }
  }

  function showHandbookSettings(item) {
    const dialog = sysmlElement('dialog', 'sysml-dialog handbook-wizard');
    const form = sysmlElement('form');
    const title = sysmlElement('h2', '', '고장률 예측 모델 마법사');
    title.id = 'sysml-handbook-title';
    dialog.setAttribute('aria-labelledby', title.id);

    const steps = ['부품 선택', '운전 조건', '계산 검토'];
    const progress = sysmlElement('ol', 'handbook-steps');
    const body = sysmlElement('section', 'handbook-body');
    const error = sysmlElement('output', 'handbook-error');
    error.setAttribute('role', 'alert');
    const actions = sysmlElement('div', 'sysml-actions');
    const back = sysmlButton('이전', () => { step--; render(); });
    const next = sysmlElement('button', '', '다음');
    next.type = 'submit';
    actions.append(sysmlButton('취소', () => dialog.close()), back, next);
    form.append(title, progress, body, error, actions);

    const saved = item.handbookSettings;
    const standards = Object.values(FailureRateHandbooks);
    let handbook = Object.hasOwn(FailureRateHandbooks, saved?.handbook) ? saved.handbook : 'IEC 61709:2017';
    let catalog = FailureRateHandbooks[handbook];
    let selected = catalog.models.find(entry => entry.id === saved?.modelId);
    let category = selected?.category ?? '';
    let values = { amount: 1, ...structuredClone(saved?.inputs ?? {}) };
    let referenceSource = saved?.referenceSource ?? '';
    let missionProfile = saved?.missionProfile ?? '';
    const profiles = missionProfiles().profiles;
    const sourceLabel = (profile, cycle, index) => profile.name + ' / ' + (cycle.name || '사이클 ' + (index + 1));
    let profileKey = '';
    let cycleKey = '';
    if (missionProfile) {
      const matches = profiles.flatMap((profile, profileIndex) => (profile.cycles ?? []).flatMap((cycle, cycleIndex) =>
        sourceLabel(profile, cycle, cycleIndex) === missionProfile &&
        cycle.ambient === values.Theta_ambient && cycle.self === values.deltaTheta
          ? [[String(profileIndex), String(cycleIndex)]] : []));
      if (matches.length === 1) [profileKey, cycleKey] = matches[0];
    }
    let result;
    let step = 0;

    function field(label, control) {
      const wrapper = sysmlElement('label', 'sysml-field', label);
      wrapper.append(control);
      body.append(wrapper);
      return control;
    }

    function select(label, choices, value) {
      const control = field(label, sysmlElement('select'));
      control.required = true;
      control.add(new Option('선택하세요', ''));
      for (const [key, caption] of choices) control.add(new Option(caption, key));
      control.value = value;
      return control;
    }

    function choicesFor(key, inputs) {
      const source = selected.choices?.[key];
      return typeof source === 'function' ? source(inputs) : source;
    }

    function changeChoice(key, value) {
      const previous = { ...values };
      values[key] = value;
      if (previous[key] !== value) {
        for (const dependent of selected.clearOnChoice?.[key] ?? []) delete values[dependent];
      }
      for (const optionKey of Object.keys(selected.choices)) {
        if (optionKey === key || values[optionKey] === undefined) continue;
        const match = entry => entry[0] === values[optionKey];
        const before = choicesFor(optionKey, previous)?.find(match);
        const after = choicesFor(optionKey, values)?.find(match);
        if (!after || before?.[1] !== after[1]) delete values[optionKey];
      }
      if (selected.operatingBasis?.(previous) !== selected.operatingBasis?.(values) && Array.isArray(values.operatingCycles))
        values.operatingCycles = values.operatingCycles.map(row => ({ ...row, ambient: undefined }));
    }

    function thermalCycleFields() {
      const cycles = values.thermalCycles ??= [{}];
      const group = sysmlElement('fieldset', 'handbook-thermal-cycles');
      group.append(sysmlElement('legend', '', '열 사이클 조건'));
      group.append(sysmlElement('p', '', '운전 단계별 연간 반복 횟수와 온도 진폭을 입력하세요. On/Off 단계는 PCB 주변 온도와 외기 온도의 차이를 사용합니다.'));
      const rows = sysmlElement('div');
      function drawRows() {
        rows.replaceChildren();
        for (const [index, cycle] of cycles.entries()) {
          const row = sysmlElement('div', 'sysml-field-pair');
          for (const [key, label] of [['annualCycles', '연간 사이클 수'], ['deltaT', '온도 진폭 ΔT (°C)']]) {
            const wrapper = sysmlElement('label', 'sysml-field', (index + 1) + '. ' + label);
            const input = sysmlElement('input');
            Object.assign(input, { type: 'number', min: 0, step: 'any', required: true, value: cycle[key] ?? '' });
            input.oninput = () => { cycle[key] = input.valueAsNumber; };
            wrapper.append(input);
            row.append(wrapper);
          }
          const remove = sysmlButton('행 삭제', () => {
            cycles.splice(index, 1);
            drawRows();
            rows.querySelector('input')?.focus();
          });
          remove.disabled = cycles.length === 1;
          row.append(remove);
          rows.append(row);
        }
      }
      group.append(rows, sysmlButton('열 사이클 추가', () => {
        cycles.push({});
        drawRows();
        rows.children[cycles.length - 1].querySelector('input').focus();
      }));
      drawRows();
      body.append(group);
    }

    function operatingCycleFields(kind) {
      const cycles = values.operatingCycles ??= [{}];
      const group = sysmlElement('fieldset', 'handbook-thermal-cycles');
      group.append(sysmlElement('legend', '', '내부 운전 시간 구간'));
      const basis = selected.operatingBasis?.(values);
      const configured = typeof selected.operatingFields === 'function' ? selected.operatingFields(values) : selected.operatingFields;
      const fields = configured ?? (kind === 'tr-duty' ? ['ambient', 'tau'] :
        ['ambient', 'self', 'tau', ...(kind === 'iec-duty' && selected.voltage ? ['operatingVoltage'] : [])]);
      const rows = sysmlElement('div');

      function drawRows() {
        rows.replaceChildren();
        for (const [index, cycle] of cycles.entries()) {
          const row = sysmlElement('div', 'sysml-field-pair');
          for (const key of fields) {
            const [label, unit] = HandbookMission.rowFields[key];
            const caption = key === 'ambient' ? (basis === 'case' ? '케이스 온도' : '부품 주변 온도') : label;
            const wrapper = sysmlElement('label', 'sysml-field', (index + 1) + '. ' + caption + (unit ? ' (' + unit + ')' : ''));
            const input = sysmlElement('input');
            if (key === 'lampOn') {
              input.type = 'checkbox';
              input.checked = cycle.lampOn === true;
              cycle.lampOn = input.checked;
              input.onchange = () => { cycle.lampOn = input.checked; };
            } else {
              Object.assign(input, { type: 'number', min: key === 'ambient' ? -273 : 0, step: 'any',
                required: ['ambient', 'tau', 'power'].includes(key) || (kind !== 'tr-duty' && key === 'self'),
                value: cycle[key] ?? '' });
              if (key === 'tau') input.max = 1;
              input.oninput = () => { cycle[key] = input.value === '' ? undefined : input.valueAsNumber; };
            }
            wrapper.append(input);
            row.append(wrapper);
          }
          const remove = sysmlButton('행 삭제', () => { cycles.splice(index, 1); drawRows(); rows.querySelector('input')?.focus(); });
          remove.disabled = cycles.length === 1;
          row.append(remove);
          rows.append(row);
        }
      }

      const add = sysmlButton('운전 구간 추가', () => {
        cycles.push({});
        drawRows();
        rows.lastElementChild.querySelector('input').focus();
      });
      group.append(rows, add);
      drawRows();
      body.append(group);
    }

    function missionFields(kind) {
      if (!kind) return;
      const importedIndex = profiles.findIndex(profile => profile.name === missionProfile);
      const picker = select('미션 프로파일 가져오기', profiles.map(({ name }, index) => [String(index), name]),
        kind === 'temperature' ? profileKey : importedIndex < 0 ? '' : String(importedIndex));
      picker.options[0].text = '직접 입력';
      picker.required = false;
      picker.dataset.handbookProfile = '';
      picker.onchange = () => {
        const profile = picker.value === '' ? undefined : profiles[Number(picker.value)];
        if (kind === 'temperature') {
          clearTemperatureSource();
          profileKey = picker.value;
          cycleKey = '';
        } else {
          missionProfile = profile?.name ?? '';
          if (profile) {
            const imported = HandbookMission.profileRows(profile, kind, selected.operatingBasis?.(values));
            for (const [key, rows] of Object.entries(imported)) values[key] = rows.length ? rows : [{}];
            if (kind === 'iec-duty') values.rho ??= .1;
          } else if (['iec-duty', 'mil-lamp-duty', 'sn-mean-duty'].includes(kind)) {
            delete values.operatingCycles;
            delete values.nominalCycle;
            delete values.rho;
            delete values.milEquipmentDuty;
          }
        }
        render({ focus: false });
        (body.querySelector('[data-mission-cycle]') ?? body.querySelector('[data-handbook-profile]'))?.focus();
      };
      if (kind === 'temperature' && profileKey !== '') {
        const profile = profiles[Number(profileKey)];
        const cycles = profile?.cycles ?? [];
        const eligible = cycles.flatMap((cycle, index) =>
          Number.isFinite(cycle.ambient) && Number.isFinite(cycle.self)
            ? [[String(index), cycle.name || '사이클 ' + (index + 1)]] : []);
        if (eligible.length) {
          const cyclePicker = select('내부 운전 사이클', eligible, cycleKey);
          cyclePicker.dataset.missionCycle = '';
          cyclePicker.onchange = () => {
            clearTemperatureSource();
            cycleKey = cyclePicker.value;
            if (cycleKey !== '') {
              const index = Number(cycleKey);
              const cycle = cycles[index];
              missionProfile = sourceLabel(profile, cycle, index);
              values.Theta_ambient = cycle.ambient;
              values.deltaTheta = cycle.self;
            }
            render({ focus: false });
            body.querySelector('[data-mission-cycle]')?.focus();
          };
        } else {
          next.disabled = true;
          body.append(sysmlElement('p', '', '이 프로파일에 사용할 수 있는 내부 운전 사이클이 없습니다.'));
        }
      }
      if (kind === 'iec-duty' && Array.isArray(values.operatingCycles)) {
        body.append(sysmlElement('p', '', '각 운전 구간의 FIT를 시간 비율로 가중합니다. 남은 시간은 휴면입니다. 정상 스트레스 행과 휴면 고장률 비를 지정하세요. 전압은 구간별로 지정하거나 공통값을 사용합니다.'));
      }
      if (kind === 'mil-lamp-duty' && Array.isArray(values.operatingCycles)) body.append(sysmlElement('p', '',
        '램프가 실제로 점등된 구간을 표시하고, 전체 달력 시간 대비 장비 가동 비율을 입력하세요. 두 시간 값의 기준 기간을 같게 사용하세요.'));
      if (kind === 'sn-mean-duty' && Array.isArray(values.operatingCycles)) body.append(sysmlElement('p', '',
        '운전 시간 비율로 평균 소자 온도를 계산하여 온도 보정에 사용합니다. 휴면 시간은 이 연속 운전 모델의 평균에 포함되지 않습니다.'));
      if (kind.startsWith('tr-')) body.append(sysmlElement('p', '', '프로파일의 연간 횟수와 휴면 단계의 외기 진폭을 가져옵니다. On/Off 단계의 온도 진폭은 부품별 수식에 맞춰 입력하세요.'));
      if (missionProfile) {
        const context = sysmlElement('p', 'handbook-context', '가져온 프로파일 · ' + missionProfile);
        context.dataset.temperatureSource = '';
        body.append(context);
      }
    }

    function render({ focus = true } = {}) {
      error.textContent = '';
      progress.replaceChildren(...steps.map((label, index) => {
        const li = sysmlElement('li', '', label);
        if (index === step) li.setAttribute('aria-current', 'step');
        return li;
      }));
      body.replaceChildren();
      back.hidden = step === 0;
      next.textContent = step === 2 ? '완료' : '다음';
      next.disabled = step === 0 && !selected;

      if (step === 0) {
        body.append(sysmlElement('p', 'handbook-context', handbook + ' · ' + item.name));
        const standard = select('표준', standards.map(({ label }) => [label, label]), handbook);
        standard.options[0].remove();
        standard.onchange = () => {
          handbook = standard.value;
          catalog = FailureRateHandbooks[handbook];
          category = '';
          selectModel(undefined);
          render();
        };
        if (!catalog.categories.length) {
          body.append(sysmlElement('p', '', catalog.note));
          if (focus) standard.focus();
          return;
        }
        const categories = catalog.categories;
        const group = select('부품 분류', categories.map(({ label }) => [label, label]), category);
        group.onchange = () => {
          category = group.value;
          selectModel(undefined);
          render();
          body.querySelectorAll('select')[category ? 2 : 1]?.focus();
        };
        if (category) {
          const classification = categories.find(entry => entry.label === category);
          const types = catalog.models.filter(entry => entry.category === category);
          if (types.length) {
            const type = select('세부 유형', types.map(entry => [entry.id, entry.label]), selected?.id);
            type.onchange = () => {
              selectModel(types.find(entry => entry.id === type.value));
              next.disabled = !selected;
            };
            if (classification.note) body.append(sysmlElement('p', 'handbook-context', classification.note));
          } else {
            if (classification.types.length) {
              const type = select('세부 유형', classification.types.map(label => [label, label]), '');
              type.required = false;
            }
            body.append(sysmlElement('p', 'handbook-context', classification.source));
            body.append(sysmlElement('p', '', classification.note ?? '이 부품군의 계산 모델은 아직 연결되지 않았습니다.'));
          }
        }
      } else if (step === 1) {
        body.append(sysmlElement('p', 'handbook-context', selected.label + ' · ' + selected.section));
        if (!selected.formula || selected.referenceInput) {
          body.append(sysmlElement('p', '', '선택한 부품의 기준 조건에 해당하는 제조사 또는 현장 데이터를 FIT로 입력하세요.'));
        } else if (selected.baseFit !== undefined) {
          body.append(sysmlElement('p', '', '원문 표의 기준 고장률 · ' + Number(selected.baseFit.toPrecision(8)) + ' FIT'));
        }
        if (selected.note) body.append(sysmlElement('p', '', selected.note));
        if (selected.profileNote) body.append(sysmlElement('p', '', selected.profileNote));
        const referenceLoad = selected.voltageTable ? ' · 정격 전압' :
          selected.voltage ? ' · 정격 전압의 ' + selected.voltage[0] * 100 + '%' :
          selected.Theta_ref === 40 ? '' : ' · 주변 40 °C에서 정격 전력의 50%';
        if (selected.Theta_ref !== undefined) body.append(sysmlElement('p', '', (selected.junction ? '기준 접합 온도 ' : '기준 소자 온도 ') +
          selected.Theta_ref + ' °C' + (selected.junction && !selected.voltage ? '' : referenceLoad)));
        if (selected.junction) body.append(sysmlElement('p', '',
          '자체 발열 온도 상승에는 부품 주변에서 접합부까지의 온도 차이를 입력하세요 (식 15).'));
        if (selected.voltageTable) body.append(sysmlElement('p', '',
          '제조사 허용 범위 안에서 표 61에 있는 전압비를 선택하세요. 적용 시간은 점등 시간입니다.'));
        if (!selected.formula || selected.referenceInput) {
          const source = field('기준 고장률 출처', sysmlElement('input'));
          Object.assign(source, { required: true, maxLength: limits.maxTextLength, value: referenceSource,
            placeholder: '데이터 문서 또는 현장 데이터 식별자' });
          source.oninput = () => { referenceSource = source.value; };
        }
        const kind = HandbookMission.profileKind(selected, values);
        missionFields(kind);
        const modelFields = catalog.fieldsFor?.(selected) ?? catalog.fields;
        for (const key of catalog.inputKeys(selected, values)) {
          const [label, unit, min] = modelFields[key];
          const choices = choicesFor(key, values);
          if (choices) {
            const option = select(label, choices.map(([id, caption]) => [String(id), caption]),
              String(values[key] ?? ''));
            option.dataset.catalogOption = key;
            option.onchange = () => {
              changeChoice(key, option.value === '' ? undefined : Number(option.value));
              if (typeof selected.inputKeys === 'function' || typeof selected.profileKind === 'function' ||
                  Object.values(selected.choices).some(choice => typeof choice === 'function')) {
                render({ focus: false });
                body.querySelector('[data-catalog-option="' + key + '"]')?.focus();
              }
            };
            continue;
          }
          if (key === 'electricalEnvironment') {
            const environment = select(label, catalog.electricalEnvironments.map(([id, caption]) =>
              [String(id), caption]), String(values[key] ?? ''));
            environment.onchange = () => { values[key] = environment.value === '' ? undefined : Number(environment.value); };
            continue;
          }
          if (key === 'voltageRatio') {
            const ratio = select(label, selected.voltageTable.map(([value]) =>
              [String(value), value === 0.7 ? '≤ 0.70' : value.toFixed(2)]), String(values[key] ?? ''));
            ratio.onchange = () => { values[key] = ratio.value ? Number(ratio.value) : undefined; };
            continue;
          }
          const input = field(label + ' (' + key + ', ' + unit + ')', sysmlElement('input'));
          Object.assign(input, { type: 'number', required: true, min, step: key === 'amount' ? '1' : 'any',
            value: values[key] ?? '' });
          input.oninput = () => {
            values[key] = input.valueAsNumber;
            if (missionProfile && (key === 'Theta_ambient' || key === 'deltaTheta')) {
              missionProfile = '';
              profileKey = '';
              cycleKey = '';
              body.querySelector('[data-handbook-profile]').value = '';
              body.querySelector('[data-mission-cycle]')?.closest('label').remove();
              body.querySelector('[data-temperature-source]')?.remove();
            }
          };
        }
        if (['tr-duty', 'temperature-duty'].includes(kind) ||
            (['iec-duty', 'mil-lamp-duty', 'sn-mean-duty'].includes(kind) && Array.isArray(values.operatingCycles))) operatingCycleFields(kind);
        if (kind === 'tr-duty' || kind === 'tr-cycling') thermalCycleFields();
      } else {
        body.append(sysmlElement('p', 'handbook-context', selected.category + ' › ' + selected.label));
        const format = value => String(Number(value.toPrecision(8)));
        body.append(sysmlElement('strong', 'handbook-result', format(result.fit) + ' FIT'));
        const formula = result.formula ?? selected.formula ?? (selected.voltageTable ? 'λ = λ_ref × π_U × amount' :
          selected.voltage ? 'λ = λ_ref × π_T × π_U × amount' : 'λ = λ_ref × π_T × amount');
        body.append(sysmlElement('p', '', formula));
        const rows = [
          ['계산 근거', handbook + ' · ' + selected.section +
            (selected.formula ? '' : selected.voltageTable ? ' · 식 (36)' : ' · ' + (result.pi_T_source ?? '식 (6)') + (selected.voltage ? ', 식 (3)' : '') +
              (selected.equation ? ', (' + selected.equation + ')' : ''))],
          ['기준 고장률 출처', referenceSource],
          ...(result.source ? [['미션 프로파일 수식 근거', result.source]] : []),
          ...((result.baseFit ?? selected.baseFit) === undefined ? [] :
            [['기준 고장률', format(result.baseFit ?? selected.baseFit) + ' FIT']]),
          ...(missionProfile ? [['가져온 미션 프로파일', missionProfile]] : []),
          ...Object.entries(result.inputs).flatMap(([key, value]) => {
            const fields = catalog.fieldsFor?.(selected) ?? catalog.fields;
            const choices = choicesFor(key, result.inputs);
            if (choices) return [[fields[key][0], choices.find(([id]) => id === value)?.[1] ?? String(value)]];
            if (key === 'operatingCycles') return value.map((row, index) =>
              ['운전 구간 ' + (index + 1), Object.entries(row).filter(([, entry]) => Number.isFinite(entry) || typeof entry === 'boolean')
                .map(([name, entry]) => (HandbookMission.rowFields[name]?.[0] ?? name) + ' ' +
                  (typeof entry === 'boolean' ? entry ? '예' : '아니요' : entry)).join(' · ')]);
            if (key === 'thermalCycles') return value.map(({ annualCycles, deltaT }, index) =>
              ['열 사이클 ' + (index + 1), annualCycles + ' 회/년 · ΔT ' + deltaT + ' °C']);
            if (key === 'electricalEnvironment') return [['전기 환경', catalog.electricalEnvironments.find(([id]) => id === value)[1]]];
            if (key === 'voltageRatio') return [['U_op / U_rat', value === 0.7 ? '≤ 0.70' : value.toFixed(2)]];
            return [[key, value + ' ' + (fields[key]?.[1] ?? '')]];
          }),
          ...(selected.Theta_ref === undefined ? [] : [['Θ_ref', selected.Theta_ref + ' °C']])
        ];
        if (selected.temperature && Number.isFinite(result.Theta_op)) rows.push(['Θ_op', result.Theta_op + ' °C'],
          ['A / Ea1 / Ea2', selected.temperature.map(value => value ?? '—').join(' / ')], ['π_T', format(result.pi_T)]);
        if (selected.voltageTable) rows.push(['π_U', format(result.pi_U)]);
        if (result.factors) rows.push(...result.factors.map(([label, value]) => [label, format(value)]));
        if (selected.cyclingCoefficient) rows.push(['k', String(selected.cyclingCoefficient)],
          ['열 사이클 항 Σ', format(result.cyclingSum)], ['열 사이클 보정계수', format(result.multiplier)]);
        if (selected.pi_I !== undefined) rows.push(['π_I', String(selected.pi_I)]);
        if (result.eosFit !== undefined) rows.push(['λ_EOS', format(result.eosFit) + ' FIT']);
        if (selected.voltage && Number.isFinite(result.U_ref)) rows.push(['U_ref', format(result.U_ref) + ' V'],
          ['C_2 / C_3', selected.voltage.slice(1).join(' / ')], ['π_U', format(result.pi_U)]);
        const details = sysmlElement('dl', 'handbook-details');
        for (const [label, value] of rows) details.append(sysmlElement('dt', '', label), sysmlElement('dd', '', value));
        body.append(details);
      }
      if (focus) (body.querySelector('input, select') ?? next).focus();
    }

    function clearTemperatureSource() {
      if (!missionProfile) return;
      missionProfile = '';
      delete values.Theta_ambient;
      delete values.deltaTheta;
    }

    function selectModel(model) {
      if (selected === model) return;
      selected = model;
      values = { amount: 1 };
      referenceSource = '';
      missionProfile = '';
      profileKey = '';
      cycleKey = '';
    }

    form.onsubmit = event => {
      event.preventDefault();
      if (step === 0 && selected) {
        step++;
        render();
      } else if (step === 1) {
        referenceSource = referenceSource.trim();
        try {
          if (selected.formula && !selected.referenceInput) referenceSource = selected.section;
          if (!referenceSource) throw new Error('기준 고장률 출처를 입력하세요.');
          result = catalog.calculate(selected.id, values);
          step++;
          render();
        } catch (err) {
          error.textContent = err.message;
        }
      } else if (step === 2) {
        if (edit(draft => {
          const node = draft.nodes.find(entry => entry.id === item.id);
          if (!SysmlModel.ownsFailureDistribution(node)) return false;
          node.failureRateSource = 'handbook';
          node.handbookSettings = { handbook, missionProfile, modelId: selected.id, inputs: result.inputs, referenceSource };
          return true;
        })) dialog.close();
        else error.textContent = '선택한 항목에 고장률을 저장할 수 없습니다.';
      }
    };

    dialog.append(form);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    render({ focus: false });
    dialog.showModal();
  }

  function renderProperties() {
    const isNode = selection?.kind === 'node';
    const items = isNode ? model.nodes : model.connectors;
    const item = items.find((entry) => entry.id === selection?.id);
    const ownsDistribution = isNode && SysmlModel.ownsFailureDistribution(item);
    const modes = ownsDistribution ? SysmlModel.ownedFailureModes(model, item) : [];
    let parentField = properties.querySelector('[data-parent]');
    const key = item ? JSON.stringify([item.id, item.x === null, modes.map(mode => [mode.id, mode.name])]) : 'empty';
    if (inspectorKey !== key) {
      inspectorKey = key;
      properties.replaceChildren();
      fields.length = 0;
      if (!item) {
        properties.append(sysmlElement('p', 'sysml-prompt', '항목을 선택하면 이름과 스타일을 편집할 수 있습니다.'));
        return;
      }
      const type = isNode ? item.type : item.relation ?? 'connector';
      const label = sysmlElement('div', 'sysml-property-type', isNode ? types[type].label : edgeLabels[type]);
      label.prepend(createSysmlIcon(type));
      properties.append(label);
      const parentLabel = sysmlElement('label', 'sysml-field', '상위 항목');
      parentField = sysmlElement('select');
      parentField.dataset.parent = '';
      parentField.addEventListener('change', event => {
        const parentId = event.currentTarget.value || null;
        edit(draft => SysmlModel.setParent(draft, item.id, parentId));
      });
      parentLabel.append(parentField);
      properties.append(parentLabel);
      if (isNode) {
        field('이름', 'name', 'text', { maxLength: limits.maxNameLength, required: true });
        field('텍스트', 'text', 'textarea', { maxLength: limits.maxTextLength, rows: 3 });
        if (ownsDistribution) {
          const source = sysmlElement('fieldset', 'sysml-failure-distribution');
          source.append(sysmlElement('legend', '', '고장률 입력 방식'));
          for (const [value, caption] of [['manual', '사용자 입력'], ['handbook', '핸드북 설정']]) {
            const label = sysmlElement('label', '', caption);
            const radio = sysmlElement('input');
            Object.assign(radio, { type: 'radio', name: 'sysml-failure-rate-source', value });
            radio.onchange = () => {
              if (!radio.checked) return;
              edit(draft => {
                const node = draft.nodes.find(entry => entry.id === item.id);
                if (value === 'handbook') node.failureRateSource = value;
                else delete node.failureRateSource;
              });
              renderProperties();
            };
            label.prepend(radio);
            source.append(label);
          }
          const settings = sysmlButton('핸드북 설정', () => {
            const current = model.nodes.find(node => node.id === item.id);
            if (current) showHandbookSettings(current);
          });
          settings.dataset.handbookSettings = '';
          source.append(settings);
          properties.append(source);
          field('고장률 예측 (FIT)', 'predictedFit', 'number', { min: 0, step: 'any', placeholder: '미입력' });
          const distribution = sysmlElement('fieldset', 'sysml-failure-distribution');
          distribution.append(sysmlElement('legend', '', '고장 분포'));
          if (modes.length === 0) {
            distribution.append(sysmlElement('p', 'sysml-prompt', '직접 소유한 고장 모드가 없습니다.'));
          } else {
            for (const mode of modes) {
              field(`${mode.name} (%)`, 'failurePercent', 'number',
                { min: 0, max: 100, step: 'any', placeholder: '미입력' }, distribution, mode.id);
            }
            const summary = sysmlElement('p', 'sysml-prompt');
            summary.dataset.distributionSummary = '';
            summary.setAttribute('role', 'status');
            distribution.append(summary);
          }
          properties.append(distribution);
        }
        if (item.type === 'failure') {
          const label = sysmlElement('label', 'sysml-field', '계산된 고장률 (FIT)');
          const result = sysmlElement('output');
          result.dataset.failureFit = '';
          label.append(result);
          properties.append(label);
        }
        if (SysmlModel.isFailureNode(item)) {
          const guideword = sysmlElement('p', 'sysml-prompt');
          guideword.dataset.guideword = '';
          properties.append(guideword);
          const related = sysmlElement('fieldset', 'sysml-failure-distribution failure-relations');
          related.dataset.failureRelations = '';
          properties.append(related);
        }
        if (item.type === 'port') {
          const label = sysmlElement('label', 'sysml-field', '포트 방향');
          const direction = sysmlElement('select');
          for (const [value, glyph] of Object.entries({ in: '←', out: '→', inout: '↔' })) {
            const option = sysmlElement('option', '', value + ' ' + glyph);
            option.value = value;
            direction.append(option);
          }
          direction.onchange = () => edit(draft => { draft.nodes.find(node => node.id === item.id).direction = direction.value; });
          fields.push({ input: direction, property: 'direction', targetId: item.id });
          label.append(direction);
          properties.append(label);
        } else {
          const size = sysmlElement('div', 'sysml-field-pair');
          field('너비', 'width', 'number', { min: limits.minWidth, max: limits.maxWidth }, size);
          field('높이', 'height', 'number', { min: limits.minHeight, max: limits.maxHeight }, size);
          properties.append(size);
        }
        const color = sysmlElement('div', 'sysml-field-pair');
        field('채우기', 'fill', 'color', {}, color);
        field('테두리', 'stroke', 'color', {}, color);
        properties.append(color);
        if (item.x === null) {
          properties.append(sysmlButton('캔버스에 배치', () => {
            const point = newPoint(item);
            edit((draft) => SysmlModel.moveNode(draft, item.id, point.x, point.y));
            canvas.centerOn(item.id);
          }));
        }
      } else {
        const endpoints = sysmlElement('p', 'sysml-edge-endpoints');
        endpoints.dataset.endpoints = '';
        properties.append(endpoints);
        if (item.relation === 'dependency') {
          const label = sysmlElement('label', 'sysml-field', 'Stereotype');
          const stereotype = sysmlElement('select');
          stereotype.add(new Option('없음', ''));
          for (const value of ['require', 'use']) stereotype.add(new Option(value, value));
          stereotype.onchange = () => edit(draft => {
            draft.connectors.find(edge => edge.id === item.id).stereotype = stereotype.value;
          });
          fields.push({ input: stereotype, property: 'stereotype', targetId: item.id });
          label.append(stereotype);
          properties.append(label);
        }
        field('연결선 이름', 'name', 'text', { maxLength: limits.maxNameLength });
        field('선 색상', 'color', 'color');
        const label = sysmlElement('label', 'sysml-field', '선 형태');
        const route = sysmlElement('select');
        for (const [value, caption] of [['straight', '직선'], ['orthogonal', '직각 꺾임선']]) {
          const option = sysmlElement('option', '', caption);
          option.value = value;
          route.append(option);
        }
        route.onchange = () => edit(draft => { draft.connectors.find(edge => edge.id === item.id).route = route.value; });
        fields.push({ input: route, property: 'route', targetId: item.id });
        label.append(route);
        properties.append(label);
      }
      properties.append(sysmlButton('항목 삭제', () => deleteItem(item.id), { className: 'sysml-delete' }));
    }
    if (!item) return;
    parentField.replaceChildren(new Option('모델 최상위', ''));
    for (const parent of SysmlModel.parentOptions(model, item.id)) {
      const typeLabel = types[parent.type]?.label ?? edgeLabels[parent.relation ?? 'connector'];
      parentField.add(new Option(parent.name ? `${parent.name} · ${typeLabel}` : typeLabel, parent.id));
    }
    parentField.value = item.parentId ?? '';
    if (!isNode) {
      const name = (id) => model.nodes.find((node) => node.id === id)?.name ?? '';
      properties.querySelector('[data-endpoints]').textContent = `${name(item.sourceId)} → ${name(item.targetId)}`;
    }
    if (ownsDistribution) {
      const source = item.failureRateSource ?? 'manual';
      for (const radio of properties.querySelectorAll('[name="sysml-failure-rate-source"]')) {
        radio.checked = radio.value === source;
      }
    }
    const fieldItems = new Map([item, ...modes].map(node => [node.id, node]));
    for (const { input, property, targetId } of fields) {
      if (property === 'predictedFit') {
        input.disabled = item.failureRateSource === 'handbook';
        input.placeholder = input.disabled ? '미산정' : '미입력';
      }
      if (document.activeElement !== input) input.value = (property === 'predictedFit' ? SysmlModel.predictedFailureFit(item) : fieldItems.get(targetId)[property]) ?? '';
    }
    if (modes.length) {
      const total = modes.reduce((sum, mode) => sum + (mode.failurePercent ?? 0), 0);
      const complete = modes.every(mode => mode.failurePercent != null);
      const balanced = Math.abs(total - 100) < 1e-9;
      const summary = properties.querySelector('[data-distribution-summary]');
      summary.textContent = `합계 ${total.toLocaleString('ko-KR', { maximumFractionDigits: 9 })}%` +
        (complete && balanced ? '' : ' · 모든 비율을 입력해 합계를 100%로 맞추세요.');
    }
    if (isNode && item.type === 'failure') {
      const fit = SysmlModel.failureModeFit(model, item);
      properties.querySelector('[data-failure-fit]').value = fit === null ? '미산정' : String(fit);
    }
    if (isNode && SysmlModel.isFailureNode(item)) {
      const guideword = properties.querySelector('[data-guideword]');
      guideword.hidden = !item.guideword;
      guideword.textContent = item.guideword ? '가이드워드 · ' + item.guideword : '';
      renderFailureRelations(properties.querySelector('[data-failure-relations]'), item);
    }

    function field(label, property, type, attributes = {}, container = properties, targetId = item.id) {
      const wrapper = sysmlElement('label', 'sysml-field', label);
      const input = sysmlElement(type === 'textarea' ? 'textarea' : 'input');
      if (type !== 'textarea') input.type = type;
      Object.assign(input, attributes);
      input.addEventListener('change', () => {
        const current = (isNode ? model.nodes : model.connectors).find((entry) => entry.id === targetId);
        if (!current) return;
        const nullable = property === 'predictedFit' || property === 'failurePercent';
        const value = nullable && input.value === '' ? null :
          type === 'number' ? input.valueAsNumber : type === 'textarea' ? input.value : input.value.trim();
        if (!input.checkValidity() || (attributes.required && !value) ||
            (type === 'number' && value !== null && !Number.isFinite(value))) {
          input.value = current[property] ?? '';
          return;
        }
        if (value === current[property]) return;
        edit((draft) => {
          const entries = isNode ? draft.nodes : draft.connectors;
          entries.find((entry) => entry.id === targetId)[property] = value;
        });
        input.value = (isNode ? model.nodes : model.connectors).find((entry) => entry.id === targetId)[property] ?? '';
      });
      wrapper.append(input);
      container.append(wrapper);
      fields.push({ input, property, targetId });
    }
  }

  return {
    element, selectTree, showMenu,
    deleteSelection() {
      if (!selection || !model) return false;
      deleteItem(selection.id);
      return true;
    },
    selectedId: () => selection?.id,
    render(nextModel) {
      if (model === nextModel) return;
      const changed = model?.id !== nextModel?.id;
      model = nextModel;
      if (changed) {
        selection = null;

        stopLink(false);
        hideMenu();
      }
      if (!model) return;
      if (selection && !(selection.kind === 'node' ? model.nodes : model.connectors).some((item) => item.id === selection.id)) {
        selection = null;
      }
      if ((connectFrom && !model.nodes.some(item => item.id === connectFrom)) ||
          (connectorParentId && !SysmlModel.allowedTypes(model, connectorParentId).length)) stopLink(false);
      heading.textContent = model.name;
      modelKind.textContent = modelKinds[model.kind];

      renderProperties();
      paintCanvas();
      if (changed) this.restoreView();
    },
    captureView() {
      if (model && element.isConnected && element.getClientRects().length) return canvas.getCenter();
      return null;
    },
    restoreView() {
      canvas.setCenter(model?.viewCenter);
    },
    cancel() {
      if (menu.hidden) return Boolean(model && canvas.cancel());
      hideMenu(true);
      return true;
    }
  };
}

function renderSysmlNavigationTree({ tree, model, collapsed, selectTree, itemMenu, projectId, selectedId, systemMenu }) {
    const focused = tree.contains(document.activeElement) ? document.activeElement.dataset.itemId : null;
    tree.replaceChildren();
    const children = new Map();
    for (const node of [...model.nodes, ...model.connectors]) {
      if (!children.has(node.parentId)) children.set(node.parentId, []);
      children.get(node.parentId).push(node);
    }
    function itemRow(container, kind, item, label, depth) {
      const row = sysmlElement('div', 'sysml-tree-row');
      row.style.setProperty('--tree-depth', depth);
      const hasChildren = children.has(item.id);
      if (hasChildren) {
        const toggle = sysmlButton(collapsed.has(item.id) ? '펼치기' : '접기', () => {
          if (collapsed.has(item.id)) collapsed.delete(item.id);
          else collapsed.add(item.id);
          renderSysmlNavigationTree({ tree, model, collapsed, selectTree, itemMenu, projectId, selectedId, systemMenu });
        }, { className: 'sysml-tree-toggle', iconOnly: true });
        toggle.textContent = collapsed.has(item.id) ? '▸' : '▾';
        toggle.setAttribute('aria-expanded', String(!collapsed.has(item.id)));
        row.append(toggle);
      } else row.append(sysmlElement('span', 'sysml-tree-spacer'));
      const button = sysmlButton(label, () => selectTree({ kind, id: item.id }), {
        icon: kind === 'node' ? item.type : item.relation ?? 'connector', className: 'sysml-tree-item'
      });
      button.dataset.itemId = item.id;
      button.title = label;
      button.setAttribute('aria-pressed', String(selectedId() === item.id));
      if (kind === 'node') {
        button.draggable = true;
        button.addEventListener('dragstart', (event) => setSysmlDragData(event, {
          kind: 'tree', id: item.id, modelId: model.id, projectId, type: item.type
        }));
        if (item.x === null) button.append(sysmlElement('span', 'sysml-tree-unplaced', '미배치'));
      }
      const openMenu = event => itemMenu(event, kind, item.id);
      button.addEventListener('contextmenu', openMenu);
      button.addEventListener('keydown', (event) => {
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openMenu(event);
      });
      row.append(button);
      container.append(row);
      if (focused === item.id) button.focus({ preventScroll: true });
    }
    const names = new Map(model.nodes.map(node => [node.id, node.name.trim() || types[node.type].label]));
    function renderItems(container, items) {
      const stack = items.map(item => ({ item, depth: 0 })).reverse();
      while (stack.length) {
        const { item, depth } = stack.pop();
        const kind = item.type ? 'node' : 'edge';
        const label = kind === 'node' ? names.get(item.id)
          : item.name.trim() || `${names.get(item.sourceId)} → ${names.get(item.targetId)}`;
        const caption = item.stereotype ? `«${item.stereotype}» ${label}` : label;
        itemRow(container, kind, item, caption, depth);
        if (!collapsed.has(item.id)) {
          const nested = children.get(item.id) ?? [];
          for (let i = nested.length - 1; i >= 0; i--) stack.push({ item: nested[i], depth: depth + 1 });
        }
      }
    }
    const root = children.get(null) ?? [];
    function renderSection(key, label, items, contextMenu) {
      const stateKey = `section:${key}`;
      const content = sysmlElement('div', 'sysml-tree-section-items');
      const button = sysmlButton(label, () => {
        if (collapsed.has(stateKey)) collapsed.delete(stateKey);
        else collapsed.add(stateKey);
        updateSection();
      }, { className: 'sysml-tree-section' });
      const arrow = sysmlElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      button.prepend(arrow);
      function updateSection() {
        const expanded = !collapsed.has(stateKey);
        button.setAttribute('aria-expanded', String(expanded));
        arrow.textContent = expanded ? '▾' : '▸';
        content.hidden = !expanded || items.length === 0;
      }
      if (contextMenu) {
        button.addEventListener('contextmenu', contextMenu);
        button.addEventListener('keydown', event => {
          if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) contextMenu(event);
        });
      }
      updateSection();
      tree.append(button, content);
      renderItems(content, items);
    }

    renderSection('elements', 'Elements', root.filter(item => item.type), systemMenu);
    renderSection('interfaces', 'Interfaces', root.filter(item => !item.type));
}
