import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { expect, test } from '@playwright/test';

const path = '/dashboards/ecommerce.html';
const require = createRequire(import.meta.url);
const scripts = [
  ['https://cdn.jsdelivr.net/npm/chart.js@4.4.4/dist/chart.umd.min.js',
    join(dirname(require.resolve('chart.js')), 'chart.umd.js')],
  ['https://cdn.plot.ly/plotly-2.35.2.min.js', require.resolve('plotly.js-dist-min')],
];

test.beforeEach(async ({ page }) => {
  // Use the production versions without depending on CDN timing or network access.
  for (const [url, path] of scripts) {
    await page.route(url, route => route.fulfill({ path, contentType: 'application/javascript' }));
  }
  await page.route('https://fonts.googleapis.com/**', route => route.fulfill({ body: '', contentType: 'text/css' }));
});

async function openDashboard(page) {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(path);
  await expect(page.locator('#status')).toContainText('99,441 orders');
  await expect(page.locator('#c24 .heatmaplayer')).toBeVisible();
  return errors;
}

async function chartState(page) {
  return page.evaluate(() => {
    const scatter = document.getElementById('c4').data[0];
    const pareto = window.Chart.getChart('c5').data;
    return {
      scatter: { states: scatter.text, colors: scatter.marker.color, counts: scatter.x },
      pareto: {
        states: pareto.labels,
        colors: pareto.datasets[1].backgroundColor,
        values: pareto.datasets[1].data,
      },
      retention: document.getElementById('c24').data[0].z,
    };
  });
}

test('year and state filter orders, but state only highlights comparison charts', async ({ page }) => {
  const errors = await openDashboard(page);
  const orders = page.getByRole('region', { name: 'Order metrics' });
  const retention = page.getByRole('region', { name: 'Retention across all customers' });
  const state = page.getByRole('combobox', { name: 'Customer state' });
  const baseline = await chartState(page);

  await expect(orders.getByText('Updates with year and state.')).toBeVisible();
  await expect(page.getByText('Year filters the data. State highlights it.', { exact: false })).toHaveCount(2);
  await expect(orders.getByText('Repeat customers')).toHaveCount(0);
  await expect(retention.locator('#olist-retention-kpi b')).toHaveText('3%');

  await page.getByRole('radio', { name: '2017' }).click();
  await expect(orders.getByText('45,101', { exact: true })).toBeVisible();
  const year = await chartState(page);
  expect(year.scatter.counts).not.toEqual(baseline.scatter.counts);
  expect(year.pareto.values).not.toEqual(baseline.pareto.values);
  expect(year.retention).toEqual(baseline.retention);

  await state.selectOption('SP');
  await expect(orders.getByText('17,760', { exact: true })).toBeVisible();
  const selected = await chartState(page);
  for (const chart of ['scatter', 'pareto']) {
    expect(selected[chart].states).toEqual(year[chart].states);
    const sp = selected[chart].states.indexOf('SP');
    const other = selected[chart].states.indexOf('RJ');
    expect(sp).toBeGreaterThanOrEqual(0);
    expect(other).toBeGreaterThanOrEqual(0);
    expect(selected[chart].colors[sp]).not.toEqual(selected[chart].colors[other]);
  }
  expect(selected.scatter.counts).toEqual(year.scatter.counts);
  expect(selected.pareto.values).toEqual(year.pareto.values);
  expect(selected.retention).toEqual(baseline.retention);
  await expect(retention.locator('#olist-retention-kpi b')).toHaveText('3%');

  await page.getByRole('button', { name: 'Reset' }).click();
  await expect(orders.getByText('99,441', { exact: true })).toBeVisible();
  await expect(page.getByRole('radio', { name: 'All', exact: true })).toHaveAttribute('aria-checked', 'true');
  await expect(state).toHaveValue('all');
  await expect(page.getByRole('button', { name: 'Reset' })).toBeDisabled();
  expect(await chartState(page)).toEqual(baseline);
  expect(errors).toEqual([]);
});

test('keyboard users can change year and jump to retention on a narrow viewport', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  const errors = await openDashboard(page);
  const radio = page.getByRole('radio', { name: 'All', exact: true });
  await radio.focus();
  await radio.press('ArrowRight');
  await expect(page.getByRole('radio', { name: '2016' })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio', { name: '2017' })).toBeFocused();
  await expect(page.locator('#status')).toContainText('45,101 orders');
  await page.getByRole('button', { name: 'Reset' }).press('Enter');

  await page.getByRole('link', { name: 'Jump to retention' }).press('Enter');
  await expect(page).toHaveURL(/#retention$/);
  await expect(page.locator('#retention')).toBeFocused();
  await expect(page.getByRole('heading', { name: 'Retention across all customers' })).toBeInViewport();
  const heatmap = page.getByRole('region', { name: 'Scrollable cohort heatmap' });
  await heatmap.focus();
  await heatmap.press('ArrowRight');
  await expect.poll(() => heatmap.evaluate(node => node.scrollLeft)).toBeGreaterThan(0);
  await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
  expect(errors).toEqual([]);
});

test('shared dashboard helpers still render the other dashboards', async ({ page }) => {
  for (const slug of ['airbnb', 'videogames']) {
    await page.goto('/dashboards/' + slug + '.html');
    await expect(page.locator('#kpis .kpi').first()).toBeVisible();
    await expect(page.locator('#board .sheet').first()).toBeVisible();
  }
});
