const FailureAssessment = (() => {
  const defaultMatrix = 'L L L L M\nL L M M H\nL M M H H\nM M H H H';
  const tolerance = 1e-6;

  function number(value, max = Infinity) {
    if (!((typeof value === 'string' && value.trim()) || typeof value === 'number')) return null;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 && parsed <= max ? parsed : null;
  }

  function matrix(text) {
    const rows = String(text ?? defaultMatrix).trim().split(/\r?\n/).map(line => line.trim().split(/\s+/));
    return rows.length === 4 && rows.every(row => row.length === 5 && row.every(level => /^[LMH]$/.test(level)))
      ? rows : null;
  }

  function rate(row, sysml) {
    if (row.rateMethod !== 'manual' && row.sysmlSource) return sysml;
    const fit = number(row.componentFit);
    const percent = number(row.modePercent, 100);
    return {
      component: row.componentKey?.trim() ? 'manual:' + row.componentKey.trim() : '',
      name: row.componentKey?.trim(),
      fit, percent, source: row.rateEvidence?.trim(),
      modeFit: fit === null || percent === null ? null : fit * (percent / 100)
    };
  }

  function criticality(row, input, settings) {
    const beta = number(row.beta, 100);
    const hours = number(settings.hours);
    const severity = ['1', '2', '3', '4'].includes(row.severity) ? Number(row.severity) : null;
    const occurrence = ['1', '2', '3', '4', '5'].includes(row.occurrence) ? Number(row.occurrence) : null;
    const qualitative = severity && occurrence ? matrix(settings.matrix)?.[severity - 1][occurrence - 1] : null;
    const value = input?.modeFit != null && beta !== null && hours !== null
      ? (input.modeFit * 1e-9) * (beta / 100) * hours : null;
    return { qualitative: qualitative ?? null, cm: Number.isFinite(value) ? value : null, severity };
  }

  function partition(row, modeFit, domain) {
    if (modeFit == null || !row.classification) return null;
    const type = row.classification;
    if (type === 'excluded' || type === 'safe') return { [type]: modeFit };
    const safePercent = number(row.safePercent ?? '', 100);
    if (row.safePercent && safePercent === null) return null;
    const safe = modeFit * ((safePercent ?? 0) / 100);
    const remaining = modeFit - safe;
    if (domain === 'iso' && type === 'single') return { safe, single: remaining };
    const dc = number(row.coverage, 100);
    if (dc === null) return null;
    const covered = remaining * (dc / 100);
    const uncovered = remaining - covered;
    if (domain === 'iec' && type === 'dangerous') return { safe, detected: covered, undetected: uncovered };
    if (domain === 'iso' && type === 'protected') {
      const latentDc = number(row.latentCoverage, 100);
      if (latentDc === null) return null;
      const perceived = covered * (latentDc / 100);
      return { safe, residual: uncovered, perceived, latent: covered - perceived };
    }
    if (domain === 'iso' && type === 'multiple') return { safe, perceived: covered, latent: uncovered };
    return null;
  }

  function summarize(entries, domain) {
    const totals = Object.fromEntries([
      'excluded', 'safe', 'detected', 'undetected', 'single', 'residual', 'perceived', 'latent'
    ].map(key => [key, 0]));
    const groups = new Map();
    const issues = [];
    const modes = new Set();
    for (const [index, { row, input, parts }] of entries.entries()) {
      const label = (index + 1) + '행';
      if (!row.failure?.trim()) issues.push(label + ' 고장 모드 미입력');
      if (!input?.component || input.fit == null || input.percent == null || input.modeFit == null || !input.source) {
        issues.push(label + ' 품목 ID·FIT·배분율·출처 확인');
      } else {
        const key = row.sysmlSource
          ? JSON.stringify([row.sysmlSource.modelId, row.sysmlSource.nodeId])
          : JSON.stringify([input.component, row.failure?.trim()]);
        if (modes.has(key)) issues.push(label + ' 고장 모드 중복');
        modes.add(key);
        const group = groups.get(input.component) ?? { name: input.name, fit: input.fit, percent: 0, assigned: 0 };
        if (group.fit !== input.fit) issues.push(label + ' 동일 품목의 기준 FIT 불일치');
        group.percent += input.percent;
        group.assigned += input.modeFit;
        groups.set(input.component, group);
      }
      if (!parts) issues.push(label + ' 고장 분류·커버리지 확인');
      else for (const [key, value] of Object.entries(parts)) totals[key] += value;
      if (parts && ['dangerous', 'protected', 'multiple'].includes(row.classification) &&
          number(row.coverage, 100) > 0 && (!row.mechanism?.trim() || !row.diagnosticEvidence?.trim())) {
        issues.push(label + ' 안전 메커니즘·커버리지 근거 확인');
      }
      if (parts && domain === 'iso' && row.classification === 'protected' && number(row.latentCoverage, 100) > 0 &&
          (!row.latentMechanism?.trim() || !row.latentEvidence?.trim())) {
        issues.push(label + ' 잠재 고장 검출·인지 수단과 근거 확인');
      }
      if (parts && row.classification === 'excluded' && !row.classificationEvidence?.trim()) {
        issues.push(label + ' 범위 제외 근거 확인');
      }
    }
    for (const group of groups.values()) {
      if (Math.abs(group.percent - 100) > tolerance) issues.push(group.name + ' 배분율 합계 100% 확인');
    }
    const dangerous = totals.detected + totals.undetected;
    const singleAndResidual = totals.single + totals.residual;
    const multipleBase = totals.safe + totals.perceived + totals.latent;
    const ratio = (numerator, denominator) => denominator > 0 ? numerator / denominator : null;
    const metrics = domain === 'iec'
      ? [
          ['SFF', totals.safe + totals.detected, totals.safe + dangerous],
          ['DC', totals.detected, dangerous]
        ]
      : [
          ['SPFM', multipleBase, multipleBase + singleAndResidual],
          ['LFM', multipleBase - totals.latent, multipleBase]
        ];
    return {
      totals, groups: [...groups.values()], issues,
      metrics: metrics.map(([name, numerator, denominator]) => ({
        name, numerator, denominator, value: entries.length && !issues.length ? ratio(numerator, denominator) : null
      }))
    };
  }

  return { defaultMatrix, matrix, rate, criticality, partition, summarize };
})();

if (typeof module !== 'undefined') module.exports = FailureAssessment;
