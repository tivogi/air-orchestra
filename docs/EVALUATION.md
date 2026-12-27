# Evaluation

Every figure in the tables comes from `docs/evaluation/*.json`, written by the evaluation programs, through `npm run report`. CI fails if the tables and those files disagree. The [protocol](EVALUATION-PROTOCOL.md) says what was decided before looking, and what changed afterwards.

## The question

A conductor does not press buttons. They promise a beat before it arrives, change their mind, wait, and stop. So the test is not "does something sound when the hand moves", but "does the orchestra play the beats this person conducted, no more and no fewer, and how long after the hand".

Three players hear the same hands:

- **Ours**, which foresees the landing and prepares the notes for it.
- **Answers each landing.** It uses our own detector and plays as soon as it has seen the hand land. It is the best simple player we could write.
- **Runs on.** It measures the tempo and keeps going by itself.

## 1. The beats that were conducted, and when

Simulated conductors with a known truth: a published model of conducting movement, plus uneven beats, tremor, blur, camera noise and lost pictures. Between the movement and the sound there are 160 ms, what a computer with a webcam usually needs. The times are medians, with the 10th and 90th percentiles.

<!-- figures: scenes -->

| Scene | Exact count | Note after the hand | First note | Answers: exact | Answers: note after | Runs on: exact |
| --- | --- | --- | --- | --- | --- | --- |
| Steady | 99.8% (98.6–100.0) | 127 ms (116–140) | 140 ms | 100.0% (99.0–100.0) | 217 ms (198–245) | 15.5% |
| Breathing with the phrase | 98.5% (96.8–99.3) | 129 ms (114–149) | 142 ms | 99.5% (98.2–99.9) | 218 ms (199–245) | 8.5% |
| Slowing down | 100.0% (99.0–100.0) | 126 ms (113–140) | 143 ms | 100.0% (99.0–100.0) | 219 ms (200–247) | 23.7% |
| Speeding up | 100.0% (99.0–100.0) | 133 ms (117–163) | 139 ms | 100.0% (99.0–100.0) | 221 ms (201–250) | 17.0% |
| A sudden new tempo | 99.8% (98.6–100.0) | 128 ms (115–150) | 140 ms | 99.8% (98.6–100.0) | 220 ms (199–250) | 20.3% |
| A hold in the middle | 100.0% (99.0–100.0) | 127 ms (115–140) | 141 ms | 99.8% (98.6–100.0) | 220 ms (200–305) | 1.8% |
| Suddenly very soft | 99.0% (97.5–99.6) | 129 ms (115–154) | 141 ms | 97.3% (95.1–98.5) | 236 ms (201–279) | 17.7% |

<!-- end -->

**The count is a tie.** Seeing the landing is enough to count beats. What foreseeing gives is 80 to 90 ms, at any speed of computer:

<!-- figures: delays -->

| From the movement to the sound | Ours: note after the hand | Ours: exact count | Answers: note after | Answers: exact count |
| --- | --- | --- | --- | --- |
| 80 ms | 63 ms (46–97) | 98.0% (94.3–99.3) | 140 ms (120–166) | 99.3% (96.3–99.9) |
| 120 ms | 89 ms (74–112) | 96.7% (92.4–98.6) | 180 ms (160–206) | 99.3% (96.3–99.9) |
| 160 ms | 129 ms (114–152) | 96.0% (91.5–98.2) | 220 ms (200–246) | 99.3% (96.3–99.9) |
| 200 ms | 169 ms (154–192) | 96.0% (91.5–98.2) | 260 ms (240–286) | 99.3% (96.3–99.9) |
| 240 ms | 209 ms (194–232) | 96.0% (91.5–98.2) | 300 ms (280–326) | 99.3% (96.3–99.9) |

<!-- end -->

The simulator and the program place the beat at the same point, the lowest of the stroke, and the settings were chosen with other performances of the same simulator. So this shows that the design works as intended. It does not show that people move like the simulator.

The volume follows the size of the strokes with a rank correlation of 0.95, and a gesture that does not change size does not drift: after 192 equal strokes the volume moved 0.2 dB at most.

## 2. Waiting

A hand that stops, stops the music: in 800 simulated holds nothing sounded. Conductors also sustain a chord by moving, so 400 more holds have a hand that draws small circles, and 87% of them stay silent until the next beat. A player that runs on plays four notes in each.

If the hand leaves the picture, the orchestra trusts it for two seconds and then waits. In that time it plays a median of 4 notes, and 6 at most. **So "no fall, no note" is the rule for a hand that can be seen, and not for one that cannot.**

## 3. Hands that are not conducting

Before the music starts, people wave, scratch their heads and touch their glasses.

<!-- figures: idle -->

| Movement | Performances with no note | Most notes heard |
| --- | --- | --- |
| Resting | 100.0% | 0 |
| Waving | 0.0% | 1 |
| Scratching their head | 0.0% | 1 |
| Adjusting their glasses | 0.0% | 2 |

<!-- end -->

One rise and one fall are an upbeat, and there is nothing else to tell them apart. What the program guarantees is that after that note it waits.

## 4. Bad cameras

<!-- figures: webcams -->

| Camera | Exact count | Note after the hand |
| --- | --- | --- |
| 60 pictures per second | 100.0% (97.5–100.0) | 131 ms (116–147) |
| 30 pictures per second | 99.3% (96.3–99.9) | 129 ms (114–149) |
| 15 pictures per second | 92.0% (86.5–95.4) | 124 ms (102–181) |
| Twice the noise | 96.0% (91.5–98.2) | 132 ms (110–173) |
| One picture in ten lost | 96.7% (92.4–98.6) | 130 ms (111–158) |

<!-- end -->

At 15 pictures per second about one performance in ten gains or loses a beat. That is the honest limit of a slow webcam in a dark room.

## 5. Professional conductors

27 minutes of skeletons of Haitink and Mehta, from the Conductor Motion Dataset. Settings were chosen with Abbado, Bernstein and Dudamel. F1 joins two questions: how many landings got a note, and how many notes fell on a landing. "There" means within 120 ms of the delay that each player usually keeps, so nobody is punished for being late by a constant amount. The column "by chance" moves the same notes to random places of the same recording.

<!-- figures: conductors -->

| Player | Agreement (F1) within 120 ms | Landings with a note | Notes on a landing | By chance | F1 within 70 ms | Note after the hand |
| --- | --- | --- | --- | --- | --- | --- |
| Ours, `?lead=conductor` | 0.76 (0.71–0.79) | 82.4% | 69.7% | 0.23 | 0.67 | 218 ms |
| Ours, as a visitor | 0.56 (0.52–0.60) | 61.6% | 51.4% | 0.23 | 0.26 | 141 ms |
| Answers each landing | 0.78 (0.75–0.81) | 89.0% | 69.9% | 0.23 | 0.74 | 240 ms |
| Runs on by itself | 0.44 (0.40–0.49) | 45.4% | 43.4% | 0.21 | 0.30 | 111 ms |

<!-- end -->

**What this found.** Foreseeing does not work with professionals. Their strokes are small and full of movements that are not beats, and a prediction that has to be made early is often wrong. That is why the setting for conductors is different: it waits for the landing. With it, ours agrees almost as much as the player that answers, 0.76 against 0.78, and sounds a little earlier.

It makes sense for them because trained conductors expect the sound later: 152 ± 17 ms after the hand, and other people 52 ± 26 ms ([Lee, Wolf and Borchers, 2005](https://doi.org/10.1145/1054972.1055073)). Those figures come from people conducting along to a fixed recording, which is not the same as an orchestra that follows them.

**How to read it.** No musician marked the beats here. A "landing" is where the hand arrives according to a filter that sees the whole recording, and conductors subdivide, breathe and shape phrases. Nobody could score 1.00.

## 6. The fist

A small network of 16 hidden units, 6 KB, that reads the 21 points of the hand. Trained and tuned on other people.

<!-- figures: hands -->

|  | ROC-AUC | PR-AUC | Caught | False alarms per 1,000 |
| --- | --- | --- | --- | --- |
| Fist | 0.9987 | 0.9889 | 97.4% | 0.489 |
| Open hand | 0.9996 | 0.9971 | 99.6% | 5.161 |
| Fist, with the usual rule | 0.9528 | 0.1922 |  |  |
| Fist, with the best rule we found | 0.9807 | 0.3876 | 0.1% | 0.377 |
| Fist, points shaken by 2% of the hand | 0.9986 |  | 97.0% | 0.545 |
| Fist, points shaken by 5% of the hand | 0.9977 |  | 90.8% | 1.519 |
| Fist, points shaken by 10% of the hand | 0.9802 |  | 67.2% | 6.788 |

<!-- end -->

The usual rule averages the distance from fingertips to wrist. The best rule we found asks for the longest finger instead, and tries several proportions of the picture, because the data does not give them. It orders hands much better, but at the number of false alarms that the page can tolerate it catches almost no fist.

The gesture most often taken for a fist is pointing at the camera, at about 1 in 100. **These are photographs.** Nobody has measured the fist on video of people conducting, where the same hand also points at sections. The shaken rows imitate that a little, and a fist must last 0.12 seconds to count.

## 7. In a real browser

`npm run e2e` opens the built page in Chromium with a filmed hand in place of the camera, beating 100 per minute with a pause. With the graphics card turned off, the page reads between 98 and 100 per minute, waits in the pause, and takes 72 ms from the picture to the answer. An earlier version, on a Radeon RX 580, took 30 ms. The camera's own delay is not included, because the browser does not report it.

A second film goes from 100 to 167 beats per minute at once, with a large gesture and a blur of 1/30 s. The fast part is 51% of the film, and the page beats at that tempo, give or take 15%, for 45 to 50% of the time in three runs. Without a graphics card that is four or five pictures per beat, half of them without the hand.

The same test counts the notes that reached the sound card after their moment: none of 124 with the mouse.

## 8. Forgiving

Everything above was measured with the orchestra following the hand to the letter. Since 2026-12-25 that is an option, and by default the page forgives: while the hand moves, up to two beats go by without a stroke. The figures above were not measured again, and they do not describe the default.

This table compares both modes with 400 simulated people who do it badly on purpose: forty beats whose length wanders by 9%, one stroke in seventeen that is almost nothing, one in twenty-five that comes late, then a stop of four seconds and four beats more. The settings were chosen with other 200.

<!-- figures: beginners -->

|  | To the letter | Forgiving, the default |
| --- | --- | --- |
| Times per minute that the music stops although the hand goes on | 6.7 | 1.6 |
| Share of that time that the music is stopped | 5.8% | 1.5% |
| Notes played of more or of less, of 40 | 2.4 | 1.2 |
| Notes after the hand stops, on average and at most | 0.03 and 1 | 0.07 and 2 |
| It starts again when the hand does | 100.0% (99.0–100.0) | 100.0% (99.0–100.0) |
| It waits when the hand really stops | 100.0% (99.0–100.0) | 100.0% (99.0–100.0) |
| Exact count with a clean hand | 99.8% (98.6–100.0) | 93.2% (90.4–95.3) |

<!-- end -->

It interrupts the music less, and it costs something: with a clean hand it may add a note where the hand stops, because at that moment it still looks like it is moving. That is why musicians can turn it off, and why it is off when they choose to hear the sound after the gesture.

We chose how clumsy these hands are. Nobody has filmed beginners in front of this page, so the table says which mode forgives more, not how a real person will do.

## 9. Speeding up

On 2026-12-27 the first person tried the page with their own hand in front of a real camera: its author. It went well, except that **the orchestra fell silent for long stretches when the hand sped up**. Nothing above had measured that. The sudden tempo of section 1 changes by 30% and is always seen by the camera.

This table has 400 simulated people who beat eleven times at an easy pace and then go 1.3 to 2.1 times faster, at once or little by little, with a gesture that shrinks as much as each one wants. "Before" is the same measurement on the version they tried.

<!-- figures: hurry -->

|  | Before | Now |
| --- | --- | --- |
| Beats that sound, 30 pictures per second | 86.3% | 99.4% |
| People who lose one beat in ten or more | 31.5% | 0.0% |
| Time that the music is stopped | 0.0% | 0.0% |
| Volume after speeding up | -5.1 dB | -0.6 dB |
| Beats that sound, 14 pictures per second | 86.3% | 99.3% |
| People who lose one beat in ten or more | 37.0% | 0.3% |
| Time that the music is stopped | 4.8% | 0.1% |
| Volume after speeding up | -5.9 dB | -0.8 dB |

<!-- end -->

Simulated hands do not blur, so we also filmed one: a photograph of a hand that goes up and down at four speeds, with two sizes and two shutters, shown to the real detector (`npm run films`). These are the films in which it got something wrong. In the rest, both versions play every beat.

<!-- figures: films -->

| Beats per minute | Size of the stroke | Shutter | Pictures without the hand | With the wrong name | Beats that sound, before | Now |
| --- | --- | --- | --- | --- | --- | --- |
| 100 | 32% of the picture | 33 ms | 0% | 28% | 100% | 100% |
| 143 | 32% of the picture | 33 ms | 13% | 41% | 11% | 100% |
| 182 | 18% of the picture | 33 ms | 0% | 23% | 100% | 100% |
| 182 | 32% of the picture | 10 ms | 13% | 3% | 18% | 100% |
| 182 | 32% of the picture | 33 ms | 29% | 34% | 0% | 100% |
| 222 | 18% of the picture | 33 ms | 1% | 40% | 100% | 100% |
| 222 | 32% of the picture | 10 ms | 22% | 4% | 100% | 100% |
| 222 | 32% of the picture | 33 ms | 35% | 35% | 7% | 93% |

<!-- end -->

Six things were wrong. The first four left silence, the fifth half of the beats, and the sixth a music too soft to hear:

| What happened | What it does now |
|---|---|
| Blur turns a fast hand around, and the detector calls it the other hand with full certainty. Nobody was left conducting | Where each hand was decides. The name only counts while the hand is slow |
| A hand resting in the lap appeared for a moment, and kept the baton because it was "the right one" | Whoever beats time conducts: two strokes take the baton from a hand that gives none |
| The hand was lost at the first landing, and the count became not-a-number until the end of the concert | An unseen landing is where its beat sounded |
| Each lost picture started the stroke again, so the landings hidden by blur were not counted | Up to 0.2 s out of sight is the same stroke |
| Somebody who suddenly doubles the tempo looks like somebody who adds a stroke in the middle. The clock stayed at half speed | Two equal gaps in a row are a new tempo |
| A smaller gesture meant softer, and a fast gesture is smaller | The part of the size that the tempo explains is left out. In 830 strokes of Abbado, Bernstein and Dudamel, as the page reads them, size follows the time of the beat to the power of 0.81. Between the landings that the whole recording shows, 470 of them, the power is 0.51, so the correction may be somewhat strong for a real conductor |

Two smaller ones: with few pictures per stroke, speed was taken for a trembling hand; and the detector now needs less certainty to go on following a hand than to find one.

The figures of the other sections were computed again with this version. That opened the recordings of Haitink and Mehta **a third time**. Nothing was chosen by looking at them, but they are not untouched any more.

**What is left.** In the hardest film, 222 beats per minute with a third of the pictures blurred away, some beats are still missing. And one person is one person.

## Corrections

The first version of this document made claims that did not survive an independent review. What changed:

| Then | Problem | Now |
|---|---|---|
| "A player that answers each stroke plays the exact count in 0% of performances" | That player had no filter against noise. It was a bad opponent | A fair one, that counts as well as ours |
| "A note on 80% of the strokes of Haitink and Mehta, median 18 ms away" | It was the setting for conductors, and only half of the measure. The usual setting gave 59%. The distance was to the hand plus 150 ms | Both settings, F1, chance and the time after the hand |
| "Median error 9 to 18 ms" | Also measured from a displaced beat, and the page played later than the evaluation said: each recording takes about 45 ms to speak, and that was not discounted | Time from the hand to the sound, with the attack of every recording inside the budget |
| "In 60 minutes of hands that rest, scratch and wave, nothing played" | Only resting had been tested | Section 3 |
| A steady gesture kept its volume | It got up to 11.6 dB louder in 192 strokes | 0.2 dB |
| The usual rule for the fist, PR-AUC 0.19 | A better one is easy to write | Both are in the table |

To fix this the gestures were changed, with the practice conductors, and the closed ones were opened **a second time**. The figures of Haitink and Mehta are therefore not as clean as the first time: the settings were not chosen with them, but the review that led to the change had seen them.

One more, from before the review. HaGRIDv2 says that people do not repeat between its splits, and two do: 12 of the 201,131 test hands belonged to people seen in training. They were taken out and the figures computed again without touching the classifier. The rows of the fist and the open hand did not change in any digit shown here.

## What is not proven

- **Nobody measured whether it feels good, or how long a person takes to learn it.** That needs people, and it is the test that matters most.
- The time from a real hand to a real loudspeaker was calculated, not recorded with a microphone.
- One piece, in 4/4, with a clear pulse.

## Repeat it

```
cd web
npm ci
npm run bench                    # simulated conductors, new performances
node bench/beginners.ts          # clumsy hands, both ways of following
node bench/hurry.ts              # people who speed up
npm run films                    # films a hand again and asks the detector, about a minute
npm run report -- --check        # the documents match the results
cd ../training
uv run hands fetch               # HaGRIDv2 points, 719 MB
uv run hands extract
uv run hands evaluate            # validation people
```
