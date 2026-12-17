"""Shared controls. Keep source records and local BI extracts outside the site."""

from pathlib import Path
from zipfile import ZipFile
import json
import numpy as np
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "raw_data"
DATA = ROOT / "dashboards/data"


def csv(archive, member, **kwargs):
    with ZipFile(RAW / archive) as bundle, bundle.open(member) as stream:
        return pd.read_csv(stream, **kwargs)


def keys(frame, fields):
    missing = frame[fields].isna().any(axis=1).sum()
    duplicates = frame.duplicated(fields).sum()
    print(f"{fields} • {len(frame):,} rows, {missing} missing keys, {duplicates} duplicates")
    if missing or duplicates:
        raise ValueError("Invalid grain. Resolve source keys before aggregating.")


def publish(slug, frame, dimensions, measures, raw, *, original=False, **audit):
    dims, cols = dimensions.split(), measures.split()
    frame = frame.copy()
    frame[cols] = frame[cols].apply(pd.to_numeric)
    if frame[dims + cols].isna().any().any() or not np.isfinite(frame[cols]).all().all():
        raise ValueError("Missing dimension or non-finite measure")
    grouped = frame.groupby(dims, as_index=False, observed=True, sort=True)[cols].sum()
    keys(grouped, dims)
    grouped[cols] = grouped[cols].round(8)
    totals = grouped[cols].sum()
    np.testing.assert_allclose(frame[cols].sum(), totals, rtol=1e-10, atol=1e-5)
    report = dict(raw=raw, groups=len(grouped), **audit, totals=totals.round(6).to_dict())
    print(slug, json.dumps(report, ensure_ascii=False))
    grouped.to_csv(RAW / (slug + ".csv"), index=False)
    if not original:
        payload = dict(dimensions=dims, measures=cols, audit=report, rows=grouped.values.tolist())
        (DATA / (slug + ".json")).write_text(
            json.dumps(payload, ensure_ascii=False, allow_nan=False, separators=(",", ":")) + "\n"
        )
