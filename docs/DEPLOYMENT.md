# Free launch deployment guide

The release is prepared locally. No hosting project has been created and no deployment has been performed.

## Before publication

1. Review and commit the release changes on the feature branch, push the branch, and open a pull request into main.
2. Wait for GitHub Actions release checks to pass. The workflow runs unit tests, linting, a production build, and browser tests in Chromium desktop, Chromium mobile emulation, and WebKit mobile emulation.
3. Review and merge the pull request. Publishing from main avoids serving unfinished feature branches as the production site.
4. Confirm that the repository's Issues feature is enabled and the feedback URL is accessible to intended visitors. If the source repository remains private, choose a public feedback repository or another contact route and update links in the app, help page, and privacy page. Do not make the source repository public just to fix feedback without an explicit decision.
5. Review help and privacy text against the selected host. No analytics or tracking scripts are included. Do not enable host-injected analytics without revisiting the privacy statement and network checks.

## Cloudflare Pages settings

For an existing GitHub repository, use Pages Git integration and select `itsd2112/csv-compare`. Do not recreate the application with a new scaffold.

| Setting | Value |
| --- | --- |
| Production branch | main |
| Repository root | repository root, leave a monorepo root blank |
| Install | npm ci |
| Build command | npm run build |
| Build output | dist |
| Node version | 24.11.1, matching .nvmrc |
| Application secrets | none |
| Database and backend | none |

The Git repository itself is rooted in the local csv-compare directory. Do not enter the parent workspace path as the hosted build root.

The compiled application uses same-origin module Web Workers. Upload the entire dist directory, including assets, help.html, privacy.html, sample files, robots.txt, and _headers. Cloudflare Pages interprets _headers for static responses. Other hosts need equivalent header configuration; merely uploading this file does not activate headers everywhere.

## Hosted smoke check

- Open the HTTPS URL in a fresh private browser session.
- Confirm the public help and privacy pages load directly.
- Load both examples, match on order_id, and confirm counts 1 added, 1 removed, 1 changed, 2 unchanged.
- Upload a small local CSV and inspect network requests: file contents and filenames must not be transmitted.
- Test all four downloads and verify the file contents, including leading-zero IDs.
- Test duplicate keys, replacing a file, clearing a file, and cancellation.
- Confirm mobile layout and keyboard navigation, and check developer console for worker-loading or CSP errors.
- Confirm the Content-Security-Policy and X-Content-Type-Options response headers are present on the deployed app and static pages.
- Confirm feedback works for someone who is not signed in as the repository owner.
- Test on an actual lower-memory phone before advertising mobile performance at the published upper limits. Emulation does not measure physical phone memory.

## Discoverability after a final URL exists

Add canonical URLs and a sitemap using the actual public origin. Do not use guessed domains. Submit the real site to search tools if desired. robots.txt currently allows crawling. No traffic or ranking outcome is guaranteed.

## Rollback

Record the deployed Git commit. If a regression appears, select the previous known-good deployment in the host and investigate on a feature branch. Re-run the release checks before publishing a fix.

## Official references

- [Cloudflare Pages Git integration](https://developers.cloudflare.com/pages/get-started/git-integration/)
- [Cloudflare React guide](https://developers.cloudflare.com/pages/framework-guides/deploy-a-react-site/)
- [Cloudflare static response headers](https://developers.cloudflare.com/pages/configuration/headers/)
- [Playwright CI setup](https://playwright.dev/docs/ci-intro)
