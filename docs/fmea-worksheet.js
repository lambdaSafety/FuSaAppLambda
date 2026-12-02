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

function createFmeaWorksheet(userId, projectData, { derived } = {}) {
  const storageKey = 'weblambda.fmea.v1.' + userId;
  const panel = document.createElement('section');
  panel.className = 'fmea-panel';
  const add = document.createElement('button');
  add.type = 'button';
  add.textContent = '행 추가';
  const status = document.createElement('p');
  status.setAttribute('role', 'status');
  status.textContent = derived
    ? (derived.added ? 'SysML 모델에서 ' + derived.added + '행을 추가했습니다.' : '이 모델에서 추가할 새 FMEA 행이 없습니다.')
    : '입력 내용은 Supabase 저장 시 프로젝트와 함께 저장됩니다.';
  const viewport = document.createElement('div');
  viewport.className = 'fmea-scroll';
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
  let rows = [];
  let canSave = true;
  try {
    const saved = projectData.read('fmea');
    const legacy = saved === undefined ? localStorage.getItem(storageKey) : null;
    const stored = saved ?? (legacy === null ? exampleRows() : JSON.parse(legacy));
    if (saved === undefined && legacy === null) status.textContent = '예시 2행입니다. S·O·D를 입력하면 AP가 자동 계산됩니다.';
    if (!Array.isArray(stored) || stored.some(row => !row || typeof row !== 'object')) throw Error();
    rows = structuredClone(stored);
  } catch {
    canSave = false;
    status.textContent = '기존 데이터를 읽을 수 없습니다. 이 화면의 변경은 임시로만 유지됩니다.';
  }
  function save() {
    if (!canSave) return;
    if (projectData.write('fmea', rows)) {
      status.textContent = '프로젝트 초안에 반영됐습니다.';
    } else {
      status.textContent = '프로젝트 초안에 반영하지 못했습니다.';
    }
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
  add.addEventListener('click', () => {
    const row = {};
    rows.push(row);
    selectCell(appendRow(row).cells[0]);
    save();
  });
  const help = document.createElement('p');
  help.textContent = '방향키로 셀 이동 · 드래그로 범위 선택 · Ctrl+C / Ctrl+V · 더블클릭 또는 Enter로 편집 · 우클릭으로 행 삭제 · 열 제목 경계를 드래그해 너비 조절';
  table.tabIndex = 0;
  let anchor, end;
  table.addEventListener('focus', () => {
    const first = body.rows[0]?.cells[0];
    if (!end && first) select(first, first);
  });
  function select(from, to) {
    anchor = from;
    end = to;
    for (const row of body.rows) {
      for (const cell of row.cells) {
        cell.classList.toggle('range-selected',
          between(row.sectionRowIndex, from.parentElement.sectionRowIndex, to.parentElement.sectionRowIndex) &&
          between(cell.cellIndex, from.cellIndex, to.cellIndex));
      }
    }
  }
  function between(value, a, b) {
    return value >= Math.min(a, b) && value <= Math.max(a, b);
  }
  function selectCell(cell, from = cell) {
    table.focus({ preventScroll: true });
    select(from, cell);
  }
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
    selectCell(cell);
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
      selectCell(menuCell);
      return;
    }
    rows = remaining;
    body.deleteRow(index);
    for (const row of [...body.rows].slice(index)) {
      fmeaColumns.forEach(([, label], col) => {
        row.cells[col].firstElementChild.setAttribute('aria-label', row.rowIndex + '행 ' + label);
      });
    }
    anchor = end = null;
    const next = body.rows[Math.min(index, body.rows.length - 1)]?.cells[column];
    if (next) selectCell(next);
    else add.focus();
    status.textContent = canSave ? (index + 1) + '행을 삭제했습니다.' : (index + 1) + '행을 이 화면에서만 삭제했습니다.';
  });
  body.addEventListener('mousedown', event => {
    const cell = event.target.closest('td');
    if (!cell || event.button !== 0) return;
    const field = cell.firstElementChild;
    if (field === document.activeElement) return;
    if (event.target === field && ['SELECT', 'INPUT'].includes(field.tagName) &&
        event.clientX >= field.getBoundingClientRect().right - 24) return;
    event.preventDefault();
    selectCell(cell);
  });
  body.addEventListener('mouseover', event => {
    const cell = event.target.closest('td');
    if (document.activeElement === table && event.buttons === 1 && anchor && cell && cell !== end) select(anchor, cell);
  });
  function editCell(cell) {
    const field = cell.firstElementChild;
    if (field.tagName === 'OUTPUT') return;
    field.focus();
    if (field.tagName !== 'TEXTAREA') {
      try { field.showPicker?.(); } catch { /* Focus still permits keyboard editing. */ }
    }
  }
  body.addEventListener('dblclick', event => {
    const cell = event.target.closest('td');
    if (cell) editCell(cell);
  });
  body.addEventListener('focusin', event => {
    const cell = event.target.closest('td');
    if (cell) select(cell, cell);
  });
  table.addEventListener('keydown', event => {
    if (!end || event.isComposing) return;
    if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) {
      event.preventDefault();
      const rect = end.getBoundingClientRect();
      showRowMenu(end, rect.left, rect.bottom);
      return;
    }
    if (event.target !== table) {
      if (event.key !== 'Escape' && (event.key !== 'Enter' || event.shiftKey ||
          event.target.tagName !== 'TEXTAREA')) return;
      event.preventDefault();
      selectCell(end);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      editCell(end);
      return;
    }
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
    if (!Array.isArray(move) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const row = Math.max(0, Math.min(body.rows.length - 1, end.parentElement.sectionRowIndex + move[0]));
    const col = Math.max(0, Math.min(fmeaColumns.length - 1, end.cellIndex + move[1]));
    const next = body.rows[row].cells[col];
    selectCell(next, event.shiftKey ? anchor : next);
    const left = viewport.scrollLeft;
    next.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (col < 4 && viewport.classList.contains('worksheet-freeze')) viewport.scrollLeft = left;
  });
  table.addEventListener('copy', event => {
    if (!anchor || event.target !== table) return;
    const matrix = Array.from(body.rows, row => Array.from(row.querySelectorAll('.range-selected'),
      cell => cell.firstElementChild.value)).filter(row => row.length);
    const quote = value => /["\t\r\n]/.test(value) ? '"' + value.replaceAll('"', '""') + '"' : value;
    event.clipboardData.setData('text/plain', matrix.map(row => row.map(quote).join('\t')).join('\r\n'));
    event.preventDefault();
  });
  table.addEventListener('paste', event => {
    const text = event.clipboardData.getData('text/plain');
    if (!anchor || !text || (event.target !== table &&
        (event.target.tagName !== 'TEXTAREA' || !/[\t\n\r]/.test(text)))) return;
    event.preventDefault();
    const matrix = parseFmeaClipboard(text);
    const top = Math.min(anchor.parentElement.sectionRowIndex, end.parentElement.sectionRowIndex);
    const left = Math.min(anchor.cellIndex, end.cellIndex);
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
    selectCell(cell);
  });
  viewport.append(table);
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
  });
  panel.append(add, examples, help, status, viewport, rowMenu);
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
