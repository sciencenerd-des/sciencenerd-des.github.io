-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.cfpb_complaints_report
USING DELTA CLUSTER BY (`product`) AS
SELECT * FROM analytics.portfolio.cfpb_complaints_gold;

SELECT
  SUM(`complaints`) AS `Complaints`,
  SUM(`late`) AS `Untimely`,
  try_divide(100 * SUM(`late`), SUM(`complaints`)) AS `Untimely rate`,
  try_divide(100 * SUM(`relief`), SUM(`complaints`)) AS `Monetary relief`
FROM analytics.portfolio.cfpb_complaints_report;

SELECT `product`,
  SUM(`complaints`) AS `Complaints`,
  SUM(`late`) AS `Untimely`,
  try_divide(100 * SUM(`late`), SUM(`complaints`)) AS `Untimely rate`,
  try_divide(100 * SUM(`relief`), SUM(`complaints`)) AS `Monetary relief`
FROM analytics.portfolio.cfpb_complaints_report
GROUP BY `product` ORDER BY 2 DESC;
