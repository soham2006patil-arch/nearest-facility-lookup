#include "../FacilityLookup.hpp"

#include <array>
#include <charconv>
#include <chrono>
#include <iomanip>
#include <iostream>
#include <random>
#include <stdexcept>
#include <string_view>
#include <utility>

namespace {

using facility::Answer;
using facility::Coordinate;
using facility::KDTree;
using facility::LinearScan;
using facility::Point;
using Clock = std::chrono::steady_clock;

constexpr int query_count = 1024;
constexpr int repetitions = 7;
constexpr std::uint32_t seed = 1902026;
constexpr std::array<std::string_view, 3> distributions{
    "uniform", "clustered", "coincident"
};

struct Dataset {
    std::vector<Point> points;
    std::vector<Coordinate> queries;
    std::uint32_t case_seed;
};

int draw(std::mt19937& rng, int low, int high) {
    // The fixed modulo mapping makes data reproducible across C++ libraries.
    return low + static_cast<int>(rng() % static_cast<unsigned>(high - low + 1));
}

Coordinate uniform(std::mt19937& rng) {
    return {draw(rng, -10000, 10000), draw(rng, -10000, 10000)};
}

Coordinate clustered(std::mt19937& rng) {
    constexpr std::array<Coordinate, 4> centers{
        {{-7000, -6500}, {-4500, 6200}, {3300, -4400}, {7100, 7000}}
    };
    const Coordinate center = centers[static_cast<std::size_t>(draw(rng, 0, 3))];
    return {center.x + draw(rng, -250, 250), center.y + draw(rng, -250, 250)};
}

Dataset generate(int n, std::size_t distribution) {
    const auto case_seed = seed + static_cast<std::uint32_t>(n)
                        + 1'000'000U * static_cast<std::uint32_t>(distribution);
    std::mt19937 rng(case_seed);
    Dataset data{{}, {}, case_seed};
    data.points.reserve(static_cast<std::size_t>(n));
    for (int i = 0; i < n; ++i) {
        Coordinate position{0, 0};
        if (distribution == 0) position = uniform(rng);
        if (distribution == 1) position = clustered(rng);
        data.points.push_back({n - i, position});
    }

    data.queries.reserve(query_count);
    for (int i = 0; i < query_count; ++i) {
        const auto query = distribution == 1 && i % 4 != 0
            ? clustered(rng) : uniform(rng);
        data.queries.push_back(query);
    }
    return data;
}

template<class Index>
double measure_queries(const Index& index, const std::vector<Coordinate>& queries,
                       std::vector<Answer>& answers) {
    const auto before = Clock::now();
    for (std::size_t i = 0; i < queries.size(); ++i) {
        answers[i] = index.nearest(queries[i]);
    }
    const auto after = Clock::now();
    return std::chrono::duration<double, std::nano>(after - before).count()
         / static_cast<double>(queries.size());
}

struct Timings {
    double build_us;
    double query_ns;
};

template<class Index>
Timings measure(const Dataset& data, std::vector<Answer>& answers, int build_count) {
    std::vector<Index> indexes;
    indexes.reserve(static_cast<std::size_t>(build_count));
    const auto before = Clock::now();
    for (int i = 0; i < build_count; ++i) {
        indexes.emplace_back(data.points);
    }
    const auto after = Clock::now();
    const double build_us = std::chrono::duration<double, std::micro>(after - before).count()
                          / build_count;
    return {build_us, measure_queries(indexes.back(), data.queries, answers)};
}

void run_case(int n, std::size_t distribution) {
    const Dataset data = generate(n, distribution);
    const LinearScan reference(data.points);
    const KDTree warm_tree(data.points);
    std::vector<Answer> expected;
    std::size_t total_visits = 0;
    std::size_t max_visits = 0;
    for (const auto query : data.queries) {
        expected.push_back(reference.nearest(query));
        std::size_t visits = 0;
        if (!(warm_tree.nearest_counted(query, visits) == expected.back())) {
            throw std::runtime_error("counted query disagreed with scan");
        }
        total_visits += visits;
        max_visits = std::max(visits, max_visits);
    }

    std::vector<Answer> linear_answers(query_count);
    std::vector<Answer> kd_answers(query_count);
    measure_queries(reference, data.queries, linear_answers);
    measure_queries(warm_tree, data.queries, kd_answers);

    const int build_count = n <= 256 ? 64 : n <= 4096 ? 8 : 1;
    for (int repeat = 0; repeat < repetitions; ++repeat) {
        Timings linear{};
        Timings kd{};
        if (repeat % 2 == 0) {
            linear = measure<LinearScan>(data, linear_answers, build_count);
            kd = measure<KDTree>(data, kd_answers, build_count);
        } else {
            kd = measure<KDTree>(data, kd_answers, build_count);
            linear = measure<LinearScan>(data, linear_answers, build_count);
        }
        const bool correct = linear_answers == expected && kd_answers == expected;
        std::cout << distributions[distribution] << ',' << n << ',' << query_count << ','
                  << data.case_seed << ',' << repeat + 1 << ',' << build_count;
        std::cout << ',' << linear.build_us << ',' << kd.build_us
                  << ',' << linear.query_ns << ',' << kd.query_ns
                  << ',' << n << ',' << static_cast<double>(total_visits) / query_count
                  << ',' << max_visits << ',' << reference.point_bytes()
                  << ',' << warm_tree.point_bytes() << ',' << (correct ? "PASS" : "FAIL") << '\n';
        if (!correct) throw std::runtime_error("benchmark answers disagreed");
    }
}

void print_dataset(std::string_view name, std::string_view size) {
    const auto it = std::find(distributions.begin(), distributions.end(), name);
    int n = 0;
    const auto parse = std::from_chars(size.data(), size.data() + size.size(), n);
    if (it == distributions.end() || parse.ec != std::errc{} ||
        parse.ptr != size.data() + size.size() || n < 0 || n > facility::count_limit) {
        throw std::invalid_argument("supply uniform, clustered or coincident and 0 <= n <= 1000000");
    }
    const Dataset data = generate(n, static_cast<std::size_t>(it - distributions.begin()));
    std::cout << n << ' ' << query_count << '\n';
    for (const auto& point : data.points) {
        std::cout << point.id << ' ' << point.position.x << ' ' << point.position.y << '\n';
    }
    for (const auto query : data.queries) {
        std::cout << query.x << ' ' << query.y << '\n';
    }
}

}  // namespace

int main(int argc, char** argv) {
    try {
        if (argc == 4 && std::string_view(argv[1]) == "--dataset") {
            print_dataset(argv[2], argv[3]);
            return 0;
        }
        if (argc != 1) throw std::invalid_argument("usage: benchmark [--dataset distribution n]");
        std::cout << "distribution,n,q,seed,repeat,build_batch,linear_build_us,kd_build_us,"
                     "linear_query_ns,kd_query_ns,linear_examined,kd_mean_examined,"
                     "kd_max_examined,linear_point_bytes,kd_point_bytes,correctness\n";
        std::cout << std::fixed << std::setprecision(6);
        for (std::size_t distribution = 0; distribution < distributions.size(); ++distribution) {
            for (const int n : {32, 256, 4096, 65536}) run_case(n, distribution);
        }
    } catch (const std::exception& error) {
        std::cerr << "error: " << error.what() << '\n';
        return 2;
    }
}
