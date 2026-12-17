-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.himalaya_report
USING DELTA CLUSTER BY (`peak`) AS
SELECT * FROM analytics.portfolio.himalaya_gold;

SELECT
  SUM(`expeditions`) AS `Expeditions`,
  SUM(`climbers`) AS `Climbers`,
  SUM(`fatalities`) AS `Deaths`,
  try_divide(1000 * SUM(`fatalities`), SUM(`climbers`)) AS `Fatalities`,
  try_divide(100 * SUM(`summits`), SUM(`climbers`)) AS `Summit success`
FROM analytics.portfolio.himalaya_report;

SELECT `peak`,
  SUM(`expeditions`) AS `Expeditions`,
  SUM(`climbers`) AS `Climbers`,
  SUM(`fatalities`) AS `Deaths`,
  try_divide(1000 * SUM(`fatalities`), SUM(`climbers`)) AS `Fatalities`,
  try_divide(100 * SUM(`summits`), SUM(`climbers`)) AS `Summit success`
FROM analytics.portfolio.himalaya_report
GROUP BY `peak` ORDER BY 2 DESC;
