const FailureRateHandbooks = (() => {
  const iec = typeof module !== 'undefined' && module.exports ? require('./iec-61709.js') : Iec61709;
  const mission = typeof module !== 'undefined' && module.exports ? require('./handbook-mission.js') : HandbookMission;
  const iecRelays = typeof module !== 'undefined' && module.exports ? require('./iec-61709-relays.js') : Iec61709RelayModels;
  const snExtra = typeof module !== 'undefined' && module.exports ? require('./sn-29500-models.js') : Sn29500Models;
  const trExtra = typeof module !== 'undefined' && module.exports ? require('./iec-62380-models.js') : Iec62380Models;
  const milExtra = typeof module !== 'undefined' && module.exports ? require('./mil-217f-models.js') : Mil217fModels;
  const snResistors = 'Resistors';
  const snInductors = 'Inductors, Transformers';
  const connections = 'Connections';
  const displays = 'Displays, solid state lamps';
  const protection = 'Protection devices';
  const energy = 'Energy devices, thermal management devices, disk drive';
  const electricalEnvironments = [
    [0, 'Computer', 10], [1, 'Telecoms – switching', 15],
    [2, 'Telecoms – transmitting, access, subscriber card', 40],
    [3, 'Telecoms – subscriber equipment', 70], [4, 'Railways, payphone', 100],
    [5, 'Civilian avionics (on board calculators)', 20], [6, 'Voltage supply, Converters', 40]
  ];
  const trModels = [
    ['lcd-small', displays, 'LCD ≤ 10 characters', 50, '§17.1 · p. 88', 0.025],
    ['crt-10', displays, 'CRT display (10 inches with control electronic)', 2500, '§17.1 · p. 88', 0.025],
    ['lcd-10', displays, 'LCD display (10 inches with control electronic)', 1900, '§17.1 · p. 88', 0.025],
    ['solid-state-lamp', displays, 'Solid state lamps', 2, '§17.2 · p. 88', 0.0027],
    ['ptc', protection, 'Thermistors (PTC)', 5, '§18.1 · p. 89', null, 1],
    ['varistor', protection, 'Varistors', 1, '§18.2 · p. 89', null, 1],
    ['fuse', protection, 'Fuses', 10, '§18.3 · p. 89', null, 0],
    ['solid-arrestor', protection, 'Arrestors – Solid state (100 A – 10/1 000 µs wave)', 100, '§18.4 · p. 89', null, 0],
    ['gas-arrestor', protection, 'Arrestors – Gas tube (≥ 5 kA – 8/20 µs wave)', 6000, '§18.4 · p. 89', null, 0],
    ['primary-cell', energy, 'Batteries: primary cells', 20, '§19.1 · p. 90'],
    ['ni-cd', energy, 'Batteries: secondary cells – Ni-Cd', 100, '§19.2 · p. 90'],
    ['li-ion', energy, 'Batteries: secondary cells – Li-Ion', 150, '§19.2 · p. 90'],
    ['cpu-fan', energy, 'Fans for integrated circuits (CPU)', 500, '§19.3 · p. 90'],
    ['ball-bearing-fan', energy, 'Ball bearing fans', 1500, '§19.3 · p. 90'],
    ['bearing-fan', energy, 'Bearing fans', 2500, '§19.3 · p. 90'],
    ['thermoelectric', energy, 'Thermo-electric cooler', 20, '§19.4 · p. 90'],
    ['disk-drive', energy, 'Long duration disk drive', 2800, '§19.5 · p. 90'],
    ['converter-low', energy, 'Converters < 10 W', 100, '§19.6 · p. 90', 0.003],
    ['converter-medium', energy, 'Converters between 10 W and 30 W', 130, '§19.6 · p. 90', 0.003]
  ].map(([id, category, label, baseFit, section, cyclingCoefficient, pi_I]) => ({
    id, category, label, baseFit, section, cyclingCoefficient, pi_I,
    formula: cyclingCoefficient ? 'λ = λ₀ × (1 + k × Σ[πₙᵢ × ΔTᵢ⁰·⁶⁸]) × amount' :
      pi_I !== undefined ? 'λ = (λ₀ + π_I × λ_EOS) × amount' : 'λ = λ₀ × amount'
  }));
  const snModels = [
    ['carbon-low', snResistors, 'Carbon film ≤ 100 kΩ', 0.3, 55],
    ['carbon-high', snResistors, 'Carbon film > 100 kΩ', 1, 55],
    ['metal-film', snResistors, 'Metal film', 0.2, 55],
    ['network-standard', snResistors, 'Networks (film circuits), Standard', 0.1, 55],
    ['network-custom', snResistors, 'Networks (film circuits), Custom design', 0.5, 55],
    ['metal-oxide', snResistors, 'Metal-oxide', 5, 85],
    ['wire-wound', snResistors, 'Wire-wound', 5, 85],
    ['variable', snResistors, 'Variable', 30, 55],
    ['emc-low', snInductors, 'Inductors for EMC applications ≤ 3 A', 1.5, 60],
    ['emc-high', snInductors, 'Inductors for EMC applications > 3 A', 3, 85],
    ['lf', snInductors, 'Low frequency inductors and transformers ≤ 25 kHz', 3, 55],
    ['hf', snInductors, 'High frequency inductors and transformers > 25 kHz', 5, 55],
    ['mains', snInductors, 'Main transformers and transformers for switched-mode power supplies', 10, 85]
  ].map(([id, category, label, baseFit, Theta_ref]) => ({
    id, category, label, baseFit, Theta_ref,
    section: 'SN 29500-4:2004-03 · Tables ' + (category === snResistors ? '2' : '3') + ', 7–8 · (4.2), (4.5)',
    temperature: category === snResistors ? [0.873, 0.16, 0.44] : [0.996, 0.06, 1.13], profileKind: 'sn-mean-duty',
    formula: 'λ = λ_ref × π_T × amount'
  }));
  const milModels = [
    ['hand-solder', 'Hand Solder, w/o Wrapping', 0.0013],
    ['hand-solder-wrap', 'Hand Solder, w/Wrapping', 0.000070],
    ['crimp', 'Crimp', 0.00026],
    ['weld', 'Weld', 0.000015],
    ['solderless-wrap', 'Solderless Wrap', 0.0000068],
    ['clip', 'Clip Termination', 0.00012],
    ['reflow', 'Reflow Solder', 0.000069],
    ['spring', 'Spring Contact', 0.17],
    ['terminal', 'Terminal Block', 0.062]
  ].map(([id, label, basePerMillion]) => ({
    id, category: connections, label, baseFit: basePerMillion * 1000, section: '§17.1 · p. 17-1',
    formula: 'λ = λ_b × π_E × amount',
    note: '도금 관통홀 및 표면 실장 어셈블리는 §16을 적용합니다.'
  }));
  const environmentCodes = ['GB', 'GF', 'GM', 'NS', 'NU', 'AIC', 'AIF', 'AUC', 'AUF', 'ARW', 'SF', 'MF', 'ML', 'CL'];
  const environments = factors => environmentCodes.flatMap((label, index) =>
    factors[index] == null ? [] : [[index, label, factors[index]]]);
  const qualities = lower => [[0, 'MIL-SPEC', 1], [1, 'Lower', lower]];
  const connectionEnvironments = environments([1, 2, 7, 4, 11, 4, 6, 6, 8, 16, .5, 9, 24, 420]);
  for (const model of milModels) model.choices = { milEnvironment: connectionEnvironments };

  function addMil(category, section, rows, options = {}) {
    for (const [id, label, basePerMillion] of rows) {
      milModels.push({ id, category, label, section, ...options,
        ...(basePerMillion == null ? {} : { baseFit: basePerMillion * 1000 }) });
    }
  }
  const acDc = [[0, 'Alternating Current', 1], [1, 'Direct Current', 3.3]];
  addMil('Meters, panel', '§18.1 · p. 18-1', [['panel-meter', 'Meter, Electrical Indicating, Panel Type, Ruggedized', .090]], {
    formula: 'λ = λ_b × π_A × π_F × π_Q × π_E × amount',
    choices: {
      milApplication: [[0, 'Direct Current', 1], [1, 'Alternating Current', 1.7]],
      milFunction: [[0, 'Ammeter', 1], [1, 'Voltmeter', 1], [2, 'Other', 2.8]],
      milQuality: [[0, 'MIL-M-10304', 1], [1, 'Lower', 3.4]],
      milEnvironment: environments([1, 4, 25, 12, 35, 28, 42, 58, 73, 60, 1.1, 60])
    }
  });
  addMil('Quartz crystals', '§19.1 · p. 19-1', [['quartz', 'Crystal Units, Quartz', null]], {
    formula: 'λ_b = 0.013 × f^0.23 (failures / 10⁶ h); λ = λ_b × π_Q × π_E × amount',
    numeric: ['frequencyMHz'], baseRate: ({ frequencyMHz }) => .013 * frequencyMHz ** .23,
    choices: { milQuality: qualities(2.1), milEnvironment: environments([1, 3, 10, 6, 16, 12, 17, 22, 28, 23, .5, 13, 32, 500]) }
  });
  addMil('Lamps', '§20.1 · p. 20-1', [
    ['aviation-lamp', 'Lamps, Incandescent, Aviation Service', null],
    ['miniature-lamp', 'Lamps, Incandescent, Miniature, Tungsten-Filament', null]
  ], {
    formula: 'λ_b = 0.074 × V_r^1.29 (failures / 10⁶ h); λ = λ_b × π_U × π_A × π_E × amount',
    profileKind: 'mil-lamp-duty', operatingFields: ['tau', 'lampOn'],
    numeric: ['U_rat', 'milUtilization'], baseRate: ({ U_rat }) => .074 * U_rat ** 1.29,
    choices: { milApplication: acDc, milEnvironment: environments([1, 2, 3, 3, 4, 4, 4, 5, 6, 5, .7, 4, 6, 27]) }
  });
  addMil('Electronic filters, non-tunable', '§21.1 · p. 21-1', [
    ['15733-ceramic', 'MIL-F-15733, Ceramic-Ferrite Construction', .022],
    ['15733-lc', 'MIL-F-15733, Discrete LC Components', .12],
    ['18327-lc', 'MIL-F-18327, Discrete LC Components (Composition 1)', .12],
    ['18327-crystal', 'MIL-F-18327, Discrete LC and Crystal Components (Composition 2)', .27]
  ], {
    formula: 'λ = λ_b × π_Q × π_E × amount',
    choices: { milQuality: qualities(2.9), milEnvironment: environments([1, 2, 6, 4, 9, 7, 9, 11, 13, 11, .8, 7, 15, 120]) }
  });
  addMil('Fuses', '§22.1 · p. 22-1', [
    ['fuse-w-f-1726', 'W-F-1726', .010], ['fuse-w-f-1814', 'W-F-1814', .010],
    ['fuse-mil-f-5372', 'MIL-F-5372', .010], ['fuse-mil-f-23419', 'MIL-F-23419', .010],
    ['fuse-mil-f-15160', 'MIL-F-15160', .010]
  ], { formula: 'λ = λ_b × π_E × amount',
    choices: { milEnvironment: environments([1, 2, 8, 5, 11, 9, 12, 15, 18, 16, .9, 10, 21, 230]) } });
  const misc = 'Miscellaneous parts';
  addMil(misc, '§23.1 · p. 23-1', [
    ['vibrator-60', 'Vibrators (MIL-V-95), 60-cycle', 15],
    ['vibrator-120', 'Vibrators (MIL-V-95), 120-cycle', 20],
    ['vibrator-400', 'Vibrators (MIL-V-95), 400-cycle', 40],
    ['neon', 'Neon Lamps', .20], ['single-fiber-connector', 'Single Fiber Optic Connectors', .10],
    ['variable-microwave', 'Variable Elements (Tuned Stubs & Cavities)', .10]
  ], { formula: 'λ = λ_b × amount' });
  addMil(misc, '§23.1 · p. 23-1', [['single-fiber-cable', 'Fiber Optic Cables (Single Fiber Types Only)', .10]], {
    formula: 'λ = λ_b × fiberKm × amount', numeric: ['fiberKm']
  });
  addMil(misc, '§23.1 · pp. 23-1–23-2', [
    ['isolators-low', 'Isolators & Circulators (≤ 100 W)', .10],
    ['isolators-high', 'Isolators & Circulators (> 100 W)', .20],
    ['phase-shifter', 'Phase Shifter (Latching)', .10]
  ], { formula: 'λ = λ_b × π_E × amount',
    choices: { milEnvironment: environments([1, 2, 8, 5, 12, 5, 8, 7, 11, 17, .5, 9, 24, 450]) } });
  addMil(misc, '§23.1 · pp. 23-1–23-2', [
    ['dummy-low', 'Dummy Loads < 100 W', .010], ['dummy-medium', 'Dummy Loads 100 W to ≤ 1000 W', .030],
    ['dummy-high', 'Dummy Loads > 1000 W', .10]
  ], { formula: 'λ = λ_b × π_E × amount',
    choices: { milEnvironment: environments([1, 2, 10, 5, 17, 6, 8, 14, 22, 25, .5, 14, 36, 660]) } });
  const fields = { ...iec.fields, pi_E: ['환경 계수', '무차원', Number.MIN_VALUE],
    electricalEnvironment: ['전기 환경', '', 0],
    milEnvironment: ['사용 환경', '', 0], milQuality: ['품질 등급', '', 0],
    milApplication: ['전원 방식', '', 0], milFunction: ['계기 기능', '', 0],
    frequencyMHz: ['발진 주파수', 'MHz', Number.MIN_VALUE],
    milUtilization: ['장비 가동 시간 대비 점등 시간 비율', '', 0],
    milEquipmentDuty: ['전체 달력 시간 대비 장비 가동 비율', '0–1', Number.MIN_VALUE],
    fiberKm: ['단일 광섬유 길이', 'km', Number.MIN_VALUE] };

  function tableCatalog(label, models, inputKeys, factor) {
    const categories = [...new Set(models.map(model => model.category))].map(label => ({ label }));
    return {
      label, models, categories, fields, inputKeys,
      calculate(id, values) {
        const model = models.find(entry => entry.id === id);
        if (!model) throw Error('계산 모델을 선택하세요.');
        const inputs = {};
        const keys = inputKeys(model, values);
        let mean;
        if (model.profileKind === 'sn-mean-duty' && Array.isArray(values?.operatingCycles)) {
          const profile = mission.snMeanTemperature(values.operatingCycles, values.Theta_max);
          inputs.operatingCycles = profile.operatingCycles;
          mean = profile.mean;
        }
        if (model.profileKind === 'mil-lamp-duty' && Array.isArray(values?.operatingCycles)) {
          Object.assign(inputs, mission.lampDuty(values.operatingCycles, values.milEquipmentDuty));
        }
        // Preserve previously saved connections that used a manually entered factor.
        if (model.category === connections && values?.milEnvironment === undefined && values?.pi_E !== undefined)
          keys[keys.indexOf('milEnvironment')] = 'pi_E';
        for (const key of keys) {
          const value = values?.[key];
          if (!Number.isFinite(value) || value < fields[key][2]) throw Error(fields[key][0] + ' 값을 확인하세요.');
          inputs[key] = value;
        }
        if (model.cyclingCoefficient) {
          if (!Array.isArray(values?.thermalCycles) || !values.thermalCycles.length)
            throw Error('열 사이클 조건을 한 행 이상 입력하세요.');
          inputs.thermalCycles = values.thermalCycles.map(row => {
            const { annualCycles, deltaT } = row ?? {};
            if (!Number.isFinite(annualCycles) || annualCycles < 0 || !Number.isFinite(deltaT) || deltaT < 0)
              throw Error('연간 사이클 수와 온도 진폭은 0 이상이어야 합니다.');
            return { annualCycles, deltaT };
          });
        }
        if (!Number.isSafeInteger(inputs.amount)) throw Error('소자 수는 양의 정수로 입력하세요.');
        const factors = factor(model, mean === undefined ? inputs : { ...inputs, Theta_ambient: mean, deltaTheta: 0 });
        if (mean !== undefined) factors.factors = [['평균 운전 소자 온도 (°C)', mean]];
        const baseFit = factors.baseFit ?? model.baseFit;
        const fit = (baseFit * factors.multiplier + (factors.addition ?? 0)) * inputs.amount;
        if (!Number.isFinite(fit) || !Number.isFinite(factors.multiplier) || factors.multiplier <= 0)
          throw Error('계산 범위를 벗어났습니다.');
        return { ...factors, fit, inputs };
      }
    };
  }

  const sn = tableCatalog('SN 29500', snModels, (_model, values) => [
    ...(Array.isArray(values?.operatingCycles) ? [] : ['Theta_ambient', 'deltaTheta']), 'Theta_max', 'amount'],
    (model, { Theta_ambient, deltaTheta, Theta_max }) => {
      const Theta_op = Theta_ambient + deltaTheta;
      if (Theta_ambient <= -273 || Math.max(Theta_op, model.Theta_ref) > Theta_max)
        throw Error('운전 온도와 기준 온도가 소자의 허용 범위에 있어야 합니다.');
      const [A, Ea1, Ea2] = model.temperature;
      const thermal = theta => {
        const z = 11605 * (1 / 313 - 1 / (theta + 273));
        return A * Math.exp(Ea1 * z) + (1 - A) * Math.exp(Ea2 * z);
      };
      const pi_T = thermal(Theta_op) / thermal(model.Theta_ref);
      return { Theta_op, pi_T, multiplier: pi_T };
    });
  const mil = tableCatalog('MIL-HDBK-217F Notice 2', milModels,
    (model, values) => [...Object.keys(model.choices ?? {}), ...(model.numeric ?? []).map(key =>
      key === 'milUtilization' && Array.isArray(values?.operatingCycles) ? 'milEquipmentDuty' : key), 'amount'],
    (model, inputs) => {
      const factors = [];
      let multiplier = inputs.pi_E ?? inputs.fiberKm ?? 1;
      for (const [key, options] of Object.entries(model.choices ?? {})) {
        if (key === 'milEnvironment' && inputs.pi_E !== undefined) continue;
        const option = options.find(([id]) => id === inputs[key]);
        if (!option) throw Error(fields[key][0] + ' 표에 포함된 값을 선택하세요.');
        factors.push([fields[key][0] + ' 계수', option[2]]);
        multiplier *= option[2];
      }
      if (inputs.milUtilization !== undefined || inputs.utilization !== undefined) {
        const ratio = inputs.utilization ?? inputs.milUtilization;
        if (ratio > 1 || inputs.U_rat <= 0) throw Error('점등 비율은 0–1, 정격 전압은 양수로 입력하세요.');
        const pi_U = ratio < .10 ? .10 : ratio <= .90 ? .72 : 1;
        multiplier *= pi_U;
        factors.push(['가동 시간 대비 점등 비율', ratio], ['π_U', pi_U]);
      }
      return { multiplier, factors, ...(model.baseRate ? { baseFit: model.baseRate(inputs) * 1000 } : {}) };
    });
  const tr = tableCatalog('IEC/TR 62380:2004', trModels,
    model => model.pi_I ? ['electricalEnvironment', 'amount'] : ['amount'],
    (model, inputs) => {
      if (model.cyclingCoefficient) {
        const cyclingSum = inputs.thermalCycles.reduce((sum, { annualCycles, deltaT }) => {
          const pi_n = annualCycles <= 8760 ? annualCycles ** 0.76 : 1.7 * annualCycles ** 0.60;
          return sum + pi_n * deltaT ** 0.68;
        }, 0);
        return { multiplier: 1 + model.cyclingCoefficient * cyclingSum, cyclingSum };
      }
      if (model.pi_I) {
        const environment = electricalEnvironments.find(([id]) => id === inputs.electricalEnvironment);
        if (!environment) throw Error('표에 포함된 전기 환경을 선택하세요.');
        const [, , eosFit] = environment;
        return { multiplier: 1, addition: model.pi_I * eosFit, eosFit };
      }
      return { multiplier: 1 };
    });
  tr.electricalEnvironments = electricalEnvironments;

  const iecCatalog = {
    ...iec, label: 'IEC 61709:2017',
    models: iec.models.map(model => model.temperature ? { ...model, profileKind: 'iec-duty' } : model),
    fields: { ...iec.fields, nominalCycle: ['정상 스트레스 행 번호', '행', 1],
      rho: ['휴면 고장률 / 정상 고장률', '0–1', 0] },
    inputKeys(model, values) {
      const keys = iec.inputKeys(model);
      return model.profileKind === 'iec-duty' && Array.isArray(values?.operatingCycles)
        ? [...keys.filter(key => !['Theta_ambient', 'deltaTheta'].includes(key)), 'nominalCycle', 'rho'] : keys;
    },
    calculate(id, values) {
      const model = this.models.find(entry => entry.id === id);
      if (model?.profileKind === 'iec-duty' && Array.isArray(values?.operatingCycles))
        return mission.calculateIecDuty(iec, model, values);
      return iec.calculate(id, values);
    }
  };

  function extend(catalog, extraModels) {
    const extra = new Map(extraModels.map(model => [model.id, model]));
    const categories = new Map(catalog.categories.map(category => [category.label, category]));
    for (const model of extraModels) if (!categories.has(model.category)) categories.set(model.category, { label: model.category });
    return {
      ...catalog,
      categories: [...categories.values()],
      models: [...catalog.models.filter(model => !extra.has(model.id)), ...extraModels],
      fieldsFor: model => ({ ...catalog.fields, ...model.fields }),
      inputKeys(model, values) {
        const keys = typeof model.inputKeys === 'function' ? model.inputKeys(values ?? {}) :
          model.inputKeys ?? catalog.inputKeys(model, values);
        return extra.has(model.id) && model.profileKind === 'iec-duty' && Array.isArray(values?.operatingCycles)
          ? [...keys.filter(key => !['Theta_ambient', 'deltaTheta'].includes(key)), 'nominalCycle', 'rho'] : keys;
      },
      calculate(id, values) {
        const model = extra.get(id);
        if (!model) return catalog.calculate(id, values);
        if (model.profileKind === 'iec-duty' && Array.isArray(values?.operatingCycles))
          return mission.calculateIecDuty({ calculate: (_id, inputs) => model.calculate(inputs) }, model, values);
        return model.calculate(values ?? {});
      }
    };
  }

  return Object.freeze({
    'IEC 61709:2017': extend(iecCatalog, iecRelays),
    'SN 29500': extend(sn, snExtra),
    'IEC/TR 62380:2004': extend(tr, trExtra),
    'MIL-HDBK-217F Notice 2': extend(mil, milExtra)
  });
})();

if (typeof module !== 'undefined' && module.exports) module.exports = FailureRateHandbooks;
