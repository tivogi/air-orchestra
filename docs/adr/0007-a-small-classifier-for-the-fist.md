# 0007. A small classifier for the fist

**Status:** accepted, 2026-12-23. Replaces part of 0003.

## Context

0003 chose rules for every gesture. For the fist, the usual rule compares fingertips and knuckles. On 201,119 hands it orders well (ROC-AUC 0.953) but most of its alarms would be false (PR-AUC 0.19), and a false alarm silences the orchestra. The best rule we could write, with the longest finger, reaches 0.39.

## Decision

A network with 16 hidden units reads the 21 points, written with the palm as the ruler so that position, turn, mirror and camera proportions do not matter. It is 6 KB, runs in microseconds and has a test that compares it with its training. Everything else is still rules, with a minimum time.

## Alternatives

- **MediaPipe's own gesture model:** 8 MB more, and its errors cannot be measured on the same split.
- **A stricter rule:** at the same number of false alarms as the network it catches 0.1% of the fists. The network catches 97.4%.

## Consequences

The weights derive from HaGRIDv2 and keep its licence.
