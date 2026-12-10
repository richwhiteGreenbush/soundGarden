// The 10 gardeners (section 5b). Models are Kenney Mini Characters 2.0 (CC0), matched from the pack previews.
import { PALETTE } from '../config.js';

// hop: how each personality moves along the row.
//   height: hop height in tiles, landSquash: squash on landing, spinEvery: spin every N steps,
//   sway: side-to-side lean, lean: forward lean
export const GARDENERS = [
  {
    id: 'pip_sprout', name: 'Pip Sprout', model: 'character-soldier',
    prop: 'wateringCan', propLabel: 'Tiny watering can', glow: PALETTE.green,
    personality: 'Small, eager, waters everything twice.', step: 'plip',
    intro: 'Pip Sprout waters everything twice, just to be sure!',
    hop: { height: 0.4, landSquash: 0.15 },
  },
  {
    id: 'juniper_jam', name: 'Juniper Jam', model: 'character-female-b',
    prop: 'flowerCrown', propLabel: 'Flower crown', glow: PALETTE.pink,
    personality: 'Dances between the rows.', step: 'tambourine',
    intro: 'Juniper Jam can\'t help dancing between the rows!',
    hop: { height: 0.35, landSquash: 0.1, spinEvery: 4 },
  },
  {
    id: 'basil_beats', name: 'Basil Beats', model: 'character-female-c',
    prop: 'drumsticks', propLabel: 'Twig drumsticks', glow: PALETTE.orange,
    personality: 'Taps out the rhythm on everything.', step: 'woodblock',
    intro: 'Basil Beats can\'t stop tapping out a rhythm!',
    hop: { height: 0.3, landSquash: 0.2 },
  },
  {
    id: 'marigold_moon', name: 'Marigold Moon', model: 'character-male-a',
    prop: 'lantern', propLabel: 'Glowing lantern', glow: PALETTE.yellow,
    personality: 'A calm night owl who loves fireflies.', step: 'bell',
    intro: 'Marigold Moon is a calm night owl who loves fireflies.',
    hop: { height: 0.22, landSquash: 0.06 },
  },
  {
    id: 'tumble_toadstool', name: 'Tumble Toadstool', model: 'character-worker',
    prop: 'mushroomHat', propLabel: 'Mushroom hat', glow: PALETTE.purple,
    personality: 'Clumsy and cheerful, bounces when landing.', step: 'boing',
    intro: 'Tumble Toadstool is clumsy, cheerful and very bouncy!',
    hop: { height: 0.6, landSquash: 0.35 },
  },
  {
    id: 'fern_funk', name: 'Fern Funk', model: 'character-alien',
    prop: 'guitar', propLabel: 'Leafy guitar', glow: PALETTE.cyan,
    personality: 'Cool and laid-back, strums along.', step: 'pluck',
    intro: 'Fern Funk is cool and laid-back, strumming along to every song.',
    hop: { height: 0.25, landSquash: 0.08, sway: 0.12 },
  },
  {
    id: 'clover_chime', name: 'Clover Chime', model: 'character-female-f',
    prop: 'windChimes', propLabel: 'Wind chimes', glow: PALETTE.blue,
    personality: 'Dreamy, sways in the breeze.', step: 'chime',
    intro: 'Clover Chime is dreamy and sways in the breeze.',
    hop: { height: 0.28, landSquash: 0.08, sway: 0.2 },
  },
  {
    id: 'rocket_radish', name: 'Rocket Radish', model: 'character-robot',
    prop: 'radishBackpack', propLabel: 'Radish backpack', glow: PALETTE.orange,
    personality: 'Fast and zippy, always racing the beat.', step: 'zip',
    intro: 'Rocket Radish is fast and zippy, always racing the beat!',
    hop: { height: 0.18, landSquash: 0.1, lean: 0.25 },
  },
  {
    id: 'lulu_lavender', name: 'Lulu Lavender', model: 'character-female-a',
    prop: 'butterflyNet', propLabel: 'Butterfly net', glow: PALETTE.purple,
    personality: 'Chases butterflies, and always gently lets them go.', step: 'flutter',
    intro: 'Lulu Lavender chases butterflies, and always lets them go gently.',
    hop: { height: 0.38, landSquash: 0.12 },
  },
  {
    id: 'dash_dandelion', name: 'Dash Dandelion', model: 'character-male-f',
    prop: 'seedFlag', propLabel: 'Seed-puff flag, on wheels', glow: PALETTE.yellow,
    personality: 'Rolls down the rows. The fastest gardener on the island!', step: 'whoosh',
    intro: 'Dash Dandelion rolls down the rows. The fastest gardener on the island!',
    wheelchair: true,
    hop: { height: 0, landSquash: 0.04 },
  },
];

export const GARDENER_BY_ID = Object.fromEntries(GARDENERS.map((g) => [g.id, g]));
export const DEFAULT_GARDENER = 'pip_sprout';
