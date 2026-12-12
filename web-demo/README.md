# Nearest Facility Lookup web demo

An offline browser demo for Case Study 190, DSA II, by Soham Patil (roll number 150096725191), ITM Skills University. The C++ submission still builds and tests from the parent directory.

## Install, run, and build

Use Node.js 20 or newer. The demo has zero third-party dependencies.

```sh
cd web-demo
npm ci --offline --no-audit --no-fund
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/). The server listens on the local computer. The map, styles, code, and benchmark files work without internet access, a map service, or an API key.

```sh
npm run build
npm run preview
```

The build writes the static site and copies the saved C++ graph, CSV, and environment record to `dist/`. Preview the build at [http://127.0.0.1:4173/](http://127.0.0.1:4173/), or serve `dist/` with a local static HTTP server. The browser loads JavaScript modules over HTTP.

## Verify

```sh
npm test
make -C .. test
```

The browser tests run both search implementations against every fixture under `../tests/data/`. They also check visit order, equality at the KD-tree split, pruning, coincident facilities, and the full integer coordinate range. Distances and split bounds use `BigInt`, so the largest fixture result, 8,000,000,000,000,000,000, remains exact.

`site/lookup.mjs` performs the searches and records each decision. `site/map.mjs` renders the Cartesian map, tree regions, and current trace state. Compare shows the final results for both searches and plays the KD-tree trace.

## 60-second viva

| Time | Show | Say |
|---|---|---|
| 0–10 s | Open the default grid, click **Effective pruning**, then **Compare**. | “Both searches use the same points and straight-line distance. Facility #6 wins with squared distance 5.” |
| 10–23 s | Point at the hatched regions and compare the visit counts. Click **Reset trace**, **Play**, then **Pause**. | “The KD-tree checks 4 of 12 facilities. The linear scan checks all 12. The animation follows the actual search decisions.” |
| 23–40 s | Click **KD-tree**, then **Equal-distance tie**. Point to the far region and step once. | “The split bound equals the current best, 4. Checking the far side finds #1 at the same distance. The smaller ID wins.” |
| 40–47 s | Click **Compare** again. | “Here, both methods check all three facilities and return #1.” |
| 47–60 s | Expand **Benchmark Evidence**. | “These timings are saved C++ measurements. A static catalog with many queries can repay the tree’s build cost. A small or co-located catalog can favor a linear scan.” |

Click a facility marker to select it or choose its ID from the dropdown. Clicking a marker shared by multiple facilities cycles through their IDs. Use **Add at query** to insert a facility at the current X/Y coordinates, including an occupied location. **Reset example** restores the default query and catalog.
