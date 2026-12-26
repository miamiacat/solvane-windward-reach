// Low-poly character, hover-cart, wildlife, and atmospheric mesh builders.
import { MeshBuilder } from './gl-renderer.js';

const VILLAGER_PALETTES = [
  ['#c45b42', '#d9a441', '#f5e8cc', '#4a3d35'],
  ['#3b7a57', '#6e4e35', '#e9c46a', '#34473d'],
  ['#3f5e8a', '#2c3d55', '#cde5f2', '#2f3845'],
  ['#7d4e78', '#542f4b', '#f2c6d4', '#3e3342'],
  ['#d48c38', '#8a4a2b', '#fbf0d9', '#4d3c2e'],
  ['#427e88', '#36444b', '#c1e6d9', '#2e3c40'],
  ['#6b7f3e', '#784c2a', '#efe3c8', '#3f4530'],
];

function addWheel(b, wx, wy, wz, radius, spin) {
  const segs = 10, hw = 0.08, inner = radius * 0.92;
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2, a1 = ((i + 1) / segs) * Math.PI * 2;
    const y0 = wy + Math.cos(a0) * radius, z0 = wz + Math.sin(a0) * radius;
    const y1 = wy + Math.cos(a1) * radius, z1 = wz + Math.sin(a1) * radius;
    b.quad([wx - hw, y0, z0], [wx + hw, y0, z0], [wx + hw, y1, z1], [wx - hw, y1, z1], '#4b3626');
  }
  b.sphere(wx, wy, wz, 0.11, '#d9a441', 6);
  for (let k = 0; k < 4; k++) {
    const a = spin + (k * Math.PI) / 2;
    const dy = Math.cos(a) * inner, dz = Math.sin(a) * inner;
    const py = -Math.sin(a) * 0.03, pz = Math.cos(a) * 0.03;
    b.quad([wx, wy - py, wz - pz], [wx, wy + py, wz + pz],
      [wx, wy + dy + py, wz + dz + pz], [wx, wy + dy - py, wz + dz - pz], '#cfa042');
  }
}

export function buildPlayer(walkPhase = 0, moving = false) {
  const b = new MeshBuilder();
  const swing = moving ? Math.sin(walkPhase) : 0;
  const lift = moving ? Math.abs(Math.cos(walkPhase)) * 0.04 : 0;

  b.disc(0, 0.03, 0, 0.45, '#1b2e28', 0.25);
  for (const [sx, dir] of [[-0.13, 1], [0.13, -1]]) {
    const lz = swing * 0.2 * dir;
    b.box(sx, 0, lz, 0.16, 0.14, 0.24, '#4b3322');
    b.box(sx, 0.13, lz * 0.7, 0.14, 0.44, 0.16, '#364958');
  }
  // Teal coat, belt, satchel, and cream scarf.
  b.cylinder(0, 0.52 + lift, 0, 0.23, 0.3, 0.68, '#288588', 8);
  b.cylinder(0, 0.76 + lift, 0, 0.27, 0.28, 0.07, '#5a3d28', 8);
  b.box(0, 0.76 + lift, -0.26, 0.1, 0.08, 0.05, '#e0b34c');
  b.box(0.28, 0.62 + lift, 0.04, 0.12, 0.24, 0.22, '#a36838');
  b.box(0.32, 0.72 + lift, 0.04, 0.05, 0.06, 0.07, '#e0b34c');
  b.cylinder(0, 1.16 + lift, 0, 0.21, 0.24, 0.11, '#f7ecd4', 8);
  b.box(0.05, 0.94 + lift, 0.23, 0.13, 0.28, 0.06, '#f0e2c2', swing * 0.15);

  for (const [sx, dir] of [[-0.3, -1], [0.3, 1]]) {
    const az = swing * 0.22 * dir;
    b.box(sx, 0.74 + lift, az, 0.13, 0.42, 0.14, '#217174');
    b.sphere(sx, 0.71 + lift, az, 0.07, '#f0c49e', 6);
  }
  // Skin-tone head facing -Z and wide-brim hat (~1.76 tall).
  const headY = 1.41 + lift;
  b.sphere(0, headY, 0, 0.2, '#f0c49e', 8);
  b.sphere(-0.07, headY + 0.02, -0.18, 0.03, '#232020', 5);
  b.sphere(0.07, headY + 0.02, -0.18, 0.03, '#232020', 5);
  b.cylinder(0, 1.54 + lift, 0, 0.44, 0.45, 0.05, '#3b575e', 10);
  b.cylinder(0, 1.59 + lift, 0, 0.21, 0.25, 0.05, '#e0b34c', 8);
  b.cone(0, 1.63 + lift, 0, 0.22, 0.16, '#3b575e', 8);
  return b;
}

export function buildCart(wheelSpin = 0) {
  const b = new MeshBuilder();
  b.disc(0, 0.03, 0, 1.5, '#1d2b24', 0.22);
  // Timber hull (~2.6 long), brass rail, bench seat, and canopy.
  b.box(0, 0.36, 0.05, 1.46, 0.46, 2.25, '#8c5a32');
  b.box(0, 0.82, 0.05, 1.54, 0.1, 2.34, '#d19d3e');
  b.box(0, 0.44, -1.16, 1.18, 0.36, 0.36, '#a56e40');
  b.box(0, 0.32, 0, 1.32, 0.08, 2.55, '#593b23');
  b.box(0, 0.84, 0.24, 1.24, 0.16, 0.56, '#6e4526');
  b.box(0, 0.98, 0.48, 1.24, 0.42, 0.14, '#7d502d');
  for (const px of [-0.66, 0.66]) {
    for (const pz of [-0.88, 0.94]) b.cylinder(px, 0.88, pz, 0.045, 0.05, 1.65, '#cfa042', 6);
  }
  b.box(0, 2.52, 0.03, 1.62, 0.08, 2.15, '#c28f36');
  b.gableRoof(0, 2.58, 0.03, 1.72, 0.42, 2.22, '#f5ead0');
  // Front lantern at -Z, four spoked wheels, rear fins and propeller at +Z.
  b.cylinder(0, 0.88, -1.32, 0.04, 0.04, 0.24, '#b8842c', 6);
  b.sphere(0, 1.17, -1.32, 0.13, '#ffe794', 7);
  b.cone(0, 1.28, -1.32, 0.17, 0.14, '#37505e', 6);
  for (const wx of [-0.84, 0.84]) {
    addWheel(b, wx, 0.4, -0.78, 0.39, wheelSpin);
    addWheel(b, wx, 0.4, 0.78, 0.39, wheelSpin);
  }
  b.box(-0.56, 0.54, 1.32, 0.08, 0.34, 0.34, '#cfa042');
  b.box(0.56, 0.54, 1.32, 0.08, 0.34, 0.34, '#cfa042');
  b.sphere(0, 0.68, 1.28, 0.14, '#b8842c', 6);
  for (let i = 0; i < 3; i++) {
    const a = wheelSpin * 2 + (i * Math.PI * 2) / 3;
    const dx = Math.cos(a) * 0.42, dy = Math.sin(a) * 0.42;
    const px = -Math.sin(a) * 0.06, py = Math.cos(a) * 0.06;
    b.quad([-px, 0.68 - py, 1.38], [px, 0.68 + py, 1.38],
      [dx + px, 0.68 + dy + py, 1.38], [dx - px, 0.68 + dy - py, 1.38], '#e2b85c');
  }
  return b;
}

export function buildNpc(index = 0, bobPhase = 0) {
  const b = new MeshBuilder();
  const [coat, hat, trim, pants] = VILLAGER_PALETTES[Math.abs(Math.floor(index)) % VILLAGER_PALETTES.length];
  const bob = Math.sin(bobPhase) * 0.045;
  b.disc(0, 0.03, 0, 0.44, '#1b2e28', 0.24);
  b.box(-0.12, 0, 0, 0.15, 0.52, 0.16, pants); b.box(0.12, 0, 0, 0.15, 0.52, 0.16, pants);
  b.cylinder(0, 0.48 + bob, 0, 0.23, 0.31, 0.68, coat, 8);
  b.cylinder(0, 1.12 + bob, 0, 0.2, 0.24, 0.1, trim, 8);
  b.box(-0.29, 0.7 + bob, 0, 0.12, 0.4, 0.13, coat); b.box(0.29, 0.7 + bob, 0, 0.12, 0.4, 0.13, coat);
  b.sphere(0, 1.38 + bob, 0, 0.19, '#ecc09a', 8);
  b.sphere(-0.065, 1.4 + bob, -0.17, 0.028, '#232020', 5);
  b.sphere(0.065, 1.4 + bob, -0.17, 0.028, '#232020', 5);
  if (index % 2 === 0) {
    b.cylinder(0, 1.5 + bob, 0, 0.36, 0.38, 0.05, hat, 9);
    b.cylinder(0, 1.54 + bob, 0, 0.18, 0.22, 0.16, hat, 8);
  } else b.cone(0, 1.5 + bob, 0, 0.34, 0.24, hat, 8);
  return b;
}

export function buildCrystal(color = '#7fe3f0') {
  const b = new MeshBuilder();
  b.cone(0, 1.4, 0, 0.34, 0.6, color, 6, 0.78);
  b.cone(0, 1.4, 0, 0.34, -0.6, color, 6, 0.78);
  b.cone(0, 1.4, 0, 0.16, 0.32, '#ffffff', 6, 0.62);
  b.cone(0, 1.4, 0, 0.16, -0.32, '#ffffff', 6, 0.62);
  return b;
}

export function buildCloud(seed = 1) {
  const b = new MeshBuilder();
  let s = (Math.floor(seed * 9973) ^ 0x5a17) >>> 0;
  const rnd = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
  b.sphere(0, 0.6, 0, 4.4, '#ffffff', 8, 0.52, 0.86);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + rnd() * 0.5, d = 2.6 + rnd() * 2.8;
    b.sphere(Math.cos(a) * d, (rnd() - 0.35) * 1.2, Math.sin(a) * d,
      2.2 + rnd() * 1.9, i % 2 ? '#f1f7fb' : '#ffffff', 7, 0.48 + rnd() * 0.14, 0.84);
  }
  return b;
}

export function buildBird(flap = 0) {
  const b = new MeshBuilder();
  const lift = Math.sin(flap) * 0.52;
  b.sphere(0, 0, 0, 0.22, '#ffffff', 7, 0.72);
  b.sphere(0, 0.06, -0.26, 0.13, '#f7fafc', 6);
  b.tri([0, 0.05, -0.52], [-0.05, 0.04, -0.35], [0.05, 0.04, -0.35], '#f08a24');
  b.tri([0, 0.05, -0.52], [0.05, 0.04, -0.35], [0, 0.11, -0.35], '#e07218');
  b.tri([-0.12, 0.02, 0.36], [0.12, 0.02, 0.36], [0, 0.01, 0.14], '#dde6ec');
  for (const side of [-1, 1]) {
    const mx = side * 0.52, tx = side * 1.05, my = 0.04 + lift * 0.55, ty = 0.02 + lift;
    b.quad([side * 0.12, 0.04, -0.12], [mx, my, -0.08], [mx, my, 0.14], [side * 0.12, 0.02, 0.12], '#ffffff');
    b.tri([mx, my, -0.08], [tx, ty, 0.04], [mx, my, 0.14], '#c7d5de');
  }
  return b;
}

export function buildBeam() {
  const b = new MeshBuilder();
  b.cylinder(0, 0, 0, 0.55, 0.55, 60, '#ffe38a', 12, 0.16, false);
  return b;
}
