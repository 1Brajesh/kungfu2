# KungFu 2 — plan

A new 2D kung fu fighting game in which every fighter and every scene is drawn by code while it runs. There are no image files.
It is separate from the original KungFu (kungfu.brajesh.com, sprite sheets) and borrows that game's ideas, not its art.

## Choices made
- **Look:** clean cartoon. Dark outlines, flat colour with one hard shadow edge, faces and outfits, and comic hit stars and words (POW!). Option B in `mocks/look-styles.html`.
- **Where it runs:** in the browser, on Cloudflare like Starwake (`kungfu2.brajesh.com`).
- **Fighters:** one fighter body first, in two outfits (white gi and blue gi). More fighters come once the motion feels right.

## How it's built
- Plain HTML and JavaScript (ES modules), drawn on a `<canvas>`. No libraries and no build step, the same as Starwake.
- The game is drawn at 960×540 and scaled to fit any window, keeping its shape and staying sharp on Retina screens.
- The game updates at a steady 60 times a second, so it plays the same on every screen. This is also what online play will need later.
- To run it locally: `python3 -m http.server -d public 8000`, then open http://localhost:8000. ES modules don't load from a plain `file://` page.
- To deploy: `npx wrangler deploy`, which serves `public/` as static files and runs `worker/index.js` (the online relay) for `/ws/…`.
- To test online play locally: `npx wrangler dev` (http://localhost:8787 runs the relay too), then open two browser windows.

### Files (`public/src/`, plus `worker/index.js`: the relay for online play, one Durable Object per room)
| File | What's in it |
|---|---|
| `config.js` | Screen size, bone lengths, colours, speeds |
| `rig.js` | Poses, moves (keyframes over time, including the four signature moves), the skeleton maths, leg bending |
| `fighters.js` | The roster: each fighter's size, stats, colours, look and signature move |
| `fighter.js` | One fighter: actions, combos, jumping, rolling, footsteps, ribbons, health, guard, hit checks |
| `draw.js` | Draws a fighter from its skeleton, plus the skeleton view |
| `stage.js` | The list of stages |
| `stages/temple.js`, `bamboo.js`, `rooftop.js` | One stage each: background, foreground, moving scenery, reactions to big hits, the light on the fighters |
| `stages/common.js` | Helpers the stages share (seeded random, hills, clouds, springs, falling leaves) |
| `fx.js` | Hit stars and words, flying bits, speed-line bursts, shock rings, dust, screen flash, strike streaks |
| `input.js` | Keyboard |
| `hud.js` | Health bars, guard (blue) and signature (gold) meters, names, banners, the controls line |
| `menu.js` | Title, pause and match-over menus (keys, mouse and touch), the logo, the controls card |
| `touch.js` | On-screen controls for phones: floating stick, six buttons (SPECIAL fills with the gold meter), pause; they press the same keys as the keyboard |
| `audio.js` | Sound and music: Web Audio, variation, panning, music muffle and dips, K.O. slow-motion sound |
| `net.js` | Online play: the WebSocket to the relay, room codes |
| `ai.js` | The computer opponent: sees you a moment late, spaces, attacks, blocks, ducks, jumps and punishes misses |
| `main.js` | The game loop, the screens (title, fighter select, match, practice, online lobby), rounds and timer, hit-freeze, shake and zoom, K.O. |

### How the fighters move
- Each fighter is a **jointed skeleton**: hip, torso, head, two arms and two legs. Angles are measured from straight down, and + means toward the opponent.
- **The upper body is keyframed.** A move is a short list of poses with times (wind-up, strike, hold, recover), blended smoothly. A move starts from wherever the body happens to be, so moves flow into each other.
- **The legs work out their own angles from where the feet are** (two-bone IK). The feet are planted on the ground and only move when they take a step. A small step planner decides when a foot is too far from where it should be, then lifts it and puts it down in an arc. Walking, being knocked back and stepping into a punch all come from this one rule, so the feet never slide.
- **The fist or foot is the hit point.** A hit lands when it touches the opponent's body capsule (shown in the skeleton view).
- Kicks drive the kicking leg by keyframe while the standing leg keeps using IK; each leg blends between the two. Keyframed feet slide along the floor instead of going through it.
- Rolls and falls rotate the whole body, and the body drops until its lowest point touches the ground, so lying down and getting up need no hand-placed heights.

## Controls
| Action | Keys |
|---|---|
| Walk | A / D or ← / → |
| Jump | W or ↑ |
| Crouch (ducks under punches) | S or ↓ (hold) |
| Punch, press again for a 3-hit combo (jab, cross, uppercut) | J |
| Kick | K |
| Heavy kick (knocks down) | L |
| Sweep (low: gets past a standing block) | S + K (or S + J) |
| Block (hold; wears the guard meter down) | I |
| Roll (through the opponent if you hold toward them, otherwise away) | U |
| Flying kick / down smash (in the air) | K / J |
| Signature move (when the gold meter is full) | Space or H |
| Pause menu (resume, restart, sound, main menu) | Esc or P |
| Sound on/off (title and menus only: in a fight M is too close to J and K). On a phone: the SOUND ON/OFF button in the title's corner, or ALL SOUND in the SOUND menu | M |
| *Practice only:* change what the opponent does (stand, block, crouch, jump, CPU) | T |
| *Practice only:* CPU level Easy / Normal / Hard | 1 / 2 / 3 |
| *Practice only:* change stage | B |
| Skeleton view | ` (backquote) |
| Slow motion | O |

URL options for testing: `?soundlog` (records every sound played in `window.__sounds`), `?touch` (show the touch controls on a computer), `?rig` (skeleton on), `?slow`, `?fight` (skip the title, straight into a match), `?mode=Block` (straight into practice; Stand, Block, Crouch, Jump or CPU), `?level=Hard`, `?demo` or `?demo=Hard` (the computer plays both sides), `?stage=bamboo` or `?stage=rooftop`, `?p1=bo&p2=yue` (fighters: kai, rin, bo, yue; p2 can be random). Test scripts can set `window.__hold = true` and step the game with `__kf.step(1/60)`.

### Fighting rules (step 2)
- Health 100. Jab 6, cross 8, uppercut 12, kick 10, sweep 8, flying kick 14, down smash 16, heavy kick 20.
- The uppercut, heavy kick and down smash knock the opponent down; any hit in the air does too. A knocked-down fighter can't be hit until they're back up.
- **Guard meter:** each blocked hit costs 3× its damage in guard and still lets 20% of the damage through. Guard comes back after 0.6 s without blocking. At zero the guard breaks: the fighter staggers with dizzy stars and is open to a hit. Blocking needs at least 25 guard.
- The sweep is low, so a standing block doesn't stop it; jump over it instead. Crouching ducks under punches.
- The first part of a roll can't be hit. A roll can be used once a second.
- Hits are checked along the whole path the fist or foot moved in each update, so fast strikes can't skip through a limb.
- K.O.: slow motion, a banner, and the round resets after 3 seconds.

### The computer opponent
- It presses the same buttons a player does (it returns the same intent as the keyboard), so it follows every rule: button buffer, combo timing, roll cooldown, guard meter.
- It sees you a moment late (Easy 0.4 s, Normal 0.26 s, Hard 0.17 s). It can't react to a jab in time, so it guards ahead of time when you are close, and reacts to slower attacks (heavy kick, jump-ins).
- It knows the measured reach of every attack against a standing and a crouching fighter, and judges distance with some error (more on Easy), so it sometimes swings from too far.
- It walks to a spacing it picks, steps in with combos or kicks, sweeps a blocker, kicks or down-smashes a croucher, jumps in, backs off when its guard is low, and rolls out of a corner.
- It hits back when you miss, land from a jump or have your guard broken. On Hard it finishes combos only when the first hit lands, and links a kick into the heavy kick.
- It remembers what you use most: if you keep sweeping, it jumps in with the down smash more.
- Tested by script: every level beats a player who does nothing, holds block or spams jabs. Easy loses to sweep spam and jump-kick spam. Normal and Hard beat jump-kick spam most of the time and break even against sweep spam.

### Effects (step 3)
- **Streaks:** punches leave comic speed lines above and below the arm; kicks leave a white crescent smear along the arc of the foot. They are drawn only while the strike goes out (from the chamber to the end of the strike window).
- **Hits:** the freeze grows with the blow (0.05 s plus more for heavier hits; 0.14 s for knockdowns and guard breaks; 0.3 s for the K.O.). Big hits add radiating speed lines, a shock ring, a bigger word, a brief zoom toward the hit and a short white flash. Flying bits go the way the blow travelled.
- **Dust:** fast footsteps, jump landings (more for higher falls), skidding back from a hit, rolls, and a big cloud when a knocked-down body hits the floor (with a small shake).
- **K.O.:** after the impact freeze the game drops to about a fifth of normal speed and eases back over 1.8 s while the camera closes in on the falling fighter.
- Fighters report events (step, land, skid, roll, slam) in `f.events`; the game loop turns them into dust, so `fighter.js` draws nothing itself.

### Stages (step 4, then more)
Eight stages, in this order in the STAGE menu: the four painted backdrops from the original game (waterfall cliffs, the default; lantern grove, palace terrace, mountain shrine), then the four drawn in code (temple courtyard, bamboo forest, rooftop at night, snowy pass) in `public/backdrops/`, with moving bits drawn on top (`stages/painted.js`: floating motes or embers, falling leaves or petals, drifting mist, glowing lights, waterfall spray, birds that fly past and take off at big hits). Each painting has a floor band the fighters' ground line falls on, so it is drawn full-screen as it is; it loads only when its stage is first used. Since the paintings aren't code, the title now says "Every fighter drawn in code".
- **Bamboo forest** (redrawn because the first one looked like prison bars): clumps at three depths (far ones short and pale with leafy crowns), a clearing with a path toward a warm glow, a leafy canopy hanging thick at the sides, slanting light, a stone lantern, a mossy rock and a bamboo water spout that fills and tips over.
- **Snowy pass**: snow falling in two layers, prayer flags fluttering on a line, snow-capped peaks, pines, a little shrine; feet kick up snow; big hits knock snow off the pines and whip the flags.

Each stage draws a background and a foreground, moves its own scenery, reacts to big hits, and sets the light on the fighters (a colour multiplier on their palettes), their shadow and the dust colour. B switches stage.
- **Temple courtyard** (sunny): drifting clouds, swaying cherry trees and lanterns, falling petals. Birds sit on the top roof, peck now and then, fly off at a big hit and come back about five seconds later. Big hits also shake petals loose and swing the lanterns.
- **Rooftop at night**: twinkling stars, a shooting star now and then, clouds crossing the moon, city windows switching on and off, fireworks going up behind the city, a string of glowing lanterns across the top that swings on big hits, and fireflies. The fighters are lit moonlight blue.

### Screens, rounds and menus
- **Title:** the logo over two computer fighters sparring on the chosen stage. Menu: Fight, Practice, CPU level, Stage (or Random), Controls. Arrow keys or W/S to move, A/D or ←/→ to change, Enter/Space/J to pick; mouse clicks and taps work too (left or right half of a choice goes back or forward). The level and stage are remembered in the browser.
- **Match:** best of 3 rounds against the computer. Each round opens with ROUND 1 (or FINAL ROUND at one win each) and FIGHT!, and lasts 60 s. A K.O. wins the round; at time up the fighter with more health wins, and equal health is a draw that counts for neither. The round winner strikes a victory pose. Round wins show as dots by the health bars. After the match: YOU WIN! or YOU LOSE with Rematch and Main menu.
- **Practice:** no timer or rounds; a K.O. starts again. T, 1/2/3 and B work here only.
- **Pause** (Esc or P in a match or practice): Resume, Restart, Main menu.

### Touch controls (phones and tablets)
- They appear the first time the screen is touched, and go away again if a real keyboard is used. A mouse never turns them on.
- **Left half of the screen** (including the dark bars beside the game): a floating stick that starts wherever the thumb lands. Left/right walk, up jumps (up-left/up-right jump that way), down crouches. Down + KICK is the sweep.
- **Bottom right:** PUNCH (tap again for the combo), KICK, HEAVY, BLOCK (hold) and ROLL. A finger can slide from one button to another. In the air PUNCH and KICK do the down smash and flying kick. Android phones give a tiny buzz on each press.
- **Pause** button under the timer. In practice, the pause menu also has Opponent, CPU level and Stage, since there are no T, 1/2/3 or B keys.
- Held upright, the phone shows "Turn your phone sideways to play" and a match pauses. On Android a tap turns on full screen and locks it sideways (the request goes out when the finger lifts, because browsers refuse it when the finger lands), and any later tap turns it back on if you left it. The game can also be installed: Chrome's ⋮ menu → Install app / Add to Home screen opens it full screen and sideways like an app. On iPhone, Add to Home Screen gives full screen. The app icons (`public/icons/`: Kai kicking on the red and gold burst, plus a maskable one with extra margin for Android's round crop) were drawn by the game's own code and saved as PNGs; `manifest.json` lists them, and Chrome needs them before it will install the game.
- Touches become the same key presses as the keyboard (`touchPress`/`touchHold` in `input.js`), so the fighting code and menus don't know the difference.

### Online play
- **PLAY ONLINE → HOST A GAME** opens a room with a 3-digit code and an invite link (`/?join=123`; SHARE INVITE LINK uses the phone's share sheet or copies it). **JOIN A GAME** has a keypad (or type the digits). Opening an invite link joins straight away.
- The match is the usual best of 3 on the host's stage. The host is P1 (white, left), the friend P2 (blue, right); each sees YOU over their own bar and FRIEND over the other, and the ping at the bottom left.
- **How it works:** the host's game runs the fight. The friend's game sends what they press (when it changes, and twice a second anyway) and draws the snapshots the host sends back about 60 times a second: both skeletons, health, guard, the match, the camera, the slow-motion speed, and a list of what just happened (hits, footsteps, landings, victory) so the friend sees the same effects and hears the same sounds. The friend keeps about two snapshots in hand to smooth out network jitter. So the host plays with no delay and the friend's own moves show up after one round trip.
- Online the game doesn't pause: Esc (or the touch pause button) opens RESUME, SOUND, LEAVE MATCH. Either player can ask for a REMATCH at the end. If either player leaves or the connection drops, the other goes back to the title with a message.
- **Server:** `worker/index.js`, the original game's relay ported to plain JavaScript and served by the same Worker as the site (`/ws/<code>`, `?create=1` to host). Hosting needs the `HOST_TOKEN` secret (set with `npx wrangler secret put HOST_TOKEN`; delete it to let anyone host). The game asks the host for it once and remembers it on that device (localStorage `kf2.hostToken`); joining never needs it. Cost: each online match sends roughly 60–70 messages a second through the room, which Cloudflare bills as about 3 requests a second (about 11,000 an hour of play).

## Steps
1. **Rig and first moves** (done): one fighter you control, plus a practice opponent who stands, reacts to hits and walks back to their spot. Idle with breathing, walking forward and back, a punch with hit-freeze, a POW star and shake.
2. **All the moves** (done), with limbs as the hit points: two punches, kick, heavy kick, low kick, crouch, block, dodge roll, jump and flying kick, combo, down smash. Health bars and the guard meter (blocking wears it down until it breaks), knockdown and getting up.
3. **Effects** (done): streaks on every strike, a bigger freeze, zoom and shake on heavies, dust from steps and landings, slow motion on the final hit.
4. **Living backgrounds** (done): temple courtyard, bamboo forest, rooftop at night, each with moving parts.
5. **The computer opponent**, **rounds and menus** and **touch controls for phones** (all done).
6. **More fighters** (done): four fighters with their own outfits, hair, faces, sizes, stats and a signature move each (see below).
7. **Online play** (done, brought forward) through the original game's relay design.

### Fighters (step 6)
Everyone has the same moves; the fighters differ in size (which changes reach and how big a target they are), power (damage dealt), speed (walking), quick (how fast their attacks play out), toughness (damage taken), look and signature move. Numbers are in `fighters.js`.
- **Kai** (white gi, red headband): balanced. *Thunder Feet*: three kicks while stepping in, the last one high and knocking down.
- **Rin** (blue gi, hair in a bun with pins): smaller, walks and attacks faster. *Swallow Palm*: drops low, then darts in with both palms.
- **Bo** (monk's orange robe, bald, beard, beads): bigger and thicker, slow, hits harder and takes less damage. *Bull Charge*: a shoulder charge that hits land on without stopping (they still hurt).
- **Yue** (sleeveless jade vest, ponytail, arm wraps): long legs. *Moon Flip*: a backflip kick, best against someone jumping in.
- **Gold meter:** fills from landing hits (most), taking hits, and blocking or being blocked; empties each round. When it's full the bar pulses, SPECIAL! shows, and Space (or the SPECIAL button) does the signature move: the game stops for a moment, the name pops up, and the strike leaves a gold streak. It can also cancel the end of a normal attack. In CPU-vs-CPU tests each fighter used it about once a round.
- **Choosing:** FIGHT THE CPU and PRACTICE open the select screen (you and the opponent, or RANDOM, shown as a shadow until the fight starts); the choices are remembered. Online, each player picks under PLAY ONLINE → YOUR FIGHTER; the friend's game sends its pick when it joins. Same fighter on both sides: the second one wears other colours. The title screen shows two random fighters.
- **Balance:** Hard CPU vs Hard CPU, 168 rounds: every fighter won between 38% and 60% (within the noise of the test).

### Sound (pass 1 of 3 done)
The sounds (ElevenLabs) and the music, "Bamboo Grove Duel" (Suno), come from the original game, in `public/sounds/`. The music is the 1.5 MB m4a, with the mp3 as a fallback.
- Every sound plays with a little random pitch and volume, panned left or right to where it happens.
- **Strikes:** a whoosh as each strike goes out (high for jabs, low for the heavy kick); air attacks use the spin sound.
- **Hits:** light or heavy by the blow's weight; knockdowns and the K.O. stack a low, slowed copy underneath for a thump; blocks, guard breaks (a deeper block plus a crack), the body hitting the floor (knockdown sound), the victory sting when a round is won.
- **Movement:** footsteps (at most about six a second per fighter), jump, landing (louder from higher), roll, crouch.
- **Music:** soft and muffled on the title, full in a fight, muffled further when paused, and dipped for a moment under big hits.
- **K.O. slow motion:** after the impact freeze, every sound and the music drop in pitch and lose their top end, then come back as the game speeds up.
- **Menus:** a tick when the selection or a setting changes and a thump when something is chosen.
- **Settings:** SOUND in the title and pause menus has Music and Sound effects volume (0–10, remembered); M mutes everything (on the title and in menus only), with a big SOUND ON / SOUND OFF banner. Browsers stay silent until the first click, tap or key press, which is when the audio starts. If the computer or phone suspends web audio later (headphones, another app, sleep), the game restarts it within a second, and on any click or key press. If the sound engine itself breaks (still stopped a few seconds after a press, or garbage coming out of the filters, which then never recover), it is thrown away and rebuilt, with the music carrying on where it was; turning sound off and on again always rebuilds it. The filters have no resonance (Q 0) so the K.O. sweep stays steady.
- *Pass 2:* stage ambience tied to the scenery (birds, bamboo wind, crickets, firework pops) and round sounds (gong, drum). *Pass 3:* music that changes with the fight, a track per stage, and maybe an announcer and fighter shouts.

## Risks
- Hand-posed animation can look stiff. The user judges the motion; Claude checks poses with screenshot strips taken by Playwright.
