# Architecture

```
src/
  main.js               boot, renderer, camera, loop, pointer/keyboard, glue between everything
  config.js             palette, grid layout, plant catalog, growth thresholds
  data/gardeners.js     the 10 gardeners (model file, prop, glow, personality, step sound, hop style)
  scene/
    toon.js             gradient map, makeToon/makeNeon, rim glow, outlines, mergeByMaterial
    assets.js           GLTF loading + cache, extractParts/normalizeParts for static models
    island.js           island mesh, soil bed, stepping stones, decor, grass, sky, moon, stars, clouds, lights
    gridFloor.js        grid shader (lines, active column, hover, cursor), row labels strip
    plants.js           plant model loading, PlantField (instancing + per-plant animation), seed thumbnails
    character.js        build a restyled Kenney character (+ wheelchair, prop, animation actions)
    props.js            the 10 garden props, built from primitives
    gardener.js         the playhead gardener (hop/roll on the beat, personalities, trail)
    gardenerPicker.js   picker scene (pedestals in an arc)
    hazel.js            Hazel the Owl model + idle animation + bubble anchor
    particles.js        pooled Points: note puffs, sparks, dirt, trail, growth sparkle
    ambient.js          butterflies (instanced, shader flap) + fireflies (Points)
    effects.js          composer: bloom, vignette, tone mapping, quality levels
  audio/
    engine.js           Tone.js transport, instruments per family, drums, sfx, step sounds, nature layer
    scales.js           scale lock + row → MIDI
    sync.js             drawAt(time, fn) → Tone.Draw
  garden/
    state.js            garden data (plan §6 format), undo/redo, autosave, share-link encoding, maker names, title filter
    grid.js             raycast pointer → (step, row)
    rules.js            M6 placeholder
  tutor/
    hints.json          Hazel's tour, hints and music tips (edit text here)
    hints.js            tour/hint logic, show-once tracking, idle wait, hush
  ui/
    app.js              Alpine store (all overlay state + actions)
    styles.css
  site/
    site.js / site.css  front page (inventoriumlabs.com style; no three.js)
index.html              front page
play.html               the playground (overlay markup, Alpine)
api/                    Sound Library: Slim 4 + SQLite (see api/README.md)
tools/songs/            compose.mjs (10 curated songs) + render-images.mjs (thumbnails, hero, gardener portraits)
public/songs/           curated.json (static copy) + thumbs/
public/img/             hero.jpg + gardeners/
public/models/          Kenney GLBs (+ licenses)
```

## The beat → visuals flow
1. `AudioEngine.start()` (first click) builds instruments and `transport.scheduleRepeat(cb, '8n')`.
2. Each callback gets an audio `time`; `main.js` `audio.onStep(step, time)` plays every plant in that column at `time`
   (drums deduped per step), plus the gardener's step sound.
3. `drawAt(time, …)` (Tone.Draw) fires the visuals when the sound is actually heard: plant glow + squash,
   note particles, butterflies, growth, fireflies pulse, UI beat dot.
4. Separately, every frame `audio.stepPosition()` (transport ticks at `Tone.immediate()`) drives the gardener's
   hop and the grid's active column, so they can't drift.

## Garden changes
`Garden` (EventTarget) emits `change` with `{kind, plant}`. `main.js` re-syncs `PlantField` slots, updates the UI,
and plays the right effect (plant pop, prune, move preview, grow sparkle). Autosave is debounced 400 ms.

## Draw calls (measured, 21-plant garden, dusk)
~136 total including bloom/post passes. Biggest chunks: plants (2 per material part per type that's present),
decor (14), Hazel (~15), gardener (~10), sky (4), post-processing (~15).
