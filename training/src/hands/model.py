"""One hidden layer of 16. Small enough to read, and to send with the page."""

import json
from pathlib import Path

import numpy as np
from sklearn.neural_network import MLPClassifier

from hands.shape import shape

HIDDEN = 16


def train(points: np.ndarray, kind: np.ndarray, seed: int = 0) -> dict:
    x = shape(points)
    middle, spread = x.mean(axis=0), x.std(axis=0) + 1e-6
    rng = np.random.default_rng(seed)
    # The same hands with trembling points, because video is worse than photos.
    size = np.ptp(points, axis=1).max(axis=1)[:, None, None]
    shaky = shape(points + rng.normal(0, 0.03, points.shape) * size)
    x = (np.concatenate([x, shaky]) - middle) / spread
    net = MLPClassifier(
        (HIDDEN,), max_iter=40, early_stopping=True, batch_size=512, random_state=seed
    ).fit(x, np.concatenate([kind, kind]))
    return {
        "middle": middle,
        "spread": spread,
        "w1": net.coefs_[0],
        "b1": net.intercepts_[0],
        "w2": net.coefs_[1],
        "b2": net.intercepts_[1],
    }


def predict(model: dict, points: np.ndarray) -> np.ndarray:
    """Chances of other, fist and open, in that order."""
    x = (shape(points) - model["middle"]) / model["spread"]
    hidden = np.maximum(0, x @ model["w1"] + model["b1"])
    out = hidden @ model["w2"] + model["b2"]
    out = np.exp(out - out.max(axis=1, keepdims=True))
    return out / out.sum(axis=1, keepdims=True)


def save(model: dict, threshold: dict, path: Path) -> None:
    body = {k: np.round(v, 4).tolist() for k, v in model.items()}
    path.write_text(json.dumps({**body, **threshold}, separators=(",", ":")) + "\n", "utf8")


def read(path: Path) -> dict:
    body = json.loads(path.read_text("utf8"))
    return {k: np.array(v) if isinstance(v, list) else v for k, v in body.items()}
