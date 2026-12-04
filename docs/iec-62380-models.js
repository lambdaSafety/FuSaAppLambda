const Iec62380Models = (() => {
  const models = [];
  const pos = Number.MIN_VALUE;
  const fields = {
    amount: ['동일 부품 수', '개', 1],
    power: ['작동 소비전력 P', 'W', 0], ratedPower: ['정격전력', 'W', pos],
    resistorCount: ['저항 배열의 저항 수 N', '개', 2],
    voltage: ['인가 전압', 'V', 0], resistance: ['전위차계 저항 R_P', 'Ω', pos],
    loadResistance: ['부하 저항 R_L', 'Ω', pos], rotations: ['연간 축 회전 수', '회/년', 0],
    lossPower: ['부품 손실전력', 'W', 0], surface: ['방열 면적', 'dm²', pos],
    trPopulation: ['선택한 회로의 게이트·트랜지스터·비트·프로그래밍 단위 수', '개', 1],
    trManufactured: ['제조 연도 L', '년', 1], trMaxJunction: ['데이터시트 허용 최대 접합온도', '°C', -272.999999],
    trSupplyClassVoltage: ['해당 회로의 전압 분류 기준 V', 'V', 0],
    trMmicPower: ['MMIC 전력 분류 기준', 'W', 0],
    trSubstrate: ['기판 재질', '', 0], trPackageMethod: ['패키지 고장률 결정 방법', '', 0],
    trPackageOption: ['패키지 유형 및 치수 구간', '', 0],
    trPackageMaterial: ['패키지 재질', '', 0],
    trPins: ['패키지 핀 수 S', '개', 2], trPitch: ['핀 피치', 'mm', pos],
    trWidth: ['패키지 폭', 'mm', pos], trLength: ['패키지 길이', 'mm', pos],
    trDiagonal: ['실장 영역 대각선 D', 'mm', pos],
    trResistanceMethod: ['접합온도 계산 경로', '', 0],
    trThermalR: ['제조사 열저항', '°C/W', pos],
    trThermalPackage: ['열저항 추정용 패키지', '', 0],
    trCooling: ['냉각 계수 K 산정법', '', 0], trAirflow: ['풍속', 'm/s', 0],
    trPowerMethod: ['방열 전력 산정 방법', '', 0],
    trSupplyVoltage: ['전원 전압 V_cc', 'V', pos], trFrequency: ['작동 주파수 f', 'MHz', 0],
    trCpd: ['기능당 등가 정전용량 C_pd', 'pF', 0], trCl: ['출력당 부하 용량 C_L', 'pF', 0],
    trFunctions: ['기능 수', '개', 0], trOutputs: ['출력 핀 수', '개', 0], trInputs: ['입력 핀 수', '개', 0],
    trSpecifiedCurrent: ['규정 소비전류 I_s', 'A', 0],
    trSpecifiedFrequency: ['규정 주파수 f_s', 'MHz', pos],
    trMaxCurrent: ['최대 연속전류 I_cc', 'A', 0], trStandbyCurrent: ['대기 전류', 'A', 0],
    trPeakPower: ['최악 조건 소비전력 P_p', 'W', 0], trActivePercent: ['작동 비율 d', '%', 0],
    trInterface: ['외부 인터페이스 여부', '', 0], trEnvironment: ['과전기 스트레스 환경', '', 0],
    trLcaCountBasis: ['LCA 수량 입력 기준', '', 0],
    coating: ['결합 접촉면 도금', '', 0], activeContacts: ['활성 접점 수', '개', 1],
    contactCurrent: ['접촉 전류', 'A', 0], nominalCurrent: ['정격 접촉 전류', 'A', pos],
    boardArea: ['보드·기판 표면적 S', 'cm²', pos], boardLayers: ['층 수 L', '개', 1],
    boardHoles: ['관통 구멍 및 비아 수 N_t', '개', 0], trackWidth: ['주요 패턴 폭', '', 0],
    trackMethod: ['패턴 수 산정 방법', '', 0], trackCount: ['패턴 수 N_p', '개', 0],
    componentConnections: ['실장 부품의 총 연결 수', '개', 0],
    smdFit: ['표면 장착 부품 고장률 합', 'FIT', 0], throughFit: ['관통 실장 부품 고장률 합', 'FIT', 0],
    manualSolders: ['수동 납땜 접속 수', '개', 0], insulationTransfers: ['절연 변위 접속 수', '개', 0],
    crimps: ['압착 접속 수', '개', 0], wraps: ['랩 접속 수', '개', 0], pressFits: ['압입 접속 수', '개', 0],
    hybridTopology: ['하이브리드 외부 접속 방식', '', 0],
    hybridSpan: ['패키지 대각선 또는 최장 핀 간 거리', 'mm', pos],
    mountingExpansion: ['장착 기판 열팽창계수', 'ppm/°C', 0],
    hybridExpansion: ['하이브리드 기판 열팽창계수', 'ppm/°C', 0],
    crossovers: ['크로스오버 수', '개', 0], depositedCaps: ['증착 커패시터 수', '개', 0],
    thickLoose: ['후막 저항 수 · 공차 >5%', '개', 0], thickMedium: ['후막 저항 수 · 공차 1–5%', '개', 0],
    thickTight: ['후막 저항 수 · 공차 <1%', '개', 0], thinLoose: ['박막 저항 수 · 공차 >5%', '개', 0],
    thinMedium: ['박막 저항 수 · 공차 1–5%', '개', 0], thinTight: ['박막 저항 수 · 공차 <1%', '개', 0]
  };
  const commonNote = '운전 시간 비중과 열 사이클은 별도 계열입니다. ΔT는 이 부품에 적용할 실제 열 사이클 진폭으로 입력하세요.';
  const copyFields = keys => Object.fromEntries(keys.map(key => [key, fields[key]]));
  function inputValues(keys, raw) {
    const inputs = {};
    for (const key of keys) {
      const value = raw?.[key];
      const [label, , min] = fields[key];
      if (!Number.isFinite(value) || value < min) throw Error(label + ' 값을 확인하세요.');
      inputs[key] = value;
    }
    if (!Number.isSafeInteger(inputs.amount)) throw Error('부품 수는 양의 정수여야 합니다.');
    return inputs;
  }

  function dutyProfile(raw, inputs, requireTemperature = true) {
    if (!Array.isArray(raw?.operatingCycles) || !raw.operatingCycles.length)
      throw Error('운전 구간을 한 행 이상 입력하세요.');
    inputs.operatingCycles = raw.operatingCycles.map(row => {
      const { ambient, self = 0, tau, power } = row ?? {};
      if (!Number.isFinite(tau) || tau < 0 || tau > 1 ||
          (requireTemperature && (!Number.isFinite(ambient) || ambient <= -273)) ||
          !Number.isFinite(self) || self < 0 ||
          (power !== undefined && (!Number.isFinite(power) || power < 0)))
        throw Error('운전 구간의 온도, 발열, 전력 및 시간 비율을 확인하세요.');
      return { ...(requireTemperature ? { ambient } : {}), tau, ...(power === undefined ? {} : { power }) };
    });
    const on = inputs.operatingCycles.reduce((sum, row) => sum + row.tau, 0);
    if (on > 1 + 1e-12) throw Error('운전 시간 비율의 합은 1 이하여야 합니다.');
    return Math.min(1, on);
  }

  function cyclingProfile(raw, inputs) {
    if (!Array.isArray(raw?.thermalCycles) || !raw.thermalCycles.length)
      throw Error('열 사이클 조건을 한 행 이상 입력하세요.');
    inputs.thermalCycles = raw.thermalCycles.map(row => {
      const { annualCycles, deltaT } = row ?? {};
      if (!Number.isFinite(annualCycles) || annualCycles < 0 || !Number.isFinite(deltaT) || deltaT < 0)
        throw Error('연간 사이클 수와 온도 진폭은 0 이상이어야 합니다.');
      return { annualCycles, deltaT };
    });
    return inputs.thermalCycles.reduce((sum, { annualCycles, deltaT }) => {
      const nFactor = annualCycles <= 8760 ? annualCycles ** .76 : 1.7 * annualCycles ** .60;
      return sum + nFactor * deltaT ** .68;
    }, 0);
  }

  function result(fit, inputs, factors, baseFit) {
    if (!Number.isFinite(fit) || fit < 0) throw Error('고장률 계산 범위를 벗어났습니다.');
    return { fit, inputs, factors, baseFit };
  }

  function weightedTemperature(inputs, temperature) {
    return inputs.operatingCycles.reduce((sum, cycle) => {
      if (cycle.tau === 0) return sum;
      const theta = temperature(cycle);
      return sum + cycle.tau * Math.exp(1740 * (1 / 303 - 1 / (273 + theta)));
    }, 0);
  }

  // Printed pp. 65–72: rate, dissipation coefficient, and derating endpoints.
  const resistors = [
    ['rs', '11.1', 'High stability (rs)', .1, 85, 70, 155],
    ['rc', '11.1', 'General purpose (rc)', .1, 85, 70, 155],
    ['minimelf', '11.1', 'Minimelf', .1, 85, 70, 155],
    ['carbon-130', '11.2', 'Hot molded carbon composition · 130 °C', .5, 60, 70, 130],
    ['carbon-150', '11.2', 'Hot molded carbon composition · 150 °C', .5, 80, 70, 150],
    ['film-high', '11.3', 'Fixed high dissipation film', .4, 130, 70, 200],
    ['wire-low', '11.4', 'Low dissipation wirewound', .3, 30, 125, 155],
    ['wire-high', '11.5', 'High dissipation wirewound', .4, 130, 70, 200],
    ['smd-125', '11.6', 'Low dissipation SMD · 125 °C', .01, 55, 70, 125],
    ['smd-155', '11.6', 'Low dissipation SMD · 155 °C', .01, 85, 70, 155],
    ['array-125', '11.6', 'Low dissipation SMD array · 125 °C', .01, 55, 70, 125, true],
    ['array-155', '11.6', 'Low dissipation SMD array · 155 °C', .01, 85, 70, 155, true],
    ['pot-125', '11.7', 'Non-wirewound cermet potentiometer · 125 °C', .3, 55, 70, 125],
    ['pot-155', '11.7', 'Non-wirewound cermet potentiometer · 155 °C', .3, 70, 85, 155]
  ];
  for (const [id, clause, label, baseFit, heat, knee, maximum, array] of resistors) {
    const pot = clause === '11.7';
    const cycleCoefficient = pot ? .0012 : clause === '11.6' ? .0033 : .0014;
    const inputKeys = ['amount', 'ratedPower', ...(pot ? ['voltage', 'resistance', 'loadResistance', 'rotations'] : ['power']),
      ...(array ? ['resistorCount'] : [])];
    models.push({
      id: 'tr-res-' + id, label, category: 'Resistors and potentiometers', section: '§' + clause, baseFit,
      profileKind: 'tr-duty', profileNote: commonNote,
      formula: 'λ = λ₀ × [Σ(π_t,i τ_i)' + (pot ? ' × π_Y' : array ? ' × √N' : '') +
        ' + ' + cycleCoefficient + ' × Σ(π_n,i ΔT_i^0.68)] × amount, Στ + τ_off = 1',
      fields: copyFields(inputKeys), inputKeys,
      calculate(raw) {
        const inputs = inputValues(inputKeys, raw);
        const on = dutyProfile(raw, inputs);
        const cycling = cyclingProfile(raw, inputs);
        if (array && !Number.isSafeInteger(inputs.resistorCount)) throw Error('저항 개수는 정수여야 합니다.');
        const loadRatio = pot ? inputs.resistance / inputs.loadResistance : 0;
        const loadFactor = 1 + .5 * (loadRatio ** 2 / 4 + loadRatio);
        const power = pot ? inputs.voltage ** 2 / inputs.resistance * loadFactor : inputs.power;
        const stress = power / inputs.ratedPower;
        const weighted = weightedTemperature(inputs, ({ ambient }) => {
          const limit = ambient <= knee ? 1 : (maximum - ambient) / (maximum - knee);
          if (limit < 0 || stress > limit + 1e-12) throw Error('부품의 허용 온도 또는 전력 감쇄 한도를 초과했습니다.');
          return ambient + heat * stress;
        });
        const multiplier = pot ? inputs.rotations <= 10 ? .2 : 1 : array ? Math.sqrt(inputs.resistorCount) : 1;
        return result(baseFit * (weighted * multiplier + cycleCoefficient * cycling) * inputs.amount, inputs,
          [['τ_on', on], ['Σπ_t τ', weighted], ['작동구간 보정 계수', multiplier], ['열 사이클 합', cycling]], baseFit);
      }
    });
  }

  const substrate = [[0, 'Epoxy glass FR4 / G-10', 16], [1, 'PTFE glass', 20],
    [2, 'Flexible polyimide–aramid', 6.5], [3, 'Cu/Invar/Cu 20/60/20', 5.4]];
  const materials = [[0, 'Epoxy', 21.5], [1, 'Alumina', 6.5], [2, 'Kovar', 5]];
  const coolingOptions = [[0, '풍속으로 계산'], [1, 'Natural convection', 1.4], [2, 'Slightly assisted', 1.2],
    [3, 'Fan-assisted', 1], [4, 'Forced cooling', .7]];
  const environments = [[0, 'Computer', 10], [1, 'Telecoms – switching', 15],
    [2, 'Telecoms – transmitting, access, subscriber cards', 40], [3, 'Telecoms – subscriber equipment', 70],
    [4, 'Railways, payphone', 100], [5, 'Civilian avionics', 20], [6, 'Voltage supply, converters', 40]];

  // Table 17a. Rows carry package material, pin range, base and exponent, optional compatible Table 12 row.
  const table17a = [
    ['SO / SOP · 1.27 mm pitch · width 3.8–7.5 mm', 0, 4, 40, .012, 1.65],
    ['Power SO · 1.27 mm pitch', 0, 4, 40, .012, 1.65],
    ['SOJ · 1.27 mm pitch · width 10.16 mm', 0, 28, 44, .023, 1.5, 3],
    ['VSOP · 0.76 mm pitch · width 10.16 mm', 0, 40, 56, .011, 1.47],
    ['SSOP · 0.65 mm pitch · width 10.16 mm', 0, 8, 56, .013, 1.35],
    ['TSSOP · 0.65 mm pitch · width 4.1–6.1 mm', 0, 8, 38, .011, 1.4],
    ['TSOP I · 0.55 mm pitch · length 11.8 mm', 0, 18, 32, .54, .4, 4],
    ['TSOP I · 0.5 mm pitch · length 18.4 mm', 0, 18, 32, 1, .36, 4],
    ['TSOP II · 0.8 mm pitch', 0, 28, 54, .04, 1.2, 4],
    ['TSOP II · 0.65 mm pitch', 0, 34, 60, .042, 1.1, 4],
    ['TSOP II · 0.5 mm pitch', 0, 34, 60, .075, .9, 4],
    ['TSOP II · 0.4 mm pitch', 0, 34, 60, .13, .7, 4],
    ['PLCC · 1.27 mm pitch', 0, 20, 84, .021, 1.57, 2],
    ['CLCC · 1.27 mm pitch', 1, 20, 84, .021, 1.57],
    ['MQUAD · PLCC footprint, 1.27 mm pitch', 2, 20, 84, .021, 1.57]
  ];
  for (const [packageLabel, material, table12Index] of [
    ['PQFP/TQFP', 0, 6], ['ED QUAD/Power QUAD', 0, null], ['CQFP/CERQUAD', 1, null], ['MQFP/MQUAD', 2, null]
  ]) {
    for (const [body, low, high, rate] of [
      ['5×5', 32, 40, 1.3], ['10×10', 40, 60, 4.1], ['14×14', 60, 68, 7.2], ['14×20', 68, 110, 10.2],
      ['28×28', 110, 225, 23], ['32×32', 225, 280, 29], ['40×40', 280, 304, 42]
    ]) table17a.push([packageLabel + ' · ' + body + ' mm', material, low, high, rate, 0, table12Index]);
  }
  for (const [packageLabel, material, table12Index] of [['PBGA', 0, 7], ['CBGA', 1, null]]) {
    for (const [body, low, high, rate] of [
      ['13.5×15', 64, 80, 11.4], ['17.4×19', 80, 160, 16.6], ['23×23', 160, 280, 26.6], ['35×35', 280, 400, 51.3]
    ]) table17a.push([packageLabel + ' · ' + body + ' mm', material, low, high, rate, 0, table12Index]);
  }
  table17a.push(['SBGA · 42.5×42.5 mm', 0, 580, 580, 71, 0, 7], ['SBGA · 27×27 mm', 0, 672, 672, 33, 0, 7],
    ['PDIL', 0, 8, 64, 9, null, 1], ['CDIL/CERDIP', 1, 8, 64, 9, null, 0],
    ['PPGA', 0, 40, 160, 9, null], ['CPGA', 1, 40, 160, 9, null, 5]);

  // Table 17b: topology controls both dimension fields and coefficient.
  const geometry = [
    [0, 'Two rows · SO/SOP/SOJ/VSOP/SSOP/TSSOP/TSOP', .024, ['trPins', 'trPitch', 'trWidth'], [0]],
    [1, 'Peripheral · PLCC/CLCC/MQUAD/PQFP/TQFP/CQFP/MQFP', .048, ['trPins', 'trPitch', 'trWidth'], [0, 1, 2]],
    [2, 'Matrix · PBGA/CBGA/SBGA/µBGA/CSP', .073, ['trLength', 'trWidth'], [0, 1]],
    [3, 'Bare die with epoxy drop · COB', .048, ['trDiagonal'], [0]]
  ];
  const table12 = [
    ['DIL ceramic', S => 10 + 1520 / (S + 3), .23, .23, .66],
    ['DIL plastic', S => 10 + 1520 / (S + 3), .33, .23, .66],
    ['PLCC plastic', S => 15 + 1600 / (S + 3), .28, .28, .72, S => 10 + 1600 / (S + 3)],
    ['SOJ/SOL plastic', S => 15 + 1760 / (S + 3), .28, .28, .72, S => 10 + 1760 / (S + 3)],
    ['TSOP plastic', S => 20 + 2500 / (S + 3), .4, .4, .6],
    ['PGA ceramic', S => 10 + 1440 / (S + 3), .33, .33, .66],
    ['QFP plastic', S => 27 + 2260 / (S + 3), .4, .4, .6],
    ['BGA plastic', S => 6.6 + 1.1e6 / S ** 2, .4, .4, .6]
  ];
  const estimationChoices = raw => {
    if (raw.trPackageMethod === 0) {
      const i = table17a[raw.trPackageOption]?.[6];
      return i == null ? [] : [[i, table12[i][0]]];
    }
    if (raw.trPackageMethod !== 1 || raw.trPackageMaterial !== 0) return [];
    const candidates = [[3, 4], [2, 6], [7], []][raw.trPackageOption] ?? [];
    return candidates.map(i => [i, table12[i][0]]);
  };
  const resistances = [[0, '제조사 R_ja'], [1, '제조사 R_jc'], [2, '표 12 기반 R_ja'], [3, '표 12 기반 R_jc']];
  const powerOptions = [[0, '실제 평균 방열 전력'], [1, '운전 구간마다 입력한 방열 전력'],
    [2, 'CMOS 디지털 (메모리와 74ACT 제외) · C_pd'], [3, 'CMOS 디지털 (메모리와 74ACT 제외) · I_s / f_s'],
    [4, 'CMOS 74ACT 디지털'], [5, 'Bipolar/GaAs/NMOS 디지털'], [6, '대기 모드가 있는 회로']];
  const powerKeys = {
    0: ['power'], 1: [],
    2: ['trSupplyVoltage', 'trFrequency', 'trCpd', 'trCl', 'trFunctions', 'trOutputs'],
    3: ['trSupplyVoltage', 'trFrequency', 'trSpecifiedCurrent', 'trSpecifiedFrequency', 'trCl', 'trOutputs'],
    4: ['trSupplyVoltage', 'trFrequency', 'trCpd', 'trCl', 'trFunctions', 'trOutputs', 'trInputs'],
    5: ['trSupplyVoltage', 'trMaxCurrent'],
    6: ['trSupplyVoltage', 'trStandbyCurrent', 'trPeakPower', 'trActivePercent']
  };
  const packageOptionLookup = raw => raw.trPackageMethod === 0 ? table17a.map(([label, material, low, high], i) =>
    [i, label + ' · ' + materials[material][1] + ' · S=' + (low === high ? low : low + '–' + high)]) :
    raw.trPackageMethod === 1 ? geometry.map(([id, label]) => [id, label]) : [];
  const materialLookup = raw => geometry[raw.trPackageOption] ? materials.filter(([id]) =>
    geometry[raw.trPackageOption][4].includes(id)) : [];
  function packageFit(inputs) {
    if (inputs.trPackageMethod === 0) {
      const [, material, min, max, base, exponent] = table17a[inputs.trPackageOption];
      if (inputs.trPins < min || inputs.trPins > max) throw Error('핀 수가 표 17a의 선택 패키지 구간을 벗어납니다.');
      return { rate: exponent === null ? base + .09 * inputs.trPins : base * inputs.trPins ** exponent, material };
    }
    const [, , coefficient] = geometry[inputs.trPackageOption];
    let diagonal = inputs.trDiagonal;
    if (inputs.trPackageOption <= 1) {
      const sides = inputs.trPackageOption === 0 ? 2 : 4;
      if (inputs.trPins < sides || inputs.trPins % sides !== 0)
        throw Error('핀 수는 선택한 접속 구조의 측면 수로 나누어져야 합니다.');
      diagonal = Math.hypot((inputs.trPins / sides - 1) * inputs.trPitch, inputs.trWidth);
    } else if (inputs.trPackageOption === 2) {
      diagonal = Math.hypot(inputs.trLength, inputs.trWidth);
    }
    return { rate: coefficient * diagonal ** 1.68, material: inputs.trPackageMaterial, diagonal };
  }

  function powerEstimate(inputs, row) {
    const { trPowerMethod: method, trSupplyVoltage: volts, trFrequency: frequency, trCpd: cpd,
       trCl: load, trOutputs: outputs, trFunctions: functions } = inputs;
    if (method === 0) return inputs.power;
    if (method === 1) {
      if (row.power === undefined) throw Error('구간별 방열 전력을 모두 입력하세요.');
      return row.power;
    }
    if (method === 6) {
      const fraction = inputs.trActivePercent / 100;
      if (fraction > 1) throw Error('작동 비율은 100% 이하여야 합니다.');
      return inputs.trPeakPower * fraction + volts * inputs.trStandbyCurrent * (1 - fraction);
    }
    let maximum;
    if (method === 5) maximum = volts * inputs.trMaxCurrent;
    else if (method === 3) maximum = volts * inputs.trSpecifiedCurrent * frequency / inputs.trSpecifiedFrequency +
      volts ** 2 * load * outputs * 1e-6;
    else maximum = volts ** 2 * frequency * (cpd * functions + load * outputs) * 1e-6 +
      (method === 4 ? .0016 * volts * inputs.trInputs : 0);
    return maximum * (maximum + 3.5) / (3 * maximum + 5);
  }

  // Printed p. 73: device-specific base FIT and thermal dissipation from power per surface.
  for (const [id, label, baseFit] of [
    ['fixed', 'Low current inductor · fixed', .2], ['variable', 'Low current inductor · variable', .4],
    ['power', 'Power inductor (50 Hz, chopping or filtering)', .6],
    ['signal-transformer', 'Signal transformer', 1.5], ['power-transformer', 'Power transformer', 3]
  ]) {
    const inputKeys = ['amount', 'lossPower', 'surface'];
    models.push({
      id: 'tr-ind-' + id, label, category: 'Inductors and transformers', section: '§12 · p. 73', baseFit,
      profileKind: 'tr-duty', profileNote: commonNote +
        (id.includes('transformer') ? ' 변압기의 미확정 On/Off 진폭은 추정하지 말고 산정 근거가 있는 진폭만 사용하세요.' : ''),
      formula: 'λ = λ₀ × [Σ(π_t,i τ_i) + 0.007 × Σ(π_n,i ΔT_i^0.68)] × amount, t_R = t_A + 8.2 P_loss/A_rad',
      fields: copyFields(inputKeys), inputKeys,
      calculate(raw) {
        const inputs = inputValues(inputKeys, raw);
        const on = dutyProfile(raw, inputs);
        const cycling = cyclingProfile(raw, inputs);
        const rise = 8.2 * inputs.lossPower / inputs.surface;
        const weighted = weightedTemperature(inputs, ({ ambient }) => ambient + rise);
        return result(baseFit * (weighted + .007 * cycling) * inputs.amount, inputs,
          [['τ_on', on], ['자체 발열 Δt_R', rise], ['Σπ_t τ', weighted], ['열 사이클 합', cycling]], baseFit);
      }
    });
  }

  // Printed p. 74: these device rates use operating time but no temperature stress factor.
  for (const [id, label, baseFit] of [
    ['fixed', 'Microwave passive · fixed', 2], ['variable', 'Microwave passive · variable', 4],
    ['ferrite', 'Microwave passive · ferrite', 4], ['resonators', 'Quartz or ceramic resonators/filters', 5],
    ['xo', 'Oscillators · XO or PXO', 10], ['vcxo', 'Oscillators · VCXO or TCXO', 15],
    ['ocxo', 'Oscillators · OCXO', 30], ['saw', 'Acoustic wave filters', 15]
  ]) {
    const inputKeys = ['amount'];
    models.push({
      id: 'tr-passive-' + id, label, category: 'Microwave passive and piezoelectric components', section: '§13 · p. 74',
      baseFit, profileKind: 'tr-duty', profileNote: commonNote, operatingFields: ['tau'],
      formula: 'λ = λ₀ × [τ_on + 0.003 × Σ(π_n,i ΔT_i^0.68)] × amount, τ_on + τ_off = 1',
      fields: copyFields(inputKeys), inputKeys,
      calculate(raw) {
        const inputs = inputValues(inputKeys, raw);
        const on = dutyProfile(raw, inputs, false);
        const cycling = cyclingProfile(raw, inputs);
        return result(baseFit * (on + .003 * cycling) * inputs.amount, inputs,
          [['τ_on', on], ['열 사이클 합', cycling]], baseFit);
      }
    });
  }

  // Table 16 retains the subtype-specific count conversion, λ1, λ2 and temperature family.
  const icTable = [
    ["MOS standard","Digital circuits, Micros, DSP","4 × gates",0.0000034,1.7,"MOS"],
    ["MOS standard","Linear circuits","Actual transistor count",0.01,4.2,"MOS"],
    ["MOS standard","Digital / linear circuits","Actual transistor count",0.00027,20,"MOS"],
    ["MOS standard","ROM","1 × bits",1.7e-7,8.8,"MOS"],
    ["MOS standard","DRAM / VideoRAM / AudioRAM","1 × bits",1e-7,5.6,"MOS"],
    ["MOS standard","High speed SRAM / FIFO","4 × bits",1.7e-7,8.8,"MOS"],
    ["MOS standard","Low consumption SRAM","6 × bits",1.7e-7,8.8,"MOS"],
    ["MOS standard","Double access SRAM","8 × bits",1.7e-7,8.8,"MOS"],
    ["MOS standard","EPROM / UVPROM / REPROM","1 × programmable points",2.6e-7,34,"MOS"],
    ["MOS standard","OTP","1 × programmable points",2.6e-7,34,"MOS"],
    ["MOS standard","FLASH","1 × programmable points",2.6e-7,34,"MOS"],
    ["MOS standard","EEPROM / flash EEPROM","2 × programmable points",6.5e-7,16,"MOS"],
    ["MOS ASIC","Standard Cell / Full Custom","4 × gates",0.000012,10,"MOS"],
    ["MOS ASIC","Gate Arrays","4 × gates",0.00002,10,"MOS"],
    ["MOS ASIC","LCA (RAM based)","40 × gates or 4000 × macrocells",0.00004,8.8,"MOS"],
    ["MOS ASIC","PLD (GAL, PAL)","3 × grid points",0.0012,16,"MOS"],
    ["MOS ASIC","CPLD (EPLD, MAX, FLEX, FPGA)","100 × macrocells",0.00002,34,"MOS"],
    ["Bipolar","Digital circuits","3 × gates",0.0006,1.7,"Bipolar"],
    ["Bipolar","Linear circuits (FET, others)","Actual transistor count",0.022,3.3,"Bipolar"],
    ["Bipolar","MMIC","Actual transistor count",1,3.3,"Bipolar"],
    ["Bipolar","Linear / Digital circuits, low voltage < 30 V","Actual transistor count",0.0027,20,"Bipolar"],
    ["Bipolar","Linear / Digital circuits, high voltage ≥ 30 V","Actual transistor count",0.027,20,"Bipolar"],
    ["Bipolar","SRAM","2.5 × bits",0.0003,1.7,"Bipolar"],
    ["Bipolar","PROM","1.2 × programmable points",0.00015,32,"Bipolar"],
    ["Bipolar","PLD (PAL)","1.6 × grid points",0.00015,32,"Bipolar"],
    ["Bipolar","Gate arrays","3 × gates",0.001,10,"Bipolar"],
    ["BiCMOS","Digital circuits","4 × gates",0.000001,1.7,"BiCMOS 분기"],
    ["BiCMOS","Linear / digital circuits, low voltage < 6 V","Actual transistor count",0.00027,20,"BiCMOS 저전압"],
    ["BiCMOS","Linear / digital circuits, high voltage ≥ 6 V / Smart Power","Actual transistor count",0.0027,20,"BiCMOS 고전압"],
    ["BiCMOS","SRAM","4 × bits",6.8e-7,8.8,"BiCMOS 분기"],
    ["BiCMOS","Gate arrays","4 × gates",0.000064,10,"BiCMOS 분기"],
    ["GaAs","Digital normally on only","5 × gates",2.5,25,"GaAs Numerical"],
    ["GaAs","Digital normally off and normally on","3 × gates",0.00045,16,"GaAs Numerical"],
    ["GaAs","MMIC low noise or low power < 100 mW","Actual transistor count",2,20,"GaAs MMIC"],
    ["GaAs","MMIC power > 100 mW","Actual transistor count",4,40,"GaAs MMIC"]
  ];
  const icPowerChoices = (row, index) => powerOptions.filter(([id]) => {
    if (id < 2) return true;
    const [, label, basis, , , technology] = row;
    if (id <= 4) return index === 0 || technology === 'BiCMOS 저전압' && /Digital|digital/.test(label);
    if (id === 5) return (technology === 'Bipolar' || technology === 'GaAs Numerical') && /Digital|digital/.test(label);
    return /bits|programmable|SRAM|RAM|CPLD|LCA/i.test(label + ' ' + basis);
  });
  function choose(choices, value) {
    return choices.find(option => option[0] === value);
  }
  for (const [index, row] of icTable.entries()) {
    const [family, label, countBasis, lambda1, lambda2, technology] = row;
    // The source does not assign a low/high-temperature factor to these BiCMOS rows.
    if (technology === 'BiCMOS 분기') continue;
    const referenceKelvin = family === 'GaAs' ? 373 : 328;
    const A = ['Bipolar', 'BiCMOS 고전압', 'GaAs MMIC'].includes(technology) ? 4640 : 3480;
    const icFields = {
      ...fields,
      trPopulation: [countBasis === 'Actual transistor count' ? '실제 트랜지스터 수' :
        countBasis.includes('or') ? '선택한 LCA 단위 수' : '부품 정보 수량 · ' + countBasis, '개', 1]
    };
    const choices = {
      trLcaCountBasis: [[0, '게이트 수 × 40'], [1, '매크로셀 수 × 4,000']],
      trSubstrate: substrate, trPackageMethod: [[0, '표 17a · 핀 수와 패키지'], [1, '표 17b · 표면 실장 대각선']],
      trPackageOption: packageOptionLookup,
      trPackageMaterial: materialLookup,
      trResistanceMethod: raw => estimationChoices(raw).length ? resistances : resistances.slice(0, 2),
      trThermalPackage: estimationChoices, trCooling: coolingOptions,
      trPowerMethod: icPowerChoices(row, index),
      trInterface: [[0, '내부 회로 · π_I=0'], [1, '외부 인터페이스 · π_I=1']],
      trEnvironment: environments
    };
    const classifiedVoltage = [20, 21, 27, 28].includes(index);
    const classifiedPower = index >= 33;
    const inputKeys = (raw = {}) => {
      const keys = ['amount', ...(index === 14 ? ['trLcaCountBasis'] : []), 'trPopulation', 'trManufactured',
        ...(classifiedVoltage ? ['trSupplyClassVoltage'] : []), ...(classifiedPower ? ['trMmicPower'] : []),
        'trSubstrate', 'trPackageMethod'];
      if (raw.trPackageMethod !== undefined) keys.push('trPackageOption');
      if (raw.trPackageOption !== undefined) {
        if (raw.trPackageMethod === 0) keys.push('trPins');
        else if (raw.trPackageMethod === 1) {
          keys.push('trPackageMaterial', ...(geometry[raw.trPackageOption]?.[3] ?? []));
        }
        keys.push('trResistanceMethod');
      }
      if ([0, 1].includes(raw.trResistanceMethod)) keys.push('trThermalR');
      if ([2, 3].includes(raw.trResistanceMethod)) {
        if (!keys.includes('trPins')) keys.push('trPins');
        keys.push('trThermalPackage');
        if (raw.trResistanceMethod === 2) {
          keys.push('trCooling');
          if (raw.trCooling === 0) keys.push('trAirflow');
        }
      }
      keys.push('trMaxJunction', 'trPowerMethod', ...(powerKeys[raw.trPowerMethod] ?? []), 'trInterface');
      if (raw.trInterface === 1) keys.push('trEnvironment');
      return keys;
    };
    const operatingBasis = inputs => [1, 3].includes(inputs.trResistanceMethod) ? 'case' : 'ambient';
    models.push({
      id: 'tr-ic-' + String(index + 1).padStart(2, '0'), category: 'Integrated circuits', label: family + ' / ' + label,
      section: '§7.2–7.3 · pp. 27–35, Tables 12–17b', profileKind: 'tr-duty', operatingBasis,
      operatingFields: values => values.trPowerMethod === 1 ? ['ambient', 'tau', 'power'] : ['ambient', 'tau'],
      clearOnChoice: {
        trPackageMethod: ['trPackageOption', 'trPackageMaterial', 'trPins', 'trPitch', 'trWidth', 'trLength',
          'trDiagonal', 'trResistanceMethod', 'trThermalPackage', 'trThermalR', 'trCooling', 'trAirflow'],
        trPackageOption: ['trPackageMaterial', 'trPins', 'trPitch', 'trWidth', 'trLength', 'trDiagonal',
          'trResistanceMethod', 'trThermalPackage', 'trThermalR', 'trCooling', 'trAirflow'],
        trPackageMaterial: ['trResistanceMethod', 'trThermalPackage', 'trThermalR', 'trCooling', 'trAirflow'],
        trResistanceMethod: ['trThermalPackage', 'trThermalR', 'trCooling', 'trAirflow'],
        trCooling: ['trAirflow'], trInterface: ['trEnvironment']
      },
      profileNote: commonNote + ' 구간 온도는 R_ja 선택 시 부품 주변 온도, R_jc 선택 시 케이스 온도입니다. On/Off 진폭은 해당 단계의 PCB/외기와 접합 자기발열을 반영해 입력하세요.',
      formula: 'λ = [(λ₁ N exp(−0.35(Y−1998))+λ₂) Σ(π_t,i τ_i) + 0.00275 π_α λ₃ Σ(π_n,i ΔT_i^0.68) + π_I λ_EOS] × amount',
      fields: icFields, inputKeys, choices,
      calculate(raw) {
        const required = inputKeys(raw);
        const inputs = inputValues(required, raw);
        // Initial input state reveals fewer keys. It must never be treated as a complete branch by the engine.
        for (const key of ['trPackageOption', 'trResistanceMethod'])
          if (!required.includes(key)) throw Error(icFields[key][0] + '을 선택하세요.');
        for (const [key, definition] of Object.entries(choices)) {
          if (!required.includes(key)) continue;
          const options = typeof definition === 'function' ? definition(inputs) : definition;
          if (!choose(options, inputs[key])) throw Error(icFields[key][0] + '에 적용 가능한 항목을 선택하세요.');
        }
        for (const key of ['trPopulation', 'trManufactured', 'trPins', 'trFunctions', 'trOutputs', 'trInputs'])
          if (key in inputs && !Number.isSafeInteger(inputs[key])) throw Error(icFields[key][0] + '은 정수여야 합니다.');
        if (classifiedVoltage) {
          const boundary = family === 'Bipolar' ? 30 : 6;
          const low = index === 20 || index === 27;
          if ((inputs.trSupplyClassVoltage < boundary) !== low) throw Error('전압이 선택한 회로 분류에 해당하지 않습니다.');
        }
        if (classifiedPower && (index === 33 ? inputs.trMmicPower >= .1 : inputs.trMmicPower <= .1))
          throw Error('전력이 선택한 MMIC 유형의 적용 범위를 벗어났습니다.');

        const on = dutyProfile(raw, inputs);
        const cycles = cyclingProfile(raw, inputs);
        const pkg = packageFit(inputs);
        const expansion = .06 * Math.abs(substrate[inputs.trSubstrate][2] - materials[pkg.material][2]) ** 1.68;
        let resistance = inputs.trThermalR;
        if (inputs.trResistanceMethod >= 2) {
          const [, scale, jc, ja, airflowCoefficient, ambientScale = scale] = table12[inputs.trThermalPackage];
          if (inputs.trResistanceMethod === 3) resistance = jc * scale(inputs.trPins);
          else {
            const speed = inputs.trAirflow;
            const K = inputs.trCooling === 0 ? (.59 * speed + 1.11) / (speed + .7) : coolingOptions[inputs.trCooling][2];
            resistance = (ja + airflowCoefficient * K) * ambientScale(inputs.trPins);
          }
        }
        let populationMultiplier = Number.parseFloat(countBasis) || 1;
        if (index === 14) populationMultiplier = inputs.trLcaCountBasis === 0 ? 40 : 4000;
        const N = inputs.trPopulation * populationMultiplier;
        const weighted = inputs.operatingCycles.reduce((sum, phase) => {
          if (!phase.tau) return sum;
          const junction = phase.ambient + powerEstimate(inputs, phase) * resistance;
          if (junction > inputs.trMaxJunction) throw Error('운전 구간의 접합온도가 데이터시트 허용 범위를 초과합니다.');
          return sum + phase.tau * Math.exp(A * (1 / referenceKelvin - 1 / (273 + junction)));
        }, 0);
        const base = lambda1 * N * Math.exp(-.35 * (inputs.trManufactured - 1998)) + lambda2;
        const dieThermal = base * weighted;
        const packageRate = .00275 * expansion * cycles * pkg.rate;
        const eos = inputs.trInterface === 1 ? environments[inputs.trEnvironment][2] : 0;
        return result((dieThermal + packageRate + eos) * inputs.amount, inputs, [
          ['N, 등가 트랜지스터 수', N], ['λ₁ (FIT)', lambda1], ['λ₂ (FIT)', lambda2], ['λ₃ (FIT)', pkg.rate],
          ['접합온도 모델 A (K)', A], ['접합온도 모델 T_ref (K)', referenceKelvin],
          ['열저항 (°C/W)', resistance], ['τ_on', on], ['Σπ_t τ', weighted], ['π_α', expansion],
          ['열 사이클 합', cycles], ['다이 온도 항 (FIT)', dieThermal], ['패키지 항 (FIT)', packageRate], ['EOS 항 (FIT)', eos]
        ], base);
      }
    });
  }

  // Printed p. 87: rate per mated pair, with contact-type, current-ratio and cycling corrections.
  const coating = [[0, 'Gold / gold', 1], [1, 'Silver / silver', 2], [2, 'Tin / tin', 3]];
  for (const [id, label, baseFit] of [
    ['circular', 'Circular / rectangular mated connectors', .5], ['coax', 'Coaxial mated connectors', .7],
    ['pcb', 'Printed circuit board mated connectors', 1], ['socket', 'Sockets', 1]
  ]) {
    const coax = id === 'coax';
    const options = id === 'pcb' ? [...coating, [3, 'Others · edge card connector', 8]] : coating;
    const inputKeys = ['amount', 'coating', ...(coax ? [] : ['activeContacts']), 'contactCurrent', 'nominalCurrent'];
    models.push({
      id: 'tr-connector-' + id, label, category: 'Connectors and sockets', section: '§16 · p. 87', baseFit,
      profileKind: 'tr-duty', profileNote: commonNote +
        ' 동작 시간으로 가중한 주변 온도를 부품의 대표 온도로 사용합니다. 부품이 허용하는 결합 횟수 내에서 적용하세요.',
      formula: 'λ = λ₀ × π_t × π_C × π_M × π_i × [1 + 0.0027 × Σ(π_n,i ΔT_i^0.68)] × amount',
      fields: copyFields(inputKeys), inputKeys, choices: { coating: options },
      calculate(raw) {
        const inputs = inputValues(inputKeys, raw);
        const on = dutyProfile(raw, inputs);
        if (!(on > 0)) throw Error('커넥터 대표 온도를 산정하려면 작동 시간이 있는 구간이 필요합니다.');
        const cycles = cyclingProfile(raw, inputs);
        const contactMaterial = choose(options, inputs.coating);
        if (!contactMaterial) throw Error('선택한 연결 유형에 적용 가능한 도금을 고르세요.');
        if (!coax && !Number.isSafeInteger(inputs.activeContacts)) throw Error('활성 접점 수는 양의 정수여야 합니다.');
        if (inputs.contactCurrent > inputs.nominalCurrent) throw Error('접촉 전류가 정격 접촉 전류를 초과했습니다.');
        const averageAmbient = inputs.operatingCycles.reduce((sum, cycle) => sum + cycle.ambient * cycle.tau, 0) / on;
        const pi_t = Math.exp(1740 * (1 / 303 - 1 / (273 + averageAmbient)));
        const pi_C = coax ? 1 : Math.sqrt(inputs.activeContacts);
        const pi_i = inputs.contactCurrent / inputs.nominalCurrent <= .5 ? 1 : 2;
        const pi_M = contactMaterial[2];
        const fit = baseFit * pi_t * pi_C * pi_M * pi_i * (1 + .0027 * cycles) * inputs.amount;
        return result(fit, inputs, [['대표 주변 온도 (°C)', averageAmbient], ['π_t', pi_t], ['π_C', pi_C],
          ['π_i', pi_i], ['π_M', pi_M], ['열 사이클 합', cycles]], baseFit);
      }
    });
  }

  // Printed pp. 25–26: assembled board and hybrid models have separate assembly and substrate terms.
  const traceWidths = [[0, '0.56 mm', 1], [1, '0.35 mm', 2], [2, '0.23 mm', 3],
    [3, '0.15 mm', 4], [4, '0.10 mm', 5], [5, '0.08 mm', 6]];
  const trackMethods = [[0, '실제 패턴 수'], [1, '부품 총 연결 수 ÷ 2']];
  const hybridTopologies = [[0, 'Single in line', 1], [1, 'Double in line', 2], [2, 'Peripheral', 4]];
  for (const hybrid of [false, true]) {
    const jointKeys = ['manualSolders', 'insulationTransfers', 'crimps', 'wraps', 'pressFits'];
    const filmKeys = ['thickLoose', 'thickMedium', 'thickTight', 'thinLoose', 'thinMedium', 'thinTight'];
    const choices = {
      trackWidth: traceWidths, trackMethod: trackMethods,
      ...(hybrid ? { hybridTopology: hybridTopologies } : {})
    };
    const inputKeys = (raw = {}) => ['amount', 'boardArea', 'boardLayers', 'boardHoles', 'trackWidth', 'trackMethod',
      ...(raw.trackMethod === undefined ? [] : [raw.trackMethod === 0 ? 'trackCount' : 'componentConnections']), 'smdFit',
      ...(hybrid ? ['hybridTopology', 'hybridSpan', 'mountingExpansion', 'hybridExpansion', 'crossovers', ...filmKeys, 'depositedCaps']
        : ['throughFit', ...jointKeys])];
    models.push({
      id: hybrid ? 'tr-hybrid' : 'tr-equipped-pcb', label: hybrid ? 'Hybrid circuit' : 'Equipped PCB',
      category: 'Equipped printed circuit boards and hybrid circuits', section: hybrid ? '§6.2 · p. 26' : '§6.1 · p. 25',
      profileKind: 'tr-duty', profileNote: commonNote + ' 부품 고장률 합은 각 부품의 스트레스 보정을 포함한 FIT를 입력하세요.',
      fields, inputKeys, choices,
      formula: hybrid ?
        'λ = [Σλ_s + λ_package + (λ_substrate + λ_deposited)(1+0.0027 C_cycle)] × amount' :
        'λ = [Σλ_s + Σλ_f + (Σλ_d + λ_board)(1+0.003 C_cycle)] × amount',
      calculate(raw) {
        const inputs = inputValues(inputKeys(raw), raw);
        for (const [key, options] of Object.entries(choices))
          if (!choose(options, inputs[key])) throw Error(fields[key][0] + '을 선택하세요.');
        for (const key of ['boardLayers', 'boardHoles', 'trackCount', 'componentConnections', 'crossovers',
          'depositedCaps', ...jointKeys, ...filmKeys])
          if (key in inputs && !Number.isSafeInteger(inputs[key])) throw Error(fields[key][0] + '은 정수여야 합니다.');
        const on = dutyProfile(raw, inputs);
        if (!(on > 0)) throw Error('대표 기판 온도를 산정하려면 작동 시간이 있는 구간이 필요합니다.');
        const cycles = cyclingProfile(raw, inputs);
        const ambient = inputs.operatingCycles.reduce((sum, phase) => sum + phase.ambient * phase.tau, 0) / on;
        const pi_t = Math.exp(1740 * (1 / 303 - 1 / (273 + ambient)));
        const pi_C = inputs.boardLayers <= 2 ? 1 : .7 * Math.sqrt(inputs.boardLayers);
        const pi_L = traceWidths[inputs.trackWidth][2];
        const traces = inputs.trackCount ?? inputs.componentConnections / 2;
        const holes = inputs.boardHoles * Math.sqrt(1 + inputs.boardHoles / inputs.boardArea);
        const tracks = traces * (1 + .1 * Math.sqrt(inputs.boardArea)) * pi_L / 3;
        const thermal = 1 + (hybrid ? .0027 : .003) * cycles;
        let partAndConnect;
        let boardOrSubstrate;
        if (hybrid) {
          const pi_p = hybridTopologies[inputs.hybridTopology][2];
          const packageRate = .023 * Math.abs(inputs.mountingExpansion - inputs.hybridExpansion) ** 1.68 *
            .0027 * cycles * .2 * pi_p * inputs.hybridSpan ** 1.57;
          const thickFilm = inputs.thickLoose + 1.5 * inputs.thickMedium + 2 * inputs.thickTight;
          const thinFilm = inputs.thinLoose + 1.5 * inputs.thinMedium + 2 * inputs.thinTight;
          const interconnect = .005 * pi_t * pi_C * (holes + tracks + .8 * inputs.crossovers);
          const deposits = pi_t * (.01 * thickFilm + .04 * thinFilm + .1 * inputs.depositedCaps);
          partAndConnect = inputs.smdFit + packageRate;
          boardOrSubstrate = (interconnect + deposits) * thermal;
        } else {
          const contacts = .5 * inputs.manualSolders + .5 * inputs.insulationTransfers +
            .3 * inputs.crimps + .006 * inputs.wraps + .01 * inputs.pressFits;
          partAndConnect = inputs.smdFit + inputs.throughFit + contacts * thermal;
          boardOrSubstrate = .005 * pi_t * pi_C * (holes + tracks) * thermal;
        }
        return result((partAndConnect + boardOrSubstrate) * inputs.amount, inputs, [
          ['N_p', traces], ['π_t', pi_t], ['π_C', pi_C], ['π_L', pi_L], ['C_cycle', cycles],
          ['A · 부품 및 접속 (FIT)', partAndConnect], ['B · 기판 (FIT)', boardOrSubstrate]
        ]);
      }
    });
  }

  return Object.freeze(models);
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Iec62380Models;
