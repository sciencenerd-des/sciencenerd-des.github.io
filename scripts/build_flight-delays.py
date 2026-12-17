from pipeline import csv, keys, publish

raw = csv("flights.zip", "Airline_Delay_Cause.csv")
d = raw[raw.year.eq(2024) & raw.arr_delay.notna()].copy()
keys(d, ["month", "carrier", "airport"])
d["month"] = "2024-" + d.month.astype(str).str.zfill(2)
d["carrier"] = d.carrier + " · " + d.carrier_name
causes = {
    "carrier_delay": "Carrier",
    "late_aircraft_delay": "Late aircraft",
    "weather_delay": "Weather",
    "nas_delay": "NAS",
    "security_delay": "Security",
}
d["residual"] = d.arr_delay - d[list(causes)].sum(axis=1)
assert d.residual.ge(0).all()
causes["residual"] = "Unattributed"
long = d.rename(columns=causes).melt(
    ["month", "carrier", "airport"], list(causes.values()), var_name="cause", value_name="minutes"
)
long["operational"] = long.minutes.where(long.cause.isin(["Carrier", "Late aircraft"]), 0)
long["external"] = long.minutes.where(long.cause.isin(["Weather", "NAS"]), 0)
assert long.minutes.sum() == d.arr_delay.sum()
publish(
    "flight-delays",
    long,
    "month carrier airport cause",
    "minutes operational external",
    len(raw),
    excluded=len(raw) - len(d),
    missing_delay=int(raw[raw.year == 2024].arr_delay.isna().sum()),
    residual=int(d.residual.sum()),
    retained=len(d),
)
