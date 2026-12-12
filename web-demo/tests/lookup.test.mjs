import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';
import { buildTree, kdLookup, linearLookup, parseCoordinate } from '../site/lookup.mjs';
import { presets } from '../site/presets.mjs';

const directory = new URL('../../tests/data/', import.meta.url);
const answer = result => result.best ? `${result.best.point.id} ${result.best.distance}\n` : 'NONE\n';
const visits = result => result.events.filter(event => event.type === 'visit').map(event => event.point.id);

for (const filename of readdirSync(directory).filter(name => name.endsWith('.in'))) {
  test(`Both browser searches match C++ fixture ${filename}`, () => {
    const [counts, ...lines] = readFileSync(new URL(filename, directory), 'utf8').trim().split(/\r?\n/);
    const [n, q] = counts.split(/\s+/).map(Number);
    assert.equal(lines.length, n + q);
    const points = lines.slice(0, n).map(row => {
      const [id, x, y] = row.split(/\s+/).map(Number);
      return { id, x, y };
    });
    const queries = lines.slice(n).map(row => {
      const [x, y] = row.split(/\s+/).map(Number);
      return { x, y };
    });
    const expected = readFileSync(new URL(filename.replace(/\.in$/, '.expected'), directory), 'utf8');
    const tree = buildTree(points);
    assert.equal(queries.map(query => answer(kdLookup(tree, query))).join(''), expected);
    assert.equal(queries.map(query => answer(linearLookup(points, query))).join(''), expected);
  });
}

test('The tie trace opens the far branch on equality and the smaller ID takes over', () => {
  const { points, query } = presets.tie;
  const kd = kdLookup(buildTree(points), query);
  const linear = linearLookup(points, query);
  assert.deepEqual(visits(kd), [9, 2, 1]);
  assert.deepEqual(visits(linear), [1, 9, 2]);
  const farIndex = kd.events.findIndex(event => event.type === 'search-far');
  const far = kd.events[farIndex];
  assert.equal(far.bound, 4n);
  assert.equal(far.best.distance, 4n);
  assert.equal(far.best.point.id, 2);
  assert.equal(kd.events[farIndex + 1].best.point.id, 1);
  assert.equal(kd.examined, linear.examined);
});

test('Pruning and visit counts reflect the actual search', () => {
  const { points, query } = presets.pruning;
  const kd = kdLookup(buildTree(points), query);
  const linear = linearLookup(points, query);
  assert.equal(answer(kd), '6 5\n');
  assert.equal(answer(linear), answer(kd));
  assert.deepEqual(visits(linear), points.map(point => point.id));
  assert.equal(kd.examined, visits(kd).length);
  assert.ok(kd.examined < linear.examined);
  assert.ok(kd.events.some(event => event.type === 'prune'));
});

test('All coincident facilities are examined and the smallest ID wins', () => {
  const points = [8, 2, 4, 6].map(id => ({ id, x: 5, y: -2 }));
  const query = { x: 5, y: -2 };
  for (const result of [kdLookup(buildTree(points), query), linearLookup(points, query)]) {
    assert.equal(answer(result), '2 0\n');
    assert.equal(result.examined, points.length);
  }
});

test('Coordinate inputs accept the full integer range and reject invalid tokens', () => {
  assert.equal(parseCoordinate('-1000000000'), -1_000_000_000);
  assert.equal(parseCoordinate('1000000000'), 1_000_000_000);
  assert.equal(parseCoordinate(' -0 '), 0);
  for (const invalid of ['1000000001', '-1000000001', '+1', '1.2', '1e2', '1,000', '']) {
    assert.equal(parseCoordinate(invalid), null);
  }
});
