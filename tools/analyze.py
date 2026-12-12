"""Summarize the shipped benchmark CSV and regenerate the labelled plot."""

import csv
import math
import os
from collections import defaultdict
from pathlib import Path
from statistics import median

ROOT = Path(__file__).resolve().parents[1]
BENCHMARK = ROOT / "benchmark"
# Keep Matplotlib's font cache inside the project build directory.
os.environ.setdefault("MPLCONFIGDIR", str(ROOT / "build" / "matplotlib"))

import matplotlib

matplotlib.use("Agg")
import matplotlib.pyplot as plt

DISTRIBUTIONS = ("uniform", "clustered", "coincident")
SIZES = (32, 256, 4096, 65536)
TIMING_COLUMNS = ("linear_build_us", "kd_build_us", "linear_query_ns", "kd_query_ns")
COUNT_COLUMNS = ("q", "seed", "build_batch", "linear_examined", "kd_mean_examined", "kd_max_examined",
                 "linear_point_bytes", "kd_point_bytes")


def summarize():
    groups = defaultdict(list)
    with (BENCHMARK / "raw_timings.csv").open(newline="") as file:
        for row in csv.DictReader(file):
            groups[row["distribution"], int(row["n"])].append(row)
    if set(groups) != {(name, n) for name in DISTRIBUTIONS for n in SIZES}:
        raise ValueError("benchmark cases are incomplete")

    summary = []
    for (distribution, n), rows in groups.items():
        if sorted(int(row["repeat"]) for row in rows) != list(range(1, 8)):
            raise ValueError(f"unexpected repetitions for {distribution}, {n}")
        if any(row["correctness"] != "PASS" for row in rows):
            raise ValueError(f"incorrect answers in {distribution}, {n}")
        item = {"distribution": distribution, "n": n, "repeats": len(rows)}
        for key in COUNT_COLUMNS:
            if len({row[key] for row in rows}) != 1:
                raise ValueError(f"inconsistent {key} in {distribution}, {n}")
            item[key] = float(rows[0][key]) if key == "kd_mean_examined" else int(rows[0][key])
        for column in TIMING_COLUMNS:
            values = [float(row[column]) for row in rows]
            if min(values) <= 0:
                raise ValueError(f"nonpositive {column} timing")
            for name, measure in (("median", median), ("min", min), ("max", max)):
                item[f"{column}_{name}"] = measure(values)

        saving_ns = item["linear_query_ns_median"] - item["kd_query_ns_median"]
        setup_ns = 1000 * (item["kd_build_us_median"] - item["linear_build_us_median"])
        item["speedup"] = item["linear_query_ns_median"] / item["kd_query_ns_median"]
        item["strict_break_even_queries"] = (
            max(1, math.floor(setup_ns / saving_ns) + 1) if saving_ns > 0 else ""
        )
        item["correctness"] = "PASS"
        summary.append(item)

    with (BENCHMARK / "summary.csv").open("w", newline="") as file:
        writer = csv.DictWriter(file, fieldnames=list(summary[0]))
        writer.writeheader()
        writer.writerows(summary)
    return summary


def plot(summary):
    colors = {"uniform": "#00786F", "clustered": "#325CAA", "coincident": "#B84D29"}
    ink, grid = "#182C3C", "#DCE5E9"
    plt.rcParams.update({
        "font.family": "DejaVu Sans",
        "font.size": 9,
        "text.color": ink,
        "axes.labelcolor": ink,
        "xtick.color": ink,
        "ytick.color": ink,
        "svg.fonttype": "none",
    })
    fig, (latency, visits) = plt.subplots(1, 2, figsize=(10.7, 4.15))
    fig.subplots_adjust(left=.09, right=.98, top=.76, bottom=.20, wspace=.37)
    for axes, title, label in [
        (latency, "A   Query latency", "Median time per query (µs)"),
        (visits, "B   Points examined", "Mean examined points per query"),
    ]:
        axes.set_title(title, loc="left", color=ink, fontweight="bold", pad=10)
        axes.set_xlabel("Number of facilities")
        axes.set_xscale("log", base=2)
        axes.set_yscale("log")
        axes.set_ylabel(label)
        axes.set_xticks(SIZES, labels=[f"{n:,}" for n in SIZES])
        axes.set_xticks([], minor=True)
        axes.grid(which="major", color=grid, linewidth=.7)
        for spine in ("top", "right"):
            axes.spines[spine].set_visible(False)
        for spine in ("bottom", "left"):
            axes.spines[spine].set_color("#92A4AE")

    latency_handles = []
    for name, marker in zip(DISTRIBUTIONS, ("o", "s", "D")):
        rows = sorted((r for r in summary if r["distribution"] == name), key=lambda r: r["n"])
        xs = [r["n"] for r in rows]
        line, = latency.plot(
            xs, [r["kd_query_ns_median"] / 1000 for r in rows],
            color=colors[name], marker=marker, linewidth=1.8, label=f"K-d tree · {name}",
        )
        latency_handles.append(line)
        latency.plot(xs, [r["linear_query_ns_median"] / 1000 for r in rows],
                     color=colors[name], linestyle="--", alpha=.65, linewidth=1.2)
        visits.plot(xs, [r["kd_mean_examined"] for r in rows], color=colors[name],
                    marker=marker, markerfacecolor="white" if name == "coincident" else colors[name],
                    linewidth=1.8, zorder=4)

    visits.plot(SIZES, SIZES, color="#39515F", linestyle="--", linewidth=1.3, zorder=5)
    scan, = latency.plot([], [], color="#39515F", linestyle="--", label="Linear scan")
    fig.legend(handles=[*latency_handles, scan], loc="upper center", ncol=4,
               frameon=False, fontsize=9, bbox_to_anchor=(.52, .99), handlelength=2.4)
    fig.text(.09, .045, "Both axes use logarithmic scales. Panel B: coincident k-d tree visits equal scan visits.",
             fontsize=8.3, color="#39515F")
    fig.savefig(BENCHMARK / "performance.png", dpi=220, facecolor="white")
    fig.savefig(BENCHMARK / "performance.svg", facecolor="white")
    plt.close(fig)


if __name__ == "__main__":
    plot(summarize())
