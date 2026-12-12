import { LIMIT } from './lookup.mjs';

const NS = 'http://www.w3.org/2000/svg';
const blue = '#2559d6';

function svg(tag, attrs = {}, label) {
  const node = document.createElementNS(NS, tag);
  for (const [name, value] of Object.entries(attrs)) node.setAttribute(name, value);
  if (label !== undefined) node.textContent = label;
  return node;
}

function line(x1, y1, x2, y2, attrs) {
  return svg('line', { x1, y1, x2, y2, ...attrs });
}

function rect(x, y, width, height, attrs) {
  return svg('rect', { x, y, width, height, ...attrs });
}

function text(x, y, label, attrs = {}) {
  return svg('text', { x, y, ...attrs }, label);
}

function projection(width, height, bounds, points, query) {
  const plot = { left: 34, right: width - 12, top: 10, bottom: height - 26 };
  let { minX, maxX, minY, maxY } = bounds;
  for (const point of [...points, query]) {
    minX = Math.min(minX, point.x - 1);
    maxX = Math.max(maxX, point.x + 1);
    minY = Math.min(minY, point.y - 1);
    maxY = Math.max(maxY, point.y + 1);
  }
  const plotWidth = plot.right - plot.left;
  const plotHeight = plot.bottom - plot.top;
  const scale = Math.min(plotWidth / (maxX - minX), plotHeight / (maxY - minY));
  const cx = (minX + maxX) / 2;
  const cy = (minY + maxY) / 2;
  const mx = (plot.left + plot.right) / 2;
  const my = (plot.top + plot.bottom) / 2;
  const x = n => mx + (n - cx) * scale;
  const y = n => my - (n - cy) * scale;
  const worldX = n => cx + (n - mx) / scale;
  const worldY = n => cy - (n - my) / scale;
  return {
    plot, scale, x, y, worldX, worldY,
    bounds: {
      minX: worldX(plot.left), maxX: worldX(plot.right),
      minY: worldY(plot.bottom), maxY: worldY(plot.top),
    },
  };
}

function cityBackdrop(layer, p) {
  const { left, top, right, bottom } = p.plot;
  const width = right - left;
  const height = bottom - top;
  const x = n => left + n * width;
  const y = n => top + n * height;
  const xs = [0, .13, .27, .39, .51, .63, .76, .89, 1];
  const ys = [0, .17, .35, .53, .73, .88, 1];
  const scene = [rect(left, top, width, height, { fill: '#fcfdff' })];
  const gutter = width < 500 ? 3 : 5;
  for (let row = 0; row < ys.length - 1; row += 1) {
    for (let col = 0; col < xs.length - 1; col += 1) {
      const block = rect(
        x(xs[col]) + gutter, y(ys[row]) + gutter,
        x(xs[col + 1]) - x(xs[col]) - 2 * gutter,
        y(ys[row + 1]) - y(ys[row]) - 2 * gutter,
        { rx: 2, fill: (row + col) % 3 === 0 ? '#edf1f5' : '#f1f4f7', stroke: '#e7ecf2' },
      );
      scene.push(block);
      if ((row * 2 + col) % 5 === 1) {
        scene.push(line(
          x(xs[col]) + gutter * 2, y((ys[row] + ys[row + 1]) / 2),
          x(xs[col + 1]) - gutter * 2, y((ys[row] + ys[row + 1]) / 2),
          { stroke: '#e0e7ef', 'stroke-dasharray': '2 3' },
        ));
      }
    }
  }
  const river = `M ${x(.21)} ${y(-.03)} C ${x(.25)} ${y(.20)} ${x(.21)} ${y(.28)} ${x(.27)} ${y(.46)}
    S ${x(.38)} ${y(.69)} ${x(.35)} ${y(.82)} S ${x(.33)} ${y(.94)} ${x(.38)} ${y(1.05)}`;
  scene.push(svg('path', { d: river, fill: 'none', stroke: '#fff', 'stroke-width': width < 500 ? 11 : 19 }));
  scene.push(svg('path', { d: river, fill: 'none', stroke: '#e4ebf3', 'stroke-width': width < 500 ? 8 : 15 }));
  for (const [start, end, level] of [[.20, .28, .35], [.29, .39, .73]]) {
    scene.push(line(x(start), y(level), x(end), y(level), { stroke: '#fff', 'stroke-width': 4 }));
  }
  if (width >= 510) {
    scene.push(text(x(.69), y(.11), 'NORTH QUARTER', { class: 'district' }));
    scene.push(text(x(.06), y(.93), 'SOUTH BANK', { class: 'district' }));
    scene.push(text(x(.72), y(.82), 'MARKET DISTRICT', { class: 'district' }));
  }
  layer.replaceChildren(...scene);
}

const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });

function grid(gridLayer, labelLayer, p) {
  const { plot, bounds } = p;
  const desired = 44 / p.scale;
  const decade = 10 ** Math.floor(Math.log10(desired));
  const step = Math.max(1, decade * [1, 2, 5, 10].find(value => value >= desired / decade));
  const lines = [];
  const labels = [];
  for (let n = Math.ceil(bounds.minX / step) * step; n <= bounds.maxX; n += step) {
    const x = p.x(n);
    lines.push(line(x, plot.top, x, plot.bottom, { stroke: n === 0 ? '#aab7ca' : '#dce4ee' }));
    if (x < plot.right - 19 && x > plot.left + 11) {
      labels.push(text(x, plot.bottom + 16, compact.format(n), { class: 'map-tick', 'text-anchor': 'middle' }));
    }
  }
  for (let n = Math.ceil(bounds.minY / step) * step; n <= bounds.maxY; n += step) {
    const y = p.y(n);
    lines.push(line(plot.left, y, plot.right, y, { stroke: n === 0 ? '#aab7ca' : '#dce4ee' }));
    if (y >= plot.top + 8) labels.push(text(plot.left - 6, y + 3, compact.format(n), { class: 'map-tick', 'text-anchor': 'end' }));
  }
  labels.push(
    text(plot.right - 1, plot.bottom + 16, 'X', { class: 'map-axis', 'text-anchor': 'end' }),
    text(plot.left - 6, plot.top + 1, 'Y', { class: 'map-axis', 'text-anchor': 'end' }),
  );
  gridLayer.replaceChildren(...lines, rect(plot.left, plot.top, plot.right - plot.left, plot.bottom - plot.top, {
    fill: 'none', stroke: '#d9e2ee',
  }));
  labelLayer.replaceChildren(...labels);
}

function treeRegions(tree, bounds) {
  const regions = new Map();
  function walk(node, region) {
    if (!node) return;
    regions.set(node.point.id, { node, region });
    if (node.axis === 'x') {
      walk(node.left, { ...region, maxX: node.point.x });
      walk(node.right, { ...region, minX: node.point.x });
    } else {
      walk(node.left, { ...region, maxY: node.point.y });
      walk(node.right, { ...region, minY: node.point.y });
    }
  }
  walk(tree, bounds);
  return regions;
}

function renderTree(regionLayer, splitLayer, p, tree, events, active) {
  const regions = treeRegions(tree, p.bounds);
  const shapes = [];
  for (const event of events) {
    const checkingFar = active === event && event.type === 'search-far';
    if (event.type !== 'prune' && !checkingFar) continue;
    const { region } = regions.get(event.farId);
    const x = p.x(region.minX);
    const y = p.y(region.maxY);
    const width = p.x(region.maxX) - x;
    const height = p.y(region.minY) - y;
    if (width <= 0 || height <= 0) {
      shapes.push(line(x, y, x + width, y + height, {
        stroke: checkingFar ? blue : '#71849f', 'stroke-width': 3,
        'stroke-dasharray': '3 3', 'data-region': checkingFar ? 'far' : 'pruned',
      }));
      continue;
    }
    if (checkingFar) {
      shapes.push(rect(x, y, width, height, {
        fill: blue, 'fill-opacity': '.07', stroke: blue, 'stroke-opacity': '.85',
        'stroke-width': 2, 'stroke-dasharray': '7 4', 'data-region': 'far',
      }));
    } else {
      shapes.push(rect(x, y, width, height, {
        fill: 'url(#pruned-pattern)', stroke: '#9baac0', 'stroke-width': 1, 'data-region': 'pruned',
      }));
    }
  }
  const splits = [];
  for (const { node, region } of regions.values()) {
    if (!node.left && !node.right) continue;
    const current = active?.point?.id === node.point.id;
    const attributes = {
      stroke: current ? blue : '#5d708f', 'stroke-opacity': current ? '1' : '.53',
      'stroke-width': current ? 2 : 1.2, 'stroke-dasharray': node.axis === 'x' ? '7 4' : '2 4',
      'data-axis': node.axis, 'data-split-id': node.point.id,
    };
    const split = node.axis === 'x'
      ? line(p.x(node.point.x), p.y(region.minY), p.x(node.point.x), p.y(region.maxY), attributes)
      : line(p.x(region.minX), p.y(node.point.y), p.x(region.maxX), p.y(node.point.y), attributes);
    splits.push(split);
  }
  regionLayer.replaceChildren(...shapes);
  splitLayer.replaceChildren(...splits);
}

function positionLabel(x, y, length, plot, occupied) {
  const width = length * 6.4 + 4;
  const options = [[x + 11, y - 10], [x + 11, y + 20], [x - width - 11, y - 10], [x - width - 11, y + 20]];
  const boxes = options.map(([left, base]) => {
    const labelX = Math.min(plot.right - width - 1, Math.max(plot.left + 1, left));
    const labelY = Math.min(plot.bottom - 2, Math.max(plot.top + 11, base));
    return { left: labelX, right: labelX + width, top: labelY - 11, bottom: labelY + 3, baseline: labelY };
  });
  const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left)) *
    Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top));
  const score = box => occupied.reduce((total, other) => total + overlap(box, other), 0);
  const best = boxes.reduce((chosen, box) => score(box) < score(chosen) ? box : chosen);
  occupied.push(best);
  return [best.left, best.baseline];
}

function renderMarkers(layer, queryLayer, answerLayer, p, state) {
  const pointGroups = groupPoints(state.points);
  const visited = new Set(state.events.filter(event => event.type === 'visit').map(event => event.point.id));
  const activeId = state.active?.type === 'visit' ? state.active.point.id : null;
  const best = state.best?.point;
  const qx = p.x(state.query.x);
  const qy = p.y(state.query.y);
  const markers = [...pointGroups.values()].map(group => ({
    group, x: p.x(group[0].x), y: p.y(group[0].y), isBest: group.some(point => point.id === best?.id),
  }));
  const occupied = [{ left: qx - 12, right: qx + 12, top: qy - 13, bottom: qy + 13 }];
  for (const { x, y } of markers) occupied.push({ left: x - 9, right: x + 9, top: y - 10, bottom: y + 10 });
  markers.sort((a, b) => Number(b.isBest) - Number(a.isBest));
  const elements = [];
  for (const { group, x, y, isBest } of markers) {
    const selected = group.some(point => point.id === state.selected);
    const active = group.some(point => point.id === activeId);
    const checked = group.some(point => visited.has(point.id));
    const ids = group.map(point => point.id);
    const orderedIds = isBest ? [best.id, ...ids.filter(id => id !== best.id)] : ids;
    const abbreviation = id => id >= 100_000 ? compact.format(id) : id;
    const shown = orderedIds.slice(0, 2).map(id => `#${abbreviation(id)}`).join(' · ');
    const label = group.length > 2 ? `${shown} +${group.length - 2}` : shown;
    const [tx, ty] = positionLabel(x, y, label.length, p.plot, occupied);
    const item = svg('g', { class: 'map-facility', 'data-facility-ids': ids.join(',') });
    item.append(svg('title', {}, `Facility ${ids.map(id => '#' + id).join(', ')} at (${group[0].x}, ${group[0].y})`));
    item.append(svg('circle', { cx: x, cy: y, r: 14, fill: 'transparent' }));
    if (selected) item.append(rect(x - 11, y - 11, 22, 22, { rx: 3, fill: 'none', stroke: '#475870', 'stroke-dasharray': '2 2' }));
    if (active || isBest) {
      item.append(svg('circle', { cx: x, cy: y, r: active ? 11 : 10, fill: '#e5eeff', stroke: blue, 'stroke-width': 1 }));
    }
    item.append(svg('circle', {
      cx: x, cy: y, r: isBest ? 6.8 : 5.8, fill: isBest ? blue : 'white',
      stroke: isBest ? 'white' : checked ? '#344967' : '#657792', 'stroke-width': 1.7, class: 'marker-outer',
    }));
    if (isBest) {
      item.append(svg('path', { d: `M${x - 3.2} ${y + .1}l2.1 2.1 4.3-4.4`, fill: 'none', stroke: 'white', 'stroke-width': 1.4, 'stroke-linecap': 'round' }));
    } else if (checked) {
      item.append(svg('circle', { cx: x, cy: y, r: 1.8, fill: '#475870' }));
    }
    item.append(text(tx, ty, label, { class: `marker-label${isBest ? ' is-best' : ''}` }));
    elements.unshift(item);
  }
  layer.replaceChildren(...elements);

  const [tx, ty] = positionLabel(qx, qy, 5, p.plot, occupied);
  const overlap = best?.x === state.query.x && best?.y === state.query.y;
  const query = svg('g', { 'data-query-marker': '', 'pointer-events': 'none' });
  query.append(
    svg('title', {}, `Query at (${state.query.x}, ${state.query.y})`),
    svg('path', {
      d: `M${qx} ${qy - 10}l10 10-10 10-10-10Z`,
      fill: overlap ? 'none' : 'white', stroke: blue, 'stroke-width': 2, 'stroke-linejoin': 'round',
    }),
    text(tx, ty, 'Query', { class: 'marker-label is-best' }),
  );
  if (!overlap) {
    query.append(svg('path', { d: `M${qx - 3} ${qy}h6m-3-3v6`, fill: 'none', stroke: blue, 'stroke-width': 1.4 }));
  }
  queryLayer.replaceChildren(query);
  answerLayer.replaceChildren(...(best && !overlap ? [
    line(qx, qy, p.x(best.x), p.y(best.y), { stroke: 'white', 'stroke-width': 4 }),
    line(qx, qy, p.x(best.x), p.y(best.y), { stroke: blue, 'stroke-width': 2, 'data-winning-line': '' }),
  ] : []));
}

function groupPoints(points) {
  const groups = new Map();
  for (const point of points) {
    const key = `${point.x},${point.y}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(point);
  }
  return groups;
}

export function createMap(root, actions) {
  const layer = id => root.querySelector(`#${id}`);
  let p;
  let state;

  function render(next) {
    state = next;
    const { width, height } = root.getBoundingClientRect();
    if (width < 60 || height < 50) return;
    p = projection(width, height, next.bounds, next.points, next.query);
    const { left, right, top, bottom } = p.plot;
    root.setAttribute('viewBox', `0 0 ${width} ${height}`);
    const clip = layer('plot-clip-rect');
    for (const [name, value] of Object.entries({ x: left, y: top, width: right - left, height: bottom - top })) {
      clip.setAttribute(name, value);
    }
    cityBackdrop(layer('city-background'), p);
    grid(layer('grid-lines'), layer('axis-labels'), p);
    renderTree(layer('regions'), layer('split-lines'), p, next.tree, next.events, next.active);
    renderMarkers(layer('facilities'), layer('query-marker'), layer('answer-line'), p, next);
  }

  new ResizeObserver(() => { if (state) render(state); }).observe(root);
  root.addEventListener('click', event => {
    const marker = event.target.closest('[data-facility-ids]');
    if (marker) {
      const ids = marker.dataset.facilityIds.split(',').map(Number);
      const index = ids.indexOf(state.selected);
      actions.select(ids[(index + 1) % ids.length]);
      return;
    }
    const box = root.getBoundingClientRect();
    const x = event.clientX - box.left;
    const y = event.clientY - box.top;
    if (!p || x < p.plot.left || x > p.plot.right || y < p.plot.top || y > p.plot.bottom) return;
    const snap = value => Math.min(LIMIT, Math.max(-LIMIT, Math.round(value))) || 0;
    actions.query({ x: snap(p.worldX(x)), y: snap(p.worldY(y)) });
  });

  return { render };
}
