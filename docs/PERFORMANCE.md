# Browser performance findings

Measured on 24 October 2026 using the production build.

## Method

Host: Apple M4 on darwin arm64. Chromium 156.0.8078.4. Three runs per scenario; each timing below is a median except the worst timer gap. Every record changes at least one compared field; the wide-file workload changes all 99 non-key fields. Each run parses two files, compares their records, and prepares the changed-fields report in dedicated workers. Timings include worker startup and message transfers.

The second profile uses a mobile-sized viewport and 4x CPU throttling. This is a simulation on a desktop host, not a physical phone or a low-memory test. Worker memory is not measured. Rendering the full app, saving the browser download, and network delivery are outside this microbenchmark.

## Results

| Scenario | Input bytes | CPU slowdown | Parse one file ms | Compare ms | Export ms | Total two parses plus compare and export ms | Worst main-thread timer gap ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 50000 records | 1488911 | 1x | 21 | 122 | 124 | 288 | 89 |
| 250000 cells | 506779 | 1x | 11 | 105 | 223 | 353 | 97 |
| near byte limit | 2078898 | 1x | 9 | 32 | 29 | 140 | 54 |
| 50000 records | 1488911 | 4x | 33 | 264 | 268 | 604 | 319 |
| 250000 cells | 506779 | 4x | 17 | 257 | 363 | 670 | 361 |
| near byte limit | 2078898 | 4x | 17 | 69 | 60 | 341 | 186 |

## Release decision

Enforce 2 MiB, 50,000 data records, 100 columns, and 250,000 data cells per file. All limits apply together. A preliminary 500,000-cell case produced a worst main-thread timer gap around 715 ms under simulated 4x CPU slowdown, so that limit was reduced.

At the final limits, the largest measured timer gap was approximately 361 ms under CPU throttling. Workers move computation off the main thread but structured-clone transfers and scheduling still introduce pauses. Do not claim the interface never stalls or that files are unlimited. Recommend smaller files for constrained devices and test an actual phone before promoting upper-limit mobile performance.

## Reproduction

Run `npm run build`, install the Playwright Chromium browser, then run `npm run benchmark`. The script starts and stops its own production preview on port 4180. Raw data is written to ignored `benchmark-results/latest.json`; a snapshot of these measurements is retained as `docs/performance-results.json`.

Browser workflows are verified separately in `e2e/release.spec.ts`. Automated accessibility checks and mobile viewport checks passed in the release test matrix; these do not replace manual visual review or physical-device testing.
