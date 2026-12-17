-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.airbnb_report
USING DELTA CLUSTER BY (`room`) AS
SELECT * FROM analytics.portfolio.airbnb_gold;

SELECT
  SUM(`listing_count`) AS `Listings`,
  try_divide(1 * SUM(`price_total`), SUM(`listing_count`)) AS `Mean nightly asking price`,
  SUM(`calendar_value`) AS `Calendar value proxy`,
  SUM(`nights`) AS `Unavailable nights`,
  try_divide(1 * SUM(`scores`), SUM(`rated`)) AS `Mean review score`,
  SUM(`review_rows`) AS `Review rows`
FROM analytics.portfolio.airbnb_report;

SELECT `room`,
  SUM(`listing_count`) AS `Listings`,
  try_divide(1 * SUM(`price_total`), SUM(`listing_count`)) AS `Mean nightly asking price`,
  SUM(`calendar_value`) AS `Calendar value proxy`,
  SUM(`nights`) AS `Unavailable nights`,
  try_divide(1 * SUM(`scores`), SUM(`rated`)) AS `Mean review score`,
  SUM(`review_rows`) AS `Review rows`
FROM analytics.portfolio.airbnb_report
GROUP BY `room` ORDER BY 2 DESC;
