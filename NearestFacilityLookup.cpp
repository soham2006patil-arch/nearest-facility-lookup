#include "FacilityLookup.hpp"

#include <charconv>
#include <iostream>
#include <stdexcept>
#include <string>
#include <string_view>
#include <unordered_set>

namespace {

int read_integer(std::istream& input, const char* field, int low, int high) {
    std::string token;
    if (!(input >> token)) {
        throw std::invalid_argument(std::string("missing ") + field);
    }
    std::int64_t value = 0;
    const char* end = token.data() + token.size();
    const auto result = std::from_chars(token.data(), end, value);
    if (result.ec != std::errc{} || result.ptr != end || value < low || value > high) {
        throw std::invalid_argument(std::string("invalid ") + field);
    }
    return static_cast<int>(value);
}

facility::Coordinate read_coordinate(std::istream& input) {
    constexpr int limit = facility::coordinate_limit;
    return {read_integer(input, "x coordinate", -limit, limit),
            read_integer(input, "y coordinate", -limit, limit)};
}

struct Workload {
    std::vector<facility::Point> points;
    std::vector<facility::Coordinate> queries;
};

Workload read_workload(std::istream& input) {
    const int n = read_integer(input, "facility count", 0, facility::count_limit);
    const int q = read_integer(input, "query count", 0, facility::count_limit);
    Workload workload;
    workload.points.reserve(static_cast<std::size_t>(n));
    workload.queries.reserve(static_cast<std::size_t>(q));
    std::unordered_set<int> ids;
    ids.reserve(static_cast<std::size_t>(n));
    for (int i = 0; i < n; ++i) {
        const int id = read_integer(input, "facility ID", 1, facility::id_limit);
        if (!ids.insert(id).second) {
            throw std::invalid_argument("duplicate facility ID");
        }
        workload.points.push_back({id, read_coordinate(input)});
    }
    for (int i = 0; i < q; ++i) {
        workload.queries.push_back(read_coordinate(input));
    }
    std::string extra;
    if (input >> extra) throw std::invalid_argument("extra input");
    if (input.bad()) throw std::runtime_error("input stream error");
    return workload;
}

template<class Index>
void print_answers(const Workload& workload) {
    if (workload.queries.empty()) return;
    const Index index(workload.points);
    for (const auto query : workload.queries) {
        const auto answer = index.nearest(query);
        if (answer.id == 0) {
            std::cout << "NONE\n";
        } else {
            std::cout << answer.id << ' ' << answer.squared_distance << '\n';
        }
    }
}

}  // namespace

int main(int argc, char** argv) {
    std::ios::sync_with_stdio(false);
    std::cin.tie(nullptr);

    const std::string_view mode = argc == 2 ? argv[1] : "--kd";
    if (argc > 2 || (mode != "--kd" && mode != "--linear")) {
        std::cerr << "Usage: nearest_facility [--kd|--linear]\n";
        return 2;
    }

    try {
        const Workload workload = read_workload(std::cin);
        if (mode == "--linear") {
            print_answers<facility::LinearScan>(workload);
        } else {
            print_answers<facility::KDTree>(workload);
        }
    } catch (const std::exception& error) {
        std::cerr << "error: " << error.what() << '\n';
        return 2;
    }
}
