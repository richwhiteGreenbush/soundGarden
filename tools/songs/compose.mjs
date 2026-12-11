// Composes the 10 curated starter songs for the Sound Library and writes:
//   api/db/seed/curated.json     (seed for the SQLite database, see api/bin/init-db.php)
//   public/songs/curated.json    (static copy so the front page and ?s=code work without PHP)
// Run: node tools/songs/compose.mjs
//
// Grid reminder: GRID.steps (22) steps of 8th notes (beats on even steps). Songs are written as two 8-step bars
// (steps 0–15); build() fills the steps after 15 by repeating the second bar from its start (16 ← 8, 17 ← 9, …),
// so drum patterns keep their beat and the loop has no silent gap. Rows (C major pentatonic from C4):
//   0 C4 · 1 D4 · 2 E4 · 3 G4 · 4 A4 · 5 C5 · 6 D5 · 7 E5
// Mushrooms: rows 0–1 kick, 2–3 snare, 4–5 wood block, 6 hi-hat, 7 open hat.
// Trees (bass) only in rows 0–3. Ferns play a chord built on their row.
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLANT_BY_ID, FAMILIES, GRID } from '../../src/config.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const MAKER = 'Inventorium Labs';

// part(type, stage, { step: row, ... })  or  part(type, stage, [steps], row)
const part = (type, stage, map, row) => ({
  type,
  stage,
  notes: Array.isArray(map) ? map.map((s) => [s, row]) : Object.entries(map).map(([s, r]) => [Number(s), r]),
});
const odd = [1, 3, 5, 7, 9, 11, 13, 15];
const even = [0, 2, 4, 6, 8, 10, 12, 14];

const SONGS = [
  {
    code: 'moonlit-bloom-11', title: 'Moonlit Bloom', gardener: 'marigold_moon', tempo: 84, lights: 0.9,
    tags: ['calm', 'dreamy'], blurb: 'Soft chords, a slow falling tune and crystal sparkles under a big moon.',
    parts: [
      part('fern', 2, { 0: 3, 8: 0 }),
      part('oak', 2, { 0: 0, 8: 2 }),
      part('bluebell', 2, { 2: 5, 4: 4, 6: 3, 10: 7, 12: 6, 14: 5 }),
      part('shard', 3, { 7: 7, 15: 5 }),
      part('capcluster', 1, [4, 12], 7),
    ],
  },
  {
    code: 'mushroom-funk-27', title: 'Mushroom Funk', gardener: 'basil_beats', tempo: 108, lights: 0.4,
    tags: ['funky', 'bouncy'], blurb: 'A syncopated kick, a backbeat snare and a bass line that bounces.',
    parts: [
      part('puffcap', 1, [0, 3, 8, 10], 1),
      part('tallcap', 1, [4, 12], 3),
      part('capcluster', 1, [1, 3, 5, 7, 9, 11, 13], 6),
      part('capcluster', 1, [15], 7),
      part('puffball', 2, { 0: 0, 3: 0, 6: 2, 8: 3, 11: 3, 14: 2 }),
      part('bluebell', 1, { 2: 5, 5: 4, 7: 5, 10: 7, 13: 5 }),
      part('geode', 2, { 14: 6 }),
    ],
  },
  {
    code: 'firefly-parade-35', title: 'Firefly Parade', gardener: 'juniper_jam', tempo: 120, lights: 0.75,
    tags: ['happy', 'bouncy'], blurb: 'Four-on-the-floor drums and a bright marching melody.',
    parts: [
      part('puffcap', 1, even, 1),
      part('tallcap', 1, [2, 6, 10, 14], 3),
      part('capcluster', 1, odd, 6),
      part('oak', 3, { 0: 0, 4: 3, 8: 0, 12: 2 }),
      part('tulip', 2, { 0: 5, 3: 4, 5: 5, 7: 7, 8: 7, 11: 5, 13: 4, 15: 3 }),
      part('prism', 1, { 6: 7, 14: 7 }),
    ],
  },
  {
    code: 'sleepy-turtle-48', title: 'Sleepy Turtle Lullaby', gardener: 'clover_chime', tempo: 72, lights: 1.0,
    tags: ['calm', 'dreamy'], blurb: 'No drums at all: just a gentle lullaby, warm chords and a few twinkles.',
    parts: [
      part('leafy', 3, { 0: 0 }),
      part('fern', 2, { 8: 1 }),
      part('bluebell', 2, { 0: 4, 2: 3, 4: 2, 6: 3, 8: 2, 10: 1, 12: 0, 14: 2 }),
      part('shard', 1, { 6: 7, 14: 6 }),
    ],
  },
  {
    code: 'crystal-cave-52', title: 'Crystal Cave', gardener: 'fern_funk', tempo: 90, lights: 0.85,
    tags: ['spooky', 'dreamy'], blurb: 'Echoing crystal arpeggios, knocking wood blocks and a deep, slow bass.',
    parts: [
      part('prism', 3, { 0: 5, 4: 7, 8: 6, 12: 4 }),
      part('puffcap', 1, { 3: 5, 7: 4, 11: 5, 15: 4 }),
      part('spire', 2, { 0: 0, 5: 0, 8: 2, 13: 1 }),
      part('capcluster', 1, [2, 10], 6),
      part('bamboo', 2, { 8: 3 }),
    ],
  },
  {
    code: 'rocket-radish-63', title: 'Rocket Radish Race', gardener: 'rocket_radish', tempo: 138, lights: 0.3,
    tags: ['bouncy', 'happy'], blurb: 'The fastest song in the garden: busy hats, a racing bass and zippy sparkles.',
    parts: [
      part('puffcap', 1, [0, 4, 8, 10, 12], 1),
      part('tallcap', 1, [4, 12], 3),
      part('capcluster', 1, odd, 6),
      part('capcluster', 1, [14], 7),
      part('oak', 2, { 0: 0, 3: 0, 6: 2, 8: 3, 11: 3, 14: 2 }),
      part('geode', 3, { 2: 5, 10: 6 }),
      part('sunpetal', 1, { 1: 5, 5: 7, 9: 5, 13: 4 }),
    ],
  },
  {
    code: 'puddle-jumper-74', title: 'Puddle Jumper', gardener: 'pip_sprout', tempo: 100, lights: 0.35,
    tags: ['happy', 'bouncy'], blurb: 'Flowers ask a question, crystals answer it. Call and response!',
    parts: [
      part('tulip', 1, { 0: 3, 1: 4, 2: 5, 4: 4, 6: 3 }),
      part('shard', 2, { 8: 5, 9: 4, 10: 3, 12: 4, 14: 5 }),
      part('puffcap', 1, [0, 6, 8, 14], 1),
      part('tallcap', 1, [4, 12], 2),
      part('capcluster', 1, [3, 11], 5),
      part('puffball', 1, { 0: 0, 8: 3 }),
    ],
  },
  {
    code: 'dandelion-drift-86', title: 'Dandelion Drift', gardener: 'dash_dandelion', tempo: 96, lights: 0.55,
    tags: ['dreamy', 'calm'], blurb: 'Fully grown flowers echo themselves while the chords drift by.',
    parts: [
      part('sunpetal', 3, { 0: 7, 3: 5, 6: 4, 9: 5, 12: 6 }),
      part('fern', 2, { 0: 3, 8: 1 }),
      part('puffball', 2, { 0: 0, 8: 3 }),
      part('capcluster', 1, [4, 12], 7),
    ],
  },
  {
    code: 'tumble-boogie-91', title: 'Tumble Boogie', gardener: 'tumble_toadstool', tempo: 112, lights: 0.45,
    tags: ['funky', 'bouncy'], blurb: 'A walking boogie bass, ghost-note hats and a cheeky flower riff.',
    parts: [
      part('spire', 2, { 0: 0, 2: 2, 4: 3, 6: 2, 8: 0, 10: 2, 12: 3, 14: 1 }),
      part('puffcap', 1, [0, 8], 1),
      part('tallcap', 1, [4, 12], 2),
      part('capcluster', 2, odd, 6),
      part('tulip', 1, { 1: 5, 3: 5, 5: 4, 7: 5, 9: 7, 11: 5, 13: 4, 15: 3 }),
    ],
  },
  {
    code: 'lavender-night-19', title: 'Lavender Night Garden', gardener: 'lulu_lavender', tempo: 80, lights: 1.0,
    tags: ['calm', 'dreamy'], blurb: 'Deep night: humming ferns, scattered crystals and the softest hi-hats.',
    parts: [
      part('fern', 3, { 0: 0, 8: 3 }),
      part('oak', 1, { 0: 2, 8: 0 }),
      part('geode', 2, { 2: 7, 5: 5, 10: 6, 13: 4 }),
      part('bluebell', 1, { 4: 3, 6: 2, 12: 5, 14: 4 }),
      part('capcluster', 1, [3, 7, 11, 15], 6),
    ],
  },
];

const WRITTEN = 16; // steps each song is written for

/** Fill steps WRITTEN.. with the second bar again (step 16 plays what step 8 did, and so on). */
function extend(notes) {
  const out = [...notes];
  for (let s = WRITTEN; s < GRID.steps; s++) {
    const src = 8 + ((s - WRITTEN) % 8);
    for (const [step, row] of notes) if (step === src) out.push([s, row]);
  }
  return out;
}

function build(song, index) {
  const tiles = new Map();
  for (const p of song.parts) {
    const t = PLANT_BY_ID[p.type];
    if (!t) throw new Error(`${song.title}: unknown plant ${p.type}`);
    if (p.notes.some(([step]) => step >= WRITTEN)) throw new Error(`${song.title}: write songs in steps 0–${WRITTEN - 1}`);
    for (const [step, row] of extend(p.notes)) {
      if (step < 0 || step >= GRID.steps || row < 0 || row >= GRID.rows) throw new Error(`${song.title}: ${p.type} off grid at ${step},${row}`);
      const max = FAMILIES[t.family].maxRow;
      if (max != null && row > max) throw new Error(`${song.title}: ${p.type} (${t.family}) not allowed in row ${row}`);
      const k = `${step},${row}`;
      if (tiles.has(k)) throw new Error(`${song.title}: two plants on tile ${k} (${tiles.get(k).type} and ${p.type})`);
      tiles.set(k, { type: p.type, step, row, stage: p.stage });
    }
  }
  const plants = [...tiles.values()].sort((a, b) => a.step - b.step || a.row - b.row);
  const mix = {};
  for (const p of plants) {
    const f = PLANT_BY_ID[p.type].family;
    mix[f] = (mix[f] ?? 0) + 1;
  }
  const garden = {
    version: 1,
    name: song.title,
    maker: MAKER,
    gardener: song.gardener,
    tempo: song.tempo,
    scale: 'major_pentatonic',
    root: 'C4',
    grid: { steps: GRID.steps, rows: GRID.rows },
    weather: 'clear',
    timeOfDay: song.lights > 0.6 ? 'night' : 'dusk',
    lights: song.lights,
    plants,
    rules: [],
    remixOf: null,
  };
  return {
    share_code: song.code,
    title: song.title,
    maker_name: MAKER,
    blurb: song.blurb,
    gardener: song.gardener,
    tempo: song.tempo,
    scale: 'major_pentatonic',
    length_beats: GRID.steps / 2,
    tags: song.tags,
    plant_mix: mix,
    has_drums: mix.mushroom > 0,
    has_melody: (mix.flower ?? 0) + (mix.crystal ?? 0) > 0,
    thumbnail_path: `songs/thumbs/${song.code}.jpg`,
    featured: SONGS.length - index, // keep this order in the Featured row
    garden,
    link: 'play.html#' + linkHash(garden),
  };
}

// Same compact encoding as Garden.toLinkHash() in src/garden/state.js.
function linkHash(d) {
  const compact = {
    v: 1, n: d.name, m: d.maker, g: d.gardener, t: d.tempo, l: d.lights,
    p: d.plants.map((p) => `${p.type}.${p.step}.${p.row}.${p.stage}`).join('~'),
  };
  return 'g=' + Buffer.from(JSON.stringify(compact)).toString('base64url');
}

const out = SONGS.map(build);
for (const [path, data] of [
  ['api/db/seed/curated.json', out],
  ['public/songs/curated.json', out],
]) {
  const full = join(ROOT, path);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, JSON.stringify(data, null, 2) + '\n');
}
for (const s of out) {
  console.log(`${s.share_code.padEnd(20)} ${String(s.garden.plants.length).padStart(3)} plants  ${s.tempo} bpm  ${JSON.stringify(s.plant_mix)}`);
}
