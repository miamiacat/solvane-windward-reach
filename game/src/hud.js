// HUD: minimap with route and landmarks, compass ribbon and the full-screen chart.
import { heightAt, ROUTE } from './terrain.js';
import { LANDMARKS, REGION_NAMES } from './world-data.js';
import { clamp } from './math3d.js';

let mapBase = null;
function renderMapBase(size) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const cell = 4;
  for (let py = 0; py < size; py += cell) {
    for (let px = 0; px < size; px += cell) {
      const x = (px / size - 0.5) * 820, z = (py / size - 0.5) * 820;
      const h = heightAt(x, z);
      let col;
      if (h < 0.4) col = '#3b8ea5';
      else if (h < 2.2 && z > 150) col = '#ecd9a0';
      else if (x > 150 && z > -190) col = '#e8b96e';
      else if (h > 30) col = '#f4f8fc';
      else if (h > 20) col = '#9a9184';
      else if (x < -140) col = '#4c8a52';
      else col = '#7cc47f';
      g.fillStyle = col;
      g.fillRect(px, py, cell, cell);
    }
  }
  return c;
}
const toMap = (v, size) => (v / 820 + 0.5) * size;

export function drawMinimap(canvas, state, big = false) {
  const size = canvas.width;
  if (!mapBase || mapBase.width !== 512) mapBase = renderMapBase(512);
  const g = canvas.getContext('2d');
  g.clearRect(0, 0, size, size);
  g.save();
  if (!big) { g.beginPath(); g.arc(size/2, size/2, size/2 - 2, 0, Math.PI*2); g.clip(); }
  g.drawImage(mapBase, 0, 0, size, size);
  // Relay route
  g.strokeStyle = 'rgba(255,243,214,0.95)';
  g.lineWidth = Math.max(2, size / 130);
  g.setLineDash([size / 55, size / 70]);
  g.beginPath();
  ROUTE.forEach((p, i) => {
    const px = toMap(p.x, size), py = toMap(p.z, size);
    i === 0 ? g.moveTo(px, py) : g.lineTo(px, py);
  });
  g.stroke(); g.setLineDash([]);
  // Landmarks
  for (const lm of LANDMARKS) {
    const px = toMap(lm.x, size), py = toMap(lm.z, size);
    g.fillStyle = lm.color;
    g.strokeStyle = 'rgba(38,50,56,0.85)'; g.lineWidth = 1.6;
    g.beginPath(); g.arc(px, py, big ? 7 : 4.5, 0, Math.PI*2); g.fill(); g.stroke();
    if (big) {
      g.font = '600 15px Georgia, serif'; g.fillStyle = '#263238';
      g.strokeStyle = 'rgba(255,248,230,0.9)'; g.lineWidth = 3.5;
      g.strokeText(lm.name, px + 11, py + 5); g.fillText(lm.name, px + 11, py + 5);
    }
  }
  if (big) for (const r of REGION_NAMES) {
    g.font = 'italic 600 19px Georgia, serif'; g.textAlign = 'center';
    g.fillStyle = 'rgba(38,50,56,0.78)';
    g.strokeStyle = 'rgba(255,248,230,0.75)'; g.lineWidth = 4;
    const px = toMap(r.x, size), py = toMap(r.z, size);
    g.strokeText(r.name.toUpperCase(), px, py); g.fillText(r.name.toUpperCase(), px, py);
    g.textAlign = 'left';
  }
  // Quest target pulse
  const q = state.questTarget;
  if (q) {
    const px = toMap(q.x, size), py = toMap(q.z, size);
    const pulse = 1 + Math.sin(state.time * 4) * 0.25;
    g.strokeStyle = '#ffd166'; g.lineWidth = 3;
    g.beginPath(); g.arc(px, py, (big ? 15 : 10) * pulse, 0, Math.PI*2); g.stroke();
    g.fillStyle = '#ffd166';
    g.beginPath();
    g.moveTo(px, py - (big ? 20 : 14)); g.lineTo(px + 6, py - (big ? 9 : 6)); g.lineTo(px - 6, py - (big ? 9 : 6));
    g.closePath(); g.fill();
  }
  // Player arrow
  const px = toMap(state.player.x, size), py = toMap(state.player.z, size);
  g.save(); g.translate(px, py); g.rotate(Math.atan2(state.player.fx, -state.player.fz));
  g.fillStyle = '#ffffff'; g.strokeStyle = '#263238'; g.lineWidth = 2;
  const s = big ? 13 : 9;
  g.beginPath(); g.moveTo(0, -s); g.lineTo(s * 0.62, s * 0.8); g.lineTo(0, s * 0.35); g.lineTo(-s * 0.62, s * 0.8);
  g.closePath(); g.fill(); g.stroke(); g.restore();
  g.restore();
  if (!big) {
    g.strokeStyle = 'rgba(255,243,214,0.95)'; g.lineWidth = 3;
    g.beginPath(); g.arc(size/2, size/2, size/2 - 2, 0, Math.PI*2); g.stroke();
    g.font = '700 15px Georgia, serif'; g.fillStyle = '#fff8e6'; g.textAlign = 'center';
    g.fillText('N', size/2, 19); g.textAlign = 'left';
  }
}

export function drawCompass(canvas, heading, questBearing) {
  const g = canvas.getContext('2d'), w = canvas.width, h = canvas.height;
  g.clearRect(0, 0, w, h);
  g.fillStyle = 'rgba(24,38,44,0.55)';
  g.beginPath(); g.roundRect(0, 0, w, h, 10); g.fill();
  const dirs = [['N', 0], ['NE', 45], ['E', 90], ['SE', 135], ['S', 180], ['SW', 225], ['W', 270], ['NW', 315]];
  g.textAlign = 'center';
  for (const [label, deg] of dirs) {
    let rel = ((deg - heading) % 360 + 540) % 360 - 180;
    if (Math.abs(rel) > 75) continue;
    const px = w/2 + rel / 75 * (w/2 - 14);
    g.font = label.length === 1 ? '700 16px Georgia, serif' : '600 12px Georgia, serif';
    g.fillStyle = label === 'N' ? '#ffd166' : '#fff8e6';
    g.fillText(label, px, h/2 + 6);
  }
  if (questBearing !== null) {
    let rel = ((questBearing - heading) % 360 + 540) % 360 - 180;
    const px = w/2 + clamp(rel, -75, 75) / 75 * (w/2 - 14);
    g.fillStyle = '#ffd166';
    g.beginPath(); g.moveTo(px, 3); g.lineTo(px + 6, 13); g.lineTo(px - 6, 13); g.closePath(); g.fill();
  }
  g.fillStyle = '#ffffff'; g.fillRect(w/2 - 1, 2, 2, 8);
  g.textAlign = 'left';
}
