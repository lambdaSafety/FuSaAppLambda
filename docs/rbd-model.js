const RbdModel = (() => {
  function normalize(node) {
    if (node?.kind === 'block' && typeof node.name === 'string' &&
        (node.rate === null || (Number.isFinite(node.rate) && node.rate >= 0))) {
      const block = { kind: 'block', name: node.name, rate: node.rate };
      if (Object.hasOwn(node, 'source')) {
        const { modelId, nodeId } = node.source ?? {};
        block.source = {
          modelId: typeof modelId === 'string' ? modelId : '', nodeId: typeof nodeId === 'string' ? nodeId : ''
        };
      }
      return block;
    }
    if (['series', 'parallel'].includes(node?.kind) && Array.isArray(node.children) && node.children.length >= 2) {
      const children = node.children.map(normalize);
      if (children.every(Boolean)) return { kind: node.kind, children };
    }
    return null;
  }

  function insert(root, path, mode, block) {
    if (!root) return block;
    if (!path.length) {
      const children = mode === 'before' ? [block, root] : [root, block];
      return { kind: mode === 'parallel' ? 'parallel' : 'series', children };
    }
    const [index, ...rest] = path;
    const children = [...root.children];
    if (mode === 'series' && !rest.length && root.kind === 'series') {
      children.splice(index, 0, block);
    } else {
      children[index] = insert(children[index], rest, mode, block);
    }
    return { ...root, children };
  }

  function remove(node, path) {
    if (!path.length) return null;
    const [index, ...rest] = path;
    const children = node.children.map((child, i) => i === index ? remove(child, rest) : child).filter(Boolean);
    return children.length === 1 ? children[0] : { ...node, children };
  }

  function reliability(node, time) {
    if (!node) return 1;
    if (node.kind === 'block') return node.rate === null ? NaN : Math.exp(-node.rate * time);
    const values = node.children.map(child => reliability(child, time));
    if (node.kind === 'series') return values.reduce((product, value) => product * value, 1);
    return values.reduce((result, value) => result + (1 - result) * value, 0);
  }

  function resolve(node, lookup) {
    if (!node) return null;
    if (node.kind !== 'block') return { ...node, children: node.children.map(child => resolve(child, lookup)) };
    if (!node.source) return node;
    const current = node.source.modelId && node.source.nodeId && lookup(node.source);
    return current ? { ...node, ...current } : { ...node, rate: null, sourceMissing: true };
  }

  function evaluate(node, time) {
    const seen = new Set();
    function check(item) {
      if (!item) return;
      if (item.kind !== 'block') {
        item.children.forEach(check);
        return;
      }
      if (item.sourceMissing) throw new Error(`‘${item.name}’ · SysML 원본을 찾을 수 없습니다.`);
      if (item.source) {
        const key = JSON.stringify([item.source.modelId, item.source.nodeId]);
        if (seen.has(key)) throw new Error(`‘${item.name}’ · 동일한 SysML 요소가 여러 블록에 있습니다. 독립성 가정을 확인하세요.`);
        seen.add(key);
      }
      if (item.rate === null) throw new Error(`‘${item.name}’ · 고장률을 입력하세요.`);
    }
    check(node);
    return reliability(node, time);
  }

  return { normalize, insert, remove, reliability, resolve, evaluate };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = RbdModel;
