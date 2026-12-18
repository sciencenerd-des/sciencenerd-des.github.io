"""Stage only the portfolio's published, reviewed files for Cloudflare Pages or Vercel."""

import json
import os
from pathlib import Path
import re
import shutil
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[1]
OUTPUT = ROOT / "dist"
PUBLIC_FILES = (
    "index.html",
    "404.html",
    "robots.txt",
    "sitemap.xml",
    "_headers",
    "assets/dashboard.css",
    "assets/dashboard.js",
    "assets/home.css",
    "assets/site.css",
    "assets/mark.svg",
    "assets/fonts/OFL.txt",
    "assets/fonts/dm-sans.woff2",
    "assets/terrain/ever.bin",
    "assets/terrain/amad.bin",
    "assets/terrain/ann1.bin",
    "assets/site.js",
    "assets/home.js",
    "assets/highlights.json",
    "assets/terrain.js",
    "assets/models/airbnb.js",
    "assets/models/olist.js",
    "assets/models/videogames.js",
    "dashboards/index.html",
    "dashboards/airbnb.html",
    "dashboards/ecommerce.html",
    "dashboards/videogames.html",
    "dashboards/data/airbnb.json",
    "dashboards/data/ecommerce.json",
    "dashboards/data/f_airbnb.json",
    "dashboards/data/f_ecom.json",
    "dashboards/data/f_vg.json",
    "dashboards/data/videogames.json",
    "images/himalaya-d1.jpg",
    "images/himalaya-d2.jpg",
    "images/india-d1.jpg",
    "images/india-d2.jpg",
    "images/kpi-staff-ads.jpg",
    "screens/airbnb.png",
    "screens/ecommerce.png",
    "screens/videogames.png",
)


# Explicit release list. No raw inputs, notebooks or local outputs are staged.
NEW = (
    "himalaya",
    "india-trade",
    "superstore",
    "cfpb-complaints",
    "flight-delays",
    "nyc-taxi",
    "owid-energy",
    "worldbank-fiscal",
    "supply-chain",
    "hospital-readmissions",
)
PUBLIC_FILES += ("assets/code.js", "assets/library.js", "assets/models/aggregate.js")
PUBLIC_FILES += tuple(
    path
    for key in NEW
    for path in (f"assets/models/{key}.js", f"dashboards/{key}.html", f"dashboards/data/{key}.json")
)


def build():
    commit = (
        os.environ.get("CF_PAGES_COMMIT_SHA")
        or os.environ.get("VERCEL_GIT_COMMIT_SHA")
        or subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True).strip()
    )
    if not re.fullmatch(r"[0-9a-f]{40}", commit):
        raise SystemExit("Expected the full Git commit SHA.")
    if OUTPUT.is_symlink() or (OUTPUT.exists() and not OUTPUT.is_dir()):
        raise SystemExit("dist must be a regular build output directory.")
    with TemporaryDirectory(prefix=".pages-stage-", dir=ROOT) as temp:
        stage = Path(temp) / "public"
        stage.mkdir()
        for name in PUBLIC_FILES:
            source, target = ROOT / name, stage / name
            if not source.is_file() or source.resolve() != source:
                raise SystemExit(f"Missing or symlinked public file: {name}")
            if source.stat().st_size > 25 * 1024 * 1024:
                raise SystemExit(f"Cloudflare Pages file exceeds 25 MiB: {name}")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
        (stage / "deployment.json").write_text(
            json.dumps({"commit": commit}) + "\n", encoding="utf-8"
        )
        if OUTPUT.exists():
            shutil.rmtree(OUTPUT)
        stage.rename(OUTPUT)
    print(f"Built {len(PUBLIC_FILES) + 1} public files in dist/.")


if __name__ == "__main__":
    build()
