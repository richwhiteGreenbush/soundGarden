# Sound Garden — Starter Build Plan

*An Inventorium Labs digital playground: plant a garden, grow a song.*

## 1. The idea in one paragraph

Kids build a garden on a floating cartoon island at twilight, where every plant glows neon, and the garden is the music. The island is a grid. A little gardener walks across it like a playhead, and every plant they pass plays. Flowers are chimes, mushrooms are drums, trees are bass, and where a plant sits sets its pitch. Plants grow as they're played, so the sound gets richer over time. Later levels let kids write simple rules, such as "when it rains, flowers play faster." That ties the playground to vHedy-style step-based coding.

**Audience:** grades 6–10 (it works for younger kids in free-play mode).
**Fits with:** Edusim (worlds and models, and Hazel the Owl as the tutor), vHedy (rules language), Inventorium's free, no-install, no-sign-up and Chromebook-friendly promise.

## 2. Core loop

1. **Plant.** Pick a seed from the seed tray, then click a tile to plant it.
2. **Listen.** The gardener walks the rows in a loop, and each plant bounces and glows as it plays.
3. **Tweak.** Move, swap or prune plants, and change the weather or time of day.
4. **Grow.** Plants that play often grow a stage, which adds a layer of sound.
5. **Share and export.** Save the garden and get a share code or link that someone else can open and remix, or download the song as a sound file up to one minute long.

## 3. Recommended stack

The rendering and audio parts are all standard browser libraries. Everything ships as static files, so it works with a server that has no Node: build on your own machine and upload the `dist/` folder.

| Need | Pick | Why |
|---|---|---|
| 3D rendering | **three.js** (vanilla) | A huge ecosystem and plain JS, which suits your Alpine and PHP style better than React Three Fiber. |
| Toon shading | `MeshToonMaterial` + a 3–4 step gradient-map texture | Gives the chunky, flat-banded cartoon light for free. |
| Cartoon outlines | three.js `OutlineEffect` (addons), or an inverted-hull outline mesh per object | Thick, soft dark outlines like the logo's navy stroke. Inverted hull is cheaper and looks bouncier. |
| Glow and polish | **pmndrs `postprocessing`** (Bloom, Vignette, maybe SMAA) | Makes playing notes and fireflies pop. Keep bloom selective. |
| Camera | **camera-controls** (yomotsu) | Smooth orbit and zoom with limits, so kids can't lose the island. |
| Squash and stretch | **GSAP**, or small spring helpers you write yourself | The bouncy "boing" on every note is most of the charm. |
| Audio engine | **Tone.js** | Transport (tempo and loop), `Sequence` or `Part`, `Sampler`, `PolySynth`, `Draw` (syncs visuals to the beat), and effects like reverb and delay. |
| Lots of plants or grass | `InstancedMesh` | Hundreds of flowers or grass tufts in one draw call, which matters on Chromebooks. |
| Clicking tiles | three.js `Raycaster` against a flat grid plane | Simple, with no physics needed. |
| UI overlay | **Alpine.js** + HTML/CSS | Seed tray, play/pause, tempo, weather and share code, all in your usual stack. |
| Dev tweaking | **lil-gui** | Live sliders for colors, outline width and bloom while you tune the look. |
| Build | **Vite** (local only) | Fast dev server, and outputs static files to upload. If you'd rather have no build step, use an import map pointing at a CDN. |
| Model optimizing | **gltf-transform** CLI (meshopt + texture resize) | Keeps the download small. |
| Save and share | Existing **Slim + PHP + SQLite** pattern from Edusim | Share codes, remix lineage and random maker names, with no accounts. |

### Art sources (CC0, cartoon low-poly)

- **Kenney (kenney.nl): the main source.** Everything is CC0 (public domain, so credit is optional), and most kits come as glTF, which loads straight into three.js. Kenney models use a handful of flat-color materials, which makes it easy to swap them for toon materials and make chosen parts glow.
  - **Nature Kit**: 330+ trees, plants, rocks, terrain pieces and waterfalls. The backbone of the garden.
  - **Mini Forest**: a newer small forest set, good for quick filler.
  - **Platformer Kit**: chunky blocks and tiles, handy for the floating island's edges and the grid tiles.
  - Also worth a look: Kenney's particle packs and UI sounds for the planting "pop."
- **Quaternius**: stylized nature packs, if you want more mushroom or flower variety. You already use Quaternius kits.
- **KayKit (Kay Lousberg)**: chunky, toy-like nature and character packs.
- **Characters for the gardener picker** (see section 5b): Kenney's **Mini Characters** pack (version 2.0, 40 assets) has people, robots and an alien, with animations, including wheelchair animations. **Blocky Characters** (18 skins, 27 animations) is a backup or extra set.

Restyle everything with the toon material and the neon palette in section 5.

## 4. Music design (so it always sounds good)

- **Grid:** 16 steps (columns, the beat) by 8 pitch rows. The gardener walks one column per step.
- **Scale lock:** default to a major pentatonic scale, so any garden sounds pleasant. Unlock other scales (minor, blues, dorian) as rewards.
- **Plant families map to instruments:**

| Plant | Sound | Role |
|---|---|---|
| Flowers | Bell or chime synth | Melody |
| Mushrooms | Kick, snare, wood block | Drums (pitch row picks the drum) |
| Trees | Soft bass synth | Bass (low rows only) |
| Vines and ferns | Pad chord | Held harmony |
| Crystals | Pluck or arpeggio | Sparkle |

- **Growth stages:** sprout plays the root note only, bloom adds an octave or harmony, and full grown adds an echo or a little arpeggio.
- **Weather and time:** rain raises the tempo or adds a delay effect, night adds reverb and fireflies that blink on the beat, and wind shifts the pan.
- **Tempo:** 70–140 BPM slider, default 96.

## 5. Look and feel: neon cartoon

**The vibe:** a chunky, toon-shaded cartoon island at twilight, where the plants glow with a **soft neon**: gentle and dreamy, more glow-in-the-dark candy than a Las Vegas sign. Think "cartoon garden meets synthwave," turned down a notch. It's a softer cousin to vHedy's neon grid look.

**Keep it soft:** pastel-leaning neon colors, low bloom intensity with a wide, gentle radius, emissive strength kept moderate (it only spikes briefly when a plant plays), and no harsh pure white highlights. If anything looks "super bright," lower its emissive strength before touching bloom.

**How to get it in three.js:**

- **Two kinds of surface.** The island, rocks and tree trunks use `MeshToonMaterial` in deep, slightly dark colors, so they don't glow. Flower heads, mushroom caps, crystal tips and the grid lines use emissive materials in bright neon. Bloom only picks up the bright parts, which is what makes the glow read as neon instead of just "bright."
- **Bloom makes the glow, gently.** Use the pmndrs `postprocessing` Bloom effect with a luminance threshold, so only the neon parts glow. Start with low intensity and a wide radius for a soft halo rather than a hard flare, and tune both with lil-gui.
- **Outlines** stay thick and cartoony, but in deep navy or dark purple, so the neon colors pop against them.
- **Glowing grid.** The garden grid is a dark tile floor with thin neon lines. The column the gardener is standing on lights up brighter on each beat, like a light-up dance floor.
- **Plants light up when they play.** On each note, a plant's emissive strength spikes and then fades back, it squashes and stretches, and it puffs out a glowing note particle in its color.

**Soft neon palette** (the Inventorium rainbow as glowing pastels):

| Role | Color |
|---|---|
| Sky top / sky bottom | Dusky indigo #2A2360 → soft violet #5A3A7E |
| Island and ground | Muted teal-navy #26365A, with toon bands |
| Outlines | Deep navy #151A3D |
| Soft neon pink | #FF8CC6 |
| Soft neon orange | #FFB673 |
| Soft neon yellow | #FFE58A |
| Soft neon green | #A6F5A0 |
| Soft neon cyan | #8EEBF2 |
| Soft neon blue | #8FB3FF |
| Soft neon purple | #C3A3FF |

**Checklist:**

- A floating island in a twilight sky, with a big soft gradient moon or sunset, slow-drifting dark clouds rimmed with light, and twinkling stars.
- Plants glow in their family color, and glow brighter when they play.
- The gardener hops from tile to tile on the beat and leaves a short glowing trail.
- A "lights" cycle instead of day/night: dusk (faint glow) to night (full soft glow, fireflies synced to the hi-hat). Even at night it stays soft, never blinding.
- Planting juice: a spark burst, a pop-up sprout with overshoot, and a soft pop sound.
- Gentle idle motion: plants sway, the glow breathes slowly, and the island bobs slightly.
- A "calm mode" that turns down bloom and pulsing for kids who find it too intense.

### Ambient life: butterflies and fireflies

Butterflies and fireflies drift and flutter through the world all the time, just for calm and atmosphere. They never get in the way of building, and they stay on in calm mode, since they're part of what makes it peaceful.

**Butterflies (mostly at dusk)**
- About 10–16 butterflies, each a tiny body with two wing planes, drawn with one `InstancedMesh` so they cost almost nothing.
- Wings flap in the vertex shader (a sine wave per butterfly, each with its own speed and offset), so no animation files are needed.
- They wander on slow, looping paths (gentle noise-based steering), drifting up and down and never in straight lines.
- Now and then one lands on a flower, folds its wings slowly for a few seconds, then flutters off. Sometimes one lazily circles a plant that just played.
- Wings are soft-neon pastels (pink, cyan, yellow, lavender) with a faint glow on the wing edges, so they show up against the twilight without being bright.
- They gently move away from the cursor or a kid's finger, then come back.

**Fireflies (mostly at night)**
- About 40–60 tiny glowing dots (`Points` with a soft round sprite), floating slowly in small drifting loops, mostly low near the plants.
- Each one fades in and out on its own slow rhythm. When the music is playing, some of them pulse softly with the hi-hat.
- Warm soft yellow-green glow (#E8FF9E), with bloom kept low so they look like gentle specks of light.

**Dusk to night:** at dusk, butterflies are out and only a few fireflies glow. As night comes in, the butterflies settle on plants and fade, and more fireflies appear. In between, both share the sky.

**Ambient sound (optional):** a very quiet layer of soft wind and night crickets, with its own volume slider, so the garden never feels silent between songs.

## 5b. Pick your gardener

Kids choose who tends their garden from a lineup of **10 cartoon characters**, all built from Kenney's character packs so they match the Kenney plants.

- **Source:** 10 characters from Kenney's Mini Characters pack (version 2.0). Its wheelchair animations mean a kid can pick a gardener who rolls along the rows instead of hopping, which is a nice, inclusive touch. Blocky Characters can fill in or add variety later.
- **Restyle to match:** the same toon material, navy outlines and a soft neon rim glow in the character's own color, so each gardener stands out against the dark grid.
- **Give each one a personality:** a fun name, a signature glow color and one small garden prop (see the 10 gardeners below), plus an optional quiet step sound on the beat.
- **Picker screen:** the characters stand in a curved row on small glowing pedestals, doing their idle animation. Arrow keys or swiping move between them, and the chosen one does a celebrate-style animation and hops onto the island.
- **Animations to use:** map each pack's idle, walk or jump, and a celebrate-style clip to three states: waiting, moving along the row on the beat, and cheering when a garden is saved or a challenge is done. The rolling gardener uses the wheelchair clips for the same three states.
- **Saved with the garden:** the gardener choice is stored in the garden file, so anyone who opens a share code sees the same gardener. Kids can swap gardeners anytime without changing the music.

### The 10 gardeners

Each one is a Kenney Mini Characters model restyled with a signature soft-neon glow, a garden prop and a little personality. The pack is now version 2.0 (updated November 2026, 40 assets): people, two robots, an alien, a zombie and a pirate, plus four wheelchairs and accessories such as glasses and hearing aids. The model picks below are matched from Kenney's preview image. The pack's file names aren't listed on the page, so match each description to its file after downloading. Spares not used here (zombie, pirate, police officer, scientist, the man in a suit, the bearded man, the visor robot) could become seasonal or unlockable gardeners later. Their IDs go in the garden file (`"gardener": "pip_sprout"`).

| # | Name | Kenney model (Mini Characters 2.0) | Prop | Glow | Personality | Step sound |
|---|---|---|---|---|---|---|
| 1 | **Pip Sprout** | Kid in the green beanie and green outfit | Tiny watering can | Soft green #A6F5A0 | Small, eager, waters everything twice | Little "plip" drop |
| 2 | **Juniper Jam** | Girl with orange hair in two buns, yellow top | Flower crown | Soft pink #FF8CC6 | Dances between rows | Bright tambourine tap |
| 3 | **Basil Beats** | Kid with the orange headband and orange-and-blue outfit | Twig drumsticks | Soft orange #FFB673 | Taps out the rhythm on everything | Soft woodblock |
| 4 | **Marigold Moon** | Kid with round white glasses and green shirt (owl-like glasses suit a night owl) | Glowing lantern | Soft yellow #FFE58A | Calm night owl who loves fireflies | Gentle bell |
| 5 | **Tumble Toadstool** | Kid in the yellow hard hat, with the hat recolored as a spotted purple mushroom cap | Mushroom hat | Soft purple #C3A3FF | Clumsy and cheerful, bounces when landing | Bouncy "boing" |
| 6 | **Fern Funk** | Purple alien with antennae and three yellow eyes | Leafy guitar | Soft cyan #8EEBF2 | Cool and laid-back, strums along | Short guitar pluck |
| 7 | **Clover Chime** | Girl with long brown hair (it can sway in the breeze) | Wind chimes | Soft blue #8FB3FF | Dreamy, sways in the breeze | Tiny chime twinkle |
| 8 | **Rocket Radish** | Round-headed lavender robot with the yellow antenna ball | Radish backpack | Soft orange #FFB673 | Fast and zippy, always racing the beat | Quick "zip" |
| 9 | **Lulu Lavender** | Girl with the black ponytail and purple top | Butterfly net | Soft purple #C3A3FF | Chases (and always gently lets go of) butterflies | Soft flutter |
| 10 | **Dash Dandelion** | Kid with dark hair, green shirt and brown overalls, in the sporty manual wheelchair recolored yellow | Seed-puff flag, on wheels | Soft yellow #FFE58A | Rolls down the rows using Kenney's wheelchair animations; the fastest gardener on the island | Whoosh roll |

- Props are small extra models attached to each character's hand, head or back. Use simple Kenney or Quaternius pieces where they exist, or make tiny low-poly ones.
- Step sounds are optional and very quiet, played on the beat as the gardener moves, with a switch to turn them off.
- Hazel can introduce each gardener in one line on the picker screen, for example "Basil Beats can't stop tapping out a rhythm!"

## 5c. Hazel the Owl, your garden tutor

Hazel, the Edusim mascot, appears in Sound Garden **only as a tutor**. She is not a gardener and never plays in the garden. She gives hints and tips on how to use Sound Garden, which ties this playground to the rest of the Edusim family.

- **Where she lives:** perched on a signpost or branch at the edge of the island, in view but out of the way. She gets the same toon shading and a soft neon rim glow, and does small idle motions (blinks, head tilts, a little wing ruffle).
- **How she talks:** short speech bubbles, one tip at a time, in friendly kid-level language. Each bubble has a "Got it" button and a "Tell me more" button. **In the first build, Hazel is text only:** speech bubbles, a soft chime when a new tip pops up, and a little hop or wing flap. Her spoken voice comes in a later phase (see "Hazel's voice" below), and the bubbles will stay as captions when it does.
- **First-time tour (about one minute):** pick a gardener, plant your first seed, press play, move a plant up or down to change its note, try a mushroom for drums, then save and get a share code. Kids can skip it, and replay it anytime from an "Ask Hazel" button.
- **Hints when they help** (scripted, no AI needed):

| When this happens | Hazel says something like |
|---|---|
| Nothing planted after 20 seconds | "Tap a seed, then tap a tile to plant it!" |
| Every plant is in the same row | "Try moving a flower higher. Higher rows play higher notes." |
| No drums yet after a few plants | "Mushrooms are drums. Put one at the start of a row for a beat." |
| The garden is very crowded | "Gardens sound best with a little space. Try pruning a plant or two." |
| First time it rains | "Rain makes flowers play faster. Listen!" |
| First rule unlocked | "You can tell the garden what to do now. Try: when rain: flowers play faster." |
| A garden is saved | "Nice! Share your code so a friend can remix your song." |

- **Music tips:** an occasional "Did you know?" bubble with a simple music idea, such as rhythm, high and low notes, repeating patterns or how a bass line holds a song together.
- **Never pushy:** each hint shows only once, Hazel waits until the kid pauses, and a "Hush, Hazel" toggle hides her completely. Hint progress is kept in the browser, so there are no accounts.
- **Teacher use:** later, teachers could pick a set of challenge hints for a lesson, such as "Make a song with only 6 plants."

### Hazel's voice (later phase, free and open source)

*Not part of the first build. Hazel starts as text only; add this once the core playground is working.*

**Goal:** a warm, calm, natural voice, similar in feel to Claude's voice mode, made entirely with free, open-source tools. No paid voice service.

**Main pick: Kokoro TTS (Kokoro-82M)**
- Open-weight text-to-speech model with Apache 2.0 licensed weights, so it's free to use in a public app. It was trained only on permissively licensed and public-domain audio.
- Small (82 million parameters) and fast, and it runs fine on an ordinary computer, with no GPU needed.
- Version 1.0 comes with dozens of built-in voices. Try several American English female voices (for example `af_heart` or `af_bella`) on Hazel's first tour line and pick the warmest, calmest one. You can also slow the speaking speed a little for a gentler feel.
- Two ways to run it on your computer: the Python package (`pip install kokoro`) or the JavaScript package **kokoro-js**, which runs the same model through Transformers.js.

**Pre-record, don't generate live**
- Hazel's lines are scripted, so run a small script on your own computer that reads `hints.json` and saves one MP3 per line into `public/voice/hazel/`. Upload those files with the rest of the app.
- Kids' Chromebooks just play the small audio files. There's no model download for kids, no server work, no cost, and no kid data goes anywhere.
- kokoro-js *can* run live inside the browser, but it means downloading the model (tens of MB or more) and heavy work on the Chromebook, so keep that as a future experiment, not the plan.

**Backups**
- **Piper:** very fast and light, and many voices. The current engine is GPL-3.0, which is fine for making audio files on your computer, but each Piper voice has its own license from its training data, so check the voice you pick.
- **Chatterbox (Resemble AI, MIT license):** higher-end and expressive, with an emotion control, but it works best with a GPU, adds an inaudible watermark, and its multilingual version has been marked as retired research. Only worth it if Kokoro doesn't sound right.
- **Browser fallback:** if a clip is missing, the browser's built-in speech (Web Speech API) reads the line. It's free but robotic on Chromebooks.

**Playback**
- Play the lines through the Tone.js audio graph and quietly lower the music volume (ducking) while Hazel talks. Hazel gets her own volume slider and mute switch, separate from the music.
- Animate a simple beak open/close or head bob from the voice clip's volume.

**Editing her lines:** change the text in `hints.json`, rerun the script, and the new clips replace the old ones. Don't clone or copy a recording of Claude's (or anyone's) voice; pick the closest-sounding built-in voice instead.

## 6. Garden data format (first draft)

```json
{
  "version": 1,
  "name": "Mushroom Funk",
  "maker": "Brave Otter 42",
  "gardener": "mini_04",
  "tempo": 96,
  "scale": "major_pentatonic",
  "root": "C4",
  "grid": { "steps": 16, "rows": 8 },
  "weather": "sunny",
  "timeOfDay": "day",
  "plants": [
    { "type": "tulip", "step": 0, "row": 4, "stage": 1 },
    { "type": "mushroom_kick", "step": 0, "row": 0, "stage": 2 },
    { "type": "oak_bass", "step": 8, "row": 1, "stage": 1 }
  ],
  "rules": [
    "when rain: flowers play faster"
  ],
  "remixOf": "neon-tulip-42"
}
```

Store this JSON in the Sound Library database (section 6c), next to a share code and a remix parent, the same way as the Edusim no-account sharing plan.

## 6b. Sharing and exporting

### Share a garden

- **Share button:** saves the garden and shows a kid-friendly share code in the same style as Edusim (for example `neon-tulip-42`), a link (`.../soundgarden/s/neon-tulip-42`) and a QR code, so a friend on a classroom Chromebook can scan it or type it in. Kids choose **Just a link** (unlisted: only people with the link can open it) or **Add to the Sound Library** (public and searchable, see section 6c).
- **Opening a share:** the garden loads ready to play, with the maker's gardener, weather and tempo. A big "Remix" button makes a copy the kid can change. The remix keeps a "remixed from" credit back to the original, using the same remix lineage as Edusim.
- **No names, no accounts:** shared gardens only ever show the random maker name ("Brave Otter 42") and the garden's title. Run titles through a simple word filter, and offer a "pick a fun title" button with ready-made names for younger kids.
- **Teacher gallery (later):** a teacher makes a class code, and students' shares with that code show up together on one gallery page.

### Export as a sound file (up to 1 minute)

- **Export button:** opens a small panel with length choices of **15, 30 or 60 seconds**. One minute is the hard maximum. The default is 30 seconds, or however many full loops fit.
- **Render faster than real time:** use **`Tone.Offline`** to play the garden's song into an offline audio buffer. A 60-second song renders in a few seconds, and nothing has to play out loud while it works. Load all the instrument samples before rendering, since the offline render needs them ready.
- **What's in the file:** the garden's music, with its current weather and time-of-day effects (rain speed-up, night reverb), plus a 2-second fade out at the end. Hazel's voice is never included. The soft wind and crickets are off by default, with an "include nature sounds" checkbox.
- **File type: MP3 from day one.** Encode with **wasm-media-encoders**, which is the standard LAME MP3 encoder compiled to WebAssembly. It's tiny (about 66 KB zipped), fast, free and open source (LAME is LGPL, which is fine for a free open-source app). Load it only when a kid presses Export, so it doesn't slow down the first page load.
- **MP3 settings:** stereo, 44.1 kHz, 128 kbps. A 60-second song comes out at about 1 MB, which is easy to email, upload to a class page or drop into a slideshow.
- **Keep the page smooth:** run the encoding in a Web Worker and show a little "packing your song…" animation (maybe the gardener putting the song into a seed packet).
- **Optional WAV:** a small "high quality (bigger file)" checkbox saves a WAV instead, about 10 MB for a minute. It needs no library, just a small function that writes the WAV header.
- **Backup encoder:** if the WASM file can't load (some school filters block it), fall back to **lamejs**, a pure-JavaScript MP3 encoder.
- **File name:** `<garden title> - <maker name>.mp3`, for example `Mushroom Funk - Brave Otter 42.mp3`.
- **Everything happens in the browser:** the file is made on the kid's Chromebook and downloaded straight away. No audio is sent to your server.
- **Hazel's tip on first export:** "Your song is ready! You can share the file, or share your garden code so friends can remix it."

## 6c. The Sound Library (searchable database of songs)

Every garden a kid shares gets a permanent link, and the ones they choose to make public go into the **Sound Library**: a small, searchable database of all the songs kids have made, set up like the **Edusim worlds database** and the **Stages database**.

### Step 0: match Edusim first
Before building, have Claude Code **read the existing Edusim worlds and Stages databases and their Slim API** and copy their patterns exactly: table and column naming, share-code format and generator, edit keys, maker names, remix lineage, the review queue, admin tools and the browse/search page layout. The aim is that Sound Library feels like a sibling of the Stages database, not a new system. The table below is a starting draft to adjust to whatever Edusim already does.

### Database (SQLite, WAL mode, like Edusim)

**`sounds` table, one row per shared garden:**

| Column | What it holds |
|---|---|
| `id` | Internal number |
| `share_code` | Kid-friendly code, unique (`neon-tulip-42`) |
| `edit_key_hash` | Hash of the secret edit key kept in the maker's browser (as in Edusim) |
| `title` | Garden title (word-filtered) |
| `maker_name` | Random maker name ("Brave Otter 42") |
| `garden_json` | The full garden file (section 6) |
| `gardener` | Which of the 10 gardeners |
| `tempo`, `scale`, `length_beats` | For filters and display |
| `tags` | Mood and style tags the kid picks: happy, calm, spooky, funky, dreamy, bouncy… |
| `plant_mix` | Counts per plant family (for "drum-heavy" or "melody" filters) |
| `thumbnail_path` | Small snapshot of the garden, taken in the browser when sharing |
| `visibility` | `unlisted` (link only) or `public` (in the library) |
| `status` | `pending`, `approved`, `hidden` (review queue, as in Edusim) |
| `remix_of` | Share code of the original, for remix lineage |
| `remix_count`, `play_count`, `heart_count` | Simple counts for sorting |
| `created_at`, `updated_at` | Dates |

Add an **FTS5 full-text index** on title, maker name and tags for fast search, and a small `reports` table for the "Report this" button.

### No audio files needed on the server
The library stores the **garden recipe**, not an MP3. When anyone opens a song, their browser plays it live from the garden data, exactly as the maker heard it. That keeps the database tiny, costs nothing in storage, and keeps the MP3 export entirely on the kid's Chromebook. (A short MP3 preview can be added later if quick previews feel slow.)

### Links that just work
- **Song page:** `.../soundgarden/s/neon-tulip-42` opens a clean player view: the island in a gentle slow orbit with the garden playing, a big Play button, the title, maker name, gardener and tags, plus **Remix** and **Open in Sound Garden** buttons.
- **Embed:** a small embeddable player (`.../soundgarden/embed/neon-tulip-42`) so teachers can put a student's song on a class page or LMS.
- **QR code** on every song page for classroom sharing.

### Browse and search page (like the Stages database)
- A search box (title, maker name, tags) and filter chips: mood tags, tempo (slow, medium, fast), gardener and "has drums" or "melody".
- Sort by **Newest**, **Most played**, **Most remixed** and **Hearts**.
- A grid of song cards: thumbnail, title, maker name, tags, a mini play button that previews right on the card, and a remix count.
- A **remix family tree** on each song page: "Remixed from…" and "Remixes of this song."
- A **Featured** row that you or a teacher can pin songs to.

### Publishing and safety
- **Just a link** saves straight away as unlisted. **Add to the Sound Library** goes into the review queue first, the same as Edusim public content.
- No accounts and no names. Titles go through the word filter, and there's a **Report** button on every song.
- The maker's browser keeps the edit key, so they can update or remove their song later (with Edusim's optional backup code for using another device).
- Admin page to approve, hide or feature songs, matching the Edusim admin tools.
- A **class code** filter later lets a teacher see just their class's songs.

### API (Slim, matching Edusim's routes and style)

| Method and route | Does |
|---|---|
| `GET /api/sounds?q=&tags=&tempo=&gardener=&sort=&page=` | Search and browse the public library |
| `GET /api/sounds/{code}` | Load one song (public or unlisted) |
| `POST /api/sounds` | Share a new song; returns share code + edit key |
| `PUT /api/sounds/{code}` | Update (needs edit key) |
| `DELETE /api/sounds/{code}` | Remove (needs edit key) |
| `POST /api/sounds/{code}/remix` | Copy as a remix with lineage |
| `POST /api/sounds/{code}/play` and `/heart` | Count a play or a heart (rate-limited) |
| `POST /api/sounds/{code}/report` | Report a song |
| `GET/POST /api/admin/sounds…` | Review queue, hide, feature |

**Hazel tip on first share:** "Your song is in the Sound Library! Anyone with your code can listen, and friends can remix it."

## 7. Suggested project structure

```
sound-garden/
  CLAUDE.md                 # points Claude to notes/ first
  notes/                    # Obsidian vault: logic, decisions, status
  index.html
  src/
    main.js                 # boot, renderer, loop
    scene/
      island.js             # island mesh, water, clouds, sky
      toon.js               # toon material factory + gradient map + outline helper
      plants.js             # plant catalog, instancing, growth stages
      gardener.js           # playhead character + hop animation
      gardenerPicker.js     # 10-character lineup, pedestals, idle/celebrate
      hazel.js              # Hazel the Owl tutor model + idle animation
      effects.js            # postprocessing: bloom, vignette
      particles.js          # note puffs, dirt puffs
      ambient.js            # butterflies (instanced, shader wing flap) + fireflies
    audio/
      engine.js             # Tone.js transport, instruments, effects
      scales.js             # scale lock + row-to-pitch mapping
      sync.js               # Tone.Draw hooks -> visual bounces
    garden/
      state.js              # garden data model + undo/redo
      grid.js               # tile picking, placement rules
      rules.js              # simple rule parser (later: vHedy levels)
    tutor/
      hints.js              # hint triggers, show-once tracking, tour steps
      hints.json            # Hazel's tips and tour text (easy to edit)
  tools/
    make-hazel-voice.py     # LATER PHASE, local only: Kokoro TTS, hints.json -> public/voice/hazel/*.mp3
    ui/
      app.js                # Alpine components: seed tray, controls, share
      sharePanel.js         # share code, link, QR code, remix button
    export/
      exportAudio.js        # Tone.Offline render (15/30/60 s, 60 s max) + fade out
      mp3.js                # AudioBuffer -> MP3 (wasm-media-encoders, in a Web Worker; lamejs fallback)
      wav.js                # optional high-quality WAV
      styles.css
  public/
    models/                 # optimized .glb
    samples/                # short CC0 audio samples
    voice/hazel/            # LATER PHASE: pre-recorded Hazel lines (mp3)
  library/                  # Sound Library browse/search page + song player + embed
  api/                      # Slim PHP endpoints: sounds (search, load, share, remix, report), admin
```

## 8. Milestones

Each milestone ends with something playable.

**M0. Setup (½ day)**
Vite project, three.js scene, camera-controls, lil-gui, CLAUDE.md and a `notes/` vault.
*Done when:* a spinning toon-shaded cube with an outline renders at 60 fps on a Chromebook.

**M1. The island and the look (1–2 days)**
Island, sky, clouds, toon material factory, outlines and the palette.
*Done when:* the island looks like a cartoon postcard with no plants yet.

**M2. The beat (1–2 days)**
Tone.js engine, a 16×8 grid, a playhead gardener hopping on the beat, a start button (browsers require a click before audio starts), and a tempo slider.
*Done when:* placing test cubes on tiles plays notes in time, with no drift between sound and hop.

**M3. Plants (2–3 days)**
Seed tray (Alpine), 5 plant families with 2–3 models each, placement and removal, scale lock, and the gardener picker with 10 Kenney characters.
*Done when:* a kid can pick a gardener and build a 16-step loop that sounds good.

**M4. Juice (2 days)**
Squash and stretch, note particles, bloom, planting effects, idle sway, dusk-to-night, and the ambient butterflies and fireflies.
*Done when:* it feels alive even when the music is stopped.

**M4b. Hazel the tutor (1–2 days)**
Hazel on her perch, text speech bubbles with a soft pop-up chime, the first-time tour, the scripted hints table, "Ask Hazel" and "Hush, Hazel." (Text only; no voice yet.)
*Done when:* a first-time kid can go from nothing to a playing, saved garden by following Hazel alone.

**M5. Grow, weather and save (2 days)**
Growth stages, rain, wind and night effects, local autosave, sharing (code, link, QR, remix) through the Slim API, and MP3 export up to one minute.
*Done when:* someone can open a share code on another Chromebook and hear the same garden, and a kid can download a 60-second MP3 of their song (about 1 MB) in a few seconds.

**M6. Rules (coding layer) (3+ days)**
A simple step-based rule language, for example `when rain: flowers play faster` and `every 4 beats: mushrooms play`. Start with tap-to-build rule cards, then typed rules, and line up the levels with vHedy.
*Done when:* three rule types work and show up visibly in the garden.

**M6b. Sound Library (3 days)**
Step 0 audit of the Edusim worlds and Stages databases, then the `sounds` table with full-text search, share codes and edit keys, song pages with links, QR codes and embeds, the browse and search page, remix family trees, the review queue and admin tools.
*Done when:* a kid can share a song, a classmate can find it by searching a tag or title, play it from its link and remix it, and it looks and works like the Stages database.

**M7. Classroom extras (later)**
Challenge cards ("make a song with only 6 plants") and a teacher gallery code.

**Later phase: Hazel's voice**
Record Hazel's lines with Kokoro TTS on your computer, play them with music ducking, add her own volume slider and mute switch, and animate her beak to the voice. The text bubbles stay as captions.
*Done when:* every Hazel tip plays in her chosen voice, and turning voice off brings back the text-only Hazel.

## 9. Chromebook performance budget

- Cap the device pixel ratio at 1.5.
- Under 150 draw calls and under 300k triangles on screen.
- Textures at 1024 px or smaller. Use one shared gradient map and palette texture where possible.
- Use instancing for anything repeated more than 10 times. Butterflies are one instanced mesh and fireflies one `Points` object, so all the ambient life adds just 2 draw calls.
- Bloom is core to the neon look, so don't drop it. Run it at half resolution, and use an automatic quality setting that lowers its resolution further on slow devices.
- Keep total audio samples small (under about 5 MB). Use synths where possible.
- Use Tone's scheduling (not `setTimeout`) for anything on the beat.

## 10. Accessibility and kid-friendliness

- Keyboard placing (arrow keys plus Space), plus mouse and touch.
- Plants show their note with a color and a shape, not color alone.
- A visual beat pulse for kids who play muted or can't hear well.
- A volume slider and a "calm mode" with less bounce and no flashing.
- No accounts and no names: random maker names, as in Edusim.

## 11. Kickoff prompt for Claude Code

> We're building **Sound Garden**, an Inventorium Labs digital playground: a cartoon 3D floating island where kids plant a grid garden and each plant plays a note as a gardener character walks across it like a playhead. Read `notes/` first, and keep it updated as we go.
>
> Stack: vanilla three.js, Vite (build locally; output is static, and the server has no Node), Tone.js for audio, pmndrs postprocessing for bloom, camera-controls, GSAP for squash and stretch, Alpine.js for the HTML UI, and lil-gui for dev tweaks. Saving will use a Slim PHP + SQLite API later.
>
> Start with **Milestone M0 and M1** from `Sound-Garden-Build-Plan.md`: set up the project structure in section 7, and build a toon material factory (`MeshToonMaterial` + 3-step gradient map + inverted-hull outline helper). Then build a floating island in a twilight sky with a soft-neon cartoon look, following section 5: muted toon-shaded ground and rocks with deep-navy outlines (#151A3D), moderate emissive accents, and gentle selective bloom (low intensity, wide radius) so only the neon parts glow, softly, never harsh. Sky gradient #2A2360 to #5A3A7E; soft neon pink #FF8CC6, orange #FFB673, yellow #FFE58A, green #A6F5A0, cyan #8EEBF2, blue #8FB3FF, purple #C3A3FF. Load a few trees and plants from Kenney's Nature Kit (glTF, CC0) in `public/models/`, and swap their materials for the toon and neon ones. Add a dark grid floor with thin neon lines. Cap the pixel ratio at 1.5 and show an FPS counter. Stop when M1 is done and summarize what to tune.

## 12. Open questions

- Grid size: is 16×8 right, or should younger kids get 8×5?
- Happy with the Kenney model picked for each of the 10 gardeners, or swap any?
- Later phase: which Kokoro voice (and speed) is closest to the warm, calm feel you want for Hazel? (Try a few with her first tour line.)
- Standalone playground, or eventually a world type inside Edusim?
- Should kids be able to record their own sounds into a "seed"? (Fun, but adds microphone permissions and moderation.)
