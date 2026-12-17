"""HS2 trade values are USD millions. The older files overlap these years."""

import json
import pandas as pd
from pipeline import DATA, csv, keys, publish

parts = []
for flow in ["Export", "Import"]:
    d = csv("trade2.zip", f"2010_2021_HS2_{flow.lower()}.csv")
    d["partner"] = d.country.str.strip()
    keys(d, ["partner", "year", "HSCode"])
    d["flow"] = flow
    d["chapter"] = "HS " + d.HSCode.astype(str).str.zfill(2)
    parts.append(d)
raw = pd.concat(parts, ignore_index=True)
d = raw.dropna(subset=["value"]).copy()
d["exports"] = d.value.where(d.flow == "Export", 0)
d["imports"] = d.value.where(d.flow == "Import", 0)
d["balance"] = d.exports - d.imports
assert (d.exports + d.imports == d.value).all()
publish(
    "india-trade",
    d,
    "year flow partner chapter",
    "value exports imports balance",
    len(raw),
    excluded=len(raw) - len(d),
    export_rows=len(parts[0]),
    import_rows=len(parts[1]),
)
# Preserve source descriptions without repeating them across every observation.
path = DATA / "india-trade.json"
data = json.loads(path.read_text())
data["chapters"] = d.groupby("chapter").Commodity.last().str.strip().str.title().to_dict()
path.write_text(json.dumps(data, separators=(",", ":")) + "\n")
