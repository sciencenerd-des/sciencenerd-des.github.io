import pandas as pd
from pipeline import RAW, keys, publish

regions = {
    "Asia": "IND CHN JPN IDN",
    "Europe": "GBR DEU FRA",
    "Americas": "USA CAN MEX BRA",
    "Africa": "ZAF",
    "Oceania": "AUS",
}
lookup = {iso: region for region, codes in regions.items() for iso in codes.split()}
join = ["iso_code", "year"]
energy = pd.read_csv(
    RAW / "energy.csv",
    usecols=join + ["country", "gdp", "renewables_share_energy", "nuclear_share_energy"],
)
carbon = pd.read_csv(RAW / "co2.csv", usecols=join + ["co2"])


def scope(df):
    d = df[df.iso_code.isin(lookup) & df.year.between(1990, 2022)]
    keys(d, join)
    return d


d = scope(energy).merge(scope(carbon), on=join, validate="1:1", how="outer").dropna()
assert len(d) == len(lookup) * 33
d["decade"] = (d.year // 10 * 10).astype(str) + "s"
d["region"] = d.iso_code.map(lookup)
d["observations"] = 1
d["gdp_bn"] = d.gdp / 1e9
d.rename(
    columns={"renewables_share_energy": "renewables", "nuclear_share_energy": "nuclear"},
    inplace=True,
)
publish(
    "owid-energy",
    d,
    "region country decade year",
    "observations gdp_bn co2 renewables nuclear",
    len(energy) + len(carbon),
    energy=len(energy),
    carbon=len(carbon),
    excluded=len(energy) + len(carbon) - 2 * len(d),
)
