# Search discovery setup

Production origin: https://csv-compare.pages.dev

The site includes canonical URLs for the homepage, help, and privacy pages, a sitemap at /sitemap.xml, and a sitemap reference in robots.txt. Help and privacy use extensionless preferred URLs because Cloudflare Pages redirects their .html URLs to those paths. The homepage also has a descriptive title and social-sharing metadata. Do not add invented verification values, ratings, traffic claims, or schema eligibility claims.

## Publish and verify the metadata

1. Review this change, commit and push the feature branch, then merge the pull request after CI passes.
2. Wait for the production deployment from main.
3. Open https://csv-compare.pages.dev/sitemap.xml and verify that the XML loads.
4. Open https://csv-compare.pages.dev/robots.txt and check the Sitemap line.
5. Check page source for the canonical link on the homepage, /help, and /privacy.

## Google Search Console

1. Sign in at https://search.google.com/search-console/.
2. Add a URL-prefix property for https://csv-compare.pages.dev/ exactly, including HTTPS.
3. Choose HTML tag verification, if offered. Copy the exact google-site-verification meta element supplied by Google.
4. Add that tag to the head of index.html, deploy it through the usual branch and pull-request process, then click Verify in Search Console.
5. Keep the verification tag after verification; Google can recheck it.
6. Submit sitemap.xml in the property's Sitemaps section.
7. Inspect the homepage and /help with URL Inspection. Check the live page if needed and request indexing when available.

The account-specific HTML verification tag has been added to index.html. Deploy this change before clicking Verify. Search Console verification, sitemap submission, and indexing have not been completed by this code change.

## After submission

Monitor indexing, impressions, clicks, and actual queries. Sitemaps and indexing requests do not guarantee indexing or rankings. Search Console does not require adding Google Analytics, and this release continues to include no analytics scripts.

The homepage application is client-rendered. Google can render JavaScript, but the help page provides directly served HTML content. Consider prerendering useful homepage content later if inspection reveals rendering issues. Avoid creating duplicate keyword pages with no distinct user value.

If the domain changes later, update canonical links, sitemap entries, robots.txt, and social URLs together, and plan redirects from the former address.

## References

- https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap
- https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls
- https://support.google.com/webmasters/answer/9008080
