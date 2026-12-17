# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/videogames.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("platform", "release_id")]))

headline <- summarise(facts,
  records = sum(facts$releases),
  sold = sum(facts$units),
  platforms = sum(facts$platform_flag),
  publishers = sum(facts$publisher_flag),
  dated = sum(facts$dated_flag),
  leader = sum(facts$leader_units))
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "videogames.csv"), row.names=FALSE)
# Exploratory variation in releases across platform groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(platform) |> summarise(amount = sum(releases), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
