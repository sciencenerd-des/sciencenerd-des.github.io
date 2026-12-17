# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/ecommerce.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("month", "state")]))

headline <- summarise(facts,
  orders = sum(facts$order_count),
  merchandise = sum(facts$merchandise_total),
  aov = if (sum(facts$with_items) > 0) (1 * sum(facts$merchandise_total)) / sum(facts$with_items) else NA_real_,
  ontime = if (sum(facts$eligible) > 0) (100 * sum(facts$on_time)) / sum(facts$eligible) else NA_real_,
  score = if (sum(facts$reviews) > 0) (1 * sum(facts$score_total)) / sum(facts$reviews) else NA_real_,
  repeat_pct = if (sum(facts$buyers) > 0) (100 * sum(facts$repeat_buyers)) / sum(facts$buyers) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "ecommerce.csv"), row.names=FALSE)
# Exploratory variation in order_count across state groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(state) |> summarise(amount = sum(order_count), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
