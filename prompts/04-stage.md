# 04. The stage

**Read first:** `docs/DESIGN.md`, `design/tokens.css`, `design/key-screen.html` (approved: it is the reference), and the engine of stage 03.

**Build:**

1. The approved screen connected to the real events: lines, gloves, instruments and notes.
2. The notes on the staff come from the score that sounds. A test compares them.
3. The simulation of the strings with a fixed step, equal on screens of 60 and 144 frames per second.
4. Full pointer mode: mouse, finger and keyboard. Number keys wake each section, arrows change the volume, the space bar cuts.
5. All the states in `DESIGN.md`, and the end of the piece.

**Do not:** redesign, draw bars or particles, or add another motion engine besides `ola`.

**Check with your own eyes:** 390, 768 and 1440 px, both languages, start, soft, loud, one section, all of them, end. The baton must not cover text. At least three rounds of corrections.

**Done when:** tests and build pass, 60 frames per second with the whole orchestra, axe reports no serious problems, and it can be played from start to end with the keyboard.
