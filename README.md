# Case Study 190 · Nearest Facility Lookup

Data Structures and Algorithm II · Semester III, Sprint II

**Soham Patil** (Roll No. 150096725191)

This project compares two exact nearest-facility algorithms on a static city grid. The primary implementation is a 2D k-d tree. The baseline is a contiguous linear scan. Both return the nearest facility by Euclidean distance, breaking exact ties by the smallest facility ID.

## Project contents

| Deliverable | Files |
|---|---|
| Algorithm design | [Problem, contract, pseudocode, proof and complexity](Algorithm_Design.md) |
| C++17 implementation | [Lookup algorithms](FacilityLookup.hpp), [CLI and validation](NearestFacilityLookup.cpp) |
| Reproducible tests | [Independent Python oracle](tests/run_tests.py), [hand-worked fixtures](tests/data/), [optimized run](benchmark/validation.txt), [sanitizer run](benchmark/validation_sanitized.txt) |
| Benchmark and analysis | [Method and reproduction](benchmark/README.md), [84 raw repeats](benchmark/raw_timings.csv), [summary table](benchmark/summary.csv), [labelled graph](benchmark/performance.png), [machine and compiler](benchmark/environment.txt) |
| Six-page report | [Case Study 190 report](report/Case_Study_190_Nearest_Facility_Lookup.pdf) |
| Four-slide viva presentation | [Editable PowerPoint deck](slides/Case_Study_190_Viva.pptx), [individual viva practice](Viva_Practice.md) |

## Build and test

Run these commands from the directory containing `Makefile`. You need a C++17 compiler, Make and Python 3. The CLI, benchmark and tests use standard libraries.

```sh
make all
make test
./build/nearest_facility < tests/data/example.in
./build/nearest_facility --linear < tests/data/example.in
```

Both commands should print the six lines in [example.expected](tests/data/example.expected). The first line is `3 0` because IDs 3 and 40 both occupy the query coordinate (0, 0). The default mode is `--kd`.

The CLI reads from standard input and prints the facility ID and squared distance for each query, or `NONE` when the facility list is empty. See the [input and output contract](Algorithm_Design.md#problem-and-contract) for the exact format and limits.

## Reproduce the benchmark and report

The package includes measured results from an Apple M4 MacBook Air. Re-running the benchmark replaces the raw timings and machine description. Re-running the analysis and PDF builder updates the results and report to match.

```sh
python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r requirements.txt
make benchmark
make analysis
make report
```

To replay one exact workload outside the timing harness, produce its input and feed it to either algorithm:

```sh
./build/facility_benchmark --dataset clustered 65536 > build/clustered.in
./build/nearest_facility < build/clustered.in > build/kd.txt
./build/nearest_facility --linear < build/clustered.in > build/linear.txt
diff -u build/linear.txt build/kd.txt
```

An empty diff indicates identical outputs. To check the implementation under address and undefined-behavior sanitizers:

```sh
make BUILD=build/sanitized CXXFLAGS='-std=c++17 -O1 -g -fsanitize=address,undefined -fno-omit-frame-pointer' test
```

The PowerPoint deck is editable directly. Its optional source generator, [render_slides.mjs](tools/render_slides.mjs), uses the Codex presentation runtime. It reads the benchmark summary and accepts `PRESENTATION_SKILL_DIR` and `CASE190_PPTX_PATH` for rebuilding to a new destination.
