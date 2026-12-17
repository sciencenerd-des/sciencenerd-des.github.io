# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/hospital-readmissions.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("age", "admission", "specialty", "source", "prior", "stay")]))
stopifnot(isTRUE(all.equal(sum(facts$encounters), 101766, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$returns), 11357, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$days), 447362, tolerance=1e-7)))
headline <- summarise(facts,
  volume = sum(facts$encounters),
  early = sum(facts$returns),
  risk = if (sum(facts$encounters) > 0) (100 * sum(facts$returns)) / sum(facts$encounters) else NA_real_,
  los = if (sum(facts$encounters) > 0) (1 * sum(facts$days)) / sum(facts$encounters) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "hospital-readmissions.csv"), row.names=FALSE)
# Exploratory variation in encounters across age groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(age) |> summarise(amount = sum(encounters), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
