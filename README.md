# Figments: a playable prototype

This is the demo described in `Design docs/QUIKDEMO.TXT`, with the scripted birthday story from `Design docs/FIGDEMO1.TXT`, made to run in a web browser with the original pictures and music.

Filbert the squirrel, Clyde the fox and Drizzle (no one knows quite what Drizzle is) live in and around an oak tree. They look about, notice things, and decide for themselves what to do next. The player is a hand that can beckon and point.

## Run it

Open `index.html` in a browser. There is nothing to install or build.

This repository's GitHub Pages site shows whatever is on the `main` branch, so once the game is there it can be played at <https://dogsandmunsters.github.io/Figments/>. To put it anywhere else, copy `index.html`, `css`, `js` and `assets`; it needs nothing more.

It has been tested in Chromium, at desktop sizes and imitating phones and tablets. It should also run in Safari and Firefox, but nobody has tried it there yet.

## Play it

There are two ways in: **Filbert's birthday**, a story that asks for the player's help now and then, and **Just play**, where there is no story and they do as they please.

| | With a mouse | With a finger |
|---|---|---|
| Look about the garden | Move the hand to the edge of the picture | Drag |
| Get somebody's attention | Click on him | Tap him |
| Lead him somewhere | Move the hand; he comes along | Tap where he should go |
| Ask him to do something | Point at a thing, a place or a friend and click | Tap it |
| Go in or out | Click on the front door | Tap the front door |

| Key | |
|---|---|
| `1` `2` `3` | Watch Filbert, Clyde or Drizzle, like a film. `0` stops watching |
| `Esc` | Let go of whoever you are leading, close a panel, or skip the curtain call |
| `Space` | Pause |
| `M` | Sound on or off |
| `H` | How to play |
| `D` | Designer's view |

Opening `index.html?skip` goes straight to free play.

## The designer's view

Press `D`. A panel shows what each of the three is doing, what made him think of it, and what else he considered. Over the picture it draws where they can walk, what counts as a cue, and where they are heading.

There are buttons to bring on the mystery present, the returned objects, soot and mess, the fire and the flowers. A list jumps to any scene of the story or to the curtain call, and the speed can be changed.

## Change it

Edit the file, save, and reload the page. Each file starts with a note that explains how it works.

| To change | Edit |
|---|---|
| What they can do with each thing, who can do it, and how tempting it is | `js/data/cues.js` |
| The birthday story | `js/data/birthday.js` |
| Attention spans, likes, and how long everybody waits | `js/data/settings.js` |
| Where they can walk, sit and stand | `js/data/places.js` |
| A picture | Replace the file in `assets` with one of the same size |
| A piece of music | Replace the MP3 in `assets/music` |

For example, this line in `cues.js` lets all three play the accordion:

```
accordion      | Play             | FCD |   | 6 |
```

Take out the `C` and Clyde never plays it. Raise the 6 to a 9 and they can hardly leave it alone.

### How the code is laid out

It is plain JavaScript, with no framework. The parts most worth knowing in `js/engine`:

| File | |
|---|---|
| `director.js` | How they choose: overrides, then priorities, then a roll of the dice among the cues on screen |
| `acts.js` | Every action, step by step |
| `events.js` | The magic bird, the mystery present, the returned objects, and Rug |
| `story.js` | Reads and plays `birthday.js`, and picks up again after the player interrupts |
| `player.js` | The hand |
| `puppet.js`, `actor.js` | How the figures are jointed, and how they walk, carry and look |
| `title.js`, `bows.js`, `panels.js` | The title, the curtain call, the buttons and panels |

## What is original and what is a stand-in

**From the original artwork in `images`**

- The garden and Filbert's room are the two paintings. The characters and chairs were painted out, using the other copies of each scene to fill the gaps.
- Filbert, Clyde and Drizzle are cut from the rendered frames, enlarged, and jointed like paper puppets so that they can move.
- The armchairs, cake, dirty plates, fish and butterfly are cut from the original pictures too.

**From the original music in `music`**

- The five themes are the MIDI files, played with a free set of instrument sounds (FluidR3 GM). `tools/music.py` does this, and a better set of sounds would give better music.

**Stand-ins, made for this prototype**

- **Rug.** There was no picture of him to cut out, so `tools/rug.py` paints him in the pose he has on `images/map.jpg`.
- **Most of the props**, including the accordion, football, tea things, wheelbarrow, presents, golden key and magic bird. They are simple 3D models in `tools/props`.
- **The title screen** (the logo, the willows, the river and the boat) and the player's hand.
- **All the voices and sound effects.** The browser makes them up as it goes along; the numbers are in `js/engine/audio.js`. Rug says his line about the golden key in the computer's own speaking voice, if it has one.
- **The birthday song and the accordion pieces**, which `tools/music.py` arranges from the themes.

## Where the documents left a gap

These are guesses. Most are one number in `settings.js`.

- Somebody waiting on a hand that has stopped moving gives up after 25 seconds and goes his own way.
- There is only ever one hand on the screen. When the birthday story needs help, the thing it needs glows. If the player keeps still, the hand moves by itself and shows them what to do, and it is theirs again as soon as they move.
- If the player leads Filbert away from his birthday, the story waits. After 30 seconds without orders he remembers his party and goes home, and it carries on where it left off.
- If there is nobody left on the screen, somebody soon comes to see where you have got to.
- Clyde throws things over the wall only when nobody is looking. Because that hardly ever happens by chance, he is sometimes tempted to slip off and do it when he is tired of carrying something. If he is watched, he hums and waits.
- The curtain call comes after the golden key scene. The demo script brings on Filbert, Clyde and Rug; Drizzle takes a bow as well. The figures turn to and fro instead of all the way round, because there are no pictures of their backs.

## Not here yet

- Anywhere beyond the garden wall. The golden key should go to the well, but there is no well.
- The rest of the cast: Emily, Wiggers and the others.
- Recorded voices.
