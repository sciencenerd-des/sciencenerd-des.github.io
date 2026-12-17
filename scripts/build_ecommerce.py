"""Reconcile the original committed extracts without rewriting their baselines."""

import json
import pandas as pd
from pipeline import DATA, publish

f = json.loads((DATA / "f_ecom.json").read_text())
meta = json.loads((DATA / "ecommerce.json").read_text())["meta"]


def roll(table, columns):
    return pd.DataFrame(f[table]).groupby(["mi", "si"])[list(columns)].sum().rename(columns=columns)


d = (
    pd.concat(
        [
            roll("heat", {"n": "order_count"}),
            roll("deliv", {"mv": "merchandise_total", "mvn": "with_items"}),
            roll("elig", {"n": "eligible", "ot": "on_time"}),
            roll("rvall", {"sum": "score_total", "n": "reviews"}),
        ],
        axis=1,
    )
    .fillna(0)
    .reset_index()
)
d["month"] = d.mi.map(dict(enumerate(f["months"])))
d["state"] = d.si.map(dict(enumerate(f["states"])))
assert (
    d.order_count.sum() == meta["orders"]
    and round(d.merchandise_total.sum(), 2) == meta["delivered_mv"]
)
# Separate full-sample row so retention never multiplies across markets.
d["repeat_buyers"] = d["buyers"] = 0
d.loc[len(d), ["month", "state", "repeat_buyers", "buyers"]] = [
    "Full sample",
    "Full sample",
    meta["repeat"],
    meta["customers"],
]
publish(
    "ecommerce",
    d.fillna(0),
    "month state",
    "order_count merchandise_total with_items eligible on_time score_total reviews repeat_buyers buyers",
    meta["orders"],
    original=True,
)
