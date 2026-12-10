// Plant catalog rendering. Every plant type is one set of InstancedMeshes (one per material part,
// plus an outline hull sharing the same instance matrices), so 128 plants cost a fixed handful of draw calls.
// Each instance has its own glow (aGlow), squash-and-stretch, pop-up overshoot and idle sway.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PLANT_TYPES, PLANT_BY_ID, FAMILIES, DARK, STAGE_SCALE, MAX_PLANTS, tileCenter } from '../config.js';
import { makeToon, makeNeon, makeOutlineMaterial, outlineGeometry } from './toon.js';
import { loadGLB, natureURL, extractParts, normalizeParts } from './assets.js';

const OUTLINE = 0.028;

function darkColorFor(materialName) {
  switch (materialName) {
    case 'woodBark':
      return DARK.bark;
    case '_defaultMat':
      return DARK.mushroomStem;
    case 'colorWhite':
      return '#D8D0F0';
    default:
      return DARK.stem;
  }
}

// Low-poly crystal clusters (there are no crystals in the Nature Kit). variant 0..2
function crystalParts(variant) {
  const shards = [];
  const rnd = mulberry(variant * 977 + 13);
  const count = [3, 5, 1][variant];
  for (let i = 0; i < count; i++) {
    const h = variant === 2 ? 1.0 : 0.45 + rnd() * 0.5;
    const r = variant === 2 ? 0.22 : 0.09 + rnd() * 0.07;
    const g = new THREE.CylinderGeometry(0, r, h * 0.35, 6, 1).translate(0, h * 0.825, 0);
    const body = new THREE.CylinderGeometry(r, r * 0.8, h * 0.65, 6, 1).translate(0, h * 0.325, 0);
    let geo = mergeGeometries([body.toNonIndexed(), g.toNonIndexed()]);
    const tiltX = i === 0 ? 0 : (rnd() - 0.5) * 0.9;
    const tiltZ = i === 0 ? 0 : (rnd() - 0.5) * 0.9;
    geo.rotateX(tiltX).rotateZ(tiltZ);
    geo.translate(i === 0 ? 0 : (rnd() - 0.5) * 0.25, 0, i === 0 ? 0 : (rnd() - 0.5) * 0.25);
    geo.deleteAttribute('uv');
    shards.push(geo);
  }
  const crystal = mergeGeometries(shards);
  crystal.computeVertexNormals();
  const base = new THREE.DodecahedronGeometry(0.18, 0).scale(1.3, 0.5, 1.3).translate(0, 0.03, 0);
  base.deleteAttribute('uv');
  base.computeVertexNormals();
  return [
    { geometry: crystal, materialName: 'crystal' },
    { geometry: base, materialName: 'rock' },
  ];
}

function mulberry(a) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Load and normalize every plant type's parts. Returns Map(typeId -> { type, parts, height }). */
export async function loadPlantModels() {
  const out = new Map();
  await Promise.all(
    PLANT_TYPES.map(async (type) => {
      let parts;
      if (type.model.startsWith('crystal:')) {
        parts = crystalParts(+type.model.split(':')[1]);
      } else {
        const gltf = await loadGLB(natureURL(type.model));
        parts = extractParts(gltf.scene);
      }
      const { height } = normalizeParts(parts, type.height, type.width);
      const glowNames = type.glow ?? ['crystal'];
      parts.forEach((p) => {
        p.glow = glowNames.includes(p.materialName);
        p.darkColor = p.materialName === 'rock' ? DARK.rock : darkColorFor(p.materialName);
      });
      out.set(type.id, { type, parts, height });
    })
  );
  return out;
}

export class PlantField {
  constructor(models) {
    this.group = new THREE.Group();
    this.group.name = 'plants';
    this.models = models;
    this.batches = new Map();
    this.plants = []; // current garden plants (objects from state)
    this.anim = new Map(); // plant.id -> animation state
    this.baseGlow = 0.3;
    this.bounce = 1; // squash amount (calm mode lowers it)
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler();
    this._s = new THREE.Vector3();
    this._p = new THREE.Vector3();
    this._tc = {};

    for (const [id, { type, parts }] of models) {
      const family = FAMILIES[type.family];
      const meshes = parts.map((p) => {
        const geo = p.geometry.clone();
        let mat;
        let glowAttr = null;
        if (p.glow) {
          glowAttr = new THREE.InstancedBufferAttribute(new Float32Array(MAX_PLANTS).fill(0), 1);
          glowAttr.setUsage(THREE.DynamicDrawUsage);
          geo.setAttribute('aGlow', glowAttr);
          mat = makeNeon(family.color, { instanced: true });
        } else {
          mat = makeToon(p.darkColor);
        }
        const mesh = new THREE.InstancedMesh(geo, mat, MAX_PLANTS);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.count = 0;
        mesh.frustumCulled = false;
        const hull = new THREE.InstancedMesh(outlineGeometry(geo), makeOutlineMaterial(OUTLINE), MAX_PLANTS);
        hull.instanceMatrix = mesh.instanceMatrix;
        hull.count = 0;
        hull.frustumCulled = false;
        this.group.add(mesh, hull);
        return { mesh, hull, glowAttr };
      });
      this.batches.set(id, { meshes, slots: [] });
    }
  }

  /** Rebuild instance slots from the garden's plant list. */
  sync(plants) {
    this.plants = plants;
    for (const b of this.batches.values()) b.slots = [];
    const alive = new Set();
    for (const p of plants) {
      const b = this.batches.get(p.type);
      if (!b) continue;
      b.slots.push(p);
      alive.add(p.id);
      if (!this.anim.has(p.id)) {
        this.anim.set(p.id, {
          glow: 1.5,
          squash: 0,
          spawn: 0, // 0..1 pop-up progress
          phase: Math.random() * Math.PI * 2,
          lastStage: p.stage,
          grow: 0,
        });
      }
    }
    for (const id of this.anim.keys()) if (!alive.has(id)) this.anim.delete(id);
    for (const b of this.batches.values()) {
      for (const m of b.meshes) {
        m.mesh.count = m.hull.count = b.slots.length;
        m.mesh.visible = m.hull.visible = b.slots.length > 0;
      }
    }
  }

  /** Called when a plant plays a note. */
  trigger(plantId, strength = 1) {
    const a = this.anim.get(plantId);
    if (!a) return;
    a.glow = Math.max(a.glow, 2.4 * strength);
    a.squash = 1;
  }

  /** Called when a plant grows a stage. */
  grew(plantId) {
    const a = this.anim.get(plantId);
    if (a) a.grow = 1;
  }

  /** Top of a plant in island space (for particles and butterflies). */
  topOf(plant, out = new THREE.Vector3()) {
    const model = this.models.get(plant.type);
    const c = tileCenter(plant.step, plant.row, this._tc);
    return out.set(c.x, c.y + model.height * STAGE_SCALE[plant.stage], c.z);
  }

  update(dt, t) {
    const decay = Math.exp(-dt * 4.5);
    const sq = Math.exp(-dt * 7);
    for (const b of this.batches.values()) {
      b.slots.forEach((p, i) => {
        const a = this.anim.get(p.id);
        a.spawn = Math.min(1, a.spawn + dt * 2.6);
        a.glow = this.baseGlow + (a.glow - this.baseGlow) * decay;
        a.squash *= sq;
        a.grow *= Math.exp(-dt * 3);

        // pop-up with overshoot (easeOutBack)
        const s0 = a.spawn;
        const back = 1 + 2.2 * Math.pow(s0 - 1, 3) + 1.2 * Math.pow(s0 - 1, 2);
        const stageScale = STAGE_SCALE[p.stage] * (1 + 0.18 * a.grow);
        // damped wobble after a note: stretches, squashes, settles
        const wob = Math.sin((1 - a.squash) * 14) * a.squash * this.bounce;
        const sy = stageScale * back * (1 + 0.28 * wob);
        const sxz = stageScale * back * (1 - 0.16 * wob);

        const c = tileCenter(p.step, p.row, this._tc);
        this._p.set(c.x, c.y, c.z);
        const sway = Math.sin(t * 1.3 + a.phase) * 0.05 + Math.sin(t * 0.7 + a.phase * 2.0) * 0.03;
        this._e.set(sway * 0.6, a.phase, sway);
        this._q.setFromEuler(this._e);
        this._s.set(sxz, Math.max(0.001, sy), sxz);
        this._m.compose(this._p, this._q, this._s);
        const glowStage = 1 + (p.stage - 1) * 0.15;
        for (const m of b.meshes) {
          m.mesh.setMatrixAt(i, this._m);
          if (m.glowAttr) m.glowAttr.setX(i, a.glow * glowStage);
        }
      });
      for (const m of b.meshes) {
        if (b.slots.length === 0) continue;
        m.mesh.instanceMatrix.needsUpdate = true;
        if (m.glowAttr) m.glowAttr.needsUpdate = true;
      }
    }
  }
}

/**
 * Render a small thumbnail (data URL) of each plant type for the seed tray, using a throwaway renderer.
 */
export function renderThumbnails(models, size = 96) {
  const canvas = document.createElement('canvas');
  const r = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  r.setSize(size, size, false);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#B8AEFF', '#2A2050', 1.6));
  const dl = new THREE.DirectionalLight('#ffffff', 1.8);
  dl.position.set(-2, 4, 5);
  scene.add(dl);
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 50);
  const out = {};
  for (const [id, { type, parts, height }] of models) {
    const g = new THREE.Group();
    const fam = FAMILIES[type.family];
    for (const p of parts) {
      const mat = p.glow
        ? makeToon(fam.color, { emissive: fam.color, emissiveIntensity: 0.45 })
        : makeToon(p.darkColor);
      const mesh = new THREE.Mesh(p.geometry, mat);
      g.add(mesh);
      const hull = new THREE.Mesh(outlineGeometry(p.geometry), makeOutlineMaterial(0.025 * Math.max(height, 0.8)));
      g.add(hull);
    }
    g.rotation.y = 0.6;
    scene.add(g);
    const box = new THREE.Box3().setFromObject(g);
    const sz = box.getSize(new THREE.Vector3());
    const ctr = box.getCenter(new THREE.Vector3());
    const dist = Math.max(sz.y, sz.x, sz.z) * 2.3 + 0.3;
    cam.position.set(ctr.x, ctr.y + dist * 0.35, ctr.z + dist);
    cam.lookAt(ctr);
    r.setClearColor(0x000000, 0);
    r.render(scene, cam);
    out[id] = canvas.toDataURL('image/png');
    scene.remove(g);
  }
  r.dispose();
  r.forceContextLoss();
  return out;
}

export { PLANT_BY_ID };
