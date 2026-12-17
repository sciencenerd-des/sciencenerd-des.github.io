-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.hospital_readmissions_report
USING DELTA CLUSTER BY (`age`) AS
SELECT * FROM analytics.portfolio.hospital_readmissions_gold;

SELECT
  SUM(`encounters`) AS `Encounters`,
  SUM(`returns`) AS `Early returns`,
  try_divide(100 * SUM(`returns`), SUM(`encounters`)) AS `Readmission rate`,
  try_divide(1 * SUM(`days`), SUM(`encounters`)) AS `Length of stay`
FROM analytics.portfolio.hospital_readmissions_report;

SELECT `age`,
  SUM(`encounters`) AS `Encounters`,
  SUM(`returns`) AS `Early returns`,
  try_divide(100 * SUM(`returns`), SUM(`encounters`)) AS `Readmission rate`,
  try_divide(1 * SUM(`days`), SUM(`encounters`)) AS `Length of stay`
FROM analytics.portfolio.hospital_readmissions_report
GROUP BY `age` ORDER BY 2 DESC;
