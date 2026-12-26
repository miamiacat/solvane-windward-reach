// Dynamic characters and props: the relay-tuner, hover-cart, villagers and sky life.
import { MeshBuilder } from './gl-renderer.js';

// The player: teal cloak, cream scarf, brass backpack with a glowing relay crystal.
// Local origin at the feet, facing +Z. walkPhase swings the legs and arms.
export function buildPlayer(walkPhase = 0, moving = false) {
  const b = new MeshBuilder();
  const swing = moving ? Math.sin(walkPhase) * 0.55 : 0;
  const bob = moving ? Math.abs(Math.sin(walkPhase)) * 0.12 : 0;
  b.disc(0, 0.04, 0, 0.85, '#1d3a28', 0.3);
  for (const side of [-1, 1]) {
    const legSwing = side * swing;
    b.box(side * 0.24, 0.15 + Math.max(0, legSwing) * 0.35, legSwing * 0.55, 0.34, 0.95, 0.4, '#5a4632');
    b.box(side * 0.24, 0.02 + Math.max(0, legSwing) * 0.35, legSwing * 0.55 + 0.12, 0.38, 0.22, 0.62, '#3d2e20');
  }
  b.cone(0, 0.75 + bob, -0.08, 0.78, 1.75, '#1f7a7d', 9);            // cloak
  b.cylinder(0, 1.55 + bob, 0, 0.46, 0.58, 0.85, '#2a9d8f', 9);      // torso
  b.box(0, 1.95 + bob, 0.42, 0.62, 0.22, 0.18, '#f4c95d');           // belt buckle plate
  for (const side of [-1, 1]) {
    const armSwing = -side * swing;
    b.box(side * 0.68, 1.45 + bob, armSwing * 0.5, 0.3, 1.05, 0.34, '#1f7a7d');
    b.sphere(side * 0.68, 1.38 + bob, armSwing * 0.5, 0.21, '#f2c49b', 6);
  }
  b.box(0, 1.7 + bob, -0.62, 0.85, 1.15, 0.5, '#a87c50');            // backpack
  b.box(0, 2.32 + bob, -0.62, 0.7, 0.28, 0.44, '#8a5f38');
  b.cone(0, 2.55 + bob, -0.62, 0.3, 0.75, '#7fe3f0', 6);             // relay crystal
  b.sphere(0, 2.95 + bob, 0, 0.52, '#f2c49b', 9);                    // head
  b.sphere(0, 3.18 + bob, -0.1, 0.55, '#6b4a2f', 9, 0.82);           // hair
  b.box(0, 3.02 + bob, 0.42, 0.78, 0.3, 0.28, '#6b4a2f');            // fringe
  for (const side of [-1, 1]) b.sphere(side * 0.2, 2.98 + bob, 0.48, 0.075, '#263238', 5);
  b.cylinder(0, 2.42 + bob, 0, 0.52, 0.58, 0.34, '#fdf3e0', 9);      // scarf ring
  b.box(0.34, 1.95 + bob, -0.55, 0.34, 0.95, 0.14, '#fdf3e0');       // scarf tail
  return b;
}

// Brass-and-teal hover-cart with a canvas canopy and lantern. Facing +Z.
export function buildCart(wheelSpin = 0) {
  const b = new MeshBuilder();
  b.disc(0, 0.05, 0, 2.5, '#1d3a28', 0.26, 16);
  b.box(0, 0.85, 0, 2.5, 0.85, 4.3, '#1f7a7d');
  b.box(0, 1.62, 0.2, 2.7, 0.32, 4.5, '#d9a441');
  b.box(0, 1.05, 2.05, 2.2, 1.15, 0.7, '#2a9d8f');                   // nose
  b.sphere(0, 1.75, 2.5, 0.42, '#ffe9a8', 8);                        // headlamp
  b.box(0, 1.9, -0.55, 1.9, 0.5, 1.5, '#7a4a3a');                    // bench seat
  b.box(0, 2.35, -1.25, 1.9, 1.0, 0.32, '#8a5a44');
  for (const [px, pz] of [[-1.15, 1.15], [1.15, 1.15], [-1.15, -1.75], [1.15, -1.75]])
    b.cylinder(px, 1.8, pz, 0.11, 0.11, 2.2, '#6b4a2f', 5);
  b.gableRoof(0, 3.95, -0.3, 3.3, 1.05, 4.1, '#e06d53');
  b.box(0, 3.88, -0.3, 3.0, 0.18, 3.8, '#fdf3e0');
  for (const side of [-1, 1]) for (const pz of [1.45, -1.45]) {
    const wy = 0.78;
    b.cylinder(side * 1.32, wy - 0.78, pz, 0.78, 0.78, 0.34, '#37505e', 10);
    // hub + spokes suggested with a bright cap offset by spin
    b.sphere(side * 1.52, wy + Math.sin(wheelSpin) * 0.4, pz + Math.cos(wheelSpin) * 0.4, 0.2, '#f4c95d', 6);
    b.sphere(side * 1.52, wy, pz, 0.3, '#d9a441', 7);
  }
  b.cylinder(0.95, 2.0, -2.15, 0.1, 0.1, 1.7, '#6b4a2f', 5);
  b.sphere(0.95, 3.85, -2.15, 0.34, '#ffdf9e', 7);
  b.box(-0.8, 1.95, -1.95, 0.9, 0.75, 0.7, '#a87c50');               // cargo crate
  b.cone(-0.8, 2.7, -1.95, 0.34, 0.8, '#7fe3f0', 6);
  return b;
}

const NPC_PALETTES = [
  ['#c95d3f', '#fdf3e0'], ['#3f7d8c', '#f4c95d'], ['#4a7a5c', '#fdf3e0'],
  ['#7a4a7e', '#ffd98a'], ['#d98a44', '#37505e'], ['#5a6ea8', '#e8f2f7'],
];
export function buildNpc(index, bobPhase = 0) {
  const b = new MeshBuilder();
  const [cloak, trim] = NPC_PALETTES[index % NPC_PALETTES.length];
  const bob = Math.sin(bobPhase) * 0.05;
  b.disc(0, 0.04, 0, 0.8, '#1d3a28', 0.28);
  b.cone(0, 0.1 + bob, 0, 0.82, 2.15, cloak, 9);
  b.cylinder(0, 1.85 + bob, 0, 0.5, 0.62, 0.5, trim, 9);
  b.sphere(0, 2.78 + bob, 0, 0.5, '#e8b48c', 9);
  b.cone(0, 3.05 + bob, 0, 0.78, 0.85, cloak, 9);                    // pointed hat
  b.sphere(0, 3.95 + bob, 0, 0.2, trim, 6);
  for (const side of [-1, 1]) {
    b.sphere(side * 0.19, 2.82 + bob, 0.46, 0.07, '#263238', 5);
    b.box(side * 0.66, 1.35 + bob, 0.1, 0.28, 0.95, 0.32, cloak);
  }
  b.sphere(0, 3.35 + bob, 0.55, 0.17, '#ffdf9e', 6);                 // held lantern glow
  return b;
}

// Floating collectible crystal with a gold ring.
export function buildCrystal(color = '#7fe3f0') {
  const b = new MeshBuilder();
  b.cone(0, 0, 0, 0.55, 1.5, color, 6);
  b.cone(0, 0, 0, 0.55, -1.0, color, 6);
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2;
    b.box(Math.cos(a) * 0.95, -0.08, Math.sin(a) * 0.95, 0.42, 0.16, 0.42, '#d9a441', -a);
  }
  return b;
}

export function buildCloud(seed = 1) {
  const b = new MeshBuilder();
  const puffs = [[0, 0, 0, 6], [5, -0.6, 1, 4.4], [-5, -0.5, -1, 4.8], [2.5, 1.1, -2, 3.8], [-2.8, 0.9, 2, 3.6]];
  for (const [x, y, z, r] of puffs) b.sphere(x, y, z, r, '#ffffff', 8, 0.52, 0.88);
  return b;
}

// A gull: two swept wings that flap around the body axis.
export function buildBird(flap = 0) {
  const b = new MeshBuilder();
  const lift = Math.sin(flap) * 0.55;
  b.sphere(0, 0, 0, 0.42, '#ffffff', 7, 0.8);
  b.sphere(0, 0.14, 0.55, 0.27, '#ffffff', 6);
  b.cone(0, 0.05, 0.85, 0.14, 0.5, '#f2a541', 5);
  for (const side of [-1, 1]) {
    b.quad([side * 0.3, 0.12, 0.35], [side * 2.3, lift, -0.25], [side * 2.5, lift - 0.12, -0.85], [side * 0.3, 0.05, -0.55],
      side > 0 ? '#eef4f8' : '#dde8f0');
  }
  return b;
}

// Lighthouse light beam: a long translucent cone along +Z from the lamp room.
export function buildBeam() {
  const b = new MeshBuilder();
  const len = 95;
  for (let i = 0; i < 10; i++) {
    const a1 = i / 10 * Math.PI * 2, a2 = (i + 1) / 10 * Math.PI * 2;
    b.tri([0, 0, 0],
      [Math.cos(a1) * 9, Math.sin(a1) * 9, len],
      [Math.cos(a2) * 9, Math.sin(a2) * 9, len], '#ffe9a8', 0.13);
  }
  return b;
}
