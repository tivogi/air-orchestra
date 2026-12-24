# Air Orchestra

Conduct Beethoven's Ninth with your hands in front of a webcam. The orchestra plays on your beat, slows down with you, and when you hold still, it waits.

![The staff bends under a gloved hand holding a baton, while the instruments of the orchestra play below](web/public/share.png)

No server, no account, no installation. The video never leaves the page, and you can check that.

## The hard part

Showing a hand on a screen is easy. Following a conductor is not, because sound that starts when the hand lands is already late, and sound that runs on by itself is not being conducted.

So the program treats a stroke as a promise. While the hand falls, it estimates when it will land and schedules the notes for that moment on the clock of the sound card. If the hand stops halfway, the promise is taken back and the last chord is held.

What that buys is time. A player that waits to see the landing counts the beats just as well, but its notes come about 90 ms later.

<!-- figures: summary -->

| Question | Air Orchestra | A player that answers each landing | Measured on |
| --- | --- | --- | --- |
| How long after the hand does the note sound? | 126 to 133 ms | 217 to 236 ms | Medians of 7 scenes, 400 simulated performances each, with 160 ms between the movement and the sound |
| Does it play exactly the beats conducted? | 98.5% or more in each scene | 97.3% or more | The same performances |
| Does it wait when the hand waits? | 100.0% of holds; 87.3% if the hand sways |  | 800 and 400 holds |
| Can it follow professional conductors? | Agreement 0.73, where chance gives 0.23 | 0.74 | 27.4 minutes of Haitink and Mehta |
| Is it a fist? | Catches 97.4% with 0.5 false alarms per 1,000 hands |  | 201,119 photographs of 4,105 people it never saw |

<!-- end -->

Three things to know before believing the table:

- The simulated hands follow the same idea of a beat as the program. They prove that it does what it was designed to do, not that every person moves like that.
- With professional conductors, foreseeing does not work: their hands also subdivide, breathe and shape phrases. There is a setting for them that waits for the landing (`?lead=conductor`), and it only ties with the simple player. With the usual setting the agreement falls to 0.51.
- No musician marked the beats of those recordings. The reference is where the hand lands.

The method, the corrections and what is not proven are in [docs/EVALUATION.md](docs/EVALUATION.md).

## What you can do

| With the camera | With the mouse, a finger or the keyboard | What the orchestra does |
|---|---|---|
| Raise a hand and bring it down | The same movement, or the space bar | Starts, with the tempo of your upbeat |
| Larger or smaller strokes | The same, or the arrows | Plays louder or softer |
| Hold still, or sway without falling | The same, or stop pressing | Holds the chord until you move |
| Take the other hand to a section | Click or tap it, or 1 to 5 | That section comes in |
| Close the other hand | C | Silence |

Beethoven wrote half note = 80. Whoever learnt to conduct can beat it in two, from "How it works" or with `?in=2`.

At the end you get your own score: the notes are as far apart as you played them, and the lines are thicker where you asked for more.

![A poster of the score with uneven notes, holds and entries](docs/img/poster.png)

## How it works

```mermaid
flowchart LR
  A[Camera] --> B[Worker<br/>21 points per hand]
  M[Mouse, finger, keys] --> C
  B --> C[Podium<br/>strokes become promises]
  B --> D[Other hand<br/>entries and cuts]
  C --> E[Score<br/>which notes, for whom]
  D --> E
  E --> F[Recorded orchestra<br/>on the audio clock]
  C --> G[Staff and gloves]
```

About 4,000 lines of TypeScript without a framework, and one dependency: MediaPipe, which finds the points of the hands. Everything after the points was written here: the stroke detector, the tempo, the fist classifier, the audio engine, the wave of the staff, the engraving and the drawings. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DESIGN.md](docs/DESIGN.md) and the [decisions](docs/adr/README.md).

## Run it

You need Node 22.18 or newer.

```
cd web
npm ci
npm run dev        # downloads the hand model once, checks it, and opens a local page
npm test           # gestures, score, sound and staff, without a camera
npm run build && npm run e2e    # the finished page in a real browser, with a filmed hand
```

Press D while conducting to see the delay of each part and how many notes were late. To publish it, build with `SITE=https://your.address` so that shared links have their picture.

## Limits

- It needs reasonable light. At 15 pictures per second it loses or gains a beat in about one performance out of ten.
- It hears beats, not bars: the direction of the stroke is not used.
- Before the music starts, a hand that waves or scratches a head can play one note, sometimes two.
- When the hand leaves the picture the orchestra goes on for two seconds, about four notes, and then waits.
- Bluetooth headphones add a delay that no page can remove.
- Nobody has measured yet whether it feels good. The figures say it is early and exact, which is not the same.

## Credits

Beethoven's score comes from the CC0 transcription of OpenScore, and the instruments from VSCO 2 Community Edition, also CC0. Data, type, licences and related work are in [docs/CREDITS.md](docs/CREDITS.md).

Built with [Claude Code](https://claude.com/claude-code). The prompts of each stage are in [prompts](prompts/README.md).
