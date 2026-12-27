# 0010. Whoever beats time conducts

**Status:** accepted, 2026-12-27.

## Context

Until now the baton belonged to the right hand, or to the left one if somebody said so, and the detector said which hand was which. With a real person in front of a real camera, the music disappeared when the hand sped up.

A blurred hand gets the wrong name in up to 41% of the pictures of our films, and the detector is as sure as ever. And a hand that rests in the lap and shows up for a moment can be called "the right one" and keep the baton, while the one that beats time is "the other", which cannot conduct.

## Decision

**Where a hand was decides which one it is.** Its name only counts when there is no recent place to compare with, or when it insists for half a second while the hand moves slowly.

**Beating time gives the baton.** If the free hand completes two strokes and the one with the baton none, they change roles. Pointing at a section is one movement and does not change anything. If both beat, the one that had it keeps it.

**Less certainty to follow than to find.** The detector needs 0.5 to believe in a hand and 0.3 to go on following it. A hand that leaves is still let go at once: in four ways of leaving, no picture showed it afterwards.

## Alternatives

- **Asking for one hand only:** the other one calls the sections and cuts.
- **Asking people to say which hand they use:** the option exists, and does not help when the detector is wrong.
- **A shorter shutter:** it would remove the blur at its origin. Browsers only allow it with some cameras, and in a dim room the picture would go dark.
- **A detector of our own, trained with blur:** a much larger download, for something that the order of the pictures already solves.

## Consequences

- Somebody who starts with the "wrong" hand conducts after two strokes, whatever the page thought.
- If the free hand beats twice in a row while the baton is still, for example to encourage a held chord, it takes the baton. Two strokes of the first hand bring it back.
- The rest of what made the music disappear, and the figures, are in section 9 of the [evaluation](../EVALUATION.md).
