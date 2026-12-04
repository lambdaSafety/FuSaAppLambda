function createFaultTreeEditor({ project, edit, navigate, showModelDialog }) {
  const el = sysmlElement;
  const navigation = el('div', 'sysml-navigation');
  const links = el('div', 'sysml-model-links');
  const element = el('div', 'sysml-workspace');
  const showDeleteMenu = createDiagramDeleteMenu(element);
  const layout = el('section', 'fta-layout');
  const canvas = el('div', 'fta-board');
  const viewport = el('div', 'fta-viewport');
  viewport.tabIndex = 0;
  viewport.setAttribute('role', 'region');
  viewport.setAttribute('aria-label', '고장수목 다이어그램');
  viewport.append(canvas);
  const { controls: zoomControls, get: getZoom, set: setZoom } = bindDiagramZoom(viewport, canvas);
  const palette = el('aside', 'fta-palette fta-tools-panel');
  const heading = el('h2');
  layout.append(viewport, palette);
  const toolbar = el('div', 'fta-toolbar');
  const modelSettings = sysmlButton('모델 편집', () => showModelDialog(diagram(project())));
  const missionLabel = el('span', 'fta-mission', '');
  const arrange = sysmlButton('Auto-rearrange', () => edit(p => SysmlModel.arrangeFaultTree(diagram(p))));
  const evaluate = sysmlButton('FTA Evaluation', runEvaluation);
  const evaluationStatus = el('div', 'fta-evaluation-status');
  evaluationStatus.setAttribute('role', 'status');
  const cutSetGrid = el('section', 'fta-cutsets');
  cutSetGrid.hidden = true;
  const remove = sysmlButton('삭제', removeSelected);
  remove.title = '선택한 기호와 연결선 삭제 (Delete)';
  toolbar.append(heading, modelSettings, missionLabel, arrange, evaluate, remove, zoomControls);
  element.append(toolbar, evaluationStatus, layout, cutSetGrid);
  const labels = {
    event: '이벤트', conditional: '조건 이벤트', dormant: '휴면 이벤트',
    undeveloped: '미전개 이벤트', house: 'House 이벤트', zero: 'Zero 이벤트', transfer: 'Transfer',
    or: 'OR 게이트', and: 'AND 게이트', voting: 'Majority Vote 게이트',
    xor: 'XOR 게이트', nor: 'NOR 게이트', nand: 'NAND 게이트', not: 'NOT 게이트',
    inhibit: 'Inhibit 게이트', pand: 'PAND 게이트', seq: 'SEQ 게이트', spare: 'SPARE 게이트'
  };
  const roles = { basic: '기본 이벤트', intermediate: '중간 이벤트', top: '최상위 이벤트' };
  const groups = [
    ['이벤트', [
      ...Object.entries(roles).map(([eventKind, name]) => ({ type: 'event', eventKind, name })),
      ...['conditional', 'dormant', 'undeveloped', 'house', 'zero'].map(type => ({ type })),
      { type: 'transfer', transferDirection: 'in', name: 'Transfer IN' },
      { type: 'transfer', transferDirection: 'out', name: 'Transfer OUT' }
    ]],
    ['정적 게이트', ['or', 'and', 'voting', 'xor', 'nor', 'nand', 'not', 'inhibit'].map(type => ({ type }))],
    ['동적 게이트', ['pand', 'seq', 'spare'].map(type => ({ type }))]
  ];
  const variableEvents = new Set(['event', 'conditional', 'dormant', 'undeveloped']);
  const leafEvents = new Set(['conditional', 'dormant', 'undeveloped', 'house', 'zero']);
  const gateTypes = new Set(groups.slice(1).flatMap(([, tools]) => tools.map(({ type }) => type)));
  const inputCounts = {
    and: '2개 이상', or: '2개 이상', voting: '2개 이상', xor: '2개', nor: '2개 이상',
    nand: '2개 이상', not: '1개', inhibit: '2개 (조건 이벤트 1개 포함)',
    pand: '순서 이벤트 2개 이상, 고정·도출 확률 조건 이벤트 선택', seq: '3개 이상', spare: '1개 이상'
  };
  const mime = 'application/x-fusa-fta';
  let selected;
  let locked;
  let selectedNode;
  let connecting = false;
  let from = null;
  let cancelDrag;
  let visibleTree;
  let evaluation;
  let visibleCutSets;
  const expandedGroups = new Set(groups.map(([title]) => title));
  const connect = sysmlButton('커넥터', () => {
    connecting = !connecting;
    from = null;
    updateConnectionTool();
  });
  const hint = el('small');

  function updateConnectionTool() {
    connect.setAttribute('aria-pressed', String(connecting));
    hint.textContent = connecting ? (from ? '자식 기호를 선택하세요.' : '부모 기호를 선택하세요.') : '';
  }

  function cancelOperation() {
    if (cancelDrag) {
      cancelDrag();
      return true;
    }
    if (!connecting) return false;
    connecting = false;
    from = null;
    updateConnectionTool();
    return true;
  }

  function kindLabel(node) {
    if (node.type === 'event') return roles[node.eventKind ?? node.role] ?? labels.event;
    if (node.type === 'transfer' && node.transferDirection) return 'Transfer ' + node.transferDirection.toUpperCase();
    return labels[node.type];
  }

  function acceptsInputs(node) {
    return !leafEvents.has(node.type) && node.eventKind !== 'basic' && node.transferDirection !== 'in';
  }

  function evaluationKey(p, tree) {
    return JSON.stringify([p.id, tree.id, p.diagrams]);
  }

  function frequencyLabel(result) {
    return Number.isFinite(result.frequency)
      ? `f(t) ${result.frequency.toExponential(5)} 1/h`
      : 'f(t) 계산 범위 밖';
  }

  function resultLabel(result) {
    return `확률 ${result.probability.toExponential(5)} · ${frequencyLabel(result)}`;
  }

  function runEvaluation() {
    const p = project();
    const tree = diagram(p);
    if (locked || !tree?.nodes.length) return;
    const key = evaluationKey(p, tree);
    try {
      const results = evaluateFaultTree(tree, p.diagrams);
      const tops = tree.nodes.filter(node => {
        if (node.type === 'event' && node.eventKind) return node.eventKind === 'top';
        return node.role === 'top' && (node.type === 'event' || gateTypes.has(node.type) || node.transferDirection === 'in');
      });
      const cutSets = faultTreeCutSets(tree, tops, results);
      evaluation = { key, results, cutSets, message: tops.length
        ? tops.map(node => `${node.name} · ${resultLabel(results.get(node.id))}`).join('\n')
        : '최상위 이벤트(TLE)를 연결하세요.' };
    } catch (error) {
      evaluation = { key, message: error.message };
    }
    render(p, false, true);
  }
  function renderCutSets(groups) {
    if (visibleCutSets === groups) return;
    visibleCutSets = groups;
    cutSetGrid.replaceChildren();
    cutSetGrid.hidden = !groups?.length;
    if (cutSetGrid.hidden) return;
    cutSetGrid.append(el('h3', '', '최소 Cut Set 분석'));
    for (const group of groups) {
      if (group.reason) {
        cutSetGrid.append(el('h4', '', group.name), el('p', '', group.reason));
        continue;
      }
      if (!group.rows?.length) {
        cutSetGrid.append(el('h4', '', group.name), el('p', '', '최소 Cut Set이 없습니다.'));
        continue;
      }
      const table = el('table');
      table.createCaption().textContent = group.name;
      const header = table.createTHead().insertRow();
      for (const title of ['Order', 'Cut Set 집합', 'Cut Set 확률']) {
        const cell = el('th', '', title);
        cell.scope = 'col';
        header.append(cell);
      }
      const body = table.createTBody();
      const rows = document.createDocumentFragment();
      for (const cutSet of group.rows) {
        const row = el('tr');
        row.insertCell().textContent = cutSet.order;
        row.insertCell().textContent = `{${cutSet.names.join(', ')}}`;
        row.insertCell().textContent = cutSet.probability.toExponential(5);
        rows.append(row);
      }
      body.append(rows);
      cutSetGrid.append(table);
    }
  }
  const andShape = 'M12 51V32a20 20 0 0 1 40 0v19Z';
  const orShape = 'M12 52V37Q12 20 32 12Q52 20 52 37V52Q32 41 12 52Z';
  const shapes = {
    conditional: ['M20 12H44a20 20 0 0 1 0 40H20a20 20 0 0 1 0-40Z'],
    dormant: ['M32 12L59 32L32 52L5 32Z M32 16L53 32L32 48L11 32Z'],
    undeveloped: ['M32 12L59 32L32 52L5 32Z'],
    house: ['M32 12L51 28V52H13V28Z'],
    zero: ['M4 32L21 12H59V52H21Z', 'M21 52L59 12'],
    transfer: ['M32 12L56 52H8Z'],
    or: [orShape],
    and: [andShape],
    voting: [orShape],
    xor: ['M12 47V37Q12 20 32 12Q52 20 52 37V47Q32 36 12 47Z', 'M12 53Q32 42 52 53'],
    nor: ['M12 53V41Q12 25 32 21Q52 25 52 41V53Q32 42 12 53Z', 'M32 12a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9Z'],
    nand: ['M12 51V41a20 20 0 0 1 40 0v10Z', 'M32 12a4.5 4.5 0 1 1 0 9a4.5 4.5 0 1 1 0-9Z'],
    not: ['M13 12H51L13 52H51Z'],
    inhibit: ['M32 12L53 23V41L32 52L11 41V23Z'],
    pand: [andShape, 'M12 44H52'],
    seq: ['M4 32L24 12H59V52H24Z'],
    spare: ['M32 12H8V52H56V12Z', 'M34 52V35H56']
  };

  function symbol(node, showTails = true) {
    const { type } = node;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('viewBox', '0 0 64 64');
    svg.setAttribute('aria-hidden', 'true');
    function path(d, strokeOnly = false) {
      const shape = document.createElementNS(svg.namespaceURI, 'path');
      shape.setAttribute('d', d);
      if (strokeOnly) shape.setAttribute('fill', 'none');
      svg.append(shape);
    }
    if (showTails) {
      path('M32 2V12', true);
      if (acceptsInputs(node)) {
        const y = inputAnchor(node, 23);
        path(type === 'not' || !gateTypes.has(type) ? `M32 ${inputAnchor(node)}V61` : `M23 ${y}V61M41 ${y}V61`, true);
      }
    }
    const geometry = type === 'event'
      ? [(node.eventKind ?? node.role) === 'basic' ? 'M32 12a20 20 0 1 1 0 40a20 20 0 1 1 0 -40Z' : 'M4 12h56v38H4Z']
      : shapes[type];
    geometry.forEach((d, index) => path(d, index > 0 && !['nor', 'nand'].includes(type)));
    const marker = { voting: 'm', transfer: node.transferDirection?.toUpperCase() }[type];
    if (marker) {
      const mark = document.createElementNS(svg.namespaceURI, 'text');
      mark.classList.add('fta-symbol-mark');
      mark.setAttribute('x', '32');
      mark.setAttribute('y', type === 'transfer' ? '39' : '30');
      mark.textContent = marker;
      svg.append(mark);
    }
    return svg;
  }

  function inputAnchor(node, pin = 32) {
    if (node.type === 'event') return 50;
    if (['or', 'voting', 'nor'].includes(node.type)) return pin === 32 ? 46.5 : 48;
    if (node.type === 'xor') return pin === 32 ? 47.5 : 49;
    if (node.type === 'inhibit') return 52 - (Math.abs(pin - 32) * 11 / 21);
    return ['and', 'nand', 'pand'].includes(node.type) ? 51 : 52;
  }

  function inputNodes(tree, node) {
    return tree.connectors.filter(edge => edge.targetId === node.id)
      .map(edge => tree.nodes.find(child => child.id === edge.sourceId));
  }

  function removeSelected() {
    return removeNode(selectedNode);
  }

  function removeNode(id) {
    if (locked || !diagram(project())?.nodes.some(node => node.id === id)) return false;
    edit(p => {
      const tree = diagram(p);
      tree.nodes = tree.nodes.filter(node => node.id !== id);
      tree.connectors = tree.connectors.filter(edge => edge.sourceId !== id && edge.targetId !== id);
    });
    return true;
  }
  element.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing ||
        event.target.closest('input, textarea, select, [contenteditable]')) return;
    if (event.key === 'Escape' && cancelOperation()) event.preventDefault();
    if (event.key === 'Delete' && removeSelected()) event.preventDefault();
  });
  function diagram(p) {
    return p?.diagrams.find(item => item.id === selected) ?? p?.diagrams[0];
  }
  function appendDiagram(p, name) {
    const item = { id: SysmlModel.newId(), name, missionTime: SysmlModel.missionTime(p.workspaceData), nodes: [], connectors: [] };
    selected = item.id;
    p.diagrams.push(item);
    return item;
  }
  const add = sysmlButton('FTA 다이어그램 추가', () => {
    if (!project()) return navigate('projects');
    const name = window.prompt('FTA 다이어그램 이름', 'FTA ' + (project().diagrams.length + 1))?.trim();
    if (name && edit(p => appendDiagram(p, name))) navigate('safety-fta');
  }, { icon: 'plus' });
  navigation.append(add, links);
  function place(data, x, y, parentId = null, dropOnParent = false) {
    if (locked || !project()) return;
    edit(p => {
      if (data.source) {
        const model = p.models.find(item => item.id === data.source.modelId);
        const original = model?.nodes.find(node => node.id === data.source.nodeId);
        if (!original || !['element', 'failure'].includes(original.type)) return;
        const tree = diagram(p) ?? appendDiagram(p, 'FTA 1');
        const parent = tree.nodes.find(node => node.id === parentId);
        if (parent && !acceptsInputs(parent)) throw new Error('선택한 기호에는 하위 입력을 연결할 수 없습니다.');
        return SysmlModel.addFaultTreeSource(tree, model, original, x, y, parentId);
      }
      const tree = diagram(p) ?? appendDiagram(p, 'FTA 1');
      if (data.move) {
        const node = tree.nodes.find(n => n.id === data.move);
        if (node) Object.assign(node, { x, y });
        return;
      }
      if (!Object.hasOwn(labels, data.type)) return;
      const parent = tree.nodes.find(n => n.id === parentId);
      if (parent && !acceptsInputs(parent)) throw new Error('선택한 기호에는 하위 입력을 연결할 수 없습니다.');
      if (parent && dropOnParent) {
        x = parent.x;
        y = parent.y + 154;
        while (tree.nodes.some(n => Math.abs(n.x - x) < 128 && Math.abs(n.y - y) < 128)) x += 160;
      }
      const id = SysmlModel.newId();
      if (parent) tree.connectors.push({ sourceId: id, targetId: parent.id });
      const { type, eventKind, transferDirection } = data;
      const node = { id, type, eventKind, transferDirection, x, y };
      node.name = kindLabel(node);
      tree.nodes.push(node);
    });
  }
  function draggable(button, data) {
    button.draggable = true;
    button.ondragstart = event => {
      const rect = button.getBoundingClientRect();
      event.dataTransfer.setData(mime, JSON.stringify({ ...data, dx: data.move ? event.clientX - rect.left : 0, dy: data.move ? event.clientY - rect.top : 0 }));
    };
  }
  canvas.ondragover = event => {
    if (!locked && (event.dataTransfer.types.includes(mime) || event.dataTransfer.types.includes(sysmlDragType))) event.preventDefault();
  };
  canvas.ondrop = event => {
    if (!(event.dataTransfer.types.includes(mime) || event.dataTransfer.types.includes(sysmlDragType))) return;
    event.preventDefault();
    let data;
    try {
      if (event.dataTransfer.types.includes(sysmlDragType)) {
        const item = JSON.parse(event.dataTransfer.getData(sysmlDragType));
        if (item.kind !== 'tree' || !['element', 'failure'].includes(item.type) || item.projectId !== project()?.id) return;
        data = { type: 'event', source: { modelId: item.modelId, nodeId: item.id }, dx: 0, dy: 0 };
      } else data = JSON.parse(event.dataTransfer.getData(mime));
    } catch { return; }
    const rect = canvas.getBoundingClientRect();
    const targetId = event.target.closest?.('.fta-node')?.dataset.nodeId;
    const selectedParent = diagram(project())?.nodes.find(node => node.id === selectedNode);
    const parentId = targetId ?? (!data.source && selectedParent && acceptsInputs(selectedParent) ? selectedParent.id : null);
    place(data, Math.max(0, (event.clientX - rect.left) / getZoom() - data.dx), Math.max(0, (event.clientY - rect.top) / getZoom() - data.dy), parentId, Boolean(targetId));
  };
  function render(p, switching, active) {
    cancelDrag?.();
    locked = switching || !p;
    add.disabled = switching;
    const tree = diagram(p);
    const treeKey = p && `${p.id}/${tree?.id ?? ''}`;
    links.replaceChildren();
    for (const item of p?.diagrams ?? []) {
      const button = sysmlButton(item.name, () => activate(item.id));
      const openModelDialog = event => {
        event.preventDefault();
        if (!locked) showModelDialog(item);
      };
      button.addEventListener('contextmenu', openModelDialog);
      button.addEventListener('keydown', event => {
        if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) openModelDialog(event);
      });
      if (active && item === tree) button.setAttribute('aria-current', 'true');
      links.append(button);
    }
    if (!active || visibleTree !== treeKey) {
      connecting = false;
      from = null;
      selectedNode = null;
    }
    if (!active) return;
    if (visibleTree !== treeKey) {
      setZoom(1);
      viewport.scrollLeft = 0;
      viewport.scrollTop = 0;
      visibleTree = treeKey;
    }
    missionLabel.textContent = p ? `Mission Time ${SysmlModel.missionTime(p.workspaceData)} h` : '';
    if (evaluation && (!tree || evaluation.key !== evaluationKey(p, tree))) evaluation = null;
    evaluationStatus.textContent = evaluation?.message ?? '';
    renderCutSets(evaluation?.cutSets);
    modelSettings.disabled = locked || !tree;
    evaluate.disabled = locked || !tree?.nodes.length;
    arrange.disabled = locked || !tree?.nodes.length;
    canvas.style.minWidth = Math.max(300, ...(tree?.nodes ?? []).map(n => n.x + 240)) + 'px';
    canvas.style.minHeight = Math.max(480, ...(tree?.nodes ?? []).map(n => n.y + 240)) + 'px';
    heading.textContent = tree?.name ?? (p ? 'FTA 1' : 'FTA · 프로젝트를 먼저 열어 주세요');
    canvas.replaceChildren();
    const paletteScroll = palette.scrollTop;
    palette.replaceChildren(el('strong', '', '팔레트'));
    function tool(list, data) {
      const button = sysmlButton(data.name ?? labels[data.type], () => {
        const count = tree?.nodes.length ?? 0;
        place(data, 20 + count % 3 * 145, 20 + Math.floor(count / 3) * 150);
      });
      button.prepend(symbol(data));
      button.disabled = locked;
      draggable(button, data);
      list.append(button);
    }
    const inspector = el('div', 'fta-inspector');
    connect.disabled = locked || !tree?.nodes.length;
    palette.append(connect, hint, inspector);
    for (const [title, tools] of groups) {
      const category = el('details', 'fta-tool-group');
      category.open = expandedGroups.has(title);
      category.ontoggle = () => {
        if (category.open) expandedGroups.add(title);
        else expandedGroups.delete(title);
      };
      const list = el('div', 'fta-tool-list');
      for (const data of tools) tool(list, data);
      category.append(el('summary', '', title), list);
      palette.append(category);
    }
    if (from && !tree?.nodes.some(node => node.id === from)) {
      connecting = false;
      from = null;
    }
    updateConnectionTool();
    const ns = 'http://www.w3.org/2000/svg';
    const lines = document.createElementNS(ns, 'svg');
    lines.classList.add('fta-lines');
    canvas.append(lines);
    const positions = new Map((tree?.nodes ?? []).map(n => [n.id, { x: n.x, y: n.y }]));
    function drawLines() {
      lines.replaceChildren();
      for (const edge of tree?.connectors ?? []) {
        const child = positions.get(edge.sourceId);
        const parent = positions.get(edge.targetId);
        const upper = tree.nodes.find(n => n.id === edge.targetId);
        const pin = gateTypes.has(upper.type) && upper.type !== 'not' ? (child.x < parent.x ? 23 : 41) : 32;
        const endX = parent.x + 2 * pin;
        const endY = parent.y + 2 * inputAnchor(upper, pin);
        const middle = (child.y + 24 + endY) / 2;
        const path = document.createElementNS(ns, 'path');
        path.setAttribute('d', 'M' + (child.x + 64) + ' ' + (child.y + 24) + 'V' + middle + 'H' + endX + 'V' + endY);
        lines.append(path);
      }
    }
    drawLines();
    function updateInspector() {
      inspector.replaceChildren();
      const inspected = tree?.nodes.find(node => node.id === selectedNode);
      remove.disabled = locked || !inspected;
      if (!inspected) selectedNode = null;
      if (!inspected) return;
      const panel = el('div', 'fta-role');
      panel.append(el('strong', '', kindLabel(inspected)));
      for (const [key, title] of [['name', '라벨'], ['fill', '채우기'], ['stroke', '테두리']]) {
        const label = el('label', '', title);
        const input = el('input');
        input.type = key === 'name' ? 'text' : 'color';
        input.value = inspected[key];
        input.maxLength = SysmlModel.limits.maxNameLength;
        input.disabled = locked;
        input.onchange = () => {
          const value = input.value.trim() || inspected[key];
          edit(p => { diagram(p).nodes.find(n => n.id === inspected.id)[key] = value; });
        };
        label.append(input);
        panel.append(label);
      }
      const inputs = inputNodes(tree, inspected);
      if (variableEvents.has(inspected.type)) {
        if (inspected.type === 'event') {
          selectField('eventKind', '이벤트 종류', { '': '연결 기준 (기존)', ...roles },
            value => updateField('eventKind', value || undefined));
        }
        if (!inputs.length && !['intermediate', 'top'].includes(inspected.eventKind)) {
          selectField('probabilityModel', '확률 모델', SysmlModel.faultTreeProbabilityModels);
          if (inspected.probabilityModel === 'fixed') {
            numericField('probability', inspected.type === 'conditional' ? '조건 충족 확률 (0~1)' : '확률 (0~1)',
              '0', 'any', '1', ['conditional', 'undeveloped'].includes(inspected.type));
          } else if (inspected.probabilityModel === 'derived') {
            numericField('derivedPercent', 'Safety mechanism 확률 (%)', '0', 'any', '100');
          } else {
            selectField('exponentialMode', '지수분포 모드', SysmlModel.faultTreeExponentialModes);
            numericField('failureRate', '고장률 λ (1/h)', '0', 'any');
            if (inspected.exponentialMode === 'repair') numericField('repairRate', '수리율 μ (1/h)', '0', 'any');
            if (inspected.exponentialMode === 'monitoring') numericField('inspectionInterval', '검사 주기 τ (h)', '0', 'any');
          }
        }
      }
      if (inspected.type === 'house') {
        selectField('houseOn', 'House 상태', { true: 'ON (참)', false: 'OFF (거짓)' },
          value => updateField('houseOn', value === 'true'));
      }
      if (inspected.type === 'transfer') {
        selectField('transferDirection', 'Transfer 방향', { '': '직접 연결 (기존)', in: 'IN', out: 'OUT' },
          value => updateField('transferDirection', value || undefined));
        if (inspected.transferDirection === 'in') {
          const targets = { '': 'Transfer OUT 선택' };
          for (const model of p.diagrams) {
            for (const node of model.nodes) {
              if (node.type === 'transfer' && node.transferDirection === 'out') {
                targets[JSON.stringify([model.id, node.id])] = model.name + ' / ' + node.name;
              }
            }
          }
          const targetKey = JSON.stringify([inspected.transferTargetDiagramId ?? tree.id, inspected.transferTargetId]);
          addSelect('참조할 OUT', targets, Object.hasOwn(targets, targetKey) ? targetKey : '', value => {
            edit(p => {
              const [diagramId, targetId] = value ? JSON.parse(value) : [];
              const node = diagram(p).nodes.find(n => n.id === inspected.id);
              node.transferTargetDiagramId = diagramId;
              node.transferTargetId = targetId;
            });
          });
        }
      }
      if (inspected.type === 'voting') numericField('threshold', '발생 기준 m (m-of-n)', '1', '1');
      if (inspected.type === 'spare') {
        numericField('spareRequired', '필요한 정상 구성요소 수', '1', '1');
        selectField('spareMode', '대기 방식', { cold: 'Cold', warm: 'Warm', hot: 'Hot' });
        if (inspected.spareMode === 'warm') numericField('standbyFactor', '대기 고장률 비율 (0~1)', '0', 'any', '1');
      }
      if (inputCounts[inspected.type]) panel.append(el('small', '', '필요한 입력 ' + inputCounts[inspected.type]));
      if (inputs.length) {
        const ordered = ['pand', 'seq', 'spare'].includes(inspected.type);
        const inputList = el(ordered ? 'ol' : 'ul', 'fta-input-list');
        if (ordered) inputs.sort((first, second) => first.x - second.x);
        for (const child of inputs) {
          const row = el('li', '', child.name);
          const disconnect = sysmlButton('연결 해제', () => edit(draft => {
            const model = diagram(draft);
            model.connectors = model.connectors.filter(edge => edge.targetId !== inspected.id || edge.sourceId !== child.id);
          }));
          disconnect.disabled = locked;
          disconnect.setAttribute('aria-label', child.name + ' 연결 해제');
          row.append(disconnect);
          inputList.append(row);
        }
        panel.append(el('strong', '', ordered ? '입력 순서 (왼쪽 → 오른쪽)' : '입력'), inputList);
      }
      const result = evaluation?.results?.get(inspected.id);
      if (result) panel.append(el('output', 'fta-inspector-result', resultLabel(result)));

      function selectField(key, title, options, apply = value => updateField(key, value)) {
        addSelect(title, options, inspected[key] ?? '', apply);
      }
      function addSelect(title, options, current, apply) {
        const label = el('label', '', title);
        const select = el('select');
        for (const [value, caption] of Object.entries(options)) {
          const option = el('option', '', caption);
          option.value = value;
          select.append(option);
        }
        select.value = current;
        select.disabled = locked;
        select.onchange = () => apply(select.value);
        label.append(select);
        panel.append(label);
      }
      function updateField(key, value) {
        edit(p => { diagram(p).nodes.find(n => n.id === inspected.id)[key] = value; });
      }
      function numericField(key, title, min, step, max, optional = false) {
        const label = el('label', '', title);
        const input = el('input');
        input.type = 'number';
        input.min = min;
        input.step = step;
        if (max !== undefined) input.max = max;
        input.required = !optional;
        input.disabled = locked;
        input.value = inspected[key] ?? '';
        input.onchange = () => {
          if (!input.reportValidity()) {
            input.value = inspected[key] ?? '';
            return;
          }
          updateField(key, !input.value && optional ? null : input.valueAsNumber);
        };
        label.append(input);
        panel.append(label);
      }
      inspector.append(panel);
    }
    updateInspector();
    for (const node of tree?.nodes ?? []) {
      const button = symbol(node, false);
      button.dataset.nodeId = node.id;
      button.oncontextmenu = event => {
        if (!locked) showDeleteMenu(event, '기호 삭제', () => removeNode(node.id));
      };
      button.removeAttribute('aria-hidden');
      button.classList.add('fta-node');
      button.setAttribute('role', 'button');
      button.setAttribute('tabindex', '0');
      let moved = false;
      function choose() {
        if (moved || locked) return;
        selectedNode = node.id;
        button.focus({ preventScroll: true });
        canvas.querySelector('[aria-pressed="true"]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', 'true');
        updateInspector();
        if (!connecting) return;
        if (!from) {
          if (!acceptsInputs(node)) {
            hint.textContent = '하위 입력을 받을 수 있는 부모 기호를 선택하세요.';
            return;
          }
          from = node.id;
        }
        else if (from !== node.id) {
          const parentId = from;
          from = null;
          connecting = false;
          edit(p => {
            const edges = diagram(p).connectors;
            if (edges.some(e => e.sourceId === node.id && e.targetId === parentId)) return;
            const ancestors = [parentId];
            const seen = new Set();
            for (let i = 0; i < ancestors.length; i++) {
              const id = ancestors[i];
              if (id === node.id) throw new Error('순환 연결은 만들 수 없습니다.');
              if (seen.has(id)) continue;
              seen.add(id);
              for (const edge of edges) if (edge.sourceId === id) ancestors.push(edge.targetId);
            }
            edges.push({ sourceId: node.id, targetId: parentId });
          });
        }
        updateConnectionTool();
      }
      button.onclick = choose;
      button.onkeydown = event => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          moved = false;
          choose();
        }
      };
      button.setAttribute('aria-pressed', String(node.id === selectedNode));
      button.setAttribute('aria-label', kindLabel(node) + ' · ' + node.name);
      button.style.fill = node.fill;
      button.style.stroke = node.stroke;
      const caption = document.createElementNS(ns, 'text');
      caption.classList.add('fta-inner-label');
      const title = document.createElementNS(ns, 'title');
      const result = evaluation?.results?.get(node.id);
      title.textContent = result ? `${node.name}\n${resultLabel(result)}` : node.name;
      const resultBadge = result && !gateTypes.has(node.type) && node.type !== 'transfer' ? el('div', 'fta-node-result') : null;
      if (resultBadge) {
        resultBadge.append(el('div', '', `확률 ${result.probability.toExponential(5)}`),
          el('div', '', frequencyLabel(result)));
        button.setAttribute('aria-label', `${button.getAttribute('aria-label')} · ${resultLabel(result)}`);
      }
      const available = node.type === 'transfer' ? 22 : node.role === 'top' || node.role === 'intermediate' ? 50 : 33;
      const chars = Array.from(node.name);
      const maxChars = Math.floor(available / 5);
      const rows = [];
      while (chars.length && rows.length < 2) rows.push(chars.splice(0, maxChars).join(''));
      if (chars.length) rows[1] = rows[1].slice(0, -1) + '…';
      rows.forEach((row, i) => {
        const span = document.createElementNS(ns, 'tspan');
        span.setAttribute('x', '32');
        const center = node.type === 'transfer' ? 45 : node.type === 'voting' ? 39 : 33;
        span.setAttribute('y', center + 2 + (i - (rows.length - 1) / 2) * 6);
        span.textContent = row;
        caption.append(span);
      });
      button.append(title, caption);
      function position(x, y) {
        button.style.left = x + 'px';
        button.style.top = y + 'px';
        if (resultBadge) {
          resultBadge.style.left = (x + 64) + 'px';
          resultBadge.style.top = (y + 106) + 'px';
        }
        positions.set(node.id, { x, y });
      }
      position(node.x, node.y);
      button.onpointerdown = event => {
        if (!event.isPrimary || event.button !== 0 || locked) return;
        moved = false;
        if (connecting) return;
        const rect = canvas.getBoundingClientRect();
        const dx = (event.clientX - rect.left) / getZoom() - node.x;
        const dy = (event.clientY - rect.top) / getZoom() - node.y;
        const { pointerId } = event;
        button.focus({ preventScroll: true });
        button.setPointerCapture(pointerId);
        button.onpointermove = move => {
          if (move.pointerId !== pointerId) return;
          const bounds = canvas.getBoundingClientRect();
          const x = Math.max(0, Math.round((move.clientX - bounds.left) / getZoom() - dx));
          const y = Math.max(0, Math.round((move.clientY - bounds.top) / getZoom() - dy));
          if (!moved && Math.hypot(x - node.x, y - node.y) < 3) return;
          moved = true;
          position(x, y);
          drawLines();
        };
        function finish(commit) {
          cancelDrag = null;
          button.onpointermove = button.onpointerup = button.onpointercancel = button.onlostpointercapture = null;
          if (!commit) {
            position(node.x, node.y);
            drawLines();
          } else if (moved) {
            const point = positions.get(node.id);
            place({ move: node.id }, point.x, point.y);
          }
        }
        button.onpointerup = end => {
          if (end.pointerId === pointerId) finish(true);
        };
        button.onpointercancel = button.onlostpointercapture = end => {
          if (end.pointerId === pointerId) finish(false);
        };
        cancelDrag = () => {
          moved = true;
          finish(false);
          if (button.hasPointerCapture(pointerId)) button.releasePointerCapture(pointerId);
        };
      };
      button.ondblclick = () => {
        if (locked || connecting) return;
        const input = el('input', 'fta-inline-name');
        input.value = node.name;
        input.maxLength = SysmlModel.limits.maxNameLength;
        input.setAttribute('aria-label', '도형 라벨');
        input.style.left = (node.x + 16) + 'px';
        input.style.top = (node.y + 51) + 'px';
        canvas.append(input);
        input.focus();
        input.select();
        input.onblur = () => {
          const value = input.value.trim();
          input.remove();
          if (value && value !== node.name) edit(p => { diagram(p).nodes.find(n => n.id === node.id).name = value; });
        };
        input.onkeydown = event => {
          if (event.isComposing || !['Escape', 'Enter'].includes(event.key)) return;
          event.preventDefault();
          if (event.key === 'Escape') input.value = node.name;
          input.blur();
          (button.isConnected ? button : viewport).focus({ preventScroll: true });
        };
      };
      canvas.append(button);
      if (resultBadge) canvas.append(resultBadge);
    }
    palette.scrollTop = paletteScroll;
  }
  function activate(id) { selected = id; navigate('safety-fta'); }
  return { element, navigation, render, activate };
}
