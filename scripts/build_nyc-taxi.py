import duckdb
import pandas as pd
import numpy as np
from pipeline import RAW, keys, publish

# No trip identifier. Remove only exact full-row duplicates within each file.
zones = pd.read_csv(RAW / "zones.csv")
zones.loc[zones.LocationID == 265, "Borough"] = "Outside NYC"
keys(zones, ["LocationID"])
db = duckdb.connect()
db.execute("SET threads=4")
db.register("zones", zones)
parts, counts = [], {}
for month in ["2024-01", "2024-02"]:
    file = RAW / ("taxi" + month[-2:] + ".parquet")
    db.read_parquet(str(file)).create_view("trips", replace=True)
    raw = db.sql("SELECT count(*) FROM trips").fetchone()[0]
    db.sql("CREATE OR REPLACE TEMP TABLE unique_trips AS SELECT DISTINCT * FROM trips")
    unique = db.sql("SELECT count(*) FROM unique_trips").fetchone()[0]
    db.execute(
        """
      CREATE OR REPLACE TEMP TABLE eligible AS
      SELECT hour(tpep_pickup_datetime) AS pickup_hour, z.Borough AS borough,
        CASE payment_type WHEN 1 THEN 'Card' WHEN 2 THEN 'Cash' WHEN 3 THEN 'No charge'
          WHEN 4 THEN 'Dispute' WHEN 6 THEN 'Voided' ELSE 'Unknown' END AS payment,
        trip_distance, fare_amount, tip_amount
      FROM unique_trips t LEFT JOIN zones z ON t.PULocationID=z.LocationID
      WHERE strftime(tpep_pickup_datetime,'%Y-%m')=?
        AND tpep_dropoff_datetime > tpep_pickup_datetime
        AND trip_distance BETWEEN 0.01 AND 200 AND fare_amount > 0 AND tip_amount >= 0
    """,
        [month],
    )
    totals = db.sql(
        "SELECT count(*),sum(trip_distance),sum(fare_amount),sum(tip_amount) FROM eligible"
    ).fetchone()
    part = db.sql("""
      SELECT pickup_hour, borough, payment, count(*) AS trips,
        round(sum(trip_distance),2) AS miles, round(sum(fare_amount),2) AS fares, round(sum(tip_amount),2) AS tips
      FROM eligible GROUP BY ALL
    """).df()
    np.testing.assert_allclose(part[["trips", "miles", "fares", "tips"]].sum(), totals)
    parts.append(part.assign(month=month))
    counts[month] = dict(raw=raw, duplicates=raw - unique, rejected=unique - totals[0])
raw = sum(v["raw"] for v in counts.values())
d = pd.concat(parts)
d["pickup_hour"] = d.pickup_hour.astype(str).str.zfill(2) + ":00"
publish(
    "nyc-taxi",
    d,
    "month borough payment pickup_hour",
    "trips miles fares tips",
    raw,
    excluded=int(raw - d.trips.sum()),
    months=counts,
    zones=len(zones),
)
