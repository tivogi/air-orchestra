"""Measures fists and open hands on people the model never saw."""

import numpy as np
from sklearn.metrics import average_precision_score, roc_auc_score

from hands.model import predict
from hands.shape import curl, least_folded

FIST, OPEN_HAND = 1, 2
PROPORTIONS = (0.5, 0.5625, 0.6, 0.667, 0.75, 0.85, 1.0, 1.333)


def threshold(chance: np.ndarray, truth: np.ndarray, false_share: float) -> float:
    """The lowest bar that lets through at most this share of the other hands."""
    return float(np.quantile(chance[~truth], 1 - false_share))


def best_rule(points: np.ndarray, kind: np.ndarray, false_share: float) -> dict:
    """The rule by hand with its best settings, chosen with the practice people like the network's."""
    fist = kind == FIST
    wide = max(PROPORTIONS, key=lambda w: average_precision_score(fist, least_folded(points, w)))
    return {"wide": wide, "at": threshold(least_folded(points, wide), fist, false_share)}


def by_person(people: np.ndarray, seed: int, rounds: int):
    """Draws people, not pictures: pictures of one person look alike."""
    _, index = np.unique(people, return_inverse=True)
    order = np.argsort(index, kind="stable")
    starts = np.searchsorted(index[order], np.arange(index.max() + 2))
    rng = np.random.default_rng(seed)
    for _ in range(rounds):
        drawn = rng.integers(0, len(starts) - 1, len(starts) - 1)
        yield np.concatenate([order[starts[i] : starts[i + 1]] for i in drawn])


def interval(measure, people: np.ndarray, rounds: int = 200) -> list[float]:
    values = [measure(i) for i in by_person(people, 7, rounds)]
    return [round(float(v), 5) for v in np.quantile(values, [0.025, 0.975])]


def report(model: dict, points, kind, names, people, rule: dict | None = None) -> dict:
    chance = predict(model, points)
    out = {"hands": len(points), "people": len(np.unique(people))}
    for name, number, bar in (("fist", FIST, "fist_at"), ("open", OPEN_HAND, "open_at")):
        truth, score = kind == number, chance[:, number]
        fires = score >= model[bar]
        others = ~truth
        wrong = {
            str(n): round(float(fires[(names == n) & others].mean() * 1000), 2)
            for n in np.unique(names[others])
        }
        out[name] = {
            "shown": int(truth.sum()),
            "roc_auc": round(float(roc_auc_score(truth, score)), 5),
            "roc_auc_95": interval(lambda i, t=truth, s=score: roc_auc_score(t[i], s[i]), people),
            "pr_auc": round(float(average_precision_score(truth, score)), 4),
            "caught": round(float(fires[truth].mean()), 4),
            "caught_95": interval(lambda i, t=truth, f=fires: f[i][t[i]].mean(), people),
            "false_per_1000": round(float(fires[others].mean() * 1000), 3),
            "worst": dict(sorted(wrong.items(), key=lambda p: -p[1])[:4]),
        }
    fist = kind == FIST
    usual = curl(points)
    out["rule_fist"] = {
        "roc_auc": round(float(roc_auc_score(fist, usual)), 5),
        "pr_auc": round(float(average_precision_score(fist, usual)), 4),
    }
    if rule:
        folded = least_folded(points, rule["wide"])
        fires = folded >= rule["at"]
        out["best_rule_fist"] = {
            "wide": rule["wide"],
            "roc_auc": round(float(roc_auc_score(fist, folded)), 5),
            "pr_auc": round(float(average_precision_score(fist, folded)), 4),
            "caught": round(float(fires[fist].mean()), 4),
            "false_per_1000": round(float(fires[~fist].mean() * 1000), 3),
        }
    out["shaken"] = {}
    size = np.ptp(points, axis=1).max(axis=1)[:, None, None]
    for share in (0.02, 0.05, 0.1):
        noise = np.random.default_rng(3).normal(0, share, points.shape) * size
        moved = predict(model, points + noise)[:, FIST]
        out["shaken"][f"{share:.0%}"] = {
            "roc_auc": round(float(roc_auc_score(fist, moved)), 5),
            "caught": round(float((moved[fist] >= model["fist_at"]).mean()), 4),
            "false_per_1000": round(float((moved[~fist] >= model["fist_at"]).mean() * 1000), 3),
        }
    return out
