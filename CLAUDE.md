# Sound Garden — notes for Claude

**Read `notes/` first** (start at `notes/README.md`), and keep it updated as work happens:
`notes/status.md` (what's built, what's next), `notes/decisions.md` (why things are the way they are),
`notes/tuning.md` (look/sound knobs), `notes/architecture.md` (module map and data flow).

The full product plan is `docs/Sound-Garden-Build-Plan.md`.

## What this is
An Inventorium Labs digital playground: a cartoon 3D floating island where kids plant a 16×8 grid garden.
A gardener character walks across it like a playhead and every plant it passes plays a note.
Free, no install, no sign-up, Chromebook-friendly.

## Stack (don't swap these without a decision note)
- Vanilla **three.js** (no React / R3F), **Vite** for local builds only. Output is static `dist/` (server has no Node).
- **Tone.js** for audio (synths only, no samples yet), **pmndrs postprocessing** for bloom,
  **camera-controls**, **Alpine.js** for the HTML overlay, **lil-gui** for dev tweaks (lazy loaded).
- **Slim PHP + SQLite** Sound Library in `api/` (read routes + play/heart counts built; sharing/admin not yet).
  Plan §6c Step 0 (match Edusim's DB/API patterns) is still to do. See `api/README.md`.
- Front page `index.html` follows the **inventoriumlabs.com** style guide (Fredoka/Nunito, cream + ink, pop shadows,
  tilted cards); its code is `src/site/`. Keep it light: it must not import three.js.

## Commands
```bash
npm install
npm run api      # Sound Library API (Slim PHP + SQLite) on :8080; Vite proxies /api to it
npm run dev      # http://localhost:5173  (/ = front page, /play.html = app; add ?dev for lil-gui, or press `)
npm run songs    # recompose the 10 curated songs + reseed the database
npm run build    # -> dist/ (relative paths; upload anywhere, e.g. /soundgarden/)
npm run preview  # serve dist/ locally
```

## Rules of thumb
- **Performance budget (plan §9):** DPR ≤ 1.5, < 150 draw calls, < 300k triangles, textures ≤ 1024 px.
  Anything repeated > 10 times is instanced. Check with `?dev` → Performance → "log draw calls".
  A full 21-plant garden currently renders in ~136 draw calls (including post-processing passes).
- **Anything on the beat uses Tone's clock** (`transport.scheduleRepeat` + `Tone.Draw` via `audio/sync.js`),
  never `setTimeout`. Visual playhead position is derived from the transport each frame, so it can't drift.
- Palette, grid layout and the plant catalog live in `src/config.js`. Gardeners live in `src/data/gardeners.js`.
  Hazel's words live in `src/tutor/hints.json`.
- Keep the neon **soft**: lower a part's emissive before touching bloom.
- `MeshToonMaterial` has no `flatShading`; for faceted looks use non-indexed geometry + `computeVertexNormals()`.
- Tone.js signatures differ per instrument: `MetalSynth.triggerAttackRelease(note, dur, time, vel)` but
  `NoiseSynth.triggerAttackRelease(dur, time, vel)`. A wrong order silently mis-times notes.
- Audio must start/resume on a user gesture; `AudioEngine.start()` is called on every tap/key (ChromeOS suspends audio).
- Avoid GLSL reserved words as variable names (`active`, `input`, `output`, `filter`…); swiftshader rejects them.
- Kids' data: no accounts, no names. Only random maker names ("Brave Otter 42") and word-filtered titles.
