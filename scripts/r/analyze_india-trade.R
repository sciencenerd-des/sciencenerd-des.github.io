# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/india-trade.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("year", "flow", "partner", "chapter")]))
stopifnot(isTRUE(all.equal(sum(facts$value), 9154830.94, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$exports), 3679634.44, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$imports), 5475196.5, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$balance), -1795562.06, tolerance=1e-7)))
headline <- summarise(facts,
  trade = sum(facts$value),
  out = sum(facts$exports),
  inward = sum(facts$imports),
  net = sum(facts$balance),
  reliance = if (sum(facts$value) > 0) (100 * sum(facts$imports)) / sum(facts$value) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "india-trade.csv"), row.names=FALSE)
# Exploratory variation in value across partner groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(partner) |> summarise(amount = sum(value), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
