"""Reads the 21 points per hand of HaGRIDv2 and nothing else.

The files also carry an estimated age, gender and race of each person. They are
never read: a gesture does not need them.
"""

import json
import zipfile
from pathlib import Path

import numpy as np

SOURCE = "https://rndml-team-cv.obs.ru-moscow-1.hc.sbercloud.ru/datasets/hagrid_v2/annotations_with_landmarks/annotations.zip"
SPLITS = ("train", "val", "test")
OPEN = ("palm", "stop", "stop_inverted")


def extract(archive: Path, split: str, out: Path) -> int:
    points, names, people = [], [], []
    with zipfile.ZipFile(archive) as z:
        for entry in z.infolist():
            parts = entry.filename.split("/")
            if len(parts) != 3 or parts[1] != split or not parts[2].endswith(".json"):
                continue
            for picture in json.load(z.open(entry)).values():
                person = picture.get("user_id")
                hands = picture.get("hand_landmarks") or []
                for name, hand in zip(picture["labels"], hands, strict=False):
                    if person and len(hand) == 21:
                        points.append(hand)
                        names.append(name)
                        people.append(person[:12])
    np.savez_compressed(out, X=np.array(points, "f4"), y=np.array(names), u=np.array(people))
    return len(points)


def load(cache: Path, split: str, limit: int | None = None):
    with np.load(cache / f"hagrid_{split}.npz") as z:
        points, names, people = z["X"], z["y"], z["u"]
    if limit and len(points) > limit:
        chosen = np.random.default_rng(0).choice(len(points), limit, replace=False)
        points, names, people = points[chosen], names[chosen], people[chosen]
    return points, target(names), names, people


def target(names: np.ndarray) -> np.ndarray:
    """0 anything else, 1 fist, 2 open hand."""
    return np.where(names == "fist", 1, np.where(np.isin(names, OPEN), 2, 0))
