# Credits, licences and related work

## In the page

| What | From | Licence |
|---|---|---|
| Score | Beethoven, Symphony No. 9, fourth movement, 1824. OpenScore transcription, published by [Hauptstimme](https://github.com/MarkGotham/Hauptstimme) | CC0 |
| Instruments | [VSCO 2 Community Edition](https://github.com/sgossner/VSCO-2-CE), by Versilian Studios | CC0 |
| Hand points | [MediaPipe Hand Landmarker](https://ai.google.dev/edge/mediapipe/solutions/vision/hand_landmarker), by Google | Apache 2.0 |
| Music symbols | 17 signs of [Bravura](https://github.com/steinbergmedia/bravura), by Steinberg. The licence reserves its name, so the selection is called Air Orchestra Signs (`tools/signs.py`) | OFL |
| Type | Old Standard TT, by Alexey Kryukov, and Alegreya Sans, by Juan Pablo del Peral | OFL |

**What is not Beethoven's.** The theme appears four times in the movement, each with more of the orchestra. Here the first three are cut to 8 bars each. The contrabassoon, 81 notes that double the basses, is missing. The library has no recordings of the French horn between C4 and D5, so half of the notes of the horns come from a recording 4 to 7 semitones away and sound a little darker or brighter than a real one. No other instrument moves more than 3.

The hall and the applause are synthesised by the page. The instruments, the gloves and the staff are drawn by code in `web/src/stage`.

## In the evaluation

| What | From | Licence |
|---|---|---|
| Hands of 4,105 people never seen in training | [HaGRIDv2](https://github.com/hukenovs/hagrid) | A variant of CC BY-SA 4.0 |
| Skeletons of five conductors | [Conductor Motion Dataset](https://github.com/MALerLab/conductor-motion-dataset), by Jiyun Kim and Dasaem Jeong | Data CC BY-NC 4.0, code MIT |
| Photo of a hand for the browser test | MediaPipe's public test files | Downloaded by the test, not stored here |

The data itself is not in this repository. Two small files come from HaGRIDv2 and keep its licence: the weights in `web/src/gestures/hand-shape.json` and the 60 test hands in `web/tests/hand-shape.fixture.json`. HaGRIDv2 also carries an estimated age, gender and race of each person. This project never reads them.

## Related work

- Lee, Wolf and Borchers, [Improving orchestral conducting systems in public spaces](https://doi.org/10.1145/1054972.1055073), CHI 2005. How far ahead of the music people move, with and without training, when they follow a recording. The most useful number in this project.
- Borchers and others, [Personal Orchestra](https://doi.org/10.1007/s00530-003-0119-y), 2004. Visitors conduct a recording of the Vienna Philharmonic in a museum, stretched in time.
- Mermerci and others, [Real-Time Control of a Virtual Orchestra by Recognition of Conducting Gestures](https://arxiv.org/abs/2604.27957), 2026. A recurrent network trained on conductors, in a dome.
- Verhoeff, [A Minimal Mathematical Model for Conducting Patterns](https://arxiv.org/abs/2604.10356), 2026. The movement of our simulated conductors.
- [Semi-Conductor](https://experiments.withgoogle.com/semi-conductor), Google Creative Lab, 2018, no longer active. The closest relative: conducting in the browser with a webcam, moving the arms to change tempo, volume and instruments.

What this one adds is the promise that can be taken back, so that notes arrive early and the orchestra still waits, and an evaluation that anybody can repeat.
