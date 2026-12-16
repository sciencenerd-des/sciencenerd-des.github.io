# Portfolio browser checks

Run from this directory with Node 20 or later:

```sh
npm ci
npx playwright install chromium
npm test
```

The script starts a local server on a free port. It exercises the five portfolio
routes, fixed KPI benchmarks, dashboard filters and reset, deep-linked
state, tables, CSV downloads, keyboard access, and reflow at 320px and 390px.
The Olist checks also cover state comparisons, fixed full-dataset retention,
and keyboard navigation to the horizontally scrollable cohort heatmap.
It records screenshots, browser errors, and automated accessibility findings
in the ignored `evidence/` folder. Automated checks do not replace a full
manual accessibility review.

Set `CHROMIUM_PATH` to use an installed Chromium. `QA_FILTER` is a regular
expression selecting which checks to run. `PORTFOLIO_ROOT` overrides the
default repo root if needed.
