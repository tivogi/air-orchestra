import argparse
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[3]
CACHE = ROOT / "data" / "cache"
RAW = ROOT / "data" / "raw"
MODEL = ROOT / "web" / "src" / "gestures" / "hand-shape.json"
RESULTS = ROOT / "docs" / "evaluation"


def main() -> None:
    parser = argparse.ArgumentParser(prog="hands", description=__doc__)
    steps = parser.add_subparsers(dest="step", required=True)
    steps.add_parser("fetch", help="download the HaGRID annotations, 719 MB")
    steps.add_parser("extract", help="read the points out of the HaGRID annotations")
    steps.add_parser("train", help="train and choose the bars, without touching the closed people")
    evaluate = steps.add_parser("evaluate", help="measure on the practice people")
    evaluate.add_argument("--open-test", action="store_true", help="measure on the closed people")
    steps.add_parser("parity", help="write hands and answers, to compare with the page")
    steps.add_parser("conductors", help="prepare the real conductors for the bench")
    args = parser.parse_args()
    CACHE.mkdir(parents=True, exist_ok=True)

    if args.step == "conductors":
        from hands.conductors import prepare

        print(prepare(RAW / "conductors" / "repo.zip", CACHE / "conductors.json"))
        return

    from hands import data, model

    if args.step == "fetch":
        data.fetch(RAW / "hagrid" / "annotations.zip")
    elif args.step == "extract":
        for split in data.SPLITS:
            out = CACHE / f"hagrid_{split}.npz"
            print(split, data.extract(RAW / "hagrid" / "annotations.zip", split, out))
    elif args.step == "train":
        from hands.evaluate import FIST, OPEN_HAND, report, threshold

        points, kind, _, _ = data.load(CACHE, "train", 400_000)
        net = model.train(points, kind)
        points, kind, names, people = data.load(CACHE, "val")
        chance = model.predict(net, points)
        net["fist_at"] = round(threshold(chance[:, FIST], kind == FIST, 0.0005), 4)
        net["open_at"] = round(threshold(chance[:, OPEN_HAND], kind == OPEN_HAND, 0.005), 4)
        bars = {k: net[k] for k in ("fist_at", "open_at")}
        model.save({k: v for k, v in net.items() if k not in bars}, bars, MODEL)
        print(json.dumps(report(model.read(MODEL), points, kind, names, people), indent=1))
    elif args.step == "evaluate":
        from hands.evaluate import best_rule, report

        split = "test" if args.open_test else "val"
        hands = data.load(CACHE, split)
        new = data.strangers(CACHE, hands[3], *(("train", "val") if args.open_test else ("train",)))
        practice = data.load(CACHE, "val") if args.open_test else hands
        rule = best_rule(practice[0], practice[1], 0.0005)
        chosen = (part[new] for part in hands)
        result = {"split": split, **report(model.read(MODEL), *chosen, rule=rule)}
        text = json.dumps(result, indent=1)
        if args.open_test:
            RESULTS.mkdir(parents=True, exist_ok=True)
            (RESULTS / "hands.json").write_text(text + "\n", "utf8")
        print(text)
    elif args.step == "parity":
        points, *_ = data.load(CACHE, "val", 60)
        chance = model.predict(model.read(MODEL), points)
        body = {"hands": points.round(5).tolist(), "chance": chance.round(6).tolist()}
        out = ROOT / "web" / "tests" / "hand-shape.fixture.json"
        out.write_text(json.dumps(body, separators=(",", ":")) + "\n", "utf8")
        print(out.name)


if __name__ == "__main__":
    sys.exit(main())
