import json
from zipfile import ZipFile
import pandas as pd
from pipeline import RAW, keys, publish

peers = "IND BRA MEX ZAF IDN CHN TUR ARG".split()
countries = json.loads((RAW / "countries.json").read_text())[1]
income = {c["id"]: c["incomeLevel"]["value"] for c in countries}
labels = {c["id"]: c["name"] for c in countries}
codes = {
    "tax": "GC.TAX.TOTL.GD.ZS",
    "fiscal": "GC.NLD.TOTL.GD.ZS",
    "inflation": "FP.CPI.TOTL.ZG",
    "debt": "DT.DOD.DECT.GN.ZS",
}
years = list(map(str, range(2000, 2024)))
series, counts = {}, {}
for field, code in codes.items():
    with ZipFile(RAW / (code + ".zip")) as z:
        (file,) = [f for f in z.namelist() if f.startswith("API_")]
        assert "_DS2_" in file, "Use WDI, never pooled archives"
        table = pd.read_csv(z.open(file), skiprows=4)
    keys(table[table["Country Code"].isin(peers)], ["Country Code"])
    counts[field] = len(table)
    series[field] = (
        table[table["Country Code"].isin(peers)]
        .set_index("Country Code")
        .loc[peers, years]
        .rename_axis(index="iso", columns="year")
        .stack(future_stack=True)
    )
meta, rows = json.loads((RAW / "expense.json").read_text())
assert str(meta["sourceid"]) == "2" and meta["total"] == len(rows) and meta["pages"] == 1
counts["expense"] = len(rows)
expense = pd.DataFrame(rows).rename(columns={"countryiso3code": "iso", "date": "year"})
expense = expense[expense.iso.isin(peers) & expense.year.isin(years)]
keys(expense, ["iso", "year"])
series["expense"] = expense.set_index(["iso", "year"]).value
d = pd.DataFrame(series).reset_index()
assert len(d) == len(peers) * len(years)
d["income"] = d.iso.map(income)
d["country"] = d.iso.map(labels)
d["period"] = d.year.map(lambda y: f"{int(y) // 5 * 5}–{min(int(y) // 5 * 5 + 4, 2023)}")
fields = []
for name in series:
    # Store additive numerator and observed count, never impute a missing rate.
    d[name + "_n"] = d[name].notna().astype(int)
    d[name] = d[name].fillna(0)
    fields.extend([name, name + "_n"])
publish(
    "worldbank-fiscal",
    d,
    "income country period year",
    " ".join(fields),
    sum(counts.values()),
    source_rows=counts,
    lookup=len(countries),
    missing_cells=int(len(series) * len(d) - d[fields[1::2]].sum().sum()),
)
