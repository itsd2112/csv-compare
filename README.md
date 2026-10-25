# CSV Compare

A free browser-based CSV comparison tool. Match two snapshots by a unique key, inspect added, removed, changed, and unchanged records, and download CSV reports. File contents stay in the browser.

## Local setup

Use the Node version in .nvmrc (24.11.1) and npm. If you use nvm, run `nvm install` and `nvm use`.

```sh
npm ci
npm run dev
```

Open the printed URL. Load the sample in each panel, choose `order_id`, and compare. Expected counts: 1 added, 1 removed, 1 changed, 2 unchanged.

## Release checks

```sh
npm run check
npx playwright install chromium webkit
npm run test:e2e
```

`check` runs unit tests, lint, and a production build. Browser checks run against that build, not the development server. They cover uploads, replacement, validation, comparison, pagination, all downloads, cancellation/retry, privacy-related network assertions, response headers, keyboard skip navigation, and automated accessibility checks on the app, help page, and privacy page.

The browser matrix is Chromium desktop, mobile-sized Chromium, and mobile-sized WebKit. These are emulated profiles, not physical phones. The CI workflow repeats these checks on GitHub after the release commit is pushed.

To view the production build locally:

```sh
npm run preview:release
```

Local release preview applies the headers in public/_headers. Development preview uses Vite's normal development behaviour.

To reproduce the measured browser workloads:

```sh
npm run build
npm run benchmark
```

Raw results go to ignored benchmark-results/latest.json. See docs/PERFORMANCE.md for measurements and limitations.

## Supported inputs and rules

- UTF-8 comma-delimited CSV, quoted commas, escaped quotes, quoted newlines, and Unicode text.
- At most 2 MiB, 50,000 data records, 100 columns, and 250,000 data cells per file. All limits apply together.
- Unique, non-empty matching keys in each file. Headers match exactly.
- At least one shared comparison column other than the key.
- Case-sensitive text comparison; optional trimming applies to keys and values before comparison and duplicate detection.
- Row and column order may differ. Columns exclusive to one file are shown and excluded.
- Header-only files are valid. Fully empty records are ignored. Empty/repeated headers and wrong record widths produce errors.
- Native Excel files, alternate separators, composite keys, fuzzy matching, and numeric/date normalisation are outside this release.

## Downloads and privacy

Reports contain added records, removed records, changed fields, or summary counts. They export the full category independently of the table filter and current page. Added/removed reports preserve source column order; changed fields contains one row per field difference.

Reports use UTF-8 with a BOM and quoted CSV cells. Formula-like data and headers receive a leading apostrophe for spreadsheet safety; this changes the export text without modifying the original values held in the app. Spreadsheet applications may reformat IDs and dates, so import columns as text to preserve them.

Parsing, comparison, and export preparation run in dedicated Web Workers. Cancelling terminates active work. Replacing files or settings invalidates old jobs/results. Workers are released on completion, cancellation, or failure. Temporary download URLs are revoked after use or component unmount.

No application backend, database, analytics, advertising, external fonts, or application cookies are included. Data is held in browser memory. Ordinary static hosting requests still occur. The public privacy page explains hosting logs and external GitHub feedback. Parsed data and results are copied between workers and the interface, so finite memory and main-thread transfer overhead still apply.

## Code map

- src/App.tsx: independent file states and upload jobs.
- src/components/FileUpload.tsx and CsvPreview.tsx: selection and previews.
- src/components/ComparisonPanel.tsx: settings, comparison jobs, and paged results.
- src/components/ResultDownloads.tsx: export jobs and browser downloads.
- src/components/ProcessingStatus.tsx: phase/progress announcements and cancellation.
- src/lib/csv/parseCsv.ts: parser adapter and limits.
- src/lib/comparison/compareRows.ts: pure Map-based matching and field comparison.
- src/lib/export/buildCsvExport.ts: report schemas and CSV safety handling.
- src/workers/: message protocol, worker lifecycle, and background entry point.
- tests/: unit and worker lifecycle checks.
- e2e/: production browser checks.
- public/: static help/privacy pages, sample files, robots, favicon, and response headers.

## Free launch

- [Readiness checklist](docs/RELEASE_CHECKLIST.md)
- [Deployment guide](docs/DEPLOYMENT.md)
- [Performance findings](docs/PERFORMANCE.md)

Deployment is deferred. Confirm public feedback access before launch: the GitHub Issues link will not work for anonymous visitors if the source repository is private or Issues is disabled. Do not change repository visibility without an explicit decision.

## Git workflow

Review `git status` and `git diff`, run release checks, and commit focused changes. Never commit private CSVs, credentials, or local environment values. Dependencies, build output, browser artifacts, and environment files are ignored. Commit package-lock.json for reproducible installs.
