# 02. Gestures

**Read first:** `docs/ARCHITECTURE.md` ("Gestures"), ADR 0003, and the sequences recorded in stage 01.

**Build** in `web/`, with Vite and strict TypeScript, without any screen:

1. Smoothing that adapts: firm when the hand is still, quick when it moves. Measure the delay it adds.
2. The state machine with its events: `beat`, `volume`, `enter`, `leave`, `cut`, `hand_lost`.
3. Tempo from the last beats, limited and tolerant to one missing beat.
4. A recorder and a player of sequences for the tests.

**Write the tests first** with the recorded sequences: exactly the beats I made, no change of state with a trembling hand, a lost hand that comes back, and the same results for a left-handed person.

**Do not:** use the clock of the system inside the functions. Time arrives with each point.

**Done when:** tests pass, and you show a table with the beats expected and found in each sequence, and the delay added by the smoothing.
