# 0005. A stroke is a promise that can be taken back

**Status:** accepted, 2026-12-23. Since 2026-12-25 it is the rule of whoever asks to be followed to the letter; by default [0009](0009-forgive-by-default.md) relaxes it.

## Context

Answering when the hand lands is always late: the picture, the detector, the sound card and the attack of the instruments take their time. Following an estimated tempo is on time, but it does not stop when the hand does. An orchestra does neither.

## Decision

While the hand falls, its landing is estimated and the music is scheduled up to that moment and never beyond. If the hand does not fall, nothing is scheduled. Notes start with no end, and get it from the next beat.

## Alternatives

- **Trigger on the landing:** counts the beats as well as this, and sounds about 90 ms later. The first version of this record said that it never kept the count. That was true only of a careless one.
- **Tempo that corrects itself:** the exact count in 2% to 24% of performances, and it kept playing during holds.
- **A network trained on conductors:** needs recordings of many people with marked beats, and it is hard to explain why it missed one.

## Consequences

Holds, slowing down and stopping work without special cases. In exchange, a beat that the camera did not see has to be recovered from the tempo, and that is the most delicate part of the code. When the hand is out of sight there is no fall to see, and the orchestra goes on alone for two seconds. When a mouse goes to press something, for four.
