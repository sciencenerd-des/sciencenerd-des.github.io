# Portfolio checks

Use Node 22, Python 3.10+ and Chromium. From the repository root:

```sh
python3 scripts/build_pages.py
python3 tests/portfolio/static_checks.py dist
cd tests/portfolio
npm ci
npm audit --audit-level=high
npx --no-install playwright install chromium
PORTFOLIO_ROOT=../../dist npm test
```

Linux automation can use `playwright install --with-deps chromium`. Set
`CHROMIUM_PATH` if using a compatible installed Chromium. `QA_FILTER` selects
checks by name (an empty match fails). The suite tests built routes, images and
data requests, KPI/filter/reset behavior, link and deep-link navigation, tables,
CSV exports, keyboard access, axe, and reflow; it captures screenshots at
390×844, 768×1024, 1440×900 and 1920×1080. The older 320px overflow and keyboard
checks still run. Results, screenshots and navigation timings are written to
`evidence/`. Timing measurements are not Lighthouse scores.

Check an actual public Cloudflare Pages deployment, rather than localhost:

```sh
PORTFOLIO_URL=https://your-project.pages.dev REQUIRE_PAGES_HEADERS=1 npm test
```

`PORTFOLIO_URL` must be an HTTPS origin, not a path or authenticated URL.
`REQUIRE_PAGES_HEADERS=1` checks the production policy and HTTP 404; leave it
off for hosts that don't implement Cloudflare's `_headers`. To wait for the
latest deployment rather than smoke-testing the old release, also provide
`EXPECT_DEPLOYMENT_SHA` (the full commit SHA in the deployed
`/deployment.json`). GitHub Actions provides this automatically for push-to-main
smoke when the non-secret repository variable `PORTFOLIO_PRODUCTION_URL` is set.
The workflow can also be manually dispatched with a public Pages preview URL.
External links are checked for syntax in CI; the workflow does not require
unrelated external sites to be online.

## Data checks

After a Python build, run this optional check from the repository root with
Rscript, dplyr and Node 22 installed. It checks all ten new full-sample models
against R, along with empty selections and the length and finiteness of chart series.

```sh
export KPI_OUT="$(mktemp -d)"
python3 scripts/build_all.py --check-r
node --experimental-default-type=module tests/portfolio/compare-kpis.mjs
```

The browser suite also exercises the domain filter, the six tabs on every page,
clipboard content, keyboard navigation, CSV downloads, the new filters and
query strings, and responsive sizing. Run with `QA_FILTER='Library:'` to select
the expanded library checks.
