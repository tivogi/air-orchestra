# Evaluation protocol

Written and committed before opening the closed data. The commit that adds this file comes before the one that adds the results.

## What is measured

**1. The hand.** Is it a fist? Trained on the train split of HaGRIDv2 and tuned on its validation split. The test split is opened once with `hands evaluate --open-test`. People do not repeat between splits. Main figures: PR-AUC, and the share of fists caught when 0.5 of every 1,000 other hands are taken for a fist. The usual rule, fingertips closer to the wrist than the knuckles, is measured on the same hands.

**2. The movement, with a known truth.** Simulated conductors follow a published model of conducting movement (Verhoeff, arXiv 2604.10356), plus a person and a webcam: uneven beats, tremor, noise, blur, lost pictures. Settings were chosen with seeds 1 to 200. The result uses 400 seeds never run before, from 10,001 on, for each of seven scenes: steady, breathing, slowing down, speeding up, a sudden change, a hold and a sudden pianissimo. Main figures:

- share of performances where the number of beats played is exactly the number conducted;
- distance between each beat heard and the beat of the hand plus the intended delay.

Two other players hear the same hands: one that answers each stroke when it sees it, as most demos do, and one that measures the tempo and runs on.

**3. The movement of real conductors.** 2D skeletons of the Conductor Motion Dataset. Settings were chosen with Abbado, Bernstein and Dudamel. Haitink and Mehta are opened once, with everything else. There are no beats marked by musicians, so the reference is where the hand lands according to a filter that sees the whole recording. Main figures: share of landings where a note sounds within 120 ms, and share of notes that belong to a landing.

## What this cannot say

- The simulator and the detector both put the beat at the lowest point of the stroke. Finding it is therefore a weak claim. Starting with one upbeat, waiting, holding and starting again are the strong ones.
- A landing is not always a musical beat. Conductors subdivide, breathe and shape phrases.
- Nothing here measures whether it feels good to play. That needs people.

## Rules

One run. Whatever comes out is published. If a bug appears, the fix and both numbers are published.
