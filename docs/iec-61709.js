const Iec61709 = (() => {
  const models = [];
  const categories = [
    ['Integrated semiconductor circuits', '§6 · Tables 5–15',
      ['Memory', 'Microprocessors and peripherals, microcontrollers and signal processors',
        'Digital logic families and bus interfaces, bus driver and receiver circuits', 'Analog ICs',
        'Application-specific ICs (ASICs)']],
    ['Discrete semiconductors', '§7 · Tables 16–24',
      ['Specialized and custom-made power semiconductors'],
      '특수·맞춤형 전력 반도체의 기준 조건은 제조사에 확인해야 합니다 (표 19).'],
    ['Optoelectronic components', '§8 · Tables 25–35',
      ['Optoelectronic semiconductor signal receivers', 'LEDs, IREDs, laser diodes and transmitter components',
        'Optocouplers and light barriers', 'Passive optical components', 'Transceiver, transponder and optical sub-equipment']],
    ['Capacitors', '§9 · Tables 36–40'],
    ['Resistors and resistor networks', '§10 · Tables 41–43'],
    ['Inductors, transformers and coils', '§11 · Tables 44–46'],
    ['Microwave devices', '§12 · Table 47',
      ['Microwave elements', 'Coaxial and wave guides', 'Load', 'Attenuator fixed', 'Attenuator variable',
        'Directional couplers', 'Fixed stubs', 'Cavities', 'Tuned stubs', 'Tuned cavities',
        'Ferrite device (transmitter)', 'Ferrite device (receiver)', 'Filter', 'Isolator', 'Circulator',
        'Splitter/combiner', 'Synthesizer'],
      '§12.2에는 온도·전기 스트레스 환산 모델이 제시되어 있지 않습니다.'],
    ['Other passive components', '§13 · Table 48',
      ['Varistors', 'PTC thermistors', 'NTC thermistors', 'Surge arresters', 'Ceramic resonators',
        'Filters', 'Surface wave filters (SAW)', 'Surface wave oscillators (SAW-oscillators)',
        'Voltage controlled oscillators (VCO)', 'Piezoelectric components (transducers and sensors)',
        'Crystals', 'Crystal oscillators', 'Feed-through capacitors', 'Feed-through filters', 'Fuses'],
      '§13.2에는 온도·전기 스트레스 환산 모델이 제시되어 있지 않습니다.'],
    ['Electrical connections', '§14 · Table 49',
      ['Solder (manual, machine)', 'Wire bond for hybrid circuits (Al, Au)', 'Wire-wrap', 'Crimp (manual, machine)',
        'Termi-point', 'Press in', 'Insulation displacement', 'Screw', 'Clamp (elastic force)'],
      '§14.2에는 온도·전기 스트레스 환산 모델이 제시되어 있지 않습니다.'],
    ['Connectors and sockets', '§15 · Table 50',
      ['Plug-in contacts that should be inserted without electrical load',
        'Plug-in contacts that are intended to be inserted under electrical load', 'Coaxial plugs'],
      '§15.2에는 온도·전기 스트레스 환산 모델이 제시되어 있지 않습니다.'],
    ['Relays', '§16 · Tables 51–56', ['Low duty relays', 'General purpose relays', 'Automotive relays']],
    ['Switches and push-buttons', '§17 · Tables 57–59',
      ['Dip fix and encoding switches', 'Foil push-buttons', 'Switches and push-buttons for light-current applications',
        'Switches and push-buttons for higher load']],
    ['Signal and pilot lamps', '§18 · Tables 60–61'],
    ['Printed circuit boards (PCB)', '§19', [],
      '§19는 PCB 고장을 기계 납땜 접속부의 고장률에 포함하도록 안내합니다.'],
    ['Hybrid circuits', '§20', [],
      '§20은 하이브리드 회로를 조립체로 다룹니다. 내부 소자는 해당 부품 분류에서 선택할 수 있습니다.']
  ].map(([label, source, types = [], note]) => ({ label, source, types, note }));
  function add(category, section, temperature, rows) {
    for (const [id, label, Theta_ref, voltage, override] of rows) {
      models.push({ id, label, category, section, Theta_ref, voltage,
        temperature: override ?? temperature });
    }
  }

  // §7: Table 20 voltage constants and Table 22 temperature constants.
  const transistorVoltage = [0.5, 8, 1.4];
  const junctionTemperature = [0.9, 0.3, 0.7];
  const diodeTemperature = [1, 0.4, null];
  function addDiscrete(table, labelPrefix, equation, temperature, voltage, rows) {
    for (const [id, label, Theta_ref] of rows) {
      models.push({ id, label: labelPrefix + ' / ' + label, category: 'Discrete semiconductors',
        section: '§7 · Tables ' + table + ', 20–24', Theta_ref, temperature, voltage, equation,
        junction: true });
    }
  }
  addDiscrete(16, 'Transistors common, low frequency', 13, junctionTemperature, transistorVoltage, [
    ['bipolar-universal', 'Bipolar, universal', 55],
    ['transistor-arrays', 'Transistor arrays', 55],
    ['bipolar-low-power', 'Bipolar, low power', 85],
    ['bipolar-power', 'Bipolar, power', 100],
    ['junction-fet', 'FET junction', 55],
    ['mos-fet', 'MOS', 55],
    ['sipmos', 'MOS power (SIPMOS)', 100]
  ]);
  addDiscrete(17, 'Transistors, microwave', 13, junctionTemperature, transistorVoltage, [
    ['microwave-bipolar-signal', 'Bipolar wide band, small signal', 55],
    ['microwave-bipolar-power', 'Bipolar power', 125],
    ['gaas-low-noise', 'GaAs FET small signal low noise', 95],
    ['gaas-medium', 'GaAs FET medium power', 110],
    ['gaas-high', 'GaAs FET high power', 145],
    ['microwave-mosfet-signal', 'MOSFET wide band, small signal', 55],
    ['microwave-mosfet-power', 'MOSFET power', 125]
  ]);
  addDiscrete(18, 'Diodes', 14, diodeTemperature, null, [
    ['universal-diode', 'Universal diode (also with avalanche characteristics)', 55],
    ['schottky-diode', 'Schottky diode', 55],
    ['limiting-diode', 'Limiting diode (suppressor diode)', 40],
    ['zener-protection', 'Zener diode (Ptot < 1 W) voltage protection', 40],
    ['zener-stabilization', 'Zener diode, power stabilization', 100],
    ['high-voltage-rectifier', 'High-voltage rectifier diode', 85]
  ]);
  addDiscrete(18, 'Diodes', 14, junctionTemperature, null, [
    ['reference-diode', 'Reference diode', 45],
    ['detector-diode', 'Microwave diode, small signal detector diode', 45],
    ['capacitance-diode', 'Microwave diode, small signal capacitance diode', 45],
    ['mixer-diode', 'Microwave diode, small signal mixer diode', 70],
    ['pin-diode-signal', 'Microwave diode, small signal pin diode', 55],
    ['storage-varactor', 'Microwave diode, power storage varactor', 100],
    ['gunn-diode', 'Microwave diode, power gun diode', 160],
    ['impatt-diode', 'Microwave diode, power impatt diode', 180],
    ['pin-diode-power', 'Microwave diode, power pin diode', 100]
  ]);
  addDiscrete(19, 'Power semiconductors', 14, diodeTemperature, null, [
    ['power-rectifier-diodes', 'Rectifier diodes (also with avalanche characteristics)', 70],
    ['rectifier-bridges', 'Rectifier bridges', 85],
    ['power-schottky', 'Schottky diodes', 85],
    ['thyristors', 'Thyristors', 85],
    ['triacs-diacs', 'Triacs, diacs', 85]
  ]);

  // Printed pages 47–49, Tables 41–43.
  const resistorCategory = 'Resistors and resistor networks';
  const table43Temperatures = [25, 30, 40, 50, 60, 70, 80, 90, 100, 110, 120, 125];
  const table43 = {
    55: [0.49, 0.56, 0.71, 0.89, 1.1, 1.4, 1.8, 2.2, 2.8, 3.6, 4.6, 5.1],
    85: [0.25, 0.28, 0.35, 0.45, 0.56, 0.71, 0.89, 1.1, 1.4, 1.8, 2.3, 2.6]
  };
  add(resistorCategory, '§10 · 표 41–43', [0.873, 0.16, 0.44], [
    ['carbon-film', 'Carbon film', 55],
    ['metal-film', 'Metal film', 55],
    ['hybrid-thin-film', 'Deposited thin film resistors for hybrid circuits', 55],
    ['hybrid-thick-film', 'Deposited thick film resistors for hybrid circuits', 55],
    ['film-network', 'Networks (film circuits) per resistor element', 55],
    ['metal-oxide', 'Metal-oxide', 85],
    ['wire-wound', 'Wire-wound', 85],
    ['variable-resistor', 'Variable', 55]
  ]);

  // Printed pages 49–50, Tables 44–46.
  add('Inductors, transformers and coils', '§11 · 표 44–46', [0.996, 0.06, 1.13], [
    ['emc-low', 'Inductors for EMC applications ≤ 3 A', 60],
    ['emc-high', 'Inductors for EMC applications > 3 A', 85],
    ['low-frequency', 'Low frequency inductors and transformers ≤ 25 kHz', 55],
    ['high-frequency', 'High frequency inductors and transformers > 25 kHz', 55],
    ['power-transformer', 'Mains transformers and transformers for switched-mode power supplies', 85]
  ]);

  // Printed pages 44–47, Tables 36–40. Voltage tuples contain U_ref/U_rat, C_2, C_3.
  const paper = [0.999, 0.5, 1.59];
  const polycarbonate = [0.998, 0.57, 1.63];
  add('Capacitors', '§9 · 표 36–40', paper, [
    ['paper', 'Paper, metallized paper', 40, [0.5, 1.07, 3.45]],
    ['metallized-pp', 'Metallized polypropylene film', 40, [0.5, 1.07, 3.45]],
    ['metallized-pet', 'Metallized polyethylene terephthalate film', 40, [0.5, 1.07, 3.45]],
    ['metallized-acetate', 'Metallized cellulose acetate film', 40, [0.5, 1.07, 3.45]],
    ['pc-foil', 'Polycarbonate film metal foil', 40, [0.5, 1.50, 4.56], polycarbonate],
    ['metallized-pc', 'Metallized polycarbonate film', 40, [0.5, 1.50, 4.56], polycarbonate],
    ['ps-foil', 'Polystyrene film', 40, [0.5, 1.29, 4.0]],
    ['pet-foil', 'Polyethylene terephthalate film metal foil', 40, [0.5, 1.29, 4.0]],
    ['pp-foil', 'Polypropylene film metal foil', 40, [0.5, 1.29, 4.0]],
    ['glass', 'Glass', 40, [0.5, 1.11, 4.33], [0.86, 0.27, 0.84]],
    ['mica', 'Mica', 40, [0.5, 1.12, 2.98], [0.86, 0.27, 0.84]],
    ['ceramic', 'Ceramic', 40, [0.5, 1, 4], [1, 0.35, null]],
    ['hybrid-cap', 'Deposited capacitors for hybrid circuits', 40, [0.5, 1, 4], [1, 0.15, null]],
    ['liquid-al', 'Aluminium electrolytic, non-solid electrolyte', 40, [0.8, 1, 1.36], [0.87, 0.5, 0.95]],
    ['solid-al', 'Aluminium electrolytic, solid electrolyte', 40, [0.8, 1.9, 3], [0.40, 0.14, 0]],
    ['liquid-ta', 'Tantalum electrolytic, non-solid electrolyte', 40, [0.5, 1, 1.05], [0.35, 0.54, 0]],
    ['solid-ta', 'Tantalum electrolytic, solid electrolyte', 40, [0.5, 1.04, 9.8], [0.961, 0.27, 1.1]],
    ['variable-cap', 'Variable', 40, null, [1, 0.15, null]]
  ]);

  // Printed pages 57–58, Table 61. Null cells have no factor in the source table.
  const lampRatios = [0.70, 0.80, 0.85, 0.90, 0.95, 1, 1.05, 1.1, 1.15, 1.2, 1.3];
  for (const [id, label, factors] of [
    ['incandescent-lamp', 'Signal and pilot lamps; railway-signalling lamps; low voltage traffic-light lamps',
      [0.02, 0.10, 0.20, 0.30, 0.60, 1, 1.70, 3, 4.50, 7, 17]],
    ['halogen-lamp', 'Halogen lamps', [null, null, null, null, 0.60, 1, 1.7, 3]],
    ['high-voltage-lamp', 'High voltage traffic-light lamps', [null, null, null, null, 0.60, 1, 2, 4]],
    ['glow-lamp', 'Glow lamps (with necessary series resistance)', [null, null, null, 0.5, 0.7, 1, 1.3, 1.6, 2]]
  ]) {
    models.push({ id, label, category: 'Signal and pilot lamps', section: '§18 · Tables 60–61',
      Theta_ref: 40, voltageTable: lampRatios.flatMap((ratio, index) => factors[index] == null ? [] : [[ratio, factors[index]]]) });
  }

  const fields = {
    lambda_ref: ['소자 1개당 기준 고장률', 'FIT', 0],
    Theta_ambient: ['부품 주변 온도', '°C', -273],
    deltaTheta: ['자체 발열 온도 상승', '°C', 0],
    Theta_max: ['제조사 허용 최고 소자 온도', '°C', -273],
    amount: ['동일 조건의 소자 수', '개', 1],
    U_op: ['운전 전압', 'V', 0],
    U_rat: ['정격 전압', 'V', 0],
    voltageRatio: ['운전 전압 / 정격 전압 (U_op / U_rat)', '', 0]
  };

  function inputKeys(model) {
    if (model.voltageTable) return ['lambda_ref', 'amount', 'voltageRatio'];
    const common = ['lambda_ref', 'Theta_ambient', 'deltaTheta', 'Theta_max', 'amount'];
    return model.voltage ? [...common, 'U_op', 'U_rat'] : common;
  }

  function calculate(modelId, values) {
    const model = models.find(entry => entry.id === modelId);
    if (!model) throw new Error('부품 유형을 선택하세요.');
    const inputs = {};
    for (const key of inputKeys(model)) {
      const value = values?.[key];
      const [label, , min] = fields[key];
      if (!Number.isFinite(value) || value < min) throw new Error(label + ' 값을 확인하세요.');
      inputs[key] = value;
    }
    const { lambda_ref, Theta_ambient, deltaTheta, Theta_max, amount, U_op, U_rat, voltageRatio } = inputs;
    if (!Number.isSafeInteger(amount)) throw new Error('소자 수는 양의 정수로 입력하세요.');
    if (model.voltageTable) {
      const pi_U = model.voltageTable.find(([ratio]) => ratio === voltageRatio)?.[1];
      if (pi_U === undefined) throw new Error('표 61에서 제공하는 전압비를 선택하세요.');
      const fit = lambda_ref * pi_U * amount;
      if (!Number.isFinite(fit)) throw new Error('계산 범위를 벗어났습니다. 입력을 확인하세요.');
      return { fit, inputs, pi_U };
    }
    const Theta_op = Theta_ambient + deltaTheta;
    if (Theta_ambient <= -273 || Theta_op > Theta_max || model.Theta_ref > Theta_max)
      throw new Error('운전 온도와 기준 온도가 소자의 허용 범위에 있어야 합니다.');

    const [A, Ea1, Ea2] = model.temperature;
    const z = theta => (1 / 313 - 1 / (theta + 273)) / 8.616e-5;
    const thermal = theta => A * Math.exp(Ea1 * z(theta)) +
      (Ea2 === null ? 0 : (1 - A) * Math.exp(Ea2 * z(theta)));
    const tableIndex = model.category === resistorCategory
      ? Theta_op <= 25 ? 0 : table43Temperatures.findIndex(theta => Math.abs(theta - Theta_op) < 1e-9)
      : -1;
    const tabulated = tableIndex >= 0 ? table43[model.Theta_ref]?.[tableIndex] : undefined;
    const pi_T = tabulated ?? thermal(Theta_op) / thermal(model.Theta_ref);
    let pi_U = 1;
    let U_ref;
    if (model.voltage) {
      if (U_rat <= 0 || U_op > U_rat) throw new Error('정격 전압은 양수이며 운전 전압 이상이어야 합니다.');
      const [ratio, C_2, C_3] = model.voltage;
      U_ref = U_rat * ratio;
      pi_U = Math.exp(C_3 * ((U_op / U_rat) ** C_2 - ratio ** C_2));
    }
    const fit = lambda_ref * pi_T * pi_U * amount;
    if (!Number.isFinite(fit) || !Number.isFinite(pi_T) || pi_T <= 0)
      throw new Error('계산 범위를 벗어났습니다. 입력을 확인하세요.');
    return { fit, inputs, Theta_op, pi_T, pi_U, U_ref, pi_T_source: tabulated === undefined ? '식 (6)' : '표 43' };
  }

  return { categories, models, fields, inputKeys, calculate };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = Iec61709;
