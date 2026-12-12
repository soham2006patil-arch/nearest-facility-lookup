# Case Study 190 · Nearest Facility Lookup

Data Structures and Algorithm II · Semester III, Sprint II

**Soham Patil** (Roll No. 150096725191)

This project compares two exact nearest-facility algorithms on a static city grid. The primary implementation is a 2D k-d tree. The baseline is a contiguous linear scan. Both return the nearest facility by Euclidean distance, breaking exact ties by the smallest facility ID.

## Interactive web demo

Place a query on an offline SVG city grid, add or remove facilities, and step through either search. Compare mode reports the winning ID, squared distance, and points examined for both methods.

![Live Compare mode. Facility 6 wins with squared distance 5. The KD-tree examines 4 points and the linear scan examines 12.](docs/images/web-demo-compare.png)

<details>
<summary>Equal-distance tie screenshot</summary>

The split-plane bound and best squared distance are both 4. The trace opens the far region, where facility #1 ties facility #2 and wins by smaller ID.

![KD-tree trace paused at the equal split bound of 4, with the far region outlined for inspection.](docs/images/web-demo-split-tie.png)

</details>

Run locally with Node.js 20 or newer.

```sh
cd web-demo
npm ci --offline --no-audit --no-fund
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). The demo has no third-party dependencies. Build, test, and viva instructions are in the [web demo README](web-demo/README.md).

## Project contents

| Deliverable | Files |
|---|---|
| Algorithm design | [Problem, contract, pseudocode, proof and complexity](Algorithm_Design.md) |
| C++17 implementation | [Lookup algorithms](FacilityLookup.hpp), [CLI and validation](NearestFacilityLookup.cpp) |
| Offline web demo | [Setup and 60-second viva](web-demo/README.md), [browser search logic](web-demo/site/lookup.mjs) |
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

![Captured stdout from the C++ KD-tree and linear scan runs. Both return 3 0, 3 4, 3 8, 9 1, 12 1, and 5 1.](docs/images/cpp-sample-output.png)

The CLI reads from standard input and prints the facility ID and squared distance for each query, or `NONE` when the facility list is empty. See the [input and output contract](Algorithm_Design.md#problem-and-contract) for the exact format and limits.

## Benchmark evidence

The saved C++ runs used an Apple M4 MacBook Air. For 65,536 uniformly distributed facilities, the median query time was 0.336 µs for the k-d tree and 26.214 µs for linear scan. The tree examined 22.4 points on average in that workload and all 65,536 in the co-located workload. The web demo reports live visit counts for its current query. [Benchmark methodology](benchmark/README.md) · [Summary CSV](benchmark/summary.csv)

![Labelled C++ benchmark plots for median query latency and mean points examined across uniform, clustered and coincident datasets.](benchmark/performance.png)

<details>
<summary>Saved C++ results in the web demo</summary>

![Screenshot of the benchmark evidence table showing saved C++ query times and visit counts for selected workloads.](docs/images/benchmark-summary.png)

</details>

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
