const Sn29500Models = (() => {
  const models = [];
  const fields = {
    amount: ['동일 소자 수', '개', 1],
    contactCount: ['소자당 연결 접점 수', '개', 1],
    conductorArea: ['도체 단면적', 'mm²', 0],
    materialA: ['첫 번째 접점의 재질', '', 0],
    materialB: ['두 번째 접점의 재질', '', 0],
    contactForce: ['접촉력', 'cN', 0],
    contactKind: ['접점 구성', '', 0],
    lampLife: ['정격 중앙 수명', 'h', 0],
    lampVoltageRatio: ['운전 전압 / 시험 전압', '', 0],
    snDuty: ['장비 가동 시간 중 소자에 스트레스가 가해진 비율 W', '', 0],
    Theta_max: ['데이터시트 허용 최고 소자 온도', '°C', -273],
    Theta_0: ['무스트레스 휴지 상태의 소자 온도', '°C', -273],
    U_op: ['운전 전압', 'V', 0],
    U_rat: ['정격 전압', 'V', 0],
    snQuality: ['품질 등급', '', 0],
    snStressMode: ['장비 가동 중 전기 스트레스', '', 0]
  };
  const stressModes = [[0, 'Continuous'], [1, 'Intermittent']];
  const qualityLevels = [[0, 'LL', 1], [1, 'GP', 2]];
  const choose = (inputs, key, rows) => {
    const selected = rows.find(([value]) => value === inputs[key]);
    if (!selected) throw Error(fields[key][0] + '의 표 값을 선택하세요.');
    return selected;
  };
  const within = (inputs, key, min, max = Infinity) => {
    const value = inputs[key];
    if (!Number.isFinite(value) || value < min || value > max) throw Error(fields[key][0] + ' 범위를 확인하세요.');
    return value;
  };
  const count = (inputs, key = 'amount') => {
    const value = within(inputs, key, 1);
    if (!Number.isSafeInteger(value)) throw Error(fields[key][0] + '은 양의 정수로 입력하세요.');
    return value;
  };
  const result = (fit, inputs, baseFit, factors = []) => {
    if (!Number.isFinite(fit) || fit < 0) throw Error('계산 가능한 고장률 범위를 벗어났습니다.');
    return {fit, inputs, factors, baseFit};
  };

  // SN 29500-5:2004-06, operating reference conditions (§2, Tables 1–2).
  const connectionNote = '기준 주변 온도 40 °C. 접속부는 도체 정격 전류의 50%, 커넥터는 데이터시트 한도와 삽입 빈도 ≤1회/1,000 h를 적용합니다.';
  for (const [id, label, base, min, max] of [
    ['solder-hand', 'Solder / Manual', 0.5],
    ['solder-machine', 'Solder / Machine (includes PCB failures)', 0.03],
    ['bond-al', 'Wire bond / Al, 28 µm wedge bond', 0.1],
    ['bond-au', 'Wire bond / Au, 25 µm ball bond', 0.1],
    ['wrap', 'Wire-wrap', 0.002, 0.05, 0.5],
    ['crimp-manual', 'Crimp / Manual', 0.25, 0.05, 300],
    ['crimp-machine', 'Crimp / Machine', 0.25, 0.05, 300],
    ['termi', 'Termi-point', 0.02, 0.1, 0.5],
    ['press', 'Press in', 0.005, 0.3, 2],
    ['insulation', 'Insulation displacement', 0.25, 0.05, 1],
    ['screw', 'Screw', 0.5, 0.5, 16],
    ['clamp', 'Clamp / Elastic force', 0.5, 0.5, 16]
  ]) {
    models.push({
      id: 'sn5-' + id, category: 'Electrical connections', label, section: 'SN 29500-5:2004-06 · §2, Table 1',
      formula: 'λ = λ_ref × amount', baseFit: base, fields,
      note: connectionNote + (min === undefined ? '' : ' 적용 단면적: ' + min + '–' + max + ' mm².'),
      inputKeys: min === undefined ? ['amount'] : ['conductorArea', 'amount'],
      calculate(values) {
        const amount = count(values);
        const inputs = {amount};
        if (min !== undefined) inputs.conductorArea = within(values, 'conductorArea', min, max);
        return result(base * amount, inputs, base);
      }
    });
  }
  const contactMaterials = [
    [0, 'Gold or comparably corrosion-resistant'], [1, 'Silver'], [2, 'Tin'], [3, 'Others']
  ];
  const contactKinds = [[0, 'Single'], [1, 'Multiple']];
  const contactRates = [[1, 0.1], [3, 0.3], [1.5, 0.15], [10, 1]];
  const forces = [60, 100, 200, 200];
  models.push({
    id: 'sn5-plug-without-load', category: 'Electrical connectors and sockets',
    label: 'Plug-in contacts that must be inserted without electrical load',
    section: 'SN 29500-5:2004-06 · §2, §3.2, Table 2',
    fields, inputKeys: ['contactKind', 'materialA', 'materialB', 'contactForce', 'contactCount', 'amount'],
    choices: {contactKind: contactKinds, materialA: contactMaterials, materialB: contactMaterials},
    note: connectionNote + ' 밀봉 접촉면과 데이터시트 허용 삽입 횟수 내의 작업에 해당합니다.',
    formula: 'λ = max(λ_ref,A, λ_ref,B) × N_contacts × amount',
    calculate(values) {
      const [contactKind] = choose(values, 'contactKind', contactKinds);
      const [materialA] = choose(values, 'materialA', contactMaterials);
      const [materialB] = choose(values, 'materialB', contactMaterials);
      const contactForce = within(values, 'contactForce', 0);
      const force = Math.max(forces[materialA], forces[materialB]);
      if (contactForce <= force) throw Error('선택한 접점 재질의 접촉력 가이드는 ' + force + ' cN 초과입니다.');
      const contactCount = count(values, 'contactCount');
      const amount = count(values);
      const base = Math.max(contactRates[materialA][contactKind], contactRates[materialB][contactKind]);
      return result(base * contactCount * amount, {contactKind, materialA, materialB, contactForce, contactCount, amount}, base);
    }
  });
  for (const [id, label, base] of [
    ['plug-under-load', 'Plug-in contacts intended to be inserted under electrical load', 2],
    ['coaxial', 'Coaxial plugs', 3]
  ]) {
    models.push({
      id: 'sn5-' + id, category: 'Electrical connectors and sockets', label,
      section: 'SN 29500-5:2004-06 · §2, §3.2, Table 2', fields,
      formula: 'λ = λ_ref × N_contacts × amount', baseFit: base, note: connectionNote,
      inputKeys: ['contactCount', 'amount'],
      calculate(values) {
        const contactCount = count(values, 'contactCount');
        const amount = count(values);
        return result(base * contactCount * amount, {contactCount, amount}, base);
      }
    });
  }

  // SN 29500-10:2005-12, Tables 1–2 and equations (4.1)–(4.2).
  const lampRatios = [0.7, 0.8, 0.85, 0.9, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.3];
  const incandescentLife = [[600, 160000], [1000, 96000], [2000, 48000], [4000, 24000],
    [5000, 19000], [6000, 16000], [8000, 22000], [10000, 9600], [14000, 6600], [16000, 6000], [20000, 4800]];
  const glowLife = [[10000, 9600], [20000, 4800], [30000, 3200], [100000, 960]];
  for (const [id, label, factors] of [
    ['signal', 'Signal and pilot lamps / railway signalling / low-voltage traffic-light lamps',
      [0.02, 0.1, 0.2, 0.3, 0.6, 1, 1.7, 3, 4.5, 7, 17]],
    ['halogen', 'Halogen lamps', [null, null, null, null, 0.6, 1, 1.7, 3]],
    ['traffic-high', 'High-voltage traffic-light lamps', [null, null, null, null, 0.6, 1, 2, 4]],
    ['glow', 'Glow lamps with necessary series resistance', [null, null, null, 0.5, 0.7, 1, 1.3, 1.6, 2]]
  ]) {
    const lifetimeOptions = (id === 'glow' ? glowLife : incandescentLife)
      .filter(([life]) => life !== 8000 || id === 'traffic-high')
      .map(([life, fit]) => [life, life + ' h', fit]);
    const voltageOptions = lampRatios.flatMap((ratio, index) =>
      factors[index] == null ? [] : [[ratio, String(ratio), factors[index]]]);
    models.push({
      id: 'sn10-' + id, category: 'Signal and pilot lamps', label, fields,
      section: 'SN 29500-10:2005-12 · Tables 1–2, (4.1)–(4.2)',
      formula: 'λ = λ_ref × π_U × π_W × amount; π_W = W + 0.01(1 − W), W = 1 for continuous stress',
      note: 'W의 분모는 장비 가동 시간입니다. 40 °C 자유 대류와 일정 전압 조건에서 적용합니다. 표가 비워 둔 전압비는 선택할 수 없습니다.',
      inputKeys: values => ['lampLife', 'lampVoltageRatio', 'snStressMode', ...(values?.snStressMode === 1 ? ['snDuty'] : []), 'amount'],
      choices: {lampLife: lifetimeOptions, lampVoltageRatio: voltageOptions, snStressMode: stressModes},
      calculate(values) {
        const [lampLife, , base] = choose(values, 'lampLife', lifetimeOptions);
        const [lampVoltageRatio, , pi_U] = choose(values, 'lampVoltageRatio', voltageOptions);
        const [snStressMode] = choose(values, 'snStressMode', stressModes);
        const snDuty = snStressMode === 1 ? within(values, 'snDuty', 0, 1) : 1;
        const pi_W = snDuty + 0.01 * (1 - snDuty);
        const amount = count(values);
        return result(base * pi_U * pi_W * amount,
          {lampLife, lampVoltageRatio, snStressMode, ...(snStressMode === 1 ? {snDuty} : {}), amount},
          base, [['π_U', pi_U], ['π_W', pi_W]]);
      }
    });
  }

  // SN 29500-4:2004-03, Tables 1, 5 and 6. Values use the equations
  // instead of interpolating through rounded factor-table entries.
  const voltageRows = [
    [0.5, 1.07, 3.45], [0.5, 1.5, 4.56], [0.5, 1.29, 4], [0.5, 1.11, 4.33],
    [0.5, 1.12, 2.98], [0.5, 1, 4], [0.8, 1, 1.36], [0.8, 1.9, 3], [0.5, 1, 1.05], [0.5, 1.04, 9.8]
  ];
  const thermalRows = [
    [0.999, 0.5, 1.59], [0.998, 0.57, 1.63], [0.86, 0.27, 0.84], [1, 0.35, 0],
    [0.87, 0.5, 0.95], [0.4, 0.14, 0], [0.35, 0.54, 0], [0.961, 0.27, 1.1]
  ];
  const capacitorRows = [
    ['KS', 'Metal foil / Polystyrene (KS)', 1, 3, 1], ['KP', 'Metal foil / Polypropylene (KP)', 1, 3, 1],
    ['KC', 'Metal foil / Polycarbonate (KC)', 2, 2, 2], ['KT', 'Metal foil / Polyethylene terephthalate (KT)', 1, 3, 1],
    ['MKT', 'Metallized film / Polyethylene terephthalate (MKT)', 0.7, 1, 1],
    ['MKC', 'Metallized film / Polycarbonate (MKC)', 0.7, 2, 2], ['MKP', 'Metallized film / Polypropylene (MKP)', 0.7, 1, 1],
    ['MKU', 'Metallized film / Acetyl cellulose (MKU)', 0.7, 1, 1], ['MP', 'Metallized paper (MP)', 2, 1, 1],
    ['MKV', 'Metallized paper-plastic (MKV)', 2, 1, 1], ['mica', 'Mica', 1, 5, 3], ['glass', 'Glass', 2, 4, 3],
    ['NDK', 'Ceramic / NDK or LOC (C0G, NP0)', 1, 6, 4], ['MDK', 'Ceramic / MDK or MOC (X7R, X5R)', 2, 6, 4],
    ['HDK', 'Ceramic / HDK or HOC (Z5U, Y5V, Y4T)', 5, 6, 4],
    ['Al-liquid', 'Aluminium electrolytic / Non-solid electrolyte', 5, 7, 5],
    ['Al-solid', 'Aluminium electrolytic / Solid electrolyte', 3, 8, 6],
    ['Ta-liquid', 'Tantalum electrolytic / Non-solid electrolyte', 10, 9, 7],
    ['Ta-solid', 'Tantalum electrolytic / Solid electrolyte', 1, 10, 8]
  ];

  function componentMean(rows, maximum) {
    if (!Array.isArray(rows) || !rows.length) throw Error('운전 온도 행을 입력하세요.');
    let total = 0;
    let weighted = 0;
    const operatingCycles = rows.map(row => {
      const {ambient, self, tau, power} = row ?? {};
      if (!Number.isFinite(ambient) || ambient <= -273 || !Number.isFinite(self) || self < 0 ||
        !Number.isFinite(tau) || tau < 0 || tau > 1)
        throw Error('운전 행의 주변 온도, 자체 발열 및 시간 비율을 확인하세요.');
      const actual = ambient + self;
      if (tau > 0 && actual > maximum) throw Error('운전 행의 소자 온도가 허용 최고 온도를 초과합니다.');
      total += tau;
      weighted += tau * actual;
      return {ambient, self, tau, ...(Number.isFinite(power) ? {power} : {})};
    });
    if (total <= 0 || total > 1 + 1e-12) throw Error('운전 행의 시간 비율 합은 0 초과 1 이하여야 합니다.');
    return {mean: weighted / total, operatingCycles};
  }
  function thermalFactor(theta, reference, [A, Ea1, Ea2]) {
    function thermal(t) {
      const z = 11605 * (1 / 313 - 1 / (t + 273));
      return A * Math.exp(Ea1 * z) + (1 - A) * Math.exp(Ea2 * z);
    }
    return thermal(theta) / thermal(reference);
  }
  function addPassive({id, category, label, base, reference, thermal, voltage, rest, forceIntermittent = false}) {
    const capacitor = Boolean(voltage);
    models.push({
      id, category, label, fields, profileKind: 'temperature-duty', baseFit: base,
      section: capacitor ? 'SN 29500-4:2004-03 · Tables 1, 5–6, 9–10 · (4.1), (4.4)–(4.6)' :
        'SN 29500-4:2004-03 · Tables 2–3, 7–8, 10 · (4.2), (4.5)–(4.6)',
      formula: 'λ_on = λ_ref × π_T' + (capacitor ? ' × π_U × π_Q' : '') +
        '; λ = [λ_on W + R λ_ref π_T(θ₀)(1 − W)] × amount',
      note: '소자 온도는 운전 행별 주변 온도와 자체 발열을 합한 대표값입니다. 운전 행의 시간 비율은 평균 온도 산정에 사용합니다. W는 장비 가동 시간 중 스트레스 비율로 별도 지정합니다.',
      choices: {...(forceIntermittent ? {} : {snStressMode: stressModes}), ...(capacitor ? {snQuality: qualityLevels} : {})},
      inputKeys: values => [
        ...(capacitor ? ['snQuality', 'U_op', 'U_rat'] : []), 'Theta_max',
        ...(forceIntermittent ? [] : ['snStressMode']),
        ...(forceIntermittent || values?.snStressMode === 1 ? ['snDuty', 'Theta_0'] : []), 'amount'
      ],
      calculate(values) {
        const amount = count(values);
        const Theta_max = within(values, 'Theta_max', reference);
        const {mean, operatingCycles} = componentMean(values.operatingCycles, Theta_max);
        const snStressMode = forceIntermittent ? 1 : choose(values, 'snStressMode', stressModes)[0];
        const inputs = {amount, Theta_max, operatingCycles, ...(forceIntermittent ? {} : {snStressMode})};
        const pi_T = thermalFactor(mean, reference, thermal);
        let pi_U = 1, pi_Q = 1;
        if (capacitor) {
          const [snQuality, , quality] = choose(values, 'snQuality', qualityLevels);
          const U_rat = within(values, 'U_rat', Number.MIN_VALUE);
          const U_op = within(values, 'U_op', 0, U_rat);
          const [refRatio, C2, C3] = voltage;
          pi_U = Math.exp(C3 * ((U_op / U_rat) ** C2 - refRatio ** C2));
          pi_Q = quality;
          Object.assign(inputs, {snQuality, U_op, U_rat});
        }
        const onFit = base * pi_T * pi_U * pi_Q;
        let fit = onFit;
        const factors = [['평균 운전 소자 온도 (°C)', mean], ['π_T', pi_T]];
        if (capacitor) factors.push(['π_U', pi_U], ['π_Q', pi_Q]);
        if (snStressMode === 1) {
          const snDuty = within(values, 'snDuty', 0, 1);
          const Theta_0 = within(values, 'Theta_0', -272.999999, Theta_max);
          const standbyFit = base * thermalFactor(Theta_0, reference, thermal);
          fit = snDuty * onFit + rest * standbyFit * (1 - snDuty);
          Object.assign(inputs, {snDuty, Theta_0});
          factors.push(['R', rest], ['λ₀ (FIT)', standbyFit], ['W', snDuty]);
          if (onFit > 0) factors.push(['π_W', fit / onFit]);
        }
        return result(fit * amount, inputs, base, factors);
      }
    });
  }
  for (const [id, label, base, v, t] of capacitorRows) {
    addPassive({id: 'sn4-cap-' + id.toLowerCase(), category: 'Capacitors', label, base, reference: 40,
      thermal: thermalRows[t - 1], voltage: voltageRows[v - 1], rest: t >= 5 ? 0.5 : 0.1});
  }
  for (const [category, thermal, rows] of [
    ['Resistors', [0.873, 0.16, 0.44], [
      ['carbon-low', 'Carbon film ≤ 100 kΩ', 0.3, 55], ['carbon-high', 'Carbon film > 100 kΩ', 1, 55],
      ['metal-film', 'Metal film', 0.2, 55], ['network-standard', 'Networks (film circuits), Standard', 0.1, 55],
      ['network-custom', 'Networks (film circuits), Custom design', 0.5, 55], ['metal-oxide', 'Metal-oxide', 5, 85],
      ['wire-wound', 'Wire-wound', 5, 85], ['variable', 'Variable', 30, 55]
    ]],
    ['Inductors, Transformers', [0.996, 0.06, 1.13], [
      ['emc-low', 'Inductors for EMC applications ≤ 3 A', 1.5, 60], ['emc-high', 'Inductors for EMC applications > 3 A', 3, 85],
      ['lf', 'Low frequency inductors and transformers ≤ 25 kHz', 3, 55],
      ['hf', 'High frequency inductors and transformers > 25 kHz', 5, 55],
      ['mains', 'Mains transformers and transformers for switched-mode power supplies', 10, 85]
    ]]
  ]) for (const [id, label, base, reference] of rows) {
    addPassive({id: 'sn4-intermittent-' + id, category, label: label + ' / Intermittent',
      base, reference, thermal, rest: 0.05, forceIntermittent: true});
  }

  // Table 4 other passive components. Equation (4.3) directly returns λ_ref.
  for (const [id, label, base] of [
    ['varistor', 'Varistors', 1], ['ptc-measure', 'PTC thermistors / Measuring applications', 5],
    ['ptc-heat', 'PTC thermistors / Heating and starting applications', 5], ['ntc', 'NTC thermistors', 3],
    ['surge', 'Surge arresters', 1], ['ceramic', 'Ceramic resonators', 5], ['filter', 'Filters', 10],
    ['saw-filter', 'Surface wave filters (SAW)', 20], ['saw-oscillator', 'Surface wave oscillators (SAW)', 30],
    ['vco', 'Voltage controlled oscillators (VCO)', 40], ['piezo', 'Piezoelectric transducers and sensors', 30],
    ['crystal', 'Crystals', 15], ['xo', 'Crystal oscillators / XO', 30], ['vcxo', 'Crystal oscillators / VCXO', 60],
    ['tcxo', 'Crystal oscillators / TCXO', 100], ['ocxo', 'Crystal oscillators / OCXO', 200],
    ['feed-cap', 'Feed-through capacitors (DUKO)', 5], ['feed-filter', 'Feed-through filters (DUFI)', 5], ['fuse', 'Fuses', 25]
  ]) {
    models.push({
      id: 'sn4-other-' + id, category: 'Other passive components', label, fields, baseFit: base,
      section: 'SN 29500-4:2004-03 · Table 4, (4.3)', formula: 'λ = λ_ref × amount',
      inputKeys: ['amount'],
      calculate(values) {
        const amount = count(values);
        return result(base * amount, {amount}, base);
      }
    });
  }

  // SN 29500-7:2005-11. Tables 1a–c give reference rates per connected contact.
  Object.assign(fields, {
    relayForce: ['접촉 또는 분리력', 'cN', 0],
    relaySealing: ['접점 밀봉 형태', '', 0],
    relayRegion: ['그림 1 부하 영역', '', 0],
    relayLoad: ['부하 종류', '', 0],
    relaySupply: ['전원 종류', '', 0],
    relayGold: ['금 도금 접점', '', 0],
    relayTungsten: ['텅스텐 선행 접점', '', 0],
    relayEnvironment: ['환경 등급', '', 0],
    relayStructure: ['지지 구조', '', 0],
    relayCriteria: ['고장 판정 기준', '', 0],
    relayTempMethod: ['온도 계수 근거', '', 0],
    relayVoltage: ['개폐 시 전압', 'V', 0],
    relayCurrent: ['개폐 시 전류', 'A', 0],
    relayMaxVoltage: ['허용 최고 개폐 전압', 'V', 0],
    relayRatedCurrent: ['정격 전류', 'A', 0],
    relayPeakCurrent: ['실제 피크 전류', 'A', 0],
    relayAllowedPeak: ['데이터시트 허용 피크 전류', 'A', 0]
  });
  const loadNames = ['Resistive / arc-suppressed', 'Capacitive or lamp', 'Inductive'];
  const relayLowLoads = {1: [2, 2, null], 2: [1, 8, 8], 3: [2, 20, 40], 4: [8, 40, null]};
  const relayGeneralLoads = {
    0: [20, 10, 2, 1, null, null], 1: [50, 50, 2, 1, null, null], 2: [20, 10, 10, 5, 10, 5],
    3: [2, 1, [10, 5], [5, 1], [20, 10], [10, 5]],
    4: [10, 2, [10, 5], [5, 1], [50, 20], [20, 10]]
  };
  const relayAutoLoads = {3: [1, [2, 1], [2, 1]], 4: [1, [2, 1], [5, 1]]};
  const relayStructure = [[0, 'Plastic'], [1, 'Metal, glass, ceramic']];
  const relayThermalConstants = [[1, 0.175, 0], [0.006, 0.646, 0]];
  const relayThermalTable = [[1, 1.8, 2.8, 4], [1, 1, 1.3, 2]];
  const relayCriteria = [[0, 'Normal', 1], [1, 'Critical', 5]];
  const relayTempMethods = [[0, 'Equation (4.2)–(4.3)'], [1, 'Table 5']];
  const relaySupply = [[0, 'DC'], [1, 'AC']];
  const selectYesNo = [[0, 'No'], [1, 'Yes']];
  const openOrDust = [[0, 'Open'], [1, 'Dust-tight']];
  const environmentOptions = [[0, 'Equal or better than 3K3, 3C2, 3S2'], [1, 'Worse than 3K3, 3C2, 3S2']];
  const low = 'Low-duty';
  const general = 'General purpose';
  const auto = 'Automotive';

  function relayTemperatureFactor(theta, structure, method) {
    if (theta <= 40) return 1;
    if (method === 0) return thermalFactor(theta, 40, relayThermalConstants[structure]);
    if (theta > 125 || !Number.isInteger(theta))
      throw Error('표 5의 온도 조건은 40 °C 초과 125 °C 이하의 정수 온도를 사용하세요. 그 외에는 식 (4.3)을 선택하세요.');
    return relayThermalTable[structure][theta <= 70 ? 1 : theta <= 100 ? 2 : 3];
  }

  for (const [id, group, label, sealing, minForce, maxForce, base] of [
    ['low-twin-monitored', low, 'Twin contacts / monitored run-in', 'Hermetically sealed', 0, 20, 0.5],
    ['low-twin-unmonitored', low, 'Twin contacts / without monitored run-in', 'Hermetically sealed', 0, 20, 1],
    ['low-single', low, 'Single reed contacts and equivalent', 'Hermetically sealed', 0, 20, 2],
    ['low-plastic', low, 'Twin contacts / low-outgassing plastic', 'Plastic-sealed', 0, 20, 2],
    ['low-open-dust', low, 'Twin contacts / noble metals', 'Open or dust-tight', 0, 20, 4],
    ['gp-plastic-low', general, 'Single silver-based contact / plastic / F < 20 cN', 'Plastic-sealed', 0, 20, 10],
    ['gp-plastic-high', general, 'Single silver-based contact / plastic / F > 20 cN', 'Plastic-sealed', 20, Infinity, 5],
    ['gp-dust-low', general, 'Single silver-based contact / dust-tight / F < 20 cN', 'Dust-tight', 0, 20, 10],
    ['gp-dust-high', general, 'Single silver-based contact / dust-tight / F > 20 cN', 'Dust-tight', 20, Infinity, 5],
    ['auto-plastic-low', auto, 'Single silver-based contact / plastic / 50 < F < 100 cN', 'Plastic-sealed', 50, 100, 1],
    ['auto-plastic-high', auto, 'Single silver-based contact / plastic / F > 100 cN', 'Plastic-sealed', 100, Infinity, 0.5],
    ['auto-open-dust-low', auto, 'Single silver-based contact / open or dust-tight / 50 < F < 100 cN', 'Open or dust-tight', 50, 100, 2],
    ['auto-open-dust-high', auto, 'Single silver-based contact / open or dust-tight / F > 100 cN', 'Open or dust-tight', 100, Infinity, 1]
  ]) {
    const hermetic = sealing === 'Hermetically sealed';
    const multipleSeals = sealing === 'Open or dust-tight';
    const isAuto = group === auto;
    const isGeneral = group === general;
    const useDuty = !isAuto && sealing !== 'Plastic-sealed';
    const regions = (isAuto ? [3, 4] : [1, 2, 3, 4]).map(region => [region, 'Region ' + ['','I','II','III','IV'][region]]);
    const supportsTungsten = values => group !== low && [3, 4].includes(values?.relayRegion) && [1, 2].includes(values?.relayLoad);
    function loadOptions(values) {
      const region = values?.relayRegion;
      if (!region || (isAuto && region < 3)) return [];
      if (group === low) return loadNames.flatMap((name, i) => relayLowLoads[region]?.[i] == null ? [] : [[i, name]]);
      return loadNames.flatMap((name, i) => region === 1 && i === 2 ? [] : [[i, name]]);
    }
    const env = hermetic ? environmentOptions : environmentOptions.slice(0, 1);
    models.push({
      id: 'sn7-' + id, category: 'Relays', label: group + ' / ' + sealing + ' / ' + label,
      section: 'SN 29500-7:2005-11 · Tables 1a–5 · (4.1)–(4.4)', fields, profileKind: 'temperature-duty', baseFit: base,
      formula: 'λ_on = λ_ref × π_L × π_E × π_T' + (isAuto ? '' : ' × π_K') +
        '; λ = ' + (useDuty ? '[W × λ_on + R × λ_ref × π_T(θ₀) × (1 − W)]' : 'λ_on') + ' × N_contacts × amount',
      note: '해당 부하 전압·전류와 도면의 영역을 대조합니다. 0.1 A, 0.5 V, 13 V 경계는 승인된 해석 없이 계산하지 않습니다. ' +
        '전기 환경 등급과 피크 전류·데이터시트 정격을 확인하세요. 온도 행에서는 자체 발열을 제외한 평균 주변 온도를 사용합니다.' +
        (useDuty ? ' W의 분모는 장비 가동 시간입니다.' : ''),
      choices: {
        ...(multipleSeals && useDuty ? {relaySealing: openOrDust} : {}),
        relayRegion: regions, relayLoad: loadOptions, relaySupply, relayGold: selectYesNo,
        relayTungsten: selectYesNo, relayEnvironment: env, relayStructure, relayCriteria,
        relayTempMethod: relayTempMethods, snStressMode: stressModes
      },
      inputKeys(values) {
        return [
          'relayForce', 'relayRegion', 'relayVoltage', 'relayCurrent', 'relayMaxVoltage', 'relayRatedCurrent',
          'relayLoad', ...(isGeneral ? ['relaySupply'] : []),
          ...(isGeneral && values?.relayRegion === 1 ? ['relayGold'] : []),
          ...(supportsTungsten(values) ? ['relayTungsten'] : []),
          ...(values?.relayLoad === 1 ? ['relayPeakCurrent', ...(group === low ? [] : ['relayAllowedPeak'])] : []),
          'relayEnvironment', 'relayStructure', 'relayTempMethod', 'Theta_max',
          ...(isAuto ? [] : ['relayCriteria']),
          ...(useDuty ? ['snStressMode'] : []),
          ...(useDuty && values?.snStressMode === 1 ? ['snDuty', 'Theta_0', ...(multipleSeals ? ['relaySealing'] : [])] : []),
          'contactCount', 'amount'
        ];
      },
      calculate(values) {
        const inputs = {};
        const number = (key, min, max) => inputs[key] = within(values, key, min, max);
        const option = (key, options) => {
          const selected = choose(values, key, options);
          inputs[key] = selected[0];
          return selected;
        };
        const force = number('relayForce', 0);
        if (force <= minForce || force >= maxForce) throw Error('접촉력이 선택한 접점의 적용 범위를 벗어났습니다.');
        const [region] = option('relayRegion', regions);
        const maxVoltage = number('relayMaxVoltage', Number.MIN_VALUE);
        const ratedCurrent = number('relayRatedCurrent', Number.MIN_VALUE);
        const operatingVoltage = number('relayVoltage', 0, maxVoltage);
        const operatingCurrent = number('relayCurrent', 0, ratedCurrent);
        if (operatingCurrent === 0.1 || (operatingCurrent < 0.1 ? operatingVoltage === 0.5 : operatingVoltage === 13))
          throw Error('그림 1의 영역 경계에는 승인된 적용 근거가 필요합니다.');
        const actualRegion = operatingCurrent < 0.1 ? (operatingVoltage < 0.5 ? 1 : 2) : (operatingVoltage < 13 ? 3 : 4);
        if (region !== actualRegion) throw Error('입력한 전압·전류가 선택한 부하 영역에 속하지 않습니다.');
        const [load] = option('relayLoad', loadOptions(values));
        let cell;
        if (group === low) {
          cell = relayLowLoads[region][load];
        } else if (isGeneral) {
          const [supply] = option('relaySupply', relaySupply);
          const [gold] = region === 1 ? option('relayGold', selectYesNo) : [0];
          cell = relayGeneralLoads[region === 1 && gold ? 0 : region][load * 2 + supply];
        } else {
          cell = relayAutoLoads[region][load];
        }
        let pi_L = cell;
        if (Array.isArray(cell)) {
          const [tungsten] = option('relayTungsten', selectYesNo);
          pi_L = cell[tungsten];
        }
        if (load === 1) {
          const maxPeak = group === low ? operatingCurrent * 15 : number('relayAllowedPeak', Number.MIN_VALUE);
          number('relayPeakCurrent', operatingCurrent, maxPeak);
        }
        option('relayEnvironment', env);
        const [structure] = option('relayStructure', relayStructure);
        const [method] = option('relayTempMethod', relayTempMethods);
        const maxTemperature = number('Theta_max', 40);
        const rows = Array.isArray(values.operatingCycles) ? values.operatingCycles.map(row =>
          row && {...row, self: 0}) : values.operatingCycles;
        const {mean} = componentMean(rows, maxTemperature);
        inputs.operatingCycles = values.operatingCycles.map(({ambient, self, tau, power}) =>
          ({ambient, self, tau, ...(Number.isFinite(power) ? {power} : {})}));
        const pi_T = relayTemperatureFactor(mean, structure, method);
        const [, , pi_K] = isAuto ? [null, null, 1] : option('relayCriteria', relayCriteria);
        let fit = base * pi_L * pi_T * pi_K;
        const factors = [['π_L', pi_L], ['π_E', 1], ['π_T', pi_T], ['평균 주변 온도 (°C)', mean]];
        if (!isAuto) factors.push(['π_K', pi_K]);
        if (useDuty && option('snStressMode', stressModes)[0] === 1) {
          const W = number('snDuty', 0, 1);
          const theta0 = number('Theta_0', -272.999999, maxTemperature);
          const [seal] = multipleSeals ? option('relaySealing', openOrDust) : [1];
          const R = seal === 0 ? 1 : 0.2;
          const lambda0 = base * relayTemperatureFactor(theta0, structure, method);
          fit = W * fit + (1 - W) * R * lambda0;
          factors.push(['R', R], ['λ₀ (FIT)', lambda0], ['W', W]);
        }
        inputs.contactCount = count(values, 'contactCount');
        inputs.amount = count(values);
        return result(fit * inputs.contactCount * inputs.amount, inputs, base, factors);
      }
    });
  }
  return models;
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Sn29500Models;
