const fmeaColumns = [
  ['structure', '구조'], ['element', '엘리먼트'], ['function', '기능'],
  ['failure', '고장 모드'], ['effect', '고장 영향'], ['cause', '고장 원인'],
  ['prevention', '현재 예방 관리'], ['detection', '현재 검출 관리'],
  ['s', 'S_전'], ['o', 'O_전'], ['d', 'D_전'], ['ap', 'AP_전'],
  ['improvedPrevention', '개선 예방 관리'], ['improvedDetection', '개선 검출 관리'],
  ['owner', '담당자'], ['dueDate', '목표일'], ['status', '상태'],
  ['sAfter', 'S_후'], ['oAfter', 'O_후'], ['dAfter', 'D_후'], ['apAfter', 'AP_후'],
  ['apChange', 'AP 변화']
];

const fmeaRatings = new Set(['s', 'o', 'd', 'sAfter', 'oAfter', 'dAfter']);
const fmeaCalculated = new Set(['ap', 'apAfter', 'apChange']);
const fmeaStatuses = ['open', 'working', 'closed'];
const fmeaApMatrix = [
  ['HHHH', 'HHHH', 'HHHM', 'HMLL', 'LLLL'], // S 9–10
  ['HHHH', 'HHHM', 'HMMM', 'MMLL', 'LLLL'], // S 7–8
  ['HHMM', 'MMML', 'MLLL', 'LLLL', 'LLLL'], // S 4–6
  ['MMLL', 'LLLL', 'LLLL', 'LLLL', 'LLLL'], // S 2–3
  ['LLLL', 'LLLL', 'LLLL', 'LLLL', 'LLLL']  // S 1
];

function fmeaActionPriority(severity, occurrence, detection) {
  if (![severity, occurrence, detection].every(value => /^(10|[1-9])$/.test(value))) return '';
  const s = severity >= 9 ? 0 : severity >= 7 ? 1 : severity >= 4 ? 2 : severity >= 2 ? 3 : 4;
  const o = occurrence >= 8 ? 0 : occurrence >= 6 ? 1 : occurrence >= 4 ? 2 : occurrence >= 2 ? 3 : 4;
  const d = detection >= 7 ? 0 : detection >= 5 ? 1 : detection >= 2 ? 2 : 3;
  return fmeaApMatrix[s][o][d];
}

function calculateFmeaRow(row) {
  row.ap = fmeaActionPriority(row.s, row.o, row.d);
  row.apAfter = fmeaActionPriority(row.sAfter, row.oAfter, row.dAfter);
  row.apChange = row.ap && row.apAfter ? row.ap + ' → ' + row.apAfter : '';
}

function identifyFmeaRows(rows) {
  const seen = new Set();
  return rows.map(row => {
    const id = typeof row.id === 'string' && row.id && !seen.has(row.id) ? row.id : SysmlModel.newId();
    seen.add(id);
    return id === row.id ? row : { ...row, id };
  });
}

function createFmeaWorksheet(userId, projectData, { derived, allowLegacyImport = true } = {}) {
  const storageKey = 'weblambda.fmea.v1.' + userId;
  const panel = document.createElement('section');
  panel.className = 'fmea-panel';
  const add = document.createElement('button');
  add.type = 'button';
  add.textContent = '행 추가';
  const legacyImport = document.createElement('button');
  legacyImport.type = 'button';
  legacyImport.textContent = '브라우저의 이전 FMEA 가져오기';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = derived
    ? (derived.added ? 'SysML 모델에서 ' + derived.added + '행을 추가했습니다.' : '이 모델에서 추가할 새 FMEA 행이 없습니다.')
    : '입력 내용은 Supabase 저장 시 프로젝트와 함께 저장됩니다.';
  const viewport = document.createElement('div');
  viewport.className = 'fmea-scroll';
  const sourceReview = document.createElement('details');
  const sourceSummary = document.createElement('summary');
  const sourceList = document.createElement('ul');
  sourceReview.append(sourceSummary, sourceList);
  const table = document.createElement('table');
  table.setAttribute('aria-label', 'FMEA 워크시트');
  const head = table.createTHead().insertRow();
  const body = table.createTBody();
  for (const [, label] of fmeaColumns) {
    const th = document.createElement('th');
    th.scope = 'col';
    th.textContent = label;
    head.append(th);
  }
  function exampleRows() {
    return [
      { structure: '냉각 시스템', element: '냉각 팬', function: '공기를 순환시킨다', failure: '팬 회전 정지', effect: '장치 온도 상승', cause: '베어링 고착', prevention: '베어링 수명 검토', detection: '회전 내구 시험', s: 6, o: 3, d: 4 },
      { structure: '냉각 시스템', element: '온도 센서', function: '장치 온도를 측정한다', failure: '온도를 낮게 출력', effect: '팬 작동 지연', cause: '센서 특성 편차', prevention: '센서 공차 검토', detection: '기준 온도와 비교 시험', s: 5, o: 2, d: 3 }
    ];
  }
  function copyRows(stored) {
    if (!Array.isArray(stored) || stored.some(row => !row || typeof row !== 'object' || Array.isArray(row))) {
      throw new Error('FMEA 행 형식이 올바르지 않습니다.');
    }
    return structuredClone(stored);
  }
  function readLegacyRows() {
    if (!allowLegacyImport) return [];
    try {
      return copyRows(JSON.parse(localStorage.getItem(storageKey)) ?? []);
    } catch {
      return [];
    }
  }
  function updateLegacyImport() {
    legacyImport.hidden = !canSave || rows.length > 0 || !readLegacyRows().length;
  }
  let rows = [];
  let canSave = true;
  try {
    rows = copyRows(projectData.read('fmea') ?? []);
    if (!rows.length && !derived) status.textContent = '행을 추가하거나 SysML 모델에서 FMEA를 도출하세요.';
  } catch {
    canSave = false;
    status.textContent = '기존 데이터를 읽을 수 없습니다. 이 화면의 변경은 임시로만 유지됩니다.';
  }
  function save(value = rows) {
    if (!canSave) return true;
    const identified = identifyFmeaRows(value);
    if (projectData.write('fmea', identified)) {
      value.forEach((row, index) => { row.id = identified[index].id; });
      status.textContent = '프로젝트 초안에 반영됐습니다.';
      if (value === rows && sourceReview.open) renderSourceReview();
      return true;
    }
    status.textContent = '프로젝트 초안에 반영하지 못했습니다.';
    return false;
  }
  function refreshCalculated(tr, row) {
    calculateFmeaRow(row);
    for (const [index, [key]] of fmeaColumns.entries()) {
      if (fmeaCalculated.has(key)) tr.cells[index].firstElementChild.value = row[key];
    }
  }
  function appendRow(row) {
    const tr = body.insertRow();
    for (const [key, label] of fmeaColumns) {
      const ranked = fmeaRatings.has(key);
      const calculated = fmeaCalculated.has(key);
      const date = key === 'dueDate';
      const choices = ranked ? Array.from({ length: 10 }, (_, i) => i + 1)
        : key === 'status' ? fmeaStatuses : null;
      const field = document.createElement(calculated ? 'output' : choices ? 'select' : date ? 'input' : 'textarea');
      if (date) field.type = 'date';
      if (choices) {
        field.add(new Option('선택', ''));
        for (const value of choices) field.add(new Option(value, value));
      }
      field.setAttribute('aria-label', tr.rowIndex + '행 ' + label);
      field.value = row[key] ?? '';
      if (!calculated) field.addEventListener(choices || date ? 'change' : 'input', () => {
        row[key] = ranked && field.value ? Number(field.value) : field.value;
        if (ranked) refreshCalculated(tr, row);
        save();
      });
      tr.insertCell().append(field);
    }
    refreshCalculated(tr, row);
    return tr;
  }
  rows.forEach(appendRow);
  viewport.append(table);
  const navigation = enableWorksheetCellNavigation(table, { range: true, clear: clearCells, openRowMenu: showRowMenu });
  add.addEventListener('click', () => {
    const row = {};
    rows.push(row);
    navigation.focusCell(appendRow(row).cells[0]);
    save();
    updateLegacyImport();
  });
  const help = document.createElement('p');
  help.textContent = worksheetNavigationHelp + ' · Shift+Enter로 줄바꿈 · Delete/Backspace로 셀 비우기 · 드래그로 범위 선택 · Ctrl+C / Ctrl+V · 우클릭으로 행 삭제 · 열 제목 경계를 드래그해 너비 조절';
  const rowMenu = document.createElement('div');
  rowMenu.className = 'fmea-row-menu';
  rowMenu.setAttribute('popover', 'auto');
  rowMenu.setAttribute('role', 'menu');
  const remove = document.createElement('button');
  remove.type = 'button';
  remove.setAttribute('role', 'menuitem');
  remove.textContent = '행 삭제';
  rowMenu.append(remove);
  let menuCell;

  function showRowMenu(cell, x, y) {
    if (rowMenu.matches(':popover-open')) rowMenu.hidePopover();
    navigation.focusCell(cell);
    menuCell = cell;
    rowMenu.showPopover();
    rowMenu.style.left = Math.max(4, Math.min(x, window.innerWidth - rowMenu.offsetWidth - 4)) + 'px';
    rowMenu.style.top = Math.max(4, Math.min(y, window.innerHeight - rowMenu.offsetHeight - 4)) + 'px';
    remove.focus({ preventScroll: true });
  }

  body.addEventListener('contextmenu', event => {
    const cell = event.target.closest('td');
    if (!cell) return;
    event.preventDefault();
    const rect = cell.getBoundingClientRect();
    showRowMenu(cell, event.clientX || rect.left, event.clientY || rect.bottom);
  });
  remove.addEventListener('click', () => {
    const index = menuCell?.parentElement?.sectionRowIndex;
    if (!rows[index]) return;
    const column = menuCell.cellIndex;
    rowMenu.hidePopover();
    const remaining = rows.filter((_, rowIndex) => rowIndex !== index);
    if (canSave && !projectData.write('fmea', remaining)) {
      status.textContent = '행 삭제를 프로젝트 초안에 반영하지 못했습니다.';
      navigation.focusCell(menuCell);
      return;
    }
    rows = remaining;
    body.deleteRow(index);
    for (const row of [...body.rows].slice(index)) {
      fmeaColumns.forEach(([, label], col) => {
        row.cells[col].firstElementChild.setAttribute('aria-label', row.rowIndex + '행 ' + label);
      });
    }
    const next = body.rows[Math.min(index, body.rows.length - 1)]?.cells[column];
    if (next) navigation.focusCell(next);
    else add.focus();
    status.textContent = canSave ? (index + 1) + '행을 삭제했습니다.' : (index + 1) + '행을 이 화면에서만 삭제했습니다.';
    renderSourceReview();
    updateLegacyImport();
  });

  function sourceFindings() {
    return projectData.reviewFmeaSources?.(rows) ?? [];
  }

  function renderSourceReview() {
    const findings = sourceFindings();
    sourceReview.hidden = !findings.length;
    sourceSummary.textContent = `SysML 원본 검토 ${findings.length}행`;
    sourceList.replaceChildren();
    for (const finding of findings) {
      const { index, missing, legacy, changes, topology } = finding;
      const item = document.createElement('li');
      const row = rows[index];
      const label = row.failure || row.function || row.element || row.structure;
      const heading = document.createElement('strong');
      heading.textContent = `${index + 1}행${label ? ' · ' + label : ''} · ${missing ? '원본 누락' : legacy ? '기존 값과 원본 비교' : '원본 변경'}`;
      item.append(heading);
      if (!missing) {
        const fields = document.createElement('ul');
        for (const { key, before, after, worksheet, keep } of changes) {
          const detail = document.createElement('li');
          const name = fmeaColumns.find(([field]) => field === key)[1];
          detail.textContent = `${name} · ${before || '빈 값'} → ${after || '빈 값'}${keep ? ' · 워크시트 값 유지 (' + (worksheet || '빈 값') + ')' : ''}`;
          fields.append(detail);
        }
        const topologyLabels = { owners: '상위 항목', causes: '직접 원인', effects: '직접 영향' };
        for (const key of topology) {
          const detail = document.createElement('li');
          detail.textContent = `${topologyLabels[key]} 참조가 변경되었습니다.`;
          fields.append(detail);
        }
        const refresh = document.createElement('button');
        refresh.type = 'button';
        refresh.textContent = legacy ? '기존 입력을 유지하고 원본 기준 저장' : '원본 변경 반영';
        refresh.addEventListener('click', () => {
          const update = sourceFindings().find(item => item.index === index)?.update;
          if (!update || !canSave) return;
          if (!save(rows.map((row, i) => i === index ? { ...row, ...update } : row))) return;
          Object.assign(rows[index], update);
          const tr = body.rows[index];
          fmeaColumns.forEach(([key], column) => {
            if (Object.hasOwn(update, key)) tr.cells[column].firstElementChild.value = update[key];
          });
          status.textContent = `${index + 1}행의 SysML 원본 기준을 갱신했습니다.`;
          renderSourceReview();
          navigation.focusCell(tr.cells[0]);
        });
        if (fields.children.length) item.append(fields);
        item.append(refresh);
      }
      sourceList.append(item);
    }
  }
  function clearCells(selection) {
    const replacements = new Map();
    const controls = [];
    for (const cells of selection) {
      const index = cells[0].parentElement.sectionRowIndex;
      const row = { ...rows[index] };
      let changed = false;
      for (const cell of cells) {
        const [key] = fmeaColumns[cell.cellIndex];
        const field = cell.firstElementChild;
        if (fmeaCalculated.has(key) || !field.value) continue;
        row[key] = '';
        controls.push(field);
        changed = true;
      }
      if (changed) {
        calculateFmeaRow(row);
        replacements.set(index, row);
      }
    }
    if (!replacements.size || !save(rows.map((row, index) => replacements.get(index) ?? row))) return;
    for (const field of controls) field.value = '';
    for (const [index, row] of replacements) {
      Object.assign(rows[index], row);
      refreshCalculated(body.rows[index], rows[index]);
    }
    if (sourceReview.open) renderSourceReview();
  }
  table.addEventListener('copy', event => {
    if (event.target !== table) return;
    const matrix = navigation.selection().map(row => row.map(cell => cell.firstElementChild.value));
    if (!matrix.length) return;
    const quote = value => /["\t\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
    event.clipboardData.setData('text/plain', matrix.map(row => row.map(quote).join('\t')).join('\r\n'));
    event.preventDefault();
  });
  table.addEventListener('paste', event => {
    const text = event.clipboardData.getData('text/plain');
    const first = navigation.selection()[0]?.[0];
    if (!first || !text || (event.target !== table &&
        (event.target.tagName !== 'TEXTAREA' || !/[\t\n\r]/.test(text)))) return;
    event.preventDefault();
    const matrix = parseFmeaClipboard(text);
    const top = first.parentElement.sectionRowIndex;
    const left = first.cellIndex;
    const updates = [];
    for (const [i, values] of matrix.entries()) {
      for (const [j, value] of values.entries()) {
        const column = fmeaColumns[left + j];
        if (!column) {
          status.textContent = '붙여넣을 범위가 마지막 열(AP 변화)을 넘어갑니다.';
          return;
        }
        const [key, label] = column;
        if (fmeaCalculated.has(key)) continue;
        const ranked = fmeaRatings.has(key);
        const input = key === 'status' ? value.trim().toLowerCase()
          : ranked || key === 'dueDate' ? value.trim() : value;
        if (input && ((ranked && !/^(10|[1-9])$/.test(input)) ||
            (key === 'status' && !fmeaStatuses.includes(input)) ||
            (key === 'dueDate' && !validFmeaDate(input)))) {
          status.textContent = (top+i+1) + '행 ' + label + ' 값을 확인하세요. ' +
            (ranked ? '1~10' : key === 'status' ? fmeaStatuses.join(', ') : 'YYYY-MM-DD');
          return;
        }
        updates.push({ index: top+i, col: left+j, key, value: ranked && input ? Number(input) : input });
      }
    }
    const affected = new Set();
    for (const update of updates) {
      while (update.index >= rows.length) {
        rows.push({});
        appendRow(rows.at(-1));
      }
      rows[update.index][update.key] = update.value;
      body.rows[update.index].cells[update.col].firstElementChild.value = update.value;
      affected.add(update.index);
    }
    for (const index of affected) refreshCalculated(body.rows[index], rows[index]);
    if (affected.size) save();
  });
  function dropTarget(event) {
    const cell = event.target.closest('td');
    if (!cell || !event.dataTransfer.types.includes(fmeaItemDragType)) return;
    return ['failure', 'cause', 'effect', 'prevention', 'detection', 'improvedPrevention', 'improvedDetection']
      .includes(fmeaColumns[cell.cellIndex][0]) ? cell : undefined;
  }
  body.addEventListener('dragover', event => {
    if (!dropTarget(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  });
  body.addEventListener('drop', event => {
    const cell = dropTarget(event);
    if (!cell) return;
    event.preventDefault();
    let item;
    try { item = JSON.parse(event.dataTransfer.getData(fmeaItemDragType)); }
    catch { return; }
    const key = fmeaColumns[cell.cellIndex][0];
    const failureField = key === 'failure' || key === 'cause' || key === 'effect';
    if (key === 'failure' && item?.type !== 'Failure mode') {
      status.textContent = 'Failure mode 항목을 끌어 놓으세요.';
      return;
    }
    if (!item || typeof item.name !== 'string' || !item.name.trim() ||
        item.group !== (failureField ? 'failure' : 'measure')) {
      status.textContent = failureField ? '고장 항목을 끌어 놓으세요.' : 'Measure 항목을 끌어 놓으세요.';
      return;
    }
    const field = cell.firstElementChild;
    const entries = field.value ? field.value.split('\n') : [];
    if (!entries.includes(item.name)) {
      entries.push(item.name);
      field.value = entries.join('\n');
      rows[cell.parentElement.sectionRowIndex][key] = field.value;
      save();
    }
    navigation.focusCell(cell);
  });
  resizeWorksheetColumns(table, 'weblambda.fmea.widths.' + userId,
    [115, 130, 140, 140, 165, 165, 190, 190, 72, 72, 72, 74, 190, 190, 120, 155, 110, 72, 72, 72, 74, 100], 4);
  const examples = document.createElement('button');
  examples.type = 'button';
  examples.textContent = '예시 2행 추가';
  examples.addEventListener('click', () => {
    for (const row of exampleRows()) {
      rows.push(row);
      appendRow(row);
    }
    save();
    updateLegacyImport();
  });
  legacyImport.addEventListener('click', () => {
    if (!canSave || rows.length) return;
    try {
      if (copyRows(projectData.read('fmea') ?? []).length) {
        panel.restoreProjectHistory();
        status.textContent = '현재 프로젝트의 FMEA에 이미 저장된 행이 있습니다.';
        return;
      }
    } catch {
      canSave = false;
      updateLegacyImport();
      status.textContent = '현재 프로젝트의 FMEA 데이터를 확인하지 못했습니다.';
      return;
    }
    const legacy = readLegacyRows();
    if (!legacy.length) {
      updateLegacyImport();
      status.textContent = '브라우저에서 가져올 이전 FMEA 데이터를 읽을 수 없습니다.';
      return;
    }
    legacy.forEach(calculateFmeaRow);
    if (!save(legacy)) return;
    rows = legacy;
    rows.forEach(appendRow);
    renderSourceReview();
    navigation.focusCell(body.rows[0].cells[0]);
    updateLegacyImport();
    status.textContent = `이전 FMEA ${rows.length}행을 현재 프로젝트 초안에 가져왔습니다.`;
  });
  updateLegacyImport();
  panel.append(add, examples, legacyImport, help, status, sourceReview, viewport, rowMenu);
  sourceReview.addEventListener('toggle', () => { if (sourceReview.open) renderSourceReview(); });
  renderSourceReview();
  panel.restoreProjectHistory = () => {
    let restored;
    try {
      restored = copyRows(projectData.read('fmea') ?? []);
    } catch {
      canSave = false;
      updateLegacyImport();
      status.textContent = '작업 기록의 FMEA 데이터를 읽을 수 없습니다.';
      return;
    }
    const cell = navigation.activeCell;
    const index = cell?.parentElement.sectionRowIndex ?? 0;
    const column = cell?.cellIndex ?? 0;
    const source = rows[index]?.sysmlSource;
    const hadFocus = table.contains(document.activeElement) || rowMenu.contains(document.activeElement);
    const { scrollLeft, scrollTop } = viewport;
    if (rowMenu.matches(':popover-open')) rowMenu.hidePopover();
    rows = restored;
    canSave = true;
    body.replaceChildren();
    rows.forEach(appendRow);
    renderSourceReview();
    updateLegacyImport();
    const linkedIndex = source ? rows.findIndex(row => row.sysmlSource?.modelId === source.modelId &&
      row.sysmlSource?.nodeId === source.nodeId) : -1;
    const next = body.rows[linkedIndex >= 0 ? linkedIndex : Math.min(index, rows.length - 1)]?.cells[column];
    if (next && hadFocus) navigation.focusCell(next);
    else if (next) navigation.selectCell(next);
    else if (hadFocus) add.focus({ preventScroll: true });
    viewport.scrollLeft = scrollLeft;
    viewport.scrollTop = scrollTop;
    status.textContent = '프로젝트 작업 기록에서 FMEA를 복원했습니다.';
  };
  return panel;
}

function validFmeaDate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || value.startsWith('0000')) return false;
  const date = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(date.valueOf()) && date.toISOString().slice(0, 10) === value;
}

function parseFmeaClipboard(text) {
  const rows = [];
  let row = [], value = '', quoted = false;
  text = text.replace(/\r\n?/g, '\n');
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"' && quoted && text[i + 1] === '"') {
      value += '"';
      i++;
    } else if (ch === '"' && (quoted || !value)) {
      quoted = !quoted;
    } else if (!quoted && (ch === '\t' || ch === '\n')) {
      row.push(value);
      value = '';
      if (ch === '\n') {
        rows.push(row);
        row = [];
      }
    } else value += ch;
  }
  if (row.length || value || !text.endsWith('\n')) rows.push([...row, value]);
  return rows;
}
