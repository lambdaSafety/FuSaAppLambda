function createFailureAssessmentWorksheet(record, data, update, fmeaSources, importFmea) {
  const fmeca = record.kind === 'fmeca';
  const common = fmeaColumns.slice(0, 6);
  const diagnosticKeys = ['classification', 'classificationEvidence', 'safePercent', 'mechanism', 'coverage',
    'mechanismId', 'diagnosticEvidence', 'latentMechanism', 'latentMechanismId', 'latentCoverage', 'latentEvidence'];
  const settings = { domain: 'iso', ...record.assessmentSettings };
  let rows = structuredClone(record.assessmentRows ?? []);
  const sources = new Map(fmeaSources.map(source => [source.id, source]));
  const mechanisms = new Map(fmeca ? [] : SysmlModel.normalizeCollections(data.read?.('collections')).measures
    .filter(item => item.type === 'Safety mechanism').map(item => [item.id, item.name]));
  const safetyScopes = fmeca ? [] : data.safetyAssessmentScopes?.() ?? [];
  const cellText = value => value == null ? '—' : String(value);
  const display = value => value == null ? '—' : Number(value.toPrecision(8)).toString();
  const isoClasses = [
    ['safe', '안전 고장'], ['single', '단일 지점 고장'], ['protected', '안전 메커니즘 적용 단일 지점 위반'],
    ['multiple', '다중 지점 고장'], ['excluded', '평가 범위 제외']
  ];
  const iecClasses = [['safe', '안전 고장'], ['dangerous', '위험 고장'], ['excluded', '평가 범위 제외']];
  const fields = [
    ...common,
    ['rateMethod', '고장률 입력', [['sysml', '자동 (SysML 연결 시)'], ['manual', '직접 입력']]],
    ['componentKey', '직접 입력 품목 ID'], ['componentFit', '품목 FIT', 'number'],
    ['modePercent', '모드 배분 (%)', 'percent'], ['rateEvidence', '고장률·배분 출처'],
    ['modeFit', '모드 FIT', 'output'],
    ...(fmeca ? [
      ['severity', '심각도 범주', [1, 2, 3, 4].map(value => [value, value])],
      ['occurrence', '발생 가능성', [1, 2, 3, 4, 5].map(value => [value, value])],
      ['classificationEvidence', '정성 평가 근거'], ['qualitative', '치명도 등급', 'output'],
      ['beta', '영향 확률 β (%)', 'percent'], ['betaEvidence', '영향 확률 근거'],
      ['cm', '모드 치명도 Cₘ', 'output']
    ] : [
      ['classification', '고장 분류', 'classification'], ['classificationEvidence', '분류·범위 근거'],
      ['safePercent', '안전 고장 비율 (%)', 'percent'],
      ['mechanismId', '안전 메커니즘 참조', 'mechanism'],
      ['mechanism', '안전 메커니즘 직접 입력'], ['coverage', '진단·인지 커버리지 (%)', 'percent'],
      ['diagnosticEvidence', '진단 근거·조건'],
      ['latentMechanismId', '잠재 고장 검출·인지 참조 (ISO)', 'mechanism'],
      ['latentMechanism', '잠재 고장 검출·인지 수단 (ISO)'], ['latentCoverage', '잠재 고장 커버리지 (%, ISO)', 'percent'],
      ['latentEvidence', '잠재 고장 근거·조건 (ISO)'], ['partition', '고장률 분류 (FIT)', 'output']
    ]),
    ['source', 'FMEA 원본', 'output']
  ];
  const partLabels = {
    safe: '안전', excluded: '제외', detected: '위험 검출', undetected: '위험 미검출',
    single: '단일 지점', residual: '잔존',
    perceived: '다중 지점 검출·인지', latent: '잠재 다중 지점'
  };

  function node(tag, text, className) {
    const element = document.createElement(tag);
    if (text) element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  function button(label, action) {
    const control = node('button', label);
    control.type = 'button';
    control.onclick = action;
    return control;
  }

  function input(type, value, label) {
    const control = node('input');
    control.type = ['number', 'percent'].includes(type) ? 'number' : 'text';
    if (control.type === 'number') {
      control.min = '0';
      control.step = 'any';
      if (type === 'percent') control.max = '100';
    }
    control.value = value ?? '';
    control.setAttribute('aria-label', label);
    return control;
  }

  function select(choices, value, label) {
    const control = node('select');
    control.setAttribute('aria-label', label);
    for (const [key, title] of choices) control.add(new Option(title, key));
    if (value && !choices.some(([key]) => String(key) === String(value))) {
      control.add(new Option('원본 누락', value));
    }
    control.value = value ?? '';
    return control;
  }

  const panel = node('section', '', 'fmea-panel failure-assessment');
  const status = node('p');
  status.setAttribute('role', 'status');
  const summary = node('section', '', 'assessment-summary');
  summary.setAttribute('aria-label', '계산 결과');
  const config = node('div', '', 'markov-fields');
  const controls = node('div', '', 'sysml-actions');
  const viewport = node('div', '', 'fmea-scroll');
  const table = node('table');
  table.setAttribute('aria-label', fmeca ? 'FMECA 워크시트' : 'FMEDA 워크시트');
  const head = table.createTHead().insertRow();
  const body = table.createTBody();
  for (const [, label] of fields) {
    const th = node('th', label);
    th.scope = 'col';
    head.append(th);
  }
  head.append(node('th', '행 작업'));
  viewport.append(table);
  panel.append(config, controls, status, summary, node('p', worksheetNavigationHelp), viewport);

  function saveRows(next) {
    if (!update({ assessmentRows: next })) {
      status.textContent = '워크시트 변경을 저장하지 못했습니다.';
      return false;
    }
    rows = next;
    status.textContent = '워크시트 변경을 프로젝트 초안에 반영했습니다.';
    return true;
  }

  function setting(key, label, control, redraw = false) {
    const wrapper = node('label', label, 'sysml-field');
    wrapper.append(control);
    config.append(wrapper);
    control.onchange = () => {
      const next = { ...settings, [key]: control.value };
      if (!update({ assessmentSettings: next })) {
        control.value = settings[key] ?? (key === 'matrix' ? FailureAssessment.defaultMatrix : '');
        status.textContent = '분석 설정을 저장하지 못했습니다.';
        return;
      }
      Object.assign(settings, next);
      if (redraw) drawRows();
      else renderResults();
    };
  }

  if (fmeca) {
    setting('method', '평가 기준·판본', input('text', settings.method, '평가 기준·판본'));
    setting('scope', '임무·운용 단계', input('text', settings.scope, '임무·운용 단계'));
    setting('hours', '임무 시간 (h)', input('number', settings.hours, '임무 시간'));
    setting('severityScale', '심각도 1~4 정의 (낮음 → 높음)', input('text', settings.severityScale, '심각도 정의'));
    setting('occurrenceScale', '발생 가능성 1~5 정의 (낮음 → 높음)', input('text', settings.occurrenceScale, '발생 가능성 정의'));
    const matrix = node('textarea');
    matrix.rows = 4;
    matrix.value = settings.matrix ?? FailureAssessment.defaultMatrix;
    setting('matrix', '치명도 매트릭스 (심각도 4행 × 발생 가능성 5열, L/M/H)', matrix);
    panel.insertBefore(node('p', '초기 매트릭스는 편집 가능한 예시입니다. Cₘ은 모드 FIT × 10⁻⁹ × β × 임무 시간으로 계산합니다.'), controls);
  } else {
    setting('domain', '평가 표준', select([['iso', 'ISO 26262'], ['iec', 'IEC 61508']], settings.domain, '평가 표준'), true);
    setting('edition', '적용 판본', input('text', settings.edition, '적용 판본'));
    setting('scopeId', '요구사항 모델의 안전 목표·요구사항 참조',
      select([['', '선택'], ...safetyScopes], settings.scopeId, '안전 목표·요구사항 참조'));
    setting('scope', '안전 목표 또는 안전 기능·적용 범위', input('text', settings.scope, '안전 목표 또는 안전 기능·적용 범위'));
    panel.insertBefore(node('p', '모델 하나에서 하나의 안전 목표 또는 안전 기능을 평가합니다. 범위 제외 모드까지 포함해 품목별 모드 배분율을 100%로 맞추세요. ISO의 보호된 단일 지점 위반에서 제어된 분량은 잠재 고장 커버리지로 다시 나눕니다. 진단 효과가 없으면 0%를 입력하세요.'), controls);
  }

  const picker = select([['', '원본 선택'], ...fmeaSources.map(source => [source.id, source.name])],
    sources.has(record.relatedId) ? record.relatedId : '', 'FMEA 원본 모델');
  controls.append(picker, button('FMEA 행 가져오기', () => {
    if (!picker.value) { status.textContent = '가져올 FMEA 모델을 선택하세요.'; return; }
    const source = importFmea(picker.value);
    if (!source) { status.textContent = 'FMEA 원본을 읽거나 행 ID를 저장하지 못했습니다.'; return; }
    sources.set(source.id, source);
    const existing = new Set(rows.filter(row => row.fmeaModelId === source.id).map(row => row.fmeaRowId));
    const added = source.rows.filter(row => row.failure?.trim() && !existing.has(row.id)).map(row => ({
      id: SysmlModel.newId(), fmeaModelId: source.id, fmeaRowId: row.id, ...snapshot(row)
    }));
    if (!added.length) { status.textContent = '가져올 새 고장 모드가 없습니다.'; return; }
    if (saveRows([...rows, ...added])) drawRows();
  }), button('+ 직접 입력 행', () => {
    if (saveRows([...rows, { id: SysmlModel.newId(), rateMethod: 'manual' }])) {
      drawRows();
      navigation.focusCell(body.rows[rows.length - 1].cells[0]);
    }
  }));

  function snapshot(row) {
    return {
      ...Object.fromEntries(common.map(([key]) => [key, row[key] ?? ''])),
      sysmlSource: row.sysmlSource ?? null
    };
  }

  function sourceRow(row) {
    return sources.get(row.fmeaModelId)?.rows.find(item => item.id === row.fmeaRowId);
  }

  function sourceState(row) {
    if (!row.fmeaModelId) return '';
    const original = sourceRow(row);
    if (!original) return '원본 누락';
    const current = snapshot(original);
    return Object.keys(current).some(key => JSON.stringify(current[key]) !== JSON.stringify(row[key]))
      ? '원본 변경 검토 필요' : '';
  }

  function storageKey(key) {
    return !fmeca && diagnosticKeys.includes(key)
      ? settings.domain + '_' + key : key;
  }

  function resolve(row) {
    const input = FailureAssessment.rate(row, data.failureRateInput(row.sysmlSource));
    if (fmeca) return { row, input, ...FailureAssessment.criticality(row, input, settings) };
    const evaluation = { ...row };
    for (const key of diagnosticKeys) {
      evaluation[key] = row[storageKey(key)];
    }
    evaluation.mechanism = mechanisms.get(evaluation.mechanismId) ?? evaluation.mechanism;
    evaluation.latentMechanism = mechanisms.get(evaluation.latentMechanismId) ?? evaluation.latentMechanism;
    const parts = FailureAssessment.partition(evaluation, input?.modeFit, settings.domain);
    return { row: evaluation, input, parts };
  }

  function renderResults() {
    const entries = rows.map(resolve);
    const findings = rows.flatMap((row, index) => {
      const issue = sourceState(row);
      return issue ? [(index + 1) + '행 ' + issue] : [];
    });
    for (const [index, { row, input, qualitative, cm, parts }] of entries.entries()) {
      const values = {
        modeFit: display(input?.modeFit), qualitative: cellText(qualitative), cm: display(cm),
        partition: parts ? Object.entries(parts).map(([key, value]) => partLabels[key] + ' ' + display(value)).join(' / ') : '—',
        source: row.fmeaModelId ? sourceState(row) || sources.get(row.fmeaModelId)?.name : '직접 입력'
      };
      for (const [column, [key, , type]] of fields.entries()) {
        if (type === 'output') body.rows[index].cells[column].firstElementChild.value = values[key];
      }
      if (!input?.source && row.sysmlSource && row.rateMethod !== 'manual') findings.push((index + 1) + '행 SysML 고장률 원본 확인');
    }
    summary.replaceChildren(node('h3', fmeca ? '치명도 결과' : '고장률과 지표'));
    if (fmeca) {
      const groups = new Map();
      const groupRates = new Map();
      const duplicates = new Set();
      const levels = { H: 0, M: 0, L: 0 };
      let missing = 0;
      const grid = FailureAssessment.matrix(settings.matrix);
      if (grid) {
        const matrixTable = node('table', '', 'assessment-matrix');
        matrixTable.setAttribute('aria-label', '심각도와 발생 가능성 치명도 매트릭스');
        const header = matrixTable.createTHead().insertRow();
        for (const label of ['심각도 / 발생', '1', '2', '3', '4', '5']) header.append(node('th', label));
        const matrixBody = matrixTable.createTBody();
        grid.forEach((values, index) => {
          const tr = matrixBody.insertRow();
          const th = node('th', String(index + 1));
          th.scope = 'row';
          tr.append(th);
          for (const value of values) tr.insertCell().textContent = value;
        });
        summary.append(matrixTable);
      } else findings.push('매트릭스를 4행 × 5열의 L/M/H 값으로 입력하세요.');
      for (const { row, input, qualitative, cm, severity } of entries) {
        if (qualitative) levels[qualitative]++;
        if (cm === null || !severity || !input?.component || !input.source || !row.failure?.trim() || sourceState(row)) {
          missing++;
          continue;
        }
        const key = JSON.stringify([input.component, severity]);
        const mode = row.sysmlSource && row.rateMethod !== 'manual'
          ? row.sysmlSource.nodeId : row.failure.trim();
        const occurrenceKey = JSON.stringify([key, mode, row.effect?.trim()]);
        const group = groups.get(key) ?? { label: input.name + ' / 심각도 ' + severity, sum: 0 };
        const rateGroup = groupRates.get(input.component) ?? { fit: input.fit, valid: true };
        if (rateGroup.fit !== input.fit) rateGroup.valid = false;
        groupRates.set(input.component, rateGroup);
        if (duplicates.has(occurrenceKey)) group.duplicate = true;
        duplicates.add(occurrenceKey);
        group.sum += cm;
        group.component = input.component;
        groups.set(key, group);
      }
      summary.append(node('p', '정성 등급  ' + Object.entries(levels).map(([key, value]) => key + ' ' + value).join(' · ')));
      if (missing) findings.push('Cᵣ 집계 제외 ' + missing + '행 (모드·품목·심각도·정량 입력·원본 확인)');
      if (entries.some(({ row, qualitative }) => qualitative && !row.classificationEvidence?.trim())) findings.push('정성 평가 근거가 비어 있는 행이 있습니다.');
      if (entries.some(({ row, cm }) => cm !== null && !row.betaEvidence?.trim())) findings.push('영향 확률 근거가 비어 있는 행이 있습니다.');
      if (!settings.method?.trim()) findings.push('평가 기준과 판본을 지정하세요.');
      if (!settings.scope?.trim()) findings.push('임무·운용 단계를 지정하세요.');
      appendList([...groups.values()].map(group => group.label + ' / Cᵣ ' +
        (group.duplicate ? '— (고장 모드·영향 중복)' : !groupRates.get(group.component).valid
          ? '— (품목 FIT 불일치)' : display(group.sum))));
    } else {
      const result = FailureAssessment.summarize(entries, settings.domain);
      findings.push(...result.issues);
      if (settings.scopeId && !safetyScopes.some(([id]) => id === settings.scopeId)) findings.push('안전 목표·요구사항 원본이 없습니다.');
      entries.forEach(({ row }, index) => {
        if (['dangerous', 'protected', 'multiple'].includes(row.classification) && row.mechanismId && !mechanisms.has(row.mechanismId)) {
          findings.push((index + 1) + '행 안전 메커니즘 원본이 없습니다.');
        }
        if (settings.domain === 'iso' && row.classification === 'protected' &&
            row.latentMechanismId && !mechanisms.has(row.latentMechanismId)) {
          findings.push((index + 1) + '행 잠재 고장 검출·인지 수단 원본이 없습니다.');
        }
      });
      if (!settings.scope?.trim()) findings.push('안전 목표 또는 안전 기능과 적용 범위를 지정하세요.');
      if (!settings.edition?.trim()) findings.push('적용 판본을 지정하세요.');
      appendList(result.metrics.map(metric =>
        metric.name + ' ' + (findings.length || metric.value === null ? '—' : display(metric.value * 100) + '%') +
        ' (' + display(metric.numerator) + ' / ' + display(metric.denominator) + ' FIT)' +
        (metric.denominator === 0 ? ' · 분모 0' : '')));
      appendList(Object.entries(result.totals)
        .filter(([key]) => (settings.domain === 'iec' ? ['safe', 'detected', 'undetected', 'excluded']
          : ['safe', 'single', 'residual', 'perceived', 'latent', 'excluded']).includes(key))
        .map(([key, value]) => partLabels[key] + ' ' + display(value) + ' FIT'));
      appendList(result.groups.map(group => group.name + ' / 배분 ' + display(group.percent) + '% / ' +
        display(group.assigned) + ' / ' + display(group.fit) + ' FIT'));
    }
    appendList(findings);
  }

  function appendList(items) {
    if (!items.length) return;
    const list = node('ul');
    for (const item of items) list.append(node('li', item));
    summary.append(list);
  }

  function drawRows() {
    body.replaceChildren();
    for (const [index, row] of rows.entries()) {
      const tr = body.insertRow();
      const rate = data.failureRateInput(row.sysmlSource);
      const auto = Boolean(row.sysmlSource && row.rateMethod !== 'manual');
      for (const [key, label, type] of fields) {
        const cell = tr.insertCell();
        const title = (index + 1) + '행 ' + label;
        const storedKey = storageKey(key);
        const value = row[storedKey];
        const liveValues = { componentKey: rate?.name, componentFit: rate?.fit, modePercent: rate?.percent, rateEvidence: rate?.source };
        const latentUnavailable = !fmeca && key.startsWith('latent') &&
          (settings.domain !== 'iso' || row.iso_classification !== 'protected');
        const readOnly = type === 'output' || latentUnavailable || (auto && Object.hasOwn(liveValues, key)) ||
          (row.fmeaModelId && common.some(([field]) => field === key));
        if (readOnly) {
          const output = node('output', cellText(latentUnavailable ? null : auto && Object.hasOwn(liveValues, key) ? liveValues[key] : value));
          output.setAttribute('aria-label', title);
          cell.append(output);
          continue;
        }
        const choices = type === 'classification' ? (settings.domain === 'iso' ? isoClasses : iecClasses)
          : type === 'mechanism' ? [...mechanisms] : type;
        const control = Array.isArray(choices)
          ? select([['', '선택'], ...choices], value ?? (key === 'rateMethod' && auto ? 'sysml' : ''), title)
          : input(type, value, title);
        control.onchange = () => {
          const previous = rows[index][storedKey] ?? (key === 'rateMethod' && auto ? 'sysml' : '');
          if (!control.checkValidity()) {
            control.reportValidity();
            control.value = previous;
            return;
          }
          const next = rows.map((item, position) => position === index ? { ...item, [storedKey]: control.value } : item);
          if (!saveRows(next)) { control.value = previous; return; }
          if (key === 'rateMethod' || key === 'classification') {
            const column = cell.cellIndex;
            drawRows();
            navigation.focusCell(body.rows[index].cells[column]);
          } else renderResults();
        };
        cell.append(control);
      }
      const actions = tr.insertCell();
      const original = sourceRow(row);
      if (original && sourceState(row)) actions.append(button('원본 반영', () => {
        if (saveRows(rows.map(item => item.id === row.id ? { ...item, ...snapshot(original) } : item))) drawRows();
      }));
      actions.append(button('행 삭제', () => {
        if (window.confirm('이 분석 행을 삭제할까요?') && saveRows(rows.filter(item => item.id !== row.id))) drawRows();
      }));
    }
    renderResults();
  }

  const navigation = enableWorksheetCellNavigation(table, { range: true });
  resizeWorksheetColumns(table, 'weblambda.assessment-columns.' + record.kind, [...fields.map(() => 142), 120], 4);
  drawRows();
  return panel;
}
