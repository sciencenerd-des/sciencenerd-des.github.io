# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/airbnb.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("room", "area")]))

headline <- summarise(facts,
  listings = sum(facts$listing_count),
  asking = if (sum(facts$listing_count) > 0) (1 * sum(facts$price_total)) / sum(facts$listing_count) else NA_real_,
  proxy = sum(facts$calendar_value),
  unavailable = sum(facts$nights),
  score = if (sum(facts$rated) > 0) (1 * sum(facts$scores)) / sum(facts$rated) else NA_real_,
  reviews = sum(facts$review_rows))
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "airbnb.csv"), row.names=FALSE)
# Exploratory variation in listing_count across room groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(room) |> summarise(amount = sum(listing_count), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
