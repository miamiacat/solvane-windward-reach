// Analytic island terrain: coast, meadow, pine hills, amber dunes and snow peaks.
import { MeshBuilder } from './gl-renderer.js';
import { clamp, lerp, smoothstep, hexColor, mixColor, hashNoise } from './math3d.js';
import { LANDMARKS, QUESTS } from './world-data.js';

export const SEA_LEVEL = 0;
const flattenPoints = [];
let flattenReady = false;

function baseHeight(x, z) {
  let h = 6
    + Math.sin(x * 0.012) * Math.cos(z * 0.010) * 5
    + Math.sin(x * 0.031 + 1.7) * Math.sin(z * 0.027) * 2.2
    + Math.sin((x + z) * 0.006) * 3;
  // Northern snow range rises steeply, with a pass near x=12 for the summit route.
  const north = smoothstep(-150, -360, z);
  const pass = Math.exp(-Math.pow((x - 12) / 85, 2)) * 0.45;
  h += north * (34 + Math.sin(x * 0.02) * 7 + Math.cos(x * 0.045) * 4) * (1 - pass);
  h += Math.exp(-((x - 12) ** 2 + (z + 300) ** 2) / (2 * 70 * 70)) * 20; // Frostcrown peak
  h += Math.exp(-((x + 210) ** 2 + (z + 300) ** 2) / (2 * 90 * 90)) * 16;
  h += Math.exp(-((x - 230) ** 2 + (z + 290) ** 2) / (2 * 95 * 95)) * 15;
  // Western pine hills and the falls ravine.
  h += smoothstep(-130, -330, x) * 11;
  h -= Math.exp(-((x + 272) ** 2) / (2 * 26 * 26)) * smoothstep(90, 20, z) * 7;
  // Eastern amber dunes.
  const desert = smoothstep(130, 300, x) * smoothstep(-190, -60, z);
  h += desert * (Math.sin(x * 0.045 + z * 0.02) * 3.2 + 4);
  // Southern coast shelves into the Windward Sea.
  h = lerp(h, -7, smoothstep(215, 360, z));
  h += Math.exp(-((x + 65) ** 2 + (z - 228) ** 2) / (2 * 55 * 55)) * 9; // lighthouse bluff
  // Island rim falls away on every side.
  const rim = Math.max(Math.abs(x), Math.abs(z));
  h = lerp(h, -9, smoothstep(360, 420, rim));
  // Larkspur town terrace.
  h = lerp(h, 7.5, Math.exp(-(x * x + (z - 25) ** 2) / (2 * 95 * 95)) * 0.9);
  return h;
}

function prepareFlatten() {
  if (flattenReady) return;
  flattenReady = true;
  for (const lm of LANDMARKS) flattenPoints.push({ x: lm.x, z: lm.z, r: 30, h: baseHeight(lm.x, lm.z) });
  flattenPoints.push({ x: 0, z: 45, r: 55, h: 7.5 });
}

export function heightAt(x, z) {
  prepareFlatten();
  let h = baseHeight(x, z);
  for (const p of flattenPoints) {
    const d = Math.hypot(x - p.x, z - p.z);
    if (d < p.r * 1.7) h = lerp(p.h, h, smoothstep(p.r * 0.55, p.r * 1.7, d));
  }
  return h;
}

// The relay route: spawn -> each quest in order, drawn as a worn road on the terrain.
export const ROUTE = [{ x: 0, z: 58 }, QUESTS[0], { x: -155, z: 110 }, ...QUESTS.slice(1)]
  .map(p => ({ x: p.x, z: p.z }));
function distToRoute(x, z) {
  let best = 1e9;
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    best = Math.min(best, Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)));
  }
  return best;
}

const C = {
  deepSand: hexColor('#c9a86a'), sand: hexColor('#ecd9a0'), grass: hexColor('#4f9a52'),
  meadow: hexColor('#74b95c'), forestFloor: hexColor('#3d7a4a'), dune: hexColor('#dfa856'),
  duneShade: hexColor('#d69a4e'), rock: hexColor('#8d8578'), snow: hexColor('#f4f8fc'),
  road: hexColor('#d9c08d'), plaza: hexColor('#cbb490'), seabed: hexColor('#7fae9d'),
};
export function biomeColor(x, z, h) {
  const n = hashNoise(Math.floor(x / 9), Math.floor(z / 9)) * 0.14 - 0.07;
  let col;
  if (h < 0.4) col = mixColor(C.seabed, C.sand, smoothstep(-3, 0.4, h));
  else if (h < 2.2 && z > 150) col = C.sand;
  else {
    col = mixColor(C.grass, C.meadow, 0.5 + 0.5 * Math.sin(x * 0.02 + z * 0.013));
    col = mixColor(col, C.forestFloor, smoothstep(-120, -260, x) * 0.8);
    const desert = smoothstep(135, 260, x) * smoothstep(-200, -70, z);
    col = mixColor(col, mixColor(C.dune, C.duneShade, 0.5 + 0.5 * Math.sin(x * 0.05)), desert);
    col = mixColor(col, C.rock, smoothstep(20, 34, h));
    col = mixColor(col, C.snow, clamp(smoothstep(27, 40, h) + smoothstep(-205, -300, z) * smoothstep(11, 22, h), 0, 1));
  }
  const rd = distToRoute(x, z);
  if (h > 0.6) {
    col = mixColor(col, hexColor('#a8895a'), smoothstep(9.5, 7.5, rd) * 0.55);
    col = mixColor(col, C.road, smoothstep(7.5, 3.5, rd) * 0.92);
  }
  const plazaD = Math.hypot(x + 8, z - 24);
  col = mixColor(col, C.plaza, smoothstep(34, 20, plazaD) * 0.9);
  return [clamp(col[0] + n, 0, 1), clamp(col[1] + n, 0, 1), clamp(col[2] + n, 0, 1)];
}

export function buildTerrainMesh() {
  const size = 840, step = 6.5, half = size / 2;
  const b = new MeshBuilder();
  for (let gz = -half; gz < half; gz += step) {
    for (let gx = -half; gx < half; gx += step) {
      const p = (x, z) => [x, heightAt(x, z), z];
      const a = p(gx, gz), c1 = p(gx + step, gz), c2 = p(gx + step, gz + step), d = p(gx, gz + step);
      const colAt = (pt) => biomeColor(pt[0], pt[2], pt[1]);
      // Two triangles with per-vertex colours averaged per face for a faceted look.
      const avg = (u, v, w) => {
        const cu = colAt(u), cv = colAt(v), cw = colAt(w);
        return [(cu[0]+cv[0]+cw[0])/3, (cu[1]+cv[1]+cw[1])/3, (cu[2]+cv[2]+cw[2])/3];
      };
      b.tri(a, d, c2, avg(a, d, c2));
      b.tri(a, c2, c1, avg(a, c2, c1));
    }
  }
  return b;
}

export function buildSeaMesh(time) {
  const b = new MeshBuilder();
  const R = 1500, seg = 40;
  for (let i = 0; i < seg; i++) {
    const a1 = i / seg * Math.PI * 2, a2 = (i + 1) / seg * Math.PI * 2;
    b.tri([0, SEA_LEVEL, 0],
      [Math.cos(a2) * R, SEA_LEVEL, Math.sin(a2) * R],
      [Math.cos(a1) * R, SEA_LEVEL, Math.sin(a1) * R],
      mixColor(hexColor('#22779e'), hexColor('#3fa8c4'), 0.5 + 0.5 * Math.sin(time * 0.7 + i)), 0.86);
  }
  return b;
}
export function isDesert(x, z) { return x > 150 && z > -190; }
export function isForest(x, z) { return x < -140 && z > -210 && z < 190; }
export function isSnow(x, z, h) { return h > 26 || z < -250; }
