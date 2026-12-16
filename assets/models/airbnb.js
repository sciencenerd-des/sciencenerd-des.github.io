/* Seattle Airbnb: metrics derived from the committed workbook extracts. */
const files = ['airbnb.json', 'f_airbnb.json'];
const number = new Intl.NumberFormat('en-US');
const currency = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', minimumFractionDigits: 2, maximumFractionDigits: 2,
});
const dollars = new Intl.NumberFormat('en-US', {
  style: 'currency', currency: 'USD', maximumFractionDigits: 0,
});
const dec = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const sum = values => values.reduce((total, value) => total + value, 0);
const mean = values => values.length ? sum(values) / values.length : null;
function median(values) {
  if (!values.length) return null;
  const ordered = [...values].sort((a, b) => a - b);
  const center = Math.floor(ordered.length / 2);
  return ordered.length % 2 ? ordered[center] : (ordered[center - 1] + ordered[center]) / 2;
}
const money = (value, format = currency) => value === null ? '—' : format.format(value);
const bedrooms = f => [...new Set(f.bed.filter(Number.isInteger))].sort((a, b) => a - b);
const bedLabel = count => count === 0 ? 'Studio' : count + ' BR';
const roomLabel = label => label === 'Entire home/apt' ? 'Entire home' : label;
const zips = f => [...new Set(f.zip.filter(Boolean))].sort();
const options = (list, label = String) => list.map(value => ({ value: String(value), label: label(value) }));

const filters = [
  { key: 'room', label: 'Room type', allLabel: 'All room types', options: ([, f]) => f.rooms.map((room, i) => ({ value: String(i), label: roomLabel(room) })) },
  { key: 'bed', label: 'Bedrooms', allLabel: 'All bedroom counts', options: ([, f]) => options(bedrooms(f), bedLabel) },
  { key: 'zip', label: 'ZIP code', allLabel: 'All ZIP codes', options: ([, f]) => options(zips(f)) },
];
const metadata = {
  kicker: 'HOSPITALITY / MARKET BENCHMARK',
  title: 'Seattle short-term rental market',
  summary: 'Benchmark nightly asking prices by room type, bedroom count and ZIP, then assess what the historical calendar can and cannot tell you about earning potential.',
  source: 'Seattle Airbnb workbook extracts: 3,818 listings, 84,849 review rows and 1,048,575 calendar rows.',
  methodology: [
    'Historical dataset, not current market conditions. Calendar coverage runs from 4 January 2016 to 2 January 2017 and contains records for 2,873 of 3,818 listings. The January 2017 value covers two days only.',
    'The nightly price is an asking price in USD. Mean price and mean review score give each listing equal weight; review scores exclude listings with no score. Median price is the middle listing price.',
    'Calendar value is unavailable nights multiplied by the listing’s stated nightly asking price, then summed. This is a proxy, not revenue, occupancy, or a forecast. Unavailable nights may be host-blocked, and actual transaction prices, fees and operating expenses are unknown.',
    'Bedroom, room and ZIP comparisons retain that dimension as a benchmark and apply the other filters. The ZIP ranking requires 20 listings in the full comparison or five after applying a room or bedroom filter; the selected ZIP is still shown when it has a smaller sample and is marked with its count.',
    'The ZIP location plot uses the mean latitude and longitude of the selected listings in each recognized ZIP. Points summarize this sample, not geographic boundaries. Rows lacking a bedroom count or usable ZIP are left out of those groupings, not removed from the all-market totals.',
  ],
};

function model([dataset, f], state = {}) {
  const selected = Object.fromEntries(filters.map(filter => [filter.key, String(state[filter.key] ?? 'all')]));
  const n = f.price.length;
  const select = except => {
    const rows = [];
    for (let i = 0; i < n; i++) {
      if (except !== 'room' && selected.room !== 'all' && String(f.room[i]) !== selected.room) continue;
      if (except !== 'bed' && selected.bed !== 'all' && String(f.bed[i]) !== selected.bed) continue;
      if (except !== 'zip' && selected.zip !== 'all' && f.zip[i] !== selected.zip) continue;
      rows.push(i);
    }
    return rows;
  };
  const selectedRows = select();
  const prices = selectedRows.map(i => f.price[i]).filter(Number.isFinite);
  const ratings = selectedRows.map(i => f.rating[i]).filter(Number.isFinite);
  const monthlyNights = f.months.map((_, j) => sum(selectedRows.map(i => f.nights[i][j])));
  const monthlyProxy = f.months.map((_, j) => sum(selectedRows.map(i => f.nights[i][j] * f.price[i])));
  const allBedroomCounts = bedrooms(f);
  const bedComparison = select('bed');
  const priceByBedroom = allBedroomCounts.map(bed => bedComparison.filter(i => f.bed[i] === bed).map(i => f.price[i]));
  const bedLabels = allBedroomCounts.map(bedLabel);
  const selectedBed = selected.bed === 'all' ? undefined : bedLabel(Number(selected.bed));

  const roomComparison = select('room');
  const roomSummary = f.rooms.map((name, k) => {
    const rows = roomComparison.filter(i => f.room[i] === k);
    const asking = rows.map(i => f.price[i]);
    return { label:roomLabel(name), count:rows.length, mean:mean(asking), median:median(asking) };
  });
  const selectedRoom = selected.room === 'all' ? undefined : roomSummary[Number(selected.room)]?.label;

  const grouped = (rows, key) => {
    const group = new Map();
    for (const row of rows) {
      const value = key(row);
      if (!value) continue;
      if (!group.has(value)) group.set(value, []);
      group.get(value).push(row);
    }
    return group;
  };
  const minZip = selected.room === 'all' && selected.bed === 'all' ? 20 : 5;
  const ranking = [...grouped(select('zip'), i => f.zip[i])].map(([zip, rows]) => ({
    zip, count: rows.length, price: mean(rows.map(i => f.price[i])),
  })).sort((a, b) => b.price - a.price || a.zip.localeCompare(b.zip));
  const top = ranking.filter(rank => rank.count >= minZip).slice(0, 12);
  const selectedZip = ranking.find(rank => rank.zip === selected.zip);
  if (selectedZip && !top.includes(selectedZip)) top.push(selectedZip);
  const zipLabel = rank => rank.zip + ' (n=' + rank.count + ')';

  const geo = [...grouped(selectedRows.filter(i => Number.isFinite(f.lat[i]) && Number.isFinite(f.lon[i])), i => f.zip[i])]
    .map(([zip, rows]) => ({
      zip, count: rows.length, lat: mean(rows.map(i => f.lat[i])), lon: mean(rows.map(i => f.lon[i])),
    })).sort((a, b) => a.zip.localeCompare(b.zip));

  const locationLabel = point => point.zip + ' · ' + number.format(point.count) + (point.count === 1 ? ' listing' : ' listings');
  const selectedPoint = geo.find(point => point.zip === selected.zip);
  const meanRating = mean(ratings);
  return {
    kpis: [
      { label: 'Listings', value: number.format(selectedRows.length), note: 'of ' + number.format(n) + ' in the sample' },
      { label: 'Mean nightly asking price', value: money(mean(prices)), note: prices.length ? 'Median ' + money(median(prices)) : 'No listings in this selection' },
      { label: 'Calendar value proxy', value: selectedRows.length ? money(sum(monthlyProxy), dollars) : '—', note: 'Asking price × unavailable nights; not earnings' },
      { label: 'Unavailable nights', value: number.format(sum(monthlyNights)), note: 'May include host-blocked nights' },
      { label: 'Mean review score', value: meanRating === null ? '—' : dec.format(meanRating) + '/100', note: number.format(ratings.length) + ' rated listings, equally weighted' },
      { label: 'Review rows', value: number.format(dataset.meta.reviews), note: 'All listings; not filtered' },
    ],
    charts: [
      {
        title: 'Calendar value by month',
        description: 'Multiply each unavailable listing-night by its asking price. Compare periods within 2016; January 2017 is a two-day partial period. This is not revenue.',
        type: 'bar', labels: f.months, series: [{ name: 'Calendar value proxy', values: monthlyProxy }],
        format: 'usd', wide: true,
      },
      {
        title: 'Supply mix by bedroom count',
        description: 'Listing counts show where the sample is concentrated. A bedroom selection highlights its benchmark rather than dropping the alternatives.',
        type: 'bar', labels: bedLabels, series: [{ name: 'Listings', values: priceByBedroom.map(p => p.length) }],
        format: 'number', highlight: selectedBed,
      },
      {
        title: 'Asking price by bedroom count',
        description: 'Compare the mean and median nightly asking price. Differences can reflect a skewed price distribution or a small sample, especially at larger sizes.',
        type: 'bar', labels: bedLabels, series: [
          { name: 'Mean', values: priceByBedroom.map(mean) },
          { name: 'Median', values: priceByBedroom.map(median) },
        ], format: 'usd', highlight: selectedBed,
      },
      {
        title: 'Supply mix by room type',
        description: 'Compare listings across stay types; the benchmark table also shows mean and median nightly asking prices on the same room sample.',
        type: 'bar', labels: roomSummary.map(room => room.label),
        series: [{ name: 'Listings', values: roomSummary.map(room => room.count) }],
        format: 'number', highlight: selectedRoom,
      },
      {
        title: 'Asking prices across ZIP codes',
        description: 'Up to 12 leading ZIP benchmarks, normally with at least ' + minZip + ' listings each. A selected ZIP can appear below the cutoff; check its sample size before comparing.',
        type: 'bar', labels: top.map(zipLabel), series: [{ name: 'Mean asking price', values: top.map(row => row.price) }],
        format: 'usd', highlight: selectedZip ? zipLabel(selectedZip) : undefined,
      },
      {
        title: 'Where the listing sample is concentrated',
        description: 'One point per ZIP in the selected listing sample. Coordinates are the average locations of those listings; labels report listing counts. This is not a boundary map.',
        type: 'scatter', labels: geo.map(locationLabel), series: [
          { name: 'Longitude', values: geo.map(point => point.lon) },
          { name: 'Latitude', values: geo.map(point => point.lat) },
        ], format: 'decimal', wide: true, highlight: selectedPoint ? locationLabel(selectedPoint) : undefined,
      },
    ],
    table: {
      title: 'Room-type pricing benchmarks',
      columns: ['Room type', 'Listings', 'Mean nightly asking price', 'Median nightly asking price'],
      rows: roomSummary.map(row => [row.label, number.format(row.count), money(row.mean), money(row.median)]),
    },
    context: number.format(selectedRows.length) + ' of ' + number.format(n) + ' listings · USD · 2016–17 historical sample',
    note: selectedRows.length
      ? 'Treat the calendar value as a comparison proxy, not a forecast or an estimate of realized revenue.'
      : 'No listings match all filters. Reset or adjust one of the filters; the benchmark charts may still show alternatives.',
  };
}

export default { files, filters, metadata, model };
