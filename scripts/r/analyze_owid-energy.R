# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/owid-energy.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("region", "country", "decade", "year")]))
stopifnot(isTRUE(all.equal(sum(facts$observations), 429.0, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$gdp_bn), 1677302.149408, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$co2), 633499.817, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$renewables), 4439.544, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$nuclear), 2777.583, tolerance=1e-7)))
headline <- summarise(facts,
  sample = sum(facts$observations),
  intensity = if (sum(facts$gdp_bn) > 0) (1 * sum(facts$co2)) / sum(facts$gdp_bn) else NA_real_,
  renewable = if (sum(facts$observations) > 0) (1 * sum(facts$renewables)) / sum(facts$observations) else NA_real_,
  atomic = if (sum(facts$observations) > 0) (1 * sum(facts$nuclear)) / sum(facts$observations) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "owid-energy.csv"), row.names=FALSE)
# Exploratory variation in observations across country groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(country) |> summarise(amount = sum(observations), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
