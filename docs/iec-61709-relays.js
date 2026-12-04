const Iec61709RelayModels = (() => {
  const models = [];
  const low = [[2,2,null],[1,8,8],[2,20,40],[8,40,null]];
  const high = [
    [1,'Without Au coating',[50,50,2,1,null,null]], [1,'With Au coating',[20,10,2,1,null,null]],
    [2,'',[20,10,10,5,10,5]], [3,'',[2,1,10,5,20,10]], [4,'',[10,2,10,5,50,20]]
  ];
  const loads = ['Resistive', 'Capacitive / incandescent', 'Inductive'];
  const fields = {
    lambda_ref: ['기준 조건의 고장률', 'FIT', 0], amount: ['소자 수', '개', 1],
    esRegion: ['전기 스트레스 영역', '', 0], esLoad: ['부하 유형', '', 0],
    esSupply: ['전원 종류', '', 0], esCoating: ['Au 코팅', '', 0],
    esPrecontact: ['선접점', '', 0], support: ['지지 구조', '', 0],
    switching: ['시간당 개폐 횟수', '회/h', .01], switchingRef: ['기준 시간당 개폐 횟수', '회/h', Number.MIN_VALUE],
    Theta_ambient: ['평균 주변 온도', '°C', -273], Theta_max: ['최대 허용 주변 온도', '°C', -273]
  };

  function add(id, relay, label, sourceTable, type) {
    const category = relay ? 'Relays' : 'Switches and push-buttons';
    const lowStress = type === 'low';
    const automotive = type === 'auto';
    const regular = type === 'high';
    const constructions = [[0, 'Plastic'], [1, 'Metal, glass, ceramic']];
    const regionOptions = (automotive ? [3,4] : [1,2,3,4]).map(n => [n,'Region ' + n]);
    function factors(values) {
      const { esRegion, esCoating } = values;
      if (lowStress) return low[esRegion - 1];
      if (automotive) return esRegion === 3 ? [1,2,2] : esRegion === 4 ? [1,2,5] : undefined;
      if (regular) return high.find(([n, coating]) => n === esRegion &&
        (n !== 1 || coating === (esCoating === 1 ? 'With Au coating' : 'Without Au coating')))?.[2];
    }
    const choices = type === 'unity' ? {} : {
      esRegion: regionOptions,
      esLoad(values) {
        const row = factors(values);
        if (!row) return [];
        return loads.flatMap((load, index) => (regular
          ? [row[index * 2], row[index * 2 + 1]].some(f => f !== null)
          : row[index] !== null) ? [[index,load]] : []);
      },
      ...(regular ? { esCoating: [[0,'Without Au coating'],[1,'With Au coating']], esSupply: [[0,'DC'],[1,'AC']] } : {}),
      ...(automotive ? { esPrecontact: [[0,'Standard'],[1,'Tungsten pre-contact']] } : {}),
      ...(relay ? { support: constructions } : {})
    };
    function inputKeys(values) {
      return ['lambda_ref', 'amount', ...(type === 'unity' ? [] : [
        'esRegion', ...(regular && values.esRegion === 1 ? ['esCoating'] : []),
        ...(values.esRegion === undefined ? [] : ['esLoad']),
        ...(regular && values.esLoad !== undefined ? ['esSupply'] : []),
        ...(automotive && values.esLoad > 0 ? ['esPrecontact'] : [])
      ]), ...(relay ? ['support','switching','switchingRef','Theta_ambient','Theta_max'] : [])];
    }

    models.push({
      id, label, category, section: sourceTable, formula: relay ? 'λ = λ_ref × π_ES × π_S × π_T × amount' :
        'λ = λ_ref × π_ES × amount',
      referenceInput: true,
      note: type === 'unity' ? '식 (35)에서 π_ES = 1을 적용합니다.' :
        '그림 2 또는 3에 따라 스트레스 영역을 선택하세요. 경계점은 제조사 또는 승인된 해석 근거를 확인하세요.',
      fields, inputKeys, choices, ...(relay ? { profileKind: 'iec-duty', operatingFields: ['ambient', 'tau'] } : {}),
      calculate(values) {
        const inputs = {};
        const keys = inputKeys(values);
        for (const key of keys) {
          const value = values[key];
          const source = choices[key];
          if (!Number.isFinite(value) || value < fields[key][2] ||
              (source && !(typeof source === 'function' ? source(values) : source).some(([option]) => option === value)))
            throw Error(fields[key][0] + ' 값을 확인하세요.');
          inputs[key] = value;
        }
        if (!Number.isSafeInteger(inputs.amount)) throw Error('소자 수는 양의 정수로 입력하세요.');
        if (type !== 'unity' && inputs.esLoad === undefined) throw Error('부하 유형을 선택하세요.');
        const piES = type === 'unity' ? 1 : automotive && inputs.esPrecontact === 1 ? 1 :
          factors(inputs)?.[regular ? inputs.esLoad * 2 + inputs.esSupply : inputs.esLoad];
        if (!Number.isFinite(piES)) throw Error('원문 표에 해당하는 전기 스트레스 조합이 없습니다.');
        let piS = 1;
        let piT = 1;
        const details = [['π_ES', piES]];
        if (relay) {
          if (inputs.Theta_ambient <= -273 || inputs.Theta_max < Math.max(40, inputs.Theta_ambient))
            throw Error('주변 온도와 기준 온도는 제조사의 허용 범위 안이어야 합니다.');
          piS = Math.max(1, inputs.switching / inputs.switchingRef);
          const z = (1 / 313 - 1 / (inputs.Theta_ambient + 273)) / 8.616e-5;
          piT = inputs.support === 0 ? Math.exp(.175 * z) : .006 * Math.exp(.646 * z) + .994;
          details.push(['π_S', piS], ['π_T', piT]);
        }
        const fit = inputs.lambda_ref * piES * piS * piT * inputs.amount;
        if (!Number.isFinite(fit)) throw Error('계산 범위를 벗어났습니다.');
        return { fit, inputs, factors: details };
      }
    });
  }
  add('relay-low-current', true, 'Low current relays', '§16 · 표 51–52, 55–56 · 식 (32)–(34)', 'low');
  add('relay-general-purpose', true, 'General purpose relays', '§16 · 표 51, 53, 55–56 · 식 (32)–(34)', 'high');
  add('relay-automotive', true, 'Automotive relays', '§16 · 표 51, 54–56 · 식 (32)–(34)', 'auto');
  add('switch-low-stress', false, 'Switches and push-buttons for light-current applications', '§17 · 표 57–58 · 식 (35)', 'low');
  add('switch-higher-load', false, 'Switches and push-buttons for higher load', '§17 · 표 57, 59 · 식 (35)', 'high');
  add('switch-dip', false, 'Dip fix switches', '§17.2.2 a) · 식 (35)', 'unity');
  add('switch-coding', false, 'Coding switches', '§17.2.2 a) · 식 (35)', 'unity');
  add('switch-foil', false, 'Foil push-buttons', '§17.2.2 a) · 식 (35)', 'unity');
  return models;
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Iec61709RelayModels;
