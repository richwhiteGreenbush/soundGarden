// Sound Garden: boot, renderer, camera, main loop, and the glue between the 3D scene, audio, garden data and UI.
import './ui/styles.css';
import * as THREE from 'three';
import CameraControls from 'camera-controls';

import { GRID, WIDEN, PALETTE, FAMILIES, PLANT_BY_ID, PLANT_TYPES, GROW_AT } from './config.js';
import { SHARED } from './scene/toon.js';
import { buildWorld } from './scene/island.js';
import { buildGridFloor } from './scene/gridFloor.js';
import { loadPlantModels, PlantField, renderThumbnails } from './scene/plants.js';
import { Gardener } from './scene/gardener.js';
import { GardenerPicker } from './scene/gardenerPicker.js';
import { Hazel } from './scene/hazel.js';
import { Particles } from './scene/particles.js';
import { Ambient } from './scene/ambient.js';
import { createEffects } from './scene/effects.js';
import { AudioEngine } from './audio/engine.js';
import { rowNames } from './audio/scales.js';
import { drawAt } from './audio/sync.js';
import { Garden } from './garden/state.js';
import { pickTile, pickGround } from './garden/grid.js';
import { Tutor } from './tutor/hints.js';
import { GARDENERS, GARDENER_BY_ID } from './data/gardeners.js';
import { createStore, startUI } from './ui/app.js';

CameraControls.install({ THREE });

const MAX_DPR = 1.5;
const canvas = document.getElementById('scene');
const params = new URLSearchParams(location.search);
// ?shot hides the overlay and Hazel (used to render song thumbnails and front-page images)
const shotMode = params.has('shot');
if (shotMode) document.documentElement.classList.add('shot');
let songCode = null;
let playCounted = false;

/** Load a Sound Library song by share code: the API first, then the static copy of the curated songs. */
async function loadLibrarySong(code) {
  try {
    const r = await fetch(`api/sounds/${encodeURIComponent(code)}`);
    if (r.ok) return (await r.json()).garden;
  } catch {
    /* no API here: fall through */
  }
  try {
    const list = await (await fetch('songs/curated.json')).json();
    return list.find((s) => s.share_code === code)?.garden ?? null;
  } catch {
    return null;
  }
}

/** Count one play of a library song (the API ignores repeats from the same visitor that day). */
function countLibraryPlay() {
  if (!songCode || playCounted) return;
  playCounted = true;
  fetch(`api/sounds/${encodeURIComponent(songCode)}/play`, { method: 'POST' }).catch(() => {});
}

// ---------- app bridge (used by the Alpine store) ----------
const app = {};
const ui = createStore(app);
startUI();

// ---------- renderer / scene / camera ----------
const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: false, // MSAA happens in the composer
  powerPreference: 'high-performance',
  stencil: false,
});
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.info.autoReset = false; // we reset once per frame so the stats cover every pass
let dprCap = MAX_DPR;
renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));

const scene = new THREE.Scene();
scene.fog = new THREE.Fog('#3B2A63', 55, 190);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 1200);

const controls = new CameraControls(camera, canvas);
controls.smoothTime = 0.3;
controls.draggingSmoothTime = 0.12;
controls.minDistance = 9;
controls.maxDistance = 40;
controls.minPolarAngle = 0.3;
controls.maxPolarAngle = 1.28;
controls.minAzimuthAngle = -1.1;
controls.maxAzimuthAngle = 1.1;
controls.dollyToCursor = true;
controls.setBoundary(new THREE.Box3(new THREE.Vector3(-7 - WIDEN, -1, -5), new THREE.Vector3(7 + WIDEN, 3, 4)));
controls.mouseButtons.right = CameraControls.ACTION.TRUCK;
controls.touches.two = CameraControls.ACTION.TOUCH_DOLLY_TRUCK;

function homeCamera(animate = false) {
  const aspect = innerWidth / innerHeight;
  // On narrow screens the island's width sets the distance; it's wider when the grid is (see WIDEN).
  const widthFit = 1.55 * ((13.4 + WIDEN) / 13.4);
  const dist = 23.5 * Math.max(1, widthFit / aspect);
  const polar = 1.02, az = 0;
  controls.setLookAt(
    Math.sin(az) * Math.sin(polar) * dist,
    Math.cos(polar) * dist,
    Math.cos(az) * Math.sin(polar) * dist - 0.6,
    0, -0.4, -0.6,
    animate
  );
}
homeCamera();

const effects = createEffects(renderer, scene, camera);
const picker = new GardenerPicker();

// ---------- systems (filled in during boot) ----------
const audio = new AudioEngine();
const garden = new Garden();
let world, grid, plantField, gardener, hazel, particles, ambient;
let pickerReady = null;
const stoneGlow = new Float32Array(GRID.steps);
let lights = 0.3; // 0 = dusk, 1 = night
let calm = false;

const tutor = new Tutor({
  onShow(b) {
    ui.bubble = b;
    if (b) {
      audio.chime();
      hazel?.attention();
    }
    if (hazel) hazel.talking = !!b;
  },
});
app.tutor = tutor;
app.garden = garden;

// ---------- boot ----------
async function boot() {
  ui.loadingText = 'Building the island…';
  world = await buildWorld(scene);
  grid = buildGridFloor();
  world.island.add(grid.mesh, grid.labels.group);
  grid.labels.setNames(rowNames(GRID.rows, 'major_pentatonic', 'C4'));

  ui.loadingText = 'Sprouting seeds…';
  const models = await loadPlantModels();
  plantField = new PlantField(models);
  world.island.add(plantField.group);
  particles = new Particles(world.island);
  ambient = new Ambient(world.island, plantField);

  ui.loadingText = 'Waking the gardener…';
  gardener = new Gardener(world.island, {
    onLand(i, pos, def) {
      stoneGlow[i] = 2.2;
      particles.trail(pos, def.glow);
    },
  });
  hazel = new Hazel(world.island);
  await hazel.init();

  // garden: shared link first, then autosave, then a fresh garden
  // garden: shared link (#g=) or library song (?s=code) first, then autosave, then a fresh garden
  const fromLink = Garden.fromLinkHash(location.hash);
  songCode = params.get('s');
  const fromSong = !fromLink && songCode ? await loadLibrarySong(songCode) : null;
  const opened = fromLink ?? fromSong;
  const saved = Garden.loadLocal();
  if (opened && saved?.plants?.length) Garden.backupLocal(saved); // keep the kid's own garden safe
  garden.load(opened ?? saved ?? undefined);
  if (fromLink) history.replaceState(null, '', location.pathname + location.search);
  if (songCode && !fromSong) ui.toast('Hmm, that song could not be found.');
  await gardener.set(GARDENER_BY_ID[garden.data.gardener], { dropIn: false });
  applyGardenSettings();
  plantField.sync(garden.plants);
  syncUI();

  ui.thumbs = renderThumbnails(models);
  applyPrefs();
  if (shotMode) {
    tutor.s.hushed = true;
    tutor.hide();
  }
  onResize();

  // the picker loads its 10 characters in the background
  pickerReady = picker.init().catch((e) => console.error('picker', e));
  picker.onChange = (_, i) => (ui.pickerIndex = i);
  picker.onChosen = (def) => finishChoose(def);

  ui.loading = false;
  if (opened) ui.toast(`Opened “${garden.data.name}” by ${garden.data.maker}. Press ▶ to listen!`);
  ui.hasBackup = Garden.hasBackup();

  const firstVisit = !saved && !opened && !shotMode && tutor.tourActive && tutor.s.tourStep === 0;
  if (firstVisit) app.openPicker();

  if (params.has('dev')) loadDevGui();
  requestAnimationFrame(frame);
}

function applyGardenSettings() {
  const d = garden.data;
  ui.tempo = d.tempo;
  audio.setTempo(d.tempo);
  ui.lights = Math.round(d.lights * 100);
  lights = d.lights;
  audio.setLights(lights);
  ui.gardenerId = d.gardener;
  if (gardener && gardener.def?.id !== d.gardener) gardener.set(GARDENER_BY_ID[d.gardener], { dropIn: true });
}

function syncUI() {
  ui.plantCount = garden.plants.length;
  ui.canUndo = garden.undoStack.length > 0;
  ui.canRedo = garden.redoStack.length > 0;
}

function applyPrefs() {
  app.setVolume(ui.volume / 100);
  app.setNature(ui.nature / 100);
  app.setStepSounds(ui.stepSounds);
  app.setCalm(ui.calm);
  ui.hushed = tutor.hushed;
}

// ---------- garden changes ----------
let pickedTile = null; // for the Move tool
const tmpV = new THREE.Vector3();

garden.addEventListener('change', (e) => {
  const { kind, plant } = e.detail;
  if (!plantField) return;
  plantField.sync(garden.plants);
  syncUI();
  const famColor = plant ? FAMILIES[PLANT_BY_ID[plant.type].family].color : PALETTE.green;
  switch (kind) {
    case 'plant':
    case 'swap':
      particles.plantBurst(plantField.topOf(plant, tmpV).setY(GRID.y), famColor);
      audio.pop();
      audio.preview(plant);
      tutor.event('planted');
      if (PLANT_BY_ID[plant.type].family === 'mushroom') tutor.event('plantedMushroom');
      break;
    case 'prune':
      particles.plantBurst(plantField.topOf(plant, tmpV).setY(GRID.y), '#7A6A9A');
      audio.prune();
      break;
    case 'move':
      audio.preview(plant);
      plantField.trigger(plant.id, 0.8);
      if (e.detail.fromRow !== e.detail.toRow) tutor.event('movedRow');
      break;
    case 'grow':
      particles.growSparkle(plantField.topOf(plant, tmpV), famColor);
      plantField.grew(plant.id);
      audio.sparkle();
      tutor.event('grew');
      break;
    case 'undo':
    case 'redo':
    case 'load':
      applyGardenSettings();
      break;
  }
});

// ---------- the beat ----------
audio.onStep = (step, time) => {
  const playingPlants = garden.plants.filter((p) => p.step === step);
  const drumHits = {};
  for (const p of playingPlants) audio.playPlant(p, time, 1, drumHits);
  audio.playDrums(drumHits, time);
  if (gardener?.def) audio.step(gardener.def.step, time);
  const hasHat = 'hat' in drumHits;
  drawAt(time, () => {
    for (const p of playingPlants) {
      plantField.trigger(p.id);
      const fam = FAMILIES[PLANT_BY_ID[p.type].family];
      particles.notePuff(plantField.topOf(p, tmpV), fam.color);
      ambient.plantPlayed(p);
      // plants that play often grow a stage
      if (garden.plants.includes(p)) {
        p.plays = (p.plays ?? 0) + 1;
        if (p.stage < 3 && p.plays >= GROW_AT[p.stage + 1]) garden.grow(p);
      }
    }
    if (hasHat) ambient.beatPulse(1);
    else if (step % 2 === 0) ambient.beatPulse(0.4);
    if (step % 2 === 0) {
      ui.beat = true;
      setTimeout(() => (ui.beat = false), 90);
    }
  });
};

// ---------- app API for the UI ----------

Object.assign(app, {
  togglePlay() {
    if (audio.playing) {
      audio.pause();
      ui.playing = false;
    } else {
      audio.play();
      ui.playing = true;
      tutor.event('played');
      countLibraryPlay();
    }
  },
  stop() {
    audio.stop();
    ui.playing = false;
    if (gardener) gardener.restCol = 0;
  },
  setTempo(bpm) {
    audio.setTempo(bpm);
    garden.set('tempo', bpm);
  },
  setLights(v) {
    lights = v;
    audio.setLights(v);
    garden.set('lights', v);
    if (v > 0.7) tutor.event('night');
  },
  setVolume(v) {
    audio.setVolume(v);
  },
  setNature(v) {
    audio.setNature(v);
  },
  setStepSounds(on) {
    audio.stepSounds = on;
  },
  setCalm(on) {
    calm = on;
    effects.setCalm(on);
    if (plantField) plantField.bounce = on ? 0.35 : 1;
    if (particles) particles.density = on ? 0.4 : 1;
    if (gardener) gardener.calm = on;
    if (grid) grid.uniforms.uFlash.value = on ? 0.15 : 1;
  },
  setHushed(on) {
    tutor.setHushed(on);
    ui.hushed = on;
  },
  seedPicked(id) {
    audio.sample(id); // a taste of the seed's sound, on G
  },
  toolChanged() {
    pickedTile = null;
    if (grid) grid.uniforms.uPicked.value.set(-10, -10);
  },
  undo() {
    garden.undo();
  },
  redo() {
    garden.redo();
  },
  clear() {
    garden.clear();
  },
  restoreBackup() {
    const b = Garden.takeBackup();
    if (!b) return;
    garden.load(b, { keepUndo: true });
    ui.hasBackup = false;
    ui.toast('Your own garden is back!');
  },
  shareLink() {
    return `${location.origin}${location.pathname}#${garden.toLinkHash()}`;
  },
  shared() {
    garden.saveLocal();
    gardener?.celebrate();
    audio.cheer();
    tutor.event('shared');
  },
  async openPicker() {
    ui.settingsOpen = false;
    ui.pickerOpen = true;
    const idx = Math.max(0, GARDENERS.findIndex((g) => g.id === garden.data.gardener));
    picker.select(idx);
    effects.setView(picker.scene, picker.camera);
    await pickerReady;
  },
  closePicker() {
    ui.pickerOpen = false;
    effects.setView(scene, camera);
    tutor.event('gardenerChosen'); // closing keeps the current gardener, which counts as a choice
  },
  pickerStep(d) {
    picker.next(d);
    audio.step(picker.selected.step);
  },
  chooseGardener() {
    picker.choose();
    audio.cheer();
  },
  previewStep(kind) {
    audio.start();
    audio.step(kind, undefined, { force: true });
  },
});

function finishChoose(def) {
  garden.set('gardener', def.id);
  ui.gardenerId = def.id;
  app.closePicker();
  gardener.set(def, { dropIn: true });
}

// ---------- audio unlock / resume ----------
// Browsers only allow audio after a user gesture, and ChromeOS can suspend it later (tab switch, sleep,
// headphones, Bluetooth). Every tap, click or key press anywhere starts or resumes it.
function unlockAudio() {
  audio.start();
}
for (const type of ['pointerdown', 'keydown', 'touchend']) {
  document.addEventListener(type, unlockAudio, { capture: true });
}
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && audio.started) audio.resume();
});
audio.onStateChange = (audible) => {
  if (!audible && ui.playing) ui.toast('Tap anywhere to turn the sound back on 🔈');
};

// ---------- pointer + keyboard ----------
const ndc = new THREE.Vector2();
let down = null;
let cursor = { step: 0, row: 0, visible: false };

function setNdc(e) {
  const r = canvas.getBoundingClientRect();
  ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
}

canvas.addEventListener('pointerdown', (e) => {
  tutor.input();
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
});

canvas.addEventListener('pointermove', (e) => {
  tutor.input();
  if (!grid || ui.pickerOpen) return;
  setNdc(e);
  const hit = pickTile(ndc, camera, grid.mesh);
  if (hit) {
    grid.uniforms.uHover.value.set(hit.step, hit.row);
    grid.uniforms.uHoverOk.value = toolAllowed(hit.step, hit.row) ? 1 : 0;
  } else grid.uniforms.uHover.value.set(-10, -10);
  ambient.cursor = pickGround(ndc, camera, world.island);
});

canvas.addEventListener('pointerleave', () => {
  if (grid) grid.uniforms.uHover.value.set(-10, -10);
  if (ambient) ambient.cursor = null;
});

canvas.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 600;
  const startX = down.x;
  down = null;
  setNdc(e);
  if (ui.pickerOpen) {
    if (moved > 40) picker.next(e.clientX < startX ? 1 : -1);
    else if (moved < 8) picker.pick(ndc);
    return;
  }
  if (moved > 7 || !quick || !grid) return; // that was a camera drag
  const hit = pickTile(ndc, camera, grid.mesh);
  if (hit) act(hit.step, hit.row);
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());

function toolAllowed(step, row) {
  if (ui.tool === 'plant') return garden.allowed(ui.seed, row);
  if (ui.tool === 'prune') return !!garden.at(step, row);
  if (ui.tool === 'move') {
    if (!pickedTile) return !!garden.at(step, row);
    const p = garden.at(pickedTile.step, pickedTile.row);
    return !!p && garden.allowed(p.type, row);
  }
  return true;
}

/** Apply the current tool to a tile. */
function act(step, row) {
  if (ui.tool === 'plant') {
    if (!garden.allowed(ui.seed, row)) {
      ui.toast('Trees play deep bass, so they only grow in the bottom 4 rows.');
      tutor.event('treeRow');
      return;
    }
    const existing = garden.at(step, row);
    if (existing && existing.type === ui.seed) {
      audio.preview(existing);
      plantField.trigger(existing.id, 0.8);
      return;
    }
    garden.place(ui.seed, step, row);
  } else if (ui.tool === 'prune') {
    garden.remove(step, row);
  } else if (ui.tool === 'move') {
    if (!pickedTile) {
      const p = garden.at(step, row);
      if (!p) return;
      pickedTile = { step, row };
      grid.uniforms.uPicked.value.set(step, row);
      audio.preview(p);
      plantField.trigger(p.id, 0.6);
    } else {
      const ok = garden.move(pickedTile, { step, row });
      if (!ok && !(pickedTile.step === step && pickedTile.row === row)) {
        ui.toast('That plant can’t go there.');
        return;
      }
      app.toolChanged();
    }
  }
}

function familyKey(n) {
  const fam = Object.values(FAMILIES).find((f) => f.key === n);
  if (!fam) return;
  const seeds = PLANT_TYPES.filter((p) => p.family === fam.id);
  const cur = seeds.findIndex((p) => p.id === ui.seed);
  const next = cur >= 0 && ui.tool === 'plant' ? seeds[(cur + 1) % seeds.length] : seeds[0];
  ui.selectSeed(next.id);
}

window.addEventListener('keydown', (e) => {
  tutor.input();
  const tag = e.target?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (ui.loading || ui.shareOpen) return;

  if (ui.pickerOpen) {
    if (e.key === 'ArrowLeft') app.pickerStep(-1);
    else if (e.key === 'ArrowRight') app.pickerStep(1);
    else if (e.key === 'Enter') app.chooseGardener();
    else if (e.key === 'Escape') app.closePicker();
    else return;
    e.preventDefault();
    return;
  }

  const onButton = tag === 'BUTTON';
  const mod = e.ctrlKey || e.metaKey;
  if (mod && e.key.toLowerCase() === 'z') {
    e.shiftKey ? garden.redo() : garden.undo();
    e.preventDefault();
    return;
  }
  if (mod && e.key.toLowerCase() === 'y') {
    garden.redo();
    e.preventDefault();
    return;
  }
  if (mod) return;

  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  if (arrows[e.key] && !onButton) {
    const [dx, dy] = arrows[e.key];
    if (cursor.visible) {
      cursor.step = Math.max(0, Math.min(GRID.steps - 1, cursor.step + dx));
      cursor.row = Math.max(0, Math.min(GRID.rows - 1, cursor.row + dy));
    }
    cursor.visible = true;
    grid.uniforms.uCursor.value.set(cursor.step, cursor.row);
    e.preventDefault();
    return;
  }
  if ((e.key === ' ' || e.key === 'Enter') && !onButton && cursor.visible) {
    act(cursor.step, cursor.row);
    e.preventDefault();
    return;
  }
  if ((e.key === 'Delete' || e.key === 'Backspace') && cursor.visible) {
    garden.remove(cursor.step, cursor.row);
    e.preventDefault();
    return;
  }
  if (e.key === 'Escape') {
    app.toolChanged();
    ui.settingsOpen = false;
    return;
  }
  const k = e.key.toLowerCase();
  if ('12345'.includes(k) && k.length === 1) familyKey(k);
  else if (k === 'm') ui.selectTool('move');
  else if (k === 'x') ui.selectTool('prune');
  else if (k === 'p') app.togglePlay();
  else if (k === '`') loadDevGui();
});

// ---------- resize ----------
function onResize() {
  const w = innerWidth, h = innerHeight;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, dprCap));
  renderer.setSize(w, h, false);
  effects.setSize(w, h);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  picker.setAspect(w / h);
  particles?.setPixelScale(h * renderer.getPixelRatio());
}
window.addEventListener('resize', () => {
  onResize();
  homeCamera(true);
});

// ---------- main loop ----------
const timer = new THREE.Timer();
timer.connect(document);
let t = 0;
let fpsAcc = 0, fpsFrames = 0;
let slowTime = 0;
const bubbleEl = document.getElementById('bubble');
const anchor = new THREE.Vector3();

function frame(now) {
  requestAnimationFrame(frame);
  timer.update(now);
  renderer.info.reset();
  const dt = Math.min(timer.getDelta(), 0.05);
  t += dt;
  SHARED.uTime.value = t;

  if (ui.pickerOpen) {
    picker.update(dt, t);
  } else {
    controls.update(dt);
    world.island.position.y = Math.sin(t * 0.5) * (calm ? 0.04 : 0.08);

    const playing = audio.playing;
    const stepPos = audio.stepPosition();
    const stepDur = audio.stepDur;

    // grid: light-up column + beat flash
    if (playing && stepPos != null) {
      const s = ((stepPos % GRID.steps) + GRID.steps) % GRID.steps;
      grid.uniforms.uActiveCol.value = Math.floor(s);
      grid.uniforms.uBeat.value = Math.exp(-(s % 1) * 4);
    } else {
      grid.uniforms.uActiveCol.value = -1;
      grid.uniforms.uBeat.value = 0;
    }
    grid.uniforms.uTime.value = t;
    grid.uniforms.uNight.value = lights;

    // stepping stones glow where the gardener lands
    const baseStone = 0.12 + lights * 0.15;
    for (let i = 0; i < GRID.steps; i++) {
      stoneGlow[i] = baseStone + (stoneGlow[i] - baseStone) * Math.exp(-dt * 3.5);
      world.stones.glow.setX(i, Math.max(stoneGlow[i], baseStone));
    }
    world.stones.glow.needsUpdate = true;

    plantField.baseGlow = 0.22 + lights * 0.32;
    plantField.update(dt, t);
    gardener.update(dt, t, { playing, stepPos, stepDur });
    ambient.update(dt, t, lights, innerHeight * renderer.getPixelRatio());
    particles.update(dt);
    hazel.update(dt, t);
    world.update(dt, t, lights, camera, renderer.getPixelRatio());

    tutor.tick(dt, {
      plantCount: garden.plants.length,
      distinctRows: new Set(garden.plants.map((p) => p.row)).size,
      hasMushroom: garden.plants.some((p) => PLANT_BY_ID[p.type].family === 'mushroom'),
      playing,
      blocked: ui.shareOpen,
    });
  }
  if (ui.pickerOpen) tutor.tick(dt, { plantCount: 1, distinctRows: 2, hasMushroom: true, playing: false, blocked: false });

  positionBubble();
  effects.render(dt);
  fpsMeter(now);
}

/** Anchor Hazel's bubble above her head; dock it in the corner when she's off screen or the picker is open. */
function positionBubble() {
  if (!ui.bubble || !bubbleEl) return;
  let docked = ui.pickerOpen;
  if (!docked) {
    hazel.bubbleAnchor(anchor).project(camera);
    docked = anchor.z > 1 || Math.abs(anchor.x) > 1.05 || Math.abs(anchor.y) > 1.05;
    if (!docked) {
      const x = (anchor.x * 0.5 + 0.5) * innerWidth;
      const y = (-anchor.y * 0.5 + 0.5) * innerHeight;
      const w = bubbleEl.offsetWidth, h = bubbleEl.offsetHeight;
      const left = Math.max(10, Math.min(innerWidth - w - 10, x - 34));
      const top = Math.max(70, Math.min(innerHeight - h - 130, y - h - 18));
      bubbleEl.style.left = `${left}px`;
      bubbleEl.style.top = `${top}px`;
      bubbleEl.style.bottom = 'auto';
    }
  }
  bubbleEl.classList.toggle('docked', docked);
  if (docked) {
    bubbleEl.style.left = '20px';
    bubbleEl.style.top = 'auto';
    bubbleEl.style.bottom = ui.pickerOpen ? '190px' : '140px';
  }
}

/** FPS counter + automatic quality: lower resolution (never drop bloom) on slow devices. */
let fpsLast = 0;
function fpsMeter(now) {
  // measured in real (wall-clock) time; the game clock is capped per frame, so it can't see slow frames
  if (!fpsLast) fpsLast = now;
  fpsFrames++;
  const elapsed = (now - fpsLast) / 1000;
  if (elapsed >= 0.5) {
    const fps = fpsFrames / elapsed;
    ui.fps = Math.round(fps);
    if (fps < 40 && !params.has('noauto')) slowTime += elapsed;
    else slowTime = Math.max(0, slowTime - elapsed);
    if (slowTime > 2) {
      slowTime = 0;
      lowerQuality();
    }
    fpsLast = now;
    fpsFrames = 0;
  }
}

/** Step quality down: resolution first, then bloom resolution and MSAA. Bloom itself is never dropped. */
function lowerQuality() {
  if (dprCap > 1) dprCap = 1;
  else if (effects.state.quality > 0) effects.setQuality(effects.state.quality - 1);
  else if (dprCap > 0.75) dprCap = 0.75;
  else return;
  onResize();
}

// ---------- dev tweaking (lil-gui): add ?dev to the URL or press ` ----------
let gui = null;
async function loadDevGui() {
  if (gui) return gui.show(gui._hidden);
  const { default: GUI } = await import('lil-gui');
  gui = new GUI({ title: 'Sound Garden dev' });
  const b = effects.bloom;
  const look = {
    bloomIntensity: effects.state.intensity,
    threshold: b.luminanceMaterial.threshold,
    smoothing: b.luminanceMaterial.smoothing,
    radius: b.mipmapBlurPass.radius,
    outline: SHARED.uOutlineScale.value,
    neonGlow: SHARED.uGlowScale.value,
    vignette: effects.vignette.darkness,
    ground: PALETTE.ground,
    gridLine: '#' + grid.uniforms.uLine.value.getHexString(),
    quality: effects.state.quality,
    dprCap,
  };
  const f1 = gui.addFolder('Bloom');
  f1.add(look, 'bloomIntensity', 0, 3, 0.01).onChange((v) => effects.setIntensity(v));
  f1.add(look, 'threshold', 0, 1.5, 0.01).onChange((v) => (b.luminanceMaterial.threshold = v));
  f1.add(look, 'smoothing', 0, 1, 0.01).onChange((v) => (b.luminanceMaterial.smoothing = v));
  f1.add(look, 'radius', 0, 1, 0.01).onChange((v) => (b.mipmapBlurPass.radius = v));
  const f2 = gui.addFolder('Look');
  f2.add(look, 'outline', 0, 3, 0.01).onChange((v) => (SHARED.uOutlineScale.value = v));
  f2.add(look, 'neonGlow', 0, 3, 0.01).name('neon emissive').onChange((v) => (SHARED.uGlowScale.value = v));
  f2.add(look, 'vignette', 0, 1, 0.01).onChange((v) => (effects.vignette.darkness = v));
  f2.addColor(look, 'gridLine').onChange((v) => grid.uniforms.uLine.value.set(v));
  f2.add({ lights }, 'lights', 0, 1, 0.01).name('dusk → night').onChange((v) => ui.setLights(v * 100));
  const f3 = gui.addFolder('Performance');
  f3.add(look, 'quality', [0, 1, 2]).onChange((v) => effects.setQuality(Number(v)));
  f3.add(look, 'dprCap', 0.75, 2, 0.25).onChange((v) => {
    dprCap = v;
    onResize();
  });
  f3.add({ info: () => console.table(renderer.info.render) }, 'info').name('log draw calls');
  window.sg = { quality: () => ({ q: effects.state.quality, dprCap, dpr: renderer.getPixelRatio() }), renderer, scene, camera, controls, garden, audio, effects, plantField, gardener, picker, tutor, grid };
}

boot().catch((err) => {
  console.error(err);
  ui.error = 'Oh no, the garden could not load. Please refresh the page.';
});
