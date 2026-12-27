# What is not mine

The code, the texts and the design of this repository are under the [LICENSE](LICENSE). This page lists what comes from others, each with its own licence.

| What | From | Licence |
|---|---|---|
| Score | Beethoven, Symphony No. 9. [OpenScore](https://github.com/MarkGotham/Hauptstimme) transcription | CC0 |
| Instruments | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), by Versilian Studios | CC0 |
| Hand points | [MediaPipe](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), by Google. Downloaded when building | Apache 2.0 |
| Hands to train the fist | [HaGRIDv2](https://github.com/hukenovs/hagrid) | A variant of CC BY-SA 4.0 |
| Conductors, only to measure | [Conductor Motion Dataset](https://github.com/MALerLab/conductor-motion-dataset). Not included | CC BY-NC 4.0 |
| Music symbols | Selected from [Bravura](https://github.com/steinbergmedia/bravura), by Steinberg | OFL 1.1 |
| Type | Old Standard TT and Alegreya Sans | OFL 1.1 |
| First sketch, in `design/vendor` | [ola](https://github.com/franciscop/ola) | MIT |
| Guidance for agents, in `.claude/skills` | [ECC](https://github.com/affaan-m/ECC), by Affaan Mustafa | MIT, in `.claude/ECC-LICENSE` |

**Two files derive from HaGRIDv2 and keep [its licence](https://github.com/hukenovs/hagrid/blob/master/license/en_us.pdf)**, not the one of this repository: `web/src/gestures/hand-shape.json` and `web/tests/hand-shape.fixture.json`. The score and the recordings are in the public domain, and stay there. The whole list, with what was changed in each thing, is in [docs/CREDITS.md](docs/CREDITS.md).

Building the page writes `licenses.txt` next to it, with the full licence of each library and typeface that it carries. The libraries of Python are not included: `uv` downloads them, each with its licence.
