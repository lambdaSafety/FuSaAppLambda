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

function enableWorksheetCellNavigation(table) {
  const body = table.tBodies[0];
  let selected;
  table.tabIndex = 0;

  function select(cell) {
    if (!cell || cell.colSpan !== 1) return;
    selected?.classList.remove('worksheet-cell-selected');
    selected = cell;
    selected.classList.add('worksheet-cell-selected');
  }

  function edit(cell) {
    const control = cell?.querySelector('input, textarea, select, summary, button:enabled');
    control?.focus();
    if (control?.tagName === 'SELECT') {
      try { control.showPicker?.(); } catch { /* The focused select also supports keyboard input. */ }
    }
  }

  table.addEventListener('focus', () => {
    if (!selected) select(body.rows[0]?.cells[0]);
  });
  body.addEventListener('focusin', event => select(event.target.closest('td')));
  body.addEventListener('mousedown', event => {
    const cell = event.target.closest('td');
    if (!cell || event.button !== 0 || event.target === document.activeElement ||
        event.target.closest('button, summary, select, input[type="checkbox"]')) return;
    event.preventDefault();
    table.focus({ preventScroll: true });
    select(cell);
  });
  body.addEventListener('dblclick', event => {
    if (event.target.closest('button, summary, select, input[type="checkbox"]')) return;
    edit(event.target.closest('td'));
  });
  table.addEventListener('keydown', event => {
    if (event.isComposing) return;
    if (event.target !== table) {
      if (event.key === 'Escape' && body.contains(event.target)) {
        event.preventDefault();
        table.focus({ preventScroll: true });
      }
      return;
    }
    if (!selected) select(body.rows[0]?.cells[0]);
    if (!selected) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      edit(selected);
      return;
    }
    const move = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[event.key];
    if (!Array.isArray(move) || event.ctrlKey || event.metaKey || event.altKey) return;
    const row = body.rows[selected.parentElement.sectionRowIndex + move[0]];
    const cell = row?.cells[selected.cellIndex + move[1]];
    event.preventDefault();
    if (cell) {
      select(cell);
      cell.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  });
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
