# Free release readiness

Version 0.1.0 is a local release candidate, not a publicly deployed application.

## Prepared locally

- Two-file upload, validation, preview, and configured comparison.
- Background workers with progress, cancellation, stale-message protection, and cleanup.
- Added, removed, changed-field, and summary CSV downloads with formula-prefix handling.
- Static help and privacy pages, example downloads, and a GitHub feedback issue template.
- Limits of 2 MiB, 50,000 records, 100 columns, and 250,000 data cells per file.
- Production content security and response headers, also exercised in local preview.
- CI workflow for unit tests, lint, build, and browser checks.
- Automated accessibility and viewport checks across Chromium desktop, Android-sized Chromium, and iPhone-sized WebKit configurations.
- Network assertions verifying the tested file workflow sends no selected data to a server and uses no application storage.
- Performance benchmark script and measured results in PERFORMANCE.md.

## Before going public

- Push the release commit and verify that GitHub Actions passes in GitHub; local execution does not confirm remote CI.
- Review and merge the release branch into main.
- Choose hosting and complete deployment using DEPLOYMENT.md.
- Verify anonymous feedback access. Repository visibility and Issues availability still require confirmation.
- Perform the hosted smoke checks and a physical phone spot check.
- Add the actual public URL to canonical and sitemap metadata.

## Deliberate scope

No accounts, payments, ads, analytics, database, or custom domain are needed for the first free release. No hosted-site or GitHub settings were changed during local preparation.

Automated accessibility checks cover tested states and cannot prove complete accessibility. Browser emulation is not physical-device testing, and CPU throttling is not a memory benchmark.
