# Air Orchestra

Conduct an orchestra with your hands. Raise the baton and it grows; rest your other hand on a section and it comes in. The five lines of the staff bend with you.

![Five staff lines bent by a gloved hand holding a baton, with the instruments below](docs/img/key-screen.png)

> **Status:** the design of the main screen is finished and can be played with the mouse and a simple synthesiser. The camera and the real orchestra are the next stages.

## What is hard about it

- **Being on time.** Between your hand and the sound there are a camera, a detector, a filter and an audio engine. Each part is measured on its own.
- **Not trembling.** A gesture needs one threshold to start and another to end. Otherwise, a hand at the edge switches the violins on and off.
- **Privacy you can check.** There is no server, and the page is not allowed to connect to other sites.
- **Real music.** The notes that pass under the baton are the ones that sound.

## How it works

```mermaid
flowchart LR
  A[Camera or mouse] --> B[Points]
  B --> C[Gestures]
  C --> D[Musical events]
  D --> E[Sound]
  D --> F[Staff and instruments]
```

Details in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), visual decisions in [docs/DESIGN.md](docs/DESIGN.md), and the reasons in [docs/adr](docs/adr/README.md).

## Try it now

Open `design/key-screen.html` in a browser and take the podium. It has sound.

## Credits

Music: Ludwig van Beethoven, public domain. Music symbols: [Bravura](https://github.com/steinbergmedia/bravura) (OFL). Motion: [ola](https://github.com/franciscop/ola) (MIT). Type: Bodoni Moda and Alegreya Sans (OFL).

Built with [Claude Code](https://claude.com/claude-code). The prompts for each stage are in [prompts](prompts/README.md).
