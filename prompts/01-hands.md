# 01. Can we read the hands in time?

**Read first:** `CLAUDE.md`, `docs/ARCHITECTURE.md` ("Delay"), ADR 0001 and 0002. Look up the current documentation of MediaPipe Hand Landmarker for the web: do not rely on memory.

**This is a test that will be thrown away.** Build one page in `spikes/hands/` that:

1. Asks for the camera after a button and detects two hands.
2. Runs in the main thread and in a worker, with a switch between them.
3. Shows detections per second, time per detection, and how many frames of an animation are lost meanwhile.
4. Serves the model from the project, without outside requests.
5. Records a sequence of points with their times to a JSON file. Points only, never images.

**Do not:** build gestures, sound or design.

**Done when:** I tried it on my computer in at least two browsers, you wrote the results in ADR 0002 with the decision, and there are at least six recorded sequences: beating time, raising and lowering, closing the fist, a trembling hand, a hand that leaves, and a left-handed person.
