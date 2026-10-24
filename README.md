# CSV Compare

A browser-based tool for comparing two CSV files by a matching column.

## Current milestone

Local foundation only. CSV upload and comparison are the next milestones. The interface currently displays the generated React starter.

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
```

Run `npm run preview` to serve the production build locally after building.

## Project structure

- `src/App.tsx`: React interface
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

The first release will process files in the browser and does not need an application backend or database.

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
