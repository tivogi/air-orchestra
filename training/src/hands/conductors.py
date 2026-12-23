"""Real conductors, from the Conductor Motion Dataset (CC BY-NC 4.0).

There are no beats marked by hand. The reference is a method that sees the
whole recording, before and after each moment, so it measures how much the live
detector loses by not knowing the future. It is not the opinion of a musician.
"""

import csv
import io
import json
import zipfile
from pathlib import Path

import numpy as np
from scipy.signal import butter, filtfilt, find_peaks

FOLDER = "conductor-motion-dataset-main/data/"
PEOPLE = ("Abbado", "Bernstein", "Dudamel", "Haitink", "Mehta")
PALM = (112, 117, 129)  # wrist and the two edges of the right palm
SHOULDERS = (5, 6)
SHOULDER_WIDTH = 0.3  # of the picture: someone sitting in front of a laptop


def prepare(archive: Path, out: Path) -> dict:
    runs, seconds = [], {}
    with zipfile.ZipFile(archive) as z:
        table = csv.DictReader(io.TextIOWrapper(z.open(FOLDER + "run_index.csv"), "utf8"))
        rows = {r["run"]: r for r in table}
        for person in PEOPLE:
            pack = np.load(io.BytesIO(z.read(f"{FOLDER}packs/{person}_00.npz")))
            for name in pack.files:
                row = rows.get(name)
                if row is None or row["in_paper_corpus"] != "1":
                    continue
                for start, piece in stretches(pack[name].astype(float), float(row["fps"])):
                    runs.append({"who": person, "run": f"{name}@{start}", **piece})
                    seconds[person] = seconds.get(person, 0) + len(piece["x"]) / piece["fps"]
    out.write_text(json.dumps(runs, separators=(",", ":")), "utf8")
    return {"runs": len(runs), "minutes": {k: round(v / 60, 1) for k, v in seconds.items()}}


def stretches(run: np.ndarray, fps: float):
    """Parts of at least six seconds where the right hand is clearly seen."""
    seen = run[:, PALM, 2].min(axis=1) > 0.5
    edges = np.flatnonzero(np.diff(np.r_[0, seen.astype(int), 0]))
    for start, end in zip(edges[::2], edges[1::2], strict=True):
        if end - start < 6 * fps:
            continue
        part = run[start:end]
        wide = np.linalg.norm(part[:, SHOULDERS[0], :2] - part[:, SHOULDERS[1], :2], axis=1)
        scale = SHOULDER_WIDTH / np.median(wide)
        palm = part[:, PALM, :2].mean(axis=1) * scale
        palm -= np.median(palm, axis=0) - 0.5
        if np.abs(np.diff(palm, axis=0)).max() > 0.35:
            continue  # the skeleton jumped to somebody else
        beats = reference(-palm[:, 1], fps)
        if len(beats) >= 6:
            yield (
                int(start),
                {
                    "fps": round(fps, 3),
                    "x": palm[:, 0].round(5).tolist(),
                    "y": palm[:, 1].round(5).tolist(),
                    "beats": beats.round(4).tolist(),
                },
            )


def reference(height: np.ndarray, fps: float) -> np.ndarray:
    b, a = butter(4, 6 / (fps / 2))
    smooth = filtfilt(b, a, height)
    stroke = np.median(np.abs(smooth - np.median(smooth))) * 2
    lows, _ = find_peaks(-smooth, prominence=max(0.03, 0.35 * stroke), distance=int(0.24 * fps))
    lows = lows[(lows > 0) & (lows < len(smooth) - 1)]
    left, here, right = smooth[lows - 1], smooth[lows], smooth[lows + 1]
    return (lows + 0.5 * (left - right) / (left - 2 * here + right)) / fps
