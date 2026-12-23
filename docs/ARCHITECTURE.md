# Architecture

## Goal

Make someone feel, in twenty seconds and without instructions, that their hands move an orchestra. The hard part is not detecting hands: it is that the answer arrives soon and is steady.

Out of scope: composing, recording video, several conductors, a phone app.

## Shape

```mermaid
flowchart LR
  camera[Camera] --> hands[Hand points<br/>MediaPipe in the browser]
  mouse[Mouse, finger or keyboard] --> smooth
  hands --> smooth[Smoothing]
  smooth --> gestures[Gestures<br/>state machine]
  gestures --> events[Musical events]
  events --> audio[Audio engine]
  events --> scene[Staff and instruments]
  score[(Score)] --> audio
  score --> scene
```

There is no server. Everything happens in one page.

## Parts

| Part | Does | Does not |
|---|---|---|
| `input/` | Delivers points with their time, from camera or pointer | Interpret |
| `smoothing/` | Removes tremor without adding much delay | Hide a lost hand |
| `gestures/` | Turns points into events | Know about sound or drawing |
| `score/` | Notes, sections and dynamics as data | Play |
| `audio/` | Plays in time and applies volume and tempo | Read the camera |
| `scene/` | Draws the lines, notes and instruments | Decide anything |

Events are few and typed: `beat`, `volume`, `enter(section)`, `leave(section)`, `cut`, `hand_lost`.

## Gestures

- **Baton hand.** The height sets the volume. The lowest point of each stroke is a beat, and the time between beats sets the tempo, within limits.
- **Other hand.** Resting on a section wakes it. Closing the fist cuts the sound.
- **Changing state needs evidence.** Each gesture has a threshold to enter and a different one to leave, plus a minimum time. Without that, trembling at the edge would switch it on and off.
- **Losing the hand is an event.** The music continues at the same volume for two seconds and then fades.

## Delay

The time between the hand and the answer decides whether it feels like conducting. It is measured in parts: camera, detection, smoothing, audio. A hidden panel shows it live. The goal is under 120 ms in total on a normal computer. It is a goal, not a result: nothing has been measured with a camera yet.

Notes are scheduled slightly ahead with the audio clock. Volume and entries apply at once, tempo on the next beat, as in a real orchestra.

## What can go wrong

| Failure | Response |
|---|---|
| Permission denied or no camera | Pointer mode, with the same music, without insisting |
| Little light | The hand trembles in the data; after a few seconds it suggests more light |
| A slow computer | Fewer detections per second, the drawing stays fluid |
| The tab is hidden | The sound fades and the camera is released |
| The detector does not run in a worker | Runs in the main thread with a limit of frames (ADR 0002) |

## Security and privacy

The page has a content policy that forbids connections outside its own files, so sending video is impossible and not only promised. The hand model is served from the project. There is no analytics.

## Tests

- **Gestures** with recorded sequences of points: clean, trembling, fast, with a lost hand, and left-handed.
- **Score:** each voice adds up to the same length, and the notes on the staff match those that sound.
- **Timing** with a fake clock: nothing repeats or is skipped after a pause.
- **Privacy:** a test loads the page, uses it, and fails if there is any outside request.

## Known limits

- It needs decent light and a fairly plain background.
- Fast crossings of hands are confused.
- Bluetooth headphones add a delay that the page cannot remove.
- The current screen uses a pointer and a simple synthesiser. The camera and the samples come in later stages.
