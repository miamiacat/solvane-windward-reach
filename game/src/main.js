// Solvane: Windward Reach — game loop, movement, quests and camera for the island open world.
import { Renderer, MeshBuilder, modelMatrix } from './gl-renderer.js';
import { perspective, lookAt, multiply, clamp, lerp, hexColor, mixColor } from './math3d.js';
import { heightAt, buildTerrainMesh, buildSeaMesh } from './terrain.js';
import { buildStaticWorld, buildWindmillBlades, buildFallsWater, buildBeacon, colliders, lampPositions, pylonOffset } from './world-build.js';
import { buildPlayer, buildCart, buildNpc, buildCrystal, buildCloud, buildBird, buildBeam } from './entities.js';
import { GAME_TITLE, WORLD, LANDMARKS, QUESTS, COLLECTIBLES, NPCS, REGION_NAMES } from './world-data.js';
import { drawMinimap, drawCompass } from './hud.js';
import { initAudio, playChime, playCollect, playStep, toggleMute } from './audio.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const gl = renderer.gl;
const $ = (id) => document.getElementById(id);
document.title = GAME_TITLE + ' — an open-world relay journey';

const terrainMesh = buildTerrainMesh().build(gl);
const worldMesh = buildStaticWorld().build(gl);
const seaMesh = buildSeaMesh(0).build(gl);
const bladesMesh = buildWindmillBlades().build(gl);
const fallsMesh = buildFallsWater().build(gl);
const cloudMesh = buildCloud().build(gl);
const crystalMesh = buildCrystal().build(gl);
const beamMesh = buildBeam().build(gl);
const lampGlow = (() => {
  const b = new MeshBuilder();
  for (const [x, y, z] of lampPositions) b.sphere(x, y, z, 0.62, '#ffdf9e', 6);
  return b.build(gl);
})();
const npcMeshes = NPCS.map((_, i) => buildNpc(i, 0).build(gl));
const playerIdleMesh = buildPlayer(0, false).build(gl);
const playerWalkMeshes = Array.from({ length: 8 }, (_, i) => buildPlayer(i / 8 * Math.PI * 2, true).build(gl));
const cartMeshes = Array.from({ length: 6 }, (_, i) => buildCart(i / 6 * Math.PI * 2).build(gl));
const birdMeshes = Array.from({ length: 6 }, (_, i) => buildBird(i / 6 * Math.PI * 2).build(gl));
const windmill = LANDMARKS.find(l => l.kind === 'windmill');
const lighthouse = LANDMARKS.find(l => l.kind === 'lighthouse');

const state = {
  time: 0, dayT: 0.34, questIndex: 0, collected: new Set(), finished: false,
  player: { x: WORLD.spawn.x, z: WORLD.spawn.z, y: 0, heading: Math.PI, vy: 0, grounded: true, walkPhase: 0, moving: false, fx: 0, fz: -1 },
  cart: { x: WORLD.cartSpawn.x, z: WORLD.cartSpawn.z, heading: Math.PI, speed: 0, wheelSpin: 0 },
  inCart: false,
  cam: { azimuth: 0, pitch: 0.34, dist: 27 },
  keys: new Set(), toastTimer: 0, burst: null, talkedTo: new Set(),
};
state.player.y = heightAt(state.player.x, state.player.z);
let beaconMesh = null, beaconQuest = -1;

const SHOTS = {
  cover: { x: 36, z: 94, heading: 2.5, azimuth: 0.52, pitch: 0.30, dist: 36, dayT: 0.36, quest: 0, cart: [45, 98] },
  coast: { x: -26, z: 240, heading: 1.85, azimuth: 1.18, pitch: 0.26, dist: 38, dayT: 0.68, quest: 0, cart: [-18, 246] },
  falls: { x: -226, z: 74, heading: 0.85, azimuth: 0.82, pitch: 0.26, dist: 42, dayT: 0.40, quest: 1, cart: [-218, 80] },
  desert: { x: 184, z: 142, heading: -0.8, azimuth: -0.86, pitch: 0.27, dist: 42, dayT: 0.52, quest: 4, cart: [192, 148] },
  snow: { x: 30, z: -240, heading: 2.85, azimuth: 0.34, pitch: 0.24, dist: 42, dayT: 0.64, quest: 6, cart: [39, -234] },
  map: { x: 0, z: 58, heading: Math.PI, azimuth: 0, pitch: 0.34, dist: 27, dayT: 0.38, quest: 0, cart: [14, 62], map: true },
};
const shotName = new URLSearchParams(location.search).get('shot');
if (shotName && SHOTS[shotName]) {
  document.getElementById('controls').style.display = 'none';
  const s = SHOTS[shotName];
  Object.assign(state.player, { x: s.x, z: s.z, heading: s.heading });
  state.player.y = heightAt(s.x, s.z);
  Object.assign(state.cam, { azimuth: s.azimuth, pitch: s.pitch, dist: s.dist });
  state.dayT = s.dayT; state.questIndex = s.quest;
  state.cart.x = s.cart[0]; state.cart.z = s.cart[1];
  if (s.map) $('mapOverlay').classList.add('show');
}

function questTarget() { return state.questIndex < QUESTS.length ? QUESTS[state.questIndex] : null; }
function toast(who, text, seconds = 5) {
  const el = $('toast');
  el.innerHTML = `<span class="who">${who}</span>${text}`;
  el.classList.add('show');
  state.toastTimer = seconds;
}
function refreshQuestCard() {
  const q = questTarget();
  if (!q) {
    $('questKicker').textContent = 'Wind-Relay Journey · Complete';
    $('questTitle').textContent = 'Solvane Shines Again';
    $('questText').textContent = 'Every relay hums from harbor to summit. Roam free, gather the remaining keepsakes, and watch the sky-lens turn.';
    $('questReward').textContent = '✦ Crown of the Windward Reach';
  } else {
    $('questKicker').textContent = `Wind-Relay Journey · ${state.questIndex + 1} of 7 · from ${q.giver}`;
    $('questTitle').textContent = q.title;
    $('questText').textContent = q.objective;
    $('questReward').textContent = 'Reward: ' + q.reward;
  }
  $('relayCount').textContent = `${Math.min(state.questIndex, 7)} / 7`;
  $('keepsakeCount').textContent = `${state.collected.size} / ${COLLECTIBLES.length}`;
}
refreshQuestCard();
if (!shotName) setTimeout(() => toast('Maren, Relay Tinkerer',
  'Morning, tuner! The harbor lens went dark at sunrise — take the hover-cart south to Saltglass Lighthouse. Follow the golden route on your chart.', 7), 600);

// ---------- input ----------
addEventListener('keydown', (e) => {
  if (e.code === 'KeyM') { $('mapOverlay').classList.toggle('show'); return; }
  if (e.code === 'KeyN') { initAudio(); toast('Sound', toggleMute() ? 'The island falls quiet.' : 'Wind and chimes return.', 2.5); return; }
  if (e.code === 'KeyE' && !e.repeat) interact();
  state.keys.add(e.code);
  if (['Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault();
});
addEventListener('keyup', (e) => state.keys.delete(e.code));
let dragging = false, lastPX = 0, lastPY = 0;
canvas.addEventListener('pointerdown', (e) => { dragging = true; lastPX = e.clientX; lastPY = e.clientY; initAudio(); });
addEventListener('pointerup', () => dragging = false);
addEventListener('pointermove', (e) => {
  if (!dragging) return;
  state.cam.azimuth -= (e.clientX - lastPX) * 0.0052;
  state.cam.pitch = clamp(state.cam.pitch + (e.clientY - lastPY) * 0.004, 0.06, 1.15);
  lastPX = e.clientX; lastPY = e.clientY;
});
addEventListener('wheel', (e) => { state.cam.dist = clamp(state.cam.dist + Math.sign(e.deltaY) * 3, 13, 58); }, { passive: true });

function nearestNpc() {
  let best = null, bd = 9;
  NPCS.forEach((n, i) => {
    const d = Math.hypot(state.player.x - n.x, state.player.z - n.z);
    if (d < bd) { bd = d; best = { ...n, index: i }; }
  });
  return best;
}
function interact() {
  initAudio();
  const npc = nearestNpc();
  if (npc && !state.inCart) { toast(`${npc.name}, ${npc.role}`, npc.line, 6.5); state.talkedTo.add(npc.index); return; }
  if (state.inCart) {
    state.inCart = false;
    state.player.x = state.cart.x + 3.2; state.player.z = state.cart.z;
    collide(state.player, 0.9);
    state.player.y = heightAt(state.player.x, state.player.z);
    toast('Hover-Cart', 'You step down onto Solvane soil. The cart hums, waiting.', 3);
  } else if (Math.hypot(state.player.x - state.cart.x, state.player.z - state.cart.z) < 8) {
    state.inCart = true;
    toast('Hover-Cart', 'Brass fans spin up. W to glide, A/D to steer — the whole island is your road.', 4);
  }
}

// ---------- day cycle ----------
const SKY_STOPS = [
  { t: 0.00, top: '#1c2f52', hor: '#3d5a7a', fog: '#33506e', sun: '#8fb8dd', amb: 0.34, glow: '#5a7fa8' },
  { t: 0.24, top: '#5a7fc4', hor: '#ffb98a', fog: '#e8b490', sun: '#ffb37a', amb: 0.52, glow: '#ff9e57' },
  { t: 0.36, top: '#3f8fd2', hor: '#bfe8f2', fog: '#b8dde8', sun: '#fff2d8', amb: 0.62, glow: '#ffe9a8' },
  { t: 0.55, top: '#2f7fd0', hor: '#c8ecf4', fog: '#bcdfe9', sun: '#ffffff', amb: 0.66, glow: '#fff3c4' },
  { t: 0.70, top: '#4a6fc0', hor: '#ffc98a', fog: '#eec39a', sun: '#ffb37a', amb: 0.55, glow: '#ff9e57' },
  { t: 0.80, top: '#3a4470', hor: '#e88a7a', fog: '#9a7a8c', sun: '#ff8a66', amb: 0.42, glow: '#e86a5a' },
  { t: 0.90, top: '#16263f', hor: '#33506e', fog: '#27435e', sun: '#7fa8cc', amb: 0.32, glow: '#4a6a94' },
  { t: 1.00, top: '#1c2f52', hor: '#3d5a7a', fog: '#33506e', sun: '#8fb8dd', amb: 0.34, glow: '#5a7fa8' },
];
function environment() {
  const t = state.dayT;
  let a = SKY_STOPS[0], b = SKY_STOPS[SKY_STOPS.length - 1];
  for (let i = 0; i < SKY_STOPS.length - 1; i++)
    if (t >= SKY_STOPS[i].t && t <= SKY_STOPS[i + 1].t) { a = SKY_STOPS[i]; b = SKY_STOPS[i + 1]; break; }
  const f = clamp((t - a.t) / Math.max(0.0001, b.t - a.t), 0, 1);
  const mix = (ka, kb) => mixColor(hexColor(ka), hexColor(kb), f);
  const sunAngle = (t - 0.25) * Math.PI * 2;
  const elevation = Math.sin(sunAngle);
  const sunDir = [Math.cos(sunAngle) * 0.72, Math.max(elevation, -0.25), 0.45];
  const sl = Math.hypot(...sunDir);
  return {
    skyTop: mix(a.top, b.top), skyHorizon: mix(a.hor, b.hor), fog: mix(a.fog, b.fog),
    sunColor: mix(a.sun, b.sun).map(v => v * 0.82), sunGlow: mix(a.glow, b.glow),
    ambient: [0.72, 0.85, 1.0].map(v => v * lerp(a.amb, b.amb, f) * 0.78),
    sunDir: sunDir.map(v => v / sl), elevation,
    fogDensity: lerp(0.0019, 0.00105, clamp(elevation + 0.3, 0, 1)),
    darkness: clamp(0.35 - elevation, 0, 1),
    sunScreen: [0.5, 0.8],
  };
}
function clockLabel() {
  const t = state.dayT;
  return t < 0.27 ? 'Dawn' : t < 0.42 ? 'Morning' : t < 0.62 ? 'Midday' : t < 0.76 ? 'Golden hour' : t < 0.86 ? 'Dusk' : 'Night';
}
function regionLabel(x, z) {
  if (z > 300) return 'Windward Sea';
  if (z < -215) return 'Frostcrown Peaks';
  if (x > 150 && z > -190) return 'Ochre Dunes';
  if (x < -140) return 'Whisperbough Pines';
  if (z > 180) return 'Saltglass Coast';
  return 'Larkspur Meadow';
}

// ---------- simulation ----------
let stepSoundAt = 0;
function bridgeDeckY(x, z) {
  if (x < -188 || x > -122 || z < 105 || z > 115) return -Infinity;
  const t = (x + 187) / 64;
  return heightAt(-155, 110) + 3.0 + Math.sin(clamp(t, 0, 1) * Math.PI) * 3.4;
}
function collide(p, radius) {
  for (const c of colliders) {
    const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), min = c.r + radius;
    if (d > 0.001 && d < min) { p.x = c.x + dx / d * min; p.z = c.z + dz / d * min; }
  }
  p.x = clamp(p.x, -388, 388); p.z = clamp(p.z, -388, 388);
}
function update(dt) {
  state.time += dt;
  if (!shotName) state.dayT = (state.dayT + dt / 300) % 1;
  const p = state.player, keys = state.keys;
  const camFwd = [-Math.sin(state.cam.azimuth), -Math.cos(state.cam.azimuth)];
  const camRight = [-camFwd[1], camFwd[0]];
  let ix = 0, iz = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) iz += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) iz -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) ix += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) ix -= 1;

  if (state.inCart) {
    const cart = state.cart;
    const accel = iz > 0 ? 26 : iz < 0 ? -18 : 0;
    cart.speed += accel * dt;
    cart.speed -= cart.speed * (iz === 0 ? 0.9 : 0.25) * dt;
    cart.speed = clamp(cart.speed, -12, 36);
    if (Math.abs(cart.speed) > 0.4)
      cart.heading += ix * dt * 1.15 * Math.sign(cart.speed) * clamp(Math.abs(cart.speed) / 14, 0.25, 1);
    const fwd = [-Math.sin(cart.heading), Math.cos(cart.heading)];
    cart.x += fwd[0] * cart.speed * dt;
    cart.z += fwd[1] * cart.speed * dt;
    collide(cart, 2.2);
    cart.wheelSpin += cart.speed * dt * 0.9;
    p.x = cart.x; p.z = cart.z; p.heading = cart.heading;
    p.y = Math.max(heightAt(p.x, p.z), bridgeDeckY(p.x, p.z), 0.4) + 1.55 + Math.sin(state.time * 3.2) * 0.08;
    p.moving = Math.abs(cart.speed) > 1;
    p.walkPhase += dt * 2;
  } else {
    const move = [camFwd[0] * iz + camRight[0] * ix, camFwd[1] * iz + camRight[1] * ix];
    const ml = Math.hypot(...move);
    p.moving = ml > 0.01;
    if (p.moving) {
      const sprint = keys.has('ShiftLeft') || keys.has('ShiftRight');
      const groundH = heightAt(p.x, p.z);
      const swim = groundH < -0.8 ? 0.45 : 1;
      const speed = (sprint ? 18.5 : 11) * swim;
      p.x += move[0] / ml * speed * dt;
      p.z += move[1] / ml * speed * dt;
      const targetHeading = Math.atan2(-move[0], move[1]);
      let dh = ((targetHeading - p.heading) % (Math.PI * 2) + Math.PI * 3) % (Math.PI * 2) - Math.PI;
      p.heading += dh * Math.min(1, dt * 11);
      p.walkPhase += dt * (sprint ? 13 : 9.5);
      if (p.grounded && state.time > stepSoundAt) { playStep(); stepSoundAt = state.time + (sprint ? 0.27 : 0.38); }
    }
    collide(p, 0.9);
    const groundY = Math.max(heightAt(p.x, p.z), bridgeDeckY(p.x, p.z), -0.55);
    if (keys.has('Space') && p.grounded) { p.vy = 9.5; p.grounded = false; }
    p.vy -= 26 * dt;
    p.y += p.vy * dt;
    if (p.y <= groundY) { p.y = groundY; p.vy = 0; p.grounded = true; }
  }
  p.fx = -Math.sin(p.heading); p.fz = Math.cos(p.heading);

  // Quest progress
  const q = questTarget();
  if (q && Math.hypot(p.x - q.x, p.z - q.z) < q.radius) {
    initAudio(); playChime(state.questIndex);
    state.burst = { x: q.x + 7.5, y: heightAt(q.x, q.z) + 6, z: q.z + 7.5, t: 0 };
    state.questIndex++;
    const next = questTarget();
    toast('✦ Relay Rekindled', next
      ? `${q.title} complete — you earn the ${q.reward}. Next: ${next.objective}`
      : `${q.title} complete! The summit sky-lens blazes and every relay on Solvane answers. You earn the ${q.reward}.`, 7);
    if (!next) state.finished = true;
    refreshQuestCard();
  }
  // Collectibles
  for (const c of COLLECTIBLES) {
    if (state.collected.has(c.id)) continue;
    if (Math.hypot(p.x - c.x, p.z - c.z) < 4.2 && Math.abs(p.y - heightAt(c.x, c.z)) < 7) {
      state.collected.add(c.id); initAudio(); playCollect();
      toast('◆ Keepsake Found', `${c.label} — ${state.collected.size} of ${COLLECTIBLES.length} gathered across Solvane.`, 3.6);
      refreshQuestCard();
    }
  }
  if (state.toastTimer > 0) {
    state.toastTimer -= dt;
    if (state.toastTimer <= 0) $('toast').classList.remove('show');
  }
  // Interaction prompt
  const prompt = $('prompt');
  const npc = nearestNpc();
  if (npc && !state.inCart) { prompt.innerHTML = `<b>E</b> — Talk to ${npc.name}, ${npc.role}`; prompt.classList.add('show'); }
  else if (state.inCart) { prompt.innerHTML = '<b>E</b> — Step down from the hover-cart'; prompt.classList.add('show'); }
  else if (Math.hypot(p.x - state.cart.x, p.z - state.cart.z) < 8) { prompt.innerHTML = '<b>E</b> — Ride the hover-cart'; prompt.classList.add('show'); }
  else prompt.classList.remove('show');
}

// ---------- rendering ----------
function drawDynamic(builder, viewProj, model, opts) {
  const mesh = builder.build(gl);
  renderer.draw(mesh, viewProj, model, opts);
  gl.deleteBuffer(mesh.buf);
}
const clouds = Array.from({ length: 16 }, (_, i) => ({
  x: (i * 173) % 900 - 450, z: (i * 269) % 900 - 450, y: 88 + (i % 5) * 13, s: 1.1 + (i % 4) * 0.55, v: 1.6 + (i % 3),
}));
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, (now - (frame.last || now)) / 1000 || 0.016);
  frame.last = now;
  update(dt);
  renderer.resize();
  const p = state.player, env = environment();
  const camDist = state.cam.dist;
  const camPos = [
    p.x + Math.sin(state.cam.azimuth) * Math.cos(state.cam.pitch) * camDist,
    p.y + 3.2 + Math.sin(state.cam.pitch) * camDist,
    p.z + Math.cos(state.cam.azimuth) * Math.cos(state.cam.pitch) * camDist,
  ];
  camPos[1] = Math.max(camPos[1], heightAt(camPos[0], camPos[2]) + 2.4);
  const view = lookAt(camPos, [p.x, p.y + 3.4, p.z]);
  const viewProj = multiply(perspective(1.02, renderer.aspect, 0.5, 1600), view);
  // Project the sun for the sky glow.
  {
    const sp = [camPos[0] + env.sunDir[0] * 800, camPos[1] + env.sunDir[1] * 800, camPos[2] + env.sunDir[2] * 800, 1];
    const clip = [0, 1, 2, 3].map(r => viewProj[r] * sp[0] + viewProj[4 + r] * sp[1] + viewProj[8 + r] * sp[2] + viewProj[12 + r] * sp[3]);
    env.sunScreen = clip[3] > 0 ? [clip[0] / clip[3] * 0.5 + 0.5, clip[1] / clip[3] * 0.5 + 0.5] : [-2, -2];
  }
  renderer.beginFrame(env, camPos);
  renderer.draw(terrainMesh, viewProj);
  renderer.draw(worldMesh, viewProj);
  renderer.draw(seaMesh, viewProj, modelMatrix(0, Math.sin(state.time * 0.8) * 0.12, 0),
    { transparent: true, emissive: 0.08 });
  renderer.draw(fallsMesh, viewProj, null, { transparent: true, doubleSide: true, emissive: 0.22 });
  // Windmill sails
  const wmY = heightAt(windmill.x, windmill.z);
  renderer.draw(bladesMesh, viewProj,
    modelMatrix(windmill.x, wmY + 12.6, windmill.z + 4.45, 0, 1, 0, state.time * 0.55), { doubleSide: true });
  // Lighthouse beam at dusk and night
  if (env.darkness > 0.12) {
    const lhY = heightAt(lighthouse.x, lighthouse.z);
    renderer.draw(beamMesh, viewProj,
      modelMatrix(lighthouse.x, lhY + 22.4, lighthouse.z, state.time * 0.35, 1, 0.06),
      { transparent: true, additive: true, doubleSide: true, emissive: env.darkness * 0.7 });
  }
  if (env.darkness > 0.05)
    renderer.draw(lampGlow, viewProj, null, { transparent: true, additive: true, emissive: env.darkness * 1.1 });
  // Quest beacon + relay crystal
  const q = questTarget();
  if (q) {
    if (beaconQuest !== state.questIndex) {
      if (beaconMesh) gl.deleteBuffer(beaconMesh.buf);
      const lm = LANDMARKS.reduce((best, l) => Math.hypot(l.x - q.x, l.z - q.z) < Math.hypot(best.x - q.x, best.z - q.z) ? l : best, LANDMARKS[0]);
      beaconMesh = buildBeacon(lm.color).build(gl);
      beaconQuest = state.questIndex;
    }
    const lm2 = LANDMARKS.reduce((best, l) => Math.hypot(l.x - q.x, l.z - q.z) < Math.hypot(best.x - q.x, best.z - q.z) ? l : best, LANDMARKS[0]);
    const [poX, poZ] = pylonOffset(lm2.kind);
    const by = heightAt(q.x + poX, q.z + poZ);
    renderer.draw(beaconMesh, viewProj, modelMatrix(q.x + poX, by, q.z + poZ),
      { transparent: true, additive: true, doubleSide: true, emissive: 0.4 });
    renderer.draw(crystalMesh, viewProj,
      modelMatrix(q.x + poX, by + 6.4 + Math.sin(state.time * 2.2) * 0.5, q.z + poZ, state.time * 1.6),
      { emissive: 0.6 });
  }
  // Lit relays keep a warm crystal turning above their pylon.
  for (let i = 0; i < Math.min(state.questIndex, QUESTS.length); i++) {
    const done = QUESTS[i];
    const lm3 = LANDMARKS.reduce((best, l) => Math.hypot(l.x - done.x, l.z - done.z) < Math.hypot(best.x - done.x, best.z - done.z) ? l : best, LANDMARKS[0]);
    const [dx2, dz2] = pylonOffset(lm3.kind);
    renderer.draw(crystalMesh, viewProj,
      modelMatrix(done.x + dx2, heightAt(done.x + dx2, done.z + dz2) + 6.2 + Math.sin(state.time * 1.8 + i) * 0.35,
        done.z + dz2, state.time * 1.2 + i, 0.85), { emissive: 0.5 });
  }
  // Collectibles
  for (const c of COLLECTIBLES) {
    if (state.collected.has(c.id)) continue;
    const cy = heightAt(c.x, c.z);
    renderer.draw(crystalMesh, viewProj,
      modelMatrix(c.x, cy + 2.6 + Math.sin(state.time * 2 + c.x) * 0.4, c.z, state.time * 1.3 + c.z, 0.72),
      { emissive: 0.4 });
  }
  // NPCs, cart, player
  NPCS.forEach((n, i) => {
    const ny = heightAt(n.x, n.z);
    const face = Math.atan2(-(p.x - n.x), p.z - n.z);
    renderer.draw(npcMeshes[i], viewProj, modelMatrix(n.x, ny + Math.sin(state.time * 2 + i * 1.7) * 0.06, n.z, face));
  });
  const cart = state.cart;
  const cartY = Math.max(heightAt(cart.x, cart.z), bridgeDeckY(cart.x, cart.z), 0.35) + 0.55 + Math.sin(state.time * 3.2) * 0.09;
  renderer.draw(cartMeshes[Math.abs(Math.floor(cart.wheelSpin / (Math.PI * 2) * 6)) % 6], viewProj, modelMatrix(cart.x, cartY, cart.z, cart.heading));
  if (!state.inCart)
    renderer.draw(p.moving ? playerWalkMeshes[Math.floor(p.walkPhase / (Math.PI * 2) * 8) % 8] : playerIdleMesh,
      viewProj, modelMatrix(p.x, p.y, p.z, p.heading));
  else
    renderer.draw(playerIdleMesh, viewProj,
      modelMatrix(cart.x, cartY + 1.05, cart.z, cart.heading, 0.8));
  // Clouds and gulls
  for (const c of clouds) {
    c.x += c.v * dt; if (c.x > 520) c.x = -520;
    renderer.draw(cloudMesh, viewProj, modelMatrix(c.x, c.y, c.z, 0, c.s),
      { transparent: true, emissive: 0.32 - env.darkness * 0.2 });
  }
  for (let i = 0; i < 7; i++) {
    const a = state.time * (0.11 + i * 0.013) + i * 1.9;
    const cx = i < 4 ? -60 : 10, cz = i < 4 ? 250 : 30, R = 42 + i * 9;
    renderer.draw(birdMeshes[Math.floor((state.time * 9 + i * 2) / (Math.PI * 2) * 6) % 6], viewProj,
      modelMatrix(cx + Math.cos(a) * R, 34 + Math.sin(state.time + i) * 3 + i * 2, cz + Math.sin(a) * R, a, 1.15),
      { doubleSide: true });
  }
  // Celebration burst of relay sparks
  if (state.burst) {
    state.burst.t += dt;
    const bt = state.burst.t;
    if (bt > 2.6) state.burst = null;
    else {
      const b = new MeshBuilder();
      const cols = ['#ffd166', '#7fe3f0', '#ff8fab', '#9bd15e', '#ffffff'];
      for (let i = 0; i < 90; i++) {
        const a = i * 2.39996, up = (i % 17) / 17;
        const r = bt * (7 + (i % 7));
        b.sphere(state.burst.x + Math.cos(a) * r * (1 - up * 0.4),
          state.burst.y + up * bt * 13 - bt * bt * 3.4,
          state.burst.z + Math.sin(a) * r * (1 - up * 0.4), 0.34, cols[i % cols.length], 5);
      }
      drawDynamic(b, viewProj, null, { transparent: true, additive: true, emissive: 0.8 });
    }
  }
  // HUD
  const headingDeg = (Math.atan2(p.fx, -p.fz) * 180 / Math.PI + 360) % 360;
  const bearing = q ? (Math.atan2(q.x - p.x, -(q.z - p.z)) * 180 / Math.PI + 360) % 360 : null;
  drawCompass($('compass'), headingDeg, bearing);
  const hudState = { player: p, questTarget: q, time: state.time };
  drawMinimap($('minimap'), hudState, false);
  if ($('mapOverlay').classList.contains('show')) drawMinimap($('bigmap'), hudState, true);
  $('regionLabel').textContent = regionLabel(p.x, p.z);
  $('clock').textContent = clockLabel();
  $('questDist').textContent = q ? `◆ ${Math.round(Math.hypot(q.x - p.x, q.z - p.z))} paces away` : '✦ Free roam';
  $('status').textContent = `${regionLabel(p.x, p.z)}. ${q ? q.title + ': ' + q.objective : 'Journey complete.'}`;
}
requestAnimationFrame(frame);
window.__solvane = { state, questTarget };
