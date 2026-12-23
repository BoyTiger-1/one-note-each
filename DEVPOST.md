# One Note Each

Tagline: One tune, shared between people. Everyone gets one button and the notes that suit them.

Topics: Promoting and facilitating adaptive art, Boosting artistic collaboration, Engaging communities in creative process, Developing instruments and tools for art

## Inspiration

In a Russian horn band, each player had one horn and each horn had one note. An account of a band that played Birmingham in 1831 describes "about twenty performers, each blowing only one note on a straight trumpet". Nobody on that stage could have played the tune alone.

Musicians have split melodies like this for centuries. Medieval singers called it hocket. In the Andes two people each hold half a panpipe. In Bali two players fill each other's gaps.

It is also a good answer to a modern problem. If you can press one button, once every three seconds, most instruments have no place for you. In a 2019 review of 83 accessible digital instruments, the majority were designed for one person to use. A shared tune has room for someone who plays nine notes out of seventy-eight, as long as they are the right nine.

## What it does

It is for whoever runs the session: at a day centre, a school, a library or a kitchen table. It opens on a wall of posters above a yellow stage, and the six players on that stage are the menu.

You say who is playing. Each person picks something they can do on purpose: press a key or a switch, tap the screen, use a game controller, make a sound, move. A half-minute try-out finds how long they like to leave between presses.

One Note Each then shares out the tune. Quick players get the runs. Someone who needs time gets long low notes that hold the music up. If the band can't cover the tune at that speed, it tells you so and offers a speed that works, or it lets the tune wait.

Then you play, and two things are different from most music software:

- Nothing covers for you. If you don't press, that note is silent.
- Late is not wrong. Notes sound when you press and stay there.

Every performance becomes a print. The outline is where the note was written and the ink is where it landed, so a group's timing shows up like a screenprint out of register. There is no score. You can keep the print, the sound, a MIDI file, or large-print parts for everyone.

If people are far apart, you record your notes and send a link. The next person sits in an empty chair and plays along with you. The whole performance is inside the link.

The rest of the week is there too. Practise takes one line at a time, slowly, and speeds up when you get through it. Concerts gives you a printed bill, a running order, a list of what isn't ready, and a roll call, so if someone can't come their notes go to the others. Afterwards the prints go up on the wall. If they show that somebody always lands a little late, the app offers to cue them earlier next time.

You can use one of twelve public-domain tunes from around the world, write your own, or open a MIDI file. You can also play with your own sound, even a clap.

## How we built it

It is a static site in plain JavaScript, with no server and no accounts.

Sharing out the notes is a scheduling problem. The program first works out the most notes this band could possibly cover, using dynamic programming over how soon each person is ready again. Then a beam search with swaps looks for an arrangement that covers that many and is also fair and musical. It runs in a fraction of a second, so you can drag a slider and watch the tune change hands.

All the sounds are calculated in the browser. Recorded sounds go through pitch detection. If there is a clear note, it is moved. If there isn't, the recording is used to ring a tuned string, so a slammed door can play Ode to Joy.

## Challenges we ran into

The first version of the arranger always gave a good answer but sometimes not the best one, and it couldn't tell the difference. In 23 of 960 test runs it left out a note that could have been covered. Now it proves how many notes are possible, and if the first search falls short it starts again from the proof.

Waiting is harder than it sounds. Computer players are scheduled slightly ahead so they land exactly on time, but if the tune may stop for a person, nothing past that person can be scheduled. Getting that wrong would mean the band playing on without you.

Every tune has a poster, and each poster is drawn from that tune's notes. In Arirang the mountain tops are the melody.

We measured the sound as well. The plucked string turned out to be up to 14 cents flat, because the filter that makes it fade also delays it by a fraction of a sample. It is now in tune.

Links come from strangers. Everything inside one is checked before it is used, and tests feed it damaged and hostile ones.

## Accomplishments that we're proud of

We compared it with simply taking turns, using 80 made-up bands and all twelve tunes at normal speed. When half the band needs a long gap between presses, taking turns leaves holes in nearly every tune: 2% come out whole. With One Note Each it is 68%.

Those are simulated bands, and 68% is not 100%. The rest need a slower speed or a tune that waits, and the app says which.

We're also proud of one button on the home page. After you've played, it offers to play the tune again without you.

## What we learned

Fairness needed a definition. Equal numbers of notes is unfair to someone who needs time, and giving that person only what's left over is worse. What worked was sharing evenly up to each person's own limit, then making sure the long notes matter to the music.

We also learned that history isn't tidy. Many of the Russian horn players were serfs who had no say in it. The same music can be made by force or by choice, and that is why every part here can be changed, handed over or left empty.

## What's next

The people it is for need to try it, and change it. It has not been tested by disabled musicians or by anyone who runs a session, and only simulated presses have been through the try-out. After that: real switches and controllers, several phones in one room, and more tunes chosen by the people who sing them.

## Built with

javascript, web-audio-api, canvas, svg, media-capture, gamepad-api, indexeddb, vite, node.js, html5, css3, playwright

## Impact and feasibility

The World Health Organization estimates that 1.3 billion people, about one in six, live with a significant disability. The same tool also suits people who were told they weren't musical, families with small children, and anyone whose hands aren't what they were. We have no measurements yet of how it works for any of them.

It costs nothing to run and needs one computer. Any switch box that types a key will work, and there is a way to play for people who have no special equipment at all. Names, recordings and prints stay on the device. The code is MIT licensed.

It is not music therapy and makes no claims about health.

## References

- Frid 2019, Accessible Digital Musical Instruments: A Review of Musical Interfaces in Inclusive Music Practice, Multimodal Technologies and Interaction 3(3) 57, https://doi.org/10.3390/mti3030057
- World Health Organization, Disability fact sheet, https://www.who.int/news-room/fact-sheets/detail/disability-and-health
- Hocket, https://en.wikipedia.org/wiki/Hocket
- Russian horn orchestra, quoting J. A. Langford on Birmingham in 1831, https://en.wikipedia.org/wiki/Russian_horn_orchestra
- Siku, https://en.wikipedia.org/wiki/Siku_(instrument), and Kotekan, https://en.wikipedia.org/wiki/Kotekan
- Golovanov, The Russian Horn Orchestra and Its Revivals, McGill University, https://escholarship.mcgill.ca/downloads/5712mc95z
- Melodies: scores on Wikipedia, linked one by one on the How it works page. All are in the public domain.
