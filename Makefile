CXX ?= c++
PYTHON ?= python3
CXXFLAGS ?= -std=c++17 -O3 -DNDEBUG -Wall -Wextra -Wpedantic -Wconversion
BUILD ?= build

.PHONY: all test benchmark analysis report clean
all: $(BUILD)/nearest_facility $(BUILD)/facility_benchmark

$(BUILD):
	mkdir -p "$@"

$(BUILD)/nearest_facility: NearestFacilityLookup.cpp FacilityLookup.hpp | $(BUILD)
	$(CXX) $(CXXFLAGS) NearestFacilityLookup.cpp -o "$@"

$(BUILD)/facility_benchmark: benchmark/benchmark.cpp FacilityLookup.hpp | $(BUILD)
	$(CXX) $(CXXFLAGS) benchmark/benchmark.cpp -o "$@"

test: $(BUILD)/nearest_facility
	$(PYTHON) tests/run_tests.py "$<"

benchmark: $(BUILD)/facility_benchmark
	"$<" > benchmark/raw_timings.csv.tmp
	mv benchmark/raw_timings.csv.tmp benchmark/raw_timings.csv
	$(PYTHON) tools/environment.py "$(CXX)" "$(CXXFLAGS)" > benchmark/environment.txt

analysis:
	$(PYTHON) tools/analyze.py

report:
	$(PYTHON) tools/render_report.py

clean:
	rm -f "$(BUILD)/nearest_facility" "$(BUILD)/facility_benchmark"
