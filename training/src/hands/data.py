"""Reads the 21 points per hand of HaGRIDv2 and nothing else.

The files also carry an estimated age, gender and race of each person. They are
never read: a gesture does not need them.
"""

import hashlib
import json
import urllib.request
import zipfile
from pathlib import Path

import numpy as np

SOURCE = "https://rndml-team-cv.obs.ru-moscow-1.hc.sbercloud.ru/datasets/hagrid_v2/annotations_with_landmarks/annotations.zip"
SHA256 = "ca27a177cc9f061e92d59f6a7d9b1b10fe2ee8289ab5f2068cde6ab197d2a286"
SPLITS = ("train", "val", "test")
OPEN = ("palm", "stop", "stop_inverted")


def fetch(archive: Path) -> None:
    """Accepts only the file that the published result was measured on."""
    if not archive.exists():
        archive.parent.mkdir(parents=True, exist_ok=True)
        part = archive.with_suffix(".part")
        urllib.request.urlretrieve(SOURCE, part)
        part.replace(archive)
    with archive.open("rb") as file:
        if hashlib.file_digest(file, "sha256").hexdigest() != SHA256:
            raise ValueError(f"{archive} is not the file these results were measured on")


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


def strangers(cache: Path, people: np.ndarray, *seen_in: str) -> np.ndarray:
    """Which hands belong to people outside those splits. HaGRIDv2 repeats two people."""
    known = set()
    for split in seen_in:
        with np.load(cache / f"hagrid_{split}.npz") as z:
            known |= set(z["u"])
    return ~np.isin(people, list(known))


def target(names: np.ndarray) -> np.ndarray:
    """0 anything else, 1 fist, 2 open hand."""
    return np.where(names == "fist", 1, np.where(np.isin(names, OPEN), 2, 0))
