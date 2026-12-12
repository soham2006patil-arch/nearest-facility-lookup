"""Render the six-page report from the reconciled benchmark summary."""

import csv
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle
from reportlab.platypus import Paragraph, Preformatted, Table, TableStyle
from reportlab.pdfgen.canvas import Canvas
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
import matplotlib

FONT_DIR = Path(matplotlib.get_data_path()) / "fonts" / "ttf"
pdfmetrics.registerFont(TTFont("ReportSans", str(FONT_DIR / "DejaVuSans.ttf")))
pdfmetrics.registerFont(TTFont("ReportSans-Bold", str(FONT_DIR / "DejaVuSans-Bold.ttf")))
pdfmetrics.registerFont(TTFont("ReportSans-Oblique", str(FONT_DIR / "DejaVuSans-Oblique.ttf")))
pdfmetrics.registerFontFamily("ReportSans", normal="ReportSans", bold="ReportSans-Bold",
                              italic="ReportSans-Oblique")

ROOT = Path(__file__).resolve().parents[1]
BENCH = ROOT / "benchmark"
OUTPUT = ROOT / "report" / "Case_Study_190_Nearest_Facility_Lookup.pdf"
with (BENCH / "summary.csv").open(newline="") as file:
    RECORDS = list(csv.DictReader(file))

W, H = A4
MARGIN = 48
WIDTH = W - 2 * MARGIN
INK = colors.HexColor("#142C3D")
TEXT = colors.HexColor("#263E4C")
MUTED = colors.HexColor("#4B6470")
TEAL = colors.HexColor("#00665E")
RULE = colors.HexColor("#CDDFE1")
PALE = colors.HexColor("#EDF6F4")
WHITE = colors.white

STYLES = {
    "body": ParagraphStyle("body", fontName="ReportSans", fontSize=10.2, leading=14.1, textColor=TEXT),
    "small": ParagraphStyle("small", fontName="ReportSans", fontSize=9.0, leading=12.6, textColor=MUTED),
    "intro": ParagraphStyle("intro", fontName="ReportSans", fontSize=12, leading=17, textColor=TEXT),
    "head": ParagraphStyle("head", fontName="ReportSans-Bold", fontSize=13, leading=16, textColor=INK),
    "cell": ParagraphStyle("cell", fontName="ReportSans", fontSize=8.5, leading=11.4, textColor=TEXT),
    "column": ParagraphStyle("column", fontName="ReportSans-Bold", fontSize=8.6, leading=10.8, textColor=WHITE),
    "code": ParagraphStyle("code", fontName="Courier", fontSize=8.7, leading=10.9, textColor=INK),
}


def data(distribution, n):
    return next(r for r in RECORDS if r["distribution"] == distribution and int(r["n"]) == n)


def number(row, key, places=2, divisor=1):
    return f"{float(row[key]) / divisor:,.{places}f}"



def pair(row, measure, units_divisor=1):
    return " / ".join(number(row, f"{method}_{measure}_median", 3, units_divisor)
                      for method in ("linear", "kd"))


class Report:
    def __init__(self):
        self.canvas = Canvas(str(OUTPUT), pagesize=A4, pageCompression=1, invariant=1)
        self.canvas.setTitle("Case Study 190 - Nearest Facility Lookup")
        self.canvas.setAuthor("Soham Patil")
        self.canvas.setSubject("Data Structures and Algorithm II | Experimental case study")
        self.page = 0
        self.y = 0

    def start(self, section, title, cover=False):
        self.page += 1
        c = self.canvas
        c.setFillColor(TEAL)
        c.rect(0, H - 7, W, 7, stroke=0, fill=1)
        c.setFont("ReportSans-Bold", 9)
        c.drawString(MARGIN, H - 44, f"CASE STUDY 190   /   {section.upper()}")
        c.setStrokeColor(RULE)
        c.line(MARGIN, H - 56, W - MARGIN, H - 56)
        c.setFillColor(INK)
        c.setFont("ReportSans-Bold", 35 if cover else 27)
        c.drawString(MARGIN, H - (108 if cover else 100), title)
        self.y = H - (131 if cover else 121)

    def flow(self, item, pad=8, x=MARGIN, width=WIDTH):
        _, height = item.wrap(width, self.y)
        if self.y - height < 59:
            raise ValueError(f"Page {self.page} overflows at y={self.y:.1f}")
        item.drawOn(self.canvas, x, self.y - height)
        self.y -= height + pad

    def p(self, text, style="body", pad=9):
        self.flow(Paragraph(text, STYLES[style]), pad)

    def h(self, text):
        self.y -= 5
        self.p(text, "head", 5)

    def code(self, text):
        code = Preformatted(text.strip("\n"), STYLES["code"])
        _, height = code.wrap(WIDTH - 26, self.y)
        self.canvas.setFillColor(PALE)
        self.canvas.rect(MARGIN, self.y - height - 17, WIDTH, height + 17, stroke=0, fill=1)
        self.y -= 8
        self.flow(code, pad=18, x=MARGIN + 13, width=WIDTH - 26)

    def table(self, headers, rows, widths, numeric_from=None, pad=8, dense=False):
        cells = [[Paragraph(value, STYLES["column"]) for value in headers]]
        if numeric_from is None:
            cells += [[Paragraph(value, STYLES["cell"]) for value in row] for row in rows]
        else:
            cells += [list(row) for row in rows]
        style = [
            ("BACKGROUND", (0, 0), (-1, 0), INK),
            ("ROWBACKGROUNDS", (0, 1), (-1, -1), [WHITE, PALE]),
            ("VALIGN", (0, 0), (-1, -1), "MIDDLE"),
            ("LEFTPADDING", (0, 0), (-1, -1), 7),
            ("RIGHTPADDING", (0, 0), (-1, -1), 7),
            ("TOPPADDING", (0, 0), (-1, -1), 4 if dense else 6),
            ("BOTTOMPADDING", (0, 0), (-1, -1), 4 if dense else 6),
            ("LINEBELOW", (0, -1), (-1, -1), .55, RULE),
            ("FONTSIZE", (0, 1), (-1, -1), 8.8),
            ("TEXTCOLOR", (0, 1), (-1, -1), TEXT),
        ]
        if numeric_from is not None:
            style.append(("ALIGN", (numeric_from, 1), (-1, -1), "RIGHT"))
        self.flow(Table(cells, colWidths=widths, style=TableStyle(style), hAlign="LEFT"), pad)

    def chart(self, path, height):
        if self.y - height < 59:
            raise ValueError("Figure overflows")
        self.canvas.drawImage(str(path), MARGIN, self.y - height, WIDTH, height, mask="auto")
        self.y -= height + 6

    def finish(self):
        c = self.canvas
        c.setStrokeColor(RULE)
        c.line(MARGIN, 47, W - MARGIN, 47)
        c.setFillColor(MUTED)
        c.setFont("ReportSans", 8)
        c.drawString(MARGIN, 32, "Data Structures and Algorithm II")
        c.drawRightString(W - MARGIN, 32, f"{self.page:02d} / 06")
        c.showPage()


def render():
    r = Report()
    uniform = data("uniform", 65536)
    cluster = data("clustered", 65536)
    coincident = data("coincident", 65536)
    small = data("uniform", 32)

    r.start("Problem", "Nearest Facility Lookup", cover=True)
    r.p("Semester III, Sprint II · B.Tech CSE 2025–29 · ITM Skills University", "small", 6)
    r.p("<b>Soham Patil</b> (Roll No. 150096725191)", "body", 18)
    r.p("A city service receives a location and must return the closest eligible facility. "
        "This study compares a median-balanced two-dimensional k-d tree with a contiguous linear scan "
        "for exact nearest-neighbor lookup.", "intro", 16)
    r.h("Result in brief")
    r.p(f"At 65,536 uniformly distributed facilities, the tree examined "
        f"<b>{number(uniform, 'kd_mean_examined', 1)} points per query on average</b> and "
        f"had {number(uniform, 'speedup', 1)}× lower median query time in this workload. "
        f"With every facility at the same coordinate, it examined all 65,536 and was "
        f"{1 / float(coincident['speedup']):.1f}× slower per query. The recommendation depends "
        "on query volume, rebuild frequency and the shape of the dataset.")
    r.h("Distance and tie policy")
    r.p("Each facility has an ID and an (x, y) location in integer metres on a common local Cartesian grid. "
        "For query (qx, qy), minimize the lexicographic key "
        "<b>(d², ID)</b>, where d² = (x − qx)² + (y − qy)². Squaring preserves the Euclidean ranking "
        "and gives an exact integer output. The smallest ID wins when distances tie.")
    r.h("Input and output")
    r.code("n q\nid_1 x_1 y_1     [repeat for n facilities]\nqx_1 qy_1        [repeat for q queries]\n\nOutput per query:  id squared_distance   or   NONE")
    r.table(["Field", "Constraint and behavior"], [
        ("Counts", "0 through 1,000,000 facilities and queries. A batch of zero queries prints nothing."),
        ("IDs", "Unique integers from 1 through 1,000,000,000. Equal coordinates are legal."),
        ("Coordinates", "Integers from −10⁹ through 10⁹. A query may lie outside the facility bounds."),
        ("Errors", "Malformed, missing, extra, duplicate-ID or out-of-range input exits with status 2. "
         "Full validation runs before output. An empty catalog returns NONE per query."),
    ], [104, WIDTH - 104])
    r.finish()

    r.start("Design", "Two exact search algorithms")
    r.p("Both methods own a vector of (ID, x, y) records. The scan preserves input order. The tree "
        "lays out each subtree in a half-open interval [lo, hi), with its median point at the midpoint. "
        "The two child intervals exclude that midpoint, so the representation needs no child pointers.")
    r.h("Pseudocode")
    r.code("""BUILD(A, lo, hi, axis):
    if hi - lo <= 1: return
    sort A[lo:hi] by (coordinate[axis], id)
    mid = lo + (hi - lo) // 2
    BUILD(A, lo, mid, 1 - axis)
    BUILD(A, mid + 1, hi, 1 - axis)

NEAREST(A, q):
    best = (+infinity, +infinity)
    VISIT(0, length(A), x)
    return best, or NONE if A is empty

VISIT(lo, hi, axis):
    if lo == hi: return
    mid = lo + (hi - lo) // 2
    p = A[mid]
    best = min(best, (squared_distance(p, q), p.id))
    delta = q[axis] - p[axis]
    (near, far) = (left, right) if delta < 0 else (right, left)
    VISIT(near.lo, near.hi, 1 - axis)
    if delta^2 <= best.distance_squared:
        VISIT(far.lo, far.hi, 1 - axis)

SCAN(A, q):
    best = (+infinity, +infinity)
    for p in A:
        best = min(best, (squared_distance(p, q), p.id))
    return best, or NONE if A is empty""")
    r.h("Why this representation")
    r.p("Median splits guarantee logarithmic height, including for sorted and duplicate-heavy inputs. "
        "Alternating x and y gives a straightforward spatial partition. Sorting by split coordinate and ID "
        "makes each split deterministic. The scan isolates the value of indexing because both methods use "
        "the same record type, metric and tie comparison.")
    r.h("Complexity")
    r.table(["Measure", "Linear scan", "K-d tree"], [
        ("Build with an owned copy", "Θ(n)", "O(n log² n) comparison work"),
        ("One nonempty query", "Θ(n)", "Θ(v) for v visited nodes, worst Θ(n)"),
        ("Storage / query stack", "Θ(n) / Θ(1)", "Θ(n) / O(log n)"),
    ], [175, 117, WIDTH - 292], dense=True)
    r.p("Each tree level sorts disjoint ranges whose total length is at most n. Summing the sort bounds "
        "over the logarithmic levels gives the build bound. Tree build recursion outside std::sort uses "
        "O(log n) stack. The sort manages its own workspace.", "small")
    r.finish()

    r.start("Correctness", "Why the result is exact")
    r.h("Invariants and pruning proof")
    r.p("<b>Partition.</b> Left subtree split coordinates are ≤ the root coordinate and right subtree "
        "coordinates are ≥ it. Recursive sorts stay within a child’s range and preserve the parent inequality.")
    r.p("<b>Coverage.</b> The root and children cover the parent range once. Child sizes differ by at most one. "
        "Each recursive call shrinks the interval, so the build and search terminate.")
    r.p("<b>Incumbent.</b> The best pair is the minimum among all points examined so far. Processing a point "
        "preserves this fact by taking the minimum of the incumbent and the candidate.")
    r.p("<b>Safe pruning.</b> Every far-side point has squared distance at least delta². If delta² is strictly "
        "larger than the incumbent, no skipped point can improve the result. Equality can hide a smaller ID. "
        "Every point is examined or excluded by this bound, so the final incumbent is the global minimum.")
    r.p("<b>Arithmetic.</b> The code widens coordinates before subtracting. The maximum squared distance is "
        "2 × (2 × 10⁹)² = 8 × 10¹⁸, below the signed 64-bit maximum.")
    r.h("Hand trace for equality at the split plane")
    r.p("Query (0, 0) starts at ID 9 (−2, 6), with d² = 40. The near child, ID 2 at (0, 2), "
        "sets d² = 4. The plane x = −2 has bound 4, so the far branch remains eligible. ID 1 at (−2, 0) "
        "wins with answer <b>1 4</b>. Using a strict &lt; in the recursion condition would return ID 2.")
    r.h("Validation evidence")
    r.table(["Test design", "Expected behavior and observation"], [
        ("Hand fixtures", "Five fixtures cover a normal batch, duplicates, ties, a singleton, extreme coordinates, "
         "an empty catalog and zero queries. Default mode and explicit modes matched the expected files."),
        ("Independent oracle", "Python’s arbitrary-precision tuple minimum matched both C++ algorithms on 80 seeded "
         "small datasets, a grid of queries with reversed input and three stress shapes."),
        ("Stress and malformed input", "8,192 clustered, 65,536 co-located and 4,096 collinear facilities passed. "
         "Sixteen malformed workloads failed cleanly in both modes, including a truncated late query."),
        ("Benchmark cross-check", "Each timed pair agreed with the scan result for every query. "
         "This check complements the independent oracle and written proof."),
    ], [139, WIDTH - 139], dense=True)
    r.p("The full CLI suite and its exact fixture outputs are included with the source. "
        "The maximum-distance fixture returns 1000000000 8000000000000000000.", "small")
    r.finish()

    r.start("Experiment", "Benchmark protocol and results")
    r.p("<b>Host.</b> Apple M4 MacBook Air, 16 GB RAM, arm64, macOS 27.2.1, Apple Clang 21.0.0. "
        "Single-threaded C++17 with -O3 and -DNDEBUG. The experiment ran on 3 December 2026. "
        "The environment log includes the complete compiler flags.")
    r.p("<b>Workload.</b> Four sizes and three seeded distributions (12 cases). Uniform points occupy "
        "a square grid. Clustered points occupy four 501 × 501 m windows, and one in four queries "
        "is citywide. Coincident points all occupy (0, 0), with citywide queries. Each case reuses "
        "the same 1,024 queries across both methods and all seven repeats.")
    r.p("<b>Timing.</b> Use std::chrono::steady_clock. Warm both methods and alternate their order. "
        "Time construction from the existing point vector, including allocation and copy. Each build "
        "measurement averages 64 builds for n ≤ 256, eight for 4,096 and one for 65,536. "
        "Each query measurement divides a timed batch by 1,024 and includes writes to preallocated "
        "answer storage. Generation, I/O, result checking and point counting occur outside timing.")
    r.h("Table 1. Median timings and measured points examined")
    rows = []
    for row in RECORDS:
        rows.append((
            row["distribution"].capitalize(), f"{int(row['n']):,}",
            pair(row, "build_us"), pair(row, "query_ns", 1000),
            number(row, "linear_examined", 0) + " / " + number(row, "kd_mean_examined", 1),
            row["correctness"],
        ))
    widths = [76, 62, 92, 88, 124, WIDTH - 442]
    r.table(["Distribution", "Facilities", "Build (µs)<br/>Scan / tree",
             "Query (µs)<br/>Scan / tree", "Points per query<br/>Scan / tree mean", "Check"],
            rows, widths, numeric_from=1, dense=True)
    r.p("All 84 timed repeat pairs passed, covering 86,016 output comparisons. Raw repetitions and "
        "minimum, median and maximum batch timings appear in the benchmark CSVs. Query timings are "
        "medians of batch averages, so they do not estimate individual-request tail latency.", "small")
    r.finish()

    r.start("Analysis", "Geometry controls pruning")
    r.chart(BENCH / "performance.png", WIDTH * 4.15 / 10.7)
    r.p("<b>Figure 1.</b> Latency and point visits across the 12 measured workloads. Both panels use "
        "log scales to show the separation between small and full-tree searches.", "small")
    r.h("Why the results differ")
    r.p(f"<b>Uniform.</b> At 65,536 facilities, a scan examined all 65,536 points per query. "
        f"The tree averaged {number(uniform, 'kd_mean_examined', 1)} and reached a measured maximum of "
        f"{int(uniform['kd_max_examined']):,}. A nearby incumbent makes many far split planes too distant.")
    r.p(f"<b>Clustered.</b> The tree averaged {number(cluster, 'kd_mean_examined', 1)} points "
        f"and reached a maximum of {int(cluster['kd_max_examined']):,} at the same size. "
        "The mixed query distribution includes queries in gaps between clusters, where a larger "
        "incumbent radius can cross more split planes. The aggregate benchmark does not isolate this effect.")
    r.p(f"<b>Coincident.</b> The tree visited all 65,536 points and took "
        f"{number(coincident, 'kd_query_ns_median', 3, 1000)} µs per query, versus "
        f"{number(coincident, 'linear_query_ns_median', 3, 1000)} µs for the scan. "
        "Its bound never exceeds the distance to the shared coordinate. Recursive traversal adds work "
        "even though both methods evaluate the same number of points.")
    r.h("Timing spread and storage")
    r.p(f"For 65,536 uniform points, the seven k-d tree batch averages ranged from "
        f"{number(uniform, 'kd_query_ns_min', 3, 1000)} to "
        f"{number(uniform, 'kd_query_ns_max', 3, 1000)} µs per query. The scan ranged from "
        f"{number(uniform, 'linear_query_ns_min', 3, 1000)} to "
        f"{number(uniform, 'linear_query_ns_max', 3, 1000)} µs. Both methods retained "
        f"{int(uniform['kd_point_bytes']):,} bytes (768 KiB) of facility-vector capacity at this size. "
        "This measure excludes vector metadata, allocator overhead, input buffers and recursion. The "
        "tree uses a logarithmic query stack, while the scan uses constant auxiliary query space.")
    r.p("The tree’s measured query work depends on the distribution. Its balanced height limits depth. "
        "Its exact nearest-neighbor search still has a linear worst case.", "small")
    r.finish()

    r.start("Recommendation", "Choose by queries per rebuild")
    r.h("Amortization")
    r.p("For one index build and Q queries, estimate total cost as build time + Q × query time. "
        "When the tree saves time per query, divide its extra construction time by its query-time saving "
        "in the same units. The first integer strictly above that ratio is the estimated crossover.")
    crossover = []
    for name, n in [("uniform", 32), ("uniform", 4096), ("uniform", 65536),
                    ("clustered", 65536), ("coincident", 65536)]:
        row = data(name, n)
        point = row["strict_break_even_queries"]
        crossover.append((name.capitalize(), f"{n:,}", f"{int(point):,}" if point else "No crossover"))
    r.table(["Distribution", "Facilities", "Estimated minimum queries per build for tree"],
            crossover, [110, 100, WIDTH - 210], numeric_from=1, dense=True)
    r.p(f"For 65,536 uniform facilities, the scan/tree build took {pair(uniform, 'build_us', 1000)} ms, "
        f"and a query took {pair(uniform, 'query_ns', 1000)} µs. At 32 uniform facilities, "
        f"the scan/tree query time was {pair(small, 'query_ns', 1000)} µs. "
        "At this scale, the setup cost and absolute query-time difference both matter. These crossover "
        "estimates use medians from warm repeated batches and can shift on another workload.")
    r.h("Recommended use")
    r.p("Use the tree for repeated lookups against a relatively stable, spatially spread catalog. "
        "Use the scan for few queries, frequent rebuilds or strongly degenerate point sets. "
        "For co-located sites, an exact safeguard is to index one representative per coordinate "
        "with the minimum eligible ID under this tie contract. Keep a scan for comparison and fallback.")
    r.h("Model limits and follow-up")
    r.p("The planner assumes all facilities are eligible and stays within one projected grid. "
        "Rounding can create additional ties. Longitude and latitude have angular units and longitude wraps. "
        "For regional surface distance, use ellipsoidal geodesics with a valid index bound. "
        "For driving time, use a road-network cost model.")
    r.p("The evidence covers one machine, one seed per case and synthetic warm batches. "
        "Next, replay a real city catalog and a held-out query trace across several seeds or days. "
        "Separate within-cluster and gap queries, vary queries per rebuild, and compare the current tree, "
        "a bounding-box variant and coordinate deduplication on p50/p95 latency, build time and peak memory.")
    r.h("References")
    r.p('Bentley, J. L. (1975). <i>Multidimensional binary search trees used for associative searching</i>. '
        '<link href="https://doi.org/10.1145/361002.361007" color="#00665E">Communications of the ACM 18(9), 509–517.</link><br/>'
        'ISO C++ working draft. <link href="https://eel.is/c++draft/alg.sort" color="#00665E">Sorting complexity, [alg.sort].</link><br/>'
        'GeographicLib. <link href="https://geographiclib.sourceforge.io/html/GeodSolve.1.html" color="#00665E">GeodSolve documentation for inverse geodesics and WGS84.</link>',
        "small")
    r.finish()
    r.canvas.save()


if __name__ == "__main__":
    render()
