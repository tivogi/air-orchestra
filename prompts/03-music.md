# 03. An orchestra that keeps time

**Read first:** `CLAUDE.md`, `docs/ARCHITECTURE.md` ("Delay"), the events of stage 02.

**Build:**

1. The score of the Ode to Joy as data, arranged for four sections, with a check that all voices last the same.
2. A search for free orchestral samples. Bring me three options with their licence, weight and an example, and wait for my choice. Write it in `docs/CREDITS.md`.
3. The audio engine with Tone.js: notes scheduled ahead with the audio clock, volume without clicks, entries per section, and a tempo that changes on the beat.
4. Behaviour when the tab is hidden and when it returns.
5. A plain page with buttons for each event.

**Tests with a fake clock:** nothing repeats or is skipped after a pause; a tempo change moves the notes that were already scheduled; a voice with the wrong length fails.

**Do not:** use a commercial recording, or start the sound without a touch.

**Done when:** tests pass, it plays for two minutes without drifting, the audio weighs under 3 MB, and I listened to it.
