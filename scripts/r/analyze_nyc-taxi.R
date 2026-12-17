# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/nyc-taxi.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("month", "borough", "payment", "pickup_hour")]))
stopifnot(isTRUE(all.equal(sum(facts$trips), 5770925.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$miles), 18800522.02, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$fares), 106523547.19, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$tips), 19575840.09, tolerance=1e-7)))
headline <- summarise(facts,
  volume = sum(facts$trips),
  revenue = sum(facts$fares),
  yield_mile = if (sum(facts$miles) > 0) (1 * sum(facts$fares)) / sum(facts$miles) else NA_real_,
  tip_rate = if (sum(facts$fares) > 0) (100 * sum(facts$tips)) / sum(facts$fares) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "nyc-taxi.csv"), row.names=FALSE)
# Exploratory variation in trips across borough groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(borough) |> summarise(amount = sum(trips), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
