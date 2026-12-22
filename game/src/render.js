// World rendering: a dusk night-market circuit drawn in layered canvas
// passes — meadow and lake, dirt shortcut, kerbed asphalt with a painted
// racing line, lanterns and stalls, then karts with shadows, drift smoke,
// item boxes, slicks and seeker lanterns on top.

import { SHORTCUT } from './track.js';

const TAU = Math.PI * 2;

export function makeCamera(state, viewW, viewH) {
  if (state.phase === 'menu') {
    // Frame the whole starting grid and the gantry behind the title.
    return { x: -360, y: 668, zoom: Math.min(viewW / 1220, viewH / 740), viewW, viewH };
  }
  const player = state.karts[0];
  const lookX = player.x + player.vx * 0.32;
  const lookY = player.y + player.vy * 0.32;
  const speedZoom = 1 - Math.min(0.14, Math.abs(player.speed) / 4200);
  const zoom = Math.min(viewW / 1180, viewH / 760) * 1.06 * speedZoom;
  return { x: lookX, y: lookY, zoom: Math.max(0.42, zoom), viewW, viewH };
}

export function drawWorld(ctx, state, cam) {
  ctx.save();
  ctx.translate(cam.viewW / 2, cam.viewH / 2);
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake * 16, (Math.random() - 0.5) * state.shake * 16);
  }
  ctx.scale(cam.zoom, cam.zoom);
  ctx.translate(-cam.x, -cam.y);
  drawGround(ctx, state, cam);
  drawShortcut(ctx, state);
  drawTrack(ctx, state);
  drawPickups(ctx, state);
  drawSlicks(ctx, state);
  drawScenery(ctx, state, cam, false);
  drawKartShadows(ctx, state);
  const sorted = [...state.karts].sort((a, b) => a.y - b.y);
  for (const kart of sorted) drawKart(ctx, state, kart);
  drawSeekers(ctx, state);
  drawParticles(ctx, state);
  drawScenery(ctx, state, cam, true); // lanterns glow over the karts
  drawFloaters(ctx, state);
  ctx.restore();
}

function visible(cam, x, y, margin = 260) {
  const hw = cam.viewW / 2 / cam.zoom + margin;
  const hh = cam.viewH / 2 / cam.zoom + margin;
  return Math.abs(x - cam.x) < hw && Math.abs(y - cam.y) < hh;
}

function drawGround(ctx, state, cam) {
  const hw = cam.viewW / cam.zoom + 400, hh = cam.viewH / cam.zoom + 400;
  const grad = ctx.createLinearGradient(cam.x, cam.y - hh / 2, cam.x, cam.y + hh / 2);
  grad.addColorStop(0, '#2c5f46');
  grad.addColorStop(0.55, '#256b4a');
  grad.addColorStop(1, '#1d5740');
  ctx.fillStyle = grad;
  ctx.fillRect(cam.x - hw / 2, cam.y - hh / 2, hw, hh);
  // Mown stripes across the meadow.
  ctx.save();
  ctx.globalAlpha = 0.07;
  ctx.fillStyle = '#ffffff';
  const stripe = 180;
  const startX = Math.floor((cam.x - hw / 2) / stripe) * stripe;
  for (let x = startX; x < cam.x + hw / 2; x += stripe * 2) ctx.fillRect(x, cam.y - hh / 2, stripe, hh);
  ctx.restore();
  // The lake inside the western loop, with lantern reflections.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(-430, 190, 330, 215, -0.25, 0, TAU);
  const water = ctx.createRadialGradient(-500, 120, 40, -430, 190, 360);
  water.addColorStop(0, '#2e7fb8'); water.addColorStop(1, '#17456e');
  ctx.fillStyle = water; ctx.fill();
  ctx.strokeStyle = 'rgba(191,219,254,0.5)'; ctx.lineWidth = 5; ctx.stroke();
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 26; i++) {
    const a = i * 2.39996, r = 40 + (i * 53) % 260;
    const x = -430 + Math.cos(a) * r, y = 190 + Math.sin(a) * r * 0.6;
    ctx.fillStyle = i % 3 ? '#fde68a' : '#fda4af';
    ctx.beginPath(); ctx.ellipse(x, y, 14 + (i % 4) * 5, 2.6, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // Market plaza paving inside the eastern hairpin.
  ctx.save();
  ctx.beginPath();
  ctx.ellipse(820, 60, 300, 240, 0.3, 0, TAU);
  ctx.fillStyle = '#8a6a4f'; ctx.fill();
  ctx.globalAlpha = 0.16; ctx.strokeStyle = '#3f2d1e'; ctx.lineWidth = 3;
  for (let r = 50; r < 320; r += 46) { ctx.beginPath(); ctx.ellipse(820, 60, r, r * 0.8, 0.3, 0, TAU); ctx.stroke(); }
  ctx.restore();
}

function traceCentreLine(ctx, track) {
  ctx.beginPath();
  const pts = track.points;
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();
}

function drawShortcut(ctx, state) {
  ctx.save();
  ctx.beginPath();
  SHORTCUT.quad.forEach(([x, y], i) => (i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
  ctx.closePath();
  ctx.fillStyle = '#b07a45'; ctx.fill();
  ctx.clip();
  ctx.globalAlpha = 0.25; ctx.fillStyle = '#7c4a21';
  for (let i = 0; i < 90; i++) {
    const x = 430 + ((i * 137) % 560), y = -280 + ((i * 89) % 560);
    ctx.beginPath(); ctx.arc(x, y, 3 + (i % 5), 0, TAU); ctx.fill();
  }
  ctx.restore();
  // Hand-painted shortcut sign at the entry.
  ctx.save();
  ctx.translate(884, -292); ctx.rotate(0.5);
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-4, 0, 8, 44);
  ctx.fillStyle = '#f59e0b'; roundRect(ctx, -58, -30, 116, 34, 7); ctx.fill();
  ctx.fillStyle = '#451a03'; ctx.font = '900 17px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('SHORTCUT →', 0, -12);
  ctx.restore();
}

function drawTrack(ctx, state) {
  const track = state.track;
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // Shoulder, kerbs, asphalt.
  traceCentreLine(ctx, track);
  ctx.strokeStyle = '#14532d'; ctx.lineWidth = track.width + 34; ctx.stroke();
  traceCentreLine(ctx, track);
  ctx.strokeStyle = '#e8e3d8'; ctx.lineWidth = track.width + 18; ctx.stroke();
  // Red/white kerb dashes along both edges.
  const pts = track.points;
  for (let i = 0; i < pts.length; i += 4) {
    const p = pts[i], q = pts[(i + 4) % pts.length];
    ctx.strokeStyle = (i / 4) % 2 ? '#dc2626' : '#f8fafc';
    ctx.lineWidth = 15;
    for (const side of [-1, 1]) {
      const d = track.half + 4;
      ctx.beginPath();
      ctx.moveTo(p.x + p.nx * side * d, p.y + p.ny * side * d);
      ctx.lineTo(q.x + q.nx * side * d, q.y + q.ny * side * d);
      ctx.stroke();
    }
  }
  traceCentreLine(ctx, track);
  const asphalt = ctx.createLinearGradient(-1100, -300, 1300, 700);
  asphalt.addColorStop(0, '#3d4356'); asphalt.addColorStop(0.5, '#454c63'); asphalt.addColorStop(1, '#363d52');
  ctx.strokeStyle = asphalt; ctx.lineWidth = track.width; ctx.stroke();
  // Rubbered-in racing line: darker where everyone drives.
  ctx.save();
  ctx.globalAlpha = 0.20; ctx.strokeStyle = '#111827'; ctx.lineWidth = track.width * 0.52;
  traceCentreLine(ctx, track); ctx.stroke();
  ctx.restore();
  // Dashed centre line.
  ctx.save();
  ctx.setLineDash([26, 34]);
  ctx.strokeStyle = 'rgba(253,224,71,0.75)'; ctx.lineWidth = 5;
  traceCentreLine(ctx, track); ctx.stroke();
  ctx.restore();
  drawStartLine(ctx, state);
  drawGridSlots(ctx, state);
}

function drawStartLine(ctx, state) {
  const p = state.track.points[0];
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx));
  const half = state.track.half, cell = 21;
  for (let row = 0; row < 2; row++) {
    for (let y = -half; y < half; y += cell) {
      ctx.fillStyle = ((Math.round((y + half) / cell) + row) % 2) ? '#0f172a' : '#f8fafc';
      ctx.fillRect(row * cell - cell, y, cell, Math.min(cell, half - y));
    }
  }
  ctx.restore();
  // Start gantry with lanterns and the race name.
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(Math.atan2(p.ty, p.tx) + Math.PI / 2);
  ctx.fillStyle = '#312e81';
  ctx.fillRect(-half - 58, -14, 18, 28); ctx.fillRect(half + 40, -14, 18, 28);
  ctx.fillStyle = '#4338ca';
  roundRect(ctx, -half - 62, -86, (half + 62) * 2, 44, 12); ctx.fill();
  ctx.fillStyle = '#fde68a'; ctx.font = '900 27px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('LANTERN DRIFT GP', 0, -63);
  for (let i = 0; i < 9; i++) {
    const x = -half - 30 + i * ((half + 30) * 2 / 8);
    drawLantern(ctx, x, -34, i % 3, 0.8, state.time + i);
  }
  ctx.restore();
}

function drawGridSlots(ctx, state) {
  ctx.save();
  ctx.strokeStyle = 'rgba(248,250,252,0.65)'; ctx.lineWidth = 4;
  for (let row = 0; row < 4; row++) {
    for (const col of [-38, 38]) {
      const idx = state.track.points.length - 18 - row * 8;
      const p = state.track.points[idx];
      ctx.save();
      ctx.translate(p.x + p.nx * col, p.y + p.ny * col);
      ctx.rotate(Math.atan2(p.ty, p.tx));
      ctx.strokeRect(-30, -20, 60, 40);
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawPickups(ctx, state) {
  for (const pad of state.pads) {
    ctx.save();
    ctx.translate(pad.x, pad.y); ctx.rotate(pad.angle);
    const pulse = 0.75 + Math.sin(state.time * 6) * 0.25;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#0ea5e9';
    roundRect(ctx, -34, -30, 68, 60, 10); ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#e0f2fe';
    for (const off of [-16, 4]) {
      ctx.beginPath();
      ctx.moveTo(off, -18); ctx.lineTo(off + 20, 0); ctx.lineTo(off, 18); ctx.lineTo(off + 8, 0);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }
  for (const box of state.boxes) {
    if (!box.active) continue;
    const bob = Math.sin(state.time * 3.2 + box.spin) * 5;
    ctx.save();
    ctx.translate(box.x, box.y + bob);
    ctx.rotate(Math.sin(state.time * 2 + box.spin) * 0.18);
    ctx.shadowColor = '#f0abfc'; ctx.shadowBlur = 22;
    const grad = ctx.createLinearGradient(-20, -20, 20, 20);
    grad.addColorStop(0, '#fdf4ff'); grad.addColorStop(0.5, '#e879f9'); grad.addColorStop(1, '#a21caf');
    ctx.fillStyle = grad;
    roundRect(ctx, -20, -20, 40, 40, 9); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; roundRect(ctx, -20, -20, 40, 40, 9); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '900 27px system-ui, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('?', 0, 2);
    ctx.restore();
    // Ground ring so boxes read at speed.
    ctx.save();
    ctx.strokeStyle = 'rgba(240,171,252,0.55)'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.ellipse(box.x, box.y + 24, 24, 8, 0, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

function drawSlicks(ctx, state) {
  for (const s of state.slicks) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.fillStyle = 'rgba(15,23,42,0.88)';
    ctx.beginPath(); ctx.ellipse(0, 0, 30, 21, s.age, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(125,211,252,0.5)';
    ctx.beginPath(); ctx.ellipse(-8, -6, 12, 5, -0.4, 0, TAU); ctx.fill();
    ctx.restore();
  }
}

const LANTERN_COLOURS = ['#f59e0b', '#ef4444', '#ec4899'];
export function drawLantern(ctx, x, y, kind, scale, time) {
  const colour = LANTERN_COLOURS[kind % 3];
  ctx.save();
  ctx.translate(x, y); ctx.scale(scale, scale);
  ctx.rotate(Math.sin(time * 1.7 + x * 0.01) * 0.08);
  ctx.shadowColor = colour; ctx.shadowBlur = 26;
  ctx.fillStyle = colour;
  ctx.beginPath(); ctx.ellipse(0, 0, 13, 16, 0, 0, TAU); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(69,26,3,0.55)'; ctx.lineWidth = 1.6;
  for (const off of [-8, -4, 0, 4, 8]) {
    ctx.beginPath(); ctx.moveTo(off, -14); ctx.quadraticCurveTo(off * 1.25, 0, off, 14); ctx.stroke();
  }
  ctx.fillStyle = '#78350f';
  ctx.fillRect(-6, -19, 12, 5); ctx.fillRect(-6, 14, 12, 5);
  ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(0, 19); ctx.lineTo(0, 30); ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(-4, -5, 3.5, 6, -0.3, 0, TAU); ctx.fill();
  ctx.restore();
}

function drawScenery(ctx, state, cam, foreground) {
  for (const item of state.scenery) {
    const isLantern = item.kind === 'lantern';
    if (foreground !== isLantern) continue;
    if (!visible(cam, item.x, item.y)) continue;
    if (isLantern) {
      ctx.save();
      ctx.strokeStyle = '#3f2d1e'; ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(item.x, item.y + 34); ctx.lineTo(item.x, item.y - 6); ctx.stroke();
      ctx.restore();
      drawLantern(ctx, item.x, item.y - 18, Math.floor(item.hue * 3), 0.95, state.time + item.sway);
    } else if (item.kind === 'tree' || item.kind === 'pine') {
      drawTree(ctx, item);
    } else if (item.kind === 'stall') {
      drawStall(ctx, item);
    } else {
      drawHouse(ctx, item);
    }
  }
  if (!foreground) drawGrandstand(ctx, state);
}

function drawTree(ctx, item) {
  const s = item.scale;
  ctx.save(); ctx.translate(item.x, item.y);
  ctx.fillStyle = 'rgba(0,0,0,0.22)';
  ctx.beginPath(); ctx.ellipse(10 * s, 12 * s, 30 * s, 12 * s, 0, 0, TAU); ctx.fill();
  if (item.kind === 'pine') {
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = ['#14532d', '#166534', '#15803d'][i];
      ctx.beginPath();
      ctx.moveTo(0, (-52 + i * 22) * s);
      ctx.lineTo((30 - i * 6) * s, (6 + i * 16) * s);
      ctx.lineTo((-30 + i * 6) * s, (6 + i * 16) * s);
      ctx.closePath(); ctx.fill();
    }
  } else {
    ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-4 * s, 0, 8 * s, 22 * s);
    const greens = ['#1b7a43', '#22a35a', '#2fbf71'];
    for (let i = 0; i < 5; i++) {
      const a = item.rot + i * 1.256;
      ctx.fillStyle = greens[i % 3];
      ctx.beginPath();
      ctx.arc(Math.cos(a) * 16 * s, -18 * s + Math.sin(a) * 13 * s, (21 - i * 1.5) * s, 0, TAU);
      ctx.fill();
    }
    ctx.fillStyle = '#fda4af';
    for (let i = 0; i < 6; i++) {
      const a = item.rot * 3 + i * 1.7;
      ctx.beginPath(); ctx.arc(Math.cos(a) * 24 * s, -20 * s + Math.sin(a) * 16 * s, 3.2 * s, 0, TAU); ctx.fill();
    }
  }
  ctx.restore();
}

function drawStall(ctx, item) {
  const s = item.scale;
  const awnings = ['#dc2626', '#2563eb', '#d97706', '#059669'];
  ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(item.rot);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-34 * s + 8, -20 * s + 10, 68 * s, 46 * s);
  ctx.fillStyle = '#7c4a21'; ctx.fillRect(-34 * s, -20 * s, 68 * s, 46 * s);
  for (let i = 0; i < 6; i++) {
    ctx.fillStyle = i % 2 ? '#fff7ed' : awnings[Math.floor(item.hue * 4) % 4];
    ctx.fillRect((-36 + i * 12) * s, -30 * s, 12 * s, 26 * s);
  }
  ctx.fillStyle = '#fde68a';
  for (let i = 0; i < 8; i++) {
    ctx.beginPath(); ctx.arc((-26 + (i % 4) * 17) * s, (2 + Math.floor(i / 4) * 16) * s, 5 * s, 0, TAU); ctx.fill();
  }
  ctx.restore();
}

function drawHouse(ctx, item) {
  const s = item.scale;
  const roofs = ['#991b1b', '#9a3412', '#155e75', '#3b1470'];
  ctx.save(); ctx.translate(item.x, item.y); ctx.rotate(item.rot);
  ctx.fillStyle = 'rgba(0,0,0,0.25)'; ctx.fillRect(-38 * s + 9, -28 * s + 11, 76 * s, 58 * s);
  ctx.fillStyle = '#f5e6c8'; ctx.fillRect(-38 * s, -28 * s, 76 * s, 58 * s);
  ctx.fillStyle = roofs[Math.floor(item.hue * 4) % 4];
  ctx.beginPath();
  ctx.moveTo(-46 * s, -26 * s); ctx.lineTo(0, -58 * s); ctx.lineTo(46 * s, -26 * s);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fbbf24';
  ctx.fillRect(-24 * s, -8 * s, 14 * s, 14 * s);
  ctx.fillRect(12 * s, -8 * s, 14 * s, 14 * s);
  ctx.fillStyle = '#5b3a1e'; ctx.fillRect(-7 * s, 4 * s, 14 * s, 26 * s);
  ctx.restore();
}

function drawGrandstand(ctx, state) {
  // Crowd stand inside the home straight, flags waving.
  ctx.save();
  ctx.translate(430, 430); ctx.rotate(0.04);
  ctx.fillStyle = '#312e81'; roundRect(ctx, -260, -58, 520, 116, 14); ctx.fill();
  ctx.fillStyle = '#4338ca'; roundRect(ctx, -260, -58, 520, 30, 14); ctx.fill();
  ctx.fillStyle = '#fde68a'; ctx.font = '900 21px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.fillText('NIGHT MARKET GRAND PRIX', 0, -34);
  for (let row = 0; row < 3; row++) {
    for (let i = 0; i < 34; i++) {
      const bounce = Math.abs(Math.sin(state.time * 5 + i * 0.9 + row)) * 4;
      ctx.fillStyle = ['#fda4af', '#7dd3fc', '#fde68a', '#86efac', '#f0abfc'][(i + row * 2) % 5];
      ctx.beginPath();
      ctx.arc(-240 + i * 14.5, -8 + row * 24 - bounce, 5.5, 0, TAU);
      ctx.fill();
    }
  }
  ctx.restore();
}

function drawKartShadows(ctx, state) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,25,0.35)';
  for (const kart of state.karts) {
    ctx.beginPath();
    ctx.ellipse(kart.x + 7, kart.y + 11, 27, 15, kart.angle, 0, TAU);
    ctx.fill();
  }
  ctx.restore();
}

export function drawKart(ctx, state, kart) {
  ctx.save();
  ctx.translate(kart.x, kart.y);
  ctx.rotate(kart.angle);
  const flash = kart.invulnTime > 0 && kart.spinTime <= 0 && Math.floor(state.time * 14) % 2 === 0;
  ctx.globalAlpha = flash ? 0.45 : 1;
  // Wheels with steering on the front pair.
  ctx.fillStyle = '#111827';
  for (const [wx, wy, front] of [[15, -17, 1], [15, 17, 1], [-16, -18, 0], [-16, 18, 0]]) {
    ctx.save(); ctx.translate(wx, wy);
    if (front) ctx.rotate(kart.steerVis * 0.45);
    roundRect(ctx, -9, -5.5, 18, 11, 4); ctx.fill();
    ctx.fillStyle = '#475569'; ctx.beginPath(); ctx.arc(0, 0, 3.4, 0, TAU); ctx.fill();
    ctx.fillStyle = '#111827';
    ctx.restore();
  }
  // Body: nose cone, side pods, rear wing, seat and driver helmet.
  ctx.fillStyle = kart.trim;
  ctx.beginPath();
  ctx.moveTo(30, 0); ctx.quadraticCurveTo(28, -11, 12, -13);
  ctx.lineTo(-20, -15); ctx.quadraticCurveTo(-30, -14, -30, 0);
  ctx.quadraticCurveTo(-30, 14, -20, 15); ctx.lineTo(12, 13);
  ctx.quadraticCurveTo(28, 11, 30, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath();
  ctx.moveTo(27, 0); ctx.quadraticCurveTo(24, -8, 10, -10);
  ctx.lineTo(-18, -11); ctx.quadraticCurveTo(-25, -10, -25, 0);
  ctx.quadraticCurveTo(-25, 10, -18, 11); ctx.lineTo(10, 10);
  ctx.quadraticCurveTo(24, 8, 27, 0); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.beginPath(); ctx.ellipse(14, 0, 11, 4.6, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = kart.trim;
  roundRect(ctx, -34, -19, 9, 38, 3); ctx.fill();
  ctx.fillStyle = '#1e293b';
  roundRect(ctx, -16, -10, 22, 20, 7); ctx.fill();
  // Driver: suit shoulders, helmet with visor stripe.
  ctx.fillStyle = kart.trim;
  ctx.beginPath(); ctx.ellipse(-5, 0, 9, 10.5, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = kart.body;
  ctx.beginPath(); ctx.arc(-3, 0, 8.6, 0, TAU); ctx.fill();
  ctx.fillStyle = '#0f172a';
  ctx.beginPath(); ctx.ellipse(2.5, 0, 4.6, 6.4, 0, -1.2, 1.2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(-6, -3.5, 3, 2, -0.6, 0, TAU); ctx.fill();
  // Exhausts.
  ctx.fillStyle = '#64748b';
  ctx.fillRect(-31, -8, 6, 4); ctx.fillRect(-31, 4, 6, 4);
  ctx.restore();

  // Name plate and position marker, always upright.
  ctx.save();
  ctx.translate(kart.x, kart.y - 40);
  ctx.font = '800 13px system-ui, sans-serif';
  const label = kart.isPlayer ? `▼ YOU · ${kart.position}` : `${kart.name} · ${kart.position}`;
  const w = ctx.measureText(label).width + 16;
  ctx.fillStyle = kart.isPlayer ? 'rgba(180,83,9,0.92)' : 'rgba(15,23,42,0.72)';
  roundRect(ctx, -w / 2, -12, w, 22, 11); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(label, 0, 0);
  ctx.restore();

  if (kart.shieldTime > 0) {
    ctx.save();
    ctx.strokeStyle = 'rgba(125,211,252,0.9)'; ctx.lineWidth = 3.5;
    ctx.fillStyle = 'rgba(125,211,252,0.16)';
    ctx.beginPath(); ctx.arc(kart.x, kart.y, 40 + Math.sin(state.time * 7) * 2.5, 0, TAU);
    ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.75)';
    ctx.beginPath(); ctx.ellipse(kart.x - 15, kart.y - 19, 11, 5, -0.7, 0, TAU); ctx.fill();
    ctx.restore();
  }
  if (kart.spinTime > 0) {
    ctx.save();
    ctx.fillStyle = '#fde047'; ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
    for (let i = 0; i < 3; i++) {
      const a = state.time * 9 + i * TAU / 3;
      ctx.fillText('★', kart.x + Math.cos(a) * 26, kart.y - 30 + Math.sin(a) * 8);
    }
    ctx.restore();
  }
}

function drawSeekers(ctx, state) {
  for (const s of state.seekers) {
    drawLantern(ctx, s.x, s.y, 0, 1.15, state.time * 2);
    ctx.save();
    ctx.strokeStyle = 'rgba(250,204,21,0.7)'; ctx.lineWidth = 3;
    ctx.setLineDash([7, 7]);
    ctx.beginPath(); ctx.arc(s.x, s.y, 30 + Math.sin(state.time * 10) * 4, 0, TAU); ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, state) {
  for (const p of state.particles) {
    const alpha = 1 - p.age / p.life;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = p.colour;
    if (p.glow) { ctx.shadowColor = p.colour; ctx.shadowBlur = 12; }
    if (p.rect) {
      ctx.translate(p.x, p.y); ctx.rotate(p.age * 9 + p.x);
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
    } else {
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size * alpha + 0.6, 0, TAU); ctx.fill();
    }
    ctx.restore();
  }
}

function drawFloaters(ctx, state) {
  ctx.save();
  ctx.font = '900 19px system-ui, sans-serif'; ctx.textAlign = 'center';
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.age / 2.2);
    ctx.lineWidth = 5; ctx.strokeStyle = 'rgba(15,23,42,0.8)';
    const y = f.y - f.age * 34;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.colour; ctx.fillText(f.text, f.x, y);
  }
  ctx.restore();
}

export function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
