# Hand-worked CLI fixtures

Each input has an adjacent exact expected stdout file.

- `example` covers a batch of six queries. IDs 3 and 40 share (0, 0), so query (0, 0) returns `3 0`. Query (2, 2) gives d² = 8 to IDs 3, 5, 7 and 40, so ID 3 wins. Query (−5, 0) is outside the facility bounds and returns `9 1`.
- `split_tie` makes the correct ID lie on the far side of a split where the plane bound equals the current nearest squared distance. Query (0, 0) returns `1 4`. Query (−2, 3) is closest to ID 2 at (0, 2), so it returns `2 5`.
- `boundary` has one facility. Its first query spans the full valid range along both axes, giving d² = 8,000,000,000,000,000,000. The second query hits the same point exactly.
- `empty` returns `NONE` for each of two valid queries.
- `no_queries` produces an empty output file even with a populated catalog.
