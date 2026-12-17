-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.videogames_report
USING DELTA CLUSTER BY (`platform`) AS
SELECT * FROM analytics.portfolio.videogames_gold;

SELECT
  SUM(`releases`) AS `Release records`,
  SUM(`units`) AS `Global unit sales`,
  SUM(`platform_flag`) AS `Platforms`,
  SUM(`publisher_flag`) AS `Listed publishers`,
  SUM(`dated_flag`) AS `Dated releases`,
  SUM(`leader_units`) AS `Leading release sales`
FROM analytics.portfolio.videogames_report;

SELECT `platform`,
  SUM(`releases`) AS `Release records`,
  SUM(`units`) AS `Global unit sales`,
  SUM(`platform_flag`) AS `Platforms`,
  SUM(`publisher_flag`) AS `Listed publishers`,
  SUM(`dated_flag`) AS `Dated releases`,
  SUM(`leader_units`) AS `Leading release sales`
FROM analytics.portfolio.videogames_report
GROUP BY `platform` ORDER BY 2 DESC;
