# Biswajit Mondal · Analytics & Decision Support

A static analytics portfolio: clear business decisions, interactive public-data
dashboards, and reproducible case studies. It runs without a build step, backend,
API keys, or production JavaScript dependencies.

## Run locally

From the repository root (the site uses root-relative links):

```sh
python3 scripts/build_pages.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
# Open http://localhost:8080/
```

| Path | What it shows |
| --- | --- |
| `/` | Portfolio, case studies, services, and contact |
| `/dashboards/` | 13 dashboards with domain filters and a six-tool code reference |
| `/dashboards/ecommerce.html` | Olist orders, value, fulfilment, reviews, and full-dataset retention |
| `/dashboards/airbnb.html` | Historical Seattle rental supply and asking-price comparisons |
| `/dashboards/videogames.html` | Historical unit sales by platform, region, genre, and publisher |
| `/dashboards/himalaya.html` | Himalayan expedition safety, hazards and summit outcomes |
| `/dashboards/india-trade.html` | HS2 partner and commodity concentration |
| `/dashboards/superstore.html` | Tableau’s fictional retail benchmark and discount bands |
| `/dashboards/cfpb-complaints.html` | Consumer complaints, response timing and relief |
| `/dashboards/flight-delays.html` | BTS delay attribution by carrier and arrival airport |
| `/dashboards/nyc-taxi.html` | Yellow taxi fares, tips and pickup demand |
| `/dashboards/owid-energy.html` | GDP, territorial emissions and primary energy mix |
| `/dashboards/worldbank-fiscal.html` | WDI fiscal and external debt comparisons |
| `/dashboards/supply-chain.html` | DataCo shipping schedules and late order lines |
| `/dashboards/hospital-readmissions.html` | Diabetes encounters and early readmissions |

Native filter controls update the charts and page URL. The dashboard details
expose data tables and CSV exports without a server. Each page documents filter
scope, units, coverage and analytical limits. A separate method section explains
why rental calendar values are not revenue and why game unit sales are not
financial forecasts.

## Source layout

- `assets/site.css`: site-wide layout, navigation and design tokens.
- `assets/home.css`: landing page and portfolio presentation.
- `assets/dashboard.css` and `assets/dashboard.js`: common dashboard shell,
  SVG and HTML chart rendering, filters, tables, and exports.
- `assets/models/`: vanilla ES modules for the 13 dashboards, including shared weighted aggregation.
- `dashboards/data/`: three original sets of extracts plus ten generated JSON files.
- `images/` and `screens/`: retained case-study originals and archive images.

Keep published URLs stable and avoid presenting project examples as client
results. Change figures only by changing the documented calculation or source.
GitHub Pages serves the repository root from `main`; the existing Cloudflare
mirror is a separate release target. A preview branch is not a deployment.

## Rebuild the analytical extracts

The published site reads checked-in JSON. To regenerate from sources, use Python 3.11+
with curl, ideally in a virtual environment. The optional R step requires Rscript
and dplyr. Run from the repository root.

```sh
python3 -m pip install -r scripts/requirements.txt
python3 scripts/build_all.py
# To repeat the build and verify the R calculations
python3 scripts/build_all.py --check-r
```

The runner fetches missing inputs into ignored `raw_data/` and checks their
SHA-256 digests against [sources.json](scripts/sources.json). All 19 inputs
were available without credentials when collected. Preserve the local cache
for byte-identical builds. API data and archive packaging can change. If a
hash changes, inspect the file before using `--accept-updates` to evaluate a
new snapshot. Recheck source terms, controls, coverage, notes and digests before
adopting it. Never serve the source directory or publish raw data.

Each `scripts/build_<slug>.py` verifies source grain and emits a local grouped
CSV for R and BI. The ten new builds also write JSON with dimensions, additive
measures, rows and audit totals. The three legacy builds reconcile the committed
extracts without overwriting them. Use the full sample for legacy comparisons.
The Olist and Seattle CSVs have separate full-sample totals. Video game distinct
counts use first occurrences and cannot be summed over arbitrary subsets.

`scripts/measures.py` defines the new dashboard KPIs and full-sample reference
measures. Edit the chart definitions in `assets/models/` and the editorial notes
in `scripts/catalog.py`. Run `python3 scripts/render.py` after changes to refresh
the HTML, model measures and code references from the local extracts.
The page generator uses the existing e-commerce shell. The code tabs embed
escaped source text so they also work offline as native disclosures.

The R scripts check the generated totals and report a descriptive t interval on
group totals. These intervals do not estimate individual outcomes. Databricks,
Excel, DAX, M and Tableau examples consume the same grouped CSVs. They require
their native environments and are separate from the browser application.
The Databricks pipeline starts with this CSV in a Unity Catalog volume.
For snapshots without dates, time comparisons require an actual series of
dated snapshots. No dates are inferred for clinical encounters.

Review each methodology and the relevant source permissions before publishing.
In particular, the India files retain original-author copyright and the
Superstore mirror specifies educational use. The site build stages only its
explicit allowlist.

## Browser regression checks

See [tests/portfolio](tests/portfolio/README.md) for the filter, accessibility,
CSV download, and mobile-layout checks.

For Cloudflare Pages builds, Git integration, domain setup, and rollback, see
[DEPLOYMENT.md](DEPLOYMENT.md).

## Portfolio visuals

The home page draws a rotating Himalayan point cloud in a local Canvas 2D
context and plots case studies with vanilla SVG. The terrain view exaggerates
relief for display. Summit labels use the Himalayan Database heights. Rate
denominators include member and hired places across all recorded attempts.
The peak selector links to the corresponding dashboard filter. The pause
control and the operating system’s reduced-motion setting stop the animation.
The renderer also suspends updates when the hero is offscreen.

The site ships three 384 × 384 little-endian elevation grids in `assets/terrain/`.
To refresh them separately, install Pillow in the data environment and run
`python3 scripts/build_terrain.py`. The script decodes zoom-12 Terrarium tiles
from [Mapzen Terrain Tiles on AWS](https://registry.opendata.aws/terrain-tiles/).
Global elevation data courtesy of the U.S. Geological Survey.
[Tile source credits](https://github.com/tilezen/joerd/blob/master/docs/attribution.md).

The case studies read `assets/highlights.json`, rebuilt by `scripts/render.py`
from the portfolio extracts. Refresh the accompanying editorial figures if
updating the data vintage. DM Sans is served locally with its OFL license in
`assets/fonts/`. The browser needs no remote map, font or chart service.
