// "Pick your gardener": the 10 characters stand in a curved row on glowing pedestals, doing their idle.
// Arrow keys, swipes or clicks move between them; the chosen one cheers before hopping onto the island.
import * as THREE from 'three';
import { PALETTE, DARK } from '../config.js';
import { GARDENERS } from '../data/gardeners.js';
import { buildCharacter } from './character.js';
import { makeToon, makeNeon, addOutline } from './toon.js';

const SPACING = 0.2; // radians between pedestals
const RADIUS = 11;

function gradientBackground() {
  const c = document.createElement('canvas');
  c.width = 4;
  c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, PALETTE.skyTop);
  g.addColorStop(0.75, PALETTE.skyBottom);
  g.addColorStop(1, '#7A4C8E');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class GardenerPicker {
  constructor() {
    this.scene = new THREE.Scene();
    this.scene.background = gradientBackground();
    this.camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
    this.camera.position.set(0, 2.1, 6.6);
    this.camera.lookAt(0, 0.55, 0);
    this.scene.add(new THREE.HemisphereLight('#A79BFF', '#2A2050', 1.3));
    const key = new THREE.DirectionalLight('#F0E8FF', 1.6);
    key.position.set(-3, 6, 6);
    this.scene.add(key);

    this.arc = new THREE.Group();
    this.arc.position.set(0, 0, -RADIUS);
    this.scene.add(this.arc);
    this.slots = [];
    this.index = 0;
    this.rot = 0;
    this.ready = false;
    this.choosing = 0;
    this.onChosen = null;
    this.onChange = null;
  }

  async init() {
    const pedestalGeo = new THREE.CylinderGeometry(0.55, 0.62, 0.32, 20);
    const ringGeo = new THREE.TorusGeometry(0.56, 0.035, 8, 32).rotateX(Math.PI / 2);
    const pedestalMat = makeToon(DARK.rock);
    const chars = await Promise.all(GARDENERS.map((g) => buildCharacter(g)));
    chars.forEach((ch, i) => {
      const slot = new THREE.Group();
      const ped = new THREE.Mesh(pedestalGeo, pedestalMat);
      ped.position.y = 0.16;
      ped.userData.index = i;
      slot.add(ped);
      addOutline(ped, 0.03);
      const ring = new THREE.Mesh(ringGeo, makeNeon(ch.def.glow, { intensity: 0.9 }));
      ring.position.y = 0.32;
      slot.add(ring);
      ch.holder.position.y = 0.32;
      slot.add(ch.holder);
      ch.play(ch.clips.idle);
      // stagger the idle so they don't move in lockstep
      if (ch.current) ch.current.time = Math.random() * 2;
      const th = i * SPACING;
      slot.position.set(Math.sin(th) * RADIUS, 0, Math.cos(th) * RADIUS);
      slot.rotation.y = th;
      this.arc.add(slot);
      this.slots.push({ slot, ped, ring, ch });
    });
    this.ready = true;
  }

  get selected() {
    return GARDENERS[this.index];
  }

  select(i) {
    const n = GARDENERS.length;
    this.index = ((i % n) + n) % n;
    this.onChange?.(this.selected, this.index);
  }

  next(d = 1) {
    if (this.choosing > 0) return;
    this.select(this.index + d);
  }

  /** Try to pick a pedestal under a normalized pointer position. */
  pick(ndc) {
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.slots.map((s) => s.ped), false);
    if (hits.length) this.select(hits[0].object.userData.index);
    return hits.length > 0;
  }

  choose() {
    if (this.choosing > 0) return;
    const s = this.slots[this.index];
    s.ch.play(s.ch.clips.cheer, { fade: 0.1 });
    this.choosing = 1.3;
  }

  setAspect(aspect) {
    this.camera.aspect = aspect;
    // pull back on narrow screens so neighbors stay in view
    this.camera.position.z = aspect < 1 ? 9.5 : 6.6;
    this.camera.lookAt(0, aspect < 1 ? 1.0 : 0.55, 0);
    this.camera.updateProjectionMatrix();
  }

  update(dt, t) {
    if (!this.ready) return;
    const target = -this.index * SPACING;
    this.rot += (target - this.rot) * (1 - Math.exp(-dt * 8));
    this.arc.rotation.y = this.rot;
    this.slots.forEach((s, i) => {
      s.ch.mixer.update(dt);
      const sel = i === this.index;
      const k = 1 - Math.exp(-dt * 10);
      const targetScale = sel ? 1.18 : 0.9;
      s.slot.scale.setScalar(THREE.MathUtils.lerp(s.slot.scale.x, targetScale, k));
      s.ring.material.emissiveIntensity = sel ? 1.4 + Math.sin(t * 4) * 0.3 : 0.5;
      // characters turn to face the camera
      s.ch.holder.rotation.y = -(i * SPACING + this.rot) * 0.9;
    });
    if (this.choosing > 0) {
      this.choosing -= dt;
      const s = this.slots[this.index];
      s.ch.holder.position.y = 0.32 + Math.abs(Math.sin((1.3 - this.choosing) * 7)) * 0.3;
      if (this.choosing <= 0) {
        s.ch.holder.position.y = 0.32;
        s.ch.play(s.ch.clips.idle);
        this.onChosen?.(this.selected);
      }
    }
  }
}
