const HandbookMission = (() => {
  const rowFields = {
    ambient: ['주변/케이스 온도', '°C'],
    self: ['자체 발열 상승', '°C'],
    tau: ['운전 시간 비율 τ', '0–1'],
    power: ['소비 전력', 'W'],
    lampOn: ['이 구간에 점등', ''],
    operatingVoltage: ['구간별 운전 전압', 'V']
  };

  function profileKind(model, inputs) {
    if (typeof model.profileKind === 'function') return model.profileKind(inputs);
    return model.profileKind ?? (model.temperature ? 'temperature' : model.cyclingCoefficient ? 'tr-cycling' : undefined);
  }

  function profileRows(profile, kind, basis = 'ambient') {
    const result = {};
    if (['iec-duty', 'temperature-duty', 'sn-mean-duty', 'tr-duty'].includes(kind)) {
      result.operatingCycles = (profile.cycles ?? []).map(cycle => ({
        ambient: basis === 'case' ? undefined : cycle.ambient,
        self: cycle.self, tau: cycle.tau, power: cycle.power
      }));
    }
    if (kind === 'mil-lamp-duty') {
      result.operatingCycles = (profile.cycles ?? []).map(cycle => ({ tau: cycle.tau, lampOn: false }));
    }
    if (kind === 'tr-duty' || kind === 'tr-cycling') {
      result.thermalCycles = (profile.phases ?? []).map(phase => ({
        annualCycles: phase.cycles,
        deltaT: phase.type === 'Dormant' ? phase.rise : undefined
      }));
    }
    return result;
  }

  function calculateIecDuty(iec, model, values) {
    const { operatingCycles, nominalCycle, rho } = values;
    if (!Array.isArray(operatingCycles) || !operatingCycles.length ||
        !Number.isInteger(nominalCycle) || nominalCycle < 1 || nominalCycle > operatingCycles.length ||
        !Number.isFinite(rho) || rho < 0 || rho > 1)
      throw Error('정상 스트레스 행 번호와 휴면 고장률 비(0–1)를 확인하세요.');
    if (model.voltage && (!Number.isFinite(values.U_op) || values.U_op < 0 || values.U_op > values.U_rat))
      throw Error('공통 운전 전압은 0 이상, 정격 전압 이하여야 합니다.');
    let sum = 0;
    let on = 0;
    let nominal;
    const inputs = [];
    for (const [index, row] of operatingCycles.entries()) {
      const { ambient, self, tau, operatingVoltage } = row ?? {};
      if (!Number.isFinite(tau) || tau < 0 || tau > 1) throw Error('운전 시간 비율은 0–1이어야 합니다.');
      const result = iec.calculate(model.id, { ...values, Theta_ambient: ambient, deltaTheta: self,
        ...(model.voltage && operatingVoltage !== undefined ? { U_op: operatingVoltage } : {}) });
      if (index === nominalCycle - 1) {
        if (tau <= 0) throw Error('정상 스트레스 행의 운전 시간 비율은 0보다 커야 합니다.');
        nominal = result;
      }
      sum += result.fit * tau;
      on += tau;
      inputs.push({ ambient, self, tau, ...(model.voltage && operatingVoltage !== undefined ? { operatingVoltage } : {}) });
    }
    if (on > 1 + 1e-12) throw Error('운전 시간 비율의 합은 1 이하여야 합니다.');
    const off = Math.max(0, 1 - on);
    const fit = sum + off * rho * nominal.fit;
    if (!Number.isFinite(fit)) throw Error('계산 범위를 벗어났습니다.');
    const { Theta_ambient, deltaTheta, ...shared } = nominal.inputs;
    // Keep the shared fallback voltage, even when the nominal row overrides it.
    if (model.voltage) shared.U_op = values.U_op;
    return {
      fit, inputs: { ...shared, operatingCycles: inputs, nominalCycle, rho },
      formula: 'λ_as = Σ(τᵢ × λᵢ) + (1 − Στᵢ) × ρ × λ_full',
      factors: [['운전 시간 비율 합', on], ['휴면 시간 비율', off], ['정상 스트레스 FIT', nominal.fit],
        ['운전 시간 가중 FIT', sum], ['휴면 시간 가중 FIT', off * rho * nominal.fit]],
      source: '부록 D.3–D.4. 각 운전 행에 부품별 보정식을 적용합니다.'
    };
  }

  function lampDuty(rows, equipmentDuty) {
    if (!Array.isArray(rows) || !rows.length || !Number.isFinite(equipmentDuty) ||
        equipmentDuty <= 0 || equipmentDuty > 1) throw Error('장비 가동 시간 비율은 0 초과 1 이하여야 합니다.');
    let total = 0;
    let lit = 0;
    const operatingCycles = rows.map(row => {
      if (!Number.isFinite(row?.tau) || row.tau < 0 || row.tau > 1 || typeof row.lampOn !== 'boolean')
        throw Error('각 시간 구간에서 비율과 점등 여부를 확인하세요.');
      total += row.tau;
      if (row.lampOn) lit += row.tau;
      return { tau: row.tau, lampOn: row.lampOn };
    });
    if (total > equipmentDuty + 1e-12) throw Error('운전 구간의 시간 비율 합은 장비 가동 시간 비율 이하여야 합니다.');
    return { operatingCycles, milEquipmentDuty: equipmentDuty, utilization: Math.min(1, lit / equipmentDuty) };
  }

  function snMeanTemperature(rows, max) {
    if (!Array.isArray(rows) || !rows.length) throw Error('운전 구간을 한 행 이상 입력하세요.');
    let on = 0;
    let weighted = 0;
    const operatingCycles = rows.map(row => {
      const { ambient, self, tau } = row ?? {};
      if (!Number.isFinite(ambient) || ambient <= -273 || !Number.isFinite(self) || self < 0 ||
          !Number.isFinite(tau) || tau < 0 || tau > 1 || ambient + self > max)
        throw Error('온도와 시간 비율을 확인하세요. 소자 온도는 최대 허용치 이하여야 합니다.');
      on += tau;
      weighted += (ambient + self) * tau;
      return { ambient, self, tau };
    });
    if (on <= 0 || on > 1 + 1e-12) throw Error('운전 시간 비율의 합은 0 초과 1 이하여야 합니다.');
    return { operatingCycles, mean: weighted / on };
  }

  return { rowFields, profileKind, profileRows, calculateIecDuty, lampDuty, snMeanTemperature };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = HandbookMission;
