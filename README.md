# CSV Compare

A browser-based tool for comparing two CSV files by a matching column.

## Current milestone

Two-file upload, preview, configuration, and comparison are implemented. Choose an old and a new UTF-8 comma-delimited CSV up to 2 MB each, or load the example in each panel. Select `order_id` for the bundled examples, then compare. The expected result is 1 added, 1 removed, 1 changed, and 2 unchanged records.

Choose a shared unique matching column and at least one other shared comparison column. Header names match exactly. Columns only present in one file are listed and excluded. Keys must be non-empty and unique in each file. Values compare as case-sensitive text, with optional trimming of leading and trailing spaces in keys and values. Changing a file or setting clears previous results. Results can be filtered by category and are paginated with 10 records per page.

Values stay as text, including leading zeros. Empty and duplicate headers, inconsistent record widths, malformed quoting, invalid UTF-8, and unsupported file types produce errors. Fully blank records are ignored; header-only files are valid. The size limit is provisional while processing runs on the main thread.

## Local development

Use Node.js 24.11.1 and npm. The Node version is recorded in `.nvmrc`; nvm users can run `nvm install` and `nvm use`.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Stop the server with Ctrl+C.

## Verify changes

```sh
npm run lint
npm run build
npm test
```

Run `npm run preview` to serve the production build locally after building.

## Project structure

- `src/App.tsx`: independent upload jobs, cancellation, and file-reading coordination
- `src/components/FileUpload.tsx`: accessible file selection and sample control
- `src/components/CsvPreview.tsx`: counts and first 10 data records
- `src/components/ComparisonPanel.tsx`: comparison settings, validation feedback, and paged results
- `src/components/ProcessingStatus.tsx`: phase indicators, measurable comparison progress, and cancellation controls
- `src/lib/csv/parseCsv.ts`: parsing and validation independent of React
- `src/lib/comparison/compareRows.ts`: pure matching and comparison functions using Map indexes
- `src/types/csv.ts`: shared parsed-data contract
- `tests/parseCsv.test.ts`: parser and file validation tests
- `tests/compareRows.test.ts`: matching, field changes, key validation, and normalisation tests
- `src/workers/csv.worker.ts`: background parsing and comparison entry point
- `src/workers/job.ts`: job IDs, worker responses, cancellation, failure handling, and cleanup
- `tests/workerJob.test.ts`: stale responses, cancellation, worker failures, and resource disposal
- `src/main.tsx`: application entry point
- `src/index.css` and `src/App.css`: styles
- `public/`: static assets
- `vite.config.ts`: development and build configuration
- `package-lock.json`: resolved dependency versions; commit this file

## Development sequence

1. Local setup and Git baseline.
2. CSV upload, parsing, validation, and preview.
3. Two-file configuration and tested comparison engine.
4. Web Worker processing and cancellation.
5. Results, safe downloads, and performance limits.
6. Interface polish and public launch.

Files are processed in the browser without an application backend or database. The bundled sample is fetched from this app's static assets. Tests use Node's built-in test runner and TypeScript stripping for this milestone; Vitest can be introduced when component tests are needed.

Parsing and comparison run in dedicated module Web Workers. Reading shows phase-based indeterminate progress; comparison percentages count indexing and comparison records rather than estimate elapsed time. Cancellation terminates the job's worker, and replacing a file aborts sample loading and cancels previous processing. Settings changes and component unmounts cancel active comparison jobs. Old job IDs cannot update newer state. Workers are released on success, error, or cancellation.

Current limitations: the 2 MB per-file limit remains provisional rather than benchmarked. Parsed data and full result sets are still copied between workers and the interface; browser memory and structured-clone overhead remain finite. Worker processing does not provide unlimited file capacity. Downloadable reports and composite matching keys are future milestones. A header-only file is valid and compares as zero records.

## Git workflow

Create a feature branch with `git switch -c feat/csv-upload`. Review `git status` and `git diff`, stage specific changed files, and commit a focused change after verification.

Never commit private CSV files, credentials, or local environment values. Dependencies, build output, and environment files are ignored. A hosted Git remote has not been configured.

## Vite template reference

This template provides a minimal setup to get React working in Vite with HMR and some Oxlint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the Oxlint configuration

If you are developing a production application, we recommend enabling type-aware lint rules by installing `oxlint-tsgolint` and editing `.oxlintrc.json`:

```json
{
  "$schema": "./node_modules/oxlint/configuration_schema.json",
  "plugins": ["react", "typescript", "oxc"],
  "options": {
    "typeAware": true
  },
  "rules": {
    "react/rules-of-hooks": "error",
    "react/only-export-components": ["warn", { "allowConstantExport": true }]
  }
}
```

See the [Oxlint rules documentation](https://oxc.rs/docs/guide/usage/linter/rules) for the full list of rules and categories.
