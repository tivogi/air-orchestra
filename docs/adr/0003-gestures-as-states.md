# 0003. Gestures as a state machine, not a trained model

**Status:** accepted, 2026-12-23. Partly replaced by [0007](0007-a-small-classifier-for-the-fist.md), for the fist.

## Context

MediaPipe already gives 21 points per hand. What is missing is deciding what they mean: beat, volume, entry, cut.

## Decision

Rules over positions and speeds, with different thresholds to enter and to leave, and a minimum time. Each rule is a pure function tested with recorded sequences.

## Alternatives

- **Train a classifier:** needs data from many people, and it is hard to explain why it failed.
- **One threshold per gesture:** switches on and off when the hand trembles at the edge.

## Consequences

Few gestures, clear and adjustable. If people make a gesture in many different ways, this decision is reviewed.
