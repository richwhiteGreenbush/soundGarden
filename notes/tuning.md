# Tuning guide

Open the app with `?dev` (or press <kbd>`</kbd>) for live sliders. Anything you like, copy back into code.

## The look
| Knob | Where | Now | Notes |
|---|---|---|---|
| Bloom intensity / threshold / smoothing / radius | `scene/effects.js` `BLOOM_DEFAULTS` | 0.85 / 0.62 / 0.35 / 0.78 | If something is "too bright", lower its emissive first (plan §5). |
| Neon emissive (global) | `SHARED.uGlowScale` in `scene/toon.js` | 1 | Multiplies every neon part. |
| Plant resting glow | `main.js` `plantField.baseGlow = 0.22 + lights * 0.32` | dusk 0.22 → night 0.54 | Spike on a note is 2.4 (`PlantField.trigger`). |
| Outline thickness | per call to `addOutline` / `makeOutlineMaterial`; global `SHARED.uOutlineScale` | plants 0.028, island 0.09 | |
| Palette | `config.js` `PALETTE`, `DARK` | plan §5 colors | Family colors are in `FAMILIES`. |
| Sky dusk/night colors | `island.js` `skyColors` | | Horizon glow fades out toward night. |
| Moon position/size | `island.js` `MOON_DIR`, plane size 95 | | |
| Grid line color + brightness | `gridFloor.js` (`uLine`, `lineI`) | blue #8FB3FF | |
| Camera framing | `main.js` `homeCamera()` (distance 23.5, polar 1.02) and controls limits | | |
| Plant sizes | `config.js` `PLANT_TYPES[].height/width`, `STAGE_SCALE` | | |
| Squash amount | `PlantField.update` (`0.28` / `0.16`), calm mode uses `bounce = 0.35` | | |

## The sound
| Knob | Where |
|---|---|
| Instrument voices and volumes | `audio/engine.js` `build()` |
| Which drum each row plays | `AudioEngine.playPlant` (mushroom case) and `drum()` |
| Growth layers (octave, echo, arpeggio) | `AudioEngine.playPlant` |
| Growth speed | `config.js` `GROW_AT` (12 and 36 plays) |
| Night reverb | `AudioEngine.setLights` (wet 0.16 → 0.46) |
| Gardener step sounds | `AudioEngine.step` |

## What to tune next (suggested)
1. **Bloom vs. emissive balance on a real Chromebook screen**: the headless renders look right, but panels vary.
2. **Tree heights**: tall trees in rows 2–3 can hide plants behind them from low camera angles. Consider capping at ~1.8.
3. **Flower bell timbre**: FM bell (`harmonicity 3.01`, `modulationIndex 5`) is pleasant but a touch plain; try a
   sample-based chime once there's a sample budget.
4. **Clouds**: the pink-rimmed clouds behind the island can read as hills. Try `rim.strength` 0.3 or move them further out.
5. **Hop heights** per gardener in `data/gardeners.js` (`hop.height`, `landSquash`, `spinEvery`, `sway`, `lean`).
6. **Hazel**: colors are a guess (brown-mauve owl with glasses). Match Edusim's Hazel when her model/art is available.
