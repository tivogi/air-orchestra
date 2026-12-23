# 05. With your hands

**Read first:** ADR 0001, 0002 and 0004, `docs/ARCHITECTURE.md` ("Delay" and "What can go wrong"), and the result of stage 01.

**Build:**

1. The invitation to use the camera: what it is for and that the video does not leave the device, before the browser asks.
2. The connection from hands to gestures, through the same path as the pointer.
3. A ten-second start: raise the hand, lower it, wake a section. It measures the reach of each person without saying so.
4. The states: denied, no camera, little light, hand lost, slow computer.
5. A hidden panel with the delay by parts.
6. Release the camera when leaving, hiding the tab or changing mode.

**Do not:** draw the video or the face, keep images, or ask again after a refusal.

**Done when:** three people conducted without explanation and you wrote down where each one hesitated, the measured delay is in `docs/ARCHITECTURE.md` with the computer used, and the camera light goes off in all the ways of leaving.
