// Mirrors the ordering and branch condition in FacilityLookup.hpp.
export const LIMIT = 1_000_000_000;

export function parseCoordinate(text) {
  const value = text.trim();
  if (!/^-?\d+$/.test(value)) return null;
  const number = Number(value);
  return Number.isInteger(number) && Math.abs(number) <= LIMIT ? number || 0 : null;
}

function square(delta) {
  const exact = BigInt(delta);
  return exact * exact;
}

export function buildTree(points) {
  function build(items, axis) {
    if (items.length === 0) return null;
    items.sort((a, b) => a[axis] - b[axis] || a.id - b.id);
    const mid = Math.floor(items.length / 2);
    const nextAxis = axis === 'x' ? 'y' : 'x';
    return {
      point: items[mid],
      axis,
      left: build(items.slice(0, mid), nextAxis),
      right: build(items.slice(mid + 1), nextAxis),
    };
  }
  return build([...points], 'x');
}

function traceSearch(query, visitPoints) {
  let best = null;
  let examined = 0;
  const events = [];

  function visit(point, axis = null) {
    const distance = square(query.x - point.x) + square(query.y - point.y);
    const previous = best;
    if (best === null || distance < best.distance ||
        (distance === best.distance && point.id < best.point.id)) {
      best = { point, distance };
    }
    examined += 1;
    events.push({ type: 'visit', point, axis, distance, previous, best, examined });
  }

  function considerFar(node, far, bound) {
    const type = bound > best.distance ? 'prune' : 'search-far';
    events.push({
      type, point: node.point, axis: node.axis, farId: far.point.id, bound, best, examined,
    });
    return type === 'search-far';
  }

  visitPoints(visit, considerFar);
  events.push({ type: 'done', best, examined });
  return { best, examined, events };
}

export function linearLookup(points, query) {
  return traceSearch(query, visit => points.forEach(point => visit(point)));
}

export function kdLookup(tree, query) {
  return traceSearch(query, (visit, considerFar) => {
    function search(node) {
      if (!node) return;
      visit(node.point, node.axis);
      const delta = query[node.axis] - node.point[node.axis];
      const [near, far] = delta < 0 ? [node.left, node.right] : [node.right, node.left];
      search(near);
      if (far && considerFar(node, far, square(delta))) search(far);
    }
    search(tree);
  });
}
