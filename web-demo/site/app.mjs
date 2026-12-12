import { buildTree, kdLookup, linearLookup, LIMIT, parseCoordinate } from './lookup.mjs';
import { createMap } from './map.mjs';
import { presets } from './presets.mjs';

const byId = id => document.getElementById(id);
const number = new Intl.NumberFormat('en-US');
const format = value => number.format(value);
const coordinates = point => `(${format(point.x)}, ${format(point.y)})`;
const state = {
  mode: 'kd', preset: 'pruning', points: [], query: null, selected: null,
  nextId: 1, bounds: null, tree: null, kd: null, linear: null, position: 0, timer: null,
};
const modeButtons = [...document.querySelectorAll('[data-mode]')];
const presetButtons = [...document.querySelectorAll('[data-preset]')];
const kdLegend = [...document.querySelectorAll('[data-kd-legend]')];
const inputs = { x: byId('query-x'), y: byId('query-y') };
const errors = byId('query-error');
const facilitySelect = byId('selected-facility');
const map = createMap(byId('city-map'), { query: setQuery, select: selectFacility });

const effectiveMode = () => state.mode === 'linear' ? 'linear' : 'kd';
const activeTrace = () => state[effectiveMode()];

function stop() {
  clearInterval(state.timer);
  state.timer = null;
}

function solve() {
  state.kd = kdLookup(state.tree, state.query);
  state.linear = linearLookup(state.points, state.query);
}

function showInitialFrame() {
  const { events } = activeTrace();
  const equality = state.preset === 'tie' && effectiveMode() === 'kd'
    ? events.findIndex(event => event.type === 'search-far' && event.bound === event.best.distance)
    : -1;
  state.position = equality >= 0 ? equality + 1 : events.length;
}

function loadPreset(key) {
  stop();
  const preset = presets[key];
  state.preset = key;
  state.points = [...preset.points];
  state.query = { ...preset.query };
  state.bounds = preset.bounds;
  state.selected = null;
  state.nextId = Math.max(0, ...state.points.map(point => point.id)) + 1;
  if (state.mode === 'linear') state.mode = 'kd';
  rebuild();
  syncQueryFields();
}

function rebuild() {
  state.tree = buildTree(state.points);
  solve();
  showInitialFrame();
  syncFacilitySelect();
  render();
}

function setQuery(query) {
  stop();
  state.query = query;
  state.preset = null;
  solve();
  showInitialFrame();
  syncQueryFields();
  render();
}

function syncQueryFields() {
  for (const axis of ['x', 'y']) {
    inputs[axis].value = state.query[axis];
    inputs[axis].removeAttribute('aria-invalid');
  }
  errors.hidden = true;
}

function syncFacilitySelect() {
  const placeholder = new Option(state.points.length ? 'Choose a facility' : 'No facilities', '');
  facilitySelect.replaceChildren(placeholder, ...state.points.map(point =>
    new Option(`#${point.id}  ${coordinates(point)}`, point.id)));
  facilitySelect.disabled = state.points.length === 0;
  facilitySelect.value = state.selected ?? '';
}

function selectFacility(id) {
  state.selected = id;
  facilitySelect.value = id ?? '';
  render();
}

function describe(event) {
  if (!event) return 'Choose Play to animate the search, or Step to advance one decision.';
  if (event.type === 'done') {
    if (!event.best) return 'The dataset is empty. There is no nearest facility to return.';
    return `Search complete. Facility #${event.best.point.id} wins after checking ${event.examined} ${event.examined === 1 ? 'point' : 'points'}.`;
  }
  if (event.type === 'prune') {
    return `Skip the far region at the ${event.axis.toUpperCase()} split. Its closest possible squared distance (${format(event.bound)}) exceeds our best (${format(event.best.distance)}).`;
  }
  if (event.type === 'search-far') {
    const bound = format(event.bound);
    const best = format(event.best.distance);
    return event.bound === event.best.distance
      ? `The split bound equals the best d² (${bound} = ${best}). Check the far region for a tie with a smaller ID.`
      : `Check the far region. Its split bound (${bound}) is smaller than the best d² (${best}).`;
  }
  const checked = `Check #${event.point.id} at ${coordinates(event.point)}. d² = ${format(event.distance)}.`;
  if (event.best === event.previous) {
    const reason = event.distance === event.best.distance ? 'has the smaller ID' : 'is closer';
    return `${checked} #${event.best.point.id} ${reason}, so it stays best.`;
  }
  if (event.previous?.distance === event.distance) {
    return `${checked} It ties #${event.previous.point.id} and takes the lead with a smaller ID.`;
  }
  return `${checked} ${event.previous ? 'It is closer and becomes the best.' : 'It is the first candidate.'}`;
}

function makeTable(headers, rows) {
  const table = document.createElement('table');
  const header = table.createTHead().insertRow();
  for (const label of headers) {
    const cell = document.createElement('th');
    cell.scope = 'col';
    cell.textContent = label;
    header.append(cell);
  }
  const body = table.createTBody();
  for (const [label, ...values] of rows) {
    const row = body.insertRow();
    const cell = document.createElement('th');
    cell.scope = 'row';
    cell.textContent = label;
    row.append(cell);
    for (const value of values) row.insertCell().textContent = value;
  }
  return table;
}

function renderResults(frame) {
  const compare = state.mode === 'compare';
  const final = compare || frame?.type === 'done';
  const best = compare ? state.kd.best : frame?.best;
  const agree = state.kd.best?.point.id === state.linear.best?.point.id &&
    state.kd.best?.distance === state.linear.best?.distance;
  byId('result-status').textContent = compare ? (agree ? 'Both agree' : 'Answers differ') :
    final ? 'Final result' : frame ? 'In progress' : 'Ready';
  byId('winner').dataset.empty = String(!best);
  byId('winner-label').textContent = final ? 'Winning facility' : 'Best so far';
  byId('winner-id').textContent = best ? `#${best.point.id}` : final ? 'No facility' : 'Awaiting search';
  byId('winner-coordinates').textContent = best ? coordinates(best.point) : '';
  const distance = best ? format(best.distance) : '—';
  byId('distance').textContent = distance;
  byId('distance').dataset.long = String(distance.length > 8);
  byId('examined').textContent = `${format(frame?.examined ?? 0)} / ${format(state.points.length)}`;
  byId('metrics').hidden = compare;
  byId('comparison').hidden = !compare;
  if (compare) {
    const rows = [['KD-tree', state.kd], ['Linear scan', state.linear]].map(([name, result]) => [
      name, result.best ? `#${result.best.point.id}` : 'None',
      result.best ? format(result.best.distance) : '—', format(result.examined),
    ]);
    byId('comparison').replaceChildren(makeTable(['Method', 'Facility', 'd²', 'Examined'], rows));
  }
}

function render() {
  const { events } = activeTrace();
  const played = events.slice(0, state.position);
  const frame = played.at(-1);
  const visits = played.filter(event => event.type === 'visit');
  const isKD = effectiveMode() === 'kd';
  const running = state.timer !== null;

  for (const button of modeButtons) button.setAttribute('aria-pressed', String(button.dataset.mode === state.mode));
  for (const button of presetButtons) button.setAttribute('aria-pressed', String(button.dataset.preset === state.preset));
  for (const item of kdLegend) item.hidden = !isKD;
  byId('facility-count').textContent = `${state.points.length} ${state.points.length === 1 ? 'facility' : 'facilities'}`;
  byId('remove-facility').disabled = state.selected === null;
  byId('add-facility').disabled = state.nextId > LIMIT;

  byId('trace-method').textContent = isKD ? '· KD-tree' : '· Linear scan';
  byId('trace-progress').textContent = `Step ${state.position} of ${events.length}`;
  byId('play').disabled = running;
  byId('pause').disabled = !running;
  byId('step').disabled = running || state.position >= events.length;
  byId('reset-trace').disabled = !running && state.position === 0;
  const caption = byId('trace-caption');
  const message = describe(frame);
  if (caption.textContent !== message) caption.textContent = message;
  caption.dataset.decision = frame?.type === 'search-far' && frame.bound === frame.best.distance
    ? 'equality' : frame?.type ?? 'ready';
  const items = visits.map(visit => {
    const item = document.createElement('li');
    item.textContent = `#${visit.point.id}`;
    if (visit === frame) item.setAttribute('aria-current', 'step');
    return item;
  });
  byId('visit-order').replaceChildren(...items);
  byId('visit-empty').hidden = visits.length > 0;
  byId('visit-empty').textContent = frame?.type === 'done' ? 'No facilities visited' : 'Ready to check facilities';
  renderResults(frame);
  map.render({
    points: state.points, query: state.query, bounds: state.bounds, selected: state.selected,
    tree: isKD ? state.tree : null, events: played, active: frame, best: frame?.best,
  });
}

function advance() {
  const { events } = activeTrace();
  state.position = Math.min(state.position + 1, events.length);
  if (state.position === events.length) stop();
  render();
}

for (const button of modeButtons) {
  button.addEventListener('click', () => {
    if (button.dataset.mode === state.mode) return;
    stop();
    state.mode = button.dataset.mode;
    showInitialFrame();
    render();
  });
}
for (const button of presetButtons) button.addEventListener('click', () => loadPreset(button.dataset.preset));
byId('play').addEventListener('click', () => {
  if (state.position === activeTrace().events.length) state.position = 0;
  state.timer = setInterval(advance, 720);
  advance();
});
byId('pause').addEventListener('click', () => { stop(); render(); });
byId('step').addEventListener('click', advance);
byId('reset-trace').addEventListener('click', () => { stop(); state.position = 0; render(); });

byId('query-form').addEventListener('submit', event => {
  event.preventDefault();
  const x = parseCoordinate(inputs.x.value);
  const y = parseCoordinate(inputs.y.value);
  if (x === null || y === null) {
    errors.textContent = 'Enter whole numbers from −1,000,000,000 to 1,000,000,000.';
    errors.hidden = false;
    for (const [input, value] of [[inputs.x, x], [inputs.y, y]]) {
      input.setAttribute('aria-invalid', String(value === null));
    }
    (x === null ? inputs.x : inputs.y).focus();
    return;
  }
  setQuery({ x, y });
});

facilitySelect.addEventListener('change', () => selectFacility(Number(facilitySelect.value) || null));
byId('add-facility').addEventListener('click', () => {
  stop();
  state.preset = null;
  state.selected = state.nextId;
  state.points.push({ id: state.nextId++, ...state.query });
  rebuild();
});
byId('remove-facility').addEventListener('click', () => {
  if (state.selected === null) return;
  stop();
  state.preset = null;
  state.points = state.points.filter(point => point.id !== state.selected);
  state.selected = null;
  rebuild();
});
byId('reset-example').addEventListener('click', () => {
  state.mode = 'kd';
  loadPreset('pruning');
});

async function showEvidence() {
  const insight = byId('benchmark-insight');
  try {
    const response = await fetch('./evidence/summary.csv');
    if (!response.ok) throw new Error('Benchmark summary unavailable');
    const [header, ...lines] = (await response.text()).trim().split(/\r?\n/);
    const keys = header.split(',');
    const all = lines.map(line => Object.fromEntries(line.split(',').map((value, i) => [keys[i], value])));
    const find = (distribution, n) => all.find(row => row.distribution === distribution && Number(row.n) === n);
    const uniformLarge = find('uniform', 65_536);
    const records = [find('uniform', 32), uniformLarge, find('clustered', 65_536), find('coincident', 65_536)];
    const rows = records.map(row => [
      `${row.distribution[0].toUpperCase() + row.distribution.slice(1)} · ${format(Number(row.n))}`,
      (Number(row.kd_query_ns_median) / 1_000).toFixed(3),
      (Number(row.linear_query_ns_median) / 1_000).toFixed(3),
      Number(row.kd_mean_examined).toLocaleString('en-US', { maximumFractionDigits: 1 }),
      format(Number(row.linear_examined)),
    ]);
    const table = makeTable(['Distribution · facilities', 'KD-tree µs / query', 'Linear µs / query', 'KD mean visits', 'Linear visits'], rows);
    table.setAttribute('aria-label', 'Selected rows from the saved C++ benchmark');
    byId('benchmark-table').replaceChildren(table);
    const tree = document.createElement('p');
    tree.textContent = `A KD-tree can repay its build cost on a static catalog with many queries. For the saved 65,536-point uniform workload, the measured crossover was about ${uniformLarge.strict_break_even_queries} queries per build.`;
    const scan = document.createElement('p');
    scan.textContent = 'Linear scan is a good fit for small catalogs, frequent rebuilds, or co-located facilities. In the co-located run, the KD-tree also examined every point.';
    insight.replaceChildren(tree, scan);
  } catch {
    insight.textContent = 'The summary table could not load. The saved graph and download are available below.';
  }
}

const evidence = byId('benchmark');
evidence.addEventListener('toggle', function loadOnOpen() {
  if (!evidence.open) return;
  evidence.removeEventListener('toggle', loadOnOpen);
  showEvidence();
});
loadPreset('pruning');
