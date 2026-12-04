function createAnalysisCollections(userId, projectData, category, onChange) {
  const { collectionTypes, limits, newId, normalizeCollections } = SysmlModel;
  const isMeasure = category.group === 'measures';

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, action) {
    const node = element('button', text);
    node.type = 'button';
    node.onclick = action;
    return node;
  }

  const page = element('section', '', 'analysis-collections');
  const status = element('p', '', 'collection-status');
  status.setAttribute('role', 'status');
  const actions = element('div', '', 'collection-actions');
  const content = element('div', '', 'collection-content');
  const drafts = new Map();
  const pendingRows = new Map();
  const read = () => normalizeCollections(projectData.read('collections'));
  const sourceLabel = 'FMEA';
  const fields = {
    failure: 'Failure mode', prevention: 'Prevention measure', detection: 'Detection measure'
  };
  const fmeaRows = () => [
    ...(projectData.read('fmea') ?? []),
    ...(projectData.read('analysisModels') ?? []).filter(record => record.kind === 'fmea')
      .flatMap(record => (record.rows ?? []).map(row => ({ ...row, modelName: record.name })))
  ];
  const cellText = (row, key) => typeof row[key] === 'string' ? row[key].trim() : '';

  if (category.types.some(type => type === 'Failure mode' || type === 'Malfunction')) {
    actions.append(button('SysML 고장 가져오기', importSysml));
  }
  if (category.id === 'collection-failure-mode' || category.scope === 'measures') {
    actions.append(button('FMEA 항목 가져오기', importFmea));
  }
  actions.append(button('+ Collection 추가', addCollection));
  const help = element('p', worksheetNavigationHelp + ' · Shift+Enter로 줄바꿈 · Delete/Backspace로 설명·출처·등급 비우기 · 열 제목 경계를 드래그해 너비 조절', 'collection-grid-help');
  page.append(actions, help, status, content);
  page.addCollection = addCollection;
  page.focusCollection = id => {
    const section = content.querySelector('[data-collection-id="' + CSS.escape(id) + '"]');
    section?.querySelector('h2')?.focus();
  };
  page.canRestoreProjectHistory = () => {
    if (!drafts.size && !pendingRows.size) return true;
    status.textContent = '작업 기록을 변경하려면 편집 중인 행을 먼저 저장하거나 취소하세요.';
    return false;
  };
  page.restoreProjectHistory = () => {
    const focused = document.activeElement.closest('[data-collection-id]');
    render();
    onChange?.();
    if (focused) page.focusCollection(focused.dataset.collectionId);
    status.textContent = '프로젝트 작업 기록에서 컬렉션을 복원했습니다.';
  };

  function save(data, message, onSaved) {
    if (!projectData.write('collections', normalizeCollections(data))) {
      status.textContent = '프로젝트 초안에 저장하지 못했습니다.';
      return false;
    }
    onSaved?.();
    status.textContent = message;
    render();
    onChange?.();
    return true;
  }

  function importSysml() {
    const data = read();
    const entries = projectData.failureItems().filter(entry => category.types.includes(entry.type));
    const { added, linked, ambiguous } = SysmlModel.importCollectionFailures(data, entries);
    const warning = ambiguous ? ` 기존 원본을 하나로 식별할 수 없는 항목 ${ambiguous}개를 건너뛰었습니다.` : '';
    if (added || linked) save(data, `SysML 고장 ${added}개를 추가하고 기존 항목 ${linked}개의 원본을 연결했습니다.` + warning);
    else status.textContent = '가져올 새 SysML 고장이 없습니다.' + warning;
  }

  function importFmea() {
    const data = read();
    let added = 0;
    let linked = 0;
    function findOrAdd(group, row, key, source) {
      const name = cellText(row, key).slice(0, limits.maxNameLength);
      if (!name) return null;
      const type = fields[key];
      const existing = data[group].find(item => item.type === type && item.name === name && item.source === source);
      if (existing) return existing;
      const entry = { id: newId(), type, name, source, description: '' };
      if (group === 'measures') entry.eventIds = [];
      data[group].push(entry);
      added++;
      return entry;
    }
    for (const row of fmeaRows()) {
      const context = [sourceLabel, row.modelName, ...['structure', 'element', 'function'].map(key => cellText(row, key))]
        .filter(Boolean).join(' / ').slice(0, limits.maxTextLength);
      const event = findOrAdd('events', row, 'failure', context);
      for (const field of category.scope === 'measures' ? ['prevention', 'detection'] : []) {
        const measure = findOrAdd('measures', row, field, context);
        if (event && measure && !measure.eventIds.includes(event.id)) {
          measure.eventIds.push(event.id);
          linked++;
        }
      }
    }
    if (added || linked) save(data, 'FMEA 항목 ' + added + '개와 연결 ' + linked + '개를 추가했습니다.');
    else status.textContent = '가져올 새 FMEA 항목이 없습니다.';
  }

  function render() {
    const data = read();
    content.replaceChildren();
    const items = data[category.group].filter(item => category.types.includes(item.type));
    for (const collection of listCollections(data, category)) {
      renderTable(collection, items.filter(item => (item.collectionId ?? '') === collection.id));
    }

    function renderTable(collection, items) {
      const group = category.group;
      const categoryKey = collection.id;
      const section = element('section', '', 'collection-group');
      section.dataset.collectionId = categoryKey;
      const bar = element('div', '', 'collection-actions');
      const heading = element('h2', collection.name);
      heading.tabIndex = -1;
      bar.append(heading, button('행 추가', () => {
        const item = { id: newId(), type: category.types[0], collectionId: categoryKey };
        if (isMeasure) item.eventIds = [];
        pendingRows.set(item.id, item);
        empty?.remove();
        renderRow(body, data, group, item).focus();
      }));
      if (categoryKey) bar.append(button('컬렉션 삭제', () => {
        if (!page.canRestoreProjectHistory()) return;
        if (!window.confirm('‘' + collection.name + '’ 컬렉션을 삭제할까요? 항목은 기본 컬렉션으로 이동합니다.')) return;
        const latest = read();
        const key = isMeasure ? 'measureCollections' : 'eventCollections';
        latest[key] = latest[key].filter(entry => entry.id !== categoryKey);
        for (const item of latest[group]) {
          if (item.collectionId === categoryKey) delete item.collectionId;
        }
        if (save(latest, '컬렉션을 삭제하고 항목을 기본 컬렉션으로 이동했습니다.')) page.focusCollection('');
      }));
      section.append(bar);
      const scroller = element('div', '', 'collection-scroll collection-grid-scroll');
      const table = element('table');
      table.setAttribute('aria-label', collection.name);
      const header = table.createTHead().insertRow();
      const labels = [
        '유형', '이름', '설명', '출처',
        ...(isMeasure ? ['Detection', '컬렉션', '관련 항목'] : ['Severity', 'Occurrence', '컬렉션']), '관리'
      ];
      for (const label of labels) {
        const th = element('th', label);
        th.scope = 'col';
        header.append(th);
      }
      const body = table.createTBody();
      for (const item of items) renderRow(body, data, group, item);
      for (const pending of pendingRows.values()) {
        if (pending.collectionId === categoryKey) renderRow(body, data, group, pending);
      }
      let empty;
      if (!body.rows.length) {
        empty = body.insertRow();
        const cell = empty.insertCell();
        cell.colSpan = labels.length;
        cell.textContent = '등록된 항목이 없습니다.';
      }
      scroller.append(table);
      enableWorksheetCellNavigation(table);
      resizeWorksheetColumns(table, 'weblambda.collection.widths.' + userId + '.' + category.id,
        isMeasure ? [160, 160, 200, 140, 100, 140, 160, 175] : [135, 155, 210, 140, 105, 110, 145, 175]);
      section.append(scroller);
      content.append(section);
    }

  }

  function addCollection() {
    const dialog = element('dialog', '', 'sysml-dialog collection-dialog');
    const title = element('h2', '컬렉션 추가');
    title.id = 'named-collection-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const form = element('form');
    const label = element('label', '컬렉션 이름', 'sysml-field');
    const name = element('input');
    Object.assign(name, { required: true, maxLength: limits.maxNameLength });
    name.oninput = () => name.setCustomValidity('');
    label.append(name);
    const controls = element('div', '', 'collection-actions');
    const submit = element('button', '추가');
    submit.type = 'submit';
    controls.append(button('취소', () => dialog.close()), submit);
    const error = element('output');
    error.setAttribute('role', 'alert');
    form.append(title, label, error, controls);
    form.onsubmit = event => {
      event.preventDefault();
      const data = read();
      const value = name.value.trim();
      if (!value || listCollections(data, category).some(collection => collection.name === value)) {
        name.setCustomValidity(value ? '이미 사용 중인 컬렉션 이름입니다.' : '컬렉션 이름을 입력하세요.');
        name.reportValidity();
        return;
      }
      const collection = { id: newId(), name: value };
      if (isMeasure) data.measureCollections.push({ ...collection, scope: category.scope });
      else data.eventCollections.push({ ...collection, type: category.types[0] });
      if (save(data, '컬렉션을 추가했습니다.')) {
        dialog.close();
        page.focusCollection(collection.id);
      } else error.textContent = status.textContent;
    };
    dialog.append(form);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    name.focus();
  }

  function renderRow(body, data, group, item) {
    const row = body.insertRow();
    const draft = { ...(drafts.get(item.id) ?? item) };
    const isMeasure = group === 'measures';
    const isNew = pendingRows.has(item.id);
    row.classList.add('collection-edit-row');
    row.dataset.collectionItemId = item.id;

    function changed() {
      drafts.set(item.id, draft);
      saveButton.disabled = false;
      cancelButton.disabled = false;
    }

    function field(key, label, control) {
      control.setAttribute('aria-label', label);
      control.value = draft[key] ?? '';
      control.addEventListener('input', () => {
        draft[key] = control.value;
        control.setCustomValidity('');
        changed();
      });
      row.insertCell().append(control);
      return control;
    }

    const type = element('select');
    for (const value of isMeasure ? category.types : collectionTypes.events) type.add(new Option(value, value));
    field('type', '유형', type);
    const name = field('name', '이름', element('input'));
    Object.assign(name, { required: true, maxLength: limits.maxNameLength });
    const description = field('description', '설명', element('textarea'));
    Object.assign(description, { rows: 2, maxLength: limits.maxTextLength });
    description.dataset.worksheetClearable = '';
    const source = field('source', '출처', element('input'));
    source.maxLength = limits.maxTextLength;
    source.dataset.worksheetClearable = '';
    for (const [key, label] of isMeasure
      ? [['detection', 'Detection']] : [['severity', 'Severity'], ['occurrence', 'Occurrence']]) {
      const rating = element('select');
      rating.add(new Option('미지정', ''));
      for (let value = 1; value <= 10; value++) rating.add(new Option(value, value));
      rating.dataset.worksheetClearable = '';
      field(key, label, rating);
    }

    const collection = element('select');
    for (const { id, name } of listCollections(data, category)) {
      collection.add(new Option(name, id));
    }
    field('collectionId', '컬렉션', collection);

    if (isMeasure) {
      const related = element('details', '', 'collection-row-links');
      const summary = element('summary');
      const links = element('div', '', 'collection-links');
      const selected = new Set(draft.eventIds);
      const updateSummary = () => {
        const names = data.events.filter(event => selected.has(event.id)).map(event => event.name);
        summary.textContent = names.join(', ') || '관련 항목 선택';
      };
      for (const event of data.events) {
        const check = element('input');
        check.type = 'checkbox';
        check.checked = selected.has(event.id);
        check.onchange = () => {
          if (check.checked) selected.add(event.id);
          else selected.delete(event.id);
          draft.eventIds = [...selected];
          changed();
          updateSummary();
        };
        const label = element('label');
        label.append(check, event.type + ' · ' + event.name + (event.source ? ' · ' + event.source : ''));
        links.append(label);
      }
      if (!data.events.length) links.append(element('p', '연결할 항목이 없습니다.'));
      updateSummary();
      related.append(summary, links);
      row.insertCell().append(related);
    }

    const controls = element('div', '', 'collection-actions');
    const saveButton = button('저장', () => {
      if (!name.value.trim()) name.setCustomValidity('이름을 입력하세요.');
      if (!name.reportValidity()) return;
      const latest = read();
      const index = latest[group].findIndex(entry => entry.id === item.id);
      if (isNew) latest[group].push(draft);
      else if (index >= 0) latest[group][index] = draft;
      else {
        status.textContent = '저장할 항목을 찾을 수 없습니다.';
        return;
      }
      save(latest, '프로젝트 초안에 반영했습니다.', clearDraft);
    });
    const cancelButton = button('취소', () => {
      clearDraft();
      render();
    });
    saveButton.disabled = !isNew && !drafts.has(item.id);
    cancelButton.disabled = saveButton.disabled;
    controls.append(saveButton, cancelButton);
    if (!isNew) controls.append(button('삭제', () => {
      if (!window.confirm('‘' + item.name + '’ 항목을 삭제할까요?')) return;
      const latest = read();
      latest[group] = latest[group].filter(entry => entry.id !== item.id);
      save(latest, '항목을 삭제했습니다.', clearDraft);
    }));
    row.insertCell().append(controls);
    return name;

    function clearDraft() {
      drafts.delete(item.id);
      pendingRows.delete(item.id);
    }
  }

  render();
  return page;
}
