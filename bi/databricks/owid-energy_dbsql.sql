-- Run after the pipeline. Use a managed Delta table for a clustered serving copy.
CREATE OR REPLACE TABLE analytics.portfolio.owid_energy_report
USING DELTA CLUSTER BY (`country`) AS
SELECT * FROM analytics.portfolio.owid_energy_gold;

SELECT
  SUM(`observations`) AS `Country-years`,
  try_divide(1 * SUM(`co2`), SUM(`gdp_bn`)) AS `CO₂ intensity`,
  try_divide(1 * SUM(`renewables`), SUM(`observations`)) AS `Renewables`,
  try_divide(1 * SUM(`nuclear`), SUM(`observations`)) AS `Nuclear`
FROM analytics.portfolio.owid_energy_report;

SELECT `country`,
  SUM(`observations`) AS `Country-years`,
  try_divide(1 * SUM(`co2`), SUM(`gdp_bn`)) AS `CO₂ intensity`,
  try_divide(1 * SUM(`renewables`), SUM(`observations`)) AS `Renewables`,
  try_divide(1 * SUM(`nuclear`), SUM(`observations`)) AS `Nuclear`
FROM analytics.portfolio.owid_energy_report
GROUP BY `country` ORDER BY 2 DESC;
