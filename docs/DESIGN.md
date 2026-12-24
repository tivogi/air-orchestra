# Design

**Idea: the staff is yours.** Five lines cross the screen as if they were strings. Your hands bend them, and the orchestra below wakes up section by section.

## What people should feel

That they already know how to do it. Raise the hand, let it fall, and somebody plays.

## Signature

The five lines. They are the score, the volume meter and the scenery at the same time. They follow a wave equation: the baton bends them, each beat plucks them, and they get thicker as the orchestra gets louder. They never cross, because then the notes could not be read.

## Tokens

`web/src/stage/colours.ts` holds them for the drawings and `web/src/style.css` for the text.

| Name | Value | Meaning |
|---|---|---|
| Hall | `#35153F` | The dark of a theatre, never black |
| Velvet | `#7A1E48` | Stage floor |
| Bronze | `#E3A83B` | The baton, the note that is sounding, and the brass |
| Reed | `#8DBFA8` | Woodwinds |
| Felt | `#F0DFE9` | Lines, notes, gloves, text |

**Type.** Old Standard, a revival of the types used in nineteenth century printed scores, for the title, the tempo and the directions in italics, as in a real part. Alegreya Sans, by the Argentine designer Juan Pablo del Peral, for buttons and text. Clefs, notes and dynamics are 17 signs taken from Bravura, a music font. The first version used Bodoni Moda, which belongs to fashion magazines more than to scores.

## Layout

The staff crosses the middle and what matters is on it. The note that sounds turns bronze when it arrives at its place, and stays bronze and visible until it ends, so a long note can be read as long. One beat is as wide as it is long, so slowing down pulls the notes apart. Dynamics and the hold use the signs that a musician already reads.

The instruments stand on a curved stage in the order of a real orchestra. Asleep they are an outline; awake they get their colour and keep the outline, so they also differ without colour. On an upright screen they sit in two rows, strings in front and winds behind, as they do on a real stage.

Before starting, the baton conducts by itself and shows how. Lessons appear one at a time, when they can be used, and leave once learnt. They talk about what this person has in the hand: a camera, a mouse, a finger or the keys. Whoever already did something is not told how to do it.

The tempo is written as in the score: Allegro assai, half note = 80, until somebody gives another one.

**The rest of the project is one touch away.** "How it works" opens over half of the stage and has what a curious person asks: what happens to the video, how well it follows, options for musicians, keys and credits.

**Large letters.** With the letters of the browser at 200%, the first screen becomes a page that scrolls. While playing, only the words and the names grow.

## The end

The poster is the souvenir: the same score with the spacing, the thickness, the holds and the entries of this performance. Two people never get the same one. It is engraved like a real one: a phrase of four bars per line, stems, beams, ties across lines and a double bar at the end. A hold takes at most 3.5 beats of space, or it would crush the others. It is 2160 by 2700, large enough to print.

The page around it turns pale, as when the lights of a hall come back. Phones offer to share the picture; elsewhere it is saved. After an example, the page does not give a poster that is not yours: it invites you to conduct.

## Motion

| What moves | Why | How |
|---|---|---|
| The lines | They are the sound and the hand | A wave simulation of our own, with a rule that keeps the lines in order |
| The gloves | Follow the hand | One Euro filter: calm when still, quick when moving |
| The tip of the baton | Shows the shape of the beat | A trail as long as half a second |
| The instruments | Show who is playing | They swell with the notes of their section |
| Before starting | Teaches the gesture | The baton conducts slowly |

With reduced motion, the baton rests, the instruments do not swell and the hold does not breathe. The lines still answer the hand, because that is the instrument.

## States

First screen, asking for the camera, loading (the staff draws itself as the instruments arrive), waiting for the first upbeat, playing, holding, silence after a cut, hand lost, little light, paused, applause, poster, the end of an example. Each failure of the camera has its own sentence, next to the button that started it, and the mouse becomes the main button.

## References

| Reference | What we took | What we left |
|---|---|---|
| Engraved scores of the nineteenth century | Proportions of clef, stems and beams, italics for directions | Paper colour |
| Concert posters of the mid-twentieth century | Flat shapes and few colours | Copying any specific poster |
| White gloves of mime and animation | A hand that reads from afar | Character faces |
| Vibrating strings under stroboscopic light | The shape of the wave when released | The laboratory look |

## Do not

Sound bars, particles, neon on black, skeletons over the video, or the person's face on the screen.
