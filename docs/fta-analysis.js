const faultTreeEvaluationDetails = new WeakMap();
const faultTreeLeaves = new Set(['event', 'conditional', 'dormant', 'undeveloped', 'house', 'zero']);
const faultTreeDynamic = new Set(['pand', 'seq', 'spare']);
const faultTreeNegated = new Set(['not', 'nor', 'nand']);
const faultTreeInputCounts = {
  and: [2, Infinity], or: [2, Infinity], voting: [2, Infinity], xor: [2, 2],
  nor: [2, Infinity], nand: [2, Infinity], not: [1, 1], inhibit: [2, 2],
  pand: [2, Infinity], seq: [3, Infinity], spare: [1, Infinity]
};

function evaluateFaultTree(tree, diagrams = [tree]) {
  const trees = new Map([...diagrams, tree].map(diagram => [diagram.id, diagram]));
  const all = new Map([...trees].map(([id, diagram]) => [id, new Map(diagram.nodes.map(node => [
    node.id, { node, tree: diagram, children: new Set() }
  ]))]));
  for (const diagram of trees.values()) {
    const entries = all.get(diagram.id);
    for (const { targetId, sourceId } of diagram.connectors) {
      entries.get(targetId)?.children.add(entries.get(sourceId));
    }
  }

  const pending = new Set();

  function evaluate(entry) {
    if (entry.value) return entry.value;
    if (pending.has(entry)) throw new Error('FTA에 순환 연결이 있습니다.');
    pending.add(entry);
    const { node, tree: diagram } = entry;
    const fail = message => { throw new Error(`${node.name} · ${message}`); };
    let sources = [...entry.children];
    if (sources.includes(undefined)) fail('FTA 연결점을 확인하세요.');
    if (node.type === 'transfer' && node.transferDirection === 'in') {
      if (sources.length) fail('Transfer IN은 연결선 대신 Transfer OUT을 참조합니다.');
      const target = all.get(node.transferTargetDiagramId ?? diagram.id)?.get(node.transferTargetId);
      if (!target || target.node.type !== 'transfer' || target.node.transferDirection !== 'out') {
        fail('참조할 Transfer OUT을 선택하세요.');
      }
      sources = [target];
    }
    if (faultTreeDynamic.has(node.type)) sources.sort((a, b) => a.node.x - b.node.x);

    const { type } = node;
    const count = sources.length;
    const leaf = faultTreeLeaves.has(type)
      && (type !== 'event' || node.eventKind === 'basic' || (!node.eventKind && count === 0));
    const alias = !leaf && (type === 'event' || type === 'transfer');
    if (leaf && count) fail('입력 연결이 없는 기본 기호입니다.');
    if (alias && count !== 1) fail('하위 기호를 하나 연결하세요. 분기에는 게이트를 사용하세요.');
    if (!leaf && !alias) {
      const range = faultTreeInputCounts[type];
      if (!range) fail('지원되지 않는 FTA 게이트입니다.');
      const [min, max] = range;
      if (count < min || count > max) fail(`입력 수는 ${min === max ? `정확히 ${min}개` : `${min}개 이상`}여야 합니다.`);
      if (type === 'voting' && (!Number.isInteger(node.threshold) || node.threshold < 1 || node.threshold > count)) {
        fail(`VOTING 기준은 1 이상이어야 하며 입력 수 ${count}을 초과할 수 없습니다.`);
      }
      if (type === 'inhibit' && sources.filter(source => source.node.type === 'conditional').length !== 1) {
        fail('입력 중 하나를 조건 이벤트로 연결하세요.');
      }
    }

    const inputs = sources.map(evaluate);
    let result;
    if (leaf) {
      result = {
        ...evaluateFaultTreeEvent(node, diagram.missionTime),
        leaves: new Set([entry]), atoms: new Set([entry])
      };
    } else if (alias) {
      result = inputs[0];
    } else {
      const leaves = new Set();
      const sourcesByModel = new Map();
      let shared = false;
      for (const input of inputs) {
        for (const item of input.leaves) {
          if (leaves.has(item)) shared = true;
          leaves.add(item);
          const source = item.node.source;
          if (!source?.modelId || !source.nodeId) continue;
          if (!sourcesByModel.has(source.modelId)) sourcesByModel.set(source.modelId, new Map());
          const modelSources = sourcesByModel.get(source.modelId);
          const previous = modelSources.get(source.nodeId);
          if (previous && previous !== item) {
            fail(`‘${previous.node.name}’ 및 ‘${item.node.name}’에 동일한 SysML 고장이 연결되어 있습니다. 기본사상 하나를 공유하거나 Transfer로 참조하세요.`);
          }
          modelSources.set(source.nodeId, item);
        }
      }
      if (faultTreeDynamic.has(type)) {
        if (shared) fail('동적 게이트 입력은 서로 독립이어야 합니다. 공유 기본 이벤트를 확인하세요.');
        result = {
          ...evaluateFaultTreeDynamic(node, sources, inputs, diagram.missionTime, fail),
          leaves, atoms: new Set([entry])
        };
      } else {
        const atoms = new Set(inputs.flatMap(input => [...input.atoms]));
        const threshold = faultTreeThreshold(node, count);
        const predicate = type === 'xor' ? total => total === 1
          : faultTreeNegated.has(type) ? total => total < threshold : total => total >= threshold;
        const metrics = shared ? evaluateSharedFaultTree(inputs, atoms, predicate, fail)
          : evaluateStaticFaultTree(type, inputs, threshold);
        result = { ...metrics, leaves, atoms, inputs, predicate };
      }
    }

    if (!Number.isFinite(result.frequency) || !Number.isFinite(result.recovery)) {
      fail('전이 빈도가 계산 가능한 범위를 초과합니다.');
    }
    pending.delete(entry);
    entry.value = result;
    entry.sources = sources;
    entry.leaf = leaf;
    return result;
  }

  const entries = all.get(tree.id);
  const results = new Map([...entries].map(([id, entry]) => [id, evaluate(entry)]));
  faultTreeEvaluationDetails.set(results, entries);
  return results;
}

function evaluateFaultTreeEvent(node, time) {
  if (node.type === 'house' || node.type === 'zero') {
    const probability = Number(node.type === 'house' && (node.houseOn ?? true));
    return { probability, frequency: 0, survival: 1 - probability, recovery: 0 };
  }
  if (node.probabilityModel === 'fixed' || node.probabilityModel === 'derived') {
    const probability = node.probabilityModel === 'fixed' ? node.probability : node.derivedPercent / 100;
    if (!Number.isFinite(probability)) throw new Error(`${node.name} · 이벤트 확률을 입력하세요.`);
    return { probability, frequency: 0, survival: 1 - probability, recovery: 0 };
  }
  const lambda = node.failureRate;
  if (lambda === null) throw new Error(`${node.name} · 고장률 λ (1/h)을 입력하세요.`);
  const mode = node.exponentialMode;
  const result = exponentialDistribution.calculate(mode, {
    lambda, t: time, mu: node.repairRate, tau: node.inspectionInterval
  });
  if (!result.ok) throw new Error(`${node.name} · 지수분포 입력값을 확인하세요.`);
  const { probability, frequency } = result;
  // Use λ × availability from the shared model when subtracting from 1 would lose precision.
  const survival = mode === 'non-repair' ? Math.exp(-lambda * time)
    : probability > 0.5 ? frequency / lambda : 1 - probability;
  const recovery = mode === 'repair' ? node.repairRate * probability : 0;
  return { probability, frequency, survival, recovery, rate: mode === 'non-repair' ? lambda : undefined };
}

function faultTreeThreshold(node, inputCount) {
  if (['and', 'nand', 'inhibit'].includes(node.type)) return inputCount;
  if (node.type === 'voting') return node.threshold;
  return 1;
}

function complementFaultTree(input) {
  const { probability, survival, frequency, recovery } = input;
  return { probability: survival, survival: probability, frequency: recovery, recovery: frequency };
}

function evaluateStaticFaultTree(type, inputs, threshold) {
  if (type === 'xor') {
    const [a, b] = inputs;
    return {
      probability: a.probability * b.survival + a.survival * b.probability,
      survival: a.survival * b.survival + a.probability * b.probability,
      frequency: a.frequency * b.survival + a.survival * b.frequency
        + a.recovery * b.probability + a.probability * b.recovery,
      recovery: a.frequency * b.probability + a.probability * b.frequency
        + a.recovery * b.survival + a.survival * b.recovery
    };
  }
  const result = evaluateFaultTreeGate(inputs, threshold);
  result.recovery = inputs.some(input => input.recovery) ? evaluateFaultTreeGate(
    inputs.map(complementFaultTree), inputs.length - threshold + 1).frequency : 0;
  return faultTreeNegated.has(type) ? complementFaultTree(result) : result;
}

function evaluateSharedFaultTree(inputs, atoms, predicate, fail) {
  // Enumerate mutually exclusive assignments only when the independent-gate
  // calculation cannot be applied. Repeated references use the same bit.
  const variables = [...atoms];
  if (variables.length > 16) fail('공유 입력은 독립 변수 16개까지 분리 계산할 수 있습니다.');
  const distinctLeaves = new Set();
  for (const atom of variables) {
    for (const leaf of atom.value.leaves) {
      if (distinctLeaves.has(leaf)) fail('동적 게이트와 다른 분기가 같은 기본 이벤트를 공유합니다.');
      distinctLeaves.add(leaf);
    }
  }
  const bits = new Map(variables.map((atom, index) => [atom.value, 1 << index]));
  const states = 1 << variables.length;
  const trueByState = new Uint8Array(states);

  for (let mask = 0; mask < states; mask++) {
    const cache = new Map();
    function check(value) {
      if (bits.has(value)) return Boolean(mask & bits.get(value));
      if (!cache.has(value)) cache.set(value, value.predicate(value.inputs.filter(check).length));
      return cache.get(value);
    }
    trueByState[mask] = Number(predicate(inputs.filter(check).length));
  }

  const distributions = variables.map(atom => atom.value);
  function weight(mask, skip = -1) {
    return distributions.reduce((product, value, index) =>
      index === skip ? product : product * (mask & (1 << index) ? value.probability : value.survival), 1);
  }

  let probability = 0, survival = 0, frequency = 0, recovery = 0;
  for (let mask = 0; mask < states; mask++) {
    if (trueByState[mask]) probability += weight(mask);
    else survival += weight(mask);
  }
  distributions.forEach((input, index) => {
    if (!input.frequency && !input.recovery) return;
    const bit = 1 << index;
    for (let mask = 0; mask < states; mask++) {
      if (mask & bit || trueByState[mask] === trueByState[mask | bit]) continue;
      const other = weight(mask, index);
      frequency += other * (trueByState[mask] ? input.recovery : input.frequency);
      recovery += other * (trueByState[mask] ? input.frequency : input.recovery);
    }
  });

  return { probability: Math.min(1, probability), survival: Math.min(1, survival), frequency, recovery };
}

function evaluateFaultTreeDynamic(node, sources, inputs, time, fail) {
  let condition;
  let timed = inputs;
  if (node.type === 'pand') {
    const conditionalIndices = sources.flatMap((source, index) => source.node.type === 'conditional' ? [index] : []);
    if (conditionalIndices.length > 1) fail('PAND에는 조건 이벤트를 하나까지 연결할 수 있습니다.');
    const [index] = conditionalIndices;
    if (['fixed', 'derived'].includes(sources[index]?.node.probabilityModel)) {
      condition = inputs[index];
      timed = inputs.filter((_, i) => i !== index);
      if (timed.length < 2) fail('조건과 별도로 순서를 평가할 입력을 2개 이상 연결하세요.');
    }
  }
  const rates = timed.map(input => input.rate);
  if (rates.some(rate => rate === undefined)) fail('동적 게이트는 비수리 지수분포 입력을 사용합니다.');
  const stateLimit = MarkovModel.maxStates;
  const transitions = [];
  let down;

  function transition(sourceId, targetId, rate) {
    if (rate > 0) transitions.push({ sourceId, targetId, kind: 'failure', rate });
  }

  if (node.type === 'spare') {
    const required = node.spareRequired ?? 1;
    if (!Number.isInteger(required) || required < 1 || required > rates.length) {
      fail(`필요 가동 수는 1 이상이어야 하며 입력 수 ${rates.length}을 초과할 수 없습니다.`);
    }
    const mode = node.spareMode ?? 'cold';
    if (mode === 'hot') return { ...evaluateFaultTreeGate(inputs, inputs.length - required + 1), recovery: 0 };
    const factor = mode === 'cold' ? 0 : node.standbyFactor ?? 0.5;
    down = -1;
    if (rates.every(rate => rate === rates[0])) {
      // Identical components can be represented by the count still operable.
      const failed = rates.length - required + 1;
      if (failed + 1 > stateLimit) fail(`SPARE 마코프 상태는 ${stateLimit}개까지 평가할 수 있습니다.`);
      for (let count = 0; count < failed; count++) {
        const rate = rates[0] * (required + (rates.length - required - count) * factor);
        transition(count, count + 1 === failed ? down : count + 1, rate);
      }
    } else {
      // From each surviving set, dispatch the first k operable components.
      const all = rates.map((_, i) => i);
      const states = new Map([[all.join(','), { id: 0, live: all }]]);
      for (const { id, live } of states.values()) {
        live.forEach((component, index) => {
          const rate = rates[component] * (index < required ? 1 : factor);
          if (!rate) return;
          if (live.length === required) {
            transition(id, down, rate);
            return;
          }
          const next = live.filter(i => i !== component);
          const label = next.join(',');
          if (!states.has(label)) {
            if (states.size + 1 >= stateLimit) fail(`SPARE 마코프 상태는 ${stateLimit}개까지 평가할 수 있습니다.`);
            states.set(label, { id: states.size, live: next });
          }
          transition(id, states.get(label).id, rate);
        });
      }
    }
  } else {
    // The next left-to-right failure advances the sequence. Any premature
    // failure makes this strictly ordered output unreachable.
    down = rates.length;
    const wrongOrder = down + 1;
    if (rates.length + 2 > stateLimit) fail(`순서 게이트의 마코프 상태는 ${stateLimit}개까지 평가할 수 있습니다.`);
    let later = 0;
    for (let i = rates.length - 1; i >= 0; i--) {
      transition(i, i + 1, rates[i]);
      transition(i, wrongOrder, later);
      later += rates[i];
    }
  }

  const states = [...new Set([0, down, ...transitions.flatMap(edge => [edge.sourceId, edge.targetId])])]
    .map(id => ({ id, initial: Number(id === 0), category: id === down ? 'dangerous' : 'up' }));
  const exitRates = new Map();
  for (const edge of transitions) exitRates.set(edge.sourceId, (exitRates.get(edge.sourceId) ?? 0) + edge.rate);
  if ([...exitRates.values()].some(rate => !Number.isFinite(rate) || !Number.isFinite(2 * (rate * time)))) {
    fail('전이율과 분석 시간의 곱이 계산 범위를 초과했습니다.');
  }
  const result = MarkovAnalysis.analyze({ states, transitions, horizon: time }, 1);
  const applied = condition?.probability ?? 1;
  return {
    probability: result.unreliability * applied,
    survival: (condition?.survival ?? 0) + result.reliability * applied,
    frequency: result.entering * applied, recovery: 0
  };
}

function faultTreeCutSets(tree, tops, results) {
  const entries = faultTreeEvaluationDetails.get(results);
  const cache = new Map();
  const indices = new Map();

  function minimize(sets) {
    const bySize = new Map();
    for (const set of sets) {
      if (!bySize.has(set.size)) bySize.set(set.size, new Map());
      const key = [...set].map(item => {
        if (!indices.has(item)) indices.set(item, indices.size);
        return indices.get(item);
      }).sort((a, b) => a - b).join(',');
      bySize.get(set.size).set(key, set);
    }
    const minimal = [];
    for (const [, candidates] of [...bySize].sort(([a], [b]) => a - b)) {
      const smaller = minimal.length;
      for (const candidate of candidates.values()) {
        let subset = false;
        for (let i = 0; i < smaller && !subset; i++) subset = minimal[i].every(item => candidate.has(item));
        if (!subset) minimal.push([...candidate]);
      }
    }
    return minimal.map(items => new Set(items));
  }

  function setsFor(entry) {
    if (cache.has(entry)) return cache.get(entry);
    const { node, sources, leaf } = entry;
    let sets;
    if (faultTreeDynamic.has(node.type) || faultTreeNegated.has(node.type) || node.type === 'xor') {
      throw new Error(`${node.name} · 일반 최소 컷셋은 고장 순서, 대기 상태 또는 미발생 조건을 표현하지 못합니다.`);
    }
    if (node.type === 'zero' || (node.type === 'house' && node.houseOn === false)) sets = [];
    else if (node.type === 'house') sets = [new Set()];
    else if (leaf) sets = [new Set([entry])];
    else if (node.type === 'transfer' || node.type === 'event') sets = setsFor(sources[0]);
    else sets = combine(sources.map(setsFor), faultTreeThreshold(node, sources.length));
    cache.set(entry, sets);
    return sets;
  }

  function combine(inputs, threshold) {
    const combinations = Array.from({ length: threshold + 1 }, () => []);
    combinations[0] = [new Set()];
    inputs.forEach((sets, i) => {
      const minimum = Math.max(1, threshold - (inputs.length - i - 1));
      for (let k = Math.min(threshold, i + 1); k >= minimum; k--) {
        if (combinations[k].length + combinations[k - 1].length * sets.length > 10000) {
          throw new Error('최소 컷셋 조합이 계산 한도 10,000개를 초과합니다.');
        }
        for (const prefix of combinations[k - 1]) {
          for (const set of sets) combinations[k].push(new Set([...prefix, ...set]));
        }
        combinations[k] = minimize(combinations[k]);
      }
    });
    return combinations[threshold];
  }

  return tops.map(top => {
    try {
      const rows = setsFor(entries.get(top.id)).map(set => {
        const events = [...set];
        return {
          order: events.length,
          names: events.map(entry => entry.node.name),
          probability: events.reduce((product, entry) => product * entry.value.probability, 1)
        };
      });
      return { name: top.name, rows };
    } catch (error) {
      return { name: top.name, rows: [], reason: error.message };
    }
  });
}

function evaluateFaultTreeGate(inputs, threshold) {
  if (threshold === 1 || threshold === inputs.length) {
    const any = threshold === 1;
    let probability = any ? 0 : 1;
    let survival = 1 - probability;
    let frequency = 0;
    for (const input of inputs) {
      frequency = any
        ? frequency * input.survival + survival * input.frequency
        : frequency * input.probability + probability * input.frequency;
      if (any) {
        probability += survival * input.probability;
        survival *= input.survival;
      } else {
        survival += probability * input.survival;
        probability *= input.probability;
      }
    }
    return { probability: Math.min(1, probability), survival: Math.min(1, survival), frequency };
  }

  // Track the mass at exactly k failures and the probability and entry frequency of at least k.
  const mass = new Float64Array(threshold);
  const tails = new Float64Array(threshold + 1);
  const densities = new Float64Array(threshold + 1);
  mass[0] = tails[0] = 1;
  for (const input of inputs) {
    for (let k = threshold; k >= 1; k--) {
      densities[k] = input.survival * densities[k] + input.probability * densities[k - 1] + input.frequency * mass[k - 1];
      tails[k] += input.probability * mass[k - 1];
      if (k < threshold) mass[k] = input.survival * mass[k] + input.probability * mass[k - 1];
    }
    mass[0] *= input.survival;
  }
  return { probability: Math.min(1, tails[threshold]), survival: Math.min(1, mass.reduce((sum, value) => sum + value, 0)), frequency: densities[threshold] };
}
