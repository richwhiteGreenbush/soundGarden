// Shared constants: palette, grid layout, plant catalog.
// Colors and sizes here are the main knobs for the look (see notes/tuning.md).

export const PALETTE = {
  skyTop: '#2A2360',
  skyBottom: '#5A3A7E',
  ground: '#26365A',
  outline: '#151A3D',
  pink: '#FF8CC6',
  orange: '#FFB673',
  yellow: '#FFE58A',
  green: '#A6F5A0',
  cyan: '#8EEBF2',
  blue: '#8FB3FF',
  purple: '#C3A3FF',
  firefly: '#E8FF9E',
};

// Deep, non-glowing toon colors for trunks, stems, rocks and soil.
export const DARK = {
  stem: '#2E5E66',
  bark: '#4A3358',
  rock: '#3A3766',
  rockDark: '#2A2850',
  soil: '#1A2142',
  mushroomStem: '#B9B0D8',
  leafDark: '#2F5D6B',
  wood: '#6A4A63',
};

// 16 steps (columns, the beat) by 8 pitch rows. One tile = 1 world unit.
// Row 0 is nearest the camera (lowest note); row 7 is at the back (highest).
export const GRID = {
  steps: 16,
  rows: 8,
  tile: 1,
  zCenter: -0.5,
  y: 0.16, // top of the soil bed
};

export function tileCenter(step, row, out = { x: 0, y: 0, z: 0 }) {
  out.x = (step - (GRID.steps - 1) / 2) * GRID.tile;
  out.y = GRID.y;
  out.z = GRID.zCenter + ((GRID.rows - 1) / 2 - row) * GRID.tile;
  return out;
}

// z of the gardener's walking path, just in front of row 0.
export const PATH_Z = GRID.zCenter + (GRID.rows / 2) * GRID.tile + 0.85;

// One soft-neon color per pitch row (low to high), used for subtle tile tints and the row labels.
export const ROW_COLORS = [
  PALETTE.purple, PALETTE.blue, PALETTE.cyan, PALETTE.green,
  PALETTE.yellow, PALETTE.orange, PALETTE.pink, '#FFB0E0',
];
// Each row also gets a shape so pitch is never shown by color alone.
export const ROW_SHAPES = ['●', '■', '▲', '◆', '★', '⬟', '♥', '✿'];

export const FAMILIES = {
  flower: { id: 'flower', label: 'Flowers', sound: 'Chimes', role: 'Melody', color: PALETTE.pink, key: '1' },
  mushroom: { id: 'mushroom', label: 'Mushrooms', sound: 'Drums', role: 'Beat', color: PALETTE.orange, key: '2' },
  tree: { id: 'tree', label: 'Trees', sound: 'Bass', role: 'Low notes', color: PALETTE.green, key: '3', maxRow: 3 },
  fern: { id: 'fern', label: 'Ferns', sound: 'Pads', role: 'Harmony', color: PALETTE.cyan, key: '4' },
  crystal: { id: 'crystal', label: 'Crystals', sound: 'Sparkle', role: 'Plucks', color: PALETTE.purple, key: '5' },
};

// glow: names of the model's materials that become neon. Everything else is dark toon.
// height/width: normalized size in tiles at full growth (stage 3).
export const PLANT_TYPES = [
  { id: 'tulip', family: 'flower', name: 'Glow Tulip', model: 'flower_redA', glow: ['colorRed'], height: 1.23, width: 0.84 },
  { id: 'bluebell', family: 'flower', name: 'Moonbell', model: 'flower_purpleB', glow: ['colorPurple'], height: 1.1, width: 0.9 },
  { id: 'sunpetal', family: 'flower', name: 'Starpetal', model: 'flower_yellowC', glow: ['colorYellow', 'colorWhite'], height: 0.91, width: 0.9 },

  { id: 'puffcap', family: 'mushroom', name: 'Puffcap', model: 'mushroom_red', glow: ['colorRed'], height: 0.98, width: 0.9 },
  { id: 'tallcap', family: 'mushroom', name: 'Tallcap', model: 'mushroom_tanTall', glow: ['colorTan'], height: 1.17, width: 0.72 },
  { id: 'capcluster', family: 'mushroom', name: 'Cap Cluster', model: 'mushroom_redGroup', glow: ['colorRed'], height: 0.98, width: 0.98 },

  { id: 'oak', family: 'tree', name: 'Hum Oak', model: 'tree_oak', glow: ['leafsGreen'], height: 2.21, width: 0.98 },
  { id: 'puffball', family: 'tree', name: 'Puffball Tree', model: 'tree_fat', glow: ['leafsGreen'], height: 1.95, width: 0.98 },
  { id: 'spire', family: 'tree', name: 'Bass Spire', model: 'tree_default', glow: ['leafsGreen'], height: 2.47, width: 0.98 },

  { id: 'fern', family: 'fern', name: 'Wave Fern', model: 'plant_flatTall', glow: ['leafsGreen'], height: 1.1, width: 0.98 },
  { id: 'leafy', family: 'fern', name: 'Hush Leaves', model: 'grass_leafsLarge', glow: ['grass'], height: 0.72, width: 0.98 },
  { id: 'bamboo', family: 'fern', name: 'Drone Reed', model: 'crops_bambooStageB', glow: ['grass'], height: 1.43, width: 0.9 },

  { id: 'shard', family: 'crystal', name: 'Shard', model: 'crystal:0', height: 1.17, width: 0.84 },
  { id: 'geode', family: 'crystal', name: 'Geode', model: 'crystal:1', height: 0.98, width: 0.96 },
  { id: 'prism', family: 'crystal', name: 'Prism Spire', model: 'crystal:2', height: 1.43, width: 0.84 },
];

export const PLANT_BY_ID = Object.fromEntries(PLANT_TYPES.map((p) => [p.id, p]));

// Size multiplier per growth stage (1 sprout, 2 bloom, 3 full grown).
export const STAGE_SCALE = [0, 0.78, 0.9, 1.02];
// Number of plays needed to reach stage 2 and 3.
export const GROW_AT = [0, 0, 12, 36];

export const MAX_PLANTS = GRID.steps * GRID.rows;
