# Olist browser checks

From this directory, with Node 20+ and Python 3 installed:

```sh
npm ci
npx playwright install chromium
npm test
```

The suite serves the real static site locally, loads local copies of the same
pinned Chart.js and Plotly versions, and checks year/state/reset behavior, unchanged full-dataset
retention, keyboard navigation and reflow at 320 CSS pixels. It also opens the
Airbnb and video game dashboards to check the shared rendering helpers.
Tests use the checked-in example data; once dependencies are installed,
no CDN access, credentials or deployment are required. Chromium's system libraries may be needed on Linux.
