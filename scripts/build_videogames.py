import json
import pandas as pd
from pipeline import DATA, publish

f = json.loads((DATA / "f_vg.json").read_text())
meta = json.loads((DATA / "videogames.json").read_text())["meta"]
d = pd.DataFrame(
    dict(
        platform=[f["platforms"][i] for i in f["plat"]],
        release_id=range(len(f["name"])),
        units=f["gl_"],
    )
)
d["releases"] = 1
d["platform_flag"] = (~d.platform.duplicated()).astype(int)
pub = pd.Series(f["pub"])
d["publisher_flag"] = (pub.notna() & ~pub.duplicated()).astype(int)
d["dated_flag"] = pd.Series(f["year"]).notna().astype(int)
d["leader_units"] = d.units.where(d.index == d.units.idxmax(), 0)
assert f["name"][d.units.idxmax()] == meta["top_title"]
assert round(d.units.sum(), 2) == meta["global_total"]
publish(
    "videogames",
    d,
    "platform release_id",
    "releases units platform_flag publisher_flag dated_flag leader_units",
    len(d),
    original=True,
)
