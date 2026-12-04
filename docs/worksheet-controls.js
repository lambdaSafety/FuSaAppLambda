function resizeWorksheetColumns(table, storageKey, defaults, frozenCount = 0) {
  const viewport = table.parentElement;
  const headers = [...table.tHead.rows[0].cells];
  let preferences = [];
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    if (Array.isArray(saved)) preferences = saved;
  } catch { /* Width preferences are optional. */ }

  const group = document.createElement('colgroup');
  const columns = headers.map(() => group.appendChild(document.createElement('col')));
  table.prepend(group);
  table.classList.add('resizable-worksheet');

  function maximum(index) {
    return index < frozenCount && viewport.clientWidth >= 320
      ? Math.min(1200, Math.floor(viewport.clientWidth * 0.76 / frozenCount)) : 1200;
  }

  function layout() {
    let total = 0;
    columns.forEach((column, index) => {
      const preferred = Number.isFinite(preferences[index]) ? preferences[index] : defaults[index];
      const width = Math.max(48, Math.min(preferred, maximum(index)));
      column.style.width = width + 'px';
      table.style.setProperty('--worksheet-left-' + index, total + 'px');
      total += width;
      headers[index].lastElementChild.setAttribute('aria-valuenow', width);
      headers[index].lastElementChild.setAttribute('aria-valuemax', maximum(index));
      if (index + 1 === frozenCount) viewport.style.setProperty('--worksheet-frozen-width', total + 'px');
    });
    table.style.width = total + 'px';
    viewport.classList.toggle('worksheet-freeze', Boolean(frozenCount && viewport.clientWidth >= 320));
  }

  function save() {
    try { localStorage.setItem(storageKey, JSON.stringify(preferences)); }
    catch { /* The resized table still works without local storage. */ }
  }

  headers.forEach((header, index) => {
    const handle = document.createElement('span');
    handle.className = 'worksheet-column-resize';
    handle.tabIndex = 0;
    handle.setAttribute('role', 'separator');
    handle.setAttribute('aria-orientation', 'vertical');
    handle.setAttribute('aria-label', header.textContent + ' 열 너비');
    handle.setAttribute('aria-valuemin', '48');
    header.append(handle);

    function resize(width) {
      preferences[index] = Math.max(48, Math.min(width, maximum(index)));
      layout();
    }

    handle.addEventListener('pointerdown', event => {
      if (event.button !== 0) return;
      event.preventDefault();
      handle.focus({ preventScroll: true });
      const start = event.clientX;
      const width = parseFloat(columns[index].style.width);
      handle.setPointerCapture(event.pointerId);
      const move = next => resize(width + next.clientX - start);
      handle.addEventListener('pointermove', move);
      handle.addEventListener('lostpointercapture', () => {
        handle.removeEventListener('pointermove', move);
        save();
      }, { once: true });
    });
    handle.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
      event.preventDefault();
      resize(parseFloat(columns[index].style.width) + (event.key === 'ArrowLeft' ? -10 : 10));
      save();
    });
  });

  let viewportWidth = viewport.clientWidth;
  let frame;
  const observer = new ResizeObserver(() => {
    if (viewportWidth === viewport.clientWidth) return;
    viewportWidth = viewport.clientWidth;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(layout);
  });
  observer.observe(viewport);
  layout();
}

const worksheetNavigationHelp = '방향키로 셀 이동 · Enter, F2 또는 더블클릭으로 편집 · Esc로 셀 선택 복귀';

function clearWorksheetCellInputs(selection) {
  for (const row of selection) {
    for (const cell of row) {
      const control = cell.querySelector('[data-worksheet-clearable]:enabled:not([readonly])');
      if (control?.value) {
        control.value = '';
        control.dispatchEvent(new Event('input', { bubbles: true }));
      }
    }
  }
}

function enableWorksheetCellNavigation(table, { range = false, clear = clearWorksheetCellInputs, openRowMenu } = {}) {
  const body = table.tBodies[0];
  const viewport = table.parentElement;
  const selectionClass = range ? 'range-selected' : 'worksheet-cell-selected';
  let anchor, selected;
  table.tabIndex = 0;

  function isCell(cell) {
    return cell?.tagName === 'TD' && cell.colSpan === 1 && body.contains(cell);
  }

  function selection() {
    if (!isCell(anchor) || !isCell(selected)) return [];
    const top = Math.min(anchor.parentElement.sectionRowIndex, selected.parentElement.sectionRowIndex);
    const bottom = Math.max(anchor.parentElement.sectionRowIndex, selected.parentElement.sectionRowIndex);
    const left = Math.min(anchor.cellIndex, selected.cellIndex);
    const right = Math.max(anchor.cellIndex, selected.cellIndex);
    const cells = [];
    for (let index = top; index <= bottom; index++) {
      cells.push(Array.from(body.rows[index].cells).slice(left, right + 1));
    }
    return cells;
  }

  function select(cell, extend = false) {
    if (!isCell(cell)) return;
    for (const row of selection()) {
      for (const item of row) item.classList.remove(selectionClass);
    }
    if (!extend || !isCell(anchor)) anchor = cell;
    selected = cell;
    for (const row of selection()) {
      for (const item of row) item.classList.add(selectionClass);
    }
  }

  function focusCell(cell, extend = false) {
    table.focus({ preventScroll: true });
    select(cell, extend);
  }

  function eventCell(event) {
    return event.target.closest('td');
  }

  function edit(cell) {
    const control = cell.querySelector('input:enabled:not([readonly]):not([type="hidden"]), textarea:enabled:not([readonly]), select:enabled, summary, button:enabled');
    control?.focus();
    if (control?.matches('select, input[type="date"]')) {
      try { control.showPicker?.(); } catch { /* The focused control also supports keyboard input. */ }
    }
  }

  table.addEventListener('focus', () => {
    if (!isCell(selected)) select(Array.from(body.rows[0]?.cells ?? []).find(isCell));
  });
  body.addEventListener('focusin', event => select(eventCell(event)));
  body.addEventListener('mousedown', event => {
    const cell = eventCell(event);
    const target = event.target;
    if (!isCell(cell) || event.button !== 0 || target === document.activeElement ||
        target.closest('button, summary, label, input[type="checkbox"]')) return;
    if (target.matches('select, input[type="date"]') && event.clientX >= target.getBoundingClientRect().right - 24) return;
    event.preventDefault();
    focusCell(cell, range && event.shiftKey);
  });
  if (range) body.addEventListener('mouseover', event => {
    if (document.activeElement === table && event.buttons === 1) select(eventCell(event), true);
  });
  body.addEventListener('dblclick', event => {
    const cell = eventCell(event);
    if (isCell(cell) && !event.target.closest('button, summary, label, input[type="checkbox"]')) edit(cell);
  });
  table.addEventListener('keydown', event => {
    if (event.isComposing || event.keyCode === 229 || !isCell(selected)) return;
    const modified = event.ctrlKey || event.metaKey || event.altKey;
    if (openRowMenu && !modified && (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10'))) {
      if (event.target !== table && !body.contains(event.target)) return;
      event.preventDefault();
      const rect = selected.getBoundingClientRect();
      openRowMenu(selected, rect.left, rect.bottom);
      return;
    }
    if (event.target !== table) {
      const finishText = event.key === 'Enter' && !modified && !event.shiftKey && event.target.tagName === 'TEXTAREA';
      if ((event.key === 'Escape' || finishText) && body.contains(event.target)) {
        event.preventDefault();
        focusCell(selected);
      }
      return;
    }
    if (modified) return;
    if (event.key === 'Enter' || event.key === 'F2') {
      event.preventDefault();
      edit(selected);
      return;
    }
    if (event.key === 'Delete' || event.key === 'Backspace') {
      event.preventDefault();
      clear(selection());
      return;
    }
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
    if (!Array.isArray(move)) return;
    const row = body.rows[selected.parentElement.sectionRowIndex + move[0]];
    const cell = row?.cells[selected.cellIndex + move[1]];
    event.preventDefault();
    if (!isCell(cell)) return;
    select(cell, range && event.shiftKey);
    const left = viewport.scrollLeft;
    cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    if (getComputedStyle(cell).position === 'sticky') viewport.scrollLeft = left;
  });

  return { focusCell, selectCell: select, selection, get activeCell() { return isCell(selected) ? selected : null; } };
}

const fmeaItemDragType = 'application/x-fmea-item';

const collectionCategories = [
  { id: 'collection-hazard', title: 'Hazard Collection', group: 'events', types: ['Hazard'], icon: 'hazard' },
  { id: 'collection-failure-mode', title: 'Failure Mode Collection', group: 'events', types: ['Failure mode'], icon: 'failure' },
  { id: 'collection-malfunction', title: 'Malfunction Collection', group: 'events', types: ['Malfunction'], icon: 'malfunction' },
  { id: 'collection-error', title: 'Error Collection', group: 'events', types: ['Error'], icon: 'error' },
  { id: 'collection-measures', title: 'Measures Collection', group: 'measures', types: ['Prevention measure', 'Detection measure'], scope: 'measures', icon: 'measure' },
  { id: 'collection-mechanisms', title: 'Mechanism Collection', group: 'measures', types: ['Safety mechanism', 'Cybersecurity Mechanism'], scope: 'mechanisms', icon: 'mechanism' }
];

function listCollections(data, category) {
  if (category.group === 'events') {
    return [SysmlModel.defaultMeasureCollection, ...data.eventCollections.filter(collection =>
      category.types.includes(collection.type))];
  }
  const used = new Set(data.measures.filter(item => category.types.includes(item.type)).map(item => item.collectionId));
  return [SysmlModel.defaultMeasureCollection, ...data.measureCollections.filter(collection =>
    !collection.scope || collection.scope === category.scope || used.has(collection.id))];
}

function createCollectionIcon(category, isCollection = false) {
  const glyphs = { hazard: '△', error: '×', measure: '✓', mechanism: '⚙' };
  const icon = category.icon === 'failure' || category.icon === 'malfunction'
    ? createSysmlIcon(category.icon) : document.createElement('span');
  if (Object.hasOwn(glyphs, category.icon)) icon.textContent = glyphs[category.icon];
  icon.setAttribute('aria-hidden', 'true');
  icon.classList.add('collection-glyph');
  if (!isCollection) return icon;
  const frame = document.createElement('span');
  frame.className = 'collection-icon';
  frame.dataset.family = category.icon === 'mechanism' ? 'mechanism' : category.group;
  frame.setAttribute('aria-hidden', 'true');
  frame.append(icon);
  return frame;
}

function setFmeaCollectionDrag(control, item, group) {
  control.draggable = true;
  control.addEventListener('dragstart', event => {
    event.dataTransfer.effectAllowed = 'copy';
    event.dataTransfer.setData(fmeaItemDragType, JSON.stringify({ group, name: item.name, type: item.type }));
  });
}
