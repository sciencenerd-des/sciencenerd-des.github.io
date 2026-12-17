# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/flight-delays.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("month", "carrier", "airport", "cause")]))
stopifnot(isTRUE(all.equal(sum(facts$minutes), 110470639.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$operational), 82791554.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$external), 27494913.0, tolerance=1e-7)))
headline <- summarise(facts,
  delay = sum(facts$minutes),
  internal = sum(facts$operational),
  outside = sum(facts$external),
  share = if (sum(facts$minutes) > 0) (100 * sum(facts$operational)) / sum(facts$minutes) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "flight-delays.csv"), row.names=FALSE)
# Exploratory variation in minutes across carrier groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(carrier) |> summarise(amount = sum(minutes), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
