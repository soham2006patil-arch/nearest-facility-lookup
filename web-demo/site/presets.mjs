function points(records) {
  return records.map(([id, x, y]) => ({ id, x, y }));
}

export const presets = {
  pruning: {
    name: 'Effective pruning',
    points: points([
      [8, -13, 6], [4, -8, 2], [21, -11, -5], [12, -3, 7],
      [3, -3, -4], [16, 1, 3], [9, 6, 7], [2, 10, 5],
      [14, 14, 1], [6, 6, -3], [18, 12, -6], [11, 1, -7],
    ]),
    query: { x: 8, y: -2 },
    bounds: { minX: -16, maxX: 16, minY: -8, maxY: 8 },
  },
  tie: {
    name: 'Equal-distance tie',
    // The first query in tests/data/split_tie.in.
    points: points([[1, -2, 0], [9, -2, 6], [2, 0, 2]]),
    query: { x: 0, y: 0 },
    bounds: { minX: -5, maxX: 5, minY: -2, maxY: 8 },
  },
};
