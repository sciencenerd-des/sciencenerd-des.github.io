import pandas as pd
from pipeline import RAW, keys, publish

cols = [
    "Complaint ID",
    "Date received",
    "Product",
    "Issue",
    "Submitted via",
    "Timely response?",
    "Company response to consumer",
]
d = pd.concat(pd.read_csv(RAW / f, usecols=cols) for f in ["cfpb22.csv", "cfpb.csv"])
keys(d, ["Complaint ID"])
assert d["Timely response?"].isin(["Yes", "No"]).all()
date = pd.to_datetime(d["Date received"], utc=True, format="ISO8601")
assert date.dt.month.eq(1).all()
d["year"] = date.dt.year
d["complaints"] = 1
d["late"] = d["Timely response?"].eq("No").astype(int)
d["relief"] = d["Company response to consumer"].eq("Closed with monetary relief").astype(int)
d.rename(columns={"Product": "product", "Submitted via": "channel", "Issue": "issue"}, inplace=True)
publish(
    "cfpb-complaints",
    d,
    "year product channel issue",
    "complaints late relief",
    len(d),
    excluded=0,
    by_year=d.groupby("year").size().to_dict(),
)
