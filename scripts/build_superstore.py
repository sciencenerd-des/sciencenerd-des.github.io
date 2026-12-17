"""Tableau educational benchmark, not an operating retailer."""

import pandas as pd
from pipeline import csv, keys, publish

d = csv("store.zip", "Sample - Superstore.csv", encoding="cp1252")
keys(d, ["Row ID"])
d["year"] = pd.to_datetime(d["Order Date"], format="%m/%d/%Y").dt.year
d["band"] = pd.cut(
    d.Discount,
    [-1, 0, 0.1, 0.2, 0.3, 0.5, 1],
    labels=["0%", "1–10%", "11–20%", "21–30%", "31–50%", "51–100%"],
)
d["lines"] = 1
d = d.rename(columns={"Sub-Category": "subcategory"}).rename(columns=str.lower)
publish(
    "superstore",
    d,
    "year region category subcategory band",
    "lines sales profit quantity",
    len(d),
    excluded=0,
)
