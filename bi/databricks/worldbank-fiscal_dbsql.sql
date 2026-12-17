-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.worldbank_fiscal_report
USING DELTA CLUSTER BY (`country`) AS
SELECT * FROM analytics.portfolio.worldbank_fiscal_gold;

SELECT
  try_divide(1 * SUM(`tax`), SUM(`tax_n`)) AS `Tax / GDP`,
  try_divide(1 * SUM(`expense`), SUM(`expense_n`)) AS `Expense / GDP`,
  try_divide(1 * SUM(`fiscal`), SUM(`fiscal_n`)) AS `Fiscal balance`,
  try_divide(1 * SUM(`inflation`), SUM(`inflation_n`)) AS `CPI inflation`,
  try_divide(1 * SUM(`debt`), SUM(`debt_n`)) AS `External debt`
FROM analytics.portfolio.worldbank_fiscal_report;

SELECT `country`,
  try_divide(1 * SUM(`tax`), SUM(`tax_n`)) AS `Tax / GDP`,
  try_divide(1 * SUM(`expense`), SUM(`expense_n`)) AS `Expense / GDP`,
  try_divide(1 * SUM(`fiscal`), SUM(`fiscal_n`)) AS `Fiscal balance`,
  try_divide(1 * SUM(`inflation`), SUM(`inflation_n`)) AS `CPI inflation`,
  try_divide(1 * SUM(`debt`), SUM(`debt_n`)) AS `External debt`
FROM analytics.portfolio.worldbank_fiscal_report
GROUP BY `country` ORDER BY 2 DESC;
