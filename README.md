# One Note Each

One tune, shared between people. Everyone gets one button and the notes that suit them.

![The home page: a band stopped at a red outline, waiting for the visitor to press](docs/home-playing-1440.png)

Give a tune to four people and the first problem is speed. One of them can press three times a second. Another needs three seconds between presses. Most music apps hand both the same part, then correct whoever falls behind.

One Note Each asks what is comfortable for each person and works out who should play which note. Then it leaves the playing to them. If you don't press, there is a hole in the tune, because that note was yours.

Works in the browser. No account, no upload, no server.

## Try it

1. On the home page, press space. The band plays up to each red outline, then stops and waits for you.
2. At the end, choose "Hear it without you".
3. Go to Band and pick how many of you there are. Each person can use a key, an assistive switch, a controller button, the screen, a sound or a movement.
4. Pick one of twelve tunes, write one on the grid, or open a MIDI file.
5. Play it, and keep the print.

To run it, see [RUN.md](RUN.md).

## What you can do with it

**Share out a tune.** The arranger gives everyone notes no closer together than they like. If the band can't cover the tune at that speed, it says how many notes are left and what speed would work. You can hand any note to someone else.

**Find a pace.** A half-minute try-out measures a comfortable gap, a usual delay and any double presses. Someone who is always a quarter of a second behind the cue gets the cue a quarter of a second early.

**Play together, or in turns.** The tune can keep going, or stop at every note until its owner plays. In separate places, record your notes and send a link. The next person sits in an empty chair and plays along with your recording. The performance is in the link itself.

**Use your own sound.** Hum, clap or hit a pan. A sound with a clear pitch is moved to each note. One without rings a tuned string.

**Keep the print.** Each performance becomes a poster. The outline is where a note was written and the ink is where it was played, so lateness shows up like a screenprint out of register. It isn't scored or fixed. You can also save the sound, a MIDI file, or a large-print part for each person.

![A print of Frère Jacques, with ink sitting beside its outlines](docs/print-1440.png)

The timings in this picture came from a script, not from people.

## Where the idea comes from

Splitting one melody between people so that nobody has all of it is called hocket. Medieval singers did it, Andean siku players do it with half a panpipe each, and in Bali it is called kotekan. In Russian horn bands every player had a single note. Many of those players were serfs. The app has a page where you can take one player out of each and listen to what is left.

## How it works

**The arranger** (`src/core/arrange.js`). First it finds the most notes this band could cover at this speed, by dynamic programming over how long until each person is ready again. People with the same pace are interchangeable, and any state that falls behind the best by as many notes as there are players can be dropped, because the leader can always finish at least as well. That keeps the answer exact for most bands. A beam search and swaps then look for a kind arrangement that covers that many: even shares, frequent handovers, long low notes for people who need time, fewer quick runs for people whose timing wanders.

**The rules of playing** (`src/core/perform.js`). A press sounds the nearest note that belongs to you, straight away, and is never moved to the beat. A press with no note nearby makes a soft thud.

**The low notes** (`src/core/tunes.js`). One long note per bar gives slow players something the music leans on. For tunes that suit it, a small Viterbi search picks among three chords. Arirang, Mo Li Hua and two others get a held home note and its fifth.

**The sounds** (`src/core/synth.js`). Six voices are calculated from scratch. Pitch detection for recorded sounds is YIN.

**Links** (`src/core/take.js`). A performance is packed into the address, usually a few hundred characters. Everything in a link is checked before use, since links come from strangers.

Plain JavaScript, Web Audio, Canvas and SVG, built with Vite.

## What was measured

`npm run evaluate` makes up 80 bands of two to eight people and gives each all twelve tunes at normal speed. The table shows how many tunes had every note covered, compared with going round in a circle.

| Who needs 1.5 to 5 seconds between presses | One Note Each | Taking turns |
| --- | --- | --- |
| No one | 87% | 75% |
| One person | 82% | 29% |
| Half the band | 68% | 2% |
| Everyone | 19% | 0% |

These bands are simulated. In 92% of cases the arranger could also prove that no other sharing covers more notes. In 300 small cases it matched a search of every possible sharing.

## Accessibility

- Every player has a shape and a letter as well as a colour. Each ink is at least 3.8:1 against the paper.
- Everything works from the keyboard. Parts can be read as words.
- Optional clicks or buzzes come just before your notes, and each on-screen button fills up towards its note.
- The picture can stay still, and does if your system asks for less motion.
- axe-core reports no problems on any of ten pages at two widths.

## What has not been shown

Nobody with a disability has tried this yet, and automated checks don't replace that. The try-out has been tested with simulated presses only. Controller, switch and phone vibration code has not been tested on real hardware. The microphone and camera were tested with a browser's fake devices. Phone parts were tested in a phone-sized browser, not with several phones in a room.

People in different places can't play at the same moment. Many keyboards report only a few keys at once. It isn't music therapy and makes no health claims.

## Tests

28 unit tests and 16 browser checks. Commands are in [RUN.md](RUN.md).

## Credits

- Melodies: all public domain, read from scores on Wikipedia. Each page is linked from How it works.
- Fonts: Bricolage Grotesque and Atkinson Hyperlegible Next, SIL Open Font License 1.1.
- qrcode-generator (MIT). For development: Vite (MIT), playwright-core (Apache 2.0), axe-core (MPL 2.0).
- E. Frid, "Accessible Digital Musical Instruments: A Review of Musical Interfaces in Inclusive Music Practice", 2019, [doi:10.3390/mti3030057](https://doi.org/10.3390/mti3030057)

Code is under the MIT license. How the idea was chosen, and the prior art, is in [IDEA.md](IDEA.md).
