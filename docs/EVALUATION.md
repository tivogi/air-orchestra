# Evaluation

Every figure here comes from `docs/evaluation/*.json`, written by the evaluation programs, through `npm run report`. CI fails if the tables and those files disagree. The [protocol](EVALUATION-PROTOCOL.md) was committed before the closed data was opened, and the closed data was opened once.

## The question

A conductor does not press buttons. They promise a beat before it arrives, change their mind, wait, and stop. So the test is not "does something sound when the hand moves", but "does the orchestra play the beats this person conducted, no more and no fewer, at the moment they meant".

## 1. Exactly the beats that were conducted

Simulated conductors with a known truth: a published model of conducting movement, plus uneven beats, tremor, blur, camera noise and lost pictures. Two other players hear the same hands. One measures the tempo and runs on by itself. The other answers each stroke when it sees it, which is what most demos do.

<!-- figures: scenes -->

| Scene | Exactly the beats conducted | Median error | 90% within | First note | Runs on by itself | Answers each stroke |
| --- | --- | --- | --- | --- | --- | --- |
| Steady | 99.8% (98.6–100.0) | 10 ms | 31 ms | 36 ms | 5.5% | 0.0% |
| Breathing with the phrase | 99.8% (98.6–100.0) | 12 ms | 50 ms | 33 ms | 4.3% | 0.0% |
| Slowing down | 100.0% (99.0–100.0) | 9 ms | 36 ms | 37 ms | 21.7% | 0.0% |
| Speeding up | 100.0% (99.0–100.0) | 18 ms | 64 ms | 28 ms | 6.5% | 0.0% |
| A sudden new tempo | 99.3% (97.8–99.7) | 11 ms | 56 ms | 25 ms | 13.5% | 0.0% |
| A hold in the middle | 99.8% (98.6–100.0) | 10 ms | 31 ms | 31 ms | 4.0% | 0.0% |
| Suddenly very soft | 98.5% (96.8–99.3) | 13 ms | 81 ms | 29 ms | 10.5% | 0.0% |

<!-- end -->

The error is the distance between the note and the beat of the hand, after removing the intended delay. The last two columns are the share of exact performances of the other players. They are simple on purpose: they show that the scenes are not easy, not that this is better than the systems in the literature.

A sound comes out only if the hand falls. In 60 simulated minutes of hands that rest, scratch and wave, nothing played. The volume heard follows the size of the stroke with a rank correlation of 0.98.

## 2. Bad cameras

<!-- figures: webcams -->

| Camera | Exactly the beats conducted | Median error | 90% within |
| --- | --- | --- | --- |
| 60 pictures per second | 100.0% (97.5–100.0) | 12 ms | 47 ms |
| 30 pictures per second | 100.0% (97.5–100.0) | 13 ms | 50 ms |
| 15 pictures per second | 90.7% (84.9–94.4) | 21 ms | 89 ms |
| Twice the noise | 90.0% (84.2–93.8) | 21 ms | 230 ms |
| One picture in ten lost | 99.3% (96.3–99.9) | 14 ms | 65 ms |

<!-- end -->

At 15 pictures per second one performance in ten gains or loses a beat. That is the honest limit of a slow webcam in a dark room.

## 3. Real conductors

Skeletons of the Conductor Motion Dataset. Settings were chosen with Abbado, Bernstein and Dudamel. Haitink and Mehta stayed closed until the end.

<!-- figures: conductors -->

| Player | Strokes with a note | Notes on a stroke | Median distance | 90% within |
| --- | --- | --- | --- | --- |
| Ours, 150 ms ahead | 80.0% (77.7–82.1) | 65.6% (63.2–67.9) | 18 ms | 73 ms |
| Ours, 50 ms ahead | 58.8% (56.1–61.5) | 46.0% (43.6–48.4) | 71 ms | 108 ms |
| Runs on by itself | 18.6% (16.5–20.8) | 27.1% (24.3–30.2) | 57 ms | 103 ms |
| Answers each stroke | 81.6% (79.4–83.6) | 38.8% (37.0–40.7) | 33 ms | 78 ms |
| Ours, Haitink only | 78.8% (75.8–81.6) | 63.9% (60.8–66.9) | 23 ms | 75 ms |
| Ours, Mehta only | 81.6% (78.0–84.6) | 68.1% (64.4–71.6) | 14 ms | 70 ms |

<!-- end -->

**What this found.** With the same program, following Haitink and Mehta goes from 59% to 80% of their strokes by changing one number: how far ahead of the music the hand is expected to be. Professional conductors move 152 ± 17 ms ahead of the beat and other people 52 ± 26 ms ([Lee, Wolf and Borchers, 2005](https://doi.org/10.1145/1054972.1055073)). Those 100 ms are time to think. With them, the program can wait and see the stroke fall. Without them, it has to guess.

**How to read it.** There are no beats marked by musicians here. A "stroke" is where the hand lands according to a filter that sees the whole recording, and conductors also subdivide, breathe and shape phrases with their hands. That is why "notes on a stroke" is lower: some notes fall on beats the hand did not mark. The player that answers everything touches as many strokes, by playing 72% more notes, most of them on nothing.

## 4. The fist

A small network of 16 hidden units, 6 KB, that reads the 21 points of the hand. Trained and tuned on other people.

<!-- figures: hands -->

|  | ROC-AUC | PR-AUC | Caught | False alarms per 1,000 |
| --- | --- | --- | --- | --- |
| Fist | 0.9987 | 0.9889 | 97.4% | 0.489 |
| Open hand | 0.9996 | 0.9971 | 99.6% | 5.161 |
| Fist, with the usual rule | 0.9528 | 0.1922 |  |  |
| Fist, points shaken by 2% of the hand | 0.9986 |  | 97.0% | 0.545 |
| Fist, points shaken by 5% of the hand | 0.9977 |  | 90.8% | 1.519 |
| Fist, points shaken by 10% of the hand | 0.9802 |  | 67.2% | 6.788 |

<!-- end -->

The usual rule compares fingertips and knuckles. It orders hands well (0.953) but, as fists are rare, most of its alarms would be false: its PR-AUC is 0.19. The gesture most often taken for a fist is pointing at the camera, at about 1 in 100.

**A correction.** HaGRIDv2 says that people do not repeat between its splits, and two do: 12 of the 201,131 test hands belonged to people seen in training. A test written afterwards found it. They were taken out and the figures computed again, without touching the classifier. The rows of the fist and the open hand stayed the same in every digit shown here. The shaken rows moved by up to 0.1 false alarms per 1,000, because the tremor is random.

These points come from photographs, found by the same detector the page uses. Video is blurrier, which is what the shaken rows imitate. On top of this, a fist must last 0.12 seconds to count.

## 5. In a real browser

`npm run e2e` opens the built page in Chromium with a filmed hand in place of the camera, beating 100 per minute with a pause. On a Radeon RX 580, the page shows 100 per minute, waits in the pause, and takes 30 ms from the picture to the answer. That number is from one computer, and it does not include the camera's own delay, which the browser does not report.

## What is not proven

- **Nobody measured whether it feels good.** That needs people, and it is the test that matters most.
- The simulator and the program both place the beat at the lowest point of the stroke. Finding it is a weak claim. Starting with one upbeat, waiting, holding and starting again are the strong ones.
- One piece, in 4/4, with a clear pulse.

## Repeat it

```
cd web
npm ci
npm run bench                    # simulated conductors, new performances
npm run report -- --check        # the documents match the results
cd ../training
uv run hands fetch               # HaGRIDv2 points, 719 MB
uv run hands extract
uv run hands evaluate            # validation people
```
