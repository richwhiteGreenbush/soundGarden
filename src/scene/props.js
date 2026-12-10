// Tiny low-poly garden props for the gardeners, built from primitives.
// Units are the Kenney character's own (about 0.67 tall before we scale it up).
import * as THREE from 'three';
import { PALETTE, DARK } from '../config.js';
import { makeToon, makeNeon, mergeByMaterial } from './toon.js';

const OL = 0.008;

function part(geo, mat, x = 0, y = 0, z = 0, outline = true) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.userData.outline = outline;
  return m;
}

// Merge each prop into one mesh per material so props cost only a few draw calls.
function finish(group) {
  return mergeByMaterial(group, OL);
}

const builders = {
  wateringCan(glow) {
    const g = new THREE.Group();
    const body = makeToon('#4C8C8A');
    g.add(part(new THREE.CylinderGeometry(0.045, 0.05, 0.07, 10), body, 0, -0.02, 0.03));
    const spout = part(new THREE.CylinderGeometry(0.008, 0.012, 0.09, 6), body, 0, 0.0, 0.1);
    spout.rotation.x = 1.0;
    g.add(spout);
    g.add(part(new THREE.SphereGeometry(0.014, 8, 6), makeNeon(glow, { intensity: 0.9 }), 0, 0.03, 0.135, false));
    const handle = part(new THREE.TorusGeometry(0.03, 0.007, 6, 12, Math.PI), body, 0, 0.02, -0.01);
    handle.rotation.y = Math.PI / 2;
    g.add(handle);
    return { group: finish(g), bone: 'arm-right', offset: [-0.02, -0.11, 0.03] };
  },
  flowerCrown(glow) {
    const g = new THREE.Group();
    const ring = part(new THREE.TorusGeometry(0.16, 0.014, 6, 20), makeToon(DARK.stem));
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
    const petals = makeNeon(glow, { intensity: 0.8 });
    const centers = makeNeon(PALETTE.yellow, { intensity: 0.7 });
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      g.add(part(new THREE.IcosahedronGeometry(0.03, 0), i % 2 ? petals : centers, Math.cos(a) * 0.16, 0.01, Math.sin(a) * 0.16, false));
    }
    return { group: finish(g), bone: 'head', offset: [0, 0.3, 0.02] };
  },
  drumsticks() {
    const g = new THREE.Group();
    const wood = makeToon('#8A5A4A');
    const s = part(new THREE.CylinderGeometry(0.007, 0.009, 0.16, 6), wood, 0, 0, 0.05);
    s.rotation.x = 1.2;
    g.add(s);
    g.add(part(new THREE.SphereGeometry(0.014, 6, 4), wood, 0, 0.03, 0.12));
    return { group: finish(g), bone: 'arm-right', offset: [-0.02, -0.11, 0.02], mirror: 'arm-left' };
  },
  lantern(glow) {
    const g = new THREE.Group();
    const frame = makeToon('#3E3A66');
    g.add(part(new THREE.CylinderGeometry(0.04, 0.045, 0.012, 8), frame, 0, 0.045, 0));
    g.add(part(new THREE.CylinderGeometry(0.045, 0.04, 0.012, 8), frame, 0, -0.045, 0));
    g.add(part(new THREE.IcosahedronGeometry(0.036, 1), makeNeon(glow, { intensity: 1.6 }), 0, 0, 0, false));
    const handle = part(new THREE.TorusGeometry(0.025, 0.005, 4, 10, Math.PI), frame, 0, 0.05, 0);
    g.add(handle);
    return { group: finish(g), bone: 'arm-right', offset: [-0.02, -0.17, 0.03] };
  },
  mushroomHat(glow) {
    const g = new THREE.Group();
    const cap = part(new THREE.SphereGeometry(0.27, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2), makeNeon(glow, { intensity: 0.45 }));
    cap.scale.set(1, 0.85, 1);
    g.add(cap);
    const spot = makeToon('#F4EEFF', { emissive: '#F4EEFF', emissiveIntensity: 0.25 });
    const spots = [[0.1, 0.12, 0.08], [-0.12, 0.1, 0.05], [0.02, 0.16, -0.1], [-0.05, 0.08, 0.16], [0.15, 0.07, -0.08]];
    spots.forEach(([x, y, z]) => g.add(part(new THREE.SphereGeometry(0.03, 6, 4), spot, x, y, z, false)));
    return { group: finish(g), bone: 'head', offset: [0, 0.2, 0] };
  },
  guitar(glow) {
    const g = new THREE.Group();
    const leaf = makeNeon(glow, { intensity: 0.45 });
    const b1 = part(new THREE.SphereGeometry(0.07, 10, 6), leaf, 0, 0, 0);
    b1.scale.set(1, 1, 0.4);
    const b2 = part(new THREE.SphereGeometry(0.05, 10, 6), leaf, 0, 0.08, 0);
    b2.scale.set(1, 1, 0.4);
    const neck = part(new THREE.BoxGeometry(0.02, 0.18, 0.015), makeToon(DARK.wood), 0, 0.2, 0);
    g.add(b1, b2, neck);
    g.rotation.z = -0.9;
    return { group: finish(g), bone: 'torso', offset: [0.0, 0.07, 0.13] };
  },
  windChimes(glow) {
    const g = new THREE.Group();
    const wood = makeToon(DARK.wood);
    const bar = part(new THREE.BoxGeometry(0.1, 0.01, 0.01), wood, 0, 0, 0);
    g.add(bar);
    const tube = makeNeon(glow, { intensity: 0.9 });
    [-0.035, 0, 0.035].forEach((x, i) =>
      g.add(part(new THREE.CylinderGeometry(0.006, 0.006, 0.07 + i * 0.015, 6), tube, x, -0.05 - i * 0.008, 0, false))
    );
    return { group: finish(g), bone: 'arm-right', offset: [-0.02, -0.13, 0.04] };
  },
  radishBackpack() {
    const g = new THREE.Group();
    const radish = part(new THREE.SphereGeometry(0.1, 10, 8), makeNeon('#FF6FB0', { intensity: 0.4 }));
    radish.scale.set(1, 1.15, 0.8);
    g.add(radish);
    g.add(part(new THREE.ConeGeometry(0.02, 0.06, 5), makeToon('#E8DDF5'), 0, -0.13, 0));
    const leafMat = makeNeon(PALETTE.green, { intensity: 0.35 });
    [-0.4, 0, 0.4].forEach((a) => {
      const l = part(new THREE.ConeGeometry(0.03, 0.12, 4), leafMat, Math.sin(a) * 0.05, 0.15, 0);
      l.rotation.z = -a;
      g.add(l);
    });
    return { group: finish(g), bone: 'torso', offset: [0, 0.08, -0.17] };
  },
  butterflyNet(glow) {
    const g = new THREE.Group();
    const stick = part(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 6), makeToon(DARK.wood), 0, 0.12, 0);
    g.add(stick);
    const ring = part(new THREE.TorusGeometry(0.06, 0.006, 6, 14), makeNeon(glow, { intensity: 0.8 }), 0, 0.33, 0);
    g.add(ring);
    const net = new THREE.Mesh(
      new THREE.ConeGeometry(0.058, 0.1, 10, 1, true),
      new THREE.MeshBasicMaterial({ color: new THREE.Color('#E9E2FF'), transparent: true, opacity: 0.35, side: THREE.DoubleSide, depthWrite: false })
    );
    net.userData.outline = false;
    net.position.set(0, 0.33, -0.05);
    net.rotation.x = -Math.PI / 2;
    g.add(net);
    g.rotation.x = 0.5;
    return { group: finish(g), bone: 'arm-right', offset: [-0.02, -0.12, 0.03] };
  },
  seedFlag(glow) {
    const g = new THREE.Group();
    g.add(part(new THREE.CylinderGeometry(0.008, 0.008, 0.55, 6), makeToon(DARK.wood), 0, 0.27, 0));
    const puff = part(new THREE.IcosahedronGeometry(0.07, 1), makeNeon('#FFF6D8', { intensity: 0.7 }), 0, 0.58, 0);
    g.add(puff);
    g.add(part(new THREE.SphereGeometry(0.025, 6, 4), makeNeon(glow, { intensity: 1.0 }), 0, 0.58, 0, false));
    return { group: finish(g), bone: null, offset: [0.17, 0.25, -0.25] }; // on the wheelchair
  },
};

/** Build a prop and attach it to the character. `chair` is the wheelchair group, if any. */
export function attachProp(name, glow, characterRoot, chair) {
  const b = builders[name];
  if (!b) return null;
  const made = b(glow);
  const host = made.bone ? characterRoot.getObjectByName(made.bone) : chair;
  if (!host) return null;
  made.group.position.set(...made.offset);
  made.group.scale.multiplyScalar(1.35);
  host.add(made.group);
  if (made.mirror) {
    const other = characterRoot.getObjectByName(made.mirror);
    if (other) {
      const twin = b(glow).group;
      twin.position.set(-made.offset[0], made.offset[1], made.offset[2]);
      twin.scale.multiplyScalar(1.35);
      other.add(twin);
    }
  }
  return made.group;
}
