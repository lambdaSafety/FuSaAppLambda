const Mil217fModels = (() => {
  const models = [];
  const kBoltzmann = 8.617e-5;
  const yesNo = [[0, '아니오'], [1, '예']];
  const options = entries => entries.map(([label, factor], id) => [id, label, factor]);
  const positive = Number.MIN_VALUE;
  const militaryUnits = '10⁶ h당 고장 수';
  const factorLabel = (symbol, unit = '') => unit ? symbol + ' (' + unit + ')' : symbol;
  const environmentLabels = ['GB', 'GF', 'GM', 'NS', 'NU', 'AIC', 'AIF', 'AUC', 'AUF', 'ARW', 'SF', 'MF', 'ML', 'CL'];
  const environment = multipliers => options(environmentLabels.map((name, i) => [name, multipliers[i]]));
  const microEnvironment = environment([.5, 2, 4, 4, 6, 4, 5, 5, 8, 8, .5, 5, 12, 220]);
  const caseByEnvironment = [35, 45, 50, 45, 50, 60, 60, 75, 75, 60, 35, 50, 60, 45];
  const ceramicThermalResistance = [[11, 28], [10, 22], [10, 20], [10, 20], [null, 70]];
  const electronicsFields = {
    amount: ['동일 부품의 수량', '개', 1],
    complexity: ['복잡도 구간', '', 0],
    deviceTechnology: ['온도계수 기술 그룹', '', 0],
    procurementQuality: ['조달 품질', '', 0],
    milEnvironment: ['환경', '', 0],
    controlledEnvironment: ['온도·습도가 제어된 환경입니까?', '', 0],
    packageType: ['패키지 구조·밀봉', '', 0],
    functionalPins: ['기능 핀 수 (Np)', '개', 1],
    junctionMethod: ['접합온도 산정 방식', '', 0],
    junctionTemp: ['최악 접합 온도 T_J', '°C', -272.99],
    channelTemp: ['활성 소자 채널 평균 온도', '°C', -272.99],
    maxJunctionTemp: ['부품 정격 최고 접합 온도', '°C', -272.99],
    caseTemperatureMethod: ['케이스 온도 출처', '', 0],
    caseTemperature: ['케이스 온도 T_C', '°C', -272.99],
    thermalResistanceMethod: ['접합–케이스 열저항 출처', '', 0],
    thermalResistance: ['접합–케이스 열저항 θ_JC', '°C/W', 0],
    ceramicPackage: ['세라믹 패키지 유형', '', 0],
    dieArea: ['다이 면적', 'mil²', positive],
    appliedPower: ['최악 조건 소산 전력', 'W', 0],
    yearsProduced: ['일반 부품 유형 생산 기간 Y', '년', 0],
    screeningMaterial: ['패키지 재질', '', 0],
    screeningGroup12: ['복합 스크리닝 그룹 1/2', '', 0],
    screeningGroup3: ['번인 그룹 3', '', 0],
    screeningGroup4: ['그룹 4 · TM2020 PIND', '', 0],
    screeningGroup5: ['그룹 5 · 독립 최종 전기 시험', '', 0],
    screeningGroup6: ['그룹 6 · 내부 육안 검사', '', 0],
    screeningGroup7: ['그룹 7 · 독립 밀봉 시험', '', 0],
    screeningGroup8: ['그룹 8 · 방사선 검사', '', 0],
    screeningGroup9: ['그룹 9 · 독립 외부 육안 검사', '', 0],
    screeningGroup10: ['그룹 10 · GaAs 웨이퍼 승인', '', 0],
    screeningGroup11: ['그룹 11 · 비파괴 본드 풀 시험', '', 0],
    memorySize: ['메모리 크기 B', 'bit', 1],
    programmingCycles: ['예상 수명 중 총 프로그래밍 횟수 C', '회', 0],
    onChipEcc: ['온칩 ECC', '', 0],
    lifetimeHours: ['예상 시스템 운전 수명', 'h', positive],
    gaasApplication: ['GaAs MMIC 용도', '', 0],
    manufacturingProcess: ['제조 공정', '', 0],
    gateCount: ['CMOS 게이트 수', '개', 60001],
    cmosDieArea: ['총 scribe 다이 면적 A', 'cm²', positive],
    featureSize: ['미세 공정 크기 X_s', 'µm', positive],
    physicalPins: ['전체 패키지 핀 수 (NP)', '개', 1],
    esdMethod: ['ESD 내성 출처', '', 0],
    esdVoltage: ['부품을 고장 내는 ESD 전압 V_TH', 'V', 0],
    esdClass: ['ESD 전압 구간', '', 0]
  };
  const screeningKeys = ['screeningGroup12', ...Array.from({ length: 9 }, (_, i) => 'screeningGroup' + (i + 3))];
  const commonChoices = {
    milEnvironment: microEnvironment,
    controlledEnvironment: yesNo,
    procurementQuality: options([['Class S', .25], ['Class B', 1], ['Class B-1', 2],
      ['상용 또는 스크리닝 미상', 10], ['커스텀 스크리닝', null]]),
    screeningMaterial: options([['비플라스틱'], ['플라스틱']]),
    screeningGroup12: options([['해당 없음', 0],
      ['그룹 1 · TM1010 AND 2001 및 TM5004/5008, 1014, 2009', 50],
      ['그룹 2 · TM1010 OR 2001 및 TM5004/5008, 1014, 2009', 37]]),
    screeningGroup3: options([['해당 없음', 0], ['Class B 번인', 30], ['Class S 번인', 36]]),
    ...Object.fromEntries([11, 11, 7, 7, 7, 7, 1, 1].map((score, i) =>
      ['screeningGroup' + (i + 4), options([['미적용', 0], ['적용', score]])])),
    packageType: options([['기밀 DIP (납땜/용접), PGA 또는 SMT'], ['유리 밀봉 DIP (밀봉 방식 미상인 DIP 포함)'],
      ['50 mil 축방향 리드 플랫팩'], ['캔'], ['비기밀 DIP / PGA / SMT']]),
    junctionMethod: options([['접합 온도 직접 입력'], ['케이스 온도와 열저항으로 계산']]),
    caseTemperatureMethod: options([['실측 또는 열해석 케이스 온도'], ['환경별 기본 케이스 온도 (5-17)']]),
    thermalResistanceMethod: options([['제조사 또는 동등 부품 사양'], ['세라믹 패키지 표 (5-17)']]),
    ceramicPackage: options([['Dual-in-line'], ['Flat package'], ['Chip carrier'], ['Pin grid array'], ['Can']]),
    onChipEcc: options([['온칩 ECC 없음', 1], ['온칩 Hamming 코드', .72], ['Two-needs-one 중복 셀', .68]]),
    gaasApplication: options([['저잡음 및 저전력 (≤100 mW)', 1], ['드라이버 및 고전력 (>100 mW)', 3], ['미상', 3]]),
    manufacturingProcess: options([['QML 또는 QPL', .55], ['QML/QPL 미등재', 2]]),
    esdMethod: options([['ESD 전압 직접 입력'], ['ESD 전압 구간 선택']]),
    esdClass: options([['0–1000 V (미상 포함)', .065], ['>1000–2000 V', .053],
      ['>2000–4000 V', .044], ['>4000–16000 V', .029], ['>16000 V', .0027]])
  };
  const c2Coefficients = [[2.8e-4, 1.08], [9e-5, 1.51], [3e-5, 1.82], [3e-5, 2.01], [3.6e-4, 1.08]];
  const cmosPackages = options([
    ['기밀 DIP', 1], ['비기밀 DIP', 1.3], ['기밀 Pin Grid Array', 2.2], ['비기밀 Pin Grid Array', 2.9],
    ['기밀 Chip Carrier SMT', 4.7], ['비기밀 Chip Carrier SMT', 6.1]
  ]);

  function optionsFor(choices, key, values) {
    return typeof choices[key] === 'function' ? choices[key](values) : choices[key];
  }

  function makeModel({ inputKeys, fields = electronicsFields, choices, calculate, ...meta }) {
    const keysFor = typeof inputKeys === 'function' ? inputKeys : () => inputKeys;
    return {
      ...meta,
      fields,
      choices,
      inputKeys,
      calculate(values) {
        const inputs = {};
        for (const key of keysFor(values ?? {})) {
          const value = values?.[key];
          if (!Number.isFinite(value) || value < fields[key][2]) throw new Error(fields[key][0] + ' 값이 필요합니다.');
          const allowed = optionsFor(choices, key, inputs);
          if (allowed && !allowed.some(row => row[0] === value)) throw new Error(fields[key][0] + ' 항목을 확인하세요.');
          inputs[key] = value;
        }
        checkInteger(inputs.amount, '수량');
        const outcome = calculate(inputs);
        const fit = outcome.rate * 1000 * inputs.amount;
        if (!Number.isFinite(fit) || fit < 0) throw new Error('예측 고장률 계산 범위를 초과했습니다.');
        return { fit, inputs, baseFit: outcome.baseFit, factors: outcome.factors };
      }
    };
  }

  function checkInteger(value, label) {
    if (!Number.isSafeInteger(value)) throw new Error(label + '에는 정수를 입력하세요.');
  }

  function selectedFactor(choices, key, values) {
    return optionsFor(choices, key, values).find(row => row[0] === values[key])[2];
  }

  function arrhenius(temperature, activationEnergy, referenceKelvin) {
    return Math.exp(-activationEnergy / kBoltzmann * (1 / (temperature + 273) - 1 / referenceKelvin));
  }

  function learningFactor(years) {
    if (years >= 2) return 1;
    if (years <= .1) return 2;
    if (years === .5) return 1.8;
    if (years === 1) return 1.5;
    if (years === 1.5) return 1.2;
    return .01 * Math.exp(5.35 - .35 * years);
  }

  function makeMicrocircuits(config) {
    const { id, label, section, formula, table, tech, cmos, gaas, memory, wear, application } = config;
    const choices = {
      ...commonChoices,
      ...(table ? { complexity: options(table.map(([from, to, rate]) => [from + '–' + to, rate])) } : {}),
      ...(tech ? { deviceTechnology: options(tech) } : {}),
      ...(cmos ? { packageType: cmosPackages } : {}),
      ceramicPackage: input => {
        const index = cmos ? [0, 0, 3, 3, 2, 2][input.packageType] : [null, 0, 1, 4][input.packageType];
        const available = index == null ? [0, 2, 3] : [index];
        return commonChoices.ceramicPackage.filter(row => available.includes(row[0]));
      },
      screeningGroup12: input => input.screeningMaterial === 1
        ? commonChoices.screeningGroup12.slice(0, 1) : commonChoices.screeningGroup12
    };
    const nonHermetic = values => cmos ? [1, 3, 5].includes(values.packageType) : values.packageType === 4;
    const inputKeys = values => [
      ...(table ? ['complexity'] : []),
      ...(memory ? ['memorySize'] : []),
      ...(tech ? ['deviceTechnology'] : []),
      ...(application ? ['gaasApplication'] : []),
      ...(cmos ? ['gateCount', 'manufacturingProcess', 'cmosDieArea', 'featureSize', 'esdMethod',
        ...(values.esdMethod === 0 ? ['esdVoltage'] : values.esdMethod === 1 ? ['esdClass'] : [])] : []),
      'packageType', cmos ? 'physicalPins' : 'functionalPins', 'milEnvironment',
      ...(nonHermetic(values) && Number.isFinite(values.milEnvironment) && values.milEnvironment !== 0 ? ['controlledEnvironment'] : []),
      'procurementQuality',
      ...(values.procurementQuality === 4 ? ['screeningMaterial', ...screeningKeys.filter(key =>
        (key !== 'screeningGroup10' || gaas) &&
        (values.screeningMaterial !== 1 || !['screeningGroup4', 'screeningGroup7'].includes(key)))] : []),
      ...(!cmos ? ['yearsProduced'] : []),
      ...(gaas ? ['channelTemp'] : ['junctionMethod', ...(values.junctionMethod === 0 ? ['junctionTemp'] :
        values.junctionMethod === 1 ? [
          'caseTemperatureMethod', ...(values.caseTemperatureMethod === 0 ? ['caseTemperature'] : []),
          'thermalResistanceMethod', ...(values.thermalResistanceMethod === 0 ? ['thermalResistance'] :
            values.thermalResistanceMethod === 1 ? ['ceramicPackage', 'dieArea'] : []), 'appliedPower'
        ] : [])]),
      'maxJunctionTemp',
      ...(wear ? ['programmingCycles', 'onChipEcc', 'lifetimeHours'] : []),
      'amount'
    ];
    return makeModel({
      id, category: 'Microcircuits', label, section, formula, inputKeys, choices,
      note: '계산에 사용하는 최악 접합온도(또는 GaAs 평균 채널 온도)는 입력 조건에 맞춰 산정합니다. 환경·품질·패키지 조건을 확인하세요. ' +
        '커스텀 스크리닝은 5-16의 그룹 순서와 독립 시험 조건에 해당하는 항목만 선택합니다.',
      calculate(input) {
        if (nonHermetic(input) && input.milEnvironment !== 0 && input.controlledEnvironment !== 1) {
          throw new Error('비기밀 부품은 GB 또는 온도·습도 제어 환경에서만 계산할 수 있습니다.');
        }
        let piQ = selectedFactor(choices, 'procurementQuality', input);
        if (input.procurementQuality === 4) {
          const score = screeningKeys.reduce((sum, key) => sum + (Object.hasOwn(input, key) ? selectedFactor(choices, key, input) : 0), 0);
          if (score === 0) throw new Error('커스텀 스크리닝 시험 항목을 선택하세요.');
          piQ = 2 + 87 / score;
        }
        let tj = input.channelTemp ?? input.junctionTemp;
        if (input.junctionMethod === 1) {
          const tc = input.caseTemperatureMethod === 0 ? input.caseTemperature : caseByEnvironment[input.milEnvironment];
          const resistance = input.thermalResistanceMethod === 0 ? input.thermalResistance :
            ceramicThermalResistance[input.ceramicPackage][input.dieArea > 14400 ? 0 : 1];
          if (resistance == null) {
            throw new Error('선택한 패키지에는 적용 가능한 기본 세라믹 열저항이 없습니다. 제조사 사양을 사용하세요.');
          }
          tj = tc + resistance * input.appliedPower;
        }
        if (tj > input.maxJunctionTemp) throw new Error('입력 조건의 접합온도가 부품 정격을 초과합니다.');
        const ea = tech ? selectedFactor(choices, 'deviceTechnology', input) : config.ea;
        const piT = .1 * arrhenius(tj, ea, gaas ? 423 : 298);
        const piE = selectedFactor(choices, 'milEnvironment', input);
        const factors = [[factorLabel(gaas ? 'T_channel' : 'T_J', '°C'), tj], ['π_T', piT], ['π_E', piE], ['π_Q', piQ]];
        if (cmos) {
          checkInteger(input.gateCount, 'CMOS 게이트 수');
          checkInteger(input.physicalPins, '패키지 핀 수');
          const piMfg = selectedFactor(choices, 'manufacturingProcess', input);
          const piPackage = selectedFactor(choices, 'packageType', input);
          const piCd = input.cmosDieArea / .21 * (2 / input.featureSize) ** 2 * .64 + .36;
          const packageBase = .0022 + 1.72e-5 * input.physicalPins;
          const eos = input.esdMethod === 0 ?
            -Math.log1p(-.00057 * Math.exp(-.0002 * input.esdVoltage)) / .00876 :
            selectedFactor(choices, 'esdClass', input);
          const rate = config.dieBase * piMfg * piT * piCd + packageBase * piE * piQ * piPackage + eos;
          factors.push([factorLabel('λ_BD', militaryUnits), config.dieBase], ['π_MFG', piMfg], ['π_CD', piCd],
            [factorLabel('λ_BP', militaryUnits), packageBase], ['π_PT', piPackage], [factorLabel('λ_EOS', militaryUnits), eos]);
          return { rate, factors };
        }

        checkInteger(input.functionalPins, '기능 핀 수');
        const [coefficient, exponent] = c2Coefficients[input.packageType];
        const c2 = coefficient * input.functionalPins ** exponent;
        const piL = learningFactor(input.yearsProduced);
        const piA = application ? selectedFactor(choices, 'gaasApplication', input) : 1;
        const c1 = selectedFactor(choices, 'complexity', input);
        let cycleRate = 0;
        if (memory) {
          checkInteger(input.memorySize, '메모리 크기');
          if (input.memorySize < table[input.complexity][0] || input.memorySize > table[input.complexity][1]) {
            throw new Error('메모리 크기가 선택한 복잡도 구간과 일치하지 않습니다.');
          }
        }
        if (wear) {
          checkInteger(input.programmingCycles, '프로그래밍 횟수');
          if (input.programmingCycles > 500000) throw new Error('프로그래밍 횟수의 표 적용 한계는 500,000회입니다.');
          const textured = wear === 'textured';
          const lifetimeScale = input.lifetimeHours / 10000;
          const a1 = (textured ? texturedA1(input.programmingCycles) : 6.817e-6 * input.programmingCycles) * lifetimeScale;
          const a2 = (textured ? input.programmingCycles <= 300000 ? 0 :
            input.programmingCycles <= 400000 ? 1.1 : 2.3 : 0) * lifetimeScale;
          const size = textured ? (input.memorySize / 64000) ** .25 : (input.memorySize / 16000) ** .5;
          const b1 = size * arrhenius(tj, textured ? .12 : .15, textured ? 303 : 333);
          const b2 = textured ? size * arrhenius(tj, -.10, 303) : 0;
          const ecc = selectedFactor(choices, 'onChipEcc', input);
          cycleRate = (a1 * b1 + a2 * b2 / piQ) * ecc;
          factors.push(['A₁', a1], ['A₂', a2], ['B₁', b1], ['B₂', b2], ['π_ECC', ecc],
            [factorLabel('λ_cyc', militaryUnits), cycleRate]);
        }
        factors.push([factorLabel('C₁', militaryUnits), c1], [factorLabel('C₂', militaryUnits), c2], ['π_L', piL]);
        if (gaas) factors.push(['π_A', piA]);
        return { rate: (c1 * piT * piA + c2 * piE + cycleRate) * piQ * piL, factors };
      }
    });
  }

  // Notice 2 pp. 5-3–5-6, 5-13–5-17, and retained pp. 5-7–5-8.
  const bipolarTech = [
    ['TTL/STTL/ASTTL/CML/HTTL/FTTL/DTL/ECL', .4],
    ['BiCMOS/LSTTL/LTTL/ALSTTL', .5],
    ['IIL/ISL', .6]
  ];
  const linear = [[1, 100, .01], [101, 300, .02], [301, 1000, .04], [1001, 10000, .06]];
  const dieFormula = 'λ (FIT) = 1000 × (C₁π_T + C₂π_E) × π_Q × π_L × amount';
  const logicFamilies = [
    ['bipolar-digital', 'Bipolar Digital', [[1,100,.0025],[101,1000,.005],[1001,3000,.01],[3001,10000,.02],[10001,30000,.04],[30001,60000,.08]], bipolarTech],
    ['bipolar-linear', 'Bipolar Linear', linear, null, .65],
    ['bipolar-pla', 'Bipolar PLA/PAL', [[1,200,.01],[201,1000,.021],[1001,5000,.042]], bipolarTech],
    ['mos-digital', 'MOS Digital', [[1,100,.01],[101,1000,.02],[1001,3000,.04],[3001,10000,.08],[10001,30000,.16],[30001,60000,.29]], null, .35],
    ['mos-linear', 'MOS Linear', linear, null, .65],
    // The source omits 1,001–2,000. Do not interpolate C1 into the gap.
    ['mos-pla', 'MOS PLA/PAL', [[1,500,.00085],[501,1000,.0017],[2001,5000,.0034],[5001,20000,.0068]], null, .35],
    ['bipolar-mpu', 'Bipolar Microprocessor', [[1,8,.06],[9,16,.12],[17,32,.24]], bipolarTech],
    ['mos-mpu', 'MOS Microprocessor', [[1,8,.14],[9,16,.28],[17,32,.56]], null, .35]
  ];
  for (const [id, label, table, tech, ea] of logicFamilies) {
    const unit = id.endsWith('mpu') ? 'bit' : id.endsWith('linear') ? '트랜지스터' : '게이트';
    const model = makeMicrocircuits({ id: 'mil-' + id, label, table, tech, ea,
      section: '§5.1 · pp. 5-3, 5-13–5-17', formula: dieFormula });
    model.fields = { ...model.fields, complexity: ['복잡도 구간 (' + unit + ')', '', 0] };
    models.push(model);
  }
  const memories = [
    ['mos-rom', 'MOS ROM', [.00065,.0013,.0026,.0052]],
    ...[['prom', 'PROM'], ['uveprom', 'UVEPROM'], ['eaprom', 'EAPROM'], ['eeprom-flotox', 'EEPROM Flotox (유형 미상 포함)', 'flotox'],
      ['eeprom-textured', 'EEPROM Textured-Poly', 'textured']].map(([id, label, wear]) =>
      ['mos-' + id, 'MOS ' + label, [.00085,.0017,.0034,.0068], wear]),
    ['mos-dram', 'MOS DRAM', [.0013,.0025,.005,.010]],
    ['mos-sram', 'MOS / BiMOS SRAM', [.0078,.016,.031,.062]],
    ['bipolar-rom', 'Bipolar ROM', [.0094,.019,.038,.075]],
    ['bipolar-prom', 'Bipolar PROM', [.0094,.019,.038,.075]],
    ['bipolar-sram', 'Bipolar SRAM', [.0052,.011,.021,.042]]
  ];
  function texturedA1(cycles) {
    return [[100,.0097],[200,.014],[500,.023],[1000,.033],[3000,.061],[7000,.14],[500000,.30]]
      .find(([upper]) => cycles <= upper)[1];
  }
  for (const [id, label, c1, wear] of memories) {
    const high = [16384, 65536, 262144, 1048576];
    const table = high.map((upper, i) => [i ? high[i - 1] + 1 : 1, upper, c1[i]]);
    const model = makeMicrocircuits({ id: 'mil-' + id, label, table, ea: .6, memory: true, wear,
      section: '§5.2 · pp. 5-4–5-6, 5-13–5-17',
      formula: wear ? 'λ (FIT) = 1000 × (C₁π_T + C₂π_E + (A₁B₁ + A₂B₂/π_Q)π_ECC) × π_Q × π_L × amount' : dieFormula });
    model.fields = { ...model.fields, complexity: ['메모리 크기 구간 (bit)', '', 0] };
    models.push(model);
  }
  for (const [id, label, dieBase] of [['logic', 'VHSIC/VLSI CMOS Logic and Custom', .16],
    ['gate-memory', 'VHSIC/VLSI CMOS Gate Array and Memory', .24]]) {
    const model = makeMicrocircuits({ id: 'mil-vlsi-' + id, label, dieBase, cmos: true, ea: .35,
      section: '§5.3 · pp. 5-7, 5-13, 5-15–5-17',
      formula: 'λ (FIT) = 1000 × (λ_BDπ_MFGπ_Tπ_CD + λ_BPπ_Eπ_Qπ_PT + λ_EOS) × amount' });
    model.note = 'CMOS 60,000 게이트 초과에 적용합니다. ' + model.note;
    models.push(model);
  }
  for (const [id, label, table, ea, application] of [
    ['mmic', 'GaAs MMIC', [[1,100,4.5],[101,1000,7.2]], 1.5, true],
    ['digital', 'GaAs Digital', [[1,1000,25],[1001,10000,51]], 1.4, false]
  ]) {
    const model = makeMicrocircuits({ id: 'mil-gaas-' + id, label, table, ea, gaas: true, application,
      section: '§5.4 · pp. 5-8, 5-13–5-17',
      formula: 'λ (FIT) = 1000 × (C₁π_Tπ_A + C₂π_E) × π_Q × π_L × amount' });
    model.fields = { ...model.fields, complexity: ['복잡도 구간 (활성 소자 개수)', '', 0] };
    models.push(model);
  }

// Notice 2 pp. 6-2–6-3. Voltage-stress exemptions are per the §6.1 source table.
  const diodeFields = {
    amount: electronicsFields.amount,
    junctionTemp: electronicsFields.junctionTemp,
    maxJunctionTemp: electronicsFields.maxJunctionTemp,
    milEnvironment: electronicsFields.milEnvironment,
    procurementQuality: electronicsFields.procurementQuality,
    contactConstruction: ['접점 구조', '', 0],
    reverseVoltage: ['인가 역전압', 'V', 0],
    ratedReverseVoltage: ['정격 역전압', 'V', positive],
    junctionCount: ['직렬 스택 접합 수', '개', 1]
  };
  const diodeChoices = {
    milEnvironment: environment([1, 6, 9, 9, 19, 13, 29, 20, 43, 24, .5, 14, 32, 320]),
    procurementQuality: options([['JANTXV', .7], ['JANTX', 1], ['JAN', 2.4], ['Lower', 5.5], ['Plastic', 8]]),
    contactConstruction: options([['금속학적 접합', 1], ['금속학적 접합이 없는 접점 또는 스프링 접점', 2]])
  };
  const diodeTypes = [
    ['analog', 'General purpose analog', .0038, 3091, true],
    ['switching', 'Switching', .0010, 3091, true],
    ['fast-recovery', 'Fast recovery power rectifier', .025, 3091, true],
    ['schottky', 'Power rectifier / Schottky power diode', .0030, 3091, true],
    ['high-voltage-stack', 'Power rectifier with high-voltage stacks', .0050, 3091, true, true],
    ['suppressor', 'Transient suppressor / Varistor', .0013, 3091, false],
    ['current-regulator', 'Current regulator', .0034, 1925, false],
    ['voltage-reference', 'Voltage regulator or reference (avalanche / Zener)', .0020, 1925, false]
  ];
  for (const [id, label, base, k, reverseVoltage, stack] of diodeTypes) {
    models.push(makeModel({
      id: 'mil-diode-' + id, category: 'Diodes, low frequency', label,
      section: '§6.1 · pp. 6-2–6-3',
      formula: 'λ (FIT) = 1000 × λ_b × π_T × π_S × π_C × π_Q × π_E × ' +
        (stack ? 'junctionCount × ' : '') + 'amount',
      fields: diodeFields,
      choices: diodeChoices,
      inputKeys: ['contactConstruction', 'procurementQuality', 'milEnvironment', 'junctionTemp', 'maxJunctionTemp',
        ...(reverseVoltage ? ['reverseVoltage', 'ratedReverseVoltage'] : []),
        ...(stack ? ['junctionCount'] : []), 'amount'],
      baseFit: base * 1000,
      note: stack ? '접합당 기준 고장률입니다. 같은 조건의 접합만 하나의 스택으로 합산할 수 있습니다.' :
        '접합 온도는 부품 자료 또는 6.14로 산정한 값을 입력합니다.',
      calculate(values) {
        if (values.junctionTemp > values.maxJunctionTemp) throw new Error('접합 온도가 부품 정격을 초과합니다.');
        const piT = Math.exp(-k * (1 / (values.junctionTemp + 273) - 1 / 298));
        let piS = 1;
        if (reverseVoltage) {
          const ratio = values.reverseVoltage / values.ratedReverseVoltage;
          if (ratio > 1) throw new Error('인가 역전압이 정격을 초과합니다.');
          piS = ratio <= .3 ? .054 : ratio ** 2.43;
        }
        const piC = selectedFactor(diodeChoices, 'contactConstruction', values);
        const piQ = selectedFactor(diodeChoices, 'procurementQuality', values);
        const piE = selectedFactor(diodeChoices, 'milEnvironment', values);
        if (stack) checkInteger(values.junctionCount, '접합 수');
        return { rate: base * piT * piS * piC * piQ * piE * (values.junctionCount ?? 1), baseFit: base * 1000,
          factors: [['π_T', piT], ['π_S', piS], ['π_C', piC], ['π_Q', piQ], ['π_E', piE]] };
      }
    }));
  }

  // Notice 2 pp. 9-1–9-3. Temperature and power-stress columns belong to each style.
  const resistorFields = {
    amount: electronicsFields.amount,
    caseTemperature: electronicsFields.caseTemperature,
    maxCaseTemp: ['정격 최고 저항 케이스 온도', '°C', -272.99],
    appliedPower: ['실제 소산 전력', 'W', 0],
    ratedPower: ['정격 전력', 'W', positive],
    milEnvironment: electronicsFields.milEnvironment,
    procurementQuality: electronicsFields.procurementQuality
  };
  const resistorChoices = {
    milEnvironment: environment([1, 4, 16, 12, 42, 18, 23, 31, 43, 63, .5, 37, 87, 1728]),
    procurementQuality: options([
      ['수명시험 등급 S 확인', .03], ['수명시험 등급 R 확인', .1], ['수명시험 등급 P 확인', .3],
      ['수명시험 등급 M 확인', 1], ['Non-established reliability', 3], ['상용 또는 스크리닝 미상', 10]
    ])
  };
  const resistorStyles = [
    ['RC', '11', .0017, 1, 2], ['RCR', '39008', .0017, 1, 2],
    ['RL', '22684', .0037, 2, 1], ['RLR', '39017', .0037, 2, 1],
    ['RN (R, C or N)', '55182', .0037, 2, 1], ['RM', '55342', .0037, 2, 1],
    ['RN', '10509', .0037, 2, 1], ['RD', '11804', .0037, 0, 1],
    ['RZ', '83401', .0019, 1, 0], ['RB', '93', .0024, 2, 1], ['RBR', '39005', .0024, 2, 1],
    ['RW', '26', .0024, 2, 2], ['RWR', '39007', .0024, 2, 2],
    ['RE', '18546', .0024, 2, 2], ['RER', '39009', .0024, 2, 2], ['RTH', '23648', .0019, 0, 0],
    ['RT', '27208', .0024, 2, 1], ['RTR', '39015', .0024, 2, 1],
    ['RR', '12934', .0024, 2, 1], ['RA', '19', .0024, 1, 1], ['RK', '39002', .0024, 1, 1],
    ['RP', '22', .0024, 2, 1], ['RJ', '22097', .0037, 2, 1], ['RJR', '39035', .0037, 2, 1],
    ['RV', '94', .0037, 2, 1], ['RQ', '39023', .0037, 1, 1], ['RVC', '23285', .0037, 1, 1]
  ];
  for (const [style, spec, base, temperatureColumn, stressColumn] of resistorStyles) {
    models.push(makeModel({
      id: 'mil-resistor-' + spec, category: 'Resistors', label: style + ' / MIL-R-' + spec,
      section: '§9.1 · pp. 9-1–9-3', formula: 'λ (FIT) = 1000 × λ_b × π_T × π_P × π_S × π_Q × π_E × amount',
      fields: resistorFields,
      choices: resistorChoices,
      inputKeys: ['procurementQuality', 'milEnvironment',
        ...(temperatureColumn ? ['caseTemperature', 'maxCaseTemp'] : []),
        'appliedPower', ...(stressColumn ? ['ratedPower'] : []), 'amount'],
      baseFit: base * 1000,
      note: '수명시험 품질등급은 해당 부품 사양으로 확인된 경우에만 선택합니다.',
      calculate(values) {
        if (temperatureColumn && values.caseTemperature > values.maxCaseTemp) throw new Error('케이스 온도가 부품 정격을 초과합니다.');
        const piT = temperatureColumn ? arrhenius(values.caseTemperature, temperatureColumn === 1 ? .2 : .08, 298) : 1;
        const piP = values.appliedPower ** .39;
        let piS = 1;
        if (stressColumn) {
          const ratio = values.appliedPower / values.ratedPower;
          if (ratio > 1) throw new Error('소산 전력이 부품 정격을 초과합니다.');
          piS = stressColumn === 1 ? .71 * Math.exp(1.1 * ratio) : .54 * Math.exp(2.04 * ratio);
        }
        const piQ = selectedFactor(resistorChoices, 'procurementQuality', values);
        const piE = selectedFactor(resistorChoices, 'milEnvironment', values);
        return { rate: base * piT * piP * piS * piQ * piE, baseFit: base * 1000,
          factors: [['π_T', piT], ['π_P', piP], ['π_S', piS], ['π_Q', piQ], ['π_E', piE]] };
      }
    }));
  }


  return Object.freeze(models);
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Mil217fModels;
