-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.ecommerce_report
USING DELTA CLUSTER BY (`state`) AS
SELECT * FROM analytics.portfolio.ecommerce_gold;

SELECT
  SUM(`order_count`) AS `Orders`,
  SUM(`merchandise_total`) AS `Delivered merchandise`,
  try_divide(1 * SUM(`merchandise_total`), SUM(`with_items`)) AS `Average order value`,
  try_divide(100 * SUM(`on_time`), SUM(`eligible`)) AS `On-time delivery`,
  try_divide(1 * SUM(`score_total`), SUM(`reviews`)) AS `Average review`,
  try_divide(100 * SUM(`repeat_buyers`), SUM(`buyers`)) AS `Repeat customers`
FROM analytics.portfolio.ecommerce_report;

SELECT `state`,
  SUM(`order_count`) AS `Orders`,
  SUM(`merchandise_total`) AS `Delivered merchandise`,
  try_divide(1 * SUM(`merchandise_total`), SUM(`with_items`)) AS `Average order value`,
  try_divide(100 * SUM(`on_time`), SUM(`eligible`)) AS `On-time delivery`,
  try_divide(1 * SUM(`score_total`), SUM(`reviews`)) AS `Average review`,
  try_divide(100 * SUM(`repeat_buyers`), SUM(`buyers`)) AS `Repeat customers`
FROM analytics.portfolio.ecommerce_report
GROUP BY `state` ORDER BY 2 DESC;
