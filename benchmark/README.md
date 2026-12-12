# Benchmark and validation evidence

## Experiment

The C++ harness in [benchmark.cpp](benchmark.cpp) runs four facility counts (32, 256, 4,096 and 65,536) for each distribution. Each case uses 1,024 fixed queries and seven timing repeats. Facility IDs run from n down to 1 so the minimum ID does not get special placement at the start of the scan.

- **Uniform.** Independently draw x and y from the integer grid [−10,000, 10,000]. Use the same spatial distribution for queries.
- **Clustered.** Choose from four centers. Draw x and y offsets in [−250, 250]. Three of each four queries use a cluster and every fourth query uses the citywide uniform distribution.
- **Coincident.** All coordinates are (0, 0). Queries are citywide and every record ties for every query.

The fixed seed for a case is 1,902,026 + n + 1,000,000 × distribution index, where the zero-based indices are uniform, clustered and coincident. The generator maps MT19937 outputs by modulo to bounded integers, which gives reproducible data across standard library implementations with a small modulo bias. The harness can also emit each dataset in the CLI input format.

Both methods own a copy of the same pre-generated vector. Build includes copying and allocating the facility records. It also includes partitioning for the tree. The harness averages 64 constructions at 32 and 256 records, eight at 4,096 and one at 65,536 per repeat. It retains those constructed indexes until the sample finishes to leave destruction outside the build window. Small-case batching keeps the fastest builds above the clock granularity. Reported memory concerns one index.

Query timing uses `steady_clock` on a complete batch of 1,024 lookups through the last index constructed, including writes to a preallocated answer vector. An untimed pass warms both methods. The experiment alternates method order and uses identical inputs throughout each case. The timed k-d-tree implementation compiles out the visit counter. A separate counted pass for each case supplies mean and maximum point visits. A scan always evaluates n distances. The harness compares every timed output to an untimed scan result after each pair of samples.

## Evidence files

- [environment.txt](environment.txt) records the date, machine, operating system and compiler configuration.
- [raw_timings.csv](raw_timings.csv) gives one row per repeat of each paired comparison. Build values are µs per build and query values are ns per query. The count and memory fields repeat the untimed measurements for the case.
- [summary.csv](summary.csv) reports the minimum, median and maximum of each timing column. The speedup is scan median query latency divided by tree median query latency. A blank crossover means that the measured tree has higher build and query times in that case.
- [performance.png](performance.png) and [performance.svg](performance.svg) plot query latency and examined points against input size on logarithmic axes.
- [validation.txt](validation.txt) and [validation_sanitized.txt](validation_sanitized.txt) show the six test groups passing on the optimized and instrumented builds. The sanitizer build enables AddressSanitizer and UndefinedBehaviorSanitizer.

The repeated timings are warm batch averages on one machine. They reflect one seeded layout per case and normal scheduler variation. Point counts directly show work done by the two searches. The memory measurement is `vector.capacity() * sizeof(Point)`. It excludes allocator overhead, vector control fields, retained input, transient sorting storage and recursion. Peak process memory was not instrumented.

## Main observations

At 65,536 uniformly distributed facilities, the scan took 26.214 µs per query and the tree took 0.336 µs. The tree examined an average of 22.4 points, while the scan examined all 65,536. The build and query medians imply a crossover near 968 queries per build in this case.

At the same size, the clustered tree took 8.075 µs per query and averaged 2,410.8 visits. The co-located tree took 214.429 µs per query and examined every point. The 32-point scan was faster in all three workloads. A representative city trace, cold starts, alternate pruning bounds and true per-query p95 timings are suitable follow-up experiments. The six-page report explains the complexity and workload choice in more detail.
