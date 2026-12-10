// Tile picking: raycast the pointer against the grid floor and convert the hit to (step, row).
import * as THREE from 'three';
import { GRID } from '../config.js';

const ray = new THREE.Raycaster();
const local = new THREE.Vector3();

/** Returns { step, row, point } or null. `point` is in the island group's local space. */
export function pickTile(ndc, camera, gridMesh) {
  ray.setFromCamera(ndc, camera);
  const hit = ray.intersectObject(gridMesh, false)[0];
  if (!hit) return null;
  local.copy(hit.point);
  gridMesh.parent.worldToLocal(local);
  const x = local.x + (GRID.steps * GRID.tile) / 2;
  const zFromFront = GRID.zCenter + (GRID.rows * GRID.tile) / 2 - local.z;
  const step = Math.floor(x / GRID.tile);
  const row = Math.floor(zFromFront / GRID.tile);
  if (step < 0 || step >= GRID.steps || row < 0 || row >= GRID.rows) return null;
  return { step, row, point: local.clone() };
}

/** Point on the island's ground plane under the pointer (for butterflies to avoid). */
export function pickGround(ndc, camera, island) {
  ray.setFromCamera(ndc, camera);
  const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -island.position.y - GRID.y);
  const p = new THREE.Vector3();
  if (!ray.ray.intersectPlane(plane, p)) return null;
  return island.worldToLocal(p);
}
