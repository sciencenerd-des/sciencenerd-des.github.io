from zipfile import ZipFile
import pandas as pd
from pipeline import RAW, csv, keys, publish

d = csv(
    "uci.zip",
    "diabetic_data.csv",
    usecols=[
        "encounter_id",
        "age",
        "admission_type_id",
        "admission_source_id",
        "medical_specialty",
        "number_inpatient",
        "time_in_hospital",
        "readmitted",
    ],
)
keys(d, ["encounter_id"])
with ZipFile(RAW / "uci.zip") as z:
    mapping = z.read("IDS_mapping.csv").decode().strip().splitlines()


def labels(field):
    result = {}
    for line in mapping[mapping.index(field + ",description") + 1 :]:
        k, name = line.split(",", 1)
        if not k:
            break
        result[int(k)] = name.strip() if name.strip() != "NULL" else "Unspecified"
    return d[field].map(result)


d["source"] = labels("admission_source_id")
d["admission"] = labels("admission_type_id")
d["specialty"] = d.medical_specialty.replace("?", "Unreported")
d["prior"] = d.number_inpatient.clip(upper=3).astype(str).replace("3", "3+")
d["stay"] = pd.cut(d.time_in_hospital, [0, 2, 4, 7, 14], labels=["1–2", "3–4", "5–7", "8–14"])
d["encounters"] = 1
d["days"] = d.time_in_hospital
assert d.readmitted.isin(["NO", ">30", "<30"]).all()
d["returns"] = d.readmitted.eq("<30").astype(int)
publish(
    "hospital-readmissions",
    d,
    "age admission specialty source prior stay",
    "encounters returns days",
    len(d),
    excluded=0,
    unreported=int(d.specialty.eq("Unreported").sum()),
)
