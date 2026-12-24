"""The shape of a hand, freed from where it is and how the camera sees it."""

import numpy as np

WRIST, INDEX, LITTLE = 0, 5, 17
OTHERS = [i for i in range(21) if i not in (WRIST, INDEX, LITTLE)]
LIMIT = 6.0


def shape(points: np.ndarray) -> np.ndarray:
    """Writes the other 18 points using two edges of the palm as the ruler.

    The result does not change if the hand moves, turns, tilts, is mirrored, or
    if the picture is wider than tall. So left and right hands look the same,
    and nobody has to know the proportions of the camera.
    """
    origin = points[:, WRIST]
    a = points[:, INDEX] - origin
    b = points[:, LITTLE] - origin
    rest = points[:, OTHERS] - origin[:, None]
    area = a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]
    area = np.where(np.abs(area) < 1e-9, 1e-9, area)
    u = (rest[..., 0] * b[:, None, 1] - rest[..., 1] * b[:, None, 0]) / area[:, None]
    v = (a[:, None, 0] * rest[..., 1] - a[:, None, 1] * rest[..., 0]) / area[:, None]
    return np.clip(np.concatenate([u, v], axis=1), -LIMIT, LIMIT)


def curl(points: np.ndarray) -> np.ndarray:
    """The usual rule: fingertips near the wrist, compared with the palm, mean a fist."""
    return -np.mean(reach(points), axis=0)


def least_folded(points: np.ndarray, wide: float) -> np.ndarray:
    """A better rule: it is a fist only if every finger is folded, so the longest one decides.

    `wide` is the width of the picture over its height. The points come as shares
    of each side, and the data does not say the proportions of its pictures.
    """
    return -np.max(reach(points * [wide, 1.0]), axis=0)


def reach(points: np.ndarray) -> list[np.ndarray]:
    """How far each fingertip is from the wrist, in palms."""
    palm = np.linalg.norm(points[:, 9] - points[:, WRIST], axis=1) + 1e-9
    return [np.linalg.norm(points[:, t] - points[:, WRIST], axis=1) / palm for t in (8, 12, 16, 20)]
