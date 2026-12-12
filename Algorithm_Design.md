# Case Study 190 · Algorithm design

## Problem and contract

Given a static set of *n* city facility records and *q* query coordinates, return one nearest facility per query. A record is `(id, x, y)`. Coordinates are integer metres in one local Cartesian coordinate system. All input facilities are eligible. Duplicate coordinates are legal because separate facilities can occupy the same site.

For query `(qx, qy)`, minimize the ordered pair `((x-qx)^2 + (y-qy)^2, id)` lexicographically. This gives the same ranking as Euclidean distance and picks the smallest ID on exact ties. Output the squared distance in m² to avoid rounding.

Read whitespace-separated decimal integers from standard input. A token consists of digits with an optional leading minus sign. Whitespace may include newlines.

```text
n q
id_1 x_1 y_1
...
id_n x_n y_n
qx_1 qy_1
...
qx_q qy_q
```

- Counts are in [0, 1,000,000]. IDs are unique integers in [1, 1,000,000,000].
- Both coordinates of every facility and query are in [-1,000,000,000, 1,000,000,000]. Queries outside the facilities' bounding box are valid.
- Print one `id squared_distance` per query in input order. Print `NONE` per query when there are no facilities. An empty query batch produces no output.
- Reject missing, malformed, extra, or out-of-range tokens and duplicate IDs with an error on standard error and exit status 2. The program validates the full input before producing output.

## Representation

Both methods own a contiguous array of facility records. The scan preserves input order. The k-d tree represents each subtree by a half-open interval `[lo, hi)`, with its root at the midpoint and children in the two remaining intervals. At even depths the split axis is x and at odd depths it is y. Sorting by the split coordinate and then by ID determines a unique median. The array stores the tree without pointers or separately allocated nodes.

## Pseudocode

```text
BUILD(A, lo, hi, axis):
    if hi - lo <= 1: return
    sort A[lo:hi] by (coordinate[axis], id)
    mid = lo + (hi - lo) // 2
    BUILD(A, lo, mid, 1 - axis)
    BUILD(A, mid + 1, hi, 1 - axis)

LOOKUP(A, query):
    best = (+infinity, +infinity)
    VISIT(0, length(A), x)
    return best or NONE if no point was visited

VISIT(lo, hi, axis):
    if lo == hi: return
    mid = lo + (hi - lo) // 2
    point = A[mid]
    best = min(best, (squared_distance(point, query), point.id))
    delta = query[axis] - point[axis]
    (near, far) = (left, right) if delta < 0 else (right, left)
    VISIT(near.lo, near.hi, other axis)
    if delta^2 <= best.distance_squared:
        VISIT(far.lo, far.hi, other axis)

LINEAR_SCAN(A, query):
    best = (+infinity, +infinity)
    for point in A:
        best = min(best, (squared_distance(point, query), point.id))
    return best or NONE if A is empty
```

## Correctness invariants

1. **Partition.** The left interval has split coordinates at most the root's, and the right interval has split coordinates at least the root's. Equal coordinates can appear on both sides.
2. **Coverage and balance.** The root and the two child intervals partition their parent. Recursive sorting only permutes records inside the child ranges. Child sizes differ by at most one, so the tree has logarithmic height even when all points coincide.
3. **Best so far.** After each examined node, `best` is the smallest (squared distance, ID) tuple among examined points. Updating with the minimum maintains this invariant in both methods.
4. **Safe pruning.** Every point in the far interval differs from the query by at least `abs(delta)` on the split axis. The squared distance is therefore at least `delta^2`. A strictly larger bound excludes all improvements. Equality can still hide a tied lower ID, so search it.
5. **Exact arithmetic.** Widen before subtracting. The maximum difference is 2 × 10⁹ and the maximum sum of squares is 8 × 10¹⁸, within signed 64-bit range.

Every candidate is examined or lies inside a safely pruned subtree. A pruned point cannot beat the incumbent at pruning time or any later, better incumbent. Recursion terminates as each child interval is smaller. The scan examines every candidate and directly implements the same ordering.

### Hand trace for a split-plane tie

Facilities are `(id=1, x=-2, y=0)`, `(9, -2, 6)`, and `(2, 0, 2)`. Query `(0, 0)` visits root ID 9 (distance² 40), then near ID 2 (distance² 4). The far bound is 4, so ID 1 is visited and wins with the same distance². Pruning at equality would return ID 2.

## Complexity and design choice

| Measure | Linear scan | Implicit k-d tree |
|---|---|---|
| Build from existing records, copying ownership | Θ(n) | O(n log² n) |
| One nonempty query | Θ(n) | Θ(v), where v is the number of examined points |
| Worst-case query | Θ(n) | Θ(n) |
| Retained point storage | Θ(n) | Θ(n) |
| Auxiliary query space | Θ(1) | O(log n) |

For the tree, level (i) has at most (n) records across disjoint ranges and sorts ranges of length about (n/2^i). Summing the per-range `std::sort` comparison bounds gives O(n log² n) comparison work. The build recursion uses O(log n) stack outside `std::sort`, whose implementation manages its own workspace. I/O storage is O(n + q) and ID validation uses an O(n) hash set and expected O(n) work under normal hashing. Benchmark build and query timings start after validation and generation.

Tree height bounds stack depth, while geometry controls how many branches are visited. A close incumbent and a far split plane give effective pruning. For co-located points the far bound never exceeds the incumbent distance², so this implementation visits all n points. Exact deduplication by coordinate, retaining the minimum ID, is valid if the input catalog remains available separately for other tasks.

The local metric assumes projection and integer rounding before input. Longitude/latitude are angular coordinates with longitude wraparound and latitude-dependent scale. An ellipsoidal geodesic is suitable for surface distance across a wider region, and road-network shortest path or travel time is suitable for routing. A new metric requires a compatible lower bound and a documented tie rule.

## References

- J. L. Bentley, “Multidimensional binary search trees used for associative searching,” Communications of the ACM 18(9), 1975, pp. 509–517. [Original paper](https://tildesites.bowdoin.edu/~ltoma/teaching/cs340/spring05/coursestuff/kdtree-bentley.pdf)
- ISO C++ draft, sorting complexity requirements. [Section alg.sort](https://eel.is/c++draft/alg.sort)
- GeographicLib, inverse geodesic and WGS84 ellipsoid. [GeodSolve documentation](https://geographiclib.sourceforge.io/html/GeodSolve.1.html)
