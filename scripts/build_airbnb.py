import json
import pandas as pd
from pipeline import DATA, publish

f = json.loads((DATA / "f_airbnb.json").read_text())
meta = json.loads((DATA / "airbnb.json").read_text())["meta"]
d = pd.DataFrame(
    dict(
        room=[f["rooms"][i] for i in f["room"]],
        area=f["zip"],
        price_total=f["price"],
        scores=f["rating"],
        nights=list(map(sum, f["nights"])),
    )
)
assert len(d) == meta["listings"] and d.price_total.notna().all()
d["listing_count"] = 1
d["area"] = d.area.fillna("Unknown").replace("", "Unknown")
d["rated"] = d.scores.notna().astype(int)
d["calendar_value"] = d.price_total * d.nights
d["review_rows"] = 0
d.loc[len(d), ["room", "area", "review_rows"]] = ["Full sample", "Full sample", meta["reviews"]]
publish(
    "airbnb",
    d.fillna(0),
    "room area",
    "listing_count price_total calendar_value nights scores rated review_rows",
    meta["listings"],
    original=True,
)
