# 0002. Try the detector in a worker before building on it

**Status:** accepted, 2026-12-23

## Context

Detecting hands takes several milliseconds per frame. In the main thread it competes with the drawing. The library has known problems with some kinds of worker.

## Decision

The first stage is a short test that measures both options in Chrome, Firefox and Safari if available. If the worker fails or does not improve things, the main thread is used with a limit of detections per second. The rest of the code receives points and does not know which was chosen.

## Alternatives

- **Assume that the worker works:** the problem would appear at the end.
- **Main thread from the start:** simpler, and perhaps enough. That is why it is measured.

## Consequences

One day of testing without anything to show. The result is written here.

## Result

The worker works in Chromium with the module version of the library, and uses the GPU there. With a filmed hand, 30 ms pass from the picture to the answer while the page draws at 60 frames per second. If the GPU fails, the same worker uses the processor. The main thread was not needed. Firefox and Safari were not tested.
