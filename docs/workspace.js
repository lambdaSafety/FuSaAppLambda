const workspaceMenu = [
  {
    id: 'projects',
    title: '프로젝트',
    description: '시스템 모델과 안전분석 문서를 프로젝트 단위로 관리하는 작업공간입니다.',
    links: ['sysml', 'hara', 'fmea', 'fmeca', 'fmeda', 'fta']
  },
  {
    id: 'checklist',
    title: '체크리스트',
    description: '모델과 분석 결과의 검토 상태와 근거를 기록합니다.',
    features: ['검토 대상과 대상 리비전 지정', '충족·미충족 판단과 근거 기록'],
    links: ['requirements']
  },
  {
    title: '시스템',
    icon: '▦',
    entry: 'sysml',
    children: [
      {
        id: 'sysml',
        title: 'SysML',
        description: ''
      }
    ]
  },
  {
    title: '리스크 결정',
    icon: '△',
    children: [
      { id: 'risk-agpl', title: 'ISO 25119 · AgPLr', createContent: () => riskPage('risk-agpl') },
      { id: 'risk-pl', title: 'ISO 13849 · PLr', createContent: () => riskPage('risk-pl') },
      { id: 'risk-sil', title: 'IEC 61508 · SIL', createContent: () => riskPage('risk-sil') },
      { id: 'hara', title: 'ISO 26262 · HARA / ASIL', createContent: () => riskPage('hara'), links: ['requirements', 'fmea'] },
      { id: 'risk-msil', title: 'ISO 26262-12 · MSIL', createContent: () => riskPage('risk-msil') },
      { id: 'risk-dal', title: 'ARP4761 · FHA / DAL', createContent: () => riskPage('risk-dal') }
    ]
  },
  {
    title: '요구사항',
    icon: 'requirements',
    entry: 'requirements',
    children: [{ id: 'requirements', title: '요구사항' }]
  },
  {
    title: '안전분석 - 가이드워드',
    icon: '◇',
    children: [{ id: 'guidewords', title: '가이드워드', createContent: createGuidewordAnalysis }]
  },
  {
    title: '안전분석 - 워크시트',
    icon: '◇',
    children: [
      {
        id: 'fmea',
        title: 'FMEA',
        description: '고장 모드별 원인, 영향과 조치를 검토하는 워크시트입니다.',
        createContent: createFmeaWorksheet,
        links: ['sysml', 'fmeca', 'fta']
      },
      {
        id: 'fmeca',
        title: 'FMECA',
        description: '고장 모드와 영향 분석을 바탕으로 각 고장의 치명도를 평가합니다.',
        features: ['FMEA 행과 치명도 평가 연결', '평가 기준, 근거와 우선순위 기록'],
        links: ['fmea', 'fmeda']
      },
      {
        id: 'fmeda',
        title: 'FMEDA',
        description: '하드웨어 고장률과 진단 효과를 고장 모드별로 검토합니다.',
        features: ['부품 고장률·모드 비율·출처 기록', '진단 커버리지에 따른 검출·미검출 고장률 확인'],
        links: ['sysml', 'fta', 'mission-profile']
      }
    ]
  },
  {
    title: '안전분석 - FTA, RBD',
    icon: '◇',
    children: [
      { id: 'safety-fta', title: 'FTA', description: '최상위 사건을 일으키는 기본사상의 조합을 고장 트리로 분석합니다.' },
      { id: 'safety-rbd', title: 'RBD', createContent: createRbdCalculator, description: '신뢰성 블록도로 시스템이 기능을 수행하는 데 필요한 구성요소의 관계를 나타냅니다.' }
    ]
  },
  {
    title: '안전분석 - 종속 고장(CCF)',
    icon: '◇',
    children: [
      { id: 'dfa', title: '종속 고장 분석', description: '공통 원인 고장(CCF)과 연쇄 고장이 영향을 주는 요소와 독립성 가정을 검토합니다.', links: ['requirements', 'safety-fta'] }
    ]
  },
  {
    title: '안전분석 - 마코프 분석',
    icon: '◇',
    children: [
      { id: 'safety-markov', title: '마코프 분석', createContent: createMarkovEditor, description: 'KS A IEC 61165의 상태 전이 기법으로 신뢰도, 가용도, 정비도와 안전 지표를 계산합니다.' }
    ]
  },
  {
    title: '공학 통계',
    icon: 'Σ',
    children: [
      {
        id: 'basic-probability', createContent: () => learningPage('basic-probability'),
        title: '기본 확률',
        description: '사건의 여사건, 합사건과 교사건 확률을 살펴봅니다.',
        links: ['exponential-distribution', 'conditional-probability', 'bayes']
      },
      {
        id: 'conditional-probability', createContent: () => learningPage('conditional-probability'),
        title: '조건부 확률',
        description: '주어진 조건 아래에서 사건이 발생할 확률을 살펴봅니다.',
        links: ['basic-probability', 'bayes']
      },
      {
        id: 'bayes', createContent: () => learningPage('bayes'),
        title: '베이즈 정리',
        description: '관측 정보를 반영해 사건의 사전확률을 사후확률로 갱신합니다.',
        links: ['conditional-probability']
      },
      {
        id: 'distributions', createContent: () => learningPage('distributions'),
        title: '확률 분포 개요',
        description: '분포 모수에 따라 관측값이나 고장 확률이 어떻게 달라지는지 살펴봅니다.',
        links: ['dist-count', 'dist-life', 'dist-inference']
      },
      { id: 'dist-count', title: '이산/횟수 분포', createContent: () => createDistributionLab('count') },
      { id: 'dist-life', title: '수명/고장 분포', createContent: () => createDistributionLab('life') },
      { id: 'dist-inference', title: '추론/검정 분포', createContent: () => createDistributionLab('inference') },
      { id: 'law-large-numbers', createContent: () => learningPage('law-large-numbers'), title: '큰수의 법칙', links: ['monte-carlo'] },
      {
        id: 'descriptive-statistics', createContent: () => learningPage('descriptive-statistics'),
        title: '통계적 추정과 검정',
        description: '표본으로 모평균의 신뢰구간을 추정하고 목표 평균과의 차이를 검정합니다.',
        links: ['distributions']
      }
    ]
  },
  {
    title: '확률과정·시뮬레이션',
    icon: '∼',
    children: [
      { id: 'stochastic-processes', createContent: () => learningPage('stochastic-processes'), title: '확률과정 개요' },
      { id: 'poisson-process', createContent: () => learningPage('poisson-process'), title: '포아송 과정' },
      { id: 'random-walk', createContent: () => learningPage('random-walk'), title: '랜덤 워크' },
      { id: 'markov-process', createContent: () => learningPage('markov-process'), title: '마코프 과정' },
      { id: 'monte-carlo', title: '몬테카를로 시뮬레이션', createContent: createMonteCarlo }
    ]
  },
  {
    title: '신뢰성 공학',
    icon: 'λ',
    children: [
      {
        id: 'exponential-distribution',
        title: '지수분포1',
        description: '고장률과 임무 시간을 입력해 비수리, 수리, 주기 검사 모델의 확률과 고장 빈도를 비교합니다.',
        createContent: createExpoCalculator
      },
      {
        id: 'fta',
        title: '지수분포2',
        description: '기본사상과 OR·AND 최상위사상의 고장 확률과 빈도를 계산합니다.',
        createContent: createFtaCalculators,
        features: [
          '고장 트리 편집기에서 AND·OR 게이트와 기본사상 재사용 지원',
          'FTA 결과에서 최소 컷셋과 최상위사상 확률 확인',
          '후속 지원 범위에 k-out-of-n 게이트 포함'
        ],
        links: ['fmeda', 'mission-profile', 'exponential-distribution']
      },
      {
        id: 'ft-event',
        title: 'FT이벤트',
        description: '독립인 비수리 기본 이벤트 두 개를 조합해 OR·AND 최상위사상(TLE)의 확률과 순간 고장 빈도를 비교합니다.',
        createContent: createFtEventCalculator
      },
      {
        id: 'repair-integrals',
        title: 'Q(t), W(t)',
        description: '수리 가능한 지수 분포 이벤트 하나에 대해 임무 시작부터 T까지의 고장 횟수, 비가용 시간, 누적 고장 강도를 계산합니다.',
        createContent: createRepairIntegralsCalculator
      },
      { id: 'failure-intensity', title: 'λ(t), F(t), CFI avg.', createContent: createFailureIntensityCalculator,
        description: '단일 이벤트와 OR·AND 게이트에서 순간 고장 강도, 누적 고장 확률, 임무 평균을 비교합니다.' },
      { id: 'pfd-pfh', title: 'PFD, PFH', createContent: createPfdPfhCalculator, description: '임무 시간에 따른 평균 비가용도와 F(T)/T를 비교합니다.' },
      { id: 'mttf-mtbf', title: 'MTTF, MTBF', createContent: createMeanFailureTimesCalculator, description: '첫 고장까지의 시간, 반복 고장 간격과 유효 MTBF를 비교합니다.' },
      { id: 'q-over-t', title: 'Q/T' },
      { id: 'cut-set-importance', title: 'Cut Set, Importance' },
      { id: 'rbd', title: 'RBD', createContent: createRbdCalculator },
      { id: 'markov-analysis', title: '마코프 분석', createContent: createMarkovEditor }
    ]
  },
  { title: '설정 및 도움', icon: 'settings', children: [
    ...collectionCategories.map(category => ({ id: category.id, title: category.title, category })),
    { id: 'mission-profile', title: '미션 프로파일', createContent: createMissionProfile },
    { id: 'failure-rate-unit', title: '고장률 단위 및 미션 타임', createContent: createRateSettings },
    { id: 'help', title: '도움말', description: '프로젝트에서 SysML 모델을 만들고 안전 분석 메뉴에서 워크시트와 FTA를 여세요.', links: ['projects', 'sysml', 'fmea', 'safety-fta'] }
  ] }
];

function createRbdCalculator() {
  const panel = document.createElement('section');
  panel.className = 'expo-calculator';
  panel.innerHTML = `
    <form class="expo-form">
      <div class="expo-fields">
        <label>블록 연결 방식<select name="topology">
          <option value="series">직렬</option>
          <option value="parallel">병렬</option>
        </select></label>
        <label>임무 시간 t (h)<input name="t" readonly></label>
        <label>블록별 고장률 (/h, 공백으로 구분)
          <input name="rates" value="0.00001 0.00002" required>
        </label>
      </div>
      <p>블록별 고장은 서로 독립이며 고장률은 일정하다고 가정합니다.</p>
      <button type="submit">계산</button>
      <output aria-live="polite"></output>
    </form>`;
  const form = panel.querySelector('form');
  const { topology, t, rates } = form.elements;
  const output = form.querySelector('output');
  function calculate() {
    const values = rates.value.trim().split(/\s+/).map(Number);
    if (!rates.value.trim() || values.some(rate => !Number.isFinite(rate) || rate < 0)) {
      output.textContent = '블록별 고장률을 0 이상의 숫자로 입력하세요.';
      return;
    }
    const duration = Number(t.value);
    const reliability = topology.value === 'series'
      ? Math.exp(-values.reduce((sum, rate) => sum + rate * duration, 0))
      : 1 - values.reduce((product, rate) => product * -Math.expm1(-rate * duration), 1);
    output.textContent = `신뢰도 R(t) = ${reliability.toPrecision(8)}`;
  }
  form.onsubmit = event => { event.preventDefault(); calculate(); };
  form.oninput = () => { output.textContent = ''; };
  panel.refreshMissionTime = time => {
    if (t.value === String(time)) return;
    t.value = time;
    calculate();
  };
  return panel;
}

function createFtaCalculators() {
  const panel = document.createElement('div');
  panel.className = 'expo-calculator expo-results';

  const topEvent = document.createElement('details');
  topEvent.className = 'expo-card fta-top-event';
  const summary = document.createElement('summary');
  summary.textContent = '최상위사상(TLE) 계산기';
  topEvent.append(summary);
  topEvent.addEventListener('toggle', function mountTopEvent() {
    if (!topEvent.open) return;
    eventCalculator = createFtEventCalculator();
    eventCalculator.refreshMissionTime(time);
    topEvent.append(eventCalculator);
    topEvent.removeEventListener('toggle', mountTopEvent);
  });

  const exponential = createExpoCalculator({ selectModel: true });
  let time = SysmlModel.missionTime();
  let eventCalculator;
  panel.refreshMissionTime = value => {
    time = value;
    exponential.refreshMissionTime(time);
    eventCalculator?.refreshMissionTime(time);
  };
  panel.append(exponential, topEvent);
  return panel;
}

function createWorkspace(root) {
  const nav = root.querySelector('#module-nav');
  const menuToggle = root.querySelector('#menu-toggle');
  const sidebar = root.querySelector('#sidebar');
  const splitter = root.querySelector('#sidebar-splitter');
  const sidebarWidthKey = 'weblambda.sidebar-width';
  const minSidebarWidth = 192;
  const maxSidebarWidth = 512;
  const maxVisibleWidth = () => Math.min(maxSidebarWidth, Math.floor(root.clientWidth * .45));
  let sidebarWidth = 304;
  try {
    const storedWidth = Number(localStorage.getItem(sidebarWidthKey));
    if (storedWidth >= minSidebarWidth) sidebarWidth = Math.min(maxSidebarWidth, storedWidth);
  } catch {}

  function updateSidebarWidth() {
    root.style.setProperty('--sidebar-width', sidebarWidth + 'px');
    splitter.setAttribute('aria-valuemin', String(minSidebarWidth));
    splitter.setAttribute('aria-valuemax', String(Math.max(minSidebarWidth, maxVisibleWidth())));
    splitter.setAttribute('aria-valuenow', String(Math.max(minSidebarWidth, Math.min(sidebarWidth, maxVisibleWidth()))));
  }

  function resizeSidebar(width) {
    sidebarWidth = Math.max(minSidebarWidth, Math.min(maxVisibleWidth(), Math.round(width)));
    updateSidebarWidth();
  }

  function saveSidebarWidth() {
    try { localStorage.setItem(sidebarWidthKey, String(sidebarWidth)); } catch {}
  }

  updateSidebarWidth();
  new ResizeObserver(updateSidebarWidth).observe(root);
  let sidebarDrag;
  splitter.addEventListener('pointerdown', event => {
    if (event.button !== 0 || sidebarDrag) return;
    sidebarDrag = { pointer: event.pointerId, x: event.clientX, width: sidebar.offsetWidth };
    splitter.focus({ preventScroll: true });
    splitter.setPointerCapture(event.pointerId);
    event.preventDefault();
  });
  splitter.addEventListener('pointermove', event => {
    if (sidebarDrag?.pointer === event.pointerId) {
      resizeSidebar(sidebarDrag.width + event.clientX - sidebarDrag.x);
    }
  });
  splitter.addEventListener('lostpointercapture', event => {
    if (sidebarDrag?.pointer !== event.pointerId) return;
    sidebarDrag = null;
    saveSidebarWidth();
  });
  splitter.addEventListener('keydown', event => {
    const width = sidebar.offsetWidth;
    const sizes = { ArrowLeft: width - 16, ArrowRight: width + 16, Home: minSidebarWidth, End: maxVisibleWidth() };
    if (!Object.hasOwn(sizes, event.key)) return;
    event.preventDefault();
    resizeSidebar(sizes[event.key]);
    saveSidebarWidth();
  });
  const location = root.querySelector('#location');
  const title = root.querySelector('#module-title');
  const description = root.querySelector('#module-description');
  const content = root.querySelector('#module-content');
  const back = root.querySelector('#back');
  const modules = new Map();
  const groups = [];
  const history = [];
  let activeId = null;
  let currentWorkspaceUser = null;
  const moduleContent = new Map();
  const projectPages = new Set(['guidewords', 'fmea', ...collectionCategories.map(category => category.id),
    'mission-profile', 'failure-rate-unit', 'safety-markov', 'markov-analysis']);
  const collectionBranches = new Map();
  const sysmlWorkspace = createSysmlWorkspace({ navigate, mount: root, activeModule: () => activeId });

  function element(tag, text, className) {
    const result = document.createElement(tag);
    if (text) result.textContent = text;
    if (className) result.className = className;
    return result;
  }

  function addMenuIcon(control, symbol) {
    const icon = workspaceIcon(symbol);
    icon.setAttribute('aria-hidden', 'true');
    control.prepend(icon);
  }

  function moduleButton(module) {
    const button = element('button', module.title);
    button.type = 'button';
    button.addEventListener('click', () => navigate(module.id));
    return button;
  }

  function addMenuItems(items, container, ancestors = []) {
    for (const item of items) {
      if (item.children) {
        const group = element('details');
        const links = element('div', '', 'submenu');
        const summary = element('summary', item.title);
        if (item.icon) addMenuIcon(summary, item.icon);
        if (item.entry) summary.addEventListener('click', event => {
          if (activeId === item.entry) return;
          event.preventDefault();
          navigate(item.entry);
        });
        group.append(summary, links);
        container.append(group);
        groups.push(group);
        addMenuItems(item.children, links, [...ancestors, { title: item.title, group, summary }]);
        continue;
      }

      let button;
      if (item.id === 'sysml' || item.id === 'requirements') {
        button = ancestors.at(-1).summary;
        container.append(item.id === 'sysml' ? sysmlWorkspace.navigation : sysmlWorkspace.req.navigation);
      } else {
        button = moduleButton(item);
        if (item.category) {
          button.prepend(createCollectionIcon(item.category, true));
          const branch = element('div', '', 'collection-nav-branch');
          const header = element('div', '', 'collection-nav-header');
          const tree = element('div', '', 'collection-nav-tree');
          tree.id = item.id + '-tree';
          const toggle = element('button');
          toggle.type = 'button';
          toggle.className = 'collection-nav-toggle';
          toggle.setAttribute('aria-controls', tree.id);
          toggle.setAttribute('aria-label', item.title + ' 항목');
          function setExpanded(expanded) {
            tree.hidden = !expanded;
            toggle.textContent = expanded ? '▾' : '▸';
            toggle.setAttribute('aria-expanded', String(expanded));
          }
          toggle.onclick = () => setExpanded(tree.hidden);
          setExpanded(false);
          header.append(toggle, button);
          branch.append(header, tree);
          container.append(branch);
          collectionBranches.set(item.id, { tree, setExpanded });
        } else {
          if (!ancestors.length) addMenuIcon(button, item.id);
          container.append(button);
        }
      }
      if (item.id === 'safety-fta') container.append(sysmlWorkspace.fta.navigation);
      modules.set(item.id, { ...item, ancestors, button });
    }
  }

  addMenuItems(workspaceMenu, nav);

  function refreshCollectionNavigation(expandForFmea = false) {
    const projectData = sysmlWorkspace.projectData();
    const data = SysmlModel.normalizeCollections(projectData?.read('collections'));
    const forFmea = activeId === 'fmea';
    const sysmlFailures = forFmea ? projectData?.failureItems() ?? [] : [];
    const imported = new Set(data.events.map(item => JSON.stringify([item.type, item.source])));
    for (const category of collectionCategories) {
      const { tree, setExpanded } = collectionBranches.get(category.id);
      const openGroups = new Map([...tree.querySelectorAll('[data-group-key]')].map(group =>
        [group.dataset.groupKey, !group.hidden]));
      tree.replaceChildren();
      if (!projectData) {
        setExpanded(false);
        continue;
      }
      const items = data[category.group].filter(item => category.types.includes(item.type));
      const isMeasure = category.group === 'measures';
      const add = element('button', '+ Collection 추가', 'collection-nav-add');
      add.type = 'button';
      add.onclick = () => {
        navigate(category.id);
        if (activeId === category.id) content.firstElementChild?.addCollection?.();
      };
      tree.append(add);
      for (const collection of listCollections(data, category)) {
        const children = items.filter(item => (item.collectionId ?? '') === collection.id);
        const target = subgroup(collection.name, 'collection:' + collection.id, children.length > 0, collection);
        appendItems(target, children);
        if (!children.length) target.append(element('p', '등록된 항목이 없습니다.', 'collection-nav-empty'));
      }
      if (!isMeasure) {
        const native = sysmlFailures.filter(item => category.types.includes(item.type) &&
          !imported.has(JSON.stringify([item.type, item.source])));
        if (native.length) appendItems(subgroup('SysML', 'sysml', true), native);
      }
      if (expandForFmea && tree.querySelector('[draggable="true"]')) setExpanded(true);

      function subgroup(label, key, hasItems, collection) {
        const header = element('div', '', 'collection-nav-header');
        const children = element('div', '', 'collection-nav-children');
        children.dataset.groupKey = key;
        const toggle = element('button', '', 'collection-nav-toggle');
        toggle.type = 'button';
        toggle.setAttribute('aria-label', label + ' 항목');
        const control = element('button', label);
        control.type = 'button';
        function setOpen(open) {
          children.hidden = !open;
          toggle.textContent = open ? '▾' : '▸';
          toggle.setAttribute('aria-expanded', String(open));
        }
        toggle.onclick = () => setOpen(children.hidden);
        control.onclick = collection ? () => {
          navigate(category.id);
          if (activeId === category.id) content.firstElementChild?.focusCollection?.(collection.id);
        } : toggle.onclick;
        control.prepend(createCollectionIcon(category, true));
        setOpen((expandForFmea && hasItems) || (openGroups.get(key) ?? true));
        header.append(toggle, control);
        tree.append(header, children);
        return children;
      }

      function appendItems(parent, entries) {
        for (const item of entries) {
          const control = element(item.id ? 'button' : 'div', item.name, 'collection-nav-item');
          control.prepend(createCollectionIcon(category));
          control.title = [item.type, item.source].filter(Boolean).join(' · ');
          if (item.id) {
            control.type = 'button';
            control.onclick = () => {
              navigate(category.id);
              if (activeId !== category.id) return;
              const row = content.querySelector('[data-collection-item-id="' + CSS.escape(item.id) + '"]');
              row?.querySelector('input[aria-label="이름"]')?.focus();
            };
          }
          setFmeaCollectionDrag(control, item, isMeasure ? 'measure' : 'failure');
          parent.append(control);
        }
      }
    }
  }

  function setMenuOpen(open) {
    root.classList.toggle('menu-open', open);
    menuToggle.setAttribute('aria-expanded', String(open));
  }

  function render(moduleId, options) {
    const module = modules.get(moduleId);
    if (moduleId === activeId && !options?.derived) {
      refreshCollectionNavigation();
      setMenuOpen(false);
      sysmlWorkspace.render(moduleId, false);
      return;
    }
    if (activeId === 'sysml') sysmlWorkspace.leaveEditor();
    modules.get(activeId)?.button?.removeAttribute('aria-current');
    activeId = moduleId;
    module.button?.setAttribute('aria-current', 'page');
    for (const { group } of module.ancestors) group.open = true;
    if (module.category) collectionBranches.get(moduleId).setExpanded(true);
    if (moduleId === 'fmea') {
      for (const { group } of modules.get(collectionCategories[0].id).ancestors) group.open = true;
    }
    if (['safety-fta', 'safety-markov', 'markov-analysis'].includes(moduleId)) {
      for (const { group } of modules.get('sysml').ancestors) group.open = true;
    }
    const breadcrumbs = module.ancestors.map(ancestor => ancestor.title);
    if (breadcrumbs.length && breadcrumbs.at(-1) !== module.title) breadcrumbs.push(module.title);
    location.textContent = breadcrumbs.join(' / ') || '작업공간';
    title.textContent = module.title;
    description.textContent = module.description;
    description.hidden = !module.description;
    document.title = module.title + ' | 안전분석 공업 수학';
    root.classList.toggle('workspace-sysml', ['sysml', 'requirements', 'safety-markov', 'markov-analysis'].includes(moduleId));

    root.classList.toggle('workspace-wide', Boolean(module.category) || ['fmea', 'guidewords', 'safety-fta'].includes(moduleId));
    content.replaceChildren();
    refreshCollectionNavigation(moduleId === 'fmea');
    if (moduleId === 'projects' || moduleId === 'sysml') {
      content.append(sysmlWorkspace[moduleId]);
    } else if (moduleId === 'safety-fta') {
      content.append(sysmlWorkspace.fta.element);
    } else if (moduleId === 'requirements') {
      content.append(sysmlWorkspace.req.element);
    } else if (projectPages.has(moduleId)) {
      const projectData = sysmlWorkspace.projectData();
      if (projectData) {
        const page = module.category
          ? createAnalysisCollections(currentWorkspaceUser, projectData, module.category, refreshCollectionNavigation)
          : module.createContent(currentWorkspaceUser, projectData, options);
        content.append(page);
        page.refreshRate?.();
      } else {
        content.append(element('p', '프로젝트를 먼저 열거나 만드세요.'), moduleButton(modules.get('projects')));
      }
    } else if (module.createContent) {
      if (!moduleContent.has(moduleId)) moduleContent.set(moduleId, module.createContent());
      const page = moduleContent.get(moduleId);
      page.refreshMissionTime?.(SysmlModel.missionTime({ missionTime: sysmlWorkspace.projectData()?.read('missionTime') }));
      content.append(page);
      page.refreshRate?.();
    }
    if (module.features) {
      const details = element('div', '', 'module-details');
      const features = element('ul');
      for (const feature of module.features) features.append(element('li', feature));
      details.append(element('h2', '구현 예정'), features);
      content.append(details);
    }

    if (module.links) {
      const related = element('div', '', 'module-links');
      const shortcuts = element('div', '', 'module-shortcuts');
      for (const id of module.links) shortcuts.append(moduleButton(modules.get(id)));
      related.append(element('h2', '관련 메뉴'), shortcuts);
      content.append(related);
    }

    back.disabled = history.length === 0;
    back.title = moduleId === 'sysml' ? '이전 메뉴로 이동' : '뒤로가기 (Ctrl+Z)';
    setMenuOpen(false);
    sysmlWorkspace.render(moduleId, true);
    title.focus();
  }

  function navigate(moduleId, options) {
    if (activeId === 'requirements' && moduleId !== activeId && !sysmlWorkspace.req.flushPending()) return;
    if (moduleId !== activeId) history.push(activeId);
    render(moduleId, options);
  }

  function goBack() {
    if (activeId === 'requirements' && !sysmlWorkspace.req.flushPending()) return;
    if (history.length > 0) render(history.pop());
  }

  menuToggle.addEventListener('click', () => {
    setMenuOpen(menuToggle.getAttribute('aria-expanded') === 'false');
  });
  back.addEventListener('click', goBack);
  root.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;
    if (sysmlWorkspace.handleKey(event)) {
      event.preventDefault();
      return;
    }
    if (event.key === 'Escape' && menuToggle.getAttribute('aria-expanded') === 'true') {
      setMenuOpen(false);
      menuToggle.focus();
    }
    if (activeId === 'sysml' || !event.ctrlKey || event.shiftKey || event.altKey ||
        event.key.toLowerCase() !== 'z' || !history.length ||
        event.target.closest('input, textarea, select, [contenteditable], [role="textbox"]')) return;
    event.preventDefault();
    goBack();
  });

  function reset() {
    sysmlWorkspace.stop();
    history.length = 0;
    moduleContent.clear();
    modules.get(activeId)?.button?.removeAttribute('aria-current');
    activeId = null;
    for (const group of groups) group.open = false;
    render('projects');
  }

  return {
    start(client, userId) {
      currentWorkspaceUser = userId;
      reset();
      void sysmlWorkspace.start(client, userId);
    },
    stop: reset,
    beforeLogout: sysmlWorkspace.beforeLogout
  };
}


