import hashlib
from zipfile import ZipFile
import pandas as pd
from pipeline import RAW, csv, keys, publish

file = "DataCoSupplyChainDataset.csv"
with ZipFile(RAW / "supply.zip") as archive:
    # Mendeley v5 file digest. Never export customer data.
    assert (
        hashlib.sha256(archive.read(file)).hexdigest()
        == "fa6d022ed437155e1a2f0378710602848703c8a7f203f7ff5d77805bf8480aa6"
    )
raw = csv(
    "supply.zip",
    file,
    encoding="latin1",
    usecols=[
        "Order Item Id",
        "Market",
        "Shipping Mode",
        "Department Name",
        "Delivery Status",
        "Late_delivery_risk",
        "Days for shipping (real)",
        "Days for shipment (scheduled)",
        "order date (DateOrders)",
    ],
)
keys(raw, ["Order Item Id"])
d = raw[raw["Delivery Status"] != "Shipping canceled"].copy()
d["year"] = pd.to_datetime(d["order date (DateOrders)"]).dt.year
d["lines"] = 1
d["actual"] = d["Days for shipping (real)"]
d["slip"] = d.actual - d["Days for shipment (scheduled)"]
d["late"] = d.Late_delivery_risk
assert d.late.eq(d["Delivery Status"].eq("Late delivery")).all()
d.rename(
    columns={"Shipping Mode": "mode", "Department Name": "department", "Market": "market"},
    inplace=True,
)
publish(
    "supply-chain",
    d,
    "market mode department year",
    "lines late actual slip",
    len(raw),
    excluded=len(raw) - len(d),
)
