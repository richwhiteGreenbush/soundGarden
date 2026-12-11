# Decisions

| Decision | Why |
|---|---|
| One step = an **8th note** (22 steps = 11 beats) | 16th-note steps made the gardener hop 6×/second at 96 BPM: frantic. 8ths feel relaxed and still groove. |
| Gardener walks a **path in front of row 0**, not over the tiles | Never blocks plants or clicks, and the column highlight shows what's playing. |
| Visual playhead is **computed from the transport** each frame | No drift between sound and hop, even after tab switches or slow frames. Note triggers use `Tone.Draw`. |
| Row 0 at the front, row 7 at the back | "Higher" rows read as further up the screen. |
| Trees only in rows 0–3 | Plan says bass is low rows only. Placing elsewhere shows a toast + Hazel hint. |
| Mushroom drum by row: 0–1 kick, 2–3 snare, 4–5 wood block, 6–7 hi-hat | Plan: pitch row picks the drum. One hit per drum per step (deduped). |
| Grid widened from **16 to 22 steps** (2026-12-10) | Asked for more room to build songs. `GRID.steps` drives the grid, stones, audio loop and saves; the island, decor, Hazel's perch and camera were hand-placed for 16, so they push outward by `WIDEN` / `widenX()` in `config.js`. Old 16-step gardens and links still load (the extra steps are empty). |
| Picking a seed plays a **sample on G** | Lets kids hear each family before planting. Fixed pitch (not a row) because a seed in the tray has no row yet; G is in C major pentatonic. |
| **Size sets the octave** within a family (2026-12-10) | Asked for: the biggest plant plays an octave lower, the smallest an octave higher (`octave` in `PLANT_TYPES`). Same note name, so every garden stays in the scale and "higher row = higher note" still holds. Exceptions for small speakers: trees keep today's bass for the biggest and step *up* (spire G2, oak G3, puffball G4 on row 3); kick and snare body only go up (smallest mushroom); snare rattle and hi-hat change filter brightness instead. Mushroom "size" is by eye: Puffcap big, Tallcap middle, Cap Cluster small. |
| **Synths only**, no samples | Zero download, nothing to license, easy `Tone.Offline` later. Budget allows samples later if wanted. |
| Crystals, props and Hazel are **procedural** | The Nature Kit has no crystals; no Hazel model exists yet. All restyle-able in code. Swap Hazel for a real model when Edusim's is available. |
| Plants are **InstancedMesh per type** with a per-instance `aGlow` attribute | Fixed draw calls regardless of plant count; each plant still glows and bounces on its own. |
| Outline = inverted hull with **smoothed normals** | Kenney meshes are flat-shaded; pushing along split normals cracks the hull. |
| Small parts merged with `mergeByMaterial` | Hazel and props went from ~45 to ~15 draw calls. |
| Row labels are **one flat strip** on the ground | 8 sprites cost 8 draw calls; one canvas texture costs 1. Text is pre-stretched to read from the tilted camera. |
| Gardener picker is a **separate scene** | Keeps the island's draw calls out of the picker and vice versa. Same composer, swapped scene/camera. |
| Moon is placed "at infinity" relative to the camera, a little below eye level | Default camera looks down ~32°, so a moon above the horizon would never be seen. |
| Stars cover the whole sphere | Same reason: it's a floating island, and stars below eye level are what you see behind it. |
| **Undo/redo covers plants only** | Swapping gardener, tempo or lights shouldn't be "undone" by a plant undo (plan: swap gardeners without changing the music). |
| Share = garden encoded in the **URL hash** for now | Works today with no server; becomes `/s/neon-tulip-42` codes when the Slim API exists. |
| Closing the picker counts as choosing | Keeps Hazel's tour moving if a kid just closes it with the default gardener. |
| Auto quality lowers DPR → bloom resolution → MSAA, **never removes bloom** | Plan §9: bloom is core to the look. |
| Neutral tone mapping | Keeps pastel neon hues truer than ACES or AgX. |
| Audio engine builds instantly and **resumes on every gesture** | Chromebooks suspend audio; waiting for resume before building dropped the first sound. |
| Curated songs are **composed in code** (`tools/songs/compose.mjs`) | Reproducible, reviewable, and validated against the same planting rules as the app. |
| Library songs open via `play.html?s=<code>` with a static JSON fallback | Works with the PHP API, and still works on static hosting or when the API is down. |
| Opening a shared song backs up the kid's own garden first | Loading a song replaces the autosave; the backup makes that safe. |
| Front page is its own tiny bundle (`src/site/`, no three.js) | Fast first load on Chromebooks; the 3D app only loads on `play.html`. |
| Hazel got a teal scarf | Matches Hazel on inventoriumlabs.com. |
| Front page reuses the inventoriumlabs.com tokens and components (copied CSS values, rebuilt markup) | The brief: use the IL site as the style guide. The IL bulb logo SVG was not copied; the rainbow wordmark is text. |
| Audio engine kept **light** (no MetalSynth/AMSynth/MonoSynth, voice caps, shared filters, 2.2 s reverb) and uses a **'playback' latency** context | Chromebook-class CPUs dropped audio under the original graph. Bigger buffers add ~40 ms of preview latency, which doesn't matter for a sequencer. |
| Nature sounds default to off | The wind noise source costs CPU even when quiet. |
