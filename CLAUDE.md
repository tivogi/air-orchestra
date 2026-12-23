# Air Orchestra

Conduct an orchestra with your hands in front of the webcam. The five lines of the staff bend with your movement, and the video never leaves the browser.

Read `docs/ARCHITECTURE.md` before changing gestures or sound, and `docs/DESIGN.md` before changing anything visible. Decisions live in `docs/adr/`.

## Rules

1. Camera images never leave the device, are never stored, and never reach a log. There is no server to send them to.
2. The camera is requested only after the person touches a button that says what it is for. Everything also works with a mouse, a finger or the keyboard.
3. Gestures are pure functions of a sequence of points and times. They are tested with recorded points, without a camera.
4. The music follows the clock of the audio engine, never a screen timer.
5. Nothing sounds before a touch, and there is always a visible way to silence it.
6. Only scores in the public domain and samples whose licence allows publishing them. Each one is listed in `docs/CREDITS.md`.
7. The staff has exactly five lines, and the notes on it are the ones that sound.
8. One motion engine: `ola`. New movement must show sound or answer a hand.

## Done means

Tests, lint and types pass; it was played for two minutes with a real camera and with the mouse; the delay was measured and written down; the camera light goes off when leaving.

`.claude/skills` holds guidance copied from ECC (see `.claude/THIRD_PARTY.md`). These rules win if they disagree.
