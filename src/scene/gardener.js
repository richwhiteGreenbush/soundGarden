// The playhead gardener: hops (or rolls) one column per step along the path in front of the grid,
// landing exactly on the beat. Position is derived from the transport each frame, so it can't drift.
import * as THREE from 'three';
import { GRID, PATH_Z, tileCenter } from '../config.js';
import { buildCharacter, CHARACTER_SCALE } from './character.js';

const tmp = {};
const colX = (i) => tileCenter(i, 0, tmp).x;

function makeBlobShadow() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  g.addColorStop(0, 'rgba(10,10,30,0.55)');
  g.addColorStop(1, 'rgba(10,10,30,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(0.9, 0.9).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })
  );
  m.renderOrder = 1;
  return m;
}

export class Gardener {
  constructor(parent, { onLand } = {}) {
    this.group = new THREE.Group();
    this.group.name = 'gardener';
    parent.add(this.group);
    this.shadow = makeBlobShadow();
    parent.add(this.shadow);
    this.onLand = onLand;
    this.char = null;
    this.lastStep = -1;
    this.restCol = 0;
    this.yaw = 0;
    this.drop = 0; // drop-in animation 1 -> 0
    this.cheer = 0;
    this.landSquash = 0;
    this.spin = 0;
    this.loading = null;
    this.calm = false;
    this.group.position.set(colX(0), 0.16, PATH_Z);
  }

  get def() {
    return this.char?.def;
  }

  async set(def, { dropIn = true } = {}) {
    const token = Symbol();
    this.loading = token;
    const ch = await buildCharacter(def);
    if (this.loading !== token) return; // a newer choice won
    if (this.char) this.group.remove(this.char.holder);
    this.char = ch;
    this.group.add(ch.holder);
    ch.play(ch.clips.idle);
    if (dropIn) this.drop = 1;
  }

  celebrate() {
    if (!this.char) return;
    this.cheer = 2.2;
    this.char.play(this.char.clips.cheer, { fade: 0.15 });
  }

  /**
   * stepPos: continuous transport position in steps (e.g. 3.42), or null when stopped.
   * stepDur: seconds per step.
   */
  update(dt, t, { playing, stepPos, stepDur }) {
    if (!this.char) return;
    const def = this.char.def;
    const hop = def.hop;
    this.char.mixer.update(dt);
    let x, y = 0, targetYaw;
    let moving = false;

    if (playing && stepPos != null) {
      const s = ((stepPos % GRID.steps) + GRID.steps) % GRID.steps;
      const i = Math.floor(s);
      const f = s - i;
      const next = (i + 1) % GRID.steps;
      const wrap = next === 0;
      const e = f * f * (3 - 2 * f);
      x = THREE.MathUtils.lerp(colX(i), colX(next), e);
      if (def.wheelchair) {
        y = 0;
      } else {
        const h = wrap ? 2.2 : hop.height;
        y = h * 4 * f * (1 - f);
      }
      targetYaw = wrap ? -Math.PI / 2 : Math.PI / 2;
      if (wrap && !def.wheelchair) this.spin = f * Math.PI * 2;
      else if (hop.spinEvery && i % hop.spinEvery === hop.spinEvery - 1) this.spin = e * Math.PI * 2;
      else this.spin = 0;
      if (i !== this.lastStep) {
        this.lastStep = i;
        this.landSquash = 1;
        this.onLand?.(i, new THREE.Vector3(colX(i), 0.2, PATH_Z), def);
      }
      this.restCol = i;
      moving = true;
      // walk cycle: one stride per step
      const clip = this.char.actions[this.char.clips.move];
      const dur = clip ? clip.getClip().duration : 0.67;
      this.char.play(this.char.clips.move, { timeScale: dur / (2 * stepDur) });
    } else {
      this.lastStep = -1;
      x = THREE.MathUtils.lerp(this.group.position.x, colX(this.restCol), 1 - Math.exp(-dt * 6));
      targetYaw = Math.sin(t * 0.4) * 0.25; // face the camera, look around a little
      if (this.cheer <= 0) this.char.play(this.char.clips.idle, { fade: 0.3 });
    }

    if (this.cheer > 0) {
      this.cheer -= dt;
      if (this.cheer <= 0 && !moving) this.char.play(this.char.clips.idle, { fade: 0.3 });
      if (def.wheelchair) this.spin = (2.2 - this.cheer) * Math.PI * 2 * 0.45;
      else y += Math.abs(Math.sin(this.cheer * 6)) * 0.25;
    }

    // drop in from the sky when chosen
    if (this.drop > 0) {
      this.drop = Math.max(0, this.drop - dt * 1.6);
      const d = this.drop;
      y += d * d * 6;
      if (d === 0) this.landSquash = 1.4;
    }

    this.yaw += (targetYaw - this.yaw) * (1 - Math.exp(-dt * 10));
    this.group.position.set(x, 0.16 + y, PATH_Z);
    this.group.rotation.y = this.yaw + this.spin;

    // squash on landing, plus personality lean/sway
    this.landSquash *= Math.exp(-dt * 9);
    const sq = this.landSquash * (this.calm ? 0.4 : 1) * hop.landSquash * 2;
    this.char.inner.scale.set(1 + sq * 0.5, 1 - sq, 1 + sq * 0.5).multiplyScalar(CHARACTER_SCALE);
    this.char.inner.rotation.x = moving ? hop.lean ?? 0 : 0;
    this.char.inner.rotation.z = hop.sway ? Math.sin(t * 2.2) * hop.sway : 0;

    this.shadow.position.set(x, 0.18, PATH_Z);
    const sh = 1 / (1 + y * 0.8);
    this.shadow.scale.setScalar(sh);
    this.shadow.material.opacity = sh;
  }

  /** World position of the gardener's head (for speech bubbles etc). */
  headPosition(out = new THREE.Vector3()) {
    return this.group.getWorldPosition(out).add(new THREE.Vector3(0, 1.2, 0));
  }
}
