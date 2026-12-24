# /// script
# requires-python = ">=3.12"
# ///
"""Takes the Ode to Joy from a full score of Beethoven's Ninth and writes web/src/score/ode.json.

    uv run tools/score.py data/raw/score/op125_4.mxl

The score is the CC0 transcription of the OpenScore project, as published by
https://github.com/MarkGotham/Hauptstimme. Beethoven presents the 24 bars of the
theme four times, each with more of the orchestra. This cut plays the theme once
while the orchestra grows, 8 bars of each of the first three, and then the
fourth, all 24 bars. Every bar is his: nothing is added or rewritten. The
clarinets and the trombones are missing because they rest in these pages, and
the contrabassoon, which doubles the basses, because there is no recording of it.
"""

import json
import sys
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path

START = (93, 117, 141, 165)  # first bar of each presentation, as numbered in the file
PLAN = [(0, b) for b in range(8)] + [(1, b) for b in range(8, 16)] + [(2, b) for b in range(16, 24)]
PLAN += [(3, b) for b in range(24)]
BAR = 4

# section, first bar it plays in the plan, where to look for its part if it is called before that
SECTIONS = {
    "low": (0, None, {"viola": ["Viola"], "cello": ["Violoncello"], "bass": ["Contrabass"]}),
    "violins": (16, 2, {"violin": ["Violin 1", "Violin 2"]}),
    "winds": (8, 3, {
        "flute": ["Flute 1", "Flute 2"],
        "oboe": ["Oboe 1", "Oboe 2"],
        "bassoon": ["Bassoon 1", "Bassoon 2"],
    }),
    "brass": (24, 3, {"horn": ["D Horn 1", "D Horn 2"], "trumpet": ["D Trumpet 1", "D Trumpet 2"]}),
    "drums": (24, 3, {"timpani": ["D, A Timpani"]}),
}
STEP = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def read(path: Path) -> dict[str, dict[int, list]]:
    """Part name -> bar -> [beat, length, midi, tied from before, tied to the next]."""
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if n.endswith(".xml") and "META" not in n)
        root = ET.fromstring(z.read(name))
    names = {p.get("id"): p.findtext("part-name") for p in root.find("part-list").iter("score-part")}
    parts = {}
    for part in root.findall("part"):
        bars, shift, divisions = {}, 0, 1
        for bar in part.findall("measure"):
            now = chord = 0.0
            notes = []
            for item in bar:
                if item.tag == "attributes":
                    divisions = int(item.findtext("divisions") or divisions)
                    if item.find("transpose") is not None:
                        shift = int(item.findtext("transpose/chromatic") or 0)
                        shift += 12 * int(item.findtext("transpose/octave-change") or 0)
                elif item.tag in ("backup", "forward"):
                    now += (1 if item.tag == "forward" else -1) * int(item.findtext("duration")) / divisions
                elif item.tag == "note" and item.find("grace") is None:
                    length = int(item.findtext("duration")) / divisions
                    at = chord if item.find("chord") is not None else now
                    pitch = item.find("pitch")
                    if pitch is not None:
                        midi = 12 * (int(pitch.findtext("octave")) + 1) + STEP[pitch.findtext("step")]
                        midi += int(pitch.findtext("alter") or 0) + shift
                        ties = {t.get("type") for t in item.findall("tie")}
                        notes.append([at, length, midi, "stop" in ties, "start" in ties])
                    if item.find("chord") is None:
                        chord, now = now, now + length
            if bar.get("number").isdigit():
                bars[int(bar.get("number"))] = notes
        parts[names[part.get("id")]] = bars
    return parts


def line(bars: dict[int, list], plan: list, first: int = 0) -> list:
    """Notes over the whole piece. Tied notes become one, but only if both bars really follow each other."""
    out, open_ties, before = [], {}, None
    for index, source in enumerate(plan):
        if source is None:
            open_ties, before = {}, None
            continue
        number = START[source[0]] + source[1]
        follows = before is not None and number == before + 1
        for at, length, midi, stop, start in bars.get(number, []):
            if stop and follows and midi in open_ties:
                out[open_ties[midi]][1] += length
            else:
                out.append([(first + index) * BAR + at, length, midi])
                open_ties[midi] = len(out) - 1
            if not start:
                open_ties.pop(midi, None)
        before = number
    return out


def finish(notes: list, end: int) -> list:
    """The original runs into the next passage. Here the last chord stays, and the hand ends it."""
    kept = [n for n in notes if n[0] <= end - 2]
    for n in kept:
        if n[0] == end - 2:
            n[1] = 2
    return kept


def tidy(notes: list) -> list:
    return [[round(a, 3), round(b, 3), m] for a, b, m in sorted(notes)]


def main() -> None:
    parts = read(Path(sys.argv[1]))
    end = len(PLAN) * BAR
    sections = []
    for name, (entry, early_from, instruments) in SECTIONS.items():
        rows = []
        for instrument, players in instruments.items():
            written = [n for p in players for n in line(parts[p], PLAN)]
            early = []
            if early_from is not None:
                plan = [(early_from, b) if i < 24 and PLAN[i][0] < early_from else None for i, (_, b) in enumerate(PLAN)]
                early = [n for p in players for n in line(parts[p], plan)]
            unique = lambda notes: [list(n) for n in {tuple(n) for n in notes}]  # noqa: E731
            rows.append({"id": instrument, "written": tidy(finish(unique(written), end)), "early": tidy(unique(early))})
        sections.append({"id": name, "entry": entry * BAR, "instruments": rows})
    tune = []
    for index, (which, bar) in enumerate(PLAN):
        voice, octave = [("Violoncello", 12), ("Viola", 0), ("Violin 1", -12), ("Oboe 1", -12)][which]
        for at, length, midi, stop, start in parts[voice][START[which] + bar]:
            tune.append([index * BAR + at, length, midi + octave, int(start)])
    tune = finish(tune, end)
    score = {"beats": end, "sections": sections, "tune": tune}
    out = Path(__file__).parent.parent / "web/src/score/ode.json"
    out.write_text(json.dumps(score, separators=(",", ":")) + "\n", "utf8", newline="\n")
    for s in sections:
        for i in s["instruments"]:
            pitches = sorted({n[2] for n in i["written"] + i["early"]})
            print(f"{s['id']:8} {i['id']:9} written {len(i['written']):3} early {len(i['early']):3} pitches {pitches}")
    print("tune", len(tune), tune[:8], tune[-6:], out.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
