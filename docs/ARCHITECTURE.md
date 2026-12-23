# Architecture

## Goal

Make somebody feel, in twenty seconds and without instructions, that their hands move an orchestra. The hard part is not finding hands. It is that the answer arrives on time, and that the orchestra stops when the hand stops.

Out of scope: composing, recording video, several conductors, beating patterns for each metre.

## Shape

```mermaid
flowchart LR
  camera[Camera] --> worker[hands.worker<br/>MediaPipe]
  worker --> keeper[HandKeeper<br/>which hand is which]
  pointer[Mouse, finger, keys] --> maestro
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
```

| Part | Does | Does not |
|---|---|---|
| `input/` | Gives points with the time of the light, from the camera or a pointer | Interpret them |
| `gestures/` | Turns points into slices of music and a few events | Know about sound or drawing |
| `score/` | Knows the notes and who is awake | Keep time |
| `audio/` | Plays each note at a moment of the sound card | Read the camera |
| `concert.ts` | One performance, from the upbeat to the applause | Know that there is a page |
| `stage/` | Draws | Decide anything |

Everything between a list of points and a list of notes is plain functions and classes without a browser. That is why the evaluation can run thousands of performances in a few seconds, with the same code that the page uses.

## A beat, step by step

1. The hand starts to fall. A filter that adapts to the noise of this camera estimates its speed ([One Euro](https://gery.casiez.net/1euro/) for the drawing, a short polynomial for the stroke).
2. The time of the landing is estimated from the fall, and from the last beats when the fall is not clear yet. It is corrected with every picture.
3. The music advances in slices that end, at most, at the promised landing. Each slice is scheduled 60 to 240 ms before it is heard, depending on the measured delay of this computer.
4. The hand lands. If it was early or late, the next slices absorb the difference.
5. If the hand never falls, there is no landing, no slice and no note. The chord that was sounding is held, because its notes have no end until a slice gives them one.

## Delay

| Part | How it is known |
|---|---|
| Camera to answer | Capture time of each picture against the moment its points arrive |
| Page to sound card | `AudioContext.getOutputTimestamp`, followed continuously |
| Intended lead | 50 ms for visitors, 150 ms with `?lead=conductor` |

Press D to see them. The delay is not hidden: it is subtracted, because the landing is known before it happens. In simulation, up to 200 ms of delay leaves the count of beats intact.

## What can go wrong

| Failure | Response |
|---|---|
| No camera, no permission, camera in use | Says which one it was, and offers the mouse and the keyboard with the same music |
| The person starts with the "wrong" hand | After 0.4 seconds, that hand takes the baton |
| The detector swaps the names of the hands | Where each hand was weighs more than its name |
| The hand leaves the picture | The chord is held, a message says so, and after five seconds it fades |
| The GPU is not available | The detector runs on the processor |
| The tab is hidden | Pause: the sound stops and the camera light goes off |
| A sample does not arrive | The performance does not start, and the button can be pressed again |

## Privacy

The page's policy allows connections only to its own files. A worker obeys the headers it was served with and not the policy of its page, so the policy is sent as a header too, from the `_headers` file. If you host this somewhere that ignores that file, configure the header. `npm run e2e` checks that requests, images and sockets to other sites fail, and that a whole performance asks nothing from anybody else.

There are no analytics. The only thing stored is the language.

## Tests

- **Gestures:** simulated conductors, trembling, lost pictures, swapped hands, left-handed people, resting hands.
- **Score:** each voice lasts the same, the notes of the staff are the ones that sound, and no part starts in the middle of a phrase.
- **Concert:** holds, entries, cuts, the ending and the applause, with a silent orchestra that writes down what it is asked to play.
- **Staff:** the lines never cross, and they settle.
- **Browser:** a whole performance with the keyboard, the mouse and a filmed hand; five screen sizes; privacy.
- **Training:** the shape of the hand does not depend on the position, and people seen in training are taken out of the test.

## Known limits

- It hears beats, not bars.
- Hands that cross quickly can be confused.
- Browsers without `requestVideoFrameCallback` cannot use the camera, and are offered the other ways.
- Tested by hand in Chromium. Firefox and Safari were not tested.
