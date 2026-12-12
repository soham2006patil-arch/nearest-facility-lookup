"""Exercise the public CLI against fixtures and an independent Python oracle."""

import random
import subprocess
import sys
import unittest
from pathlib import Path

DATA = Path(__file__).resolve().parent / "data"
BINARY = Path(sys.argv[1]).resolve()
sys.argv.pop(1)


def run_lookup(mode, data):
    return subprocess.run(
        [BINARY, *mode], input=data, capture_output=True, text=True,
        timeout=15, check=False,
    )


def encode(points, queries):
    rows = [(len(points), len(queries)), *points, *queries]
    return "\n".join(" ".join(map(str, row)) for row in rows) + "\n"


def oracle(points, queries):
    # Arbitrary-precision arithmetic and a separately implemented tuple minimum.
    lines = []
    for qx, qy in queries:
        if not points:
            lines.append("NONE\n")
            continue
        distance, facility_id = min(
            ((x - qx) ** 2 + (y - qy) ** 2, facility_id)
            for facility_id, x, y in points
        )
        lines.append(f"{facility_id} {distance}\n")
    return "".join(lines)


class LookupTests(unittest.TestCase):
    def check_answers(self, data, expected, modes=(("--kd",), ("--linear",))):
        for mode in modes:
            result = run_lookup(mode, data)
            self.assertEqual(result.returncode, 0, result.stderr)
            self.assertEqual(result.stderr, "")
            self.assertEqual(result.stdout, expected, mode)

    def test_hand_worked_fixtures_and_default_mode(self):
        for path in sorted(DATA.glob("*.in")):
            with self.subTest(file=path.name):
                self.check_answers(
                    path.read_text(), path.with_suffix(".expected").read_text(),
                    ((), ("--kd",), ("--linear",)),
                )

    def test_malformed_cli_input(self):
        invalid = {
            "missing header": "",
            "negative count": "-1 0",
            "too many facilities": "1000001 0",
            "too many queries": "0 1000001",
            "invalid coordinate": "1 0\n1 1000000001 0",
            "invalid query": "0 1\n0 -1000000001",
            "duplicate ID": "2 0\n1 0 0\n1 10 10",
            "zero ID": "1 0\n0 0 0",
            "oversize ID": "1 0\n1000000001 0 0",
            "truncated facility": "1 0\n1 12",
            "truncated late query": "1 2\n1 0 0\n0 0\n0",
            "fractional": "0 1\n1.5 0",
            "numeric suffix": "0 1\n1x 0",
            "integer overflow": "0 1\n99999999999999999999999 0",
            "extra token": "0 0\n1",
            "leading plus": "0 1\n+1 0",
        }
        for description, data in invalid.items():
            for mode in (("--kd",), ("--linear",)):
                with self.subTest(case=description, method=mode):
                    result = run_lookup(mode, data)
                    self.assertEqual(result.returncode, 2)
                    self.assertEqual(result.stdout, "")
                    self.assertIn("error:", result.stderr)

    def test_unknown_mode(self):
        for mode in (("--unknown",), ("--kd", "--linear")):
            result = run_lookup(mode, "0 0\n")
            self.assertEqual(result.returncode, 2)
            self.assertEqual(result.stdout, "")
            self.assertIn("Usage:", result.stderr)

    def test_all_grid_queries_and_input_permutation(self):
        points = [(17, -1, 0), (4, 1, 0), (9, 0, 1), (30, 0, -1),
                  (3, 0, -1), (5, 1, 1), (81, 2, 3)]
        queries = [(x, y) for x in range(-5, 6) for y in range(-5, 6)]
        expected = oracle(points, queries)
        self.check_answers(encode(points, queries), expected)
        self.check_answers(encode(list(reversed(points)), queries), expected)

    def test_seeded_random_small_instances(self):
        rng = random.Random(190)
        for trial in range(80):
            n = rng.randrange(81)
            ids = rng.sample(range(1, 160), n)
            points = [(key, rng.randint(-8, 8), rng.randint(-8, 8)) for key in ids]
            queries = [(rng.randint(-12, 12), rng.randint(-12, 12)) for _ in range(25)]
            with self.subTest(trial=trial):
                self.check_answers(encode(points, queries), oracle(points, queries))

    def test_clustered_and_degenerate_stress(self):
        rng = random.Random(1729)
        centers = [(-4000, 3000), (3000, 2000), (100, -5000)]
        clusters = []
        for key in range(1, 8193):
            x, y = rng.choice(centers)
            clusters.append((key, x + rng.randint(-29, 29), y + rng.randint(-29, 29)))
        queries = [*centers, (0, 0), (-10000, 10000), *[(x + 14, y - 18) for x, y in centers]]
        self.check_answers(encode(clusters, queries), oracle(clusters, queries))

        identical = [(key, 5, -5) for key in range(65536, 0, -1)]
        identical_queries = [(5, -5), (6, -5), (-1_000_000_000, 1_000_000_000)]
        self.check_answers(
            encode(identical, identical_queries), oracle(identical, identical_queries)
        )

        collinear = [(key, key - 2048, 0) for key in range(1, 4097)]
        self.check_answers(encode(collinear, queries), oracle(collinear, queries))


if __name__ == "__main__":
    unittest.main(verbosity=2)
