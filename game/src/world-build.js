// Builds Solvane's static world: town, landmarks, forests, dunes and roadside detail.
import { MeshBuilder } from './gl-renderer.js';
import { heightAt, ROUTE, isDesert, isForest } from './terrain.js';
import { LANDMARKS } from './world-data.js';
import { seededRandom, clamp } from './math3d.js';

const rng = seededRandom(20261226);
const pick = (arr) => arr[Math.floor(rng() * arr.length)];
export const colliders = [];
export const lampPositions = [];

function nearRoute(x, z, d) {
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], b = ROUTE[i + 1];
    const dx = b.x - a.x, dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz), 0, 1);
    if (Math.hypot(x - (a.x + dx * t), z - (a.z + dz * t)) < d) return true;
  }
  return false;
}
function nearLandmark(x, z, d) { return LANDMARKS.some(l => Math.hypot(x - l.x, z - l.z) < d); }

function pine(b, x, z, s, snow = false) {
  const y = heightAt(x, z);
  b.cylinder(x, y - 0.3, z, 0.32 * s, 0.45 * s, 2.4 * s, '#6b4a2f', 6);
  const greens = snow ? ['#3d7a5c', '#4c8a68', '#5d9a76'] : ['#2e6b45', '#35794e', '#41875a'];
  b.cone(x, y + 1.6 * s, z, 2.5 * s, 4.6 * s, greens[0], 7);
  b.cone(x, y + 3.9 * s, z, 1.9 * s, 4.0 * s, greens[1], 7);
  b.cone(x, y + 6.0 * s, z, 1.25 * s, 3.4 * s, snow ? '#eef6fb' : greens[2], 7);
  b.disc(x, y + 0.06, z, 2.6 * s, '#1d3a28', 0.22);
}
function oak(b, x, z, s) {
  const y = heightAt(x, z);
  b.cylinder(x, y - 0.3, z, 0.4 * s, 0.6 * s, 3.0 * s, '#7a5636', 6);
  const cols = ['#5da24e', '#6fb457', '#86c45e', '#4f9a55'];
  b.sphere(x, y + 4.6 * s, z, 2.7 * s, pick(cols), 8, 0.88);
  b.sphere(x + 1.7 * s, y + 3.8 * s, z + 0.6 * s, 1.8 * s, pick(cols), 7, 0.9);
  b.sphere(x - 1.6 * s, y + 4.0 * s, z - 0.7 * s, 1.6 * s, pick(cols), 7, 0.9);
  b.disc(x, y + 0.06, z, 3.0 * s, '#2c5527', 0.2);
}
function palm(b, x, z, s) {
  const y = heightAt(x, z), lean = (rng() - 0.5) * 0.35;
  for (let i = 0; i < 6; i++)
    b.cylinder(x + lean * i * i * 0.14 * s, y + i * 1.05 * s, z, 0.3 * s, 0.4 * s, 1.25 * s, '#9a7a4e', 6);
  const tx = x + lean * 3.5 * s, ty = y + 6.5 * s;
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2, dx = Math.cos(a), dz = Math.sin(a);
    b.quad([tx, ty, z], [tx + dx * 1.6 * s - dz * 0.4 * s, ty + 0.75 * s, z + dz * 1.6 * s + dx * 0.4 * s],
           [tx + dx * 3.6 * s, ty - 0.9 * s, z + dz * 3.6 * s],
           [tx + dx * 1.6 * s + dz * 0.4 * s, ty + 0.75 * s, z + dz * 1.6 * s - dx * 0.4 * s], '#4da35e');
  }
  b.sphere(tx, ty, z, 0.55 * s, '#7a5a34', 6);
  b.disc(x, y + 0.06, z, 2.2 * s, '#8a6a42', 0.2);
}
function cactus(b, x, z, s) {
  const y = heightAt(x, z);
  b.cylinder(x, y, z, 0.55 * s, 0.65 * s, 3.6 * s, '#4e9464', 7);
  b.sphere(x, y + 3.6 * s, z, 0.55 * s, '#57a56e', 7, 0.8);
  b.cylinder(x + 1.0 * s, y + 1.7 * s, z, 0.34 * s, 0.38 * s, 1.5 * s, '#4e9464', 6);
  b.box(x + 0.55 * s, y + 1.7 * s, z, 1.1 * s, 0.55 * s, 0.6 * s, '#4e9464');
  b.sphere(x, y + 4.25 * s, z, 0.3 * s, '#ff8fab', 6);
}
function rock(b, x, z, s, color = '#8d8578') {
  const y = heightAt(x, z);
  b.cone(x, y - 0.4 * s, z, 1.6 * s, 2.2 * s, color, 6);
  b.cone(x + 1.1 * s, y - 0.3 * s, z + 0.5 * s, 1.0 * s, 1.4 * s, color, 5);
}
function house(b, x, z, rot, wall, roofCol) {
  const y = heightAt(x, z), w = 7 + rng() * 3, d = 6 + rng() * 2.5, h = 4.2 + rng() * 1.6;
  b.disc(x, y + 0.05, z, Math.max(w, d) * 0.72, '#33512e', 0.18);
  b.box(x, y - 0.4, z, w, h + 0.4, d, wall, rot);
  b.gableRoof(x, y + h, z, w + 1.2, 2.6, d + 1.2, roofCol, rot);
  const c = Math.cos(rot), s = Math.sin(rot);
  const local = (lx, ly, lz) => [x + lx * c + lz * s, y + ly, z - lx * s + lz * c];
  const door = local(0, 0, d / 2 + 0.06);
  b.box(door[0], y, door[2], 1.3, 2.6, 0.18, '#6b4a2f', rot);
  for (const lx of [-w / 4 - 0.6, w / 4 + 0.6]) {
    const win = local(lx, 0, d / 2 + 0.06);
    b.box(win[0], y + 2.1, win[2], 1.15, 1.15, 0.16, '#ffd98a', rot);
    const win2 = local(lx, 0, -d / 2 - 0.06);
    b.box(win2[0], y + 2.1, win2[2], 1.15, 1.15, 0.16, '#ffe9b0', rot);
  }
  const chim = local(w / 3, 0, 0);
  b.box(chim[0], y + h + 1.2, chim[2], 0.9, 2.0, 0.9, '#9c6b52', rot);
  colliders.push({ x, z, r: Math.max(w, d) * 0.58 });
}
function lamp(b, x, z) {
  const y = heightAt(x, z);
  b.cylinder(x, y, z, 0.14, 0.2, 3.6, '#4a3b2c', 6);
  b.sphere(x, y + 3.9, z, 0.42, '#ffdf9e', 7);
  b.cone(x, y + 4.25, z, 0.7, 0.7, '#37505e', 6);
  lampPositions.push([x, y + 3.9, z]);
}
function relayPylon(b, x, z, color) {
  const y = heightAt(x, z);
  b.cylinder(x, y - 0.3, z, 1.5, 2.0, 1.0, '#7d7466', 8);
  b.box(x, y + 0.6, z, 1.1, 3.4, 1.1, '#8a7f6e');
  b.box(x, y + 3.9, z, 1.7, 0.5, 1.7, '#6e6355');
  b.disc(x, y + 0.07, z, 3.4, color, 0.25);
}

function buildTown(b) {
  const walls = ['#fdf3e0', '#fbe8d3', '#e8f2e4', '#fdeeda', '#e6eef7', '#f7e8ee'];
  const roofs = ['#c95d3f', '#3f7d8c', '#7a4a7e', '#d98a44', '#4a7a5c', '#b04a5a'];
  const spots = [];
  for (let ring = 0; ring < 3; ring++) {
    const R = 46 + ring * 26, count = 9 + ring * 4;
    for (let i = 0; i < count; i++) {
      const a = i / count * Math.PI * 2 + ring * 0.35;
      const x = -8 + Math.cos(a) * R * (0.9 + rng() * 0.2);
      const z = 24 + Math.sin(a) * R * 0.82;
      if (nearRoute(x, z, 13) || Math.hypot(x, z - 58) < 18) continue;
      spots.push([x, z, -a + Math.PI / 2]);
    }
  }
  for (const [x, z, rot] of spots) house(b, x, z, rot + (rng() - 0.5) * 0.3, pick(walls), pick(roofs));
  // Market stalls around the plaza fountain.
  const stallCols = ['#e06d53', '#3f9db8', '#f2b544', '#7a5fa8', '#4da35e', '#e88bb0'];
  for (let i = 0; i < 8; i++) {
    const a = i / 8 * Math.PI * 2 + 0.2;
    const x = -8 + Math.cos(a) * 17, z = 24 + Math.sin(a) * 15;
    const y = heightAt(x, z);
    b.box(x, y, z, 4.6, 1.5, 2.6, '#a87c50', -a);
    b.box(x, y + 1.5, z, 4.2, 0.5, 2.2, pick(stallCols), -a);
    for (const [ox, oz] of [[-2, -1.2], [2, -1.2], [-2, 1.2], [2, 1.2]]) {
      const c = Math.cos(-a), s = Math.sin(-a);
      b.cylinder(x + ox * c + oz * s, y, z - ox * s + oz * c, 0.12, 0.12, 3.4, '#6b4a2f', 5);
    }
    b.gableRoof(x, y + 3.3, z, 5.6, 1.3, 3.6, stallCols[i % stallCols.length], -a);
    for (let k = 0; k < 5; k++) b.sphere(x + (rng() - 0.5) * 3.4, y + 2.25, z + (rng() - 0.5) * 1.4, 0.34, pick(['#ff9e57', '#ffd166', '#ef6f6c', '#9bd15e']), 6);
    colliders.push({ x, z, r: 3 });
  }
  // Fountain with a crystal spire at the plaza heart.
  const fy = heightAt(-8, 24);
  b.cylinder(-8, fy, 24, 5.2, 5.8, 1.1, '#9db8c4', 14);
  b.cylinder(-8, fy + 0.85, 24, 4.7, 4.7, 0.25, '#57c4d8', 14);
  b.cylinder(-8, fy + 0.8, 24, 0.7, 1.1, 3.4, '#8aa5b5', 8);
  b.cone(-8, fy + 4.1, 24, 1.0, 3.2, '#7fe3f0', 6);
  colliders.push({ x: -8, z: 24, r: 6 });
  // Bunting poles with pennant flags across the plaza.
  for (let i = 0; i < 6; i++) {
    const a = i / 6 * Math.PI * 2;
    const x = -8 + Math.cos(a) * 26, z = 24 + Math.sin(a) * 23, y = heightAt(x, z);
    b.cylinder(x, y, z, 0.13, 0.17, 6.4, '#6b4a2f', 5);
    b.tri([x, y + 6.4, z], [x, y + 5.4, z], [x + Math.cos(a + 1.2) * 2.2, y + 5.9, z + Math.sin(a + 1.2) * 2.2], stallCols[i]);
  }
}

function buildLandmark(b, lm) {
  const { x, z, kind, color } = lm;
  const y = heightAt(x, z);
  b.disc(x, y + 0.06, z, 13, '#2e4a2e', 0.16);
  if (kind === 'lighthouse') {
    for (let i = 0; i < 6; i++)
      b.cylinder(x, y + i * 3.4, z, 3.1 - i * 0.22, 3.35 - i * 0.22, 3.45, i % 2 ? '#e4572e' : '#fdf6ec', 12);
    b.cylinder(x, y + 20.4, z, 2.6, 2.6, 0.7, '#37505e', 12);
    b.cylinder(x, y + 21.1, z, 1.7, 1.7, 2.6, '#ffe9a8', 10);
    b.cone(x, y + 23.7, z, 2.3, 2.6, '#c94f38', 10);
    b.sphere(x, y + 26.6, z, 0.5, '#f4c95d', 7);
    b.box(x, y, z + 3.2, 1.6, 3.2, 0.4, '#5a4030');
    house(b, x + 11, z + 4, 0.4, '#fdf3e0', '#3f7d8c');
    for (let i = 0; i < 5; i++) rock(b, x - 12 + i * 6, z + 13 + (i % 2) * 4, 0.9 + (i % 3) * 0.4, '#7d7466');
    colliders.push({ x, z, r: 4.2 });
  } else if (kind === 'bridge') {
    const len = 64, segs = 12;
    for (let i = 0; i < segs; i++) {
      const t = i / (segs - 1), bx = x - len / 2 + t * len;
      const by = y + 2.2 + Math.sin(t * Math.PI) * 3.4;
      b.box(bx, by, z, len / segs + 0.4, 0.8, 8.5, '#b57c4c');
      for (const side of [-3.9, 3.9]) {
        b.box(bx, by + 1.5, z + side, len / segs + 0.3, 0.35, 0.35, '#8a5f38');
        b.cylinder(bx, by + 0.7, z + side, 0.16, 0.16, 1.6, '#6b4a2f', 5);
      }
    }
    for (const px of [-22, 0, 22]) b.box(x + px, heightAt(x + px, z) - 2, z, 4.5, 9, 6.5, '#8d8578');
    for (const ex of [-len / 2, len / 2]) for (const side of [-4.6, 4.6]) lamp(b, x + ex, z + side);
  } else if (kind === 'market') {
    // stalls + fountain are built with the town; add a welcome arch on the south road
    for (const side of [-5.5, 5.5]) {
      b.box(x + side, heightAt(x + side, z + 34), z + 34, 1.1, 8.5, 1.1, '#8a5f38');
    }
    b.box(x, heightAt(x, z + 34) + 8.2, z + 34, 13.5, 1.1, 1.3, '#a87c50');
    b.tri([x - 3.4, heightAt(x, z + 34) + 8.2, z + 34.7], [x - 3.4, heightAt(x, z + 34) + 6.4, z + 34.7],
          [x - 0.6, heightAt(x, z + 34) + 7.3, z + 34.7], '#e06d53');
    b.tri([x + 3.4, heightAt(x, z + 34) + 8.2, z + 34.7], [x + 0.6, heightAt(x, z + 34) + 7.3, z + 34.7],
          [x + 3.4, heightAt(x, z + 34) + 6.4, z + 34.7], '#3f9db8');
  } else if (kind === 'windmill') {
    b.cylinder(x, y - 0.5, z, 3.4, 5.0, 15, '#e8dcc4', 11);
    b.cylinder(x, y + 6.5, z, 4.15, 4.45, 1.0, '#c9b48c', 11);
    b.cone(x, y + 14.5, z, 4.4, 4.6, '#7a4a7e', 11);
    b.box(x, y, z + 4.7, 1.7, 3.4, 0.4, '#5a4030');
    b.box(x, y + 9.5, z + 3.95, 1.3, 1.6, 0.3, '#ffd98a');
    b.box(x, y + 12.25, z + 2.2, 0.65, 0.65, 4.6, '#6b4a2f');
    b.box(x + 4.0, y + 5.5, z, 0.3, 1.4, 1.2, '#ffd98a');
    for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) // orchard rows
      oak(b, x - 26 + i * 11, z + 18 + r * 12, 0.75);
    colliders.push({ x, z, r: 5.4 });
  } else if (kind === 'falls') {
    for (let i = 0; i < 9; i++) {
      const rx = x - 14 + i * 3.6, rz = z - 9 - Math.abs(i - 4) * 1.2;
      b.cone(rx, heightAt(rx, rz) - 1, rz, 4.6, 17 - Math.abs(i - 4) * 1.6, i % 2 ? '#7d7466' : '#8d8578', 6);
    }
    b.disc(x, y + 0.35, z + 9, 13, '#57c4d8', 0.75, 18); // plunge pool
    b.disc(x, y + 0.5, z + 9, 8, '#a8e6f0', 0.6, 16);
    for (let i = 0; i < 6; i++) b.sphere(x - 8 + i * 3.2, y + 1.6, z + 5.5, 1.7, '#ffffff', 7, 0.55, 0.4);
    const rainbow = ['#ef6f6c', '#f2a541', '#ffd166', '#7cc47f', '#4ea8de', '#7a5fa8'];
    rainbow.forEach((col, band) => {
      for (let i = 0; i <= 10; i++) {
        const a = i / 10 * Math.PI, R = 17 - band * 1.05;
        b.box(x + Math.cos(a) * R, y + 3 + Math.sin(a) * R * 0.72, z + 8, 2.6, 1.0, 0.5, col);
      }
    });
    colliders.push({ x, z: z - 9, r: 12 });
  } else if (kind === 'shrine') {
    for (const side of [-4.6, 4.6]) b.cylinder(x + side, y, z + 7, 0.55, 0.7, 9.5, '#a8433a', 8);
    b.box(x, y + 9.2, z + 7, 13.5, 1.0, 1.2, '#c94f38');
    b.box(x, y + 7.4, z + 7, 11.5, 0.8, 1.0, '#a8433a');
    b.box(x, y, z - 4, 11, 5.6, 8, '#f3e9d2');
    b.gableRoof(x, y + 5.6, z - 4, 13, 3.6, 10, '#37505e');
    b.box(x, y, z + 0.15, 2.4, 3.6, 0.35, '#5a4030');
    for (let i = 0; i < 5; i++) b.box(x, y - 0.2 - i * 0.05, z + 12 - i * 1.6, 7 - i * 0.4, 0.5, 1.7, '#9c9484');
    for (const [lx, lz] of [[-7, 10], [7, 10], [-7, -1], [7, -1]]) {
      const ly = heightAt(x + lx, z + lz);
      b.cylinder(x + lx, ly, z + lz, 0.35, 0.5, 2.4, '#8d8578', 6);
      b.box(x + lx, ly + 2.4, z + lz, 1.15, 1.15, 1.15, '#ffdf9e');
      b.roof(x + lx, ly + 3.55, z + lz, 1.8, 0.9, 1.8, '#6e6355');
      lampPositions.push([x + lx, ly + 3, z + lz]);
    }
    for (let i = 0; i < 4; i++) b.sphere(x - 4.5 + i * 3, y + 6.6, z + 7, 0.62, '#d9a441', 7, 1.15);
    pine(b, x - 13, z - 6, 1.7); pine(b, x + 13, z - 8, 1.5);
    colliders.push({ x, z: z - 4, r: 6.5 });
  } else if (kind === 'arch') {
    for (const side of [-8.5, 8.5]) {
      for (let i = 0; i < 5; i++)
        b.box(x + side + (rng() - 0.5) * 0.7, y + i * 3.1, z, 4.6 - i * 0.35, 3.3, 5.2, i % 2 ? '#d98a44' : '#e8a558', (rng() - 0.5) * 0.12);
    }
    for (let i = 0; i <= 8; i++) {
      const a = i / 8 * Math.PI;
      b.box(x + Math.cos(a) * 8.5, y + 15 + Math.sin(a) * 5.2, z, 3.6, 3.0, 5.0, i % 2 ? '#e8a558' : '#d98a44');
    }
    b.cone(x, y + 7.5, z, 1.5, 4.4, '#ffd166', 6);
    b.cone(x, y + 7.5, z, 1.5, -4.4, '#f2a541', 6);
    for (let i = 0; i < 6; i++) rock(b, x - 20 + rng() * 40, z - 16 + rng() * 32, 0.8 + rng(), '#c9853f');
    colliders.push({ x: x - 8.5, z, r: 3.4 }, { x: x + 8.5, z, r: 3.4 });
  } else if (kind === 'spire') {
    b.cylinder(x, y - 0.4, z, 9.5, 10.5, 1.2, '#d9c08d', 16);
    for (let i = 0; i < 12; i++) {
      const a = i / 12 * Math.PI * 2;
      b.box(x + Math.cos(a) * 8.2, y + 0.75, z + Math.sin(a) * 8.2, 0.7, 0.35, 2.0, '#8a5f38', -a);
    }
    b.cylinder(x, y + 0.8, z, 1.1, 2.6, 21, '#e8dcc4', 4);
    b.cone(x, y + 21.8, z, 1.9, 5.2, '#b87333', 4);
    b.sphere(x, y + 27.6, z, 0.85, '#ffd166', 8);
    for (const side of [-6.5, 6.5]) {
      b.cylinder(x + side, y, z + 5, 0.16, 0.2, 8.5, '#6b4a2f', 5);
      b.tri([x + side, y + 8.5, z + 5], [x + side, y + 6.2, z + 5], [x + side + 3.2, y + 7.4, z + 5], '#e4572e');
    }
    colliders.push({ x, z, r: 3.2 });
  } else if (kind === 'observatory') {
    b.cylinder(x, y - 1, z, 8.5, 10.5, 8, '#a8b8c4', 12);
    b.cylinder(x, y + 7, z, 8.8, 8.8, 1.0, '#7d94a8', 12);
    b.sphere(x, y + 8.2, z, 7.6, '#c9853f', 13, 0.78);
    b.box(x + 3.4, y + 11.5, z - 2, 7.5, 1.7, 1.7, '#d9a441', -0.5);
    b.box(x + 6.6, y + 13.4, z - 3.6, 2.6, 2.3, 2.3, '#37505e', -0.5);
    b.box(x, y, z + 9.6, 2.2, 4.0, 0.5, '#5a4030');
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2;
      b.box(x + Math.cos(a) * 8.9, y + 4.4, z + Math.sin(a) * 8.9, 1.3, 1.7, 0.3, '#ffe9a8', -a + Math.PI / 2);
    }
    b.cylinder(x - 11, y, z + 6, 0.5, 0.8, 7, '#7d94a8', 7);
    b.cone(x - 11, y + 7, z + 6, 1.3, 3.6, '#7fe3f0', 6);
    b.sphere(x - 11, y + 11.3, z + 6, 0.9, '#bdf3ff', 8);
    for (let i = 0; i < 7; i++) pine(b, x - 24 + rng() * 48, z + 14 + rng() * 22, 0.9 + rng() * 0.5, true);
    colliders.push({ x, z, r: 10 });
  }
  const [poX, poZ] = pylonOffset(kind);
  relayPylon(b, x + poX, z + poZ, color);
}

export function pylonOffset(kind) {
  if (kind === 'lighthouse') return [-8.5, 8.5];
  if (kind === 'observatory') return [13.5, 9.5];
  if (kind === 'falls') return [10, 12];
  return [7.5, 7.5];
}
export function buildStaticWorld() {
  colliders.length = 0; lampPositions.length = 0;
  const b = new MeshBuilder();
  buildTown(b);
  for (const lm of LANDMARKS) buildLandmark(b, lm);
  // Vegetation scattered by biome.
  let placed = 0, guard = 0;
  while (placed < 780 && guard++ < 9000) {
    const x = (rng() - 0.5) * 760, z = (rng() - 0.5) * 760;
    const h = heightAt(x, z);
    if (h < 1.4 || h > 40 || nearRoute(x, z, 10) || nearLandmark(x, z, 17)) continue;
    if (Math.hypot(x + 8, z - 24) < 60) continue;
    if (colliders.some(c => Math.hypot(x - c.x, z - c.z) < c.r + 2.5)) continue;
    if (isDesert(x, z)) { if (rng() < 0.55) cactus(b, x, z, 0.55 + rng() * 0.5); else rock(b, x, z, 0.7 + rng(), '#c9853f'); }
    else if (z > 185) { if (rng() < 0.7) palm(b, x, z, 0.85 + rng() * 0.5); else continue; }
    else if (isForest(x, z) || z < -170) pine(b, x, z, 0.9 + rng() * 0.9, h > 24);
    else if (rng() < 0.72) oak(b, x, z, 0.8 + rng() * 0.7);
    else pine(b, x, z, 0.8 + rng() * 0.6);
    placed++;
  }
  // Rocks, flowers and grass tufts for ground detail.
  for (let i = 0; i < 260; i++) {
    const x = (rng() - 0.5) * 740, z = (rng() - 0.5) * 740, h = heightAt(x, z);
    if (h < 1 || nearRoute(x, z, 6)) continue;
    rock(b, x, z, 0.35 + rng() * 0.8, h > 26 ? '#aebac4' : '#8d8578');
  }
  const flowerCols = ['#ff8fab', '#ffd166', '#c39bd3', '#ff9e57', '#ffffff', '#ef6f6c'];
  for (let i = 0; i < 520; i++) {
    const x = (rng() - 0.5) * 620, z = -160 + rng() * 400, h = heightAt(x, z);
    if (h < 1.6 || h > 22 || isDesert(x, z) || nearRoute(x, z, 5)) continue;
    b.cone(x, h, z, 0.32, 0.85, '#4f9a55', 4);
    b.cone(x, h + 0.72, z, 0.3, 0.5, pick(flowerCols), 5);
  }
  // Lamps and fence posts along the relay route.
  for (let i = 0; i < ROUTE.length - 1; i++) {
    const a = ROUTE[i], c = ROUTE[i + 1];
    const len = Math.hypot(c.x - a.x, c.z - a.z), steps = Math.floor(len / 52);
    for (let sIdx = 1; sIdx <= steps; sIdx++) {
      const t = sIdx / (steps + 1);
      const x = a.x + (c.x - a.x) * t, z = a.z + (c.z - a.z) * t;
      const px = -(c.z - a.z) / len, pz = (c.x - a.x) / len;
      if (heightAt(x + px * 7, z + pz * 7) > 1) lamp(b, x + px * 7, z + pz * 7);
    }
  }
  return b;
}

// Animated parts, rebuilt or transformed per frame by main.js.
export function buildWindmillBlades() {
  const b = new MeshBuilder();
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    const dx = Math.cos(a), dy = Math.sin(a);
    b.quad([dx * 0.4 - dy * 0.24, dy * 0.4 + dx * 0.24, 0], [dx * 8.8 - dy * 0.24, dy * 8.8 + dx * 0.24, 0],
           [dx * 8.8 + dy * 0.24, dy * 8.8 - dx * 0.24, 0], [dx * 0.4 + dy * 0.24, dy * 0.4 - dx * 0.24, 0], '#8a5f38');
    // sail cloth offset from the spar, rotated by rebuilding in blade space via quads
    const px = -dy, py = dx;
    const P = (along, side) => [dx * along + px * side, dy * along + py * side, 0.22];
    b.quad(P(2.2, 0.3), P(8.4, 0.3), P(8.4, 2.5), P(2.2, 2.5), i % 2 ? '#fff3d6' : '#f7e3b8');
  }
  b.sphere(0, 0, 0.3, 0.85, '#6b4a2f', 8);
  return b;
}
export function buildFallsWater() {
  const b = new MeshBuilder();
  const lm = LANDMARKS.find(l => l.kind === 'falls');
  const y = heightAt(lm.x, lm.z);
  for (const off of [-4.5, 3.5]) {
    b.quad([lm.x + off - 2.4, y + 15.5, lm.z - 5.5], [lm.x + off + 2.4, y + 15.5, lm.z - 5.5],
           [lm.x + off + 3.1, y + 0.6, lm.z + 3.5], [lm.x + off - 3.1, y + 0.6, lm.z + 3.5],
           '#bfeaf7', 0.62);
    b.quad([lm.x + off - 1.2, y + 15.5, lm.z - 5.2], [lm.x + off + 1.2, y + 15.5, lm.z - 5.2],
           [lm.x + off + 1.6, y + 0.6, lm.z + 3.8], [lm.x + off - 1.6, y + 0.6, lm.z + 3.8],
           '#ffffff', 0.55);
  }
  return b;
}
export function buildBeacon(color) {
  const b = new MeshBuilder();
  b.cylinder(0, 0, 0, 1.5, 2.3, 38, color, 12, 0.13, false);
  b.cylinder(0, 0, 0, 0.6, 1.0, 38, '#ffffff', 10, 0.16, false);
  return b;
}
