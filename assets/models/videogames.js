const files = ['videogames.json', 'f_vg.json'];
const regions = [
  { value: 'na', label: 'North America' },
  { value: 'eu', label: 'Europe' },
  { value: 'jp', label: 'Japan' },
  { value: 'ot', label: 'Other regions' },
];
const platformOptions = ([, f]) => f.platforms.map((label, i) => ({ label, value: String(i) }))
  .sort((a, b) => a.label.localeCompare(b.label));
const genreOptions = ([, f]) => f.genres.map((label, i) => ({ label, value: String(i) }));
const yearOptions = ([d]) => yearRange(d.meta.year_min, d.meta.year_max).map(y => ({ label: String(y), value: String(y) }));
const filters = [
  { key: 'region', label: 'Sales market', allLabel: 'Global', options: regions },
  { key: 'genre', label: 'Genre', allLabel: 'All genres', options: genreOptions },
  { key: 'platform', label: 'Platform', allLabel: 'All platforms', options: platformOptions },
  { key: 'from', label: 'Release year from', allLabel: 'Earliest year', options: yearOptions },
  { key: 'to', label: 'Release year to', allLabel: 'Latest year', options: yearOptions },
];
const metadata = {
  kicker: 'Market intelligence · Gaming',
  title: 'Video game sales',
  summary: 'See where historical unit sales concentrated across markets, platforms and genres. Use like-for-like comparisons to investigate which catalog segments merit a closer look.',
  source: 'Historical vgsales.csv dataset, using the checked-in compact source rows and metadata.',
  methodology: [
    'Sales are millions of units, not revenue or profit. A release is a source row on a platform, not a distinct game franchise or title. Titles can appear on multiple platforms, and source rows are retained as reported.',
    'Global sales use the source’s separate global column. Regional mix uses the sum of the four reported regional columns, which can differ slightly from the global figure.',
    'Undated rows are included only when the full release-year range is selected. The trend stops at 2016 because the source has only four dated rows after that year; the other views still include those rows when eligible. Missing years in a trend are unobserved, not zero sales.',
    'Publisher rankings exclude rows without a listed publisher. Platform and genre comparisons keep other categories visible; regional mix keeps all markets visible.',
    'Release-year charts group reported lifetime units by the game’s release year. They are not calendar-year sales reports or forecasts.',
  ],
};

const integer = new Intl.NumberFormat('en-US');
const decimal = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const formatUnits = n => decimal.format(n) + 'M';
const percent = n => integer.format(n) + '%';
const formatPct = (n, d) => d ? percent(100 * n / d) : '—';
const metric = (label, value, note) => ({ label, value, note });
const yearRange = (from, to) => Array.from({ length: Math.max(0, to + 1 - from) }, (_, i) => from + i);
const sumOf = (rows, col) => rows.reduce((sum, i) => sum + col[i], 0);
const code = (value, size) => /^\d+$/.test(String(value)) && Number(value) < size ? Number(value) : null;
const date = (value, fallback, min, max) => /^\d{4}$/.test(String(value)) && +value >= min && +value <= max ? +value : fallback;
const bySales = (a, b) => (b[1] - a[1]) || String(a[0]).localeCompare(String(b[0]));
function grouped(rows, ids, names, sales) {
  const sums = new Map();
  rows.forEach(i => {
    const id = ids[i];
    if (id != null && names[id] != null) sums.set(id, (sums.get(id) ?? 0) + sales[i]);
  });
  return Array.from(sums, ([id, amount]) => [names[id], amount, id]).sort(bySales);
}
function withSelected(ranked, count, selected) {
  const top = ranked.slice(0, count);
  if (selected == null || top.some(x => x[2] === selected)) return top;
  const row = ranked.find(x => x[2] === selected);
  return row ? [...top, row] : top;
}
function bars(title, description, rows, seriesName, highlight, format = 'million') {
  return {
    title, description, type: 'bar', labels: rows.map(r => r[0]), format,
    series: [{ name: seriesName, values: rows.map(r => r[1]) }],
    ...(highlight ? { highlight } : {}),
  };
}

function model([d, f], values = {}) {
  const m = d.meta;
  const region = regions.find(r => r.value === values.region);
  const marketName = region?.label ?? 'Global';
  const sales = f[region?.value ?? 'gl_'];
  const genre = code(values.genre, f.genres.length);
  const platform = code(values.platform, f.platforms.length);
  const from = date(values.from, m.year_min, m.year_min, m.year_max);
  const to = date(values.to, m.year_max, m.year_min, m.year_max);
  const fullRange = from === m.year_min && to === m.year_max;
  const validRange = from <= to;
  const all = [], genrePool = [], platformPool = [];
  for (let i = 0; validRange && i < f.name.length; i++) {
    const y = f.year[i];
    if (y == null ? !fullRange : y < from || y > to) continue;
    const g = genre == null || f.genre[i] === genre;
    const p = platform == null || f.plat[i] === platform;
    if (p) genrePool.push(i);
    if (g) platformPool.push(i);
    if (g && p) all.push(i);
  }
  const total = sumOf(all, sales);
  const dated = all.map(i => f.year[i]).filter(y => y != null);
  const undated = all.length - dated.length;
  const covers = dated.length ? Math.min(...dated) + '–' + Math.max(...dated) : '—';
  const genres = grouped(genrePool, f.genre, f.genres, sales);
  const platforms = grouped(platformPool, f.plat, f.platforms, sales);
  const publishers = grouped(all, f.pub, f.publishers, sales).slice(0, 10);
  const best = [...all].sort((a, b) => (sales[b] - sales[a]) || a - b).slice(0, 10);
  const regional = regions.map(r => [r.label, sumOf(all, f[r.value])]);
  const regionalTotal = regional.reduce((n, r) => n + r[1], 0);
  const yearSet = new Set();
  const yearTotals = new Map();
  const trendRows = new Map();
  for (const i of genrePool) {
    const y = f.year[i], g = f.genre[i];
    if (y == null || y > 2016) continue;
    yearSet.add(y);
    yearTotals.set(y, (yearTotals.get(y) ?? 0) + sales[i]);
    if (!trendRows.has(g)) trendRows.set(g, new Map());
    const byYear = trendRows.get(g);
    byYear.set(y, (byYear.get(y) ?? 0) + sales[i]);
  }
  const trendYears = yearRange(from, Math.min(to, 2016));
  const leadGenres = Array.from(trendRows, ([id, byYear]) => [f.genres[id], Array.from(byYear.values()).reduce((a, b) => a + b, 0), id]).sort(bySales);
  const compareGenres = genre == null ? leadGenres.slice(0, 3).map(x => x[2]) : [genre];
  const lineColors = ['#a85832', '#3f7887', '#827442'];
  const trendSeries = [
    { name: marketName + ' · all genres', color: '#185b46', values: trendYears.map(y => yearSet.has(y) ? yearTotals.get(y) : null) },
    ...compareGenres.map((id, i) => ({
      name: f.genres[id], color: lineColors[i], values: trendYears.map(y => trendRows.get(id)?.get(y) ?? null),
    })),
  ];
  const byGenreRegion = new Map();
  for (const i of genrePool) {
    const id = f.genre[i];
    if (!byGenreRegion.has(id)) byGenreRegion.set(id, [0, 0, 0, 0]);
    const row = byGenreRegion.get(id);
    regions.forEach((r, j) => { row[j] += f[r.value][i]; });
  }
  const leadTitle = best[0];
  const published = new Set(all.filter(i => f.pub[i] != null).map(i => f.pub[i]));
  const missingPublisher = all.filter(i => f.pub[i] == null).length;
  const foundPlatforms = new Set(all.map(i => f.plat[i]));
  const topPublisherShare = formatPct(publishers.reduce((n, x) => n + x[1], 0), total);
  const titleWithPlatform = i => f.name[i] + ' (' + f.platforms[f.plat[i]] + ')';
  const marketSeries = marketName + ' units (millions)';
  const peakYear = [...yearTotals].sort((a, b) => b[1] - a[1])[0];

  return {
    context: !validRange
      ? 'Choose a release-year end at or after the start.'
      : integer.format(all.length) + ' of ' + integer.format(m.rows) + ' release records · ' + marketName + ' unit sales',
    note: all.length
      ? 'Market selections change the sales column, not which releases are counted. A reported zero for a market is not proof a game was unavailable there.'
      : validRange ? 'No releases match these filters. Try a wider year range or reset the genre and platform.' : 'The selected year range is invalid.',
    kpis: [
      metric('Release records', integer.format(all.length), 'Game-platform rows in this selection'),
      metric(marketName + ' unit sales', formatUnits(total), 'Reported units, not revenue'),
      metric('Platforms', integer.format(foundPlatforms.size), 'With at least one included release'),
      metric('Listed publishers', integer.format(published.size), missingPublisher ? integer.format(missingPublisher) + ' records have no listed publisher' : 'Distinct source labels'),
      metric('Dated releases', covers, undated ? integer.format(undated) + ' undated records also included' : 'Observed release-year span'),
      metric('Best-selling release', leadTitle == null ? '—' : f.name[leadTitle], leadTitle == null ? 'No matching release' : formatUnits(sales[leadTitle]) + ' units · ' + f.platforms[f.plat[leadTitle]]),
    ],
    charts: [
      {
        title: 'Unit sales by release year', type: 'line', wide: true, format: 'million',
        description: (peakYear ? 'Peak in view: ' + peakYear[0] + ', ' + formatUnits(peakYear[1]) + ' units. ' : '')
          + 'All-genre total versus ' + (genre == null ? 'up to three leading genres' : 'the selected genre')
          + '. The platform filter applies; the historical trend ends in 2016.',
        labels: trendYears.map(String), series: trendSeries,
      },
      bars('Genre demand', 'Ranked by ' + marketName + ' units. The selected genre is highlighted, while other genres remain as benchmarks.', genres, marketSeries, f.genres[genre]),
      bars('Leading platforms', 'Top 10 platforms in the selected market, plus the selected platform if it falls outside the top 10. Other platforms remain for comparison.',
        withSelected(platforms, 10, platform), marketSeries, f.platforms[platform]),
      bars('Leading publishers', (publishers.length ? 'The listed leaders account for ' + topPublisherShare + ' of selected units. ' : '')
        + 'Rows without a publisher are excluded from the ranking but remain in the total.', publishers, marketSeries),
      bars('Regional sales mix', 'Each share uses the combined four-region total, not the separate Global column. The selected market is highlighted; all regions remain visible.',
        regional.map(([label, n]) => [label, regionalTotal ? 100 * n / regionalTotal : null]), 'Share of regional units', region?.label, 'percent'),
      {
        title: 'Where each genre sells', type: 'heatmap', wide: true, format: 'percent',
        description: 'Each row shows how one genre’s reported units split across four regions. The year and platform filters apply; the genre and market selections do not remove comparison rows or columns.',
        labels: regions.map(r => r.label), series: [], highlight: f.genres[genre],
        heatRows: genres.map(([label, , id]) => {
          const amounts = byGenreRegion.get(id);
          const total = amounts.reduce((a, b) => a + b, 0);
          return { label, values: amounts.map(n => total ? 100 * n / total : null) };
        }),
      },
      {...bars('Best-selling releases', 'Top 10 game-platform records under the selected filters. The same title on another platform is a separate release record.',
        best.map(i => [titleWithPlatform(i), sales[i]]), marketSeries),wide:true},
    ],
    table: {
      title: 'Sales leaders · release detail',
      columns: ['Release', 'Platform', 'Published by', 'Release year', marketName + ' units'],
      rows: best.map(i => [f.name[i], f.platforms[f.plat[i]], f.publishers[f.pub[i]] ?? 'Not listed', f.year[i] == null ? 'Not listed' : String(f.year[i]), formatUnits(sales[i])]),
    },
  };
}

export default { files, filters, metadata, model };
