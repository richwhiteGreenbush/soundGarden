// Model loading (Kenney glTF, CC0) with a cache, and helpers to pull out geometry parts.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

const BASE = import.meta.env.BASE_URL;
const loader = new GLTFLoader();
const cache = new Map();

export function loadGLB(path) {
  if (!cache.has(path)) {
    cache.set(
      path,
      new Promise((resolve, reject) => loader.load(BASE + path, resolve, undefined, reject))
    );
  }
  return cache.get(path);
}

export const natureURL = (name) => `models/nature/${name}.glb`;
export const characterURL = (name) => `models/characters/${name}.glb`;

/**
 * Flatten a static model into parts: one geometry per material, baked into model space,
 * keeping only position + normal. Returns [{ geometry, materialName, color }].
 */
export function extractParts(root) {
  root.updateMatrixWorld(true);
  const parts = [];
  root.traverse((o) => {
    if (!o.isMesh) return;
    const mats = Array.isArray(o.material) ? o.material : [o.material];
    const geos = mats.length > 1 ? splitByGroups(o.geometry) : [o.geometry];
    geos.forEach((g, i) => {
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', g.getAttribute('position').clone());
      geo.setAttribute('normal', g.getAttribute('normal').clone());
      if (g.index) geo.setIndex(g.index.clone());
      geo.applyMatrix4(o.matrixWorld);
      parts.push({ geometry: geo, materialName: mats[i].name, color: mats[i].color?.clone() });
    });
  });
  return parts;
}

function splitByGroups(geo) {
  return geo.groups.map((gr) => {
    const g = geo.clone();
    const idx = geo.index.array.slice(gr.start, gr.start + gr.count);
    g.setIndex(new THREE.BufferAttribute(idx, 1));
    g.clearGroups();
    return g;
  });
}

/** Scale and move parts so the model stands on y=0, centered, at the given height (and max width). */
export function normalizeParts(parts, height, maxWidth = Infinity) {
  const box = new THREE.Box3();
  parts.forEach((p) => {
    p.geometry.computeBoundingBox();
    box.union(p.geometry.boundingBox);
  });
  const size = box.getSize(new THREE.Vector3());
  let s = height / Math.max(size.y, 1e-4);
  const w = Math.max(size.x, size.z);
  if (w * s > maxWidth) s = maxWidth / w;
  const cx = (box.min.x + box.max.x) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  const m = new THREE.Matrix4().makeScale(s, s, s).multiply(new THREE.Matrix4().makeTranslation(-cx, -box.min.y, -cz));
  parts.forEach((p) => {
    p.geometry.applyMatrix4(m);
    p.geometry.computeBoundingBox();
    p.geometry.computeBoundingSphere();
  });
  return { scale: s, height: size.y * s };
}
