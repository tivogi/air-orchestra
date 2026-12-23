# Design

**Idea: the staff is yours.** Five lines cross the screen as if they were strings. Your hands bend them, and each section of the orchestra is a shape that vibrates.

## What people should feel

That they already know how to do it. Raise the hand, and everything grows.

## Signature

The five lines. They are the instrument, the volume meter and the decoration at the same time. They follow a real wave equation: they bend near the hand, and when released they ring until they settle.

## Tokens

`design/tokens.css` holds them. Contrast was measured on the page.

| Name | Value | Meaning |
|---|---|---|
| Hall | `#35153F` | The dark of a theatre, never black |
| Velvet | `#7A1E48` | Stage floor |
| Bronze | `#E3A83B` | Baton and the note that is sounding |
| Reed | `#8DBFA8` | Woodwinds |
| Felt | `#F0DFE9` | Lines, notes, gloves, text |

**Type.** Bodoni Moda for the title, because of its kinship with engraved music. Alegreya Sans, by the Argentine designer Juan Pablo del Peral, for text. Clefs and notes come from Bravura, a music font.

## Layout

The staff crosses the middle. The instruments wait below, asleep and dim, on a curved stage. The gloves are large: they tell people what to do before any text. On vertical screens the text goes down, near the thumb.

The notes are the real ones of the melody and pass under the baton when they sound. Someone who reads music can check it.

## Motion

| What moves | Why | How |
|---|---|---|
| The lines | They are the sound and the hand | Our own wave simulation, 180 points per line |
| The gloves | Follow the hand without trembling | `ola`, 130 ms the right and 160 ms the left |
| The instruments | Show who is playing | They swell with each note of their section |
| Before starting | Teaches the gesture | The baton conducts by itself, slowly |

`ola` 0.9 KB, MIT. **Reduced motion:** the baton and the notes do not move by themselves. The lines still answer the hand.

Measured at 60 frames per second on a Radeon RX 580 at 1440 by 900.

## States

Before starting, asking for the camera, playing, hand lost, little light, no camera, sound off, end of the piece with the applause you earned.

## References

| Reference | What we took | What we left |
|---|---|---|
| Engraved scores of the nineteenth century | Proportions of clef, stems and beams | Paper colour |
| Concert posters of the mid-twentieth century | Instruments reduced to flat shapes | Copying any specific poster |
| White gloves of mime and animation | A hand that reads from afar | Character faces |
| Vibrating strings under stroboscopic light | The shape of the wave when released | The laboratory look |

## Do not

Sound bars, particles, neon on black, skeletons drawn over the video, or showing the person's face.

Open `design/key-screen.html` to see it move. `?all` wakes the whole orchestra, `?b=9` chooses a beat, `?l=en` switches language.
