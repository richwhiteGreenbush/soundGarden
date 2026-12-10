// Toon material factory, neon materials, rim glow and inverted-hull outlines.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { PALETTE } from '../config.js';

let gradientMap = null;

// One shared 3-step gradient map gives the flat-banded cartoon light.
export function getGradientMap() {
  if (gradientMap) return gradientMap;
  const data = new Uint8Array([70, 150, 255]);
  gradientMap = new THREE.DataTexture(data, data.length, 1, THREE.RedFormat);
  gradientMap.minFilter = THREE.NearestFilter;
  gradientMap.magFilter = THREE.NearestFilter;
  gradientMap.generateMipmaps = false;
  gradientMap.needsUpdate = true;
  return gradientMap;
}

// Uniforms shared by every material so lil-gui can tune them live.
export const SHARED = {
  uOutlineScale: { value: 1 },
  uGlowScale: { value: 1 }, // global multiplier for neon emissive (calm mode, lights)
  uTime: { value: 0 },
};

/**
 * Patch a built-in material with extra features.
 *  rim:     { color, power, strength }  soft fresnel edge glow
 *  instGlow: true  per-instance emissive multiplier from the `aGlow` attribute
 *  glowScale: true  multiply emissive by SHARED.uGlowScale
 */
function patch(mat, { rim = null, instGlow = false, glowScale = false } = {}) {
  if (!rim && !instGlow && !glowScale) return mat;
  const key = `p:${rim ? 'r' : ''}${instGlow ? 'i' : ''}${glowScale ? 'g' : ''}`;
  mat.userData.rim = rim
    ? {
        uRimColor: { value: new THREE.Color(rim.color) },
        uRimPower: { value: rim.power ?? 2.5 },
        uRimStrength: { value: rim.strength ?? 0.6 },
      }
    : null;
  mat.onBeforeCompile = (shader) => {
    if (rim) Object.assign(shader.uniforms, mat.userData.rim);
    if (glowScale) shader.uniforms.uGlowScale = SHARED.uGlowScale;
    if (instGlow) {
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
    }
    let header = '';
    if (instGlow) header += 'varying float vGlow;\n';
    if (glowScale) header += 'uniform float uGlowScale;\n';
    if (rim) header += 'uniform vec3 uRimColor;\nuniform float uRimPower;\nuniform float uRimStrength;\n';
    let body = '#include <emissivemap_fragment>\n';
    if (instGlow) body += 'totalEmissiveRadiance *= vGlow;\n';
    if (glowScale) body += 'totalEmissiveRadiance *= uGlowScale;\n';
    if (rim) {
      body += `{
        float rimF = 1.0 - saturate(dot(normalize(normal), normalize(vViewPosition)));
        totalEmissiveRadiance += uRimColor * pow(rimF, uRimPower) * uRimStrength;
      }\n`;
    }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\n' + header)
      .replace('#include <emissivemap_fragment>', body);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

/** Dark, non-glowing cartoon surface. (MeshToonMaterial has no flatShading: use non-indexed geometry for facets.) */
export function makeToon(color, opts = {}) {
  const mat = new THREE.MeshToonMaterial({
    color: new THREE.Color(color),
    gradientMap: getGradientMap(),
    map: opts.map ?? null,
    vertexColors: !!opts.vertexColors,
    transparent: !!opts.transparent,
    side: opts.side ?? THREE.FrontSide,
  });
  if (opts.emissive) {
    mat.emissive = new THREE.Color(opts.emissive);
    mat.emissiveIntensity = opts.emissiveIntensity ?? 0.3;
  }
  return patch(mat, { rim: opts.rim, glowScale: !!opts.emissive });
}

/** Soft-neon surface. Bloom picks these up. With instanced: true, each instance has its own glow. */
export function makeNeon(color, { intensity = 1, instanced = false, rim = null, base = null } = {}) {
  const c = new THREE.Color(color);
  const mat = new THREE.MeshToonMaterial({
    color: base ? new THREE.Color(base) : c.clone().multiplyScalar(0.55),
    emissive: c,
    emissiveIntensity: intensity,
    gradientMap: getGradientMap(),
  });
  return patch(mat, { instGlow: instanced, glowScale: true, rim });
}

const outlineMats = new Map();

/** Inverted-hull outline material. Thickness is in object units (our models are normalized to world units). */
export function makeOutlineMaterial(thickness = 0.03, color = PALETTE.outline) {
  const k = `${thickness}|${color}`;
  if (outlineMats.has(k)) return outlineMats.get(k);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color), side: THREE.BackSide });
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uOutline = { value: thickness };
    shader.uniforms.uOutlineScale = SHARED.uOutlineScale;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nuniform float uOutline;\nuniform float uOutlineScale;')
      .replace(
        '#include <begin_vertex>',
        'vec3 transformed = vec3(position) + normalize(normal) * uOutline * uOutlineScale;'
      );
  };
  mat.customProgramCacheKey = () => 'outline';
  outlineMats.set(k, mat);
  return mat;
}

/**
 * Copy of a geometry with smoothed normals (averaged across vertices that share a position),
 * so the outline hull doesn't split open at the hard edges of low-poly models.
 */
export function outlineGeometry(src) {
  const g = new THREE.BufferGeometry();
  const pos = src.getAttribute('position');
  g.setAttribute('position', pos);
  for (const name of ['skinIndex', 'skinWeight']) {
    if (src.getAttribute(name)) g.setAttribute(name, src.getAttribute(name));
  }
  if (src.index) g.setIndex(src.index);
  const n = pos.count;
  const keyOf = (i) =>
    `${Math.round(pos.getX(i) * 1e4)},${Math.round(pos.getY(i) * 1e4)},${Math.round(pos.getZ(i) * 1e4)}`;
  const keys = new Array(n);
  const acc = new Map();
  for (let i = 0; i < n; i++) {
    keys[i] = keyOf(i);
    if (!acc.has(keys[i])) acc.set(keys[i], new THREE.Vector3());
  }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  const ab = new THREE.Vector3(), ac = new THREE.Vector3();
  const idx = src.index ? src.index.array : null;
  const triCount = idx ? idx.length / 3 : n / 3;
  for (let t = 0; t < triCount; t++) {
    const i0 = idx ? idx[t * 3] : t * 3;
    const i1 = idx ? idx[t * 3 + 1] : t * 3 + 1;
    const i2 = idx ? idx[t * 3 + 2] : t * 3 + 2;
    a.fromBufferAttribute(pos, i0);
    b.fromBufferAttribute(pos, i1);
    c.fromBufferAttribute(pos, i2);
    ab.subVectors(b, a);
    ac.subVectors(c, a);
    const fn = ab.cross(ac); // area-weighted face normal
    acc.get(keys[i0]).add(fn);
    acc.get(keys[i1]).add(fn);
    acc.get(keys[i2]).add(fn);
  }
  const normals = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const v = acc.get(keys[i]);
    const len = v.length() || 1;
    normals[i * 3] = v.x / len;
    normals[i * 3 + 1] = v.y / len;
    normals[i * 3 + 2] = v.z / len;
  }
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  g.boundingSphere = src.boundingSphere;
  return g;
}

/** Add an outline hull to a Mesh or SkinnedMesh (as a sibling that shares its transform). */
export function addOutline(mesh, thickness = 0.03, color = PALETTE.outline) {
  const geo = outlineGeometry(mesh.geometry);
  const mat = makeOutlineMaterial(thickness, color);
  let hull;
  if (mesh.isSkinnedMesh) {
    hull = new THREE.SkinnedMesh(geo, mat);
    hull.bind(mesh.skeleton, mesh.bindMatrix);
    hull.bindMode = mesh.bindMode;
  } else {
    hull = new THREE.Mesh(geo, mat);
  }
  hull.position.copy(mesh.position);
  hull.quaternion.copy(mesh.quaternion);
  hull.scale.copy(mesh.scale);
  hull.renderOrder = -1;
  hull.name = mesh.name + ':outline';
  hull.userData.isOutline = true;
  hull.frustumCulled = mesh.frustumCulled;
  mesh.parent.add(hull);
  return hull;
}

/**
 * Merge a group's direct child meshes into one mesh per material (plus one outline hull per outlined
 * material) to save draw calls. Meshes with userData.keep stay separate (e.g. animated eyelids).
 * Set userData.outline = false on a mesh to leave it without an outline.
 */
export function mergeByMaterial(group, outlineThickness = 0.02) {
  group.updateMatrix();
  const buckets = new Map();
  const victims = [];
  for (const m of group.children) {
    if (!m.isMesh || m.isSkinnedMesh || m.userData.keep || m.userData.isOutline) continue;
    m.updateMatrix();
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    const clean = new THREE.BufferGeometry();
    clean.setAttribute('position', g.getAttribute('position'));
    clean.setAttribute('normal', g.getAttribute('normal'));
    clean.applyMatrix4(m.matrix);
    const outline = m.userData.outline !== false;
    const key = m.material.uuid + (outline ? ':o' : '');
    if (!buckets.has(key)) buckets.set(key, { material: m.material, outline, geos: [] });
    buckets.get(key).geos.push(clean);
    victims.push(m);
  }
  victims.forEach((m) => group.remove(m));
  for (const b of buckets.values()) {
    const geo = b.geos.length === 1 ? b.geos[0] : mergeGeometries(b.geos);
    const mesh = new THREE.Mesh(geo, b.material);
    group.add(mesh);
    if (b.outline && outlineThickness > 0) addOutline(mesh, outlineThickness);
  }
  return group;
}
