# 0009. Forgive by default, and teach by doing

**Status:** accepted, 2026-12-25. It changes 0005 for whoever does not ask otherwise.

## Context

The first person who tried the page liked how it looks and could not use it: they know nothing about orchestras. The page spoke of beats, sections and entries, in small italics far from where one looks. And rule 0005, no fall, no note, was made for hands that fall clearly. Somebody who starts makes strokes that are late, tiny or crooked, and at each one the music stopped, which feels like a fault of theirs.

## Decision

**A lesson before anything else.** Six gestures, one at a time: show a hand, bounce it, faster, bigger, still, and close the other hand. A pale hand does each one and is imitated. The step moves on only when the orchestra itself noticed the gesture, with the same code that plays the music, so nobody can finish the lesson without conducting. It happens over the real piece, not in a separate room. It can be skipped, and seen again. A mouse, a finger and the space bar have their own version, without the gestures that they cannot do.

**A ball.** The bouncing ball of the old sing-alongs lands on the lines with each beat, over the note that starts there. In the air and waiting, it is the turn of the hand.

**The orchestra forgives.** While the hand keeps moving, the music goes on for up to two beats without a stroke that it understands, and a late stroke is matched with the beat that already went by. A hand that rests still stops it, as before. Whoever wants to be followed to the letter chooses it in "How it works" or with `?follow=exact`.

## Alternatives

- **A page of instructions:** nobody reads it, and it cannot know whether it was understood.
- **A video of a person conducting:** it shows, and does not answer.
- **The words of the Ode under the staff:** the German ones help few people, and the well-known ones in Spanish have an owner.
- **Forgiving always, also a hand that rests:** then it would not wait, and waiting is what makes it an orchestra and not a recording.
- **Forgiving with the space bar too:** a key says nothing between one press and the next, so there is no way to tell a late beat from a stop. There each press is a beat.

## Consequences

- The published figures of timing, counting and waiting belong to following to the letter. They were not measured again and do not describe the default. What forgiving gains and costs is in section 8 of the [evaluation](../EVALUATION.md), with simulated people.
- With a clean hand, forgiving may add a note right after the hand stops, when the tempo is quick.
- The lesson was tested with simulated people, a mouse, keys and a filmed hand. Nobody has measured how long a real beginner takes.
