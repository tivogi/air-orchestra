# /// script
# requires-python = ">=3.12"
# dependencies = ["fonttools[woff]>=4.55"]
# ///
"""Takes the 17 signs that the page draws out of Bravura, 6 KB instead of 320.

    uv run tools/signs.py Bravura.woff2

Bravura is by Steinberg (https://github.com/steinbergmedia/bravura), under the
SIL Open Font License. The licence reserves its name for the original files, so
this selection is called Air Orchestra Signs.
"""

import sys
from pathlib import Path

from fontTools import subset
from fontTools.ttLib import TTFont

OUT = Path(__file__).parent.parent / "web/public/fonts/signs.woff2"
NAME = "Air Orchestra Signs"
SIGNS = [
    0xE050, 0xE08A, 0xE262,  # clef, common time, sharp
    0xE0A3, 0xE0A4, 0xE240, 0xE1E7,  # heads, flag, dot
    0xE1D3, 0xE1D5,  # half and quarter notes of the metronome marking
    0xE4C0, 0xE4D1,  # fermata, caesura
    0xE520, 0xE522, 0xE52B, 0xE52C, 0xE52D, 0xE52F,  # from pianissimo to fortissimo
]  # fmt: skip


def main() -> None:
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = []
    options.name_IDs = [0, 1, 2, 3, 4, 5, 6, 13, 14]
    options.notdef_outline = True
    font = subset.load_font(sys.argv[1], options)
    chosen = subset.Subsetter(options)
    chosen.populate(unicodes=SIGNS)
    chosen.subset(font)
    for record in font["name"].names:
        if record.nameID in (1, 3, 4):
            record.string = NAME
        if record.nameID == 6:
            record.string = NAME.replace(" ", "")
    if "CFF " in font:
        outlines = font["CFF "].cff
        outlines.fontNames = [NAME.replace(" ", "")]
        for key in ("FullName", "FamilyName"):
            if hasattr(outlines.topDictIndex[0], key):
                setattr(outlines.topDictIndex[0], key, NAME)
    subset.save_font(font, OUT, options)
    print(len(TTFont(OUT).getBestCmap()), "signs,", OUT.stat().st_size, "bytes")


if __name__ == "__main__":
    main()
