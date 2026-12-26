// Parchment island minimap, full chart overlay, and compass ribbon.
import { heightAt, ROUTE } from './terrain.js';
import { LANDMARKS, REGION_NAMES } from './world-data.js';
import { clamp } from './math3d.js';

const WORLD_MIN = -400;
const WORLD_SPAN = 800;
const terrainCache = new Map();

function mapBiomeTone(wx, wz, h) {
  if (h <= 0) return h > -3.2 ? '#91c0c9' : '#74a6b5';
  if (h < 1.8 && (wz > 145 || h < 0.9)) return '#ebd8a0';
  if (h > 25 || (wz < -215 && h > 11)) return '#f1f6fa';
  if (h > 19) return '#b0a79a';
  if (wx > 145 && wz > -185) return '#dfa654';
  if (wx < -130 && wz > -210 && wz < 195) return '#4b8657';
  return h > 10 ? '#6ca85e' : '#85bd6c';
}

function getCachedTerrain(w, h, pad) {
  const key = `${w}x${h}:${pad}`;
  if (terrainCache.has(key)) return terrainCache.get(key);
  const off = document.createElement('canvas');
  off.width = w; off.height = h;
  const ctx = off.getContext('2d');
  ctx.fillStyle = '#74a6b5'; ctx.fillRect(0, 0, w, h);

  const iw = w - pad * 2, ih = h - pad * 2;
  const cells = clamp(Math.floor(iw / 5), 64, 112);
  const cw = iw / cells, ch = ih / cells;
  for (let r = 0; r < cells; r++) {
    const wz = WORLD_MIN + ((r + 0.5) / cells) * WORLD_SPAN;
    for (let c = 0; c < cells; c++) {
      const wx = WORLD_MIN + ((c + 0.5) / cells) * WORLD_SPAN;
      ctx.fillStyle = mapBiomeTone(wx, wz, heightAt(wx, wz));
      ctx.fillRect(pad + c * cw, pad + r * ch, Math.ceil(cw + 0.6), Math.ceil(ch + 0.6));
    }
  }
  ctx.fillStyle = 'rgba(246, 232, 196, 0.14)'; ctx.fillRect(0, 0, w, h);
  terrainCache.set(key, off);
  return off;
}

function drawLabel(ctx, text, x, y, fill, stroke, lineWidth) {
  ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke; ctx.strokeText(text, x, y);
  ctx.fillStyle = fill; ctx.fillText(text, x, y);
}

export function drawMinimap(canvas, state, big) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height, pad = Math.round(w * (big ? 0.045 : 0.03));
  const iw = w - pad * 2, ih = h - pad * 2;
  const toX = (wx) => pad + clamp((wx - WORLD_MIN) / WORLD_SPAN, 0, 1) * iw;
  const toY = (wz) => pad + clamp((wz - WORLD_MIN) / WORLD_SPAN, 0, 1) * ih;

  ctx.clearRect(0, 0, w, h);
  ctx.drawImage(getCachedTerrain(w, h, pad), 0, 0);

  // Golden dashed relay route polyline.
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.setLineDash(big ? [12, 8] : [7, 5]);
  ctx.beginPath();
  ROUTE.forEach((pt, i) => (i ? ctx.lineTo(toX(pt.x), toY(pt.z)) : ctx.moveTo(toX(pt.x), toY(pt.z))));
  ctx.strokeStyle = 'rgba(42,32,18,0.55)'; ctx.lineWidth = big ? 6 : 4; ctx.stroke();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = big ? 3.2 : 2.2; ctx.stroke();
  ctx.restore();

  if (big) {
    ctx.save();
    ctx.font = `italic 600 ${Math.round(w * 0.024)}px Georgia, serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const reg of REGION_NAMES) {
      drawLabel(ctx, reg.name, toX(reg.x), toY(reg.z), '#fff6dc', 'rgba(20,34,40,0.72)', 4);
    }
    ctx.restore();
  }

  // Landmark markers (with names on the full chart).
  ctx.save();
  ctx.font = `600 ${Math.round(w * 0.0155)}px Georgia, serif`; ctx.textAlign = 'center';
  for (const lm of LANDMARKS) {
    const lx = toX(lm.x), ly = toY(lm.z);
    ctx.beginPath(); ctx.arc(lx, ly, big ? 6.5 : 4.2, 0, Math.PI * 2);
    ctx.fillStyle = lm.color; ctx.fill();
    ctx.lineWidth = big ? 2.2 : 1.5; ctx.strokeStyle = '#243138'; ctx.stroke();
    if (big) drawLabel(ctx, lm.name, lx, ly - 12, '#fff9e8', 'rgba(20,32,38,0.8)', 3.2);
  }
  ctx.restore();

  // Pulsing golden quest ring and white directional player arrow.
  if (state.questTarget) {
    const pulse = 0.5 + 0.5 * Math.sin((state.time || 0) * 4.2);
    ctx.save();
    ctx.beginPath();
    ctx.arc(toX(state.questTarget.x), toY(state.questTarget.z), (big ? 12 : 8) + pulse * (big ? 11 : 7), 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255,209,102,${0.95 - pulse * 0.45})`; ctx.lineWidth = big ? 3.5 : 2.6; ctx.stroke();
    ctx.restore();
  }
  if (state.player) {
    const sz = big ? 13 : 9.5;
    ctx.save();
    ctx.translate(toX(state.player.x), toY(state.player.z));
    ctx.rotate(Math.atan2(state.player.fx, -state.player.fz));
    ctx.beginPath();
    ctx.moveTo(0, -sz); ctx.lineTo(sz * 0.68, sz * 0.78); ctx.lineTo(0, sz * 0.35); ctx.lineTo(-sz * 0.68, sz * 0.78);
    ctx.closePath(); ctx.fillStyle = '#ffffff'; ctx.fill();
    ctx.lineWidth = big ? 2.4 : 2; ctx.strokeStyle = '#1b2b33'; ctx.stroke();
    ctx.restore();
  }

  // Cartographic border, title plate when big, and north indicator.
  ctx.save();
  ctx.strokeStyle = big ? '#f5e7c2' : 'rgba(255,243,214,0.82)'; ctx.lineWidth = big ? 4 : 5;
  ctx.strokeRect(big ? pad * 0.45 : 3, big ? pad * 0.45 : 3, w - (big ? pad * 0.9 : 6), h - (big ? pad * 0.9 : 6));
  if (big) {
    ctx.strokeStyle = 'rgba(36,50,56,0.7)'; ctx.lineWidth = 2; ctx.strokeRect(pad, pad, iw, ih);
    ctx.fillStyle = 'rgba(24,38,44,0.78)'; ctx.fillRect(w * 0.25, pad + 8, w * 0.5, 34);
    ctx.strokeStyle = 'rgba(255,233,180,0.8)'; ctx.lineWidth = 1.5; ctx.strokeRect(w * 0.25, pad + 8, w * 0.5, 34);
    ctx.fillStyle = '#fff3d6'; ctx.font = 'bold 17px Georgia, serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('SOLVANE · WINDWARD REACH', w / 2, pad + 25);
  }
  ctx.fillStyle = '#fff5d9'; ctx.font = `bold ${big ? 18 : 14}px Georgia, serif`; ctx.textAlign = 'center';
  ctx.fillText('N', w / 2, big ? pad + 62 : 20);
  ctx.restore();
}

const wrapAngle = (deg) => ((deg + 540) % 360) - 180;

export function drawCompass(canvas, headingDeg, questBearing) {
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height, cx = w / 2, halfSpan = 82;
  const pxPerDeg = (w * 0.46) / halfSpan, r = h / 2;

  ctx.clearRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r, 1); ctx.lineTo(w - r, 1);
  ctx.arcTo(w - 1, 1, w - 1, r, r); ctx.arcTo(w - 1, h - 1, w - r, h - 1, r);
  ctx.lineTo(r, h - 1); ctx.arcTo(1, h - 1, 1, r, r); ctx.arcTo(1, 1, r, 1, r);
  ctx.closePath();
  ctx.fillStyle = 'rgba(24,38,44,0.66)'; ctx.fill();
  ctx.strokeStyle = 'rgba(255,243,214,0.72)'; ctx.lineWidth = 1.5; ctx.stroke();
  ctx.clip();

  const cardinals = { 0: 'N', 90: 'E', 180: 'S', 270: 'W' };
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (let deg = 0; deg < 360; deg += 15) {
    const delta = wrapAngle(deg - headingDeg);
    if (Math.abs(delta) > halfSpan + 6) continue;
    const x = cx + delta * pxPerDeg, label = cardinals[deg], major = deg % 45 === 0;
    ctx.strokeStyle = major ? 'rgba(255,243,214,0.72)' : 'rgba(255,243,214,0.36)';
    ctx.lineWidth = major ? 1.5 : 1;
    ctx.beginPath(); ctx.moveTo(x, h - (label ? 6 : major ? 11 : 8)); ctx.lineTo(x, h - 2); ctx.stroke();
    if (label) {
      ctx.font = 'bold 13px Georgia, serif'; ctx.fillStyle = label === 'N' ? '#ffd166' : '#fff8e6';
      ctx.fillText(label, x, h * 0.46);
    }
  }
  if (questBearing !== null && questBearing !== undefined) {
    const qx = cx + clamp(wrapAngle(questBearing - headingDeg), -halfSpan + 4, halfSpan - 4) * pxPerDeg, qy = h * 0.44;
    ctx.beginPath(); ctx.moveTo(qx, qy - 6); ctx.lineTo(qx + 5.5, qy); ctx.lineTo(qx, qy + 6); ctx.lineTo(qx - 5.5, qy);
    ctx.closePath(); ctx.fillStyle = '#ffd166'; ctx.fill(); ctx.strokeStyle = '#243036'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(cx, 1); ctx.lineTo(cx - 5, 8); ctx.lineTo(cx + 5, 8); ctx.closePath();
  ctx.fillStyle = '#fff8e6'; ctx.fill();
  ctx.restore();
}
