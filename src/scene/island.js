// The floating island, soil bed, stepping stones, decor, and the twilight sky (gradient, moon, stars, clouds).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PALETTE, DARK, GRID, PATH_Z, WIDEN, widenX, tileCenter } from '../config.js';
import { makeToon, makeNeon, outlineGeometry, makeOutlineMaterial, addOutline } from './toon.js';
import { loadGLB, natureURL, extractParts, normalizeParts } from './assets.js';

// A (half-width) grows with the grid so the margin around it stays the same.
const A = 13.4 + WIDEN, B = 8.8, N = 2.6;
// Half-width of the flat area under the grid (8.6 for the original 16-step grid).
const FLAT_X = 8.6 + WIDEN;
const MOON_DIR = new THREE.Vector3(-0.32, -0.3, -1).normalize();

// Deterministic pseudo-random so the island looks the same every load.
function hash(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

export function rimRadius(theta) {
  const c = Math.cos(theta), s = Math.sin(theta);
  const r = Math.pow(Math.pow(Math.abs(c) / A, N) + Math.pow(Math.abs(s) / B, N), -1 / N);
  return r * (1 + 0.035 * Math.sin(theta * 5 + 1) + 0.025 * Math.sin(theta * 9 + 2));
}

export function insideIsland(x, z, margin = 0) {
  const theta = Math.atan2(z, x);
  return Math.hypot(x, z) < rimRadius(theta) - margin;
}

function buildIslandMeshes() {
  const M = 72;
  const col = new THREE.Color();
  const cGround = new THREE.Color(PALETTE.ground);
  const cLip = new THREE.Color('#1F2C4E');
  const cDirt = new THREE.Color('#3B2F5F');
  const cRock = new THREE.Color(DARK.rock);
  const cRockDeep = new THREE.Color('#1E1B40');

  // --- Top surface (smooth) ---
  const rings = [0, 0.15, 0.3, 0.45, 0.6, 0.72, 0.84, 0.93, 1.0, 1.035];
  const ringY = (f, x, z) => {
    if (f >= 1.03) return -0.32;
    if (f >= 1.0) return -0.04;
    // small bumps away from the grid
    const gx = Math.max(0, Math.abs(x) - FLAT_X), gz = Math.max(0, Math.abs(z - GRID.zCenter) - 4.9);
    const away = Math.min(1, Math.hypot(gx, gz) / 2.5);
    return away * 0.22 * (0.5 + 0.5 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 1.1 + 0.4));
  };
  const topPos = [], topCol = [], topIdx = [];
  topPos.push(0, 0, 0);
  col.copy(cGround);
  topCol.push(col.r, col.g, col.b);
  for (let k = 1; k < rings.length; k++) {
    for (let i = 0; i < M; i++) {
      const th = (i / M) * Math.PI * 2;
      const r = rimRadius(th) * rings[k];
      const x = Math.cos(th) * r, z = Math.sin(th) * r;
      topPos.push(x, ringY(rings[k], x, z), z);
      col.copy(rings[k] >= 1.03 ? cLip : cGround);
      topCol.push(col.r, col.g, col.b);
    }
  }
  const ringStart = (k) => 1 + (k - 1) * M;
  for (let i = 0; i < M; i++) topIdx.push(0, ringStart(1) + ((i + 1) % M), ringStart(1) + i);
  for (let k = 1; k < rings.length - 1; k++) {
    for (let i = 0; i < M; i++) {
      const a = ringStart(k) + i, b = ringStart(k) + ((i + 1) % M);
      const c = ringStart(k + 1) + i, d = ringStart(k + 1) + ((i + 1) % M);
      topIdx.push(a, b, c, b, d, c);
    }
  }
  const top = new THREE.BufferGeometry();
  top.setAttribute('position', new THREE.Float32BufferAttribute(topPos, 3));
  top.setAttribute('color', new THREE.Float32BufferAttribute(topCol, 3));
  top.setIndex(topIdx);
  top.computeVertexNormals();

  // --- Underside (rocky cone, flat shaded) ---
  const layers = [
    { f: 1.035, y: -0.32 },
    { f: 1.0, y: -0.9 },
    { f: 0.9, y: -2.1 },
    { f: 0.72, y: -3.7 },
    { f: 0.52, y: -5.4 },
    { f: 0.3, y: -7.2 },
    { f: 0.12, y: -8.8 },
  ];
  const UM = M;
  const upos = [];
  const ucol = [];
  const layerPts = layers.map((L, li) => {
    const pts = [];
    for (let i = 0; i < UM; i++) {
      const th = (i / UM) * Math.PI * 2;
      const jitter = li < 1 ? 0 : (hash(li * 100 + i) - 0.5) * 0.18;
      const r = rimRadius(th) * L.f * (1 + jitter);
      const y = L.y + (li < 1 ? 0 : (hash(li * 37 + i * 3) - 0.5) * 0.6);
      pts.push(new THREE.Vector3(Math.cos(th) * r, y, Math.sin(th) * r));
    }
    return pts;
  });
  const tip = new THREE.Vector3(0.3, -10.2, -0.2);
  const pushTri = (a, b, c, color) => {
    upos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
    for (let k = 0; k < 3; k++) ucol.push(color.r, color.g, color.b);
  };
  for (let li = 0; li < layerPts.length; li++) {
    const t = li / layerPts.length;
    const color = li === 0 ? cDirt : col.copy(cRock).lerp(cRockDeep, t).clone();
    for (let i = 0; i < UM; i++) {
      const a = layerPts[li][i], b = layerPts[li][(i + 1) % UM];
      if (li === layerPts.length - 1) {
        pushTri(a, b, tip, color);
      } else {
        const c = layerPts[li + 1][i], d = layerPts[li + 1][(i + 1) % UM];
        pushTri(a, b, c, color);
        pushTri(b, d, c, color);
      }
    }
  }
  const under = new THREE.BufferGeometry();
  under.setAttribute('position', new THREE.Float32BufferAttribute(upos, 3));
  under.setAttribute('color', new THREE.Float32BufferAttribute(ucol, 3));
  under.computeVertexNormals();

  const topMesh = new THREE.Mesh(top, makeToon('#ffffff', { vertexColors: true }));
  const underMesh = new THREE.Mesh(under, makeToon('#ffffff', { vertexColors: true }));
  topMesh.name = 'islandTop';
  underMesh.name = 'islandUnder';

  // One outline hull around the whole island silhouette.
  const hullSrc = mergeGeometries([
    stripTo(top.toNonIndexed()),
    stripTo(under),
  ]);
  const hull = new THREE.Mesh(outlineGeometry(hullSrc), makeOutlineMaterial(0.09));
  return [topMesh, underMesh, hull];
}

function stripTo(geo) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', geo.getAttribute('position'));
  g.setAttribute('normal', geo.getAttribute('normal'));
  return g;
}

// Kenney material name -> our toon look for decor (non-playing) models.
function decorMaterialFor(name) {
  switch (name) {
    case 'leafsGreen':
    case 'leafsDark':
      return { key: 'leaf', color: DARK.leafDark };
    case 'woodBark':
    case 'dirt':
      return { key: 'bark', color: DARK.bark };
    case 'grass':
      return { key: 'grass', color: '#336E74' };
    case 'stone':
      return { key: 'rock', color: DARK.rock };
    case 'colorRed':
    case 'colorTan':
      return { key: 'glowcap', color: PALETTE.orange, neon: 0.35 };
    case 'wood':
    case 'woodDark':
      return { key: 'wood', color: DARK.wood };
    default:
      return { key: 'pale', color: DARK.mushroomStem };
  }
}

const DECOR = [
  // back row (behind the grid; tall things are fine here)
  ['tree_pineRoundA', -6.2, -6.5, 0.3, 3.3],
  ['tree_detailed', -2.6, -6.9, 1.2, 2.7],
  ['tree_pineRoundC', 1.4, -6.8, 2.0, 3.1],
  ['tree_cone', 5.4, -6.6, 0.7, 2.8],
  ['tree_detailed', 9.4, -5.5, 2.6, 2.4],
  ['tree_pineRoundA', -10.0, -5.0, 1.1, 2.6],
  ['rock_tallB', 3.4, -7.4, 0.4, 1.5],
  ['stump_old', -8.2, -6.6, 1.9, 0.55],
  ['mushroom_tanGroup', 7.6, -6.9, 0.5, 0.55],
  ['log', -4.3, -7.2, 0.9, 0.45],
  ['plant_bushLarge', -0.6, -7.6, 0.2, 0.9],
  // sides
  ['rock_largeA', -11.6, -1.4, 0.6, 1.25],
  ['plant_bushLarge', -10.6, 0.6, 1.4, 0.95],
  ['stone_tallC', -12.3, 1.4, 0.3, 1.2],
  ['tree_cone', -11.4, -3.4, 0.0, 2.2],
  ['rock_largeC', 11.3, -1.4, 2.2, 1.1],
  ['plant_bush', 10.2, 1.1, 0.4, 0.7],
  ['stone_largeB', 11.9, 2.2, 1.0, 0.8],
  ['tree_cone', 11.5, -3.7, 0.9, 2.3],
  ['stump_round', 9.7, -2.7, 0.0, 0.35],
  // front (kept low so they never block the grid)
  ['rock_smallC', -4.6, 6.6, 0.3, 0.35],
  ['plant_bush', 3.8, 6.9, 1.0, 0.55],
  ['mushroom_tanGroup', 7.6, 5.9, 2.0, 0.42],
  ['rock_smallC', 9.6, 5.1, 1.7, 0.3],
  ['grass_leafs', -1.2, 7.3, 0.0, 0.3],
  ['grass_leafs', 6.0, 7.0, 0.0, 0.3],
];

async function buildDecor() {
  const byKey = new Map();
  const names = [...new Set(DECOR.map((d) => d[0]))];
  const models = Object.fromEntries(
    await Promise.all(names.map(async (n) => [n, (await loadGLB(natureURL(n))).scene]))
  );
  const m4 = new THREE.Matrix4();
  for (const [name, x0, z, rot, h] of DECOR) {
    const x = widenX(x0);
    const parts = extractParts(models[name]);
    normalizeParts(parts, h, h * 1.6);
    m4.compose(
      new THREE.Vector3(x, groundY(x, z) - 0.02, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot),
      new THREE.Vector3(1, 1, 1)
    );
    for (const p of parts) {
      const info = decorMaterialFor(p.materialName);
      p.geometry.applyMatrix4(m4);
      if (!byKey.has(info.key)) byKey.set(info.key, { info, geos: [] });
      byKey.get(info.key).geos.push(p.geometry);
    }
  }
  const group = new THREE.Group();
  group.name = 'decor';
  for (const { info, geos } of byKey.values()) {
    const merged = mergeGeometries(geos);
    const mat = info.neon ? makeNeon(info.color, { intensity: info.neon }) : makeToon(info.color);
    const mesh = new THREE.Mesh(merged, mat);
    group.add(mesh);
    addOutline(mesh, 0.035);
  }
  return group;
}

// Height of the island top at (x, z) (matches ringY bumps closely enough for placing decor).
export function groundY(x, z) {
  const gx = Math.max(0, Math.abs(x) - FLAT_X), gz = Math.max(0, Math.abs(z - GRID.zCenter) - 4.9);
  const away = Math.min(1, Math.hypot(gx, gz) / 2.5);
  return away * 0.22 * (0.5 + 0.5 * Math.sin(x * 0.9 + 1.3) * Math.cos(z * 1.1 + 0.4));
}

async function buildGrassTufts() {
  const parts = extractParts((await loadGLB(natureURL('grass'))).scene);
  normalizeParts(parts, 0.32, 0.5);
  const geo = mergeGeometries(parts.map((p) => p.geometry));
  const COUNT = 90;
  const mesh = new THREE.InstancedMesh(geo, makeToon('#3A7A7E'), COUNT);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3();
  let placed = 0, tries = 0;
  while (placed < COUNT && tries < 4000) {
    tries++;
    const x = (hash(tries * 3.1) - 0.5) * 2 * A, z = (hash(tries * 7.7) - 0.5) * 2 * B;
    if (!insideIsland(x, z, 0.6)) continue;
    // keep clear of grid, path and Hazel's perch
    if (Math.abs(x) < 8.7 + WIDEN && z > GRID.zCenter - 4.7 && z < PATH_Z + 0.8) continue;
    if (Math.hypot(x - widenX(-8.9), z - 5.7) < 1.4) continue;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), hash(tries) * 6.28);
    const sc = 0.7 + hash(tries * 1.3) * 0.8;
    s.set(sc, sc, sc);
    m.compose(new THREE.Vector3(x, groundY(x, z) - 0.02, z), q, s);
    mesh.setMatrixAt(placed++, m);
  }
  mesh.count = placed;
  mesh.computeBoundingSphere();
  return mesh;
}

function buildSoilBed() {
  const w = GRID.steps * GRID.tile + 0.7, d = GRID.rows * GRID.tile + 0.7;
  const geo = new RoundedBoxGeometry(w, 0.5, d, 2, 0.16);
  const mesh = new THREE.Mesh(geo, makeToon(DARK.soil));
  mesh.position.set(0, GRID.y - 0.25, GRID.zCenter);
  mesh.name = 'soilBed';
  return mesh;
}

// Stepping stones the gardener lands on, one per column. Instanced, each with its own glow.
function buildStones() {
  const geo = new THREE.CylinderGeometry(0.34, 0.4, 0.16, 10);
  geo.translate(0, 0.08, 0);
  const glow = new THREE.InstancedBufferAttribute(new Float32Array(GRID.steps), 1);
  geo.setAttribute('aGlow', glow);
  const mesh = new THREE.InstancedMesh(geo, makeNeon(PALETTE.blue, { instanced: true, base: '#33386E' }), GRID.steps);
  const hull = new THREE.InstancedMesh(outlineGeometry(geo), makeOutlineMaterial(0.04), GRID.steps);
  hull.instanceMatrix = mesh.instanceMatrix;
  const m = new THREE.Matrix4();
  const p = {};
  for (let i = 0; i < GRID.steps; i++) {
    tileCenter(i, 0, p);
    m.makeTranslation(p.x, 0.0, PATH_Z);
    mesh.setMatrixAt(i, m);
    glow.setX(i, 0.12);
  }
  mesh.frustumCulled = hull.frustumCulled = false;
  return { mesh, hull, glow };
}

// ---------------- Sky ----------------

function buildSky() {
  const geo = new THREE.SphereGeometry(400, 32, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color(PALETTE.skyTop) },
      uBottom: { value: new THREE.Color(PALETTE.skyBottom) },
      uHorizon: { value: new THREE.Color('#FF9FB8') },
      uHorizonAmt: { value: 0.5 },
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = normalize(position);
        vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop, uBottom, uHorizon;
      uniform float uHorizonAmt;
      varying vec3 vDir;
      void main() {
        float h = normalize(vDir).y;
        vec3 c = mix(uBottom, uTop, smoothstep(-0.02, 0.6, h));
        c += uHorizon * uHorizonAmt * exp(-abs(h - 0.03) * 7.0) * 0.6;
        c = mix(c, uBottom * 0.45, smoothstep(0.0, -0.6, h));
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.renderOrder = -10;
  mesh.frustumCulled = false;
  return mesh;
}

// The big soft gradient moon / synthwave sunset disc.
function buildMoon() {
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTopColor: { value: new THREE.Color(PALETTE.yellow) },
      uBottomColor: { value: new THREE.Color(PALETTE.pink) },
      uBright: { value: 1.2 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor, uBottomColor;
      uniform float uBright, uTime;
      varying vec2 vUv;
      void main() {
        vec2 p = (vUv - 0.5) * 2.0;
        float d = length(p);
        float disc = 1.0 - smoothstep(0.40, 0.42, d);
        // soft synthwave stripes across the lower half
        float y = (p.y + 0.4) / 0.8;
        float stripes = 1.0;
        if (p.y < 0.0) {
          float band = fract(p.y * 9.0 + uTime * 0.03);
          float gap = mix(0.05, 0.45, smoothstep(0.0, -0.4, p.y));
          stripes = smoothstep(gap - 0.04, gap + 0.04, band);
        }
        vec3 core = mix(uBottomColor, uTopColor, clamp(y, 0.0, 1.0)) * uBright;
        float halo = exp(-max(d - 0.38, 0.0) * 5.0) * 0.35;
        vec3 col = core * disc * stripes + mix(uBottomColor, uTopColor, 0.4) * halo * 0.6;
        float a = max(disc * stripes, halo);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(95, 95), mat);
  mesh.renderOrder = -9;
  mesh.frustumCulled = false;
  return mesh;
}

function buildStars() {
  const COUNT = 450;
  const pos = new Float32Array(COUNT * 3);
  const seed = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    const u = hash(i * 1.7), v = hash(i * 9.1);
    const th = u * Math.PI * 2, y = -0.55 + v * 1.55; // all around: it's a floating island
    const r = Math.sqrt(1 - y * y);
    pos.set([Math.cos(th) * r * 300, y * 300, Math.sin(th) * r * 300], i * 3);
    seed[i] = hash(i * 3.3);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: { uTime: { value: 0 }, uAmount: { value: 0.6 }, uPixel: { value: 1 } },
    vertexShader: /* glsl */ `
      attribute float aSeed;
      uniform float uTime, uAmount, uPixel;
      varying float vA;
      void main() {
        vA = (0.45 + 0.55 * sin(uTime * (0.6 + aSeed * 1.8) + aSeed * 40.0)) * uAmount * step(aSeed, 0.35 + uAmount * 0.65);
        gl_PointSize = (1.2 + aSeed * 2.4) * uPixel;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      varying float vA;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vA;
        gl_FragColor = vec4(vec3(0.95, 0.92, 1.0) * a * 0.9, a);
      }`,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = false;
  pts.renderOrder = -8;
  return pts;
}

function buildClouds() {
  const geos = [];
  const base = new THREE.IcosahedronGeometry(1, 1);
  for (let c = 0; c < 11; c++) {
    const ang = (c / 11) * Math.PI * 2 + hash(c) * 0.4;
    const low = c % 3 === 0;
    const rad = low ? 18 + hash(c * 2) * 8 : 60 + hash(c * 2) * 25;
    const cy = low ? -11 - hash(c * 5) * 4 : -24 + hash(c * 5) * 14;
    const cx = Math.cos(ang) * rad, cz = Math.sin(ang) * rad;
    const puffs = 4 + Math.floor(hash(c * 7) * 4);
    const size = low ? 2.2 : 3 + hash(c * 11) * 2.5;
    for (let p = 0; p < puffs; p++) {
      const g = base.clone();
      const s = size * (0.6 + hash(c * 13 + p) * 0.6);
      g.scale(s * 1.2, s * 0.75, s);
      g.translate(cx + (p - puffs / 2) * size * 0.9, cy + hash(c * 17 + p) * size * 0.4, cz + (hash(c * 19 + p) - 0.5) * size);
      geos.push(g);
    }
  }
  const geo = mergeGeometries(geos);
  geo.computeVertexNormals(); // non-indexed, so this gives flat facets
  const mat = makeToon('#33285E', { rim: { color: PALETTE.pink, power: 2.6, strength: 0.4 } });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'clouds';
  return mesh;
}

// --------------- Assembly ---------------

export async function buildWorld(scene) {
  // Sky lives in the scene (doesn't bob); the island lives in a group that bobs.
  const sky = buildSky();
  const moon = buildMoon();
  const stars = buildStars();
  const clouds = buildClouds();
  scene.add(sky, moon, stars, clouds);

  const hemi = new THREE.HemisphereLight('#9C8FE0', '#2A2050', 1.1);
  const moonLight = new THREE.DirectionalLight('#E6DEFF', 1.7);
  moonLight.position.set(-9, 16, 12);
  const fill = new THREE.DirectionalLight('#FF9FC8', 0.35);
  fill.position.set(12, 4, -10);
  scene.add(hemi, moonLight, fill);

  const island = new THREE.Group();
  island.name = 'island';
  const [top, under, hull] = buildIslandMeshes();
  island.add(top, under, hull);
  const soil = buildSoilBed();
  island.add(soil);
  addOutline(soil, 0.05);
  const stones = buildStones();
  island.add(stones.mesh, stones.hull);
  const [decor, grass] = await Promise.all([buildDecor(), buildGrassTufts()]);
  island.add(decor, grass);
  scene.add(island);

  const skyColors = {
    duskTop: new THREE.Color(PALETTE.skyTop),
    duskBottom: new THREE.Color(PALETTE.skyBottom),
    nightTop: new THREE.Color('#15122F'),
    nightBottom: new THREE.Color('#2E2150'),
  };
  const moonDusk = { top: new THREE.Color(PALETTE.yellow), bottom: new THREE.Color(PALETTE.pink) };
  const moonNight = { top: new THREE.Color('#F3EEFF'), bottom: new THREE.Color(PALETTE.purple) };

  return {
    island,
    stones,
    moon,
    sky,
    stars,
    clouds,
    lights: { hemi, moonLight, fill },
    /** lights: 0 = dusk, 1 = night */
    update(dt, t, lights, camera, pixelRatio) {
      clouds.rotation.y += dt * 0.006;
      // the moon sits 'at infinity' in a fixed direction, a little below eye level behind the island
      moon.position.copy(camera.position).addScaledVector(MOON_DIR, 260);
      moon.quaternion.copy(camera.quaternion);
      moon.material.uniforms.uTime.value = t;
      stars.material.uniforms.uTime.value = t;
      stars.material.uniforms.uAmount.value = 0.35 + lights * 0.65;
      stars.material.uniforms.uPixel.value = pixelRatio;
      const su = sky.material.uniforms;
      su.uTop.value.copy(skyColors.duskTop).lerp(skyColors.nightTop, lights);
      su.uBottom.value.copy(skyColors.duskBottom).lerp(skyColors.nightBottom, lights);
      su.uHorizonAmt.value = 0.55 * (1 - lights) + 0.08;
      const mu = moon.material.uniforms;
      mu.uTopColor.value.copy(moonDusk.top).lerp(moonNight.top, lights);
      mu.uBottomColor.value.copy(moonDusk.bottom).lerp(moonNight.bottom, lights);
      mu.uBright.value = 1.15 + lights * 0.1;
      hemi.intensity = 1.1 - lights * 0.35;
      moonLight.intensity = 1.7 - lights * 0.45;
      fill.intensity = 0.35 * (1 - lights) + 0.1;
    },
  };
}
