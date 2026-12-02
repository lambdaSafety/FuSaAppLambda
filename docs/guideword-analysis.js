function createGuidewordAnalysis(_user, projectData) {
  const worksheets = projectData.guidewords;
  const { modelKinds, guidewordColumns, limits } = SysmlModel;
  let selectedId = '';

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

  const page = element('section', '', 'guideword-page');
  const toolbar = element('div', '', 'collection-actions');
  const worksheet = element('section', '', 'collection-group');
  const status = element('p', '', 'collection-status');
  status.setAttribute('role', 'status');
  page.append(toolbar, status, worksheet);

  function modelLabel(model) {
    return model.name + ' · ' + modelKinds[model.kind];
  }

  function field(label, control) {
    const line = element('label', label, 'sysml-field');
    line.append(control);
    return line;
  }

  function openForm(titleText, fields, submitText, onSubmit) {
    const dialog = element('dialog', '', 'sysml-dialog collection-dialog');
    const title = element('h2', titleText);
    title.id = 'guideword-dialog-title';
    dialog.setAttribute('aria-labelledby', title.id);
    const form = element('form');
    const controls = element('div', '', 'collection-actions');
    const error = element('output');
    error.setAttribute('role', 'alert');
    const submit = element('button', submitText);
    submit.type = 'submit';
    controls.append(button('취소', () => dialog.close()), submit);
    form.append(title, ...fields, error, controls);
    form.onsubmit = event => {
      event.preventDefault();
      const result = onSubmit();
      if (result === true) dialog.close();
      else error.textContent = result;
    };
    dialog.append(form);
    dialog.addEventListener('close', () => dialog.remove(), { once: true });
    document.body.append(dialog);
    dialog.showModal();
  }

  function chooseModel() {
    const { models, sheets } = worksheets.read();
    const existing = new Set(sheets.map(sheet => sheet.modelId));
    if (!models.length) {
      status.textContent = '시스템 모델에서 SysML 모델을 먼저 만드세요.';
      return;
    }
    const select = element('select');
    select.required = true;
    select.add(new Option('모델 선택', ''));
    for (const model of models) {
      select.add(new Option(modelLabel(model) + (existing.has(model.id) ? ' (워크시트 있음)' : ''), model.id));
    }
    openForm('가이드워드 워크시트 추가', [field('SysML 모델', select)], '열기', () => {
      const id = worksheets.create(select.value);
      if (!id) return '선택한 모델의 워크시트를 열 수 없습니다.';
      selectedId = id;
      status.textContent = '';
      render();
      return true;
    });
  }

  function showFailures(list, failures) {
    list.replaceChildren();
    for (const failure of failures) {
      const li = element('li', failure.name);
      if (failure.text) li.append(element('small', failure.text));
      list.append(li);
    }
  }

  function deviationCell(cell, row, guideword, column) {
    const list = element('ul', '', 'guideword-failures');
    showFailures(list, row.failures.filter(failure => failure.guideword === guideword));
    const form = element('form', '', 'guideword-cell-form');
    const name = element('input');
    Object.assign(name, { required: true, maxLength: limits.maxNameLength, placeholder: '고장 입력' });
    name.setAttribute('aria-label', row.name + ' · ' + column + ' · 고장 이름');
    name.oninput = () => name.setCustomValidity('');
    const submit = element('button', '+');
    submit.type = 'submit';
    submit.setAttribute('aria-label', row.name + ' · ' + column + ' · 고장 추가');
    form.append(name, submit);
    form.onsubmit = event => {
      event.preventDefault();
      if (!name.value.trim()) {
        name.setCustomValidity('고장 이름을 입력하세요.');
        name.reportValidity();
        return;
      }
      const id = worksheets.addFailure(selectedId, row.id, { guideword, name: name.value });
      if (!id) {
        status.textContent = '고장을 추가하지 못했습니다. 분석 대상과 포트 제외 옵션을 확인하세요.';
        return;
      }
      const updated = worksheets.rows(selectedId).find(target => target.id === row.id);
      showFailures(list, updated.failures.filter(failure => failure.guideword === guideword));
      status.textContent = row.name + '에 ‘' + name.value.trim() + '’을(를) 추가했습니다.';
      name.value = '';
      name.focus();
    };
    cell.append(list, form);
  }

  function render() {
    const { models, sheets } = worksheets.read();
    const modelMap = new Map(models.map(model => [model.id, model]));
    const sheetMap = new Map(sheets.map(sheet => [sheet.modelId, sheet]));
    if (!sheetMap.has(selectedId)) selectedId = sheets[0]?.modelId ?? '';
    const sheet = sheetMap.get(selectedId);
    toolbar.replaceChildren(button('+ 가이드워드', chooseModel));
    worksheet.replaceChildren();
    if (!sheet) {
      worksheet.append(element('p', '+ 가이드워드를 눌러 분석할 SysML 모델을 선택하세요.'));
      return;
    }
    const modelPicker = element('select');
    modelPicker.setAttribute('aria-label', '가이드워드 워크시트');
    for (const { modelId } of sheets) modelPicker.add(new Option(modelLabel(modelMap.get(modelId)), modelId));
    modelPicker.value = selectedId;
    modelPicker.onchange = () => { selectedId = modelPicker.value; status.textContent = ''; render(); };
    toolbar.append(modelPicker);

    const exclude = element('input');
    exclude.type = 'checkbox';
    exclude.checked = sheet.excludePorts;
    exclude.onchange = () => {
      if (worksheets.setExcludePorts(sheet.modelId, exclude.checked)) status.textContent = '';
      else status.textContent = '포트 제외 옵션을 저장하지 못했습니다.';
      render();
    };
    const exclusionLabel = element('label');
    exclusionLabel.append(exclude, ' 포트 제외');
    const bar = element('div', '', 'collection-actions');
    bar.append(element('h2', modelMap.get(selectedId).name), exclusionLabel);
    worksheet.append(bar);

    const rows = worksheets.rows(selectedId);
    if (!rows.length) {
      worksheet.append(element('p', '워크시트에 포함되는 SysML 항목이 없습니다.'));
      return;
    }
    const scroll = element('div', '', 'collection-scroll');
    const table = element('table');
    table.className = 'guideword-matrix';
    table.setAttribute('aria-label', '가이드워드 분석 워크시트');
    const header = table.createTHead().insertRow();
    for (const label of ['분석 대상', ...Object.values(guidewordColumns)]) {
      const th = element('th', label);
      th.scope = 'col';
      header.append(th);
    }
    const body = table.createTBody();
    const otherFailures = element('ul', '', 'guideword-failures');
    for (const row of rows) {
      const tr = body.insertRow();
      const target = element('th', row.name);
      target.scope = 'row';
      target.title = [row.scope, row.name].filter(Boolean).join(' › ');
      tr.append(target);
      for (const [guideword, column] of Object.entries(guidewordColumns)) {
        deviationCell(tr.insertCell(), row, guideword, column);
      }
      for (const failure of row.failures.filter(entry => !Object.hasOwn(guidewordColumns, entry.guideword))) {
        otherFailures.append(element('li', [row.name, failure.guideword, failure.name].filter(Boolean).join(' · ')));
      }
    }
    scroll.append(table);
    resizeWorksheetColumns(table, 'weblambda.guideword.widths.' + _user,
      [176, ...Object.values(guidewordColumns).map(() => 154)], 1);
    worksheet.append(scroll);
    if (otherFailures.children.length) {
      const details = element('details');
      details.append(element('summary', '편차 열에 배정되지 않은 기존 고장'), otherFailures);
      worksheet.append(details);
    }
  }

  render();
  return page;
}
