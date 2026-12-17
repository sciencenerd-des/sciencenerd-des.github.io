-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.flight_delays_report
USING DELTA CLUSTER BY (`carrier`) AS
SELECT * FROM analytics.portfolio.flight_delays_gold;

SELECT
  SUM(`minutes`) AS `Delay minutes`,
  SUM(`operational`) AS `Operational`,
  SUM(`external`) AS `External`,
  try_divide(100 * SUM(`operational`), SUM(`minutes`)) AS `Operational share`
FROM analytics.portfolio.flight_delays_report;

SELECT `carrier`,
  SUM(`minutes`) AS `Delay minutes`,
  SUM(`operational`) AS `Operational`,
  SUM(`external`) AS `External`,
  try_divide(100 * SUM(`operational`), SUM(`minutes`)) AS `Operational share`
FROM analytics.portfolio.flight_delays_report
GROUP BY `carrier` ORDER BY 2 DESC;
