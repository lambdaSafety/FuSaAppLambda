function createAnalysisCollections(_user, projectData) {
  const { collectionTypes, limits, newId, normalizeCollections } = SysmlModel;
  const headings = { events: 'Hazard / Failure / Malfunction', measures: 'Measures / Mechanisms' };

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
  const read = () => normalizeCollections(projectData.read('collections'));
  const sourceLabel = 'FMEA';
  const fields = {
    failure: 'Failure mode', prevention: 'Prevention measure', detection: 'Detection measure'
  };
  const fmeaRows = () => projectData.read('fmea') ?? [];
  const cellText = (row, key) => typeof row[key] === 'string' ? row[key].trim() : '';

  actions.append(
    button('SysML 고장 가져오기', importSysml),
    button('FMEA 항목 가져오기', importFmea)
  );
  page.append(actions, status, content);

  function save(data, message) {
    if (!projectData.write('collections', normalizeCollections(data))) {
      status.textContent = '프로젝트 초안에 저장하지 못했습니다.';
      return false;
    }
    status.textContent = message;
    render();
    return true;
  }

  function importSysml() {
    const data = read();
    let count = 0;
    for (const entry of projectData.failureItems()) {
      if (data.events.some(item => item.type === entry.type && item.source === entry.source)) continue;
      data.events.push({ id: newId(), ...entry });
      count++;
    }
    if (count) save(data, 'SysML 고장 ' + count + '개를 가져왔습니다.');
    else status.textContent = '가져올 새 SysML 고장이 없습니다.';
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
      const context = [sourceLabel, ...['structure', 'element', 'function'].map(key => cellText(row, key))]
        .filter(Boolean).join(' / ').slice(0, limits.maxTextLength);
      const event = findOrAdd('events', row, 'failure', context);
      for (const field of ['prevention', 'detection']) {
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
    for (const [group, heading] of Object.entries(headings)) {
      const section = element('section', '', 'collection-group');
      const bar = element('div', '', 'collection-actions');
      bar.append(element('h2', heading), button('항목 추가', () => edit(group)));
      section.append(bar);
      if (!data[group].length) {
        section.append(element('p', '등록된 항목이 없습니다.'));
        content.append(section);
        continue;
      }
      const scroller = element('div', '', 'collection-scroll');
      const table = element('table');
      table.setAttribute('aria-label', heading);
      const header = table.createTHead().insertRow();
      for (const label of ['유형', '이름', '설명', '출처', ...(group === 'measures' ? ['관련 항목'] : []), '편집']) {
        const th = element('th', label);
        th.scope = 'col';
        header.append(th);
      }
      const body = table.createTBody();
      const names = new Map(data.events.map(item => [item.id, item.name]));
      for (const item of data[group]) {
        const row = body.insertRow();
        for (const text of [item.type, item.name, item.description, item.source]) {
          row.insertCell().textContent = text || '—';
        }
        if (group === 'measures') row.insertCell().textContent = item.eventIds.map(id => names.get(id)).join(', ') || '—';
        const editButton = button('편집', () => edit(group, item));
        editButton.setAttribute('aria-label', item.name + ' 편집');
        row.insertCell().append(editButton);
      }
      scroller.append(table);
      section.append(scroller);
      content.append(section);
    }
  }

  function edit(group, item) {
    const dialog = element('dialog', '', 'sysml-dialog collection-dialog');
    const title = element('h2', item ? 'Collection 항목 편집' : 'Collection 항목 추가');
    title.id = 'collection-editor-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const form = element('form');
    form.append(title);

    function field(label, control) {
      const wrapper = element('label', label, 'sysml-field');
      wrapper.append(control);
      form.append(wrapper);
      return control;
    }

    const type = field('유형', element('select'));
    for (const value of collectionTypes[group]) type.add(new Option(value, value));
    if (item) type.value = item.type;
    const name = field('이름', element('input'));
    Object.assign(name, { required: true, maxLength: limits.maxNameLength, value: item?.name ?? '' });
    name.oninput = () => name.setCustomValidity('');
    const description = field('설명 (선택)', element('textarea'));
    Object.assign(description, { rows: 3, maxLength: limits.maxTextLength, value: item?.description ?? '' });
    const source = field('출처 (선택)', element('input'));
    Object.assign(source, { maxLength: limits.maxTextLength, value: item?.source ?? '' });

    const links = new Map();
    if (group === 'measures') {
      const related = element('fieldset', '', 'collection-links');
      related.append(element('legend', '관련 Hazard / Failure / Malfunction'));
      for (const event of read().events) {
        const check = element('input');
        check.type = 'checkbox';
        check.checked = item?.eventIds.includes(event.id) ?? false;
        links.set(event.id, check);
        const label = element('label');
        label.append(check, event.type + ' · ' + event.name + (event.source ? ' · ' + event.source : ''));
        related.append(label);
      }
      if (!links.size) related.append(element('p', '연결할 항목이 없습니다.'));
      form.append(related);
    }
    const controls = element('div', '', 'collection-actions');
    const error = element('output');
    error.setAttribute('role', 'alert');
    if (item) controls.append(button('삭제', () => {
      const data = read();
      if (!window.confirm('‘' + item.name + '’ 항목을 삭제할까요?')) return;
      data[group] = data[group].filter(entry => entry.id !== item.id);
      if (save(data, '항목을 삭제했습니다.')) dialog.close();
      else error.textContent = status.textContent;
    }));
    const submit = element('button', '저장');
    submit.type = 'submit';
    controls.append(button('취소', () => dialog.close()), submit);
    form.append(error, controls);

    form.onsubmit = event => {
      event.preventDefault();
      if (!name.value.trim()) {
        name.setCustomValidity('이름을 입력하세요.');
        name.reportValidity();
        return;
      }
      const data = read();
      const entry = { id: item?.id ?? newId(), type: type.value, name: name.value,
        description: description.value, source: source.value };
      if (group === 'measures') entry.eventIds = [...links].filter(([, check]) => check.checked).map(([id]) => id);
      const index = data[group].findIndex(row => row.id === entry.id);
      if (index < 0) data[group].push(entry);
      else data[group][index] = entry;
      if (save(data, '프로젝트 초안에 반영했습니다.')) dialog.close();
      else error.textContent = status.textContent;
    };
    dialog.append(form);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
    name.focus();
  }

  render();
  return page;
}
