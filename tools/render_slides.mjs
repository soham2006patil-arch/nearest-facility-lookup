/** Build the editable four-slide viva deck from the benchmark summary. */
import { readFile, mkdir, mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const defaults = path.join(os.homedir(), ".cache", "codex-runtimes", "codex-primary-runtime", "dependencies");
const modules = process.env.RUNTIME_NODE_MODULES || path.join(defaults, "node", "node_modules");
process.env.RUNTIME_NODE_MODULES = modules;
const python = process.env.RUNTIME_PYTHON || path.join(defaults, "python", "bin", "python3");
const skill = process.env.PRESENTATION_SKILL_DIR;
if (!skill) throw new Error("Set PRESENTATION_SKILL_DIR to the installed Presentations skill directory.");

const skillModule = (name) => pathToFileURL(path.join(skill, "container_tools", name)).href;
const { Presentation, PresentationFile } = await import(
  pathToFileURL(path.join(modules, "@oai", "artifact-tool", "dist", "artifact_tool.mjs")).href
);
const { finalizePresentation, makeSpeakerNotesParagraphs } = await import(skillModule("artifact_tool_utils.mjs"));
const { defineLayoutSlot, fillLayoutSlot } = await import(skillModule("native_layout_slots.mjs"));

const stageRoot = path.join(root, "build", "slides");
await mkdir(stageRoot, { recursive: true });
const stage = await mkdtemp(path.join(stageRoot, "run-"));
const finalPath = process.env.CASE190_PPTX_PATH
  || path.join(root, "slides", "Case_Study_190_Viva.pptx");

const [columns, ...csvRows] = (await readFile(path.join(root, "benchmark", "summary.csv"), "utf8"))
  .trim().split(/\r?\n/).map((line) => line.split(","));
const summary = csvRows.map((row) => Object.fromEntries(columns.map((column, i) => [column, row[i]])));
const measured = (distribution) => summary.find((r) => r.distribution === distribution && r.n === "65536");
const uniform = measured("uniform");
const cluster = measured("clustered");
const coincident = measured("coincident");

const font = "Arial";
const navy = "#142C3D";
const muted = "#48636F";
const teal = "#00665E";
const mint = "#A9EADB";
const orange = "#F6B277";
const mist = "#E9F4F3";
const white = "#FFFFFF";
const width = 1280;
const height = 720;
const pos = (left, top, width, height) => ({ left, top, width, height });
const invisible = { style: "solid", fill: "none", width: 0 };

const deck = Presentation.create({ slideSize: { width, height } });
const master = deck.masters.add("Case Study 190");
const coverLayout = deck.layouts.add("Case study cover");
const bodyLayout = deck.layouts.add("Case study content");
for (const layout of [coverLayout, bodyLayout]) layout.setParentLayoutId(master.id);

function typography(size, color = navy, extra = {}) {
  return {
    typeface: font, fontSize: `${size}pt`, color, verticalAlignment: "top",
    insets: 0, autoFit: "none", ...extra,
  };
}

const titleSlot = defineLayoutSlot(bodyLayout, {
  name: "Title", type: "title", index: 0, position: pos(76, 62, 1128, 67),
  style: typography(34, navy, { bold: true }),
});
const subtitleSlot = defineLayoutSlot(bodyLayout, {
  name: "Subtitle", type: "subtitle", index: 1, position: pos(76, 143, 1128, 47),
  style: typography(17, muted),
});
const coverTitle = defineLayoutSlot(coverLayout, {
  name: "Title", type: "title", index: 0, position: pos(76, 225, 580, 185),
  style: typography(48, white, { bold: true }),
});

function box(slide, name, x, y, w, h, fill, stroke = "none", border = 0, geometry = "rect") {
  return slide.shapes.add({
    name, geometry, position: pos(x, y, w, h), fill,
    line: border ? { style: "solid", fill: stroke, width: border } : invisible,
  });
}

function label(slide, name, value, x, y, w, h, size, color = navy, extra = {}) {
  const shape = box(slide, name, x, y, w, h, "none", "none", 0, "textbox");
  shape.text = value;
  shape.text.style = typography(size, color, extra);
  return shape;
}

function addBody(title, subtitle) {
  if ([title, subtitle].some((heading) => heading.endsWith("."))) {
    throw new Error("Slide headings must omit a trailing period.");
  }
  const slide = deck.slides.add({ layoutId: bodyLayout.id });
  slide.background.fill = white;
  fillLayoutSlot(slide, titleSlot, title);
  fillLayoutSlot(slide, subtitleSlot, subtitle);
  return slide;
}

function heading(slide, value, x, y, w, h = 36) {
  if (value.endsWith(".")) throw new Error("Panel heading ends in a period.");
  return label(slide, "Panel heading", value, x, y, w, h, 20, navy, { bold: true });
}

function footer(slide, value) {
  label(slide, "Source note", value, 76, 663, 1128, 26, 10.5, muted, { italic: true });
}

function notes(slide, cues, sources) {
  slide.speakerNotes.text = makeSpeakerNotesParagraphs({ cues, sources });
}

const cover = deck.slides.add({ layoutId: coverLayout.id });
cover.background.fill = navy;
box(cover, "Illustration background", 676, 0, 604, 720, "#102532");
for (let x = 676; x < 1280; x += 50) box(cover, "Illustration grid", x, 0, 1, 720, "#253F4E");
for (let y = 35; y < 720; y += 50) box(cover, "Illustration grid", 676, y, 604, 1, "#253F4E");
for (const [x, y] of [[744, 185], [878, 113], [1098, 159], [1206, 239], [761, 419],
                      [846, 550], [1002, 588], [1156, 482], [1231, 599]]) {
  box(cover, "Facility location", x - 5, y - 5, 10, 10, "#7CA39E", "none", 0, "ellipse");
}
box(cover, "Nearest-distance radius", 829, 228, 264, 264, "none", "#67B7B0", 2, "ellipse");
box(cover, "Query-to-facility distance", 961, 359, 132, 3, mint);
box(cover, "Query", 950, 349, 22, 22, orange, "none", 0, "ellipse");
box(cover, "Nearest facility", 1082, 349, 22, 22, mint, "none", 0, "ellipse");
label(cover, "Query label", "Query", 913, 303, 100, 32, 14, orange, { alignment: "center" });
label(cover, "Nearest facility label", "Nearest facility", 1066, 391, 190, 33, 14, mint);
label(cover, "Case study label", "CASE STUDY 190", 76, 158, 470, 31, 14, mint, { bold: true });
fillLayoutSlot(cover, coverTitle, "Nearest Facility\nLookup");
label(cover, "Subtitle", "Exact nearest-neighbor search on a local city grid", 76, 425, 520, 76, 20, "#E0F0EF");
label(cover, "Student details", "Soham Patil (Roll No. 150096725191)", 76, 543, 520, 34, 16, white);
label(cover, "Course", "Data Structures and Algorithm II", 76, 625, 520, 32, 13.5, "#A6C3C7");
notes(cover, [
  "Ask the audience what the city should return when two facilities sit at the same distance.",
  "The input is a static catalog of facility IDs and integer Cartesian coordinates. The query returns the ID and exact squared distance, or NONE for an empty catalog.",
], ["Algorithm Design, Problem and contract."]);

const algorithms = addBody(
  "Exact ties can cross a split plane",
  "Both methods minimize squared Euclidean distance, then facility ID",
);
heading(algorithms, "Linear scan", 76, 216, 365);
label(algorithms, "Scan method", "Examine every facility and keep the smallest (distance², ID) pair.",
  76, 265, 365, 88, 19, muted);
heading(algorithms, "Median-balanced k-d tree", 478, 216, 700);
label(algorithms, "Tree method", "Alternate x and y median splits. Visit the near side first and search the far side when its lower bound is at most the best distance².",
  478, 265, 700, 105, 19, muted);

box(algorithms, "Example background", 76, 402, 1128, 212, mist);
heading(algorithms, "Example with query (0, 0)", 98, 424, 1050);
const trace = [
  ["1. Root", "ID 9 at (−2, 6)", "Distance² = 40"],
  ["2. Near branch", "ID 2 at (0, 2)", "Distance² = 4"],
  ["3. Far branch", "ID 1 at (−2, 0)", "Distance² = 4, so ID 1 wins"],
];
trace.forEach(([stage, point, outcome], i) => {
  const x = 98 + i * 362;
  if (i) box(algorithms, "Trace divider", x - 13, 478, 1, 106, "#B4D4D0");
  label(algorithms, "Trace stage", stage, x, 476, 340, 28, 14, teal, { bold: true });
  label(algorithms, "Trace point", point, x, 511, 340, 32, 19, navy, { bold: true });
  label(algorithms, "Trace outcome", outcome, x, 553, 340, 31, 15, muted);
});
footer(algorithms, "Case Study 190 design and hand-worked equality fixture");
notes(algorithms, [
  "The root’s x coordinate is −2. The query is two metres from that plane. The plane bound of four equals the incumbent squared distance.",
  "Every far-side point must be at least that far from the query on the x axis alone. Equality leaves room for a lower ID.",
  "Median partitions guarantee logarithmic depth. With a weak lower bound, the search may still visit every record.",
], ["Algorithm Design, Pseudocode and Hand trace for a split-plane tie."]);

const results = addBody(
  "Pruning drove the timing difference",
  "65,536 facilities per distribution, with 1,024 queries in each of seven repeats",
);
heading(results, "Query time and distance evaluations", 76, 210, 830);
const timing = (value) => (Number(value) / 1000).toFixed(3);
const count = (value) => Number(value).toLocaleString("en-US", { maximumFractionDigits: 1 });
const rows = [
  ["Distribution", "Scan (µs)", "Tree (µs)", "Tree points"],
  ...[uniform, cluster, coincident].map((r) => [
    r.distribution[0].toUpperCase() + r.distribution.slice(1),
    timing(r.linear_query_ns_median), timing(r.kd_query_ns_median), count(r.kd_mean_examined),
  ]),
];
const table = results.tables.add({
  rows: rows.length, columns: rows[0].length,
  left: 76, top: 260, width: 753, height: 244,
  columnWidths: [208, 170, 170, 205], values: rows,
});
table.styleOptions = { headerRow: false, bandedRows: false };
table.borders.assign({ style: "solid", fill: "#C3DCD8", width: 1 });
for (let r = 0; r < rows.length; r++) {
  table.rows[r].height = 61;
  for (let col = 0; col < rows[0].length; col++) {
    const cell = table.getCell(r, col);
    cell.fill = r === 0 ? navy : r % 2 ? mist : white;
    cell.text.style = typography(r === 0 ? 15 : 17, r === 0 ? white : navy, {
      alignment: col === 0 ? "left" : "right",
      verticalAlignment: "middle", bold: r === 0 || col === 0,
    });
  }
}
label(results, "Timing and count definitions", "Time is the median batch average per query. Point counts are means.",
  76, 528, 753, 52, 13.5, muted);
box(results, "Evidence divider", 860, 260, 1, 245, "#B4D4D0");
label(results, "Scan work", "65,536", 890, 274, 300, 66, 41, teal, { bold: true });
label(results, "Scan work description", "points per scan query in every distribution",
  890, 350, 284, 84, 19, muted);
label(results, "Correctness result", "All 84 timed repeat pairs agreed across the full study.",
  890, 454, 293, 82, 16, navy, { bold: true });
footer(results, "Nearest Facility Lookup benchmark, 3 December 2026");
notes(results, [
  "The full benchmark uses 32, 256, 4,096 and 65,536 records. Method order alternates and generation is outside all timings.",
  "The co-located case forces both branches because the split bound is always less than or equal to the shared squared distance.",
  "Clustered queries include a citywide component. Wide searches across gaps are a plausible contributor to the higher mean and the report proposes measuring that directly.",
], ["Benchmark summary, 65,536-facility rows for uniform, clustered and coincident data.",
    "Final report, pages 4–5, for repeated timings and point counts."]);

const recommendation = addBody(
  "Choose by queries per rebuild",
  "The index pays off when accumulated query savings cover construction",
);
heading(recommendation, "Use the k-d tree", 76, 217, 520);
label(recommendation, "Indexed workload", "Repeated queries on a stable catalog with spatial spread.",
  76, 267, 501, 76, 19, muted);
const threshold = Number(uniform.strict_break_even_queries);
label(recommendation, "Measured crossover", `About ${threshold.toLocaleString("en-US")} queries`,
  76, 357, 520, 63, 31, teal, { bold: true });
label(recommendation, "Crossover definition", "Estimated crossover for 65,536 uniform facilities on the test machine.",
  76, 426, 500, 70, 17, muted);
box(recommendation, "Recommendation divider", 620, 217, 1, 282, "#B4D4D0");
heading(recommendation, "Use the linear scan", 657, 217, 550);
label(recommendation, "Scan workload", "Few queries per build, frequent updates, or heavily co-located facilities.",
  657, 267, 523, 100, 19, muted);
label(recommendation, "Duplicate safeguard", "At a shared site, keep the smallest eligible ID as the exact representative.",
  657, 390, 523, 80, 17, navy);
box(recommendation, "Follow-up band", 76, 531, 1128, 92, mist);
label(recommendation, "Follow-up experiment",
  "Replay real city queries and measure p95 latency. Use geodesic distance or road travel time if the service needs it.",
  99, 549, 1080, 64, 17, navy);
footer(recommendation, "Nearest Facility Lookup benchmark and final report, Recommendation");
notes(recommendation, [
  "Derive the crossover as extra build time divided by query time saved, keeping both in the same units. For strict improvement, take the next integer above that ratio.",
  "The benchmark covers a synthetic local projection. A road-time service optimizes a different cost and needs a compatible algorithm and tie rule.",
  "Deduplication is safe because co-located facilities have equal distance to every query under this metric and eligibility contract.",
], ["Final report, page 6, for measured workload recommendations and limitations.",
    "GeographicLib GeodSolve, https://geographiclib.sourceforge.io/html/GeodSolve.1.html."]);

for (const [i, slide] of deck.slides.items.entries()) {
  const preview = await deck.export({ slide, format: "png", scale: 1 });
  await writeFile(path.join(stage, `slide-${i + 1}.png`), new Uint8Array(await preview.arrayBuffer()));
}
const candidatePath = path.join(stage, "candidate.pptx");
await (await PresentationFile.exportPptx(deck)).save(candidatePath);
const result = await finalizePresentation({
  workspaceDir: root,
  candidatePath,
  finalPath,
  pythonExecutable: python,
  integrityValidatorPath: path.join(skill, "container_tools", "inspect_presentation_package_integrity.py"),
  layoutValidatorPath: path.join(skill, "container_tools", "inspect_presentation_layout_geometry.py"),
  layoutArgs: ["--expected-slide-size-emu", "12192000,6858000", "--validate-bullet-geometry", "--require-native-table-slide", "3"],
  explicitTotalSlideCount: 4,
  requiredNativeTableOwnerSlides: [3],
  fontPolicy: { basis: "design", families: [font] },
  verifyArtifactToolImport: true,
  receiptPath: path.join(stage, "validation.json"),
});
console.log(result.finalPath ?? finalPath);
