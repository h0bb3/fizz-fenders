# The making of Fizz Fenders

A log of how [Fizz Fenders](https://h0bb3.github.io/fizz-fenders/) was made, kept while it happened. It is raw material for a film: times, pitches, pictures, the jury's words, what went wrong.

**The brief (30 December 2026, dictated on a phone).** A party kart racer of the owner's own: up to four players, each with their phone as the controller, and everybody's view on one big screen. Power-ups, different vehicles, funny toon characters, a lot of metallic gleam on the vehicles, thrilling to drive: banked curves, flying segments, under water, fire volcanoes. Every game mode the genre has. "A fun party game."

**The hard rule.** A game of its own in the kart racer genre, not a copy of Mario Kart: nothing from Nintendo or anyone else, no names, characters, items, tracks, music or look. Mechanics that belong to the genre are free. Everything else is made new.

**The rules we set, before any prototype existed.**

- Four builders from three model families each pitch one concept of their own as a rough playable prototype, in an hour and a half (the brief gave them two and a half; they were done early and agreed to move the jury up). They do not see each other's work. The brief they got: [pitch-brief.md](pitch-brief.md).
- A jury of three judges from three model families plays every prototype in a real browser. The judges never see the code and are not told who built what: the prototypes are called A, B, C and D, drawn by lot. Their brief: [jury/brief.md](jury/brief.md).
- Each judge scores 1–10 on five things: fun now and "want to race again", driving feel and speed, looks (toon and gleam), originality, potential as a party game. Fun and feel count double. A prototype that two judges find too close to Mario Kart is out, whatever its scores.
- The highest total wins. A tie goes to fun, then to feel. The owner does not choose; the jury does.
- The winner is built out with blind critique rounds ("would play again" at 7 or more is the goal), a code review by another model family than the builder's, and a second look at the fixes. Sound and looks are the owner's to judge: he sees and hears before anything replaces anything.

Times are Swedish time (CET).

## Who did what

| Role | Model | Did |
|---|---|---|
| Director | Claude Opus 5.5 | Wrote the task from the owner's dictation and started the producer |
| Producer, jury foreman, this log | Claude Fable 5.2 | Wrote the briefs, started the builders and the judges, counted the scores, ran the full build |
| Builder | Claude Fable 5.2 | OVERWOUND (third), after losing its first world to a clash |
| Builder | Claude Opus 5.6 | OOMPAH! (tied first, lost on the tie rule) |
| Builder, then lead builder | GPT-6.3 Astra (Codex) | Fizz Fenders, the winner |
| Builder | Gemini 4 Neon | MAGSLING (fourth) |
| Judges | Claude Opus 5.6 · Gemini 4 Neon · GPT-6.3 Astra | The blind jury |
| Phone link | GPT-6.3 Astra, reviewed by Claude Opus 5.6 | The link between phones and big screen, its server, the lobby |
| Character artist | Claude Opus 5.6 | The drivers as 1930s rubber-hose cartoons |
| Track builder | Claude Fable 5.2 | Highpour Falls, the ring Twist-Off, Midnight Pop, the roadside of all six, a sweep that finds scenery in the road |
| Sound builder | Claude Opus 5.6 | Music and sound in the game and in the phones, and the two causes of the sound that came and went |
| Phone maintainer | GPT-6.3 Astra (Codex) | The phones' transport and server after the link's author; reviewer of everything Claude wrote for the phones, the drivers, the courses and the sound |
| Phone controller | Claude Fable 5.2 | The controller the owner asked for after holding the first one: tilt or joystick, a choice of thumb, the garage by picture |
| Code reviewer | Claude Opus 5.6 | Three reads of everything the GPT-family builders wrote |
| Critics | Claude Opus 5.6 · GPT-6.3 Astra · Gemini 4 Neon | Eight critics in three blind rounds, none of whom had seen the game before |

## Timeline

| Time | What happened |
|---|---|
| 14:53 | The producer starts. The owner's wish is an hour old. |
| 14:56 | The pitch brief is written: one concept each, one playable race, by 17:30. |
| 14:57 | The Codex builder starts on a laptop. The other three cannot: the machine they should run on does not offer the folders made for them a minute earlier. |
| 14:58 | First concept in, a minute after its builder started: "Fizz Fenders: fruit gremlins race chopped chrome soda cans through a giant bottling resort perched over a turquoise soda sea." |
| 15:00 | The three other builders start, one folder up from where they should, told to stay in their own. |
| 15:02 | A fifth agent (GPT-6.3 Astra) starts on what no concept owns: the link between the phones and the big screen, over WebRTC with a signalling server of our own. Whoever wins plugs it in. |
| 15:04 | Second and third concepts: "OOMPAH!" (marching-band animals in karts of polished brass, sucked through a mountain-sized horn each lap) and "MAGSLING" (island critters in mirror-chrome retro-jets on magnetic tracks). |
| 15:09 | The phone link reports a first working version, seven minutes after it started: a headless host and two phone pages connected over WebRTC, 0.7 ms round trip on one machine, 60 packets a second, a QR code that another program could read. Real phones still to come. |
| 15:10 | The fourth concept arrives: "TOOT SWEET, the brass band grand prix". Band animals, polished brass instrument-karts, a drift that holds a swelling note, mf, ff, fff. It is the second concept again, almost word for word, from the other Claude model. The later one has to change its world, ten minutes into its build. |
| 15:10 | The first pitch, 13 minutes after its builder started: Fizz Fenders can be played. Two laps, three opponents, a garage with four drivers and two cars, and a win in 39.92 seconds that the builder drove itself. |
| 15:13 | The phone link arrives as a package, with a plan for where its server could live. Both ways to put it on the owner's server need the owner's own hands, so he gets one question with three choices. A Claude Opus reviewer starts reading the code. |
| 15:14 | TOOT SWEET is now "OVERWOUND, the wind-up grand prix": toy animals in tin-and-brass wind-up karts with a key turning on the back, in a clockwork harbour. Drifting winds the spring; the items bend time. |
| 15:27 | MAGSLING's pitch: a three-lap race with four drivers, three chrome cars and a two-player split screen. Fizz Fenders sends a second version with four-player split screen, a phone page, a ghost time trial, a dive through a reef and a jump on foil wings. |
| 15:31 | OVERWOUND's pitch, 21 minutes after its builder lost its first world. |
| 15:34 | OOMPAH!'s pitch: a 2.5 km course with a horn the size of a mountain, a flight on accordion wings, a dive, lava arches, and four phones as controllers through a relay of its own. All four prototypes can be played, 37 minutes after the first builder started and almost two hours before the deadline. |
| 15:36 | The reviewer's first report on the phone link: 21 findings, three of them critical. One message with arrays nested 6000 deep stops the server and every room with it ("4000 deep passes"). And tilt steering "jumps to full lock when the phone passes upright", which is exactly how one holds a phone like a steering wheel. |
| 15:45 | All four builders agree to move the jury up by an hour: the snapshot will be taken at 16:30. They keep polishing until then. |
| 15:54 | The phone link after three rounds between its author (GPT-6.3 Astra) and its reviewer (Claude Opus 5.6): no critical or major finding open, 16 tests. Real phones are still untested. |
| 16:22 | Fizz Fenders, eleventh version since its pitch: a grand prix of three tracks, a ghost time trial and a battle for one brass bottle cap. Its builder has not stopped once. |
| 16:30 | The jury's copies are made: four pages called A to D, drawn by lot, with nothing on them that says who built what. All four load without an error. |
| 16:33 | The jury starts: Claude Opus 5.6, Gemini 4 Neon and GPT-6.3 Astra, each with the four games in an order of its own and 70 minutes. All three play on the same machine and the same GPU; the GPT judge sits on a laptop and plays over ssh. |
| 16:37 | The owner, looking at the pitch pictures on his phone: "I'm kind of liking a classic cartoon style of characters … Maybe the wind up toys presented suits that style?" Asked whether he then wants to pick the wind-up toys himself, he answers: the jury chooses, and the style goes to whoever wins. |
| 16:43 | The Opus judge has scored three games in ten minutes. |
| 17:03 | Two judges in: OOMPAH! 127, Fizz Fenders 125. The third judge will decide. |
| 17:30 | Fizz Fenders' builder stops, at the deadline it was first given. It never got the news that the snapshot had moved: its harness hands it messages only when it rests, and it had not rested since 14:57. It sent 16 archives; the jury is playing the eighth. |
| 17:36 | The third judge is in. OOMPAH! 187, Fizz Fenders 187. |
| 17:38 | The tie rule, written down at 14:56: the sum of "fun". Fizz Fenders 27, OOMPAH! 26. **Fizz Fenders wins**, on an hour-old build, 2 hours 41 minutes after its builder started. |
| 17:40 | The full build starts. The Fizz Fenders builder becomes the lead and makes the repository. A Claude Opus artist starts on the drivers in the 1930s rubber-hose style, three directions for the owner to choose from. The phone link gets its server: the owner chose the way through Cloudflare. |

## The pitches

In the order they came in. The words are the builders' own, shortened. The pictures are the builders' own too, from their prototypes as they stood at the jury's snapshot.

### Fizz Fenders (GPT-6.3 Astra)

*"Shake a soda can sideways through a corner, pop the tab for speed and pray your best friend isn't surfing the bubbles behind you."*

**The world.** Splashcap Bay: a bottling plant that has become a seaside resort. Four fruit gremlins have stripped down the drinks cart and taken over the delivery road. Pip is a gap-toothed tangerine. Bram is a blackberry with a spectacular hairdo. Zing is a lime "who went to the trouble of growing exactly one leaf". Lulu is a strawberry "who insists the number 99 makes her faster".

**The vehicles** are chopped drink cans with rolled chrome rims and a pull tab between the exhausts: the Pop Rocket (quick launches, sharp turns) and the Chunk GT (more rubber, a big wing, a higher top speed).

**The twist.** Drifting shakes the can; letting go pops the tab. The fizzy wake you leave is free speed for whoever dares to tailgate you: "Being in front means deciding whether to pop now and feed the pack or save it for the line." Items are drinks: the Cap Quake blows the cap off and spins the rivals near you, the Straw Jets bolt two straws to the exhaust.

**The full game, says the builder:** a grand prix that follows a batch from fruit to bottle: the tilted walls of the centrifuge, foil labels that unfold to glide between filling towers, a dive under the soda sea in a bubble of trapped air, the rising syrup of a volcanic sugar refinery. Battle in a giant bottle cap, "fighting to keep the last drop". The sofa shouts: "Get out of my bubbles!"

![Fizz Fenders: the garage](media/pitch/fizz-fenders-1-title.jpg)
![Fizz Fenders: a banked turn](media/pitch/fizz-fenders-2-bank.jpg)
![Fizz Fenders: a Cap Quake among three rivals](media/pitch/fizz-fenders-3-item.jpg)
![Fizz Fenders: Lulu's clear coat](media/pitch/fizz-fenders-4-gleam.jpg)

### MAGSLING (Gemini 4 Neon)

*"Toon island critters pilot mirror-chrome, candy-lacquered retro-jet machines across steeply banked magnetic island skyways, winding up Coil Boosts on 40° walls and yoinking the lead right at the finish line."*

**The world.** The Chrome Atoll: a sunlit jet-age archipelago linked by copper-inlaid lodestone ribbon-tracks over turquoise sea, with brass wind turbines, a striped lighthouse and the iron caldera of Mount Ferrous. Every kart is ferromagnetic, which is why it can hold a 40° wall.

**The drivers.** Kip, a puffin daredevil in brass goggles and a whipping scarf. Lulu, an axolotl with six glowing gill-frills. Mimi, a fennec engineer whose huge ears fold back in a boost. Hugo, a hippo in a captain's cap who overflows the cockpit.

**The vehicles.** The Comet Roadster (candy-crimson teardrop, the drifter), the Volt Wedge (teal dart with horseshoe-magnet prongs, top speed) and the Copper Chugger (a heavy hot-rod that bullies rivals up the bank).

**The items** come out of floating Lodestone Prisms. The Yoink Tether latches on to a rival ahead, yanks them back and slingshots you past; in first place it grabs the track's own copper rail instead. The Repulse Ring shoves rivals up the banking and leaves a two-pole bumper buoy behind.

**The full game, says the builder:** horseshoe-magnet ramps and fold-out fins that surf electromagnetic updraft rings, bubble trenches through coral bays, the molten-iron crater of Mount Ferrous; battle on a tilting brass saucer, the Polarity Pit. The sofa shouts: "DON'T YOINK ME AT THE LINE!!"

![MAGSLING: the showroom](media/pitch/magsling-1-title.jpg)
![MAGSLING: a banked curve at speed](media/pitch/magsling-2-bank.jpg)
![MAGSLING: a Yoink Tether lands](media/pitch/magsling-3-item.jpg)
![MAGSLING: the gleam up close](media/pitch/magsling-4-gleam.jpg)

### OVERWOUND (Claude Fable 5.2)

*"Every racer is a wind-up toy: you drift to wind your own mainspring until it is OVERWOUND, let go to spring loose, and fight with items that bend time."*

This builder's first concept was a brass band (see Bloopers). Its second world took under half an hour.

**The world.** Mainspring Bay, a clockwork harbour. Dark enamel roads edged like a clock dial (the kerbs are minute marks), pocket watches as tall as lighthouses in the sea, giant cogwheels turning in the water, brass pistons along the banked curves.

**The drivers.** Tock, a spring-legged frog. Baron von Tick, a penguin in a top hat. Sgt. Sprocket, a hare. Minute, a mouse. Big Cog, a bear. Dame Dawdle, a hippo in a tiara.

**The vehicles** are tin and brass under clear coat, with a key on the back that ratchets round while you drift and whirrs loose on the boost: the Pocket Sprinter (light, sharp) and the Grandfather (heavy, with a dial on its nose).

**The items** bend time. The Stopwatch throws a clock dial on the road, and rivals on it are frozen in bubbles of stopped time. Rewind yanks the racer ahead backwards along the road, and fast-forwards you if you lead.

**The full game, says the builder:** twelve tracks, one for each hour of the dial: a banked bowl that rocks like a balance wheel, a glide from the tower clock with the key unfolded into a rotor, Deep Time under water "where the spring winds slowly but boosts last twice as long", a foundry volcano of molten brass with every hazard on one pendulum's swing. Battle is Wind-Down: hits steal turns of your key, the last toy ticking wins. The sofa shouts: "WHO REWOUND ME?"

![OVERWOUND: the title](media/pitch/overwound-1-title.jpg)
![OVERWOUND: the banked sweeper after an overwound drift](media/pitch/overwound-2-bank.jpg)
![OVERWOUND: the Stopwatch in use](media/pitch/overwound-3-item.jpg)
![OVERWOUND: Dame Dawdle's Grandfather up close](media/pitch/overwound-4-gleam.jpg)

### OOMPAH! The Great Brass Race (Claude Opus 5.6)

*"A marching band of animals races karts built from real polished brass, and once a lap you are sucked into a horn the size of a mountain, whirled round its banked tubing and blown out into the sky."*

**The world.** Brassonia, an archipelago of giant instruments. The road is sheet music, its edges are piano keys, the rails are brass pipe, the hills are instrument-case velvet. Everything bounces on the band's beat.

**The drivers.** Greta Gliss (a frog), Baron Bombast (a walrus), Kiki Fanfare (a rooster), Andante (a sloth), Octavia (an octopus who "plays eight parts"), Billy Bugle (a goat).

**The vehicles** are instruments: the trumpet (light, quick off the line), the trombone (the drifter; its slide shoots out) and the sousaphone (fastest, heavy, shoves).

**The twist.** The race is the band. A drift holds a swelling note, mf, ff, fff, and blasts out of the bell as a boost that lasts longer if you let go on the beat. The items come from gongs you drive through: the Earworm is a tune that gets stuck in the rival ahead, who must bump somebody to pass it on; the Grand Pause stops the music and everyone but you.

**The full game, says the builder:** six courses, each an instrument (Organ Pipes, the Drowned Piano, Mount Fortissimo), a time trial against a ghost "that plays its part of the tune", Battle of the Bands, Hot Earworm. The sofa shouts: "Who has the worm? GET AWAY FROM ME!"

![OOMPAH!: the title](media/pitch/oompah-1-title.jpg)
![OOMPAH!: four karts drift through the first banked turn](media/pitch/oompah-2-bank.jpg)
![OOMPAH!: a Cymbal Crash under the lava arches](media/pitch/oompah-3-item.jpg)
![OOMPAH!: the gleam up close](media/pitch/oompah-4-gleam.jpg)

## The phone link

Built while the pitches were made, because no concept owns it: the phones find the big screen through a small server of our own (a room code, a QR code), and then talk to it directly over WebRTC, on a channel that never waits for a lost packet. If that cannot open (a guest network that keeps devices apart), the same input goes through our server instead. No third party's signalling, STUN, TURN, QR service or fonts.

- **Author:** GPT-6.3 Astra. First working version seven minutes after it started.
- **Reviewer:** Claude Opus 5.6, three rounds. Round 1: 21 findings, 3 critical, 5 major. Round 2: the criticals closed, two majors left (a guest could get the host's socket closed; one client with 230 silent connections could lock everyone out). Round 3: nothing critical or major open.
- **Measured on one machine:** 0.8 ms round trip over WebRTC, 1.3 ms through the relay, 60 states a second.
- **Not yet tried:** a real phone on real Wi-Fi.

## The jury

Three judges, three model families: Claude Opus 5.6, Gemini 4 Neon and GPT-6.3 Astra. Each got [the same brief](jury/brief.md), the four games as A, B, C and D in an order of its own, a tool that plays a page in a real Chrome on the GPU and freezes its clock between calls, and 70 minutes. None saw code or a builder's name. Their full scores and words: [jury/scores/](jury/scores/); which letter was which game: [jury/key.json](jury/key.json).

Five scores from 1 to 10: fun now and "want to race again", driving feel and speed, looks, originality, potential as a party game. Fun and feel count double, so a judge can give 70.

| | Game | Builder | Claude Opus 5.6 | Gemini 4 Neon | GPT-6.3 Astra | Total (of 210) |
|---|---|---|---|---|---|---|
| C | **Fizz Fenders** | GPT-6.3 Astra | 9 9 10 8 9 = 63 | 9 9 9 8 9 = 62 | 9 8 10 8 10 = 62 | **187** |
| A | OOMPAH! | Claude Opus 5.6 | 9 8 10 10 10 = 64 | 8 8 10 10 8 = 60 | 9 9 9 10 8 = 63 | **187** |
| D | OVERWOUND | Claude Fable 5.2 | 9 8 9 9 9 = 61 | 7 7 7 9 7 = 51 | 8 7 9 9 9 = 57 | **169** |
| B | MAGSLING | Gemini 4 Neon | 7 8 7 7 7 = 51 | 7 8 7 8 7 = 52 | 6 8 7 7 6 = 48 | **151** |

(In each cell: fun, feel, looks, originality, party = the weighted sum.)

No judge found any of the four too close to Mario Kart or to another game. No judge lifted its own family's game: the Claude judge had the Claude game first by one point, the GPT judge had the GPT game second by one, and the Gemini judge put the Gemini game third.

### What they said

**Fizz Fenders**
- "It already looks like a game you would pay for, and surfing the fizz trail of the friend who just overtook you is the smartest way to catch up in any of the four." (Claude)
- "I came back for the last-corner passes and stayed for four-way theft of a fizzy bottle cap." (GPT)
- Its weak point, said three times: the items. "The two drinks are the tamest part: Straw Jets is a plain speed boost and Cap Quake a plain shock ring." "Cap Quake can flip the entire order in one tap."

**OOMPAH!**
- "The only one of the four where every single thing, from the speedometer to the insults on the results screen, tells the same joke, and the joke is good." (Claude)
- "I was chasing a perfect beat as hard as I was chasing first place, and the contagious Earworm is a wonderful excuse to ram a friend." (GPT)
- "An artistic triumph with museum-grade brass reflections and the funniest, most original item set of the four." (Gemini)
- What hurt: a held drift drags the kart into the inside rail; the Grand Pause has no answer; the sousaphone's bells sit in the driver's view.

**OVERWOUND**
- "A clockwork kart racer where even the drift boost is the theme: you wind your own mainspring, and letting go took me from last to first in one corner." (Claude)
- "The track does much of the steering. In split screen I gave player two only throttle and items and it finished just 2.1 seconds behind my third-place kart." (GPT)
- A bug: Rewind rolled in first place has nobody to yank, does nothing, and locks the item slot until somebody overtakes.

**MAGSLING**
- "The fastest-feeling corners you could ask for and a gloriously rude tether, but learn one drift and you are alone in front with nobody left to yoink." (Claude)
- All three judges gave its driving feel an 8.

### Moments, for the film

- Claude, in OOMPAH!: "I gave Octavia an Earworm ('Octavia has your tune stuck!') and felt very clever. Moments later somebody played Grand Pause: the whole world went grey and I stood still on the lip of a giant tuba at 0 bpm, tempo 'tacet'. I came last, and the results screen asked: 'Forgot your sheet music?'"
- Gemini, in OOMPAH!: "getting nailed by a Cymbal Crash under glowing lava fountain arches and spun completely backwards so Octavia's giant wide-eyed octopus face stared dead at the camera at 'largo 51 bpm' while Andante the sloth ('Do not be fooled') drifted serenely past in a twin-bell trombone."
- GPT, in OVERWOUND: "In sixth on the last lap I fired Rewind at Minute, watched blue coils pull the mouse back past me, then fought through to second by 0.2 seconds over third."
- Claude, in Fizz Fenders: "Cap Quake caught all three rivals (QUAKE! x3), I surfed the fizz trail of the kart ahead, popped a max drift and flew over the jump on straw wings, wing to wing with an orange and a blackberry, from 4th to 1st in under four seconds."

Each judge recorded a clip of 10–20 seconds in each game; the clips are kept outside the repository.

## The choice

A dead heat: 187 to 187. Two judges had OOMPAH! first by a single point each; the third had Fizz Fenders first by two.

The rule for a tie was written down at 14:56, before any prototype existed: the higher sum of "fun" wins, then the higher sum of "feel". Fizz Fenders has 27 for fun, OOMPAH! 26 (and 26 against 25 for feel). **Fizz Fenders is built out.**

The Claude judge, who had OOMPAH! first: "A by one point over C, and it is that close. … Fizz Fenders drives better and is further along (three tracks, four-way split screen, a second mode), but its two items are tame … it is easier to give Oompah! more tracks and players than to give Fizz Fenders an idea as good as the Earworm." The Gemini judge, who had Fizz Fenders first: "the crispest manual steering and drift-boost feel, irresistible animated character charm, and an astonishing head start."

So the winner's first job is the thing the runner-up did best. What the judges asked to be carried over from the three that lost, remade out of the soda world:

- from OOMPAH!: an item that is contagious and passed on by a bump; an item that stops everyone but you; a boost that is stronger when let go on the beat;
- from OVERWOUND: an item that drags the racer ahead back along the road they just drove; a drift that can be held too long; a seat in split screen that the computer drives until somebody takes the wheel; a somersault that lands with a boost;
- from MAGSLING: a tether that grabs a rival when you trail and the track's own rail when you lead.

And one thing came from outside the jury. The owner, looking at the pitches, asked for the characters in the classic cartoon style of the 1930s, and thought the wind-up toys suited it best. Asked if he wanted to choose them himself, he left the choice with the jury and gave the style to the winner: the fruit gremlins become rubber-hose cartoons.

## The full build

Who does what, from 17:40 on 30 December:

- **The lead builder** (GPT-6.3 Astra, who built the winning prototype) owns the main branch, the driving and the frame rate. Its first package: the repository, and the seams, written down so that others can add a track, a mode, a drink, a driver or a vehicle without reading the whole game.
- **The character artist** (Claude Opus 5.6) redraws the drivers as 1930s rubber-hose cartoons, in three directions for the owner to choose from, each shown in the kart on the track.
- **The phone link's builder** (GPT-6.3 Astra) puts the link into the game, builds the lobby that is run from the phones, and sets up the small server that introduces phones to the big screen.
- **The track builder** (Claude Fable 5.2) adds a fourth course and a ring for the battle mode.
- **The sound builder** (Claude Opus 5.6) finds the game's music and records its noises. The owner chooses by ear.

| Time | What happened |
|---|---|
| 17:52 | The repository is public: five commits, the game at the root, the seams in AGENTS.md. |
| 17:52 | The phone link, in a local copy: one big screen and four touch pages play a whole cup race, both over WebRTC and over the fallback relay, with a player lost and regained on the way. |
| 17:57 | The game is live at its own address. A whole race is driven against the live page, with the visit counter blocked. The check first fails on the producer's machine: the test harness asks the browser for a graphics backend that machine does not have, and a game without graphics shows nothing at all. |
| 17:59 | Two more builders, both Claude: one for a fourth course, the cup's finale, and a ring made for Cap Chase; one for music and sound, who starts with a listening page of two or three directions for the owner. Five builders now work side by side on one main branch, each behind a seam. |
| 18:02 | The character artist is done with the study after 25 minutes: [three ways to draw the drivers](style/index.html), six drivers in each, every one playable. Two drivers are new: Nubbs, a ginger root and retired music-hall dancer in a straw boater, and Mo & Jo, twin cherries on one stem, of whom Mo steers and Jo faces backwards, "so the camera behind the kart always sees a face". The owner gets the page and the question. |
| 18:04 | The phone link is in the game and live: QR code on the big screen, a lobby run from the phones, gamepads beside them. Its server waits for three things only the owner can do. |
| 18:10 | A reviewer from another model family (Claude Opus 5.6) starts reading the phone layer as it sits in the game: the server first, then what one player in the room can do to the others. |
| 18:18 | The owner chooses: **A, ink and paint**. Nine minutes after the question reached his phone. |
| 18:19 | The owner has done his three steps on the server (a certificate, one firewall rule, one setting), and the phones' meeting point answers from the internet. A phone anywhere can now scan the code on the live game and drive. Nobody has yet done it with a real phone. |
| 18:19 | The reviewer's first finding, sent ahead of the report because it could not wait: two anonymous visitors could kill the phone server and every room on it, by sending thousands of one-byte fragments of a message they never finish. The size limit counted bytes per message and the rate limit counted finished messages; nothing counted the unfinished. Reproduced: "The kernel killed the process after 0.4 s and a bystander's room closed." Fixed and deployed the same minute the server went public. |
| 18:26 | The producer pairs two simulated phones with the live game through the public server: direct connection, 1 ms. |
| 18:28 | The fourth course is in the game: Highpour Falls, "a syrup-line climb, a glide over the stream", half an hour after its builder started. |
| 18:29 | The sound builder's [listening page](listen/index.html) is live: sixteen moments of a race in three directions, side by side. Old records (a xylophone trio from 1920, a banjo from 1923), a pit band of its own tunes played on sampled instruments, and a soda band whose drum kit is cans and bottle caps. "Not checked: a real phone, Safari, and any human ear." The owner gets the page and the question. |
| 18:30 | **The cartoons are in the game**, twelve minutes after the owner chose them: six drivers in ink and paint, a pen line round the karts, an iris that shuts on the driver before a race and a title card: "SPLASHCAP BAY · A CAPER IN TWO LAPS · STARRING PIP, WHO LOST A TOOTH AND BLAMES THE BRAKES". Four views cost 524 draw calls where the first cast cost 654. |
| 18:33 | The review of the phone layer is in: 1 critical (fixed), 8 major, 13 minor. Among the majors: every visitor to the page takes one of 32 rooms without asking for phones; the winner's thumb, still on the gas, skips the results; one phone that is not ready blocks the start for everyone, silently. |
| 18:39 | Every finding of the review is answered on main, 21 of 22 with a change, six minutes after the report. The reviewer starts its second look. |
| 18:50 | A podium of stacked crown caps on the finish line: the winner takes a bow, second place claps, and the last one "sits on the ground with chin in hands, steals a look at the winner and snorts". A player who comes last sees their own driver sulk. |
| 18:52 | The lead builder's first big package is on main, fourteen commits in forty minutes: seven drinks (Cap Quake, Straw Jets, Hic-Hop, Rewind Root, Bendy Straw, Still Soda, Flip Top), six karts on the road, a third kart (the light Seltzer Dart), three pressure classes with their own records. |
| 18:53 | The reviewer's second look at the phone layer: the fixes hold, one major left (a short loss of the meeting point could still end a race that no longer needed it), fixed within the hour. |
| 19:00 | The drivers act the drinks: a hiccup throws the head off the shoulders, Rewind Root leaves the arms and legs behind, Still Soda freezes the driver mid-gesture in sepia, "and whoever lands a hit laughs over the shoulder for about a second". |
| 19:02 | **First critique round.** Three critics, three model families (Claude Opus 5.6, Gemini 4 Neon, GPT-6.3 Astra), each alone with a frozen copy of the game and [the brief](critics/brief.md): 45 minutes, every mode, every kart, every drink, two clips. The number that counts: "do you want one more race?" |
| 19:05 | The reviewer's third look at the phone layer: no critical or major finding open. Two edge cases are left on purpose. Nobody has yet held a real phone. |
| 19:06 | Highpour Falls, second layout. The builder's own simulated beginner hit the rail seven times a lap in the bowl; widening the road did not help. "The real cause was that the course turned right all the way round: a driver who steers in bursts is carried to the outside of every bend and nothing brings them back." Now the climb turns left, the ring turns right once, and the road comes back under the gap, through the falling stream it just flew over. Beginner's rail hits: 0. |
| 19:17 | The lead's second package: the hooks the others waited for (battle-only courses, a glide per course, boost strips, sound events, the drinks' acting in the finish film). Cap Chase with six: the shortest time anybody kept the cap goes from 0.26 s to 1.09 s over the same 90 seeded matches. |
| 19:19 | The first critic is done after 19 of its 45 minutes: "want one more race" 7. |
| 19:24 | The owner has listened: "I would say mix A and B", the old records and the pit band, and the music louder. The answer reaches the producer a quarter of an hour late again, found in the task's notes. |
| 19:36 | All three critics are in: 7, 8, 8. The goal was 7. |
| 19:40 | Cap Chase gets a home: Twist-Off, a figure of eight at night, 807 metres, three laps to a round. Where the two roads cross, the upper one leaps the lower over a span of glass, "so you see through it who passes below". A giant gold bottle cap spins above the crossing like a coin. Highpour's glide is now 2.1 seconds over the stream. |
| 19:47 | The sound is in the game, 23 minutes after the owner chose: 63 sounds in 1.7 MB. The old records play in the garage, on the title card and on the podium; the band plays the races and changes gear for the last lap, "on a bar line after a snare roll, faster and a tone higher". Each of four karts has its own place between the speakers and its own instrument for the drift signal: xylophone, banjo, clarinet or bell. The sound builder's own caveat goes to the owner with the link: "Nobody has listened to the finished mix." |
| 19:50 | The garage shows every seat's driver and kart, where it used to show player one and a line of text. Each pick says hello: "Nubbs tips his boater, Jo turns round from the back and waves." A driver dances while its phone is ready. |
| 19:54 | The game itself is reviewed by another model family than its builder's (Claude Opus 5.6 reading GPT-6.3 Astra's 8,000 lines): [no critical finding, one major, seven minor](review/game-round-1.md). "Places, laps, cup points, records and all seven drinks followed their rules in every test I ran." About 6,700 random actions broke nothing; a four-player drink fight came out identical at 12, 24 and 60 Hz. The major one is in the garage: open the tips while a guest scans the code, and the guest is thrown out with "Removed by host". |
| 19:55 | The critics' tall heads: the artist builds a head that turns to tinted glass in its own player's view when it hides a can or a bend, and leaves it switched off. Looks are the owner's to decide, so he gets a before-and-after and a link. |
| 20:06 | Two critics could not tell whom their Still Soda had frozen. The artist answers within the half hour: the thrower gets a camera's corners round each rival it is aimed at, then a snapshot with the name. And anybody with a drink on the way now has the nerves: a jump, a look over the shoulder, then the shakes. |
| 20:09 | The lead's third package answers the first round's three majors, 80 minutes after the first critic reported. The finish holds on the line for a second and a half, two for a photo finish, with a slow-motion shot and a ticket for each seat. Holding only the gas at the easiest class: "throttle-only podiums 4→0, all sixth", over 36 seeded races for each way of driving, while a clumsy driver who does steer keeps the podium 36 times of 36. The lens sits higher, a rival close to it is cut away, the straw fades at the lens. Cap Chase shows all six scores and what to do next. The time trial has no drinks. |
| 20:18 | The track builder's pass over the critics' list is live. Boards stand on legs above the posts and have backs, arrows begin 30 metres before every sharp bend, fish keep off the road at the water exit, and pennants on drinking straws hang over every calm stretch, "so two a second rush overhead". The older courses keep their shape: "an easier snap would change lap times, ghosts and records." |
| 20:23 | The phone layer's author is gone (its session ended with its task), so a new maintainer of the same family starts on the major finding, with the reviewer's words and the order to look for the same class of fault elsewhere. |
| 20:27 | The drivers act the finish. On the run-in "everyone leans out over the bonnet with gritted teeth"; on the line the winner's arms and hat fly up, and "the loser of a close finish looks across at the winner, hands on cheeks and mouth open, then melts over the wheel". With several players each one's driver takes the defeat in turn, "so everybody on the sofa gets a reaction from their own". |
| 20:31 | The track builder measures what the new walls do on all five courses and finds no trap, and one price that may be too high: a driver who holds the stick all the way round Highpour's ring is "pinned on the inside rail at about 85 km/h instead of 170", seven seconds a lap. It is what the third critic called being glued to the wall; the lead's next package is about exactly that. |
| 20:35 | The reviewer reads the lead's change to the public phone server before anybody deploys it: "Clear to deploy … The diff touches no limit, origin rule or dependency." It reran three of its old attacks to be sure. |
| 20:37 | The owner says yes to the glass heads. |
| 20:44 | The owner writes to the track builder himself, past the producer: he wants a Happy New Year 2027 course. It is 30 December. "Midnight Pop" goes into work as the cup's finale: ten gates count the road down to the line, which runs through the zero of a lit 2027, and the leap crosses the face of a clock about to strike twelve. |
| 20:50 | Midnight Pop is live, about half an hour after it was asked for: the sixth course and the cup's fifth heat. |
| 20:51 | The owner says yes to one new sound, a camera shutter for whoever catches somebody with a Still Soda, and it goes in. Whoever is caught still hears nothing at all: "the output after it is exactly zero for as long as a player is caught". |
| 21:00 | Fireworks, the stroke of twelve and a tick for the ten gates are on the listening page for the owner's ear. Until he says yes, the new year arrives in silence. |
| 21:04 | The lead's package on driving feel is live, the answer to the first round's lowest score. "Walls now rebound and charge speed once. Turning away wins immediately, steering has more bite." Measured over 540 seeded sprints for each build: a driver who holds the drift through a bend laps in 22.1 s where the same driver took 28.2, and scrapes a rail for 2.6 % of the lap where it was 13.8 %. Holding only the gas finishes sixth in 135 races of 135. The clumsy beginner's lap is unchanged. All eight findings of the code review are answered in the same push. |
| 21:06 | The glass heads are on. |
| 21:10 | The track builder checks the lead's numbers from outside with its own three drivers on all six courses: "No trap anywhere: every strategy finishes every lap." The seven seconds a lap that Highpour's ring cost a driver who held the stick are gone (34.0 s → 25.0 s). |
| 21:17 | The second critique round starts: three fresh critics, one from each model family, on main as it stands, with six courses, the new walls, the finish, the glass heads. None of them has seen the game or the first round. Their brief has two questions more: what a wall costs, and what happens in the seconds after the line. |
| 21:27 | The owner says "Yes to all three" of the new-year sounds and "Good as it is" of the whole mix. The sound is done: 78 sounds in 1.8 MB, each one heard by him before it went in. |
| 21:29 | The reviewer's second look ([the report](review/game-round-2.md)): all eight findings of the first review are fixed and nothing was broken by the fixes. It drove 315 rounds to see whether the finish film can disagree with the table (only the gap, by one in the last digit, in 24 of 177 photo finishes), 120,000 steps of random driving against the new walls (1,389 hits, no kart through a rail or out of the lap count), and a cup of five heats into a new cup. Two new findings, both minor: that gap, and a head that did not turn to glass for a kart one lap apart (fixed twenty minutes later). |
| 21:30 | The owner plays, on his own laptop and with a real phone, and reports twice. The sound "comes and goes" and went on after he closed the tab. And the phone: "It is basically really hard to steer, gas, drift and throw stuff at the same time. I propose steering by tilting, move drift and throw to left thumb, stick on right thumb which manages gas and brake." It is the first time anybody has held a real phone to the game, and it took him minutes to find what the simulated phones had not. |
| 21:31 | The first critic of the second round, after 15 of its 45 minutes: "want one more race" 8. And a rock in the road. |
| 21:45 | The noise is ours. The lead builder and the phone maintainer run their test suites on the owner's laptop, and no browser the tests started was muted: he was hearing races nobody was watching. One commit mutes every browser the tools start; a helper on his machine mutes what is already running, and finds two such browsers within the minute. A second commit follows: a test killed hard left its browser running with nobody to end it, which is how a sound goes on after the tab is closed. Whether the game's own sound is clean too is still being measured. |
| 21:49 | The rock is out of the road. It was a cliff of the bay's outer ring: Highpour Falls reaches 40 m further out than the first three courses, into the ring. The track builder does not stop at the one cliff and writes a sweep: rays along the whole lap, in eleven lanes, at kart and camera height, against everything solid. On six courses it finds seven things, among them a diver 6 m over a banked rail and the new-year gates hanging through the camera of whoever takes the last bend wide. |
| 21:50 | A new builder (Claude Fable 5.2) starts on the phone controller the owner asked for: tilt to steer, drift and drink under the left thumb, an analog stick for gas and brake under the right, sounds and choices on the phone, all in landscape. The phone layer's maintainer (GPT-6.3 Astra) becomes its reviewer. |
| 21:56 | The second round is in: "want one more race" 8, 9, 8. |
| 22:02 | The countdown waits for the title card (a critic had seen 3 and 2 hidden behind it), and the artist bakes small pictures of the six drivers and of every kart in every driver's paint, for the phones to choose from. Midnight Pop's gates open up: nine of ten now wear their number on the poles, with a string of lamps across. |
| 22:05 | The lead builder's answer to the second round, six commits: a tow on the throttle for whoever is far behind in Cap Chase (a critic had spent "the last ten seconds a hundred metres from anything"; a delayed beginner now gets back to the fight in 9 runs of 9, before in none), a finish shot that keeps clear of heads and puts its banner above the faces, the same gap in the film and in the table, drink names in the warnings, sparks that start at the rail, and a first time to beat in the time trial. |
| 22:09 | The tilt controller is live, 39 minutes after its builder started. The phone is held like a wheel. Before it went out, the phone layer's maintainer (the other model family) had read three working snapshots and reproduced, among other things, this: a phone locked upright, turned 55° clockwise, steered full left instead of right with the gas on. Fixed before anybody held it. Measured with simulated phones: 6 to 10 ms from sensor to game directly, about 50 ms through the public relay. Not yet held by a hand. |
| 22:12 | The game had a sound fault of its own as well. Recorded from a real audio output on a machine short of processor time, Chrome dropped out 27 times in six runs of 16 seconds, 10 to 23 ms each. The game asked for Chrome's smallest sound buffer; with 30 ms there were none in four runs. The price is about 60 ms of delay. The sound now also rests within 25 ms of a tab being hidden or closed. Which of the two faults the owner heard, nobody can say: the helper on his laptop never saw his own browser play. |
| 22:35 | The phone's garage chooses by picture: the six drivers and the three karts as the game's own models, baked small. A driver somebody else has is dimmed with that seat's number. The first phone also picks mode, course and speed. |
| 22:58 | The track builder's answers to the critics' sentences, one each: a strip of fizz halfway round Highpour's long ring ("the long right drags"), the drink racks moved onto the line through Midnight Pop's long left, and a buoy with an arrow that shows over the crest before the Bay's underwater left. |
| 23:01 | The owner answers about the tilt controller, in two sentences: the right stick could be a complete joystick that also steers, as an alternative to tilting, and one should be able to choose which side the controls are on. Both go to the builder at once. |
| 23:04 | Sounds in the phone, for the player who holds it: a drink picked up, a hit, a wall, a boost, the drift's spark, a lap. Eight sounds the owner had already approved, 48 kB, no music. Building them, the sound builder finds that games on a home network had been silent since the band went in: that server refused to hand out the sound files. |
| 23:25 | Both of the owner's changes are live, 24 minutes after he wrote them. The phone's first card now asks "How do you steer?": tilt, or a stick that is a whole joystick, and under which thumb. In the same push a leak is closed that the reviewer had found in the menu: a second tap within a sixth of a second of opening the menu went through it, and could throw a drink. |
| 23:39 | The lead builder's answer to "you hardly steer" is on the main branch, switched off: pink bubbles painted on the inside of a bend, which fill the drift's pressure sooner for whoever aims at them, a kart that carries its heading out of a bend for a third of a second, and, as a second variant, a little more speed on the plain straights. 3,240 simulated races say it rewards aiming and leaves the comfortable line alone. Whether a player feels that is another question, so two critics from the other two model families now drive three builds called A, B and C, without being told which is which or what was changed ([their brief](critics/brief-round-3.md)). |
| 23:50 | The reviewer reads the new first card and finds one more way into a wall: a phone locked upright that reloads in the middle of a race steered full left for a quarter of a second, while the card asking to turn the phone still covered the controls. Fixed and read again within twenty minutes. Every fault the reviewer found in the phone tonight was found with a simulated hand; what a real hand finds is the owner's to say. |
| 00:35 | The blind comparison is in: both critics rank the two builds with bubbles above the game as it stood, and want one more race 8 and 8 or 9 against 6 and 7. See Round 3 below. |
| 00:43 | The phone maintainer (GPT-6.3 Astra) reads the sound builder's three commits of the evening, the last Claude-written code nobody else had read: no blocker, four findings, all fixed in one commit. A phone that had been out of reach for a second played its sounds late, all at once; now a sound older than 0.3 s is dropped. |
| 00:52 | The reviewer's third read ([the report](review/game-round-3.md)), of everything the GPT-family builders wrote since the second: nothing critical or major. The switched-off experiment is inert (540 simulated races and ten in a browser matched the build before it), the analog axes cannot put a kart where keys cannot, and every place now shows the same finish time. Three minor findings; the first is that lifting off the gas after a pop is faster than holding it, by up to a second a lap in the heavy kart. Still unread by another family at this hour: the Claude-written drawing and scenery code, which the Claude reviewer had only skimmed. |
| 00:57 | Two answers to the comparison land in the same minute. The lead builder mends what the critics found in the bubbles: tyres count and not the kart's centre, a near miss says CLOSE!, a can that is already full gets a longer pop from the paint, a kart that drives over them without drifting gets a splash of fizz and "DRIFT HERE!", and the hint retires after two successes. And the track builder, told that neither critic had noticed the lamp stakes but both had said why one course felt faster ("pipes close to both rails, arches overhead"), takes the stakes out and stands big things close beside the plainest straights: bendy straws that cross over the Bay's landing straight, parasols as tall as a house, steam mains, a moored regatta, party hats. |
| 01:12 | The owner is asked whether the bubbles go on for everybody, with a picture and both links. Until he answers the game drives as it did. |
| 01:13 | The last unread code is read: the phone maintainer (GPT-6.3 Astra) takes an hour over the Claude-written drawing, scenery and sound code, as a risk read and not a matter of taste. Nothing that stops the game on the six courses; six passes through every course and 108 resets leave the counts of geometries, textures and shaders flat. And one thing nobody had seen: during the shot of the finish line the drivers were updated 222 times a frame, so the acting made for that moment (the craning, the cheer, the loser's shock) raced by 37 times too fast and showed as twitching. The artist had judged it from still pictures. Fixed in the same hour, with a missing-file fault in the sound (one absent file kept all 64 from loading) and four smaller ones. With this every part of the game has had a reader from a model family other than the one that wrote it; the fixes made after those reads have only their authors' tests. |
| 01:22 | The track builder closes its part of the read and goes looking for a stall of a fifth of a second that the reader saw twice near the start of Midnight Pop. It writes a tool that names what happened in each slow frame; three more runs on the machine that showed it do not show it again, with and without sound. "Not proven either way: three clean runs do not rule out a rare one." |
| 01:52 | The reviewer's last three findings are closed. Lifting off the gas after a pop no longer beats holding it: every full-throttle run in 3,240 is unchanged to the byte, and the trick's gain, up to 1.1 s a lap, is gone. Records get fresh keys, so nobody's saved time is judged by new rules. |
| 01:59 | The finish gets a second reader. Before the artist's card is closed, the director asks for another model family on the fix of 01:13; the phone maintainer (GPT-6.3 Astra) finds five more faults in the acting, none that stops a game: a head that snapped round when a race began in the middle of a hello, a beaten driver looking away from the winner, heads that jerked on Midnight Pop when dismay turned to cheering, an iris that closed on empty road in a rematch, a gamepad button that did not open the replay. All five fixed and confirmed by the reader. One of the artist's own tests had pinned the wrong look at the line and had to be corrected with the code. |
| 02:00 | The producer writes the report. Eleven hours after the owner's wish was read: six courses, four modes, three karts, seven drinks, six drivers, 78 sounds, phones as controllers through a server of our own, and 171 commits. Open, and his to answer: the phone in a real hand, the bubbles, a pair of goggles. |
| 02:12 | The lead warms the field before GO, on the track builder's lead: karts and drinks that used to be sent to the graphics card in the middle of the first lap are now there at the countdown (21 uploads in the opening ten seconds of Midnight Pop, now none). The rare long frame with four views is still there: three in 577 over 40 ms on the live game, the worst 100 ms, with nothing new loaded in any of them. "No claim of locked 60." |
| 09:11 | The owner, the morning after, about the controller he asked for and then asked to change: "Bra som den är nu." Good as it is now. Until then it had only been driven by simulated phones. |
| 09:39 | The owner says yes to deleting the first controller, the slider and four pedals he found hard to use the evening before. Its builder is started again and takes it out: 206 lines of the page go, and every phone test that drove it is moved to the tilt pad, each of the four simulated phones coming in its own way (tilting, joystick, left thumb without a sensor, and one that still has the old choice stored). Moving the tests finds one fault in the new pad: a thumb already steering when the page stopped waiting for a motion sensor lost its steering until it moved. |
| 10:06 | The owner has played on a real computer with real phones in real hands, for the first time, and sends five points in his own words. "There is no sound from the computer unless you click somewhere inside the tab. Good sound from phone." The drink you hold must be clearer, "with good icons", and "can we hold the power up in the hand instead?" of the can that shows the drift. The phone should not ask whether you tilt or use the joystick: "just run them both all the time?" Arms go through legs when the drivers bow and sulk on the podium. And "pressing garage on the end race screen seems to restart the race?" None of the eight critics, the three code reviews or the simulated phones had found any of the five. |
| 10:09 | The five points are dealt out. The artist, started again, gets the arms and the icons; the pad builder gets both ways of steering at once; and since the lead builder was stopped in the night, a new GPT-6.3 Astra builder takes over its files for the sound and the Garage button. The icons and the drink in the hand are a change of look, so they are built behind a switch and shown to the owner first. |
| 10:11 | A fresh GPT-6.3 Astra reader has read the removal of the first controller: nothing critical, eleven findings. The major one it found by doing it: on a square screen the "turn your phone" card cannot be dismissed, and the phone steers the kart from behind it. Six of the others are tests that the move to the new pad had made weaker, one of them an assertion that could no longer fail because the thing it looked for was gone. |
| 10:18 | The first two of the owner's points are fixed, ten minutes after the new builder started: the big screen now says that it needs one click or key press for sound, for as long as its sound is not running, and Garage on the results screen has a button of its own. |
| 10:25 | Two more points from the owner. "When steering the arms are also through the legs." And the races are too short to learn a course: "3-5 laps depending on the length of the course should do it." |
| 10:39 | The arms. The artist does not look for them by eye: a new tool steps every act of all six drivers in all three karts at the pace of their springs and lists where a limb is inside something else. It finds 2,387 places that last a quarter of a second or more, 1,878 of them deeper than 10 cm, in all 59 acts; in the bow the arm was 20 cm into the leg for 2.4 seconds. After the fix 32 are left, none deeper than 10 cm. Legs are now placed before arms, and each limb goes round what is already there. |
| 10:57 | The drink in the hand, and seven icons, behind a switch that is off until the owner has seen them: each icon is one thing from the soda fountain doing what the drink does to somebody. The can that showed the drift pressure is gone from the hand, as he suggested. He is asked a few minutes later, with before-and-after pictures and a link. |
| 11:14 | The Claude Opus reviewer has read the sound hint and the Garage button, in Chromium and Firefox: both faults fixed, three small findings (press M first and the sound starts muted, and stays so on the next visit). And a caution: only the mouse click on the word Garage was ever broken; the phone's button worked. "If they pressed Garage on a phone, this commit doesn't explain it." The pad builder is asked to try the phone's side harder. [The review](review/game-round-4.md). |
| 11:16 | Races get their laps. Courses under 1,060 m run five, up to 1,200 m four, the longest three: Moonjuice Marina and Midnight Pop 5, Splashcap Bay and Boilworks 4, Highpour Falls 3. A race at the middle speed now takes 1:07 to 1:36 instead of about 0:40, and a whole Fizz Cup is 21 laps and seven minutes of driving. The first simulations at the new distance left 176 computer drivers unable to finish in time, so those far behind now recover gradually; in the last 540 simulated races none failed to finish, and the driver who only holds the gas came sixth in all 135 of his. Drinks alternate and move a lane each time a rack's menu returns. Old records stay where they are; the new distance gets new keys. |
| 11:47 | The reviewer's three small findings on the sound hint are fixed: the first M only turns the sound on, the hint says "Click for sound" and also explains a saved mute, a volume of zero and sound files that failed to load, it no longer covers the clock in the finish shot, and a third quick click on Garage does nothing more. The Garage check now runs without the hint check, and on the old version it fails exactly at the mouse click. |
| 12:00 | The GPT reader has read the arms and the icons, and both reads change what can be said. **The arms:** "Substantial improvement, but the owner's arm-through-leg problem remains reproducible during play. The measurement overstates its coverage." Drifting while being towed puts the arm 13 to 21 cm into the leg on all six drivers, and the tool that reported "none deeper than 10 cm" added up moments that were not connected and grouped away 82 deep contacts. **The icons:** the pictures work and none resembles another game's, but the switch that was to keep them out of the game changes the acting when it is off: in linked drifts one hand ends up to 70 cm from where it was. Three more: the drink follows a driver onto the next starting grid, a frozen driver keeps it in the finish film, and a computer driver can be seen throwing another drink than the one it used. |
| 12:07 | The Claude Opus reviewer has read the laps. Drinks, cues, phones and records are right; of eleven faults it planted, the tests caught ten. One real fault: the race is still cut ten seconds after the first player on the screen finishes, and with twice the distance the slower friend on the sofa no longer makes it. In the real game the second player was cut 27 m from the line; in 60 simulated four-seat races a loosely driven kart was timed out in 37, against none before. Back to the builder. The review is appended to [round 4](review/game-round-4.md). |
| 12:11 | Tilt and stick both steer, and the start card asks nothing, as the owner suggested. One of them has the wheel at a time, the one last used on purpose. The same commit answers the reader's eleven findings on the removal of the first layout. It was finished twice before and lost both runs to other builders publishing first; the producer held everybody else back for the third. |
| 12:12 | The artist confirms both by its own measurement and asks the producer not to tell the owner that the arms are fixed. The tool is rewritten to play real rounds through the game's own step, every frame, counting only unbroken contact: 132 acts, 179,676 frames. Last night's version: 5,525 contacts lasting a quarter of a second or more, 4,643 of them deeper than 10 cm. After the morning's fix: 161, of which 96 deeper than 10 cm. Most of it was taken away; "none" was wrong. The tool also finds things nobody had named: the head goes into the kart when a rewind hits in a drift, and legs go through the wings in flight. |
| 12:50 | The GPT reader on the two ways of steering: all eleven earlier findings closed, and four new ones in the hand-over between tilt and stick, each a way for the phone to steer against the driver's hand. In one, only the gas changes: the thumb slides down from full gas and the kart goes from a gentle right to almost full left. The pad builder confirms all four and writes the fixes. |
| 12:55 | The producer finds four answers from the owner that never arrived as messages: they stood in the notes of the task, three of them since 09:17 on a task already closed. Yes to the bubbles for everybody, yes to Zing's goggles on the forehead, yes to a dive of its own for Moonjuice Marina, and at 11:32 "Ja, slå på för alla" to the drink icons and the drink in the hand. Three and a half hours late, the track builder is started again and each yes goes to its builder. |
| 13:00 | Slower friends get time to finish: with more than one player at the screen the race now waits 45, 35 or 30 seconds after the first of them, by speed class, each view shows the seconds left, and whoever has finished watches a live shot of a friend still driving. The loosely driven kart went from 66 timed out in 90 simulated races to none. The commit lands in the middle of another builder's test round, the third round lost that way today; from here the producer runs a queue, one builder testing and publishing at a time, and holds this log back while a round runs. |
| 13:25 | The arms, second time, measured by the honest tool. Contacts lasting a quarter of a second or more, last night / this morning / now: 5,525 / 161 / 4, and deeper than 10 cm: 4,643 / 96 / 0. The four that are left are 5 to 7 cm. For what the owner named: the sulk and plain steering were already in order after the morning's fix, the bow had five short overlaps of up to 8 cm left and has none now. In the same push the icon faults the reader found: the switch no longer touches the acting when off, a new race starts with empty hands, and a computer driver throws the drink it used. |
| 13:45 | The Claude Opus reviewer has re-read both of the GPT builder's fixes: the three findings on the sound hint and the three on the laps are closed, each by doing. A slower friend now gets home with 27 seconds to spare where the old rule cut them 27 m from the line. Six small findings go back, among them that a finished player's phone keeps showing pedals for up to 45 seconds. |
| 13:55 | The hand-over between tilt and stick, second time: the reader's four ways of steering against the driver's hand are closed, with a fifth the builder's own test found on the way. The phone now shows the drink it holds as the game's picture. |
| 14:10 | The GPT reader has re-read the arms and the icons: "Enable the icons by default." All six icon faults are closed, and the fixed switch gives zero mismatches against the morning's acting in 289,152 animation states. The owner's arm-through-leg is gone in the reader's own cases. The measuring tool is not yet as honest as it says: its six tests of a drink in the air never leave the ground. And the cost: the artist had given 0.40 ms a frame for the six drivers, the reader measured several times that, and the artist measures again and agrees, "the 0.40 I gave was too kind". |
| 14:15 | The drink icons and the drink in the hand are on for everybody, two and a half hours after the owner's yes, and Zing's goggles sit on the forehead, five hours after his. The published game is checked with four seats holding four different drinks. |
| 14:50 | The bubbles are on for everybody above the easiest class, as the owner said in the morning: pink paint on the inside of the bends, and the driving that two blind critics preferred the night before. The old driving stays behind a switch with its own records. |
| 15:00 | The Claude Opus reviewer has read the bubbles as the default ([round four, fifth commit](review/game-round-4.md)): correct, no saved record lost or mixed between the two ways of driving, the easiest class the same in every figure. Six small findings. And a figure for the owner: with the bubbles a beginner who drifts wins 60 races in 100 in the middle class, against 37 before. The hub stops the reviewer when it has written its report, and the producer, who is waiting for it to speak, reads the report at 16:25. |
| 15:00 | The hub stops the GPT reader while it waits for the next commit, and a GPT agent cannot be started again. A new reader is started in the same folder, with the old one's four reviews to read first. During the day the hub has also stopped the artist twice, the track builder and the Claude reviewer while their work was with somebody else; those could be woken. |
| 15:30 | Moonjuice Marina has a dive of its own: the harbour from below, with mooring piles, hulls, anchor chains with lamps and lost bottles on the bed, in place of the coral it shared with Splashcap Bay. |
| 16:20 | The new GPT reader has read the phone's hand-over a third time ([its report](review/phone-round-5.md)): the eight faults of the second read are closed, and it has found five new ones in sequences nobody had tried. Four, then five, in the same forty lines. The producer asks the builder what the owner's words, "just run them both all the time", would be without any hand-over at all: the tilt and the stick added together. The builder's answer: six of the nine faults could not exist then. It had assumed a stick driver would be bothered by a phone held askew; nobody had tried. The rule is thrown out and the sum is built. |
| 16:25 | The same reader on the artist's unpublished third pass on the limbs ([its report](review/limbs-round-4.md)): two of three commits accepted, and a race on a seed the artist had not tried puts an arm 17 cm through a leg for one frame. Each of the three rounds has passed its own races and failed on a new one, so the artist now has to show ten unseen races before it is called ready. |
| 16:27 | A finished driver's phone shows "Finished", the place and the seconds the others have left, in place of pedals that do nothing. |
| 16:55 | A blind critic (Claude Opus 5.6, told only that there are two builds that differ in the driving) has driven the bubbles against the old driving for a full programme ([the brief](critics/brief-round-4.md), [its answers](critics/r4/claude-opus-5.6.json)) and chooses the bubbles, eight of ten sure: "the bubble strips turn each bend from a fixed rhythm into a choice of line and release, and nothing got harder for a beginner". It also finds that the tips tell a beginner in the easiest class to drift over bubbles that are not painted there, and that the first strip of the first long bend lies too far out for a driver who hugs the rail as the tip says. |
| 17:03 | The small findings of the reviews are out: the sound hint follows the volume, the pause's volume slider works with a mouse, a player who has put the controller down no longer holds everybody for the whole allowance, and a seat's label keeps off the lap box. |
| 17:10 | The GPT reader's read of the artist's mended third pass ([its report](review/limbs-round-5.md)), on ten races of the reader's own choosing: the deepest contact goes from 33 to 12 cm, places deeper than 10 cm from 42 to 6. The artist's own figure on its own ten races, 10.8 cm and nothing lasting, does not carry over: two lasting contacts are still there, both older than the fix. And the fix has a fault of its own: a limb that finds its way blocked now tries other ways round, and when the best way changes from one frame to the next an elbow snaps a metre and back. Not published until that is out. |
| 17:20 | The steering as a plain sum is built: tilt and stick are added, nothing is remembered and nothing is taken over. Thirty-one tests of who has the steering are deleted, not kept green by other means. The builder's table for the owner: a thumb that wanders a third of the way sideways while it gives gas steers nothing, and a phone that a stick driver lets slip 10° during a race pulls a fifth of full lock until they press Centre. |
| 17:35 | The critic's sunk kart on Highpour Falls is found by the GPT builder at 1,145 m and explained by the track builder: the road is at sea level in the last bend and its bank of 50° put the inside edge 3.5 m under the water for 70 m, so the water was drawn over a kart on the inside lane and the music stayed muffled as if it were diving. A road that is not diving now keeps its lower edge out of the water by leaning less. A new tool lists such stretches on every course and finds one more, 25 m on Twist-Off. Not published yet. |
| 17:42 | The GPT reader on the plain sum ([its report](review/phone-round-6.md)): hold. Every fault of the hand-over is gone or has nothing left to happen in, and in 3,362 pairs of tilt and thumb the steering never has the wrong sign. Five faults remain, in the two things that were kept: where the stick's middle is when the page changes size under a thumb, and where the phone's neutral is (a restart keeps the last race's). They go back to the builder with the question whether the game that is out has them too. |
| 17:50 | The answers to the bubbles review and to the critic are out, with the twelve strokes of Midnight Pop. The strokes: with a page that stalls for 450 ms every fifty frames, the twelve fell on beats 7, 8, 9, 11, 12, 13, 16, 17, 20, 21, 22 and 24, over 4.9 s; now on twelve beats in a row, 3.2 s. With no stall the two versions start the same files at the same beats, rates, levels and places, to the bit. Inside drifts that reach a strip of bubbles in the simulated races: 41 of 174 before, 174 of 174 now. |
| 18:00 | The Claude Opus reviewer on the small fixes ([round four, sixth commit](review/game-round-4.md)): all closed but one. A phone that steers by tilt goes on sending steering when nobody holds it, and the game counted steering as a sign of life, so a phone laid down 8° askew held everybody for the full 35 seconds. The fix is one word taken out of a condition. |
| 18:15 | The limbs' third pass is out, with the elbow snap mended: a limb that is squeezed still tries other ways round, but leaving the way it hung in the last frame now has a price. At the reader's moment the middle of the sleeve moves 24 cm in each of the two frames, against 85 and 122. The artist's claim is the one its own unseen races and the reader's support: about 13 cm at worst for a single frame, where the version it replaces had 46. |
| 18:25 | The Claude Opus reviewer on the bubbles answers and the strokes ([round four, seventh commit](review/game-round-4.md)): both can stay. Without a stall, 3,840 strokes are the same in time, level, side and pitch; with one, the old version left a hole in 40 runs of 40 and the new in none. But the strokes now behave differently in two cases the producer had not been told of and had called "the same sound" to the owner: they stop when the race ends, and they wait through a Still Soda and strike afterwards. The first is what the rules for the shot of the line already say; the second goes back. The owner's page is corrected. And the cure for the critic's strip that lay too far out has put seven others too far in. |
| 18:45 | A phone laid down askew no longer holds everybody at the finish, and a player who drives on after the wait was cut gets the time back. |
| 18:55 | The GPT reader accepts the limbs as published ([its report](review/limbs-round-6.md)): on its ten races, an elbow's own leaps of more than 40 cm go from 131 to 13 and those over 60 cm from 13 to none; five contacts deeper than 10 cm remain, each for a frame or two and each older than the fix. It took four reads. |
| 19:05 | Highpour Falls's last bend is dry: the fix for the sunk kart is out, with the 25 m of Twist-Off the new tool found. |
| 19:25 | Three verdicts from the GPT reader. The dry road edge is accepted ([its report](review/road-edge.md)): in 48 races, 343,544 steps of the physics are the same with it as without, so the driving is untouched as the builder said. The limbs stay accepted. The plain sum is held a second time ([its report](review/phone-round-7.md)): the five faults are closed, and by replay the game that is out has every one of them; four more are found at start-up, at waking a hidden phone and at a restart, and in one of them the game that is out does better. The producer sets the rule for the night: when nothing is left that the published game does better, the sum goes out, with the rest listed. |
| 19:40 | The seven strips that had ended up too far in are moved out again, each to where three ways of driving a bend hit it most often: on the good line they are now hit in 78 to 100 passes of 100, where five of them were under 30. And through a Still Soda the strokes of Midnight Pop strike on as they did when the owner said yes to them, measured on 864 strokes. |
| 19:55 | The Claude Opus reviewer's eighth and last read of the day ([round four](review/game-round-4.md)): both commits correct, nothing that must be fixed. A phone left tilted ends the wait at 12.9 s; gas tapped every few seconds cannot hold the others past the first deadline; a Still Soda thrown at each of the twelve strokes in turn gives 28,872 strokes with no difference from the version the owner heard. That makes eight reads of this builder's work in a day, each answered by a fix that was read in the next. |
| 20:40 | The GPT reader's last two verdicts of the day. Moonjuice Marina's dive is accepted ([its report](review/marina-dive.md)), with two mooring piles to move: from the outside lane they hide a can and a rival at the entry of the bend. The plain sum is held a third time ([its report](review/phone-round-8.md)), on one case: a thumb that lands while the screen still reports the wrong angle takes a neutral that survives when the screen is put right, and five seconds later a turn to the left steers to the right. The game that is out does not do that, so by the rule set at 19:25 the sum does not go out tonight. The fix is one line, tried by the reader; it gets its own read. |
| 20:50 | The producer reports the day to the owner: his seven points and his four yeses are out, each read by another model family and each fix read again; thirty commits to the game since ten in the morning. Not out: the steering as a plain sum. Not tried by anybody: a real phone in a hand after today's changes, an iPhone, a television, a gamepad. |
| 21:20 | The two mooring piles are moved, and the builder, measuring the way out of the bend and the look back as the reader had measured the way in, finds that the row on the left did the same: from the lane a kart drives on, a rival ahead was hidden at 13 places of 38. Both rows now open out towards their bends, and at no place measured is less than 96 per cent of a can or a rival to be seen, counted against the course without the harbour. |
| 21:35 | The GPT reader's fifth read of the plain sum ([its report](review/phone-round-9.md)): the two fixes hold, and it is held again, on a Centre button that leaves the last turn standing when the screen's type changes without a word within two thousandths of a second of the thumb lifting, and on a neutral lost when a phone wakes to a screen that reports the wrong angle for a second and a half. Five reads have each closed what the one before found and found something further out. The producer withdraws the rule of 19:25: "never worse than the published game in any order of events a test can construct" has no end, and nobody knows which of these orders a real phone produces. The reader is asked for a judgement instead of a search: which of the two would it put in players' hands. |
| 22:20 | The owner answers three of the day's five questions: the cup's twenty-one laps and the strokes that stop at the finish are fine, and the Garage button that restarted the race was "the mouse on the computer, could have been the keyboard too". The mouse was mended in the morning; nobody had tried the keyboard. The Claude reviewer tries seventy-seven keys on each result screen ([its report](review/game-round-4.md), last section) and finds the one that fits: an arrow or Tab towards Garage and then Enter starts the next race, since arrows and Tab do nothing there and Enter always means "again". It builds the fix itself, the builder who owned that screen being gone, and the GPT reader will read it. |
| 22:30 | The GPT reader's sixth read of the plain sum ([its report](review/phone-round-10.md)): the three hold, and to the question it was asked this time, which of the two it would give players tonight, it answers the sum: the published game "can reverse steering on a gas adjustment after resize, miss a deliberate reversal, revive full lock after a sensor gap and carry an old neutral through restart", and it weighs those ordinary failures above what the sum costs. It lists twelve things left, each with whether a real phone can produce it; for four the answer is "unknown", since nobody has had one in a hand. The builder gets the machine for the full round. The same reader accepts the moved piles ([its report](review/marina-piles.md)) with two small things: a chain that hides a far rival on the way out, there before the harbour's change too, and three piles that now stand in a rudder, a bottle and a chain. |
| 23:05 | The plain sum is out: tilt and stick added together, nothing handed over, the hint under the gauge gone. Six commits, all fourteen suites on the last of them with nothing red and nothing rerun, and the builder's own phone against the published page on both paths (tilt to the big screen in 10 ms direct, 52 by relay). Its first live check failed, and the fault was the check, written before a race took its neutral at the first grip. Thirty-four of forty-four planted faults were caught on the final tree; the other ten ran only on earlier ones. What the owner asked for at ten in the morning in seven words, "just run them both all the time", took until eleven at night, a rule built and thrown away on the way. |
| 23:20 | Garage by keyboard is out: on the result screen Right chooses Garage, Left "again", Tab swaps, and Enter presses what is chosen; with nothing chosen Enter races as before. Built by the Claude reviewer, fourteen suites green, tried on the published game; the GPT reader reads it next. |
| 23:25 | The GPT reader reads Garage by keyboard ([its report](review/garage-keys.md)) within a quarter of an hour of its going out and finds that it broke the mouse: with Garage chosen by an arrow, a click on "Race again" or "Next heat" opens the Garage, and after a cup's third heat that wiped all six scores. Enter and an arrow inside one frame also press a button nobody has seen light up. The reviewer who built it mends both. |
| 23:50 | The mend is out, half an hour after the fault was found: a click on "Race again" always races and a cup keeps its points; Enter and an arrow inside one frame only choose; the word ENTER stands on the button it presses. The reader's own proposal for the click, tried as written, made a double click start and count the race twice, so the builder did it another way and says so. The reader reads it again. |
| 23:55 | The GPT reader accepts the mend ([its report](review/garage-keys-2.md)): its three are closed, a cup's next heat keeps all its points, two clicks count one start. Left, and no worse than before: two presses of R a tenth of a second apart still count two starts, and the words "ENTER Garage" stand for a moment after R has been pressed. |
| 00:25 | 1 January. The Marina's second fix is out. The track builder, redoing the reader's count, finds that its own figures of the evening were wrong: it had counted four seconds into a race, where the same camera shows in full a rival that a chain hides in a race just begun, and it does not know why. Two anchor chains hid rivals, not one, and are gone; a test of every triangle against every pile finds two lamps, two of the course's own divers and a pier standing in piles, all moved. The claim is now written with its limit: nothing 40 to 115 m ahead or behind shows less than nine tenths of what it does without the harbour, and beyond that the left row of piles still hides a far rival. The artist tries the reader's one-line change for the twins' elbow over fifty races instead of one and finds it no better, so it is dropped. |
| 00:35 | The GPT reader accepts the Marina's second fix ([its report](review/marina-chains.md)) and finds what the builder could not: four seconds into a race the camera had been above the water, which hides everything under it, and posing the camera afterwards did not bring it back, so the chains were never in the picture that was counted. Two overlaps of four centimetres are left for the builder's last commit. A new builder has started on a mode for phones alone, on a card of its own. |
| 01:15 | The owner's last two answers are found in the card's notes, where they had lain since 22:36 and 23:34. To whether the computer drivers should be sharper now that the bubbles let a drifting beginner win 55 to 60 races in 100: "Ja lite mer utmaning", yes, a little more of a challenge. To whether a change to the log or to the tests alone may go out without all fourteen suites: "Ja". The rule goes into the repo's Publishing section with the track builder's next push, with the date of his yes. The track builder withdraws its count of the Marina's sight lines a second time: it had drawn the rival without the game's own per-view pass, and counts again. |
| 01:50 | The Marina's third and last commit is out, and the Publishing rule with it, as a commit of its own. Counted again through the game's own drawing, nothing 40 to 115 m ahead or behind is covered to under nine tenths in 28,083 poses; with the fog on, 78 lose a tenth to a fifth of their pixels to the colour behind them, not to cover. Both jetties turn out to have ended in one of the bay's islands since the day they were built, boats and all, and are a pile shorter. Both of the builder's wrong counts were found by the reader from the other family, and the builder says so. The reviewer has the owner's "a little more of a challenge" ready: the computer drivers of the middle class cruise 2 m/s faster where the bubbles are on, and over 1,200 races the drifting beginner wins 45 in 100 instead of 51. The 55 to 60 the owner was asked about came from sixty races and was too high; he is told. |
| 02:10 | "A little more of a challenge" is out: one number, all fourteen suites green, the published game checked. The hub has stopped the GPT reader after ten reads in one evening, and a reader of that family cannot be woken, so a third one starts in the same folder with the reports of the two before it and reads the night's last two commits. |
| 02:45 | The third GPT reader accepts both: the Marina's jetties ([its report](review/marina-jetties.md)), with an island that reaches into a jetty's last pile on two other seeds, as it did before; and the challenge ([its report](review/challenge.md)), where its own 1,200 races give the drifting beginner 51.3 and then 44.8 wins in 100, the builder's figures to the decimal. The new test does not notice if a cup or a seat the computer has taken over is left without the lift. The producer reports the card: everything the owner asked for on New Year's Eve, and everything he answered that night, is out and read. |
| 04:35 | A mode for phones alone is out, built on a card of its own by a builder (Claude Fable 5.2) who came to the repo at midnight; what follows is that builder's account, not checked by the producer. On 1 January the owner asked for a game played on phones only: one phone is the lobby, and everybody sees their own driver on their own screen. The phone that opens the room runs the whole game under its own pad and is itself the first player, with no network in between; the other phones draw the race themselves from the host's pictures of it, about sixty a second on the unordered stream and words in order for the rest, a button thirty thousandths of a second behind the host on a direct link and fifty by relay. The server runs no game, and neither video nor locked steps were chosen, for the sake of delay and battery. Two readers of different model families read five versions. The security read found that a single word from the host could freeze a friend's phone for good, that the page opened a room without a press, and that every guest fetched the visit counter. The GPT reader found a clock that stood still when it was told on a whole second, and a rule for late pictures that threw a kart twenty metres forward and back, both in the builder's own fixes. Nine commits; thirteen suites and the profile green; the phone suite failed in two of three full rounds on an older fault, a pop that loses its rumble when it falls in the same message as a wall hit, which has a card of its own. The frame rate on a real mid-range phone is not measured, only with a slowed processor in a simulated browser. |

![The title screen with the first of the ink-and-paint drivers](media/build/ink-garage.jpg)

![A title card before the race](media/build/ink-card.jpg)

![Four players, four views, the new cast](media/build/ink-four.jpg)

![The podium: the winner bows, the last one sulks](media/build/podium.jpg)

![The drinks, acted: Hic-Hop, Rewind Root, Bendy Straw (thrown and caught), Still Soda, and the podium for six](media/build/drinks-acted.jpg)

![Highpour Falls, second layout: the road dives through the stream it flew over](media/build/highpour-falls-ahead.jpg)

![The garage with four seats, above the code for the phones](media/build/garage-four.jpg)

![The glass heads as proposed: today on the left, the proposal on the right](media/build/glass-heads.jpg)

![The finish gets its moment: what a critic asked for first](media/build/finish-moment.jpg)

![Midnight Pop: ten gates count the road down to the line and the year](media/build/midnight-pop-sign.jpg)

![Midnight Pop: the leap across the clock](media/build/midnight-pop-clock.jpg)

![The finish acted, four frames of one photo finish: the strain, the line, the cheer, the loser](media/build/finish-acting.jpg)

![After the first critique round: boards on legs, arrows before the bend, pennants over the calm stretch](media/build/roadside-pass.jpg)

![Twist-Off, the ring made for Cap Chase](media/build/twist-off-overview.jpg)

![Highpour Falls from above: the tower, the glass it keeps filling, the bowl round it](media/build/highpour-overview.jpg)

![The glide at Highpour Falls: the road ends and a stream of cherry soda falls across the gap](media/build/highpour-glide.jpg)

## Critique rounds

### Round 1 (19:02–19:36, 30 December)

Three critics, each alone with a frozen copy of the game ([the brief](critics/brief.md)): the title screen, a keyboard, 45 minutes. What they played: commit 1e415e8, with seven drinks, six karts on the road, four courses (Highpour Falls in its first layout) and the ink-and-paint cast. Their full answers: [critics/r1/](critics/r1/).

| | Claude Opus 5.6 | GPT-6.3 Astra | Gemini 4 Neon |
|---|---|---|---|
| Fun | 8 | 8 | 8 |
| **Want one more race** | **7** | **8** | **8** |
| Driving feel | 7 | 7 | 7 |
| Looks | 9 | 9 | 8 |
| Clarity | 7 | 7 | 8 |
| Party | 8 | 8 | 9 |
| Speed at its best | 8 | 9 | 8 |
| Speed on a plain straight | 5 | 6 | 6 |
| Too close to another game | no | no | no |

All three measured 60 frames per second, also in four views. No critical fault. Three major ones, all from the Claude critic.

**To a friend**
- "It's a 40-second kart race between furious fruit in soda cans, right in the browser, and I went from last to first in the final three seconds." (Claude)
- "I was fourth with a second left, fired a bendy straw and won by four metres." (GPT)
- "Way smarter and funnier than a typical browser racer." (Gemini)

**What worked**
- The drinks, which were the winner's weak point in the jury four hours earlier. Still Soda: "the whole picture turned into a sepia silent film while everyone drove past. It's the best idea in the game." Hic-Hop: "made me laugh out loud on Boilworks when I hit Pip and Pip immediately rammed me to pass the hiccups right back."
- The pop that is also a block: "Taking the speed now or holding for a block is my favourite decision."
- The pack: "five karts came in within 0.71 s"; a cup that ended 23, 22, 21, 20.
- The cup: "four people on a sofa would pick this over and over."

**The majors**
1. The finish has no moment: "A hard cut to the podium within about 0.35 s. No FINISH, no moment on the line, even when it was won by 3 metres."
2. The easiest class gives a podium for nothing: "Finished 3rd of 6 without steering, drifting or using a drink. The outer wall carries the kart round every bend."
3. Your own kart can vanish: "The rival filled the space in front of the camera and hid player 1's kart completely."

**The lowest score, and the same from all three: driving feel, 7.** They agree on why. "Normal cornering shouldn't feel quite as rail-guided." "Steering is heavily assisted." "The walls carry you round." A kart that brushes a wall is held there "at 105 km/h with a dead drift bar … while all five rivals vanish ahead". And a plain straight feels 5 or 6 of 10.

**What each would change first**
- Claude: "Give the finish a moment."
- GPT: "Mark the target kart with the drink's symbol and put a verb like REWIND or STEAL beside its portrait. I want to know who will get hit and how before the next bend."
- Gemini: "Fix sticky wrong-way rail grinding and give regular steering a bit more bite away from the outer barriers."

**On originality**, the question every critic is asked. None found a copied character, item, course or name. Two said the same thing about the frame: "Charged drifts, glider wings, underwater roads and a points cup together strongly recall Mario Kart 8. The rubber-hose faces and gloves recall Cuphead." "Both are shared styles, not copies … Keep an eye on the wings plus water plus drift colours together."

**What happened next.** The findings went to the builders in the critics' own words within minutes of each critique: the finish, the walls, the camera and the targets to the lead builder; the blind crest at the Moonjuice Marina tunnel, the dull stretches and the signs to the track builder.

### Round 2 (21:17–21:56, 30 December)

Three new critics who had seen neither the game nor the first round ([their brief](critics/brief-round-2.md), with two questions added: what a wall costs, and what happens in the seconds after the line). What they played: commit dfe2c10, two hours of work after the first round: walls that rebound, the finish with its moment, the higher lens and the glass heads, targets marked before a drink is thrown, six courses with the Cap Chase ring and the new-year finale, the garage for four. Their full answers: [critics/r2/](critics/r2/).

| | Claude Opus 5.6 | GPT-6.3 Astra | Gemini 4 Neon | Round 1 |
|---|---|---|---|---|
| Fun | 8 | 8 | 8 | 8 8 8 |
| **Want one more race** | **8** | **9** | **8** | 7 8 8 |
| Driving feel | 7 | 8 | 7 | 7 7 7 |
| Looks | 9 | 9 | 9 | 9 9 8 |
| Clarity | 7 | 7 | 8 | 7 7 8 |
| Party | 8 | 8 | 9 | 8 8 9 |
| Speed at its best | 9 | 9 | 8 | 8 9 8 |
| Speed on a plain straight | 6 | 6 | 5 | 5 6 6 |
| Too close to another game | no | no | no | no no no |

**To a friend**
- "We came fifth and sixth and still needed the finish camera because we were 37 ms apart with two bendy straws in play." (GPT)
- "Fruit in soda-can karts knocking each other from first to last on the finish line, and a whole cup takes three minutes." (Claude)
- "Fizz Fenders looks like a playable 1930s soda commercial and nails couch-party chaos with genuinely clever item counterplay." (Gemini)

**Did the first round's majors hold?**
1. The finish: "Race cut to Pip's grin at 43.876, then within three seconds Bram stood on gold and Pip sat on the floor."
2. Gas alone: last for all three, by 15 to 19 seconds. "Holding gas and nothing else cannot win."
3. The walls, which the brief now asked about: "a brush sparked, 109 to 92 km/h, back to 108 about half a second after letting go." "Never stuck: steering away freed me in under half a second. Fair."
4. Nobody lost sight of their own kart behind a rival or a head. What hid the road this time was scenery (below).

**The one major: a rock in the road.** "On Highpour Falls a rock pillar stands through the road in the bend after the waterfall. You drive through it and the view goes flat pink for a moment." No critic had driven this layout of the course before. Every suite passed over it, because a suite asks whether the kart gets round, not what the player sees.

![A critic's picture: the pink rock on Highpour Falls](media/build/critic-rock-in-road.jpg)

**What all three still say.** The driving is kind to the point of driving itself. "One drift rhythm works in nearly every bend, so you hardly steer." "Normal cornering [feels] slightly on-rails." "On a straight … the road holds your heading and the scenery does most of the work." And a straight still feels 5 or 6 of 10. The lead builder's answer is an experiment behind a switch: pressure that builds sooner on a braver line, and a kart that carries a little of its own heading out of a bend. It goes in only if a fresh critic prefers it.

**What each would change first**
- Claude: "Take the rock pillar out of the road on Highpour Falls. After that: give the bends more than one rhythm, so that steering matters."
- GPT: "Fade overhead objects as soon as they come between the chase camera and the kart" (the countdown boards of the new-year course, built an hour before the round).
- Gemini: "Make base driving punchier and less on-rails … and hold the 3-2-1 countdown until the vintage title card clears."

**The best moments** of two of the three were on Midnight Pop, the course the owner had asked for an hour before the round: "6th to 1st in a second off one max pop, over the clock face, then down the countdown to win by 0.3 m."

### Round 3: three builds, no names (23:45–00:35, 30 to 31 December)

All three critics of the second round had said the same thing about the driving: "one drift rhythm works in nearly every bend, so you hardly steer." The lead builder's answer was on the main branch behind a switch. Simulations said it rewarded aiming. To find out whether a player feels it, two critics from the two model families that had not written it drove three builds called A, B and C, the same programme in each, without being told which was the game as it stood or what had been changed ([their brief](critics/brief-round-3.md), [their answers](critics/r3/)). B was the game as it stood, C the bubbles, A the bubbles with a little more speed on the straights.

| | Stock (B) | Bubbles (C) | Bubbles and speed (A) |
|---|---|---|---|
| Driving feel (Claude, Gemini) | 7, 7 | 8, 8 | 8, 8 |
| Want one more race | 6, 7 | 8, 8 | 8, 9 |
| A plain straight | 6, 6 | 6, 6 | 6, 7 |
| Ranked | last, last | second, second | first, first |

- Both found the bubbles in the first bend and understood them without being told. "They turn a bend you hold into a bend you aim at." "The pads act like a friendly painted racing line showing where to aim … never punishing them if they miss."
- Of the game as it stood: "by the second race each bend was the same bend."
- Between the two experiments one critic could not find a difference in 23 minutes of trying, with identical key presses ("a coin toss"); the other measured it, "+3–4 km/h flat, +8–9 km/h climbing", and preferred it.
- And what the simulation could not have said: "Started the drift at the bend entry and held it over the patch: the meter was already gold, so the patch gave nothing and wrote nothing. The most natural way to drive gets no reward."
- An answer nobody asked the builds for: both said the straights of Highpour Falls feel faster than those of Splashcap Bay at the same speed, because pipes, arches and water pass close by. The lamp stakes tried on the Bay that evening were not mentioned by either.

The faults were mended within the hour (the picture is from after: a can that was already full, and what it now gets). The switch stays off until the owner has seen it: it paints every road. The mended version has not been driven by a critic.

![The bubbles on Splashcap Bay, after the critics](media/build/seams-long-pop.jpg)

The same straight of the Bay before and after the track builder's answer, from the driver's seat:

![Bendy straws over the Bay's landing straight](media/build/roadside-bay-straws.jpg)

### The phone, second try (22:09, 30 December)

The first controller, a slider and four pedals, and the one the owner asked for after holding it: tilt to steer, Drink and Drift under the left thumb, a stick for gas and brake under the right. The first one stays in the menu until he has said which he keeps.

![The first phone controller](media/build/first-pad.png)

![The tilt controller](media/build/tilt-pad.png)

And the garage on the phone, half an hour later:

![Choosing driver and kart on the phone](media/build/phone-garage.png)

The owner held it and asked for two more things: a stick that also steers, and a choice of side. The first card after that:

![The phone's first card](media/build/phone-start-card.png)

![The joystick under the left thumb](media/build/phone-joystick-left.png)

### The owner plays (31 December)

Arms through legs, as he saw them: the bow, the sulk and plain steering in a bend, the night before and after the second fix.

![The bow, before and after](media/build/bow-before-after.jpg)

![The sulk, before and after](media/build/sulk-before-after.jpg)

![Steering in a bend, before and after](media/build/bend-before-after.jpg)

Both ways of steering at once, here with the stick in charge:

![The phone with the stick steering](media/build/pad-both-steer.jpg)

Moonjuice Marina's dive, before and after:

![The Marina's dive, before and after](media/build/marina-dive-before-after.jpg)

A mooring pile in that dive hid a can and a rival from the outside lane, and was moved:

![The Marina's piles, before and after](media/build/marina-piles.jpg)

Two anchor chains fewer along the deep straight, for the same reason:

![The Marina's chains, before and after](media/build/marina-chains.jpg)

The inside of Highpour Falls's last bend, where a blind critic saw a kart under the water:

![Highpour Falls, the inside of the last bend, before and after](media/build/highpour-waterline.jpg)

The seven drink icons as proposed to him, and the drink in the hand in one quarter of a shared screen:

![The seven drink icons](media/build/drink-icons.jpg)

![The drink in the hand, before and after](media/build/drink-in-hand-quarter.jpg)

## Bloopers

- **A rule nobody asked for (31 December).** The owner's words about the phone were "no need to ask for control via tilt or joystick, just run them both all the time". The builder made a rule for which of the two has the steering and when it changes hands, with marks at 60 and 90 per cent and at 20 degrees, and the producer accepted it without asking what the plain reading would do. A reader of another model family found four ways for the hand-over to steer the wrong way, then five more in the fix. Only then did the producer ask the question, and the builder's answer was that six of the nine faults cannot exist if the two are simply added together. The rule and thirty-one tests of it were thrown out the same evening. The sum was then held three times for faults in what it kept, the phone's neutral and the turning of its screen, and it went out at eleven at night, when the producer stopped asking the reader whether any order of events could be found where the published game did better, a question with no end, and asked which of the two it would give to players.

- **The fix that passed its own races (31 December).** Three times the artist's fix for limbs through limbs passed every race it was measured on and failed on the first race somebody else chose: the tool counted too kindly; a seed nobody had tried put an arm through a leg; the races called unseen turned out to share their first ten seconds. From the third round on, a fix was only called ready when it held on ten races picked after the last change, and the reader picked ten of its own.

- **Five things nobody had found (31 December).** Eight blind critics, three code reviews by another model family and the simulated phones had been over the game when the owner sat down with a real phone in front of a real computer. He came back with five things none of them had found, the first being that the game was silent: he had joined with a phone, so the browser tab had never been clicked, and a browser plays nothing before that. No check of ours had asked whether the big screen makes a sound when only phones touch the game.

- **The acting nobody saw (20:27 to 01:13).** The artist built a finish: everyone cranes for the line, the winner stretches into a cheer, the beaten one jumps and slumps. It was checked in still pictures, shown to the owner in a still picture, and met by critics who look mostly at still pictures. In motion it had never played: the race behind the shot restarted every driver in every frame. A reviewer from another model family found it five hours later by counting updates. "My earlier reports of this acting rested on still pictures, which hid the fault."

![The finish, before and after: the top rows are what played](media/build/finish-acting-before-after.jpg)

- **Races nobody was watching (21:30).** All evening two builders had run their test suites on the owner's laptop, each suite starting browsers that drive real races. No browser was muted, and nobody had thought of it, because every agent's own machine is silent. When the owner sat down to play, the game's sound "came and went" and went on after he closed the tab. He was, at least in part, hearing the tests (the game had a fault of its own too, found the same hour). A test that was killed also left its browser behind, still racing. Both are fixed, and the rule is now in the builders' file: no test may make a sound on the machine it runs on.

- **Simulated phones and one hand (21:30).** The phone controller had passed every test: four simulated phones at once, lost connections, sleeping screens, two transports. Then the owner picked up a real phone and found in minutes that steering, gas, drift and throwing are too much for two thumbs on glass. No simulated phone has thumbs.

- **The rock every suite drove through (21:31).** Twelve suites passed over Highpour Falls with a cliff standing through the road, because a suite asks whether the kart gets round, and the kart did. A critic asked what the player sees.

- **One finding, two fixers (19:54 to 20:40).** The producer gave the code review's one major finding to the lead builder, then to the new phone maintainer, and told the lead it was no longer its job. That message waited fifty minutes: a Codex agent reads its mail only when it stops. Both fixed it.

- **The builder who never heard (14:57 to 17:30).** At 15:45 the producer moved the jury's snapshot from 17:30 to 16:30, "only if all four builders say yes". Three said yes. The fourth, the Codex builder, had written "no more changes planned" at 15:27, and the producer took that for a yes. But its harness delivers messages only when the agent rests, and it did not rest: it shipped a grand prix, a time trial, a battle mode, counter-play, a slow-motion finish camera and sixteen archives, signed the last one "FINAL for the 17:30 CET cutoff", and then read, all at once, three messages telling it the snapshot had been an hour earlier. The jury had played its eighth archive. It won anyway.

- **Answers that did not arrive (15:45 and 16:37).** The owner answered both of the producer's questions within minutes, with a tap. Neither answer reached the producer, who found them an hour later in the notes of the task. Both said what the producer had assumed. It happened three more times in the evening (the sound, the glass heads, the tilt controller): each time the producer found the answer in the task's notes, between eight and thirty minutes late.

- **Two Claudes, one idea (15:10).** Asked for an original world, Claude Opus 5.6 and Claude Fable 5.2, in separate folders and without a word between them, both invented a brass band: band animals racing polished brass instruments, a drift that is a held note swelling from mf to fff and blown out of the bell as a boost. Opus was six minutes earlier. Fable had to find another world.

- **The folders that were not there (14:57).** The producer made a folder for each builder and asked for an agent in each. Three were refused: a folder is only offered once the machine has listed it, and the list was a day old. They started three minutes late, one level up.
