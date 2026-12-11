// Ambient life: butterflies (one InstancedMesh, wings flap in the vertex shader) and fireflies (one Points).
// Just 2 draw calls. They never block building, and they stay on in calm mode.
import * as THREE from 'three';
import { PALETTE, WIDEN } from '../config.js';
import { insideIsland } from './island.js';

const BUTTERFLIES = 14;
const FIREFLIES = 56;
const WING_COLORS = [PALETTE.pink, PALETTE.cyan, PALETTE.yellow, PALETTE.purple, PALETTE.blue];

function butterflyGeometry() {
  const pos = [], uv = [], wing = [], idx = [];
  const quad = (x0, x1, z0, z1, side) => {
    const base = pos.length / 3;
    const W = 0.24;
    for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
      pos.push(x, 0, z);
      uv.push(Math.abs(x) / W, (z + 0.11) / 0.24);
      wing.push(side);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad(-0.24, 0, -0.11, 0.13, -1);
  quad(0, 0.24, -0.11, 0.13, 1);
  // body: a thin vertical quad pair
  const base = pos.length / 3;
  for (const [x, y, z] of [[0, -0.015, -0.09], [0, -0.015, 0.1], [0, 0.02, 0.1], [0, 0.02, -0.09]]) {
    pos.push(x, y, z);
    uv.push(0, 0);
    wing.push(0);
  }
  idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('aWing', new THREE.Float32BufferAttribute(wing, 1));
  g.setIndex(idx);
  return g;
}

function randomIslandPoint(yMin, yMax) {
  for (let k = 0; k < 50; k++) {
    const x = (Math.random() - 0.5) * (24 + 2 * WIDEN), z = (Math.random() - 0.5) * 15;
    if (insideIsland(x, z, 1)) return new THREE.Vector3(x, yMin + Math.random() * (yMax - yMin), z);
  }
  return new THREE.Vector3(0, yMin, 0);
}

export class Ambient {
  constructor(parent, plants) {
    this.plants = plants;
    this.cursor = null; // island-space point under the pointer, or null
    this.pulse = 0;
    this.buildButterflies(parent);
    this.buildFireflies(parent);
  }

  buildButterflies(parent) {
    const geo = butterflyGeometry();
    const color = new Float32Array(BUTTERFLIES * 3);
    const phase = new Float32Array(BUTTERFLIES);
    const speed = new Float32Array(BUTTERFLIES);
    this.fold = new THREE.InstancedBufferAttribute(new Float32Array(BUTTERFLIES), 1);
    this.fold.setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    for (let i = 0; i < BUTTERFLIES; i++) {
      c.set(WING_COLORS[i % WING_COLORS.length]);
      color.set([c.r, c.g, c.b], i * 3);
      phase[i] = Math.random() * 10;
      speed[i] = 9 + Math.random() * 5;
    }
    geo.setAttribute('aColor', new THREE.InstancedBufferAttribute(color, 3));
    geo.setAttribute('aPhase', new THREE.InstancedBufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.InstancedBufferAttribute(speed, 1));
    geo.setAttribute('aFold', this.fold);
    this.bUniforms = { uTime: { value: 0 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.bUniforms,
      side: THREE.DoubleSide,
      vertexShader: /* glsl */ `
        attribute float aWing, aPhase, aSpeed, aFold;
        attribute vec3 aColor;
        uniform float uTime;
        varying vec2 vUv; varying vec3 vColor; varying float vWing;
        void main() {
          vec3 p = position;
          float flap = sin(uTime * aSpeed + aPhase);
          float ang = mix(0.2 + flap * 1.0, 1.45, aFold);
          if (aWing != 0.0) {
            float x = abs(p.x);
            p.x = sign(p.x) * x * cos(ang);
            p.y = x * sin(ang);
          }
          vUv = uv; vColor = aColor; vWing = abs(aWing);
          gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(p, 1.0);
        }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; varying vec3 vColor; varying float vWing;
        void main() {
          if (vWing < 0.5) { gl_FragColor = vec4(0.06, 0.05, 0.16, 1.0); return; }
          float d1 = length((vUv - vec2(0.52, 0.66)) / vec2(0.5, 0.36));
          float d2 = length((vUv - vec2(0.46, 0.24)) / vec2(0.4, 0.25));
          float d = min(d1, d2);
          if (d > 1.0) discard;
          float edge = smoothstep(0.55, 0.95, d);
          vec3 col = vColor * (0.35 + edge * 0.75); // a faint glow on the wing edges
          gl_FragColor = vec4(col, 1.0);
        }`,
    });
    this.butterflies = new THREE.InstancedMesh(geo, mat, BUTTERFLIES);
    this.butterflies.frustumCulled = false;
    this.butterflies.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    parent.add(this.butterflies);
    this.b = Array.from({ length: BUTTERFLIES }, (_, i) => ({
      pos: randomIslandPoint(0.8, 2.6),
      vel: new THREE.Vector3((Math.random() - 0.5) * 0.5, 0, (Math.random() - 0.5) * 0.5),
      target: randomIslandPoint(0.8, 2.6),
      retarget: Math.random() * 4,
      state: 'fly',
      timer: 0,
      plantId: null,
      vis: 1,
      fold: 0,
      seed: Math.random() * 100,
      rank: i / BUTTERFLIES,
    }));
    this._m = new THREE.Matrix4();
    this._q = new THREE.Quaternion();
    this._e = new THREE.Euler(0, 0, 0, 'YXZ');
    this._s = new THREE.Vector3();
    this._v = new THREE.Vector3();
  }

  buildFireflies(parent) {
    const pos = new Float32Array(FIREFLIES * 3);
    const phase = new Float32Array(FIREFLIES);
    const speed = new Float32Array(FIREFLIES);
    const rank = new Float32Array(FIREFLIES);
    for (let i = 0; i < FIREFLIES; i++) {
      const p = randomIslandPoint(0.35, 1.7);
      pos.set([p.x, p.y, p.z], i * 3);
      phase[i] = Math.random() * 20;
      speed[i] = 0.5 + Math.random() * 0.9;
      rank[i] = (i + 0.5) / FIREFLIES;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(phase, 1));
    geo.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1));
    geo.setAttribute('aRank', new THREE.BufferAttribute(rank, 1));
    this.fUniforms = {
      uTime: { value: 0 },
      uCount: { value: 0.2 },
      uPulse: { value: 0 },
      uPixel: { value: 400 },
      uColor: { value: new THREE.Color(PALETTE.firefly) },
    };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.fUniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute float aPhase, aSpeed, aRank;
        uniform float uTime, uCount, uPulse, uPixel;
        varying float vA;
        void main() {
          float t = uTime * aSpeed;
          vec3 p = position + vec3(sin(t * 0.5 + aPhase) * 0.9, sin(t * 0.8 + aPhase * 2.0) * 0.3, cos(t * 0.4 + aPhase) * 0.9);
          float on = 1.0 - smoothstep(uCount - 0.06, uCount, aRank);
          float blink = smoothstep(0.15, 1.0, 0.5 + 0.5 * sin(uTime * (0.5 + aSpeed * 0.5) + aPhase * 3.0));
          float pulse = aRank < 0.5 ? uPulse : 0.0;
          vA = on * (blink * 0.75 + pulse * 0.7);
          vec4 mv = modelViewMatrix * vec4(p, 1.0);
          gl_PointSize = (0.16 + pulse * 0.06) * uPixel / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform vec3 uColor;
        varying float vA;
        void main() {
          float d = length(gl_PointCoord - 0.5);
          float a = smoothstep(0.5, 0.05, d) * vA;
          if (a < 0.01) discard;
          gl_FragColor = vec4(uColor * a * 1.25, a);
        }`,
    });
    this.fireflies = new THREE.Points(geo, mat);
    this.fireflies.frustumCulled = false;
    parent.add(this.fireflies);
  }

  /** Fireflies pulse softly with the hi-hat (or the beat). */
  beatPulse(strength = 1) {
    this.pulse = Math.max(this.pulse, strength);
  }

  /** Sometimes a butterfly lazily circles a plant that just played. */
  plantPlayed(plant) {
    if (Math.random() > 0.08) return;
    const top = this.plants.topOf(plant);
    let best = null, bestD = 5;
    for (const b of this.b) {
      if (b.state !== 'fly' || b.vis < 0.5) continue;
      const d = b.pos.distanceTo(top);
      if (d < bestD) { best = b; bestD = d; }
    }
    if (best) {
      best.state = 'circle';
      best.plantId = plant.id;
      best.timer = 3 + Math.random() * 2;
    }
  }

  findPlant(id) {
    return this.plants.plants.find((p) => p.id === id);
  }

  update(dt, t, lights, pixelHeight) {
    this.bUniforms.uTime.value = t;
    this.fUniforms.uTime.value = t;
    this.fUniforms.uCount.value = 0.15 + lights * 0.85;
    this.fUniforms.uPixel.value = pixelHeight * 0.9;
    this.pulse *= Math.exp(-dt * 6);
    this.fUniforms.uPulse.value = this.pulse;

    // dusk: all butterflies out; night: they settle and fade
    const visibleShare = THREE.MathUtils.clamp(1.15 - lights * 1.3, 0, 1);
    const flowers = this.plants.plants.filter((p) => p.type && this.plants.models.get(p.type)?.type.family === 'flower');

    this.b.forEach((b, i) => {
      const wantVisible = b.rank < visibleShare;
      if (!wantVisible && b.state === 'fly') {
        // settle down before fading out
        const pick = flowers.length ? flowers[i % flowers.length] : null;
        b.state = 'land';
        b.plantId = pick?.id ?? null;
        b.target.copy(pick ? this.plants.topOf(pick) : randomIslandPoint(0.25, 0.3));
      }
      let speed = 1.0;
      if (b.state === 'fly') {
        b.retarget -= dt;
        if (b.retarget <= 0 || b.pos.distanceTo(b.target) < 0.4) {
          b.target.copy(randomIslandPoint(0.7, 2.8));
          b.retarget = 3 + Math.random() * 4;
          if (flowers.length && Math.random() < 0.18) {
            const f = flowers[Math.floor(Math.random() * flowers.length)];
            b.state = 'land';
            b.plantId = f.id;
            b.target.copy(this.plants.topOf(f));
          }
        }
      } else if (b.state === 'land') {
        speed = 0.7;
        const p = b.plantId && this.findPlant(b.plantId);
        if (b.plantId && !p) b.state = 'fly';
        else if (p) this.plants.topOf(p, b.target);
        if (b.pos.distanceTo(b.target) < 0.12) {
          b.state = 'rest';
          b.timer = 3 + Math.random() * 4;
        }
      } else if (b.state === 'rest') {
        const p = b.plantId && this.findPlant(b.plantId);
        if (b.plantId && !p) b.state = 'fly';
        else if (p) this.plants.topOf(p, b.target);
        b.pos.lerp(b.target, 1 - Math.exp(-dt * 8));
        b.vel.multiplyScalar(0.8);
        b.timer -= dt;
        if (b.timer <= 0 && wantVisible) {
          b.state = 'fly';
          b.vel.y = 0.8;
          b.target.copy(randomIslandPoint(1, 2.8));
        }
      } else if (b.state === 'circle') {
        const p = this.findPlant(b.plantId);
        b.timer -= dt;
        if (!p || b.timer <= 0) b.state = 'fly';
        else {
          const top = this.plants.topOf(p);
          const a = t * 1.6 + b.seed;
          b.target.set(top.x + Math.cos(a) * 0.7, top.y + 0.4 + Math.sin(t * 2) * 0.1, top.z + Math.sin(a) * 0.7);
          speed = 1.3;
        }
      }

      if (b.state !== 'rest') {
        const desired = this._v.subVectors(b.target, b.pos);
        const dist = desired.length();
        desired.normalize().multiplyScalar(Math.min(speed, dist * 2 + 0.15));
        b.vel.lerp(desired, 1 - Math.exp(-dt * 1.6));
        // fluttery wobble: never straight lines
        b.vel.x += Math.sin(t * 2.3 + b.seed) * dt * 0.8;
        b.vel.z += Math.cos(t * 1.9 + b.seed * 1.7) * dt * 0.8;
        b.vel.y += Math.sin(t * 3.1 + b.seed * 0.7) * dt * 0.9;
        // drift away from the cursor / a kid's finger, then come back
        if (this.cursor && b.state === 'fly') {
          const dx = b.pos.x - this.cursor.x, dz = b.pos.z - this.cursor.z;
          const d = Math.hypot(dx, dz);
          if (d < 1.8 && b.pos.y < 3) {
            b.vel.x += (dx / (d + 0.01)) * dt * 4;
            b.vel.z += (dz / (d + 0.01)) * dt * 4;
            b.vel.y += dt * 1.5;
          }
        }
        b.pos.addScaledVector(b.vel, dt);
        if (b.pos.y < 0.3) b.pos.y = 0.3;
      }

      b.fold += ((b.state === 'rest' ? 1 : 0) - b.fold) * (1 - Math.exp(-dt * 3));
      this.fold.setX(i, b.fold);
      const visTarget = wantVisible || b.state !== 'rest' ? 1 : 0;
      b.vis += (visTarget - b.vis) * (1 - Math.exp(-dt * 0.8));

      // keep the last heading when (nearly) still, so resting butterflies don't snap around
      if (Math.hypot(b.vel.x, b.vel.z) > 0.05) b.yaw = Math.atan2(b.vel.x, b.vel.z);
      this._e.set(-b.vel.y * 0.3, b.yaw ?? 0, Math.sin(t * 2 + b.seed) * 0.2 * (1 - b.fold));
      this._q.setFromEuler(this._e);
      const s = b.vis < 0.02 ? 0 : b.vis * 1.6;
      this._s.set(s, s, s);
      this._m.compose(b.pos, this._q, this._s);
      this.butterflies.setMatrixAt(i, this._m);
    });
    this.butterflies.instanceMatrix.needsUpdate = true;
    this.fold.needsUpdate = true;
  }
}
