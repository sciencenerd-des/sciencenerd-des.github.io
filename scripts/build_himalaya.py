"""Use expedition counts for exposure and member records for causes."""

from pipeline import csv, keys, publish

exp = csv("mountains.zip", "exped.csv", low_memory=False)
members = csv("mountains.zip", "members.csv", low_memory=False)
peaks = csv("mountains.zip", "peaks.csv")
keys(exp, ["expid", "year"])
keys(peaks, ["peakid"])
# myear disagrees with expedition years. Only use century to disambiguate
# the four codes shared by early and modern expeditions.
shared = exp.loc[exp.expid.duplicated(False), "expid"]
for frame, years in [(exp, exp.year), (members, members.myear)]:
    frame["era"] = (years // 100).where(frame.expid.isin(shared), 0)
join = ["expid", "era", "peakid"]
keys(members, join + ["membid"])
matched = members.merge(exp[join + ["year"]], on=join, how="left", validate="m:1")
assert matched.year.notna().all()
deaths = matched[matched.death]
causes = deaths.groupby(join + ["deathtype"]).size().unstack(fill_value=0)
exp = exp.join(causes, on=join).merge(peaks[["peakid", "pkname"]], how="left", validate="m:1")
exp[causes.columns] = exp[causes.columns].fillna(0).astype(int)
exp["fatalities"] = exp.mdeaths + exp.hdeaths
assert exp[causes.columns].sum(axis=1).equals(exp.fatalities)
exp["climbers"] = exp.totmembers + exp.tothired
exp["summits"] = exp.smtmembers + exp.smthired
exp["expeditions"] = 1
exp["peak"] = exp.pkname + " · " + exp.peakid
exp["decade"] = (exp.year // 10 * 10).astype(str) + "s"
names = [
    "altitude",
    "avalanche",
    "crevasse",
    "disappearance",
    "exhaustion",
    "exposure",
    "fall",
    "rock_ice",
    "icefall",
    "illness",
    "other",
    "unknown",
]
assert list(causes.columns) == [
    "AMS (acute mtn sickness)",
    "Avalanche",
    "Crevasse",
    "Disappearance (unexplained)",
    "Exhaustion",
    "Exposure / frostbite",
    "Fall",
    "Falling rock / ice",
    "Icefall collapse",
    "Illness (non-AMS)",
    "Other",
    "Unknown",
]
exp.rename(columns=dict(zip(causes.columns, names)), inplace=True)
publish(
    "himalaya",
    exp,
    "peak season decade year",
    "expeditions climbers fatalities summits " + " ".join(names),
    len(exp),
    members=len(members),
    peaks=len(peaks),
    year_conflicts=int((matched.year != matched.myear).sum()),
    excluded=0,
)
