// Race simulation: kart physics with drift charging, seven AI rivals who
// follow racing lines and use their items, pickups, projectiles, laps,
// positions and the finish. Rendering and sound only read this state.

import { RACERS, RACE, rollItem } from './config.js';
import { buildTrack, buildPickups, buildScenery, nearestSample, sampleAt, surfaceAt, seededRandom } from './track.js';

const TAU = Math.PI * 2;
export const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

export function createRace(seed = 7) {
  const rand = seededRandom(seed);
  const track = buildTrack();
  const { boxes, pads } = buildPickups(track);
  const scenery = buildScenery(track, seededRandom(seed * 31 + 5));
  const karts = RACERS.map((r, i) => makeKart(r, i, track));
  return {
    seed, rand, track, boxes, pads, scenery, karts,
    phase: 'menu',           // menu | countdown | racing | finished
    countdown: RACE.countdownSeconds,
    time: 0, raceTime: 0,
    slicks: [], seekers: [], particles: [], floaters: [],
    events: [],              // drained by audio/HUD each frame
    playerFinishedAt: null,
    message: '', messageUntil: 0,
    shake: 0,
  };
}

function makeKart(racer, i, track) {
  // Two-by-four starting grid just behind the line, player in slot 5 so
  // there is a field to fight through from the first corner.
  const order = [4, 0, 1, 2, 3, 5, 6, 7][i];
  const row = Math.floor(order / 2), col = order % 2;
  const index = track.points.length - 18 - row * 8;
  const s = sampleAt(track, index, col === 0 ? -38 : 38);
  return {
    ...racer, id: i, isPlayer: i === 0,
    x: s.x, y: s.y, angle: s.angle, vx: 0, vy: 0, speed: 0,
    sampleIndex: ((index % track.points.length) + track.points.length) % track.points.length,
    lap: 1, progress: -row * 8 - 18, totalProgress: -row * 8 - 18,
    position: order + 1, finished: false, finishTime: null, bestLap: null, lapStart: 0,
    item: null, itemRolling: 0, boostTime: 0, boostPower: 0,
    shieldTime: 0, spinTime: 0, spinDir: 1, invulnTime: 0,
    drifting: false, driftDir: 0, driftCharge: 0, driftTier: 0,
    offroad: false, surface: 'asphalt', wheelSpin: 0, steerVis: 0,
    aiLane: (i % 3 - 1) * 34, aiWobble: i * 1.7, aiItemDelay: 0, aiMistake: 0,
    stuckTime: 0, lastProgress: 0,
    startPressAt: null, boggedTime: 0, resetCooldown: 0,
  };
}

export function startCountdown(state) {
  const fresh = createRace(state.seed);
  Object.assign(state, fresh, { phase: 'countdown', countdown: RACE.countdownSeconds });
  state.events.push({ type: 'countdown' });
}

export function playerKart(state) { return state.karts[0]; }

export function say(state, text, seconds = 2.2) {
  state.message = text;
  state.messageUntil = state.time + seconds;
}

// Put a stranded kart back on the centre line at its current progress:
// facing the right way, stationary, briefly invulnerable. Progress and
// lap are untouched, so resetting can never gain ground — it only trades
// a standstill restart for being stuck in the grass facing backwards.
export function resetToTrack(state, kart) {
  if (state.phase !== 'racing' || kart.finished || kart.resetCooldown > 0) return false;
  const s = sampleAt(state.track, kart.sampleIndex, 0);
  kart.x = s.x; kart.y = s.y; kart.angle = s.angle;
  kart.vx = 0; kart.vy = 0; kart.speed = 0;
  kart.lateral = 0; kart.surface = 'asphalt'; kart.offroad = false;
  kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
  kart.boostTime = 0; kart.spinTime = 0; kart.boggedTime = 0;
  kart.invulnTime = Math.max(kart.invulnTime, 1.2);
  kart.resetCooldown = 2;
  kart.lastProgress = state.raceTime;
  burst(state, kart.x, kart.y, '#fde68a', 14, 170);
  if (kart.isPlayer) {
    say(state, 'BACK ON TRACK', 1.2);
    state.events.push({ type: 'reset' });
  }
  return true;
}

// One simulation step. `input` is the player's controls; AI karts decide
// their own inside aiControls.
export function stepRace(state, dt, input) {
  state.time += dt;
  if (state.phase === 'countdown') {
    // Rocket start: the moment you first press the throttle is remembered.
    // Press inside the final window and hold for a boost off the line;
    // hold it from the first light and the engine bogs down instead.
    // Releasing clears the press, so you can lift and try again.
    const player = state.karts[0];
    if (input && input.throttle > 0) {
      if (player.startPressAt === null) player.startPressAt = state.countdown;
    } else player.startPressAt = null;
    const before = Math.ceil(state.countdown);
    state.countdown -= dt;
    if (Math.ceil(state.countdown) !== before && state.countdown > 0) state.events.push({ type: 'countBeep' });
    if (state.countdown <= 0) {
      state.phase = 'racing';
      state.events.push({ type: 'go' });
      for (const k of state.karts) k.lapStart = 0;
      // Some rivals nail their start too, so the field leaves together.
      for (const k of state.karts.slice(1)) {
        if (state.rand() < 0.35) { k.boostTime = 0.55 + state.rand() * 0.35; k.boostPower = 0.6; }
      }
      if (player.startPressAt !== null && input && input.throttle > 0
        && player.startPressAt <= RACE.rocketWindowSeconds) {
        player.boostTime = RACE.rocketBoostSeconds;
        player.boostPower = 0.85;
        say(state, 'ROCKET START!', 1.4);
        state.events.push({ type: 'rocket' });
      } else if (player.startPressAt !== null && input && input.throttle > 0
        && player.startPressAt > 1.6) {
        player.boggedTime = RACE.boggedSeconds;
        say(state, 'BOGGED DOWN!', 1.4);
        state.events.push({ type: 'bogged' });
      } else say(state, 'GO!', 1.1);
      player.startPressAt = null;
    }
    updateParticles(state, dt);
    return;
  }
  if (state.phase !== 'racing' && state.phase !== 'finished') { updateParticles(state, dt); return; }
  state.raceTime += dt;

  for (const kart of state.karts) {
    const controls = kart.isPlayer && !kart.finished ? input : aiControls(state, kart, dt);
    driveKart(state, kart, controls, dt);
  }
  collideKarts(state);
  updatePickups(state, dt);
  updateProjectiles(state, dt);
  updateParticles(state, dt);
  updatePositions(state);
  checkFinish(state);
  state.shake = Math.max(0, state.shake - dt * 2.4);
}

function driveKart(state, kart, c, dt) {
  const track = state.track;
  kart.boostTime = Math.max(0, kart.boostTime - dt);
  kart.shieldTime = Math.max(0, kart.shieldTime - dt);
  kart.invulnTime = Math.max(0, kart.invulnTime - dt);
  kart.boggedTime = Math.max(0, kart.boggedTime - dt);
  kart.resetCooldown = Math.max(0, kart.resetCooldown - dt);
  if (kart.itemRolling > 0) {
    kart.itemRolling -= dt;
    if (kart.itemRolling <= 0) {
      kart.item = rollItem(kart.position, state.rand);
      if (kart.isPlayer) state.events.push({ type: 'itemReady', item: kart.item });
      kart.aiItemDelay = 0.8 + state.rand() * 2.4 / kart.aggression;
    }
  }

  const forwardSpeed = kart.vx * Math.cos(kart.angle) + kart.vy * Math.sin(kart.angle);
  kart.speed = forwardSpeed;

  if (kart.spinTime > 0) {
    // A hit spins you exactly once: one full turn, speed scrubbed, then
    // brief invulnerability so a second hit cannot chain-stun you.
    kart.spinTime -= dt;
    kart.angle += kart.spinDir * (TAU / RACE.spinSeconds) * dt;
    kart.vx *= Math.pow(0.12, dt); kart.vy *= Math.pow(0.12, dt);
    kart.drifting = false; kart.driftCharge = 0;
    moveKart(state, kart, dt);
    return;
  }

  const boosting = kart.boostTime > 0;
  let top = boosting ? RACE.boostSpeed * (0.92 + kart.boostPower * 0.16)
    : RACE.topSpeed * kart.skill * (kart.isPlayer ? 1 : (kart.aiPace || 1));
  if (kart.surface === 'grass') top = Math.min(top, RACE.offroadSpeed);
  if (kart.surface === 'dirt') top = Math.min(top, RACE.topSpeed * 0.94);
  if (kart.boggedTime > 0) top = Math.min(top, 170);

  // Steering: no turn at a standstill, full lock once rolling; drifting
  // turns harder and charges a boost the longer you hold the slide.
  const speedFactor = clamp(Math.abs(forwardSpeed) / 130, 0, 1);
  const wantDrift = c.drift && Math.abs(forwardSpeed) > 150 && c.steer !== 0;
  if (wantDrift && !kart.drifting) { kart.drifting = true; kart.driftDir = Math.sign(c.steer); kart.driftCharge = 0; }
  if (kart.drifting) {
    if (!c.drift || Math.abs(forwardSpeed) < 90) {
      releaseDrift(state, kart);
    } else {
      kart.driftCharge += dt * (c.steer === kart.driftDir ? 1.25 : 0.8);
      kart.driftTier = kart.driftCharge > RACE.driftChargeSeconds * 1.9 ? 2 : kart.driftCharge > RACE.driftChargeSeconds ? 1 : 0;
      if (state.rand() < 0.75) spawnDriftSparks(state, kart);
    }
  }
  const steerRate = RACE.steerRate * (kart.drifting ? RACE.driftSteerBonus : 1);
  kart.angle += c.steer * steerRate * speedFactor * dt * (forwardSpeed < -4 ? -1 : 1);
  kart.steerVis += ((c.steer || 0) - kart.steerVis) * Math.min(1, dt * 10);

  const fx = Math.cos(kart.angle), fy = Math.sin(kart.angle);
  if (c.throttle > 0) {
    const power = RACE.accel * (boosting ? 1.7 : 1) * (kart.boggedTime > 0 ? 0.35 : 1) * c.throttle;
    kart.vx += fx * power * dt; kart.vy += fy * power * dt;
  } else if (c.throttle < 0) {
    if (forwardSpeed > 24) { kart.vx -= fx * RACE.brake * dt; kart.vy -= fy * RACE.brake * dt; }
    else { kart.vx += fx * RACE.accel * 0.55 * c.throttle * dt; kart.vy += fy * RACE.accel * 0.55 * c.throttle * dt; }
  }
  if (boosting) { kart.vx += fx * 620 * dt; kart.vy += fy * 620 * dt; spawnFlame(state, kart); }

  // Grip: kill most sideways velocity, less while drifting so the kart
  // visibly slides; drag and the top-speed cap keep speeds readable.
  const rx = -fy, ry = fx;
  const lateralV = kart.vx * rx + kart.vy * ry;
  const grip = kart.drifting ? 2.1 : 8.5;
  kart.vx -= rx * lateralV * Math.min(1, grip * dt);
  kart.vy -= ry * lateralV * Math.min(1, grip * dt);
  const dragK = Math.pow(kart.surface === 'grass' ? 0.35 : 0.72, dt);
  kart.vx *= dragK; kart.vy *= dragK;
  const speedNow = Math.hypot(kart.vx, kart.vy);
  const cap = forwardSpeed < 0 ? RACE.reverseSpeed : top;
  if (speedNow > cap) { kart.vx *= cap / speedNow; kart.vy *= cap / speedNow; }

  kart.wheelSpin += forwardSpeed * dt * 0.09;
  moveKart(state, kart, dt);

  if (c.useItem) useItem(state, kart);
}

function moveKart(state, kart, dt) {
  kart.x += kart.vx * dt;
  kart.y += kart.vy * dt;
  const near = nearestSample(state.track, kart.x, kart.y, kart.sampleIndex);
  const n = state.track.points.length;
  let delta = near.index - kart.sampleIndex;
  if (delta > n / 2) delta -= n;
  if (delta < -n / 2) delta += n;
  // Only count sane per-step movement; a teleport can never fake a lap.
  delta = clamp(delta, -40, 40);
  kart.sampleIndex = near.index;
  kart.lateral = near.lateral;
  kart.surface = surfaceAt(state.track, kart.x, kart.y, near);
  kart.offroad = kart.surface === 'grass';
  const prevTotal = kart.totalProgress;
  kart.progress += delta;
  kart.totalProgress = (kart.lap - 1) * n + kart.progress;
  if (kart.progress >= n) {
    kart.progress -= n;
    kart.lap += 1;
    const lapTime = state.raceTime - kart.lapStart;
    if (kart.lap > 1 && lapTime > 5) kart.bestLap = kart.bestLap === null ? lapTime : Math.min(kart.bestLap, lapTime);
    kart.lapStart = state.raceTime;
    if (kart.isPlayer && kart.lap <= RACE.laps) {
      say(state, kart.lap === RACE.laps ? 'FINAL LAP!' : `LAP ${kart.lap} / ${RACE.laps}`, 1.8);
      state.events.push({ type: 'lap', lap: kart.lap });
    }
  } else if (kart.progress < -n * 0.5) {
    kart.progress += n; kart.lap = Math.max(1, kart.lap - 1);
  }
  kart.totalProgress = (kart.lap - 1) * n + kart.progress;
  if (kart.totalProgress > prevTotal + 1) kart.lastProgress = state.raceTime;
}

function releaseDrift(state, kart) {
  if (kart.driftTier > 0) {
    kart.boostTime = Math.max(kart.boostTime, kart.driftTier === 2 ? 1.5 : 0.85);
    kart.boostPower = Math.max(kart.boostPower, kart.driftTier === 2 ? 1 : 0.55);
    if (kart.isPlayer) state.events.push({ type: 'driftBoost', tier: kart.driftTier });
  }
  kart.drifting = false; kart.driftCharge = 0; kart.driftTier = 0;
}

export function useItem(state, kart) {
  if (!kart.item || kart.itemRolling > 0 || kart.spinTime > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'boost' || item === 'triple') {
    kart.boostTime = item === 'triple' ? 2.6 : 1.6;
    kart.boostPower = item === 'triple' ? 1 : 0.8;
    if (kart.isPlayer) state.events.push({ type: 'boost' });
  } else if (item === 'shield') {
    kart.shieldTime = 9;
    if (kart.isPlayer) state.events.push({ type: 'shield' });
  } else if (item === 'slick') {
    const bx = kart.x - Math.cos(kart.angle) * 34, by = kart.y - Math.sin(kart.angle) * 34;
    state.slicks.push({ x: bx, y: by, owner: kart.id, age: 0, life: 22 });
    if (kart.isPlayer) state.events.push({ type: 'drop' });
  } else if (item === 'seeker') {
    state.seekers.push({
      x: kart.x + Math.cos(kart.angle) * 30, y: kart.y + Math.sin(kart.angle) * 30,
      angle: kart.angle, speed: 430, owner: kart.id, age: 0, life: 7,
    });
    if (kart.isPlayer) state.events.push({ type: 'launch' });
  }
  return true;
}

export function hitKart(state, kart, source) {
  if (kart.invulnTime > 0 || kart.spinTime > 0 || kart.finished) return false;
  if (kart.shieldTime > 0) {
    kart.shieldTime = 0;
    kart.invulnTime = 1.2;
    burst(state, kart.x, kart.y, '#7dd3fc', 16, 190);
    if (kart.isPlayer) { say(state, 'SHIELD SAVED YOU!', 1.4); state.events.push({ type: 'shieldPop' }); }
    return true;
  }
  kart.spinTime = RACE.spinSeconds;
  kart.spinDir = state.rand() < 0.5 ? -1 : 1;
  kart.boostTime = 0;
  kart.invulnTime = RACE.spinSeconds + 1.1;
  burst(state, kart.x, kart.y, '#facc15', 18, 230);
  if (kart.isPlayer) {
    say(state, source === 'slick' ? 'INK SLICK! YOU SPUN OUT' : 'SEEKER LANTERN HIT!', 1.6);
    state.shake = 0.7;
    state.events.push({ type: 'hit' });
  } else if (source === 'seeker') {
    state.floaters.push({ x: kart.x, y: kart.y - 34, text: `${kart.name} SPUN!`, colour: '#fde68a', age: 0 });
  }
  return true;
}

// AI: chase a point on a personal racing line, brake for curvature, take
// the dirt shortcut sometimes, dodge slicks a little, use items with
// intent, and rubber-band gently so the pack stays a race, not a parade.
function aiControls(state, kart, dt) {
  const track = state.track;
  const n = track.points.length;
  const player = playerKart(state);
  const gap = (player.totalProgress - kart.totalProgress) / n; // laps ahead of AI
  let pace = kart.skill * (1 + clamp(gap * 0.34, -0.03, 0.09));
  if (kart.finished) pace = 0.55;
  kart.aiPace = pace / kart.skill;

  const lookAhead = 13 + Math.abs(kart.speed) * 0.045;
  let lane = kart.aiLane + Math.sin(state.raceTime * 0.35 + kart.aiWobble) * 11;
  // Occasional brave line through the dirt shortcut.
  const frac = kart.sampleIndex / n;
  const takesShortcut = (kart.id % 3 === 1) && frac > 0.24 && frac < 0.40;
  if (takesShortcut) lane = -58;
  const target = sampleAt(track, kart.sampleIndex + lookAhead, clamp(lane, -58, 58));
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const turn = wrapAngle(desired - kart.angle);
  const steer = clamp(turn * 2.1, -1, 1);

  const ahead = track.points[(kart.sampleIndex + 26) % n];
  const cornerSpeed = 370 * pace * clamp(1.24 - ahead.curve * 1.05, 0.66, 1.04);
  let throttle = kart.speed < cornerSpeed ? 1 : (kart.speed > cornerSpeed + 85 ? -0.4 : 0.68);
  if (kart.offroad) throttle = 1;

  // Slick avoidance: swerve if one sits right in the path.
  for (const s of state.slicks) {
    const dx = s.x - kart.x, dy = s.y - kart.y;
    const d2 = dx * dx + dy * dy;
    if (d2 < 120 * 120 && s.owner !== kart.id) {
      const side = Math.sign(dx * -Math.sin(kart.angle) + dy * Math.cos(kart.angle)) || 1;
      return { steer: clamp(steer - side * 0.8, -1, 1), throttle, drift: false, useItem: false };
    }
  }

  // Stuck recovery: reverse briefly, then rejoin.
  if (state.raceTime - kart.lastProgress > 3.2 && state.raceTime > 4) {
    kart.stuckTime += dt;
    if (kart.stuckTime < 0.9) return { steer: -steer, throttle: -1, drift: false, useItem: false };
    kart.lastProgress = state.raceTime; kart.stuckTime = 0;
  } else kart.stuckTime = 0;

  let use = false;
  if (kart.item && kart.itemRolling <= 0) {
    kart.aiItemDelay -= dt;
    if (kart.aiItemDelay <= 0) {
      if (kart.item === 'seeker') use = kart.position > 1;
      else if (kart.item === 'slick') use = kart.position < 8;
      else use = Math.abs(turn) < 0.5;
      if (!use) kart.aiItemDelay = 0.6;
    }
  }
  const drift = Math.abs(turn) > 0.42 && kart.speed > 200 && ahead.curve > 0.26;
  return { steer, throttle, drift, useItem: use };
}

function collideKarts(state) {
  const karts = state.karts;
  for (let i = 0; i < karts.length; i++) {
    for (let j = i + 1; j < karts.length; j++) {
      const a = karts[i], b = karts[j];
      const dx = b.x - a.x, dy = b.y - a.y;
      const d2 = dx * dx + dy * dy;
      if (d2 > 42 * 42 || d2 === 0) continue;
      const d = Math.sqrt(d2), push = (42 - d) / 2;
      const nx = dx / d, ny = dy / d;
      a.x -= nx * push; a.y -= ny * push;
      b.x += nx * push; b.y += ny * push;
      const rel = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
      if (rel < 0) {
        const impulse = -rel * 0.42;
        a.vx -= nx * impulse; a.vy -= ny * impulse;
        b.vx += nx * impulse; b.vy += ny * impulse;
        if ((a.isPlayer || b.isPlayer) && Math.abs(rel) > 90) {
          state.shake = Math.max(state.shake, 0.28);
          state.events.push({ type: 'bump' });
        }
      }
    }
  }
}

function updatePickups(state, dt) {
  for (const box of state.boxes) {
    if (!box.active) {
      box.timer -= dt;
      if (box.timer <= 0) box.active = true;
      continue;
    }
    for (const kart of state.karts) {
      if (kart.item || kart.itemRolling > 0 || kart.finished) continue;
      const dx = kart.x - box.x, dy = kart.y - box.y;
      if (dx * dx + dy * dy < 34 * 34) {
        box.active = false; box.timer = RACE.itemBoxRespawn;
        kart.itemRolling = 0.85;
        burst(state, box.x, box.y, '#f0abfc', 12, 150);
        if (kart.isPlayer) state.events.push({ type: 'pickup' });
        break;
      }
    }
  }
  for (const pad of state.pads) {
    for (const kart of state.karts) {
      const dx = kart.x - pad.x, dy = kart.y - pad.y;
      if (dx * dx + dy * dy < 46 * 46 && kart.boostTime < 0.55) {
        kart.boostTime = 0.95; kart.boostPower = Math.max(kart.boostPower, 0.7);
        if (kart.isPlayer) state.events.push({ type: 'pad' });
      }
    }
  }
  for (let i = state.slicks.length - 1; i >= 0; i--) {
    const s = state.slicks[i];
    s.age += dt;
    if (s.age > s.life) { state.slicks.splice(i, 1); continue; }
    if (s.age < 0.7) continue;
    for (const kart of state.karts) {
      if (kart.id === s.owner && s.age < 2.2) continue;
      const dx = kart.x - s.x, dy = kart.y - s.y;
      if (dx * dx + dy * dy < 30 * 30 && hitKart(state, kart, 'slick')) {
        state.slicks.splice(i, 1);
        break;
      }
    }
  }
}

function updateProjectiles(state, dt) {
  for (let i = state.seekers.length - 1; i >= 0; i--) {
    const s = state.seekers[i];
    s.age += dt;
    if (s.age > s.life) { burst(state, s.x, s.y, '#facc15', 10, 140); state.seekers.splice(i, 1); continue; }
    // Home on the nearest kart ahead of the owner in race order.
    const owner = state.karts[s.owner];
    let target = null, best = Infinity;
    for (const kart of state.karts) {
      if (kart.id === s.owner || kart.finished) continue;
      const aheadBy = kart.totalProgress - owner.totalProgress;
      if (aheadBy < -30) continue;
      const d = Math.hypot(kart.x - s.x, kart.y - s.y);
      if (d < best) { best = d; target = kart; }
    }
    if (target) {
      const desired = Math.atan2(target.y - s.y, target.x - s.x);
      s.angle += clamp(wrapAngle(desired - s.angle), -2.6 * dt, 2.6 * dt);
    }
    s.speed = Math.min(560, s.speed + 260 * dt);
    s.x += Math.cos(s.angle) * s.speed * dt;
    s.y += Math.sin(s.angle) * s.speed * dt;
    if (state.rand() < 0.8) {
      state.particles.push({ x: s.x, y: s.y, vx: -Math.cos(s.angle) * 40, vy: -Math.sin(s.angle) * 40, life: 0.35, age: 0, colour: '#fde68a', size: 4, glow: true });
    }
    let consumed = false;
    for (const kart of state.karts) {
      if (kart.id === s.owner && s.age < 0.5) continue;
      const dx = kart.x - s.x, dy = kart.y - s.y;
      if (dx * dx + dy * dy < 32 * 32) {
        hitKart(state, kart, 'seeker');
        burst(state, s.x, s.y, '#facc15', 16, 210);
        consumed = true;
        break;
      }
    }
    if (consumed) state.seekers.splice(i, 1);
  }
}

export function updatePositions(state) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalProgress - a.totalProgress;
  });
  sorted.forEach((kart, i) => { kart.position = i + 1; });
  state.standings = sorted;
  return sorted;
}

function checkFinish(state) {
  for (const kart of state.karts) {
    if (!kart.finished && kart.lap > RACE.laps) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) {
        state.phase = 'finished';
        state.playerFinishedAt = state.raceTime;
        state.events.push({ type: 'finish', position: kart.position });
        confetti(state, kart.x, kart.y);
      } else {
        state.floaters.push({ x: kart.x, y: kart.y - 40, text: `${kart.name} FINISHED`, colour: '#ffffff', age: 0 });
      }
    }
  }
  updatePositions(state);
}

// ---- particles -----------------------------------------------------------
export function burst(state, x, y, colour, count, speed) {
  for (let i = 0; i < count; i++) {
    const a = state.rand() * TAU, v = speed * (0.3 + state.rand() * 0.7);
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.45 + state.rand() * 0.4, age: 0, colour, size: 3 + state.rand() * 4, glow: true });
  }
}

function confetti(state, x, y) {
  const colours = ['#ffcf3f', '#fb7185', '#39c2d7', '#4ade80', '#f0abfc'];
  for (let i = 0; i < 130; i++) {
    const a = -Math.PI / 2 + (state.rand() - 0.5) * 1.9, v = 260 + state.rand() * 420;
    state.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1.4 + state.rand(), age: 0, colour: colours[i % colours.length], size: 4 + state.rand() * 5, gravity: 520, rect: true });
  }
}

function spawnFlame(state, kart) {
  const bx = kart.x - Math.cos(kart.angle) * 26, by = kart.y - Math.sin(kart.angle) * 26;
  state.particles.push({
    x: bx + (state.rand() - 0.5) * 10, y: by + (state.rand() - 0.5) * 10,
    vx: -Math.cos(kart.angle) * 190 + kart.vx * 0.35, vy: -Math.sin(kart.angle) * 190 + kart.vy * 0.35,
    life: 0.3, age: 0, colour: state.rand() < 0.5 ? '#fb923c' : '#facc15', size: 7 + state.rand() * 7, glow: true,
  });
}

function spawnDriftSparks(state, kart) {
  const colour = kart.driftTier === 2 ? '#f0abfc' : kart.driftTier === 1 ? '#38bdf8' : '#e2e8f0';
  const bx = kart.x - Math.cos(kart.angle) * 18, by = kart.y - Math.sin(kart.angle) * 18;
  state.particles.push({
    x: bx, y: by, vx: -kart.vx * 0.25 + (state.rand() - 0.5) * 90, vy: -kart.vy * 0.25 + (state.rand() - 0.5) * 90,
    life: 0.32, age: 0, colour, size: 3.5, glow: true,
  });
}

function updateParticles(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const p = state.particles[i];
    p.age += dt;
    if (p.age > p.life) { state.particles.splice(i, 1); continue; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.gravity) p.vy += p.gravity * dt;
    p.vx *= Math.pow(0.25, dt); p.vy *= Math.pow(0.25, dt);
  }
  for (let i = state.floaters.length - 1; i >= 0; i--) {
    state.floaters[i].age += dt;
    if (state.floaters[i].age > 2.2) state.floaters.splice(i, 1);
  }
}
