// The circuit: one closed spline through a lantern-lit night market.
// A long home straight past the grandstand, a lantern hairpin, a market
// chicane between the stalls, a lakeside sweeper, and a dirt shortcut
// that cuts the hairpin for drivers brave enough to leave the asphalt.

import { RACE } from './config.js';

// Control points of the centre line, clockwise from the start straight.
const CONTROL = [
  [0, 620], [520, 640], [980, 560], [1260, 300], [1240, -40],
  [980, -240], [700, -180], [560, 60], [300, 150], [60, 40],
  [-160, -180], [-520, -260], [-880, -160], [-1080, 140],
  [-980, 470], [-560, 620],
];

export function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t, t3 = t2 * t;
  return [
    0.5 * ((2 * p1[0]) + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * ((2 * p1[1]) + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

export function buildTrack(samplesPerSpan = 42) {
  const points = [];
  const n = CONTROL.length;
  for (let i = 0; i < n; i++) {
    const p0 = CONTROL[(i - 1 + n) % n], p1 = CONTROL[i];
    const p2 = CONTROL[(i + 1) % n], p3 = CONTROL[(i + 2) % n];
    for (let j = 0; j < samplesPerSpan; j++) {
      const [x, y] = catmullRom(p0, p1, p2, p3, j / samplesPerSpan);
      points.push({ x, y });
    }
  }
  // Tangents, normals, curvature and cumulative length for every sample.
  let length = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[(i - 1 + points.length) % points.length];
    const b = points[(i + 1) % points.length];
    const dx = b.x - a.x, dy = b.y - a.y;
    const m = Math.hypot(dx, dy) || 1;
    points[i].tx = dx / m; points[i].ty = dy / m;
    points[i].nx = -points[i].ty; points[i].ny = points[i].tx;
    const prev = points[(i - 1 + points.length) % points.length];
    length += Math.hypot(points[i].x - prev.x, points[i].y - prev.y);
    points[i].dist = length;
  }
  for (let i = 0; i < points.length; i++) {
    const a = points[(i - 6 + points.length) % points.length];
    const b = points[(i + 6) % points.length];
    const turn = Math.atan2(b.ty, b.tx) - Math.atan2(a.ty, a.tx);
    points[i].curve = Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn)));
  }
  return { points, length, width: RACE.trackWidth, half: RACE.trackWidth / 2 };
}

// Nearest centre-line sample near a kart's last known index. The window
// search keeps progress honest: you cannot gain a lap by reversing over
// the line, and the dirt shortcut still advances your progress.
export function nearestSample(track, x, y, hint, window = 90) {
  const pts = track.points, n = pts.length;
  let best = hint, bestD = Infinity;
  for (let k = -window; k <= window; k++) {
    const i = ((hint + k) % n + n) % n;
    const dx = x - pts[i].x, dy = y - pts[i].y;
    const d = dx * dx + dy * dy;
    if (d < bestD) { bestD = d; best = i; }
  }
  const p = pts[best];
  const lateral = (x - p.x) * p.nx + (y - p.y) * p.ny;
  return { index: best, lateral, distance: Math.sqrt(bestD) };
}

export function sampleAt(track, index, lateral = 0) {
  const pts = track.points, n = pts.length;
  const i = ((Math.round(index) % n) + n) % n;
  const p = pts[i];
  return { x: p.x + p.nx * lateral, y: p.y + p.ny * lateral, angle: Math.atan2(p.ty, p.tx), point: p };
}

// The dirt shortcut: a chord across the lantern hairpin (samples near the
// 700,-180 / 560,60 bend). Inside this quad the surface is packed dirt —
// nearly as fast as asphalt, but narrow and easy to overshoot.
export const SHORTCUT = {
  quad: [[905, -235], [760, -95], [470, 120], [585, 235]],
  entryIndexHint: 0.30, // fraction of lap, for the signpost
};

export function pointInQuad(x, y, quad) {
  let inside = false;
  for (let i = 0, j = quad.length - 1; i < quad.length; j = i++) {
    const [xi, yi] = quad[i], [xj, yj] = quad[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function surfaceAt(track, x, y, near) {
  if (Math.abs(near.lateral) <= track.half) return 'asphalt';
  if (pointInQuad(x, y, SHORTCUT.quad)) return 'dirt';
  return 'grass';
}

// Item-box rows and boost pads, placed by lap fraction so they sit on
// racing lines worth fighting for: after the hairpin, through the
// chicane, and on the run to the finish.
export function buildPickups(track) {
  const boxes = [];
  const rows = [0.10, 0.34, 0.55, 0.78, 0.905];
  for (const f of rows) {
    for (const lat of [-52, 0, 52]) {
      const s = sampleAt(track, f * track.points.length, lat);
      boxes.push({ x: s.x, y: s.y, active: true, timer: 0, spin: f * 9 + lat });
    }
  }
  const pads = [];
  for (const [f, lat] of [[0.045, -30], [0.46, 34], [0.66, -36], [0.885, 28]]) {
    const s = sampleAt(track, f * track.points.length, lat);
    pads.push({ x: s.x, y: s.y, angle: s.angle });
  }
  return { boxes, pads };
}

// Deterministic scenery scatter (seeded, so every load dresses the same
// market): lanterns hugging the kerbs, trees, stalls and houses kept clear
// of the asphalt, and the lake inside the western loop.
export function buildScenery(track, rand) {
  const items = [];
  const clear = (x, y, margin) => {
    for (let i = 0; i < track.points.length; i += 6) {
      const p = track.points[i];
      if ((x - p.x) ** 2 + (y - p.y) ** 2 < (track.half + margin) ** 2) return false;
    }
    return !pointInQuad(x, y, SHORTCUT.quad);
  };
  for (let i = 0; i < track.points.length; i += 14) {
    const p = track.points[i];
    for (const side of [-1, 1]) {
      if (rand() < 0.25) continue;
      const d = track.half + 34 + rand() * 26;
      items.push({ kind: 'lantern', x: p.x + p.nx * side * d, y: p.y + p.ny * side * d, hue: rand(), sway: rand() * 6.28 });
    }
  }
  const kinds = ['tree', 'tree', 'tree', 'stall', 'house', 'pine'];
  for (let tries = 0; tries < 900 && items.length < 340; tries++) {
    const x = -1350 + rand() * 2900, y = -560 + rand() * 1500;
    if (!clear(x, y, 55)) continue;
    const kind = kinds[Math.floor(rand() * kinds.length)];
    const rot = kind === 'tree' || kind === 'pine' ? rand() * 6.28 : (rand() - 0.5) * 0.5;
    items.push({ kind, x, y, hue: rand(), scale: 0.8 + rand() * 0.7, rot });
  }
  return items;
}

export function seededRandom(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
