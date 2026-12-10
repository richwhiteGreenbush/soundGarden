// The glowing grid floor: dark tiles, thin soft-neon lines, a light-up "dance floor" column on the beat,
// hover / keyboard-cursor highlights, and note labels for each row.
import * as THREE from 'three';
import { GRID, PALETTE, tileCenter } from '../config.js';

import { ROW_COLORS, ROW_SHAPES } from '../config.js';
export { ROW_COLORS, ROW_SHAPES };

export function buildGridFloor() {
  const w = GRID.steps * GRID.tile, d = GRID.rows * GRID.tile;
  const geo = new THREE.PlaneGeometry(w, d);
  geo.rotateX(-Math.PI / 2);
  const uniforms = {
    uTime: { value: 0 },
    uActiveCol: { value: -1 },
    uBeat: { value: 0 },
    uFlash: { value: 1 }, // 0 in calm mode
    uNight: { value: 0 },
    uHover: { value: new THREE.Vector2(-10, -10) },
    uHoverOk: { value: 1 },
    uCursor: { value: new THREE.Vector2(-10, -10) },
    uPicked: { value: new THREE.Vector2(-10, -10) },
    uLine: { value: new THREE.Color(PALETTE.blue) },
    uBase: { value: new THREE.Color('#141A36') },
    uRowColors: { value: ROW_COLORS.map((c) => new THREE.Color(c)) },
  };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uTime, uActiveCol, uBeat, uFlash, uNight, uHoverOk;
      uniform vec2 uHover, uCursor, uPicked;
      uniform vec3 uLine, uBase;
      uniform vec3 uRowColors[8];
      varying vec2 vUv;
      bool isCell(vec2 cell, vec2 target) { return all(lessThan(abs(cell - target), vec2(0.5))); }
      void main() {
        vec2 g = vec2(vUv.x * ${GRID.steps}.0, vUv.y * ${GRID.rows}.0);
        vec2 cell = floor(g);
        vec2 f = fract(g);
        vec2 dd = min(f, 1.0 - f);
        float edge = min(dd.x, dd.y);
        vec3 rowC = uRowColors[int(clamp(cell.y, 0.0, 7.0))];

        // tiles: subtle checker + a whisper of the row color
        float checker = mod(cell.x + cell.y, 2.0);
        vec3 col = uBase * (1.0 + checker * 0.14) + rowC * 0.03;
        // every 4 steps (one beat of 8th notes... a bar marker) gets a slightly lighter tile
        if (mod(cell.x, 4.0) < 0.5) col += uLine * 0.012;

        // active column: light-up dance floor
        float activeCol = isCell(vec2(cell.x, 0.0), vec2(uActiveCol, 0.0)) ? 1.0 : 0.0;
        col += mix(uLine, rowC, 0.4) * activeCol * (0.06 + 0.22 * uBeat * uFlash);

        // thin neon lines; bar lines (every 4 columns) a touch thicker
        float barLine = (mod(cell.x, 4.0) < 0.5 && f.x < 0.5) ? 1.0 : 0.0;
        float w = 0.018 + barLine * 0.012;
        float line = 1.0 - smoothstep(w, w + 0.03, edge);
        float lineI = 0.45 + 0.2 * uNight + activeCol * (0.35 + 1.4 * uBeat * uFlash);
        vec3 lc = mix(uLine, rowC, 0.3) * lineI;
        col = mix(col, lc, line);

        // hover (mouse) and cursor (keyboard)
        float pulse = 0.5 + 0.5 * sin(uTime * 6.0);
        if (isCell(cell, uHover)) {
          vec3 hc = mix(vec3(1.0, 0.35, 0.45), rowC, uHoverOk);
          col += hc * (0.18 + 0.1 * pulse);
        }
        if (isCell(cell, uCursor)) {
          float ring = 1.0 - smoothstep(0.06, 0.1, edge);
          col = mix(col, vec3(1.0, 0.95, 0.75) * (1.2 + 0.4 * pulse), ring);
        }
        if (isCell(cell, uPicked)) {
          float ring = 1.0 - smoothstep(0.08, 0.13, edge);
          col = mix(col, vec3(${hexVec(PALETTE.yellow)}) * (1.4 + 0.6 * pulse), ring);
        }
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(0, GRID.y + 0.004, GRID.zCenter);
  mesh.name = 'gridFloor';

  const labels = buildRowLabels();
  return { mesh, uniforms, labels };
}

function hexVec(hex) {
  const c = new THREE.Color(hex);
  return `${c.r.toFixed(3)}, ${c.g.toFixed(3)}, ${c.b.toFixed(3)}`;
}

// Note name + shape for each row, painted on one flat strip beside the grid (a single draw call).
// The text is stretched tall on the canvas so it reads normally from the tilted camera.
function buildRowLabels() {
  const ROW_PX = 128;
  const canvas = document.createElement('canvas');
  canvas.width = 192;
  canvas.height = ROW_PX * GRID.rows;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const w = 1.5;
  const geo = new THREE.PlaneGeometry(w, GRID.rows * GRID.tile).rotateX(-Math.PI / 2);
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  const mesh = new THREE.Mesh(geo, mat);
  const left = tileCenter(0, 0).x - GRID.tile / 2;
  mesh.position.set(left - w / 2 - 0.2, GRID.y + 0.03, GRID.zCenter);
  mesh.renderOrder = 2;
  mesh.name = 'rowLabels';
  return {
    group: mesh,
    setNames(names) {
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let r = 0; r < GRID.rows; r++) {
        const cy = (GRID.rows - 1 - r + 0.5) * ROW_PX;
        ctx.save();
        ctx.translate(canvas.width / 2, cy);
        ctx.scale(1, 1.75);
        ctx.font = 'bold 50px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 10;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = PALETTE.outline;
        const text = `${ROW_SHAPES[r]} ${names[r]}`;
        ctx.strokeText(text, 0, 2);
        ctx.fillStyle = ROW_COLORS[r];
        ctx.fillText(text, 0, 2);
        ctx.restore();
      }
      tex.needsUpdate = true;
    },
  };
}
