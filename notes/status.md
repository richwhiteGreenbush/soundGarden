# Status

*Last updated: 2026-12-10 (evening)*

## Done

### M0 Setup ✅
Vite project, three.js, camera-controls (orbit/zoom limits plus a boundary box so kids can't lose the island),
lil-gui (lazy loaded via `?dev` or the backtick key), CLAUDE.md and this vault. DPR capped at 1.5, FPS counter in Settings.

### M1 Island and look ✅
- Toon material factory (`scene/toon.js`): 3-step gradient map, soft-neon materials, fresnel rim glow,
  inverted-hull outlines with smoothed normals (no cracks on low-poly edges), `mergeByMaterial` to save draw calls.
- Procedural floating island (superellipse top, flat-shaded rocky underside), soil bed, one stepping stone per column (22).
- Twilight sky: gradient dome, big striped synthwave moon, twinkling stars, dark clouds with pink rims.
- Kenney Nature Kit decor around the edges, merged into ~7 meshes. 90 instanced grass tufts.
- Glowing grid floor shader: dark tiles, soft neon lines, row tints, bar lines every 4 steps.
- Post: half-res mipmap bloom with a luminance threshold (only neon glows), vignette, neutral tone mapping.

### M2 The beat ✅
- Tone.js transport, 22 steps of 8th notes (11 beats: five bars of 4/4 plus a half bar; bar lines every 4 steps),
  tempo slider 70–140 (default 96). Was 16 steps until 2026-12-10.
- Gardener hops one column per step along a path in front of the grid and lands exactly on the beat
  (position comes from the transport clock every frame). Big leap back to the start at the loop.
- The grid column lights up like a dance floor; the stepping stone glows on landing.

### M3 Plants ✅
- 5 families × 3 plants = 15 types (`config.js`). 12 from the Nature Kit, 3 procedural crystal clusters.
- Instanced rendering: each plant type is a fixed set of InstancedMeshes (+ outline hulls sharing the instance matrix).
- Seed tray (Alpine) with live 3D thumbnails; picking a seed (click or keys 1–5) plays a taste of its sound on G
  (`AudioEngine.sample`); within a family the biggest plant plays an octave lower and the smallest an octave higher, Move and Prune tools, swap by planting over a plant.
- Trees are bass: bottom 4 rows only (rule enforced with a friendly toast and a Hazel hint).
- Scale lock: major pentatonic from C4. Row labels show note name + a shape per row.
- Gardener picker: 10 Kenney Mini Characters on glowing pedestals, arrows/swipe/click, celebrate, drop onto the island.
  Each has a prop, a neon rim color, a hop personality and an optional quiet step sound.

### M4 Juice ✅
Squash and stretch on every note, pop-up overshoot when planting, spark burst + dirt puff, note particles,
idle sway, island bob, gardener glow trail, dusk → night slider (sky, glow, reverb, fireflies, crickets),
14 instanced butterflies (shader wing flap, land on flowers, circle plants, avoid the cursor),
56 fireflies (pulse with the hi-hat), calm mode, optional nature sounds.

### M4b Hazel ✅ (text only)
Procedural owl on a Kenney signpost: blinks, head tilts, wing ruffles, hops when she talks.
Speech bubble anchored to her head (docks to a corner if she's off screen), soft chime, "Got it" / "Tell me more",
7-step first-time tour, scripted hints that each show once, music tips during long play sessions,
"Ask Hazel" menu, "Hush, Hazel". Progress kept in localStorage.

### Bits of M5 already in
- Growth stages: plants grow after 12 and 36 plays (bigger, brighter, extra sound layers).
- Local autosave (localStorage) and **share by link**: the whole garden is encoded in the URL hash, so
  links work with no server. This is a stopgap until the Slim API and share codes exist.

### Sound fixes (after first user test: "the sound does not always work")
- Audio never came back after ChromeOS/Chrome suspended it (tab switch, sleep, headphones): now every tap/key
  resumes it, it retries on tab focus, and a toast says "Tap anywhere to turn the sound back on".
- The first sound after load was dropped (instruments were built only after the context resumed): now built instantly.
- Hi-hats were mis-timed (wrong `MetalSynth.triggerAttackRelease` argument order).
- Mix rebalanced: flowers, crystals, ferns and hats were 10–20 dB quieter than drums; all families now peak −13 to −23 dB.
- Measured with a Tone.Meter in headless Chromium under the real autoplay policy (scenarios: first visit, returning visit,
  P key, pause/resume, stop/play, suspend → tap).

### Sound fix 2: silence after the first note (library song, real laptop)
Cause: the audio graph was too heavy for a Chromebook-class CPU (tested on the dev laptop: i5-4250U, HD 5000).
The audio thread couldn't keep up, so output dropped out while the transport and gardener carried on.
Measured with the live audio clock in headless Chrome on the real GPU: playing went 0.45× → ~0.8× real time
(1.1× with 3D frozen). Changes:
- `latencyHint: 'playback'` context (bigger buffers) and 0.12 s look-ahead.
- Hi-hat: MetalSynth (six always-running oscillators) → filtered NoiseSynth.
- Ferns: AMSynth ×32 → triangle Synth ×16 through one filter. Bass: MonoSynth (filter per voice) → Synth through one shared filter.
- Voice caps (bell/pluck/pad 16, bass 6), reverb 3.4 s → 2.2 s, wind noise only runs while nature sounds are on (default now 0).
- Auto quality now measures real frame time (it used the capped game clock) and steps down to DPR 0.75.
Still to confirm on a real Chromebook.

### Sound Library started (part of M6b) ✅
- SQLite schema (`api/db/schema.sql`): `sounds` (+ `blurb`, `featured`, `curated`, `has_drums`, `has_melody`),
  FTS5 search, `reports`, `counters` (hashed-visitor rate limiting).
- Slim 4 API: search/browse with filters and sorts, featured row, one song, play + heart counts.
- **10 curated songs** composed in `tools/songs/compose.mjs` (validated against the planting rules), seeded as featured.
- App opens library songs with `play.html?s=<code>` (API first, static `songs/curated.json` fallback) and counts a play.
  The kid's own autosaved garden is backed up first; Settings → "Bring back my own garden".

### Front page ✅
`index.html`, styled after inventoriumlabs.com: hero, how it works, plant families + "try the rows" note keys,
the 10 gardeners (portraits rendered from the picker), the Sound Library (cards with rendered thumbnails, mood filter),
grown-ups section, footer. The app moved to `play.html`.

## Verified
Headless Chromium (swiftshader) run: loads with no console errors; keyboard planting, tree row rule,
undo/redo, mouse planting, Move, Prune, play/pause, tempo, share link round trip and autosave reload all pass.
Not yet tested on a real Chromebook: **do that first** (frame rate, audio latency, touch).

## Next
1. **Real Chromebook pass**: check FPS (target 60, auto quality kicks in under 40), audio drift, touch orbit vs tap.
2. Tune the look with `?dev` (see [[tuning]]).
3. **Sound Library, rest of M6b**: Step 0 Edusim audit, then share (POST + edit keys), remix, report, admin review
   queue, song pages `/s/<code>`, embed, QR codes.
4. **M5**: rain / wind weather, MP3 export (`Tone.Offline` + wasm-media-encoders in a worker, lamejs fallback, WAV option),
   Slim API sharing with codes + QR + remix. Note: the engine builds instruments on the live context; for offline
   export, refactor `AudioEngine.build()` to accept a context.
5. **M6** rules (`garden/rules.js` has the grammar stub), **M6b** Sound Library (audit Edusim's worlds/Stages DB first).
6. Later: Hazel's voice (Kokoro TTS, pre-rendered clips).

## Known issues / rough edges
- The bubble positions with JS each frame; on very small screens it docks to the corner.
- Wheelchair gardener (Dash) sits at the chair's origin; check the seat fit on a real screen and nudge if needed.
- `?dev` exposes `window.sg`; fine for dev, never needed in production.
- Low-end GPUs: the picker shows 10 skinned characters at once (~70 draw calls), worth profiling.
