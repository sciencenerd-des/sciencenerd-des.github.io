# Biswajit Mondal · Analytics & Decision Support

A static analytics portfolio: clear business decisions, interactive public-data
dashboards, and reproducible case studies. It runs without a build step, backend,
API keys, or production JavaScript dependencies.

## Run locally

From the repository root (the site uses root-relative links):

```sh
python3 -m http.server 8080
# Open http://localhost:8080/
```

| Path | What it shows |
| --- | --- |
| `/` | Portfolio, case studies, services, and contact |
| `/dashboards/` | Dashboard library |
| `/dashboards/ecommerce.html` | Olist orders, value, fulfilment, reviews, and full-dataset retention |
| `/dashboards/airbnb.html` | Historical Seattle rental supply and asking-price comparisons |
| `/dashboards/videogames.html` | Historical unit sales by platform, region, genre, and publisher |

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
- `assets/models/`: pure model functions for the three dashboards.
- `dashboards/data/`: original checked-in public-data extracts, unchanged.
- `images/` and `screens/`: retained case-study originals and archive images.

Keep published URLs stable and avoid presenting project examples as client
results. Change figures only by changing the documented calculation or source.
GitHub Pages serves the repository root from `main`; the existing Cloudflare
mirror is a separate release target. A preview branch is not a deployment.

## Browser regression checks

See [tests/portfolio](tests/portfolio/README.md) for the filter, accessibility,
CSV download, and mobile-layout checks.

For Cloudflare Pages builds, Git integration, domain setup, and rollback, see
[DEPLOYMENT.md](DEPLOYMENT.md).
