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
8. No motion library: what moves is the sound (the wave of the staff, the notes, the ball) or the hand (the gloves). New movement must show sound or answer a hand. The only exception is the pale hand of the first lesson, which shows a gesture to be imitated.
9. Followed to the letter: no fall, no note. Nothing sounds past a promise that the hand can still take back (ADR 0005). Out of sight, the orchestra goes on for two seconds and then waits. By default it also forgives two beats while the hand moves, never while it rests (ADR 0009). The published figures belong to the first mode.
10. Settings are chosen with the practice conductors and people only. The closed ones were opened twice, and the evaluation says why: do not open them again without saying so there. Figures reach the documents and the page through `npm run report`, never by hand.
11. Compare with the best simple player, not with a careless one. If it wins, the table says so.
12. The way in is for somebody who knows nothing about music. No word of the trade before "How it works" (a test looks for them), one thing at a time, and a step of the lesson passes only when the orchestra noticed the gesture.

## Commands

```
cd web
npm run dev | npm test | npm run types
npm run bench                       # practice conductors, about a minute
node bench/beginners.ts             # the two ways of following, with clumsy hands
npm run build && npm run e2e        # real browser; CHROMIUM=path if Playwright's is not installed
npm run report -- --check           # documents match docs/evaluation
cd ../training && uv run pytest && uv run ruff check .
```

## Closed files

`docs/evaluation/**`, `web/src/gestures/hand-shape.json`. Commands write them, so `.claude/settings.json` refuses edits by hand.

## Done means

`node check.mjs` ends in "Everything passed", and you show its last lines. `node check.mjs web` runs one part. It is what CI runs, except for three camera checks that need a computer able to follow a hand in real time: there they print `--` and the reason, so run them here. Tests, lint and types pass; it was played for two minutes with a real camera and with the mouse; the delay was measured and written down; the camera light goes off when leaving.

Before committing, `.claude/agents/reviewer.md` reads the change in a new session: whoever wrote it is the worst judge of it.

`.claude/skills` holds guidance copied from ECC (see `.claude/THIRD_PARTY.md`). These rules win if they disagree.
