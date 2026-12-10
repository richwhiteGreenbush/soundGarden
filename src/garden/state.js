// Garden data model (section 6 format) + undo/redo + local autosave + link encoding.
import { GRID, PLANT_BY_ID, FAMILIES } from '../config.js';
import { DEFAULT_GARDENER, GARDENER_BY_ID } from '../data/gardeners.js';

const AUTOSAVE_KEY = 'soundgarden.autosave.v1';
const MAKER_KEY = 'soundgarden.maker.v1';
const BACKUP_KEY = 'soundgarden.backup.v1';

const ADJ = ['Brave', 'Sunny', 'Sleepy', 'Bouncy', 'Glowy', 'Happy', 'Quiet', 'Zippy', 'Cosmic', 'Gentle', 'Lucky', 'Dreamy', 'Jolly', 'Mellow', 'Swift'];
const ANIMALS = ['Otter', 'Fox', 'Panda', 'Owl', 'Koala', 'Gecko', 'Turtle', 'Bunny', 'Moth', 'Badger', 'Heron', 'Lemur', 'Puffin', 'Snail', 'Wombat'];
const TITLE_A = ['Mushroom', 'Moonlit', 'Neon', 'Firefly', 'Starry', 'Sleepy', 'Crystal', 'Twilight', 'Bouncy', 'Velvet', 'Petal', 'Glow'];
const TITLE_B = ['Funk', 'Bloom', 'Lullaby', 'Groove', 'Garden', 'Jam', 'Dream', 'Parade', 'Waltz', 'Shuffle', 'Song', 'Boogie'];
// A tiny starter word filter for titles (expand to match Edusim's list).
const BLOCKED = ['poop', 'butt', 'stupid', 'idiot', 'dumb', 'hate', 'kill', 'damn', 'hell', 'crap', 'sex', 'fart'];

const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function randomMakerName() {
  return `${pick(ADJ)} ${pick(ANIMALS)} ${10 + Math.floor(Math.random() * 90)}`;
}
export function randomTitle() {
  return `${pick(TITLE_A)} ${pick(TITLE_B)}`;
}
export function cleanTitle(s) {
  let t = String(s ?? '').replace(/[<>]/g, '').trim().slice(0, 40);
  const lower = t.toLowerCase();
  if (BLOCKED.some((w) => lower.includes(w))) return randomTitle();
  return t || 'Untitled Garden';
}

export function makerName() {
  let n = localStorage.getItem(MAKER_KEY);
  if (!n) {
    n = randomMakerName();
    localStorage.setItem(MAKER_KEY, n);
  }
  return n;
}

let nextId = 1;

export function emptyGarden() {
  return {
    version: 1,
    name: randomTitle(),
    maker: makerName(),
    gardener: DEFAULT_GARDENER,
    tempo: 96,
    scale: 'major_pentatonic',
    root: 'C4',
    grid: { steps: GRID.steps, rows: GRID.rows },
    weather: 'clear',
    timeOfDay: 'dusk',
    lights: 0.3,
    plants: [],
    rules: [],
    remixOf: null,
  };
}

export class Garden extends EventTarget {
  constructor() {
    super();
    this.data = emptyGarden();
    this.undoStack = [];
    this.redoStack = [];
    this._saveTimer = null;
  }

  get plants() {
    return this.data.plants;
  }

  at(step, row) {
    return this.data.plants.find((p) => p.step === step && p.row === row) ?? null;
  }

  /** Can this plant type go in this row? (Trees are bass: low rows only.) */
  allowed(type, row) {
    const t = PLANT_BY_ID[type];
    if (!t) return false;
    const max = FAMILIES[t.family].maxRow;
    return max == null || row <= max;
  }

  emit(kind, extra = {}) {
    this.dispatchEvent(new CustomEvent('change', { detail: { kind, ...extra } }));
    this.scheduleSave();
  }

  // Undo/redo covers the plants only: tempo, lights and the gardener are settings, not edits.
  snapshot() {
    this.undoStack.push(JSON.stringify(this.data.plants));
    if (this.undoStack.length > 60) this.undoStack.shift();
    this.redoStack = [];
  }

  place(type, step, row) {
    if (!this.allowed(type, row)) return null;
    const existing = this.at(step, row);
    if (existing && existing.type === type) return existing;
    this.snapshot();
    if (existing) this.data.plants = this.data.plants.filter((p) => p !== existing);
    const plant = { id: nextId++, type, step, row, stage: 1, plays: 0 };
    this.data.plants.push(plant);
    this.emit(existing ? 'swap' : 'plant', { plant });
    return plant;
  }

  remove(step, row) {
    const p = this.at(step, row);
    if (!p) return null;
    this.snapshot();
    this.data.plants = this.data.plants.filter((x) => x !== p);
    this.emit('prune', { plant: p });
    return p;
  }

  /** Move a plant; if the target has a plant, they swap places. */
  move(from, to) {
    const a = this.at(from.step, from.row);
    if (!a || (from.step === to.step && from.row === to.row)) return false;
    const b = this.at(to.step, to.row);
    if (!this.allowed(a.type, to.row)) return false;
    if (b && !this.allowed(b.type, from.row)) return false;
    this.snapshot();
    a.step = to.step;
    a.row = to.row;
    if (b) {
      b.step = from.step;
      b.row = from.row;
    }
    this.emit('move', { plant: a, fromRow: from.row, toRow: to.row });
    return true;
  }

  /** Growth is not an undoable edit. */
  grow(plant) {
    if (plant.stage >= 3) return;
    plant.stage++;
    this.emit('grow', { plant });
  }

  clear() {
    if (!this.data.plants.length) return;
    this.snapshot();
    this.data.plants = [];
    this.emit('clear');
  }

  set(key, value) {
    if (this.data[key] === value) return;
    this.data[key] = value;
    this.emit('setting', { key });
  }

  undo() {
    if (!this.undoStack.length) return;
    this.redoStack.push(JSON.stringify(this.data.plants));
    this.data.plants = JSON.parse(this.undoStack.pop());
    this.emit('undo');
  }

  redo() {
    if (!this.redoStack.length) return;
    this.undoStack.push(JSON.stringify(this.data.plants));
    this.data.plants = JSON.parse(this.redoStack.pop());
    this.emit('redo');
  }

  /** Plain garden file (section 6 format), without runtime fields. */
  toJSON() {
    const d = this.data;
    return {
      ...d,
      plants: d.plants.map(({ type, step, row, stage }) => ({ type, step, row, stage })),
    };
  }

  /** Load a garden file, validating everything. */
  load(json, { keepUndo = false } = {}) {
    const base = emptyGarden();
    const d = { ...base, ...(json && typeof json === 'object' ? json : {}) };
    d.version = 1;
    d.tempo = clamp(Number(d.tempo) || 96, 70, 140);
    d.lights = clamp(Number(d.lights ?? 0.3), 0, 1);
    if (!GARDENER_BY_ID[d.gardener]) d.gardener = DEFAULT_GARDENER;
    d.name = cleanTitle(d.name);
    d.maker = typeof d.maker === 'string' ? d.maker.slice(0, 40) : makerName();
    d.scale = 'major_pentatonic';
    d.grid = { steps: GRID.steps, rows: GRID.rows };
    d.rules = Array.isArray(d.rules) ? d.rules.filter((r) => typeof r === 'string').slice(0, 20) : [];
    const seen = new Set();
    d.plants = (Array.isArray(d.plants) ? d.plants : [])
      .map((p) => ({
        id: nextId++,
        type: String(p.type),
        step: Math.round(p.step),
        row: Math.round(p.row),
        stage: clamp(Math.round(p.stage) || 1, 1, 3),
        plays: 0,
      }))
      .filter((p) => {
        const k = `${p.step},${p.row}`;
        const ok = PLANT_BY_ID[p.type] && p.step >= 0 && p.step < GRID.steps && p.row >= 0 && p.row < GRID.rows && !seen.has(k) && this.allowed(p.type, p.row);
        seen.add(k);
        return ok;
      });
    if (!keepUndo) {
      this.undoStack = [];
      this.redoStack = [];
    } else {
      this.snapshot();
    }
    this.data = d;
    this.emit('load');
  }

  // ---- local autosave ----
  scheduleSave() {
    clearTimeout(this._saveTimer);
    this._saveTimer = setTimeout(() => this.saveLocal(), 400);
  }
  saveLocal() {
    try {
      localStorage.setItem(AUTOSAVE_KEY, JSON.stringify(this.toJSON()));
    } catch {
      /* storage full or blocked: ignore */
    }
  }
  static loadLocal() {
    try {
      const s = localStorage.getItem(AUTOSAVE_KEY);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }

  // A kid's own garden is backed up before a shared song or link replaces it.
  static backupLocal(json) {
    try {
      localStorage.setItem(BACKUP_KEY, JSON.stringify(json));
    } catch {
      /* ignore */
    }
  }
  static hasBackup() {
    return !!localStorage.getItem(BACKUP_KEY);
  }
  static takeBackup() {
    try {
      const s = localStorage.getItem(BACKUP_KEY);
      localStorage.removeItem(BACKUP_KEY);
      return s ? JSON.parse(s) : null;
    } catch {
      return null;
    }
  }

  // ---- share link (works with no server; the Slim API + share codes come in M5) ----
  toLinkHash() {
    const d = this.toJSON();
    const compact = {
      v: 1, n: d.name, m: d.maker, g: d.gardener, t: d.tempo, l: Math.round(d.lights * 100) / 100,
      p: d.plants.map((p) => `${p.type}.${p.step}.${p.row}.${p.stage}`).join('~'),
      r: d.remixOf ?? undefined,
    };
    return 'g=' + b64urlEncode(JSON.stringify(compact));
  }

  static fromLinkHash(hash) {
    const m = /[#&]?g=([A-Za-z0-9_-]+)/.exec(hash || '');
    if (!m) return null;
    try {
      const c = JSON.parse(b64urlDecode(m[1]));
      return {
        version: 1, name: c.n, maker: c.m, gardener: c.g, tempo: c.t, lights: c.l, remixOf: c.r ?? null,
        plants: (c.p ? c.p.split('~') : []).map((s) => {
          const [type, step, row, stage] = s.split('.');
          return { type, step: +step, row: +row, stage: +stage };
        }),
      };
    } catch {
      return null;
    }
  }
}

function clamp(v, a, b) {
  return Math.max(a, Math.min(b, v));
}

function b64urlEncode(str) {
  const bytes = new TextEncoder().encode(str);
  let bin = '';
  bytes.forEach((b) => (bin += String.fromCharCode(b)));
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function b64urlDecode(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder().decode(bytes);
}
