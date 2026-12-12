#ifndef CASE190_FACILITY_LOOKUP_HPP
#define CASE190_FACILITY_LOOKUP_HPP

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <limits>
#include <vector>

namespace facility {

constexpr int coordinate_limit = 1'000'000'000;
constexpr int id_limit = 1'000'000'000;
constexpr int count_limit = 1'000'000;

struct Coordinate {
    int x;
    int y;

    int on_axis(int axis) const { return axis == 0 ? x : y; }
};

struct Point {
    int id;
    Coordinate position;
};

struct Answer {
    int id = 0;  // Legal facility IDs are positive.
    std::int64_t squared_distance = std::numeric_limits<std::int64_t>::max();

    bool operator==(const Answer& other) const {
        return id == other.id && squared_distance == other.squared_distance;
    }
};

inline void consider(const Point& point, Coordinate query, Answer& best) {
    const auto dx = std::int64_t{query.x} - point.position.x;
    const auto dy = std::int64_t{query.y} - point.position.y;
    const auto distance = dx * dx + dy * dy;
    if (distance < best.squared_distance ||
        (distance == best.squared_distance && point.id < best.id)) {
        best = {point.id, distance};
    }
}

// Both lookup classes expect validated records and coordinates.
class LinearScan {
public:
    explicit LinearScan(const std::vector<Point>& points) : points_(points) {}

    Answer nearest(Coordinate query) const {
        Answer best;
        for (const Point& point : points_) {
            consider(point, query, best);
        }
        return best;
    }

    std::size_t point_bytes() const { return points_.capacity() * sizeof(Point); }

private:
    std::vector<Point> points_;
};

class KDTree {
public:
    explicit KDTree(const std::vector<Point>& points) : points_(points) {
        build(0, points_.size(), 0);
    }

    Answer nearest(Coordinate query) const {
        Answer best;
        search<false>(0, points_.size(), 0, query, best, nullptr);
        return best;
    }

    Answer nearest_counted(Coordinate query, std::size_t& examined) const {
        Answer best;
        examined = 0;
        search<true>(0, points_.size(), 0, query, best, &examined);
        return best;
    }

    std::size_t point_bytes() const { return points_.capacity() * sizeof(Point); }

private:
    std::vector<Point> points_;

    void build(std::size_t lo, std::size_t hi, int axis) {
        if (hi - lo <= 1) return;
        using Index = std::vector<Point>::difference_type;
        std::sort(points_.begin() + static_cast<Index>(lo),
                  points_.begin() + static_cast<Index>(hi),
                  [axis](const Point& a, const Point& b) {
                      const int av = a.position.on_axis(axis);
                      const int bv = b.position.on_axis(axis);
                      return av == bv ? a.id < b.id : av < bv;
                  });
        const auto mid = lo + (hi - lo) / 2;
        build(lo, mid, 1 - axis);
        build(mid + 1, hi, 1 - axis);
    }

    template<bool Count>
    void search(std::size_t lo, std::size_t hi, int axis, Coordinate query,
                Answer& best, std::size_t* examined) const {
        if (lo == hi) return;
        const auto mid = lo + (hi - lo) / 2;
        const Point& point = points_[mid];
        if constexpr (Count) ++*examined;
        consider(point, query, best);

        const auto delta = std::int64_t{query.on_axis(axis)}
                         - point.position.on_axis(axis);
        const bool left_is_near = delta < 0;
        const auto near_lo = left_is_near ? lo : mid + 1;
        const auto near_hi = left_is_near ? mid : hi;
        const auto far_lo = left_is_near ? mid + 1 : lo;
        const auto far_hi = left_is_near ? hi : mid;
        search<Count>(near_lo, near_hi, 1 - axis, query, best, examined);
        // Equality may contain an equally close facility with a smaller ID.
        if (delta * delta <= best.squared_distance) {
            search<Count>(far_lo, far_hi, 1 - axis, query, best, examined);
        }
    }
};

}  // namespace facility

#endif
