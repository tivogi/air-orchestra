# Air Orchestra

Move your hand in front of a webcam as if you were bouncing a ball, and an orchestra plays Beethoven's Ode to Joy with you. It speeds up with you, gets louder with you, and when you hold still, it waits. You do not need to know any music: the page teaches you while you play.

**[Conduct it](https://tivogi.github.io/air-orchestra/)** in your browser, with a webcam, the mouse or the space bar.

![A gloved hand beats time with a baton and the staff bends with it. It speeds up, grows, and stops: the orchestra holds its chord](docs/img/conduct.gif)

The whole story, 33 seconds with sound. The hand in it follows a script.

https://github.com/user-attachments/assets/3407d547-ca38-477f-9189-62a404e80f2d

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
| Can it follow professional conductors? | Agreement 0.76, where chance gives 0.23 | 0.78 | 27.4 minutes of Haitink and Mehta |
| Is it a fist? | Catches 97.4% with 0.5 false alarms per 1,000 hands |  | 201,119 photographs of 4,105 people it never saw |

<!-- end -->

Four things to know before believing the table:

- It was measured following the hand to the letter: no stroke, no note. By default the page is kinder, and lets two beats go by while the hand keeps moving. The mode of the table is one box away, in "How it works", or at `?follow=exact`.
- The simulated hands follow the same idea of a beat as the program. They prove that it does what it was designed to do, not that every person moves like that.
- With professional conductors, foreseeing does not work: their hands also subdivide, breathe and shape phrases. There is a setting for them that waits for the landing (`?lead=conductor`), and it only ties with the simple player. With the usual setting the agreement falls to 0.51.
- No musician marked the beats of those recordings. The reference is where the hand lands.

The method, the corrections and what is not proven are in [docs/EVALUATION.md](docs/EVALUATION.md).

## The first half minute

1. One big button starts the camera. Another one, the mouse, a finger or the space bar.
2. A pale hand shows a gesture and you imitate it: show your hand, and bounce it. The music starts there.
3. Then faster, bigger, still, and closing the other hand. Each step passes only when the orchestra noticed what you did.
4. A ball bounces on the staff, over the note that comes next. If it stays in the air, they are waiting for you.

If the camera cannot see you, the page says why: the light, the distance, or a hand out of the picture. The lesson can be skipped, and seen again with L.

What forgiving changes, with 400 simulated people whose beat wanders, whose strokes are sometimes too small and sometimes late:

<!-- figures: forgiving -->

|  | To the letter | Forgiving, the default |
| --- | --- | --- |
| Times per minute that the music stops although the hand goes on | 6.7 | 1.6 |
| Share of that time that the music is stopped | 5.8% | 1.5% |
| It waits when the hand really stops | 100.0% (99.0–100.0) | 100.0% (99.0–100.0) |
| Exact count with a clean hand | 99.8% (98.6–100.0) | 93.2% (90.4–95.3) |

<!-- end -->

We wrote those clumsy hands, so the table compares the two modes. It does not say what a real beginner does.

## What you can do

| With the camera | With the mouse, a finger or the keyboard | What the orchestra does |
|---|---|---|
| Move a hand up and down | The same movement, or the space bar | Plays at your speed |
| Larger or smaller strokes | The same, or the arrows | Plays louder or softer |
| Hold still, or sway without falling | The same, or stop pressing | Holds the chord until you move |
| Point at somebody with the other hand | Click or tap them, or 1 to 5 | They join in |
| Close the other hand | C | Silence |

![The five sections awake under the staff, the baton in the air and the tempo in the corner](docs/img/play.png)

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

About 5,000 lines of TypeScript without a framework, and one dependency: MediaPipe, which finds the points of the hands. Everything after the points was written here: the stroke detector, the tempo, the fist classifier, the audio engine, the wave of the staff, the engraving and the drawings. More in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DESIGN.md](docs/DESIGN.md) and the [decisions](docs/adr/README.md).

## Run it

You need Node 22.18 or newer.

```
cd web
npm ci
npm run dev        # downloads the hand model once, checks it, and opens a local page
npm test           # gestures, score, sound and staff, without a camera
npm run build && npm run e2e    # the finished page in a real browser, with a filmed hand
```

Press D while playing to see the delay of each part and how many notes were late.

## Limits

- **One person has tried it with their own hand in front of a real camera: its author.** The orchestra went quiet when the hand sped up, which no test had seen. It is [fixed and measured](docs/EVALUATION.md#9-speeding-up), but one person is one person.
- It needs reasonable light. At 15 pictures per second it loses or gains a beat in about one performance out of ten.
- It hears beats, not bars: the direction of the stroke is not used.
- When it forgives, a quick tempo may bring one more note after you stop.
- Before the music starts, a hand that waves or scratches a head can play one note, sometimes two.
- When the hand leaves the picture the orchestra goes on for two seconds, about four notes, and then waits.
- Bluetooth headphones add a delay that no page can remove.
- Nobody has measured yet whether it feels good. The figures say it is early and exact, which is not the same.
- On a computer without a graphics card that is also slow, it follows a calm hand, but when the hand jumps to a fast tempo the orchestra can crawl for a while. It needs to look at one of every two pictures of the camera, about 15 per second, because blur hides half of them.

## Credits

Beethoven's score comes from the CC0 transcription of OpenScore, and the instruments from VSCO 2 Community Edition, also CC0. Data, type, licences and related work are in [docs/CREDITS.md](docs/CREDITS.md).

## How it was built

With [Claude Code](https://claude.com/claude-code), one stage at a time. Every agent reads the same [instructions](AGENTS.md), each stage has its [prompt](prompts/README.md), and each decision is [written down](docs/adr/README.md) with what was discarded. One command, `node check.mjs`, runs every check here and in CI. The files with results are [closed](.claude/settings.json) to edits by hand, and [a reviewer](.claude/agents/reviewer.md) that did not write the change looks for the mistakes this project is prone to.

The history was rewritten once, just before it was published, to change the author's address and the licence file. Dates, code and messages are the originals, and the commit numbers that the documents quote were updated.

## License

Copyright © 2026 Tomás Vicente. You may read and run this code for noncommercial purposes. Changing it, copying it into another project or distributing it needs my written permission: [PolyForm Strict 1.0.0](LICENSE). The source is public, but this is not open source.

What comes from others keeps its own licence: [NOTICE.md](NOTICE.md).
