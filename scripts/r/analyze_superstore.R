# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/superstore.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("year", "region", "category", "subcategory", "band")]))
stopifnot(isTRUE(all.equal(sum(facts$lines), 9994.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$sales), 2297200.8603, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$profit), 286397.0217, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$quantity), 37873.0, tolerance=1e-7)))
headline <- summarise(facts,
  volume = sum(facts$lines),
  revenue = sum(facts$sales),
  earnings = sum(facts$profit),
  margin = if (sum(facts$sales) > 0) (100 * sum(facts$profit)) / sum(facts$sales) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "superstore.csv"), row.names=FALSE)
# Exploratory variation in lines across region groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(region) |> summarise(amount = sum(lines), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
