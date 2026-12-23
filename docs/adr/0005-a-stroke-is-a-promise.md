# 0005. A stroke is a promise that can be taken back

**Status:** accepted, 2026-12-23

## Context

Answering when the hand lands is always late: the picture, the detector and the sound card take their time. Following an estimated tempo is on time, but it does not stop when the hand does. An orchestra does neither.

## Decision

While the hand falls, its landing is estimated and the music is scheduled up to that moment and never beyond. If the hand does not fall, nothing is scheduled. Notes start with no end, and get it from the next beat.

## Alternatives

- **Trigger on the landing:** 0% of the performances kept the exact count in our scenes.
- **Tempo that corrects itself:** 4% to 22%, and it kept playing during most holds.
- **A network trained on conductors:** needs recordings of many people with marked beats, and it is hard to explain why it missed one.

## Consequences

Holds, slowing down and stopping work without special cases. In exchange, a beat that the camera did not see has to be recovered from the tempo, and that is the most delicate part of the code.
