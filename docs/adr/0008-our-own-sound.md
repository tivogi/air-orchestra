# 0008. Web Audio without a library

**Status:** accepted, 2026-12-23

## Context

The plan was Tone.js, which schedules music on a tempo. Here there is no tempo until the hand gives it: each note gets its moment 60 to 240 ms before, and its end later.

## Decision

Each note is two recorded layers, soft and loud, mixed live with the size of the stroke. The loops let a note last as long as the hand holds it. The hall and the applause are synthesised.

## Alternatives

- **Tone.js:** its transport would have to be bypassed for everything.
- **Stretching a real recording:** sounds better, as Personal Orchestra does, but a section cannot be brought in or silenced, and a hold is impossible.

## Consequences

About 400 lines, and 3.4 MB of samples. It sounds like good samples, not like Vienna.
