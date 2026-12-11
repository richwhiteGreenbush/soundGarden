// Hazel the Owl, the garden tutor. A small low-poly owl built from primitives, perched on a Kenney signpost
// at the front-left edge of the island. Blinks, tilts her head, ruffles her wings, and hops when she has a tip.
import * as THREE from 'three';
import { PALETTE, widenX } from '../config.js';
import { makeToon, makeNeon, addOutline, mergeByMaterial } from './toon.js';
import { loadGLB, natureURL, extractParts, normalizeParts } from './assets.js';
import { groundY } from './island.js';

const PERCH = new THREE.Vector3(widenX(-8.9), 0, 5.7);

export class Hazel {
  constructor(parent) {
    this.group = new THREE.Group();
    this.group.name = 'hazel';
    parent.add(this.group);
    this.owl = new THREE.Group();
    this.hop = 0;
    this.flap = 0;
    this.talking = false;
    this.nextBlink = 2;
    this.blink = 0;
    this.nextRuffle = 6;
    this.ruffle = 0;
    this.visible = true;
  }

  async init() {
    // Signpost perch
    const parts = extractParts((await loadGLB(natureURL('sign'))).scene);
    normalizeParts(parts, 1.5, 1.2);
    const post = new THREE.Group();
    for (const p of parts) {
      const color = p.materialName === 'woodDark' ? '#4E3A5E' : p.materialName === 'wood' ? '#6A4A63' : '#B9B0D8';
      const m = new THREE.Mesh(p.geometry, makeToon(color));
      post.add(m);
      addOutline(m, 0.03);
    }
    this.group.position.set(PERCH.x, groundY(PERCH.x, PERCH.z), PERCH.z);
    this.group.rotation.y = 0.35; // turned toward the camera and the grid
    this.group.add(post);

    this.buildOwl();
    this.owl.position.set(0, 1.5, 0.02);
    this.group.add(this.owl);
  }

  buildOwl() {
    const feather = makeToon('#8A6A72', { rim: { color: PALETTE.blue, power: 2.2, strength: 0.6 } });
    const featherDark = makeToon('#6A4E5E', { rim: { color: PALETTE.blue, power: 2.2, strength: 0.4 } });
    const cream = makeToon('#EADBC8');
    const white = makeToon('#FFFFFF');
    const pupil = makeToon('#1B1638');
    const beakMat = makeNeon(PALETTE.orange, { intensity: 0.35 });
    const glassesMat = makeToon('#3B2F66');
    const add = (parent, geo, mat, pos, scale, ol = true) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(...pos);
      if (scale) m.scale.set(...scale);
      m.userData.outline = ol;
      parent.add(m);
      return m;
    };

    // body
    this.body = new THREE.Group();
    this.owl.add(this.body);
    add(this.body, new THREE.IcosahedronGeometry(0.34, 2), feather, [0, 0.3, 0], [1, 1.12, 0.9]);
    add(this.body, new THREE.IcosahedronGeometry(0.24, 2), cream, [0, 0.26, 0.13], [1, 1.1, 0.6], false);
    // teal scarf, like Hazel on inventoriumlabs.com
    const scarf = makeToon('#12B3C2', { rim: { color: PALETTE.cyan, power: 2.4, strength: 0.4 } });
    const wrap = add(this.body, new THREE.TorusGeometry(0.25, 0.07, 8, 20), scarf, [0, 0.6, 0.01], [1, 1, 0.85]);
    wrap.rotation.x = Math.PI / 2;
    const tail = add(this.body, new THREE.BoxGeometry(0.11, 0.26, 0.05), scarf, [0.12, 0.45, 0.24]);
    tail.rotation.z = 0.25;
    // feet
    add(this.body, new THREE.SphereGeometry(0.06, 8, 6), beakMat, [-0.1, 0.0, 0.12], [1, 0.5, 1.3]);
    add(this.body, new THREE.SphereGeometry(0.06, 8, 6), beakMat, [0.1, 0.0, 0.12], [1, 0.5, 1.3]);

    // wings (pivot at the shoulder)
    this.wings = [-1, 1].map((side) => {
      const pivot = new THREE.Group();
      pivot.position.set(side * 0.3, 0.45, -0.02);
      this.body.add(pivot);
      add(pivot, new THREE.IcosahedronGeometry(0.2, 1), featherDark, [side * 0.02, -0.14, 0], [0.4, 1.1, 0.85]);
      return pivot;
    });

    // head
    this.head = new THREE.Group();
    this.head.position.set(0, 0.66, 0);
    this.owl.add(this.head);
    add(this.head, new THREE.IcosahedronGeometry(0.3, 2), feather, [0, 0.1, 0], [1.12, 0.95, 0.95]);
    add(this.head, new THREE.CircleGeometry(0.25, 20), cream, [0, 0.09, 0.275], [1.15, 0.92, 1], false);
    // ear tufts
    [-1, 1].forEach((s) => {
      const tuft = add(this.head, new THREE.ConeGeometry(0.07, 0.2, 5), featherDark, [s * 0.2, 0.36, -0.02]);
      tuft.rotation.z = -s * 0.45;
    });
    // eyes + lids
    this.lids = [];
    [-1, 1].forEach((s) => {
      add(this.head, new THREE.SphereGeometry(0.095, 14, 10), white, [s * 0.11, 0.12, 0.25], [1, 1, 0.5]);
      add(this.head, new THREE.SphereGeometry(0.05, 10, 8), pupil, [s * 0.1, 0.12, 0.29], [1, 1, 0.5], false);
      add(this.head, new THREE.SphereGeometry(0.017, 6, 4), white, [s * 0.085, 0.145, 0.315], null, false);
      const lid = add(this.head, new THREE.SphereGeometry(0.1, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), feather, [s * 0.11, 0.12, 0.25], [1.02, 1, 0.55], false);
      lid.scale.y = 0.01;
      lid.userData.keep = true; // animated, so not merged
      this.lids.push(lid);
      // little round glasses (Hazel is a tutor, after all)
      const rim = add(this.head, new THREE.TorusGeometry(0.105, 0.012, 6, 20), glassesMat, [s * 0.11, 0.12, 0.3], null, false);
      rim.rotation.y = 0;
    });
    add(this.head, new THREE.BoxGeometry(0.04, 0.012, 0.012), glassesMat, [0, 0.13, 0.31], null, false);
    // beak
    const beak = add(this.head, new THREE.ConeGeometry(0.045, 0.11, 4), beakMat, [0, 0.03, 0.31]);
    beak.rotation.x = Math.PI * 0.6;

    // merge each moving part into one mesh per material (saves ~30 draw calls)
    mergeByMaterial(this.body, 0.014);
    mergeByMaterial(this.head, 0.014);
    this.wings.forEach((w) => mergeByMaterial(w, 0.014));
  }

  /** A small hop and wing flap, used when a new tip pops up. */
  attention() {
    this.hop = 1;
    this.flap = 1;
  }

  update(dt, t) {
    if (!this.head) return;
    // breathing + head tilts
    this.body.scale.y = 1 + Math.sin(t * 1.8) * 0.02;
    const talk = this.talking ? Math.sin(t * 9) * 0.04 : 0;
    this.head.rotation.z = Math.sin(t * 0.7) * 0.12 + (this.talking ? Math.sin(t * 2.3) * 0.08 : 0);
    this.head.rotation.y = Math.sin(t * 0.43) * 0.3;
    this.head.position.y = 0.66 + talk;

    // blink
    this.nextBlink -= dt;
    if (this.nextBlink <= 0) {
      this.blink = 1;
      this.nextBlink = 2.5 + Math.random() * 3;
    }
    this.blink = Math.max(0, this.blink - dt * 7);
    const lid = Math.sin(this.blink * Math.PI);
    this.lids.forEach((l) => {
      l.scale.y = Math.max(0.01, lid);
      l.visible = lid > 0.03;
    });

    // wing ruffle now and then; full flap on attention
    this.nextRuffle -= dt;
    if (this.nextRuffle <= 0) {
      this.ruffle = 1;
      this.nextRuffle = 5 + Math.random() * 6;
    }
    this.ruffle = Math.max(0, this.ruffle - dt * 2.5);
    this.flap = Math.max(0, this.flap - dt * 1.4);
    const wingA = Math.sin(this.ruffle * Math.PI * 3) * 0.25 * this.ruffle + Math.abs(Math.sin(this.flap * Math.PI * 4)) * 1.1 * this.flap;
    this.wings[0].rotation.z = -wingA;
    this.wings[1].rotation.z = wingA;

    // hop
    this.hop = Math.max(0, this.hop - dt * 2.2);
    this.owl.position.y = 1.5 + Math.sin(this.hop * Math.PI) * 0.35;
  }

  /** World position just above Hazel's head, for anchoring the speech bubble. */
  bubbleAnchor(out = new THREE.Vector3()) {
    return this.head.getWorldPosition(out).add(new THREE.Vector3(0.2, 0.55, 0));
  }
}
