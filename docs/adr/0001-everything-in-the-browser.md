# 0001. Everything happens in the browser

**Status:** accepted, 2026-12-23

## Context

The project asks strangers to turn on their camera. It also needs an answer in a tenth of a second.

## Decision

Detection, music and drawing run on the visitor's device. The content policy of the page blocks connections to other sites.

## Alternatives

- **Detect on a server:** delay, cost, and video of people's homes travelling over the network.
- **An installable app:** better control of the audio, and nobody installs a demo.

## Consequences

It depends on the visitor's computer, so it has to adapt. In exchange, the promise of privacy can be checked in the network tab.
