# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/himalaya.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("peak", "season", "decade", "year")]))
stopifnot(isTRUE(all.equal(sum(facts$expeditions), 11425, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$climbers), 106035, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$fatalities), 1158, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$summits), 37280, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$altitude), 122, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$avalanche), 376, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$crevasse), 26, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$disappearance), 53, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$exhaustion), 47, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$exposure), 42, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$fall), 338, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$rock_ice), 28, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$icefall), 20, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$illness), 65, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$other), 30, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$unknown), 11, tolerance=1e-7)))
headline <- summarise(facts,
  teams = sum(facts$expeditions),
  people = sum(facts$climbers),
  deaths = sum(facts$fatalities),
  risk = if (sum(facts$climbers) > 0) (1000 * sum(facts$fatalities)) / sum(facts$climbers) else NA_real_,
  success = if (sum(facts$climbers) > 0) (100 * sum(facts$summits)) / sum(facts$climbers) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "himalaya.csv"), row.names=FALSE)
# Exploratory variation in expeditions across peak groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(peak) |> summarise(amount = sum(expeditions), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
