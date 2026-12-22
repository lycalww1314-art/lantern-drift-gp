// Deterministic screenshot staging (?shot=grid|drift|final|finish): each
// scene is the real simulation driven to a real moment — the starting
// grid under the gantry, a drift-boost duel for an item box, the final
// lap through the shortcut, and the podium after crossing first.

import { stepRace, startCountdown, updatePositions, burst } from './race.js';
import { sampleAt } from './track.js';

const IDLE = { steer: 0, throttle: 0, drift: false, useItem: false };
const FULL = { steer: 0, throttle: 1, drift: false, useItem: false };

// Drive the player with the same racing-line logic the AI uses, so staged
// scenes are genuinely raced, not teleported tableaux.
export function autopilotInput(state) {
  const kart = state.karts[0];
  const target = sampleAt(state.track, kart.sampleIndex + 30, 0);
  const desired = Math.atan2(target.y - kart.y, target.x - kart.x);
  const turn = Math.atan2(Math.sin(desired - kart.angle), Math.cos(desired - kart.angle));
  return {
    steer: Math.max(-1, Math.min(1, turn * 2.2)),
    throttle: Math.abs(turn) > 0.85 && kart.speed > 230 ? 0.2 : 1,
    drift: Math.abs(turn) > 0.55 && kart.speed > 215,
    useItem: false,
  };
}

export function simulateSeconds(state, seconds, inputFn = autopilotInput) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) stepRace(state, dt, inputFn(state));
  state.events.length = 0;
}

export function stageShot(state, shot) {
  if (shot === 'grid') {
    state.phase = 'menu';
    updatePositions(state);
    // Idle revs: a breath of exhaust smoke on the grid.
    for (const kart of state.karts) burst(state, kart.x - 30, kart.y, 'rgba(226,232,240,0.8)', 3, 40);
    return;
  }
  startCountdown(state);
  simulateSeconds(state, 3.7, () => IDLE); // lights out
  if (shot === 'drift') {
    simulateSeconds(state, 8.5);
    const player = state.karts[0];
    player.item = 'seeker'; player.itemRolling = 0;
    player.boostTime = 1.2; player.boostPower = 0.9;
    player.drifting = true; player.driftCharge = 1.5; player.driftTier = 1;
    simulateSeconds(state, 0.35, () => ({ steer: 1, throttle: 1, drift: true, useItem: false }));
    state.message = 'DRIFT BOOST!';
    state.messageUntil = state.time + 3;
  } else if (shot === 'final') {
    // Race genuinely until the player is deep into the final lap near
    // the hairpin, then hand them a seeker for the run home.
    let guard = 0;
    while (guard++ < 60 * 240) {
      // Nine-tenths pace keeps the pack honest and close for the photo.
      const input = autopilotInput(state);
      if (state.karts[0].speed > 265) input.throttle = 0;
      if (state.karts[0].item && state.karts[0].position > 2) input.useItem = true;
      stepRace(state, 1 / 60, input);
      const p = state.karts[0];
      const frac = p.sampleIndex / state.track.points.length;
      if (p.lap >= 3 && frac > 0.80 && frac < 0.90) break;
      if (state.phase === 'finished') break;
    }
    const player = state.karts[0];
    if (!player.item) player.item = 'seeker';
    player.shieldTime = 6;
    state.message = 'FINAL LAP!';
    state.messageUntil = state.time + 3;
    simulateSeconds(state, 0.25);
  } else if (shot === 'finish') {
    let guard = 0;
    while (state.phase !== 'finished' && guard++ < 60 * 300) {
      const input = autopilotInput(state);
      const p = state.karts[0];
      if (p.item && p.position > 1) input.useItem = true;
      stepRace(state, 1 / 60, input);
    }
    simulateSeconds(state, 0.6, () => FULL);
  }
  state.events.length = 0;
  updatePositions(state);
}
