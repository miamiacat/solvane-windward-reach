// Pure 3D math, colour conversion, and deterministic noise utilities.

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

export const lerp = (a, b, t) => a + (b - a) * t;

export function smoothstep(a, b, v) {
  if (a === b) return v < a ? 0 : 1;
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];

export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function cross(a, b) {
  return [
    a[1] * b[2] - a[2] * b[1],
    a[2] * b[0] - a[0] * b[2],
    a[0] * b[1] - a[1] * b[0],
  ];
}

export function norm(v) {
  const len = Math.hypot(v[0], v[1], v[2]);
  if (len === 0) return [0, 0, 0];
  const inv = 1 / len;
  return [v[0] * inv, v[1] * inv, v[2] * inv];
}

// Column-major 4x4 perspective projection matrix for WebGL clip space [-1, 1].
export function perspective(fovY, aspect, near, far) {
  const focal = 1 / Math.tan(fovY * 0.5);
  const depthInv = 1 / (near - far);
  return [
    focal / aspect, 0, 0, 0,
    0, focal, 0, 0,
    0, 0, (far + near) * depthInv, -1,
    0, 0, 2 * far * near * depthInv, 0,
  ];
}

// Column-major right-handed view matrix looking from eye toward center.
export function lookAt(eye, center, up = [0, 1, 0]) {
  const back = norm(sub(eye, center));
  const right = norm(cross(up, back));
  const trueUp = cross(back, right);
  return [
    right[0], trueUp[0], back[0], 0,
    right[1], trueUp[1], back[1], 0,
    right[2], trueUp[2], back[2], 0,
    -dot(right, eye), -dot(trueUp, eye), -dot(back, eye), 1,
  ];
}

// Column-major 4x4 matrix product: result = a * b.
export function multiply(a, b) {
  const out = new Array(16);
  for (let col = 0; col < 4; col++) {
    const b0 = b[col * 4];
    const b1 = b[col * 4 + 1];
    const b2 = b[col * 4 + 2];
    const b3 = b[col * 4 + 3];
    for (let row = 0; row < 4; row++) {
      out[col * 4 + row] =
        a[row] * b0 +
        a[4 + row] * b1 +
        a[8 + row] * b2 +
        a[12 + row] * b3;
    }
  }
  return out;
}

// Parses #rgb or #rrggbb CSS hex strings into [r, g, b] floats in 0..1.
export function hexColor(hex) {
  let raw = String(hex).trim();
  if (raw.startsWith('#')) raw = raw.slice(1);
  if (raw.length === 3) {
    raw = raw[0] + raw[0] + raw[1] + raw[1] + raw[2] + raw[2];
  }
  const bits = parseInt(raw, 16) || 0;
  return [
    ((bits >> 16) & 255) / 255,
    ((bits >> 8) & 255) / 255,
    (bits & 255) / 255,
  ];
}

export function mixColor(a, b, t) {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

// Mulberry32 deterministic PRNG returning values in [0, 1).
export function seededRandom(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

function hashLattice(ix, iz) {
  let h = (Math.imul(ix | 0, 374761393) + Math.imul(iz | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// Deterministic 2D value noise in [0, 1) built from integer lattice hashing.
export function hashNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  if (fx === 0 && fz === 0) return hashLattice(ix, iz);

  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const n00 = hashLattice(ix, iz);
  const n10 = hashLattice(ix + 1, iz);
  const n01 = hashLattice(ix, iz + 1);
  const n11 = hashLattice(ix + 1, iz + 1);
  return lerp(lerp(n00, n10, u), lerp(n01, n11, u), v);
}
