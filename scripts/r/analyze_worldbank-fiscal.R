# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/worldbank-fiscal.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("income", "country", "period", "year")]))
stopifnot(isTRUE(all.equal(sum(facts$tax), 1964.049881, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$tax_n), 140.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$fiscal), -374.682643, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$fiscal_n), 110.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$inflation), 1602.757218, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$inflation_n), 174.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$debt), 6529.015972, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$debt_n), 192.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$expense), 2657.271474, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$expense_n), 109.0, tolerance=1e-7)))
headline <- summarise(facts,
  taxes = if (sum(facts$tax_n) > 0) (1 * sum(facts$tax)) / sum(facts$tax_n) else NA_real_,
  spending = if (sum(facts$expense_n) > 0) (1 * sum(facts$expense)) / sum(facts$expense_n) else NA_real_,
  budget = if (sum(facts$fiscal_n) > 0) (1 * sum(facts$fiscal)) / sum(facts$fiscal_n) else NA_real_,
  prices = if (sum(facts$inflation_n) > 0) (1 * sum(facts$inflation)) / sum(facts$inflation_n) else NA_real_,
  external = if (sum(facts$debt_n) > 0) (1 * sum(facts$debt)) / sum(facts$debt_n) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "worldbank-fiscal.csv"), row.names=FALSE)
# Exploratory variation in tax across country groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(country) |> summarise(amount = sum(tax), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
