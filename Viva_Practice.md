# Individual viva practice

Prepare to sketch a split, calculate a squared distance, derive the pruning rule and explain one measured result in your own words.

1. **What exactly does the service optimize?** It minimizes the pair (squared Euclidean distance, facility ID) in lexicographic order. Coordinates are integer metres in a common local projection. The answer is one ID and the squared distance in m².
2. **Where does the tree live?** A subtree occupies an interval in a single vector. Its root is the midpoint. Its left and right child ranges are implicit and the axis alternates with depth.
3. **Why can you prune a far subtree?** Its points are at least as far away in the split coordinate as the query is from the split plane. The full squared distance is at least as large. Prune when this lower bound exceeds the current squared distance.
4. **What goes wrong if you prune on equality?** With query (0, 0), root ID 9 at (−2, 6), and near ID 2 at (0, 2), the incumbent is (4, 2). The plane bound is 4. Far ID 1 at (−2, 0) ties the distance and wins on ID.
5. **Can a balanced tree still take linear time?** Yes. If all points share the same coordinate, the plane lower bound never exceeds the distance to the incumbent. The algorithm can visit all n records even with a logarithmic recursion depth.
6. **Why is construction O(n log² n)?** This version sorts each range at each level. A level has at most n records spread across smaller ranges. There are logarithmically many levels. Median selection is a possible follow-up to reduce comparison work.
7. **How was correctness checked independently?** Precomputed hand examples validate exact outputs. A separate Python oracle minimizes tuples using arbitrary-precision arithmetic. It checks both programs on randomized, clustered, collinear and co-located cases. Timed runs also compare each output against the scan.
8. **What explains the two very different large-case timings?** For 65,536 uniform facilities, only about 22 tree nodes were examined per query. For 65,536 co-located facilities, the tree visited all of them and paid the cost of recursive traversal. Balance controls depth while geometry controls pruning.
9. **When does the tree pay off?** Estimate build time plus query count times per-query latency for each method. In the measured 65,536-point uniform case the crossover was about 968 queries. Below it the scan can cost less overall. Remeasure for a different workload.
10. **What would you test next?** Replay real queries, distinguish queries within clusters from queries in gaps, and compare p50 and p95 latency across rebuild rates. For a wider geographic region, validate an appropriate geodesic metric or a road-network objective and design a compatible bound.
