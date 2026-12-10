// One pooled Points object for every little effect: note puffs, planting sparks, dirt puffs,
// gardener trail. Shapes come from a tiny canvas atlas (soft dot, music note, sparkle).
import * as THREE from 'three';

const POOL = 320;
const TYPES = { dot: 0, note: 1, star: 2 };

function buildAtlas() {
  const S = 64;
  const c = document.createElement('canvas');
  c.width = S * 3;
  c.height = S;
  const ctx = c.getContext('2d');
  // soft dot
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.8)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // music note
  ctx.fillStyle = '#fff';
  ctx.font = `bold ${S * 0.8}px system-ui, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(255,255,255,0.8)';
  ctx.shadowBlur = 6;
  ctx.fillText('♪', S * 1.5, S * 0.55);
  ctx.shadowBlur = 0;
  // sparkle
  ctx.save();
  ctx.translate(S * 2.5, S / 2);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? S * 0.46 : S * 0.1;
    const a = (i / 8) * Math.PI * 2;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  const tex = new THREE.CanvasTexture(c);
  return tex;
}

export class Particles {
  constructor(parent) {
    const geo = new THREE.BufferGeometry();
    this.pos = new Float32Array(POOL * 3);
    this.col = new Float32Array(POOL * 3);
    this.size = new Float32Array(POOL);
    this.alpha = new Float32Array(POOL);
    this.type = new Float32Array(POOL);
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aType', new THREE.BufferAttribute(this.type, 1).setUsage(THREE.DynamicDrawUsage));
    this.uniforms = { uAtlas: { value: buildAtlas() }, uScale: { value: 400 } };
    const mat = new THREE.ShaderMaterial({
      uniforms: this.uniforms,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */ `
        attribute vec3 aColor; attribute float aSize, aAlpha, aType;
        uniform float uScale;
        varying vec3 vColor; varying float vAlpha, vType;
        void main() {
          vColor = aColor; vAlpha = aAlpha; vType = aType;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_PointSize = aSize * uScale / -mv.z;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uAtlas;
        varying vec3 vColor; varying float vAlpha, vType;
        void main() {
          vec2 uv = vec2((vType + gl_PointCoord.x) / 3.0, 1.0 - gl_PointCoord.y);
          float a = texture2D(uAtlas, uv).a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(vColor * a, a);
        }`,
    });
    this.points = new THREE.Points(geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 5;
    parent.add(this.points);
    this.p = Array.from({ length: POOL }, () => ({ life: 0, max: 1, vx: 0, vy: 0, vz: 0, grav: 0, size: 0, spin: 0 }));
    this.next = 0;
    this.density = 1;
    this._c = new THREE.Color();
  }

  spawn({ x, y, z, color, type = 'dot', vx = 0, vy = 0, vz = 0, life = 1, size = 0.3, grav = 0, glow = 1.6 }) {
    const i = this.next;
    this.next = (this.next + 1) % POOL;
    const p = this.p[i];
    p.life = p.max = life;
    p.vx = vx; p.vy = vy; p.vz = vz;
    p.grav = grav;
    p.size = size;
    this.pos.set([x, y, z], i * 3);
    this._c.set(color).multiplyScalar(glow);
    this.col.set([this._c.r, this._c.g, this._c.b], i * 3);
    this.type[i] = TYPES[type] ?? 0;
  }

  /** Glowing note puff when a plant plays. */
  notePuff(pos, color) {
    if (Math.random() > this.density) return;
    this.spawn({ x: pos.x + (Math.random() - 0.5) * 0.2, y: pos.y + 0.1, z: pos.z, color, type: 'note', vy: 0.9, vx: (Math.random() - 0.5) * 0.4, life: 1.1, size: 0.42 });
    this.spawn({ x: pos.x, y: pos.y, z: pos.z, color, type: 'dot', vy: 0.3, life: 0.5, size: 0.9, glow: 0.9 });
  }

  /** Spark burst + dirt puff when planting. */
  plantBurst(pos, color) {
    const n = Math.round(10 * this.density) + 2;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const sp = 1.2 + Math.random() * 1.2;
      this.spawn({ x: pos.x, y: pos.y + 0.1, z: pos.z, color, type: 'star', vx: Math.cos(a) * sp, vz: Math.sin(a) * sp, vy: 1.6 + Math.random(), grav: -5, life: 0.7, size: 0.22 });
    }
    for (let k = 0; k < 5; k++) {
      const a = Math.random() * Math.PI * 2;
      this.spawn({ x: pos.x, y: pos.y + 0.05, z: pos.z, color: '#6A5A8A', type: 'dot', vx: Math.cos(a) * 0.6, vz: Math.sin(a) * 0.6, vy: 0.4, life: 0.6, size: 0.45, glow: 0.5 });
    }
  }

  /** Gentle sparkle when a plant grows a stage. */
  growSparkle(pos, color) {
    for (let k = 0; k < 8; k++) {
      this.spawn({ x: pos.x + (Math.random() - 0.5) * 0.6, y: pos.y + Math.random() * 0.4, z: pos.z + (Math.random() - 0.5) * 0.6, color, type: 'star', vy: 0.7, life: 1.0, size: 0.2 });
    }
  }

  /** Short glowing trail where the gardener lands. */
  trail(pos, color) {
    for (let k = 0; k < 3; k++) {
      this.spawn({ x: pos.x + (Math.random() - 0.5) * 0.3, y: pos.y, z: pos.z + (Math.random() - 0.5) * 0.3, color, type: 'dot', vy: 0.15, life: 0.8, size: 0.35, glow: 1.1 });
    }
  }

  setPixelScale(heightPx) {
    this.uniforms.uScale.value = heightPx * 0.9;
  }

  update(dt) {
    for (let i = 0; i < POOL; i++) {
      const p = this.p[i];
      if (p.life <= 0) {
        this.alpha[i] = 0;
        continue;
      }
      p.life -= dt;
      p.vy += p.grav * dt;
      const drag = Math.exp(-dt * 1.5);
      p.vx *= drag;
      p.vz *= drag;
      this.pos[i * 3] += p.vx * dt;
      this.pos[i * 3 + 1] += p.vy * dt;
      this.pos[i * 3 + 2] += p.vz * dt;
      const k = Math.max(0, p.life / p.max);
      this.alpha[i] = Math.min(1, k * 2.5) * k;
      this.size[i] = p.size * (0.6 + 0.4 * k);
    }
    const a = this.points.geometry.attributes;
    a.position.needsUpdate = a.aColor.needsUpdate = a.aSize.needsUpdate = a.aAlpha.needsUpdate = a.aType.needsUpdate = true;
  }
}
