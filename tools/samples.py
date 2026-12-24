# /// script
# requires-python = ">=3.12"
# dependencies = ["numpy>=2", "scipy>=1.14"]
# ///
"""Prepares the orchestra: few files, that start at once and can sound for as long as a hand holds them.

    uv run tools/samples.py data/raw/vsco

The recordings are VSCO 2 Community Edition, by Versilian Studios (CC0):
https://github.com/sgossner/VSCO-2-CE
"""

import json
import re
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from scipy.signal import fftconvolve

RATE = 48000
ROOT = Path(__file__).parent.parent
OUT = ROOT / "web/public/samples"
PC = {"C": 0, "C#": 1, "D": 2, "D#": 3, "E": 4, "F": 5, "F#": 6, "G": 7, "G#": 8, "A": 9, "A#": 10, "B": 11}

# instrument: part of the file name, soft layer, loud layer
FILES = {
    "violin": ("Strings_Violin_Section_susVib_", "v1", "v2"),
    "viola": ("Strings_Viola_Section_susvib_", "v1", "v2"),
    "cello": ("Strings_Cello_Section_susvib_", "v1", "v3"),
    "bass": ("Strings_Solo_Contrabass_SusVib_", "v1", "v3"),
    "flute": ("Woodwinds_Flute_susvib_", "v1", "v1"),
    "oboe": ("Woodwinds_Oboe_Vib_", "v1", "v3"),
    "bassoon": ("Woodwinds_Bassoon_sus_", "v1", "v2"),
    "horn": ("Brass_F_Horn_sus_", "v1", "v3"),
    "trumpet": ("Brass_Trumpet_sus_", "v1", "v3"),
}
TIMPANI = "Percussion_Timpani_Timpani{}_Hit_{}_rr1_Sum.wav"


def load(path: Path) -> np.ndarray:
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"],
        capture_output=True, check=True,
    ).stdout
    return np.frombuffer(raw, "f4").astype("f8")


def level(x: np.ndarray, seconds: float = 0.02) -> np.ndarray:
    n = int(seconds * RATE)
    return np.sqrt(np.maximum(fftconvolve(x**2, np.ones(n) / n, "same"), 0))


def pitch(x: np.ndarray, near: float) -> float:
    """Semitones between the note that sounds and the one the name promises."""
    piece = x[int(0.8 * RATE) : int(0.8 * RATE) + 32768] * np.hanning(32768)
    power = np.abs(np.fft.rfft(piece, 1 << 18)) ** 2
    hertz = 440 * 2 ** ((near - 69) / 12)
    steps = np.arange(-14, 14.01, 0.02)
    bins = lambda f: np.clip((f * (1 << 18) / RATE).astype(int), 0, len(power) - 1)  # noqa: E731
    found = sum(np.log(power[bins(hertz * 2 ** (steps / 12) * k)] + 1e-9) / k for k in (1, 2, 3, 4, 5))
    close = np.abs(steps) < 0.7
    return float(steps[close][found[close].argmax()])


def speaks(x: np.ndarray, body: float) -> float:
    """Seconds until the ear says "now": when the attack reaches half of the loudness of the note."""
    return round(float(np.argmax(level(x, 0.005) > body / 2)) / RATE, 3)


def loop(x: np.ndarray) -> tuple[np.ndarray, float, float]:
    """A stretch that can repeat without being noticed: same phase at both ends, and a crossfade."""
    fade = int(0.18 * RATE)
    first = int(0.9 * RATE)
    last = min(len(x) - int(0.4 * RATE), int(3.3 * RATE))
    start = first + fade
    probe = x[start : start + fade]
    lo = max(start + int(0.9 * RATE), last - int(0.7 * RATE))
    zone = x[lo : last + fade]
    energy = np.sqrt(np.maximum(fftconvolve(zone**2, np.ones(fade), "valid"), 1e-12))
    match = fftconvolve(zone, probe[::-1], "valid") / energy
    end = lo + int(match.argmax())
    ramp = np.sin(np.linspace(0, np.pi / 2, fade)) ** 2
    y = x[:end].copy()
    # Before the end, slide into what comes before the start.
    y[end - fade : end] = x[end - fade : end] * (1 - ramp) + x[start - fade : start] * ramp
    return y, start / RATE, end / RATE


def prepare(path: Path, looped: bool, midi: int) -> tuple[np.ndarray, dict]:
    x = load(path)
    env = level(x)
    body = float(np.median(env[int(0.5 * RATE) : int(2.5 * RATE)])) if looped else float(env.max())
    half = int(np.argmax(env > body * 0.5))
    begin = max(0, half - int((0.055 if looped else 0.004) * RATE))
    x = x[begin:] / body * (0.11 if looped else 0.5)
    n = int(0.012 * RATE if looped else 0.002 * RATE)
    x[:n] *= np.linspace(0, 1, n)
    if not looped:
        x = x[: int(2.6 * RATE)].copy()
        x[-int(0.5 * RATE) :] *= np.linspace(1, 0, int(0.5 * RATE)) ** 2
        return x, {"tune": {45: 1.84, 50: -0.51}[midi], "speaks": speaks(x, 0.5)}
    y, start, end = loop(x)
    # A little more after the loop, so that a decoder that adds or eats a few samples does no harm.
    y = np.concatenate([y, y[int(start * RATE) : int(start * RATE) + int(0.05 * RATE)]])
    tune = pitch(y, midi) if len(y) > 0.8 * RATE + 32768 else 0.0
    return y, {"loop": [round(start, 5), round(end, 5)], "tune": round(tune, 2), "speaks": speaks(y, 0.11)}


def save(x: np.ndarray, name: str) -> int:
    peak = np.abs(x).max()
    if peak > 0.98:
        x = np.tanh(x / 0.98) * 0.98
    out = OUT / f"{name}.webm"
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-",
         "-c:a", "libopus", "-b:a", "72k", "-map_metadata", "-1", "-fflags", "+bitexact", str(out)],
        input=x.astype("f4").tobytes(), check=True,
    )
    return out.stat().st_size


def choose(needed: list[int], have: list[int], reach: int = 2) -> list[int]:
    """The fewest recordings such that no note moves more than `reach` semitones, when possible."""
    chosen, left = [], sorted(needed)
    while left:
        near = {h: [n for n in left if abs(n - h) <= reach] for h in have if h not in chosen}
        best = max(near, key=lambda h: (len(near[h]), -abs(h - left[0])), default=None)
        if best is None or not near[best]:
            closest = min(have, key=lambda h: abs(h - left[0]))
            if closest not in chosen:
                chosen.append(closest)
            left.pop(0)
            continue
        chosen.append(best)
        left = [n for n in left if n not in near[best]]
    return sorted(chosen)


def main() -> None:
    raw = Path(sys.argv[1])
    OUT.mkdir(parents=True, exist_ok=True)
    score = json.loads((ROOT / "web/src/score/ode.json").read_text("utf8"))
    needed = {i["id"]: sorted({n[2] for n in i["written"] + i["early"]}) for s in score["sections"] for i in s["instruments"]}
    names = [p.name for p in raw.iterdir()]
    jobs = []
    for instrument, (prefix, soft, loud) in FILES.items():
        table = {}
        for name in names:
            found = re.match(re.escape(prefix) + r"(?:[A-Za-z0-9]+_)*?([A-G]s?)(\d)_(v\d)(?:_|\.)", name)
            if found:
                key, octave, layer = found.groups()
                table.setdefault(12 * (int(octave) + 2) + PC[key.replace("s", "#")], {}).setdefault(layer, name)
        have = [m for m, layers in table.items() if soft in layers]
        for midi in choose(needed[instrument], have):
            for which, layer in (("p", soft), ("f", loud)):
                if which == "p" or (soft != loud and loud in table[midi]):
                    jobs.append((instrument, midi, which, raw / table[midi][layer], True))
    # The drums are not named by pitch. Their main mode was read from the spectrum: 122.3 and 142.6 Hz.
    for number, midi in ((2, 45), (3, 50)):
        for which, layer in (("p", "v1"), ("f", "v3")):
            jobs.append(("timpani", midi, which, raw / TIMPANI.format(number, layer), False))

    def work(job):
        instrument, midi, which, path, looped = job
        x, extra = prepare(path, looped, midi)
        name = f"{instrument}-{midi}{which}"
        return instrument, midi, which, save(x, name), extra

    bank: dict = {}
    total = 0
    with ThreadPoolExecutor(4) as pool:
        for instrument, midi, which, size, extra in pool.map(work, jobs):
            bank.setdefault(instrument, []).append({"midi": midi, "layer": which, **extra})
            total += size
    (ROOT / "web/src/audio/bank.json").write_text(json.dumps(bank, separators=(",", ":")) + "\n", "utf8", newline="\n")
    for name, rows in bank.items():
        print(name, len(rows), sorted({r["midi"] for r in rows}), "tune", [r.get("tune") for r in rows])
    print(f"{len(jobs)} files, {total / 1e6:.2f} MB")


if __name__ == "__main__":
    main()
