# Architecture

## Goal

Make somebody feel, in twenty seconds and without instructions, that their hands move an orchestra. The hard part is not finding hands. It is that the answer arrives on time, and that the orchestra stops when the hand stops.

Out of scope: composing, recording video, several conductors, beating patterns for each metre.

## Shape

```mermaid
flowchart LR
  camera[Camera] --> worker[hands.worker<br/>MediaPipe]
  worker --> keeper[HandKeeper<br/>which hand is which]
  pointer[Pointer<br/>mouse, finger, keys] --> maestro
  keeper --> maestro
  subgraph maestro[Maestro]
    stroke[Stroke<br/>where and when it lands] --> podium[Podium<br/>promises and holds]
    size[Dynamics<br/>size of the stroke]
    shape[Hand shape<br/>fist and entries]
  end
  maestro --> concert[Concert]
  stand[Stand<br/>who plays what] --> concert
  concert --> band[Band and Orchestra<br/>audio clock]
  concert --> scene[Scene<br/>staff, gloves, instruments]
  concert --> lessons[Lessons<br/>what to explain, and when]
```

| Part | Does | Does not |
|---|---|---|
| `input/` | Gives points with the time of the light, from the camera or a pointer. Knows when a mouse stops being a baton because it goes to press something | Interpret them |
| `gestures/` | Turns points into slices of music and a few events | Know about sound or drawing |
| `score/` | Knows the notes and who is awake | Keep time |
| `audio/` | Plays each note at a moment of the sound card | Read the camera |
| `concert.ts` | One performance, from the upbeat to the applause | Know that there is a page |
| `lessons.ts` | Chooses the next sentence for this person: by camera, mouse, finger or keys | Know how it is drawn |
| `stage/` | Draws. `engrave.ts` writes the notes of the screen and of the poster | Decide anything |

Everything between a list of points and a list of notes is plain functions and classes without a browser. That is why the evaluation can run thousands of performances in a few seconds, with the same code that the page uses.

## A beat, step by step

1. The hand starts to fall. A filter that adapts to the noise of this camera estimates its speed ([One Euro](https://gery.casiez.net/1euro/) for the drawing, a short polynomial for the stroke).
2. The time of the landing is estimated from the fall, and from the last beats when the fall is not clear yet. It is corrected with every picture.
3. The music advances in slices that end, at most, at the promised landing. Each slice is decided early enough for this computer: its measured delay, plus the attack of the slowest recording (about 55 ms), plus one picture, plus a margin. In total, from 60 to 400 ms.
4. The hand lands. If it was early or late, the next slices absorb the difference.
5. If the hand never falls, there is no landing, no slice and no note. The chord that was sounding is held, because its notes have no end until a slice gives them one. To leave a hold, a stroke must be at least a third of the usual one: hands also move while they sustain.

## Delay

| Part | How it is known |
|---|---|
| Camera to answer | Capture time of each picture against the moment its points arrive |
| Page to sound card | `AudioContext.getOutputTimestamp`, followed continuously |
| Attack of each recording | Measured when the samples are prepared: when it reaches half of its loudness |
| Lead | The note comes 50 ms after the hand if the computer allows it, usually about 110. With `?lead=conductor`, 50 ms after the landing was seen, usually about 210 |

Press D to see them, with the number of notes that were late. Most of the delay is subtracted, because the landing is known before it happens. In simulation, from 80 to 240 ms of delay leave the exact count in 96% of performances or more.

## What can go wrong

| Failure | Response |
|---|---|
| No camera, no permission, camera in use | Says which one it was, and offers the mouse and the keyboard with the same music |
| The person starts with the "wrong" hand | After 0.4 seconds, that hand takes the baton |
| The detector swaps the names of the hands | Where each hand was weighs more than its name |
| The hand leaves the picture | The orchestra goes on for two seconds, then holds the chord while a message says so, and after five it fades |
| The mouse or the finger goes to press something | The orchestra goes on alone for four seconds, at the same tempo and volume |
| There is no graphics card, or it is slow | The detector runs on the processor. It is checked at the start, and again after 15 pictures, because browsers can imitate a card ten times slower |
| The tab is hidden | Pause: the sound stops and the camera light goes off |
| A sample does not arrive | The performance does not start, and the button can be pressed again |

## Privacy

The page's policy allows connections only to its own files. A worker obeys the headers it was served with and not the policy of its page, so the policy is sent as a header too, from the `_headers` file. If you host this somewhere that ignores that file, configure the header. `npm run e2e` checks that requests, images and sockets to other sites fail, and that a whole performance asks nothing from anybody else.

There are no analytics. The only thing stored is the language.

## Tests

- **Gestures:** simulated conductors, trembling, lost pictures, swapped hands, left-handed people, resting and swaying hands, a steady volume, beating in two.
- **Mouse and finger:** when they are a baton and when they are going to a button.
- **Lessons:** each person hears about what they have in their hands, and nothing they already did.
- **Score:** each voice lasts the same, the notes of the staff are the ones that sound, and no part starts in the middle of a phrase.
- **Concert:** holds, entries, cuts, the ending and the applause, with a silent orchestra that writes down what it is asked to play.
- **Staff and poster:** the lines never cross, and they settle. The names on the poster do not touch, and a long hold leaves room for the rest.
- **Browser:** a whole performance with the keyboard, the mouse and a filmed hand; calling a section without stopping; leaving during the applause; no camera; both languages; five screen sizes and letters at 200%; axe; privacy; no late notes.
- **Training:** the shape of the hand does not depend on the position, and people seen in training are taken out of the test.

## Known limits

- It hears beats, not bars. Conducting in two is an option that the person chooses.
- One rise and one fall start the music, so a wave or a scratch can play a note.
- Hands that cross quickly can be confused.
- Browsers without `requestVideoFrameCallback` cannot use the camera, and are offered the other ways.
- Tested by hand in Chromium. Firefox and Safari were not tested.
