// Build a restyled Kenney Mini Character: toon material, navy outline, neon rim glow, prop, optional wheelchair.
import * as THREE from 'three';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';
import { PALETTE } from '../config.js';
import { loadGLB, characterURL } from './assets.js';
import { makeToon, addOutline } from './toon.js';
import { attachProp } from './props.js';

export const CHARACTER_SCALE = 1.55;

function toonify(root, glow, tint = null) {
  const meshes = [];
  root.traverse((o) => {
    if (o.isMesh) meshes.push(o);
  });
  for (const m of meshes) {
    const src = m.material;
    m.material = makeToon(tint ?? '#ffffff', {
      map: src.map ?? null,
      rim: { color: glow, power: 2.6, strength: 0.45 },
    });
    m.frustumCulled = false;
    addOutline(m, 0.016);
  }
}

/**
 * Returns { holder, root, mixer, actions, play(name, opts), def, chair }.
 * holder is what you position; root is the animated character inside it.
 */
export async function buildCharacter(def) {
  const [gltf, chairGltf] = await Promise.all([
    loadGLB(characterURL(def.model)),
    def.wheelchair ? loadGLB(characterURL('wheelchair')) : null,
  ]);
  const root = cloneSkinned(gltf.scene);
  toonify(root, def.glow);
  const holder = new THREE.Group();
  holder.name = `gardener:${def.id}`;
  const inner = new THREE.Group(); // squash/stretch and lean happen here
  inner.add(root);
  holder.add(inner);
  inner.scale.setScalar(CHARACTER_SCALE);

  let chair = null;
  if (chairGltf) {
    chair = chairGltf.scene.clone(true);
    toonify(chair, def.glow, PALETTE.yellow);
    inner.add(chair);
  }
  attachProp(def.prop, def.glow, root, chair);

  const mixer = new THREE.AnimationMixer(root);
  const actions = {};
  for (const clip of gltf.animations) actions[clip.name] = mixer.clipAction(clip);
  let current = null;

  function play(name, { fade = 0.2, once = false, timeScale = 1 } = {}) {
    const a = actions[name];
    if (!a) return null;
    a.timeScale = timeScale;
    if (current === a && !once) return a;
    a.reset();
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    a.play();
    if (current && current !== a) current.crossFadeTo(a, fade, false);
    current = a;
    return a;
  }

  return {
    def,
    holder,
    inner,
    root,
    chair,
    mixer,
    actions,
    play,
    get current() {
      return current;
    },
    // animation names for the three states (waiting, moving, cheering)
    clips: def.wheelchair
      ? { idle: 'wheelchair-sit', move: 'wheelchair-move-forward', cheer: 'wheelchair-look-left' }
      : { idle: 'idle', move: 'walk', cheer: 'emote-yes' },
  };
}
