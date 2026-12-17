"""Decode elevation samples for the portfolio hero, independent of dashboard builds.

Mapzen Terrain Tiles (Terrarium), global elevation courtesy USGS.
https://github.com/tilezen/joerd/blob/master/docs/attribution.md
"""

import math
import subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
TILES = ROOT / "raw_data/terrarium"
OUT = ROOT / "assets/terrain"
CENTERS = {"ever": (27.9881, 86.9250), "amad": (27.8611, 86.8611), "ann1": (28.59564, 83.82053)}
ZOOM, SIDE = 12, 384


def tile(pair):
    x, y = pair
    file = TILES / f"{ZOOM}-{x}-{y}.png"
    if not file.exists():
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{x}/{y}.png"
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", str(file)], check=True)
    # R * 256 + G + B/256 - 32768, keeping integer metres.
    rgb = np.asarray(Image.open(file)).astype(np.int32)
    return rgb[:, :, 0] * 256 + rgb[:, :, 1] - 32768


def terrain(key, lat, lon):
    scale = (2**ZOOM) * 256
    x = round(scale * (lon + 180) / 360) - SIDE // 2
    y = round(scale * (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2) - SIDE // 2
    xs = range(x // 256, (x + SIDE - 1) // 256 + 1)
    ys = range(y // 256, (y + SIDE - 1) // 256 + 1)
    with ThreadPoolExecutor(6) as pool:
        parts = iter(pool.map(tile, [(i, j) for j in ys for i in xs]))
        grid = np.block([[next(parts) for i in xs] for j in ys])
    values = grid[y % 256 : y % 256 + SIDE, x % 256 : x % 256 + SIDE]
    assert values.shape == (SIDE, SIDE) and values.min() > 0
    print(key, values.min(), values.max(), np.unravel_index(values.argmax(), values.shape))
    values.astype("<u2").tofile(OUT / f"{key}.bin")


if __name__ == "__main__":
    TILES.mkdir(parents=True, exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for name, center in CENTERS.items():
        terrain(name, *center)
