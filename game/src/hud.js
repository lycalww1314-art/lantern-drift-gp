// Heads-up display and screens: big readable position and lap counters,
// the item slot with its roulette, live standings, a minimap with every
// kart as a coloured dot, countdown lights, the title menu with the full
// grid, and the finish podium with times.

import { ITEMS, RACE, formatTime, ordinal } from './config.js';
import { roundRect, drawLantern } from './render.js';

const TAU = Math.PI * 2;

export function drawHud(ctx, state, w, h) {
  const player = state.karts[0];
  drawPositionBadge(ctx, player, w);
  drawLapBadge(ctx, state, player);
  drawItemSlot(ctx, state, player, w, h);
  drawStandings(ctx, state, w);
  drawMinimap(ctx, state, w, h);
  drawSpeedometer(ctx, player, w, h);
  drawDriftMeter(ctx, player, w, h);
  if (state.message && state.time < state.messageUntil) drawBanner(ctx, state.message, w, h);
  const tangent = state.track.points[player.sampleIndex];
  const headingDot = Math.cos(player.angle) * tangent.tx + Math.sin(player.angle) * tangent.ty;
  if (state.phase === 'racing' && headingDot < -0.55 && Math.abs(player.speed) > 60) {
    drawBanner(ctx, '⚠ WRONG WAY — T TO RESET', w, h);
  } else if (state.phase === 'racing' && player.surface === 'grass'
    && Math.abs(player.speed) < 40 && state.raceTime > 5) {
    drawBanner(ctx, 'STUCK? PRESS T', w, h);
  }
  if (state.phase === 'countdown') drawCountdown(ctx, state, w, h);
  ctx.save();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.font = '600 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('WASD drive · SHIFT drift · SPACE item · T reset to track · P pause · M mute', w / 2, h - 14);
  ctx.restore();
}

function panel(ctx, x, y, w, h, fill = 'rgba(15,18,40,0.78)') {
  ctx.save();
  ctx.fillStyle = fill;
  roundRect(ctx, x, y, w, h, 16); ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.45)'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 16); ctx.stroke();
  ctx.restore();
}

function drawPositionBadge(ctx, player, w) {
  panel(ctx, w - 196, 18, 178, 92);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fde68a'; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('POSITION', w - 107, 44);
  ctx.fillStyle = '#fff'; ctx.font = '900 52px system-ui, sans-serif';
  ctx.fillText(`${ordinal(player.position)}`, w - 122, 94);
  ctx.fillStyle = 'rgba(255,255,255,0.7)'; ctx.font = '800 22px system-ui, sans-serif';
  ctx.fillText('/ 8', w - 62, 94);
  ctx.restore();
}

function drawLapBadge(ctx, state, player) {
  panel(ctx, 18, 18, 216, 92);
  ctx.save();
  ctx.fillStyle = '#fde68a'; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText(player.lap >= RACE.laps ? 'FINAL LAP' : 'LAP', 38, 46);
  ctx.fillStyle = '#fff'; ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText(`${Math.min(player.lap, RACE.laps)} / ${RACE.laps}`, 36, 94);
  ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.font = '700 17px system-ui, sans-serif';
  ctx.fillText(formatTime(state.raceTime), 152, 52);
  ctx.fillStyle = 'rgba(255,255,255,0.6)'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText(player.bestLap ? `best ${formatTime(player.bestLap)}` : 'best --:--.-', 152, 76);
  ctx.restore();
}

export function drawItemIcon(ctx, item, x, y, size, time = 0) {
  const info = ITEMS[item];
  ctx.save(); ctx.translate(x, y);
  if (info.icon === 'flame' || info.icon === 'flame3') {
    const flames = info.icon === 'flame3' ? [-size * 0.55, 0, size * 0.55] : [0];
    for (const off of flames) {
      ctx.save(); ctx.translate(off, 0);
      const flicker = 1 + Math.sin(time * 13 + off) * 0.12;
      ctx.scale(1, flicker);
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, -size);
      ctx.quadraticCurveTo(size * 0.75, -size * 0.1, size * 0.45, size * 0.7);
      ctx.quadraticCurveTo(0, size, -size * 0.45, size * 0.7);
      ctx.quadraticCurveTo(-size * 0.75, -size * 0.1, 0, -size);
      ctx.fill();
      ctx.fillStyle = '#fde047';
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.35);
      ctx.quadraticCurveTo(size * 0.4, size * 0.25, size * 0.22, size * 0.68);
      ctx.quadraticCurveTo(0, size * 0.85, -size * 0.22, size * 0.68);
      ctx.quadraticCurveTo(-size * 0.4, size * 0.25, 0, -size * 0.35);
      ctx.fill();
      ctx.restore();
    }
  } else if (info.icon === 'bubble') {
    ctx.strokeStyle = '#7dd3fc'; ctx.lineWidth = size * 0.16;
    ctx.fillStyle = 'rgba(125,211,252,0.25)';
    ctx.beginPath(); ctx.arc(0, 0, size * 0.85, 0, TAU); ctx.fill(); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.beginPath(); ctx.ellipse(-size * 0.34, -size * 0.4, size * 0.3, size * 0.15, -0.7, 0, TAU); ctx.fill();
  } else if (info.icon === 'drop') {
    ctx.fillStyle = '#1e293b';
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.quadraticCurveTo(size * 0.8, size * 0.25, size * 0.55, size * 0.62);
    ctx.quadraticCurveTo(0, size, -size * 0.55, size * 0.62);
    ctx.quadraticCurveTo(-size * 0.8, size * 0.25, 0, -size);
    ctx.fill();
    ctx.fillStyle = 'rgba(125,211,252,0.8)';
    ctx.beginPath(); ctx.ellipse(-size * 0.24, size * 0.34, size * 0.2, size * 0.11, -0.5, 0, TAU); ctx.fill();
  } else {
    drawLantern(ctx, 0, 0, 0, size / 17, time);
  }
  ctx.restore();
}

function drawItemSlot(ctx, state, player, w, h) {
  const x = 18, y = h - 150;
  panel(ctx, x, y, 196, 104, player.item ? 'rgba(88,28,135,0.85)' : 'rgba(15,18,40,0.78)');
  ctx.save();
  ctx.fillStyle = '#f0abfc'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('ITEM  [SPACE]', x + 18, y + 28);
  if (player.itemRolling > 0) {
    const order = ['boost', 'shield', 'slick', 'seeker', 'triple'];
    const shown = order[Math.floor(state.time * 14) % order.length];
    drawItemIcon(ctx, shown, x + 52, y + 66, 26, state.time);
    ctx.fillStyle = '#fff'; ctx.font = '800 18px system-ui, sans-serif';
    ctx.fillText('ROLLING…', x + 92, y + 72);
  } else if (player.item) {
    drawItemIcon(ctx, player.item, x + 52, y + 66, 26, state.time);
    ctx.fillStyle = '#fff'; ctx.font = '900 18px system-ui, sans-serif';
    const words = ITEMS[player.item].label.split(' ');
    ctx.fillText(words[0], x + 92, y + 60);
    ctx.fillText(words.slice(1).join(' '), x + 92, y + 84);
  } else {
    ctx.fillStyle = 'rgba(255,255,255,0.55)'; ctx.font = '700 17px system-ui, sans-serif';
    ctx.fillText('hit a ? box', x + 20, y + 70);
  }
  if (player.shieldTime > 0) {
    ctx.fillStyle = '#7dd3fc'; ctx.font = '800 13px system-ui, sans-serif';
    ctx.fillText(`🫧 ${player.shieldTime.toFixed(0)}s`, x + 140, y + 28);
  }
  ctx.restore();
}

function drawStandings(ctx, state, w) {
  const x = w - 196, y = 124;
  panel(ctx, x, y, 178, 8 * 27 + 40);
  ctx.save();
  ctx.fillStyle = '#fde68a'; ctx.font = '800 15px system-ui, sans-serif';
  ctx.fillText('STANDINGS', x + 16, y + 26);
  const standings = state.standings || state.karts;
  standings.forEach((kart, i) => {
    const rowY = y + 52 + i * 27;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(245,158,11,0.35)';
      roundRect(ctx, x + 8, rowY - 17, 162, 24, 7); ctx.fill();
    }
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(x + 24, rowY - 5, 8, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.7)'; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = kart.isPlayer ? '900 16px system-ui, sans-serif' : '700 16px system-ui, sans-serif';
    ctx.fillText(`${i + 1}. ${kart.name}`, x + 40, rowY);
    ctx.fillStyle = 'rgba(255,255,255,0.65)'; ctx.font = '600 13px system-ui, sans-serif';
    ctx.textAlign = 'right';
    const leader = standings[0];
    const gap = i === 0 ? 'LEADER' : kart.finished ? formatTime(kart.finishTime)
      : `+${Math.max(0, (leader.totalProgress - kart.totalProgress) * 0.028).toFixed(1)}s`;
    ctx.fillText(gap, x + 166, rowY);
    ctx.textAlign = 'left';
  });
  ctx.restore();
}

function drawMinimap(ctx, state, w, h) {
  const mw = 218, mh = 150, x = w - mw - 18, y = h - mh - 46;
  panel(ctx, x, y, mw, mh, 'rgba(10,26,20,0.8)');
  const pts = state.track.points;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) { minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x); minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y); }
  const sx = (mw - 28) / (maxX - minX), sy = (mh - 28) / (maxY - minY);
  const s = Math.min(sx, sy);
  const ox = x + mw / 2 - (minX + maxX) / 2 * s;
  const oy = y + mh / 2 - (minY + maxY) / 2 * s;
  ctx.save();
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(ox + p.x * s, oy + p.y * s) : ctx.lineTo(ox + p.x * s, oy + p.y * s)));
  ctx.closePath();
  ctx.strokeStyle = '#e2e8f0'; ctx.lineWidth = 9; ctx.lineJoin = 'round'; ctx.stroke();
  ctx.strokeStyle = '#475569'; ctx.lineWidth = 5.5; ctx.stroke();
  // Start line tick.
  ctx.fillStyle = '#fff';
  ctx.fillRect(ox + pts[0].x * s - 2, oy + pts[0].y * s - 7, 4, 14);
  for (const kart of state.karts) {
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(ox + kart.x * s, oy + kart.y * s, kart.isPlayer ? 7 : 5.5, 0, TAU); ctx.fill();
    ctx.strokeStyle = kart.isPlayer ? '#fff' : 'rgba(15,23,42,0.8)';
    ctx.lineWidth = kart.isPlayer ? 2.6 : 1.6; ctx.stroke();
  }
  ctx.restore();
}

function drawSpeedometer(ctx, player, w, h) {
  const kmh = Math.round(Math.abs(player.speed) * 0.36);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = player.boostTime > 0 ? '#fb923c' : '#fff';
  ctx.font = '900 40px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.6)'; ctx.shadowBlur = 8;
  ctx.fillText(String(kmh), w / 2 + 252, h - 58);
  ctx.font = '700 14px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText('km/h', w / 2 + 252, h - 34);
  ctx.restore();
}

function drawDriftMeter(ctx, player, w, h) {
  if (!player.drifting && player.driftCharge <= 0) return;
  const bw = 260, x = w / 2 - bw / 2, y = h - 96;
  ctx.save();
  ctx.fillStyle = 'rgba(15,18,40,0.8)';
  roundRect(ctx, x - 8, y - 26, bw + 16, 52, 13); ctx.fill();
  ctx.fillStyle = '#e2e8f0'; ctx.font = '800 14px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText(player.driftTier === 2 ? 'DRIFT BOOST MAX — RELEASE!' : player.driftTier === 1 ? 'DRIFT BOOST READY — RELEASE!' : 'DRIFTING… HOLD IT', w / 2, y - 6);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x, y + 4, bw, 13, 7); ctx.fill();
  const fill = Math.min(1, player.driftCharge / (RACE.driftChargeSeconds * 1.9));
  ctx.fillStyle = player.driftTier === 2 ? '#f0abfc' : player.driftTier === 1 ? '#38bdf8' : '#f8fafc';
  if (fill > 0.02) { roundRect(ctx, x, y + 4, bw * fill, 13, 7); ctx.fill(); }
  ctx.fillStyle = '#fff';
  ctx.fillRect(x + bw / 1.9 - 1.5, y + 1, 3, 19);
  ctx.restore();
}

function drawBanner(ctx, text, w, h) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.lineWidth = 10; ctx.strokeStyle = 'rgba(49,10,60,0.85)';
  ctx.strokeText(text, w / 2, h * 0.30);
  ctx.fillStyle = '#fde047';
  ctx.fillText(text, w / 2, h * 0.30);
  ctx.restore();
}

function drawCountdown(ctx, state, w, h) {
  const remaining = state.countdown;
  const lit = remaining > 2.4 ? 1 : remaining > 1.6 ? 2 : remaining > 0.8 ? 3 : 3;
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,30,0.55)';
  roundRect(ctx, w / 2 - 230, h * 0.16, 460, 186, 22); ctx.fill();
  ctx.strokeStyle = 'rgba(253,224,71,0.6)'; ctx.lineWidth = 3;
  roundRect(ctx, w / 2 - 230, h * 0.16, 460, 186, 22); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 30px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('READY…', w / 2, h * 0.16 + 44);
  for (let i = 0; i < 3; i++) {
    const x = w / 2 - 84 + i * 84, y = h * 0.16 + 102;
    ctx.fillStyle = i < lit ? '#ef4444' : '#3f3f46';
    if (i < lit) { ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 26; }
    ctx.beginPath(); ctx.arc(x, y, 30, 0, TAU); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(x - 10, y - 11, 9, 6, -0.6, 0, TAU); ctx.fill();
  }
  ctx.fillStyle = '#fde68a'; ctx.font = '700 16px system-ui, sans-serif';
  ctx.fillText('Press W just before lights-out: ROCKET START', w / 2, h * 0.16 + 152);
  ctx.fillStyle = 'rgba(255,255,255,0.75)'; ctx.font = '600 14px system-ui, sans-serif';
  ctx.fillText('Hold it from the first light and you bog down', w / 2, h * 0.16 + 172);
  ctx.restore();
}

export function drawMenu(ctx, state, w, h) {
  // Dusk sky wash over the live grid scene.
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(30,27,75,0.72)');
  grad.addColorStop(0.45, 'rgba(30,27,75,0.18)');
  grad.addColorStop(1, 'rgba(15,18,40,0.55)');
  ctx.fillStyle = grad; ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.textAlign = 'center';
  for (let i = 0; i < 11; i++) {
    const x = (w / 12) * (i + 0.5);
    const y = 44 + Math.sin(i * 1.3) * 12;
    ctx.strokeStyle = 'rgba(253,224,71,0.5)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, y - 16); ctx.stroke();
    drawLantern(ctx, x, y, i % 3, 1.05, state.time + i * 0.7);
  }
  ctx.font = '900 76px system-ui, sans-serif';
  ctx.lineWidth = 13; ctx.strokeStyle = 'rgba(69,10,60,0.9)';
  ctx.strokeText('LANTERN DRIFT GP', w / 2, 158);
  const titleGrad = ctx.createLinearGradient(w / 2 - 380, 0, w / 2 + 380, 0);
  titleGrad.addColorStop(0, '#fde047'); titleGrad.addColorStop(0.5, '#fb923c'); titleGrad.addColorStop(1, '#f472b6');
  ctx.fillStyle = titleGrad;
  ctx.fillText('LANTERN DRIFT GP', w / 2, 158);
  ctx.fillStyle = '#fff'; ctx.font = '700 23px system-ui, sans-serif';
  ctx.shadowColor = 'rgba(0,0,0,0.7)'; ctx.shadowBlur = 8;
  ctx.fillText('Eight karts · three laps · one night-market crown', w / 2, 198);
  ctx.shadowBlur = 0;
  // How to play card, kept low so the grid stays in view.
  panel(ctx, w / 2 - 370, h - 196, 740, 76, 'rgba(15,18,40,0.88)');
  ctx.fillStyle = '#fff'; ctx.font = '600 18px system-ui, sans-serif';
  ctx.fillText('WASD / arrows drive · hold SHIFT + steer to drift, release for boost', w / 2, h - 166);
  ctx.fillText('SPACE item · ? boxes favour racers behind · T resets · cut the SHORTCUT', w / 2, h - 138);
  // Start button.
  const pulse = 1 + Math.sin(state.time * 4) * 0.025;
  ctx.save();
  ctx.translate(w / 2, h - 76); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#dc2626';
  roundRect(ctx, -190, -34, 380, 68, 34); ctx.fill();
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3.5;
  roundRect(ctx, -190, -34, 380, 68, 34); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 30px system-ui, sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText('▶  START RACE', 0, 2);
  ctx.restore();
  ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 16px system-ui, sans-serif';
  ctx.fillText('or press ENTER', w / 2, h - 22);
  ctx.restore();
}

export function drawResults(ctx, state, w, h) {
  const player = state.karts[0];
  ctx.save();
  ctx.fillStyle = 'rgba(12,12,34,0.62)'; ctx.fillRect(0, 0, w, h);
  const pw = 620, ph = 560, x = w / 2 - pw / 2, y = h / 2 - ph / 2;
  panel(ctx, x, y, pw, ph, 'rgba(24,20,58,0.95)');
  ctx.textAlign = 'center';
  ctx.font = '900 54px system-ui, sans-serif';
  ctx.fillStyle = player.position === 1 ? '#fde047' : '#fff';
  ctx.fillText(player.position === 1 ? '🏆 YOU WIN!' : `FINISHED ${ordinal(player.position)}`, w / 2, y + 72);
  ctx.font = '700 21px system-ui, sans-serif'; ctx.fillStyle = '#fde68a';
  ctx.fillText(`Your time ${formatTime(player.finishTime)} · best lap ${formatTime(player.bestLap)}`, w / 2, y + 108);
  const standings = state.standings || state.karts;
  standings.forEach((kart, i) => {
    const rowY = y + 150 + i * 42;
    if (kart.isPlayer) {
      ctx.fillStyle = 'rgba(245,158,11,0.35)';
      roundRect(ctx, x + 34, rowY - 27, pw - 68, 38, 10); ctx.fill();
    }
    ctx.fillStyle = i === 0 ? '#fde047' : 'rgba(255,255,255,0.85)';
    ctx.font = '900 24px system-ui, sans-serif'; ctx.textAlign = 'left';
    ctx.fillText(`${i + 1}`, x + 56, rowY);
    ctx.fillStyle = kart.body;
    ctx.beginPath(); ctx.arc(x + 104, rowY - 8, 13, 0, TAU); ctx.fill();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = kart.isPlayer ? '900 24px system-ui, sans-serif' : '700 24px system-ui, sans-serif';
    ctx.fillText(`${kart.driver}${kart.isPlayer ? ' (YOU)' : ''}`, x + 130, rowY);
    ctx.textAlign = 'right'; ctx.fillStyle = 'rgba(255,255,255,0.8)'; ctx.font = '600 21px system-ui, sans-serif';
    ctx.fillText(kart.finished ? formatTime(kart.finishTime) : `lap ${Math.min(kart.lap, RACE.laps)} · still racing`, x + pw - 56, rowY);
    ctx.textAlign = 'center';
  });
  const by = y + ph - 58;
  ctx.fillStyle = '#dc2626';
  roundRect(ctx, w / 2 - 180, by - 30, 360, 60, 30); ctx.fill();
  ctx.strokeStyle = '#fde047'; ctx.lineWidth = 3;
  roundRect(ctx, w / 2 - 180, by - 30, 360, 60, 30); ctx.stroke();
  ctx.fillStyle = '#fff'; ctx.font = '900 26px system-ui, sans-serif'; ctx.textBaseline = 'middle';
  ctx.fillText('↻  RACE AGAIN (R)', w / 2, by + 2);
  ctx.restore();
}

export function drawPaused(ctx, w, h) {
  ctx.save();
  ctx.fillStyle = 'rgba(10,10,30,0.6)'; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = '#fff'; ctx.font = '900 52px system-ui, sans-serif'; ctx.textAlign = 'center';
  ctx.fillText('PAUSED', w / 2, h / 2 - 10);
  ctx.font = '600 21px system-ui, sans-serif'; ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillText('Press P to keep racing · R to restart', w / 2, h / 2 + 34);
  ctx.restore();
}
