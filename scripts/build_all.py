"""Fetch missing sources, verify local snapshots and rebuild from the repo root."""

import argparse
import hashlib
import json
import subprocess
import sys
from pipeline import ROOT, RAW

SOURCES = json.loads((ROOT / "scripts/sources.json").read_text())


def inputs(accept_updates):
    RAW.mkdir(exist_ok=True)
    for files in SOURCES.values():
        for name, info in files.items():
            path = RAW / name
            if not path.exists():
                temp = path.with_suffix(path.suffix + ".part")
                subprocess.run(
                    [
                        "curl",
                        "--fail",
                        "--location",
                        "--retry",
                        "3",
                        "--output",
                        str(temp),
                        info["url"],
                    ],
                    check=True,
                )
                temp.replace(path)
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            if digest != info["sha256"]:
                print(f"{name} differs from source manifest: {digest}")
                if not accept_updates:
                    raise SystemExit(
                        "Restore the pinned snapshot or inspect and use --accept-updates for a new vintage."
                    )


if __name__ == "__main__":
    if not __debug__:
        raise SystemExit("Run Python without -O to keep all reconciliation checks active.")
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--accept-updates", action="store_true")
    parser.add_argument("--check-r", action="store_true")
    args = parser.parse_args()
    inputs(args.accept_updates)
    for key in [*SOURCES, "ecommerce", "airbnb", "videogames"]:
        subprocess.run([sys.executable, f"scripts/build_{key}.py"], cwd=ROOT, check=True)
    from render import render

    render()
    if args.check_r:
        for script in sorted((ROOT / "scripts/r").glob("analyze_*.R")):
            subprocess.run(["Rscript", str(script)], cwd=ROOT, check=True)
