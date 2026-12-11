# Sound Garden

*An Inventorium Labs digital playground: plant a garden, grow a song.*

Kids build a garden on a floating cartoon island at twilight. The island is a 22×8 grid; a little gardener hops
along the front of it like a playhead, and every plant in the column it lands on plays. Flowers chime, mushrooms
are drums, trees play bass, ferns hum chords and crystals sparkle. Higher rows play higher notes, always in a
major pentatonic scale, so every garden sounds good.

## Run it

```bash
npm install
npm run api        # Sound Library API on :8080 (PHP 8.1+ with pdo_sqlite; see api/README.md)
npm run dev        # open the printed URL: / is the front page, /play.html is the playground
npm run build      # static files in dist/
```

Two pages: **`index.html`** is the Inventorium Labs–style front page, **`play.html`** is the playground.
Upload the contents of `dist/` plus the `api/` folder (for the Sound Library). The live site is
<https://inventoriumlabs.com/soundgarden/>: `npm run deploy` builds, uploads over encrypted FTP and checks it
(setup and safety notes at the top of `tools/deploy-ftp.sh`; the live database is never overwritten). Without PHP everything still works:
the front page and `play.html?s=<code>` fall back to the static `songs/curated.json`.

### Handy URL flags
| Flag | Does |
|---|---|
| `?dev` | Opens the lil-gui tuning panel (bloom, outlines, glow, grid color, quality) and exposes `window.sg` for debugging. The <kbd>`</kbd> key opens it too. |
| `?noauto` | Turns off the automatic quality drop on slow devices (for profiling). |
| `#g=…` | A shared garden link (made by **Save & Share**). |
| `?s=<code>` | Open a Sound Library song, e.g. `play.html?s=mushroom-funk-27`. |
| `?shot` | Scene only, no overlay (used to render thumbnails). |

## Controls
- **Mouse / touch:** tap a seed, tap a tile. Drag to orbit, right-drag (or two fingers) to pan, wheel / pinch to zoom.
- **Keyboard:** arrows move the tile cursor, <kbd>Space</kbd> plants / picks up / prunes, <kbd>Delete</kbd> prunes,
  <kbd>1</kbd>–<kbd>5</kbd> pick a seed family (press again to cycle), <kbd>M</kbd> Move tool, <kbd>X</kbd> Prune tool,
  <kbd>P</kbd> play / pause, <kbd>Ctrl+Z</kbd> / <kbd>Ctrl+Y</kbd> undo / redo.

## What's in this build
Milestones **M0–M4b** of `docs/Sound-Garden-Build-Plan.md`: the island and soft-neon look, the beat engine,
15 plants in 5 families, the 10-gardener picker, juice (bloom, squash and stretch, particles, butterflies,
fireflies, dusk-to-night), and Hazel the Owl as a text-only tutor with a first-time tour. Plus a little of M5:
growth stages, local autosave and share-by-link. See `notes/status.md` for details and what's next.

## The Sound Library
A SQLite database of songs behind a small Slim PHP API (`api/`), seeded with **10 curated songs** composed in
`tools/songs/compose.mjs` (which checks every planting rule). Thumbnails and front-page images are rendered from the
real app by `tools/songs/render-images.mjs`. See `api/README.md`.

## Credits
3D models: [Kenney](https://kenney.nl) Nature Kit and Mini Characters 2.0 (CC0). Licenses are in `public/models/*/`.
Crystals, props and Hazel are built from primitives in code.
