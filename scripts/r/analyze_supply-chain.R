# Run the Python build first, then run from the repository root.
library(dplyr)
facts <- read.csv("raw_data/supply-chain.csv", na.strings = "", check.names = FALSE)
stopifnot(!anyNA(facts), !anyDuplicated(facts[c("market", "mode", "department", "year")]))
stopifnot(isTRUE(all.equal(sum(facts$lines), 172765, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$late), 98977, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$actual), 604435, tolerance=1e-7)))
stopifnot(isTRUE(all.equal(sum(facts$slip), 97698, tolerance=1e-7)))
headline <- summarise(facts,
  volume = sum(facts$lines),
  missed = sum(facts$late),
  risk = if (sum(facts$lines) > 0) (100 * sum(facts$late)) / sum(facts$lines) else NA_real_,
  shipping = if (sum(facts$lines) > 0) (1 * sum(facts$actual)) / sum(facts$lines) else NA_real_,
  excess = if (sum(facts$lines) > 0) (1 * sum(facts$slip)) / sum(facts$lines) else NA_real_)
print(as.data.frame(headline), digits = 12)
# Machine-readable parity check against the dashboard model.
if (nzchar(Sys.getenv("KPI_OUT"))) write.csv(headline, file.path(Sys.getenv("KPI_OUT"), "supply-chain.csv"), row.names=FALSE)
# Exploratory variation in lines across market groups at the exported grain.
# The interval describes the mean group total, not individual observations.
groups <- facts |> group_by(market) |> summarise(amount = sum(lines), .groups = "drop")
if (nrow(groups) > 1 && sd(groups$amount) > 0) print(t.test(groups$amount)$conf.int)
