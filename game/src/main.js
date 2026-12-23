// Lantern Drift GP — entry point. Fixed-step simulation, camera that
// leans into your speed, menu / countdown / race / podium flow, and the
// ?shot= staging used for the entry screenshots.

import { createRace, stepRace, startCountdown, playerKart, updatePositions, resetToTrack } from './race.js';
import { makeCamera, drawWorld } from './render.js';
import { drawHud, drawMenu, drawResults, drawPaused } from './hud.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot, autopilotInput } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);
const state = createRace(seed);
const sound = new SoundBank();
let paused = false;
let camera = null;

function resize() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.dataset.dpr = dpr;
}
window.addEventListener('resize', resize);
resize();

const shot = params.get('shot');
if (shot) stageShot(state, shot);
else updatePositions(state);

function announce(text) { status.textContent = text; }

const input = new Input(canvas, (action, x, y) => {
  sound.ensureStarted();
  if (action === 'start') {
    if (state.phase === 'menu' || state.phase === 'finished') beginRace();
  } else if (action === 'reset') {
    if (resetToTrack(state, playerKart(state))) announce('Back on track.');
  } else if (action === 'restart') {
    if (state.phase !== 'menu') beginRace();
  } else if (action === 'pause') {
    if (state.phase === 'racing' || state.phase === 'countdown') paused = !paused;
  } else if (action === 'mute') {
    announce(sound.toggleMute() ? 'Sound muted' : 'Sound on');
  } else if (action === 'pointer') {
    const w = window.innerWidth, h = window.innerHeight;
    if (state.phase === 'menu' && Math.abs(x - w / 2) < 210 && Math.abs(y - (h - 76)) < 48) beginRace();
    else if (state.phase === 'finished' && Math.abs(x - w / 2) < 200 && y > h / 2 + 160) beginRace();
  }
});

function beginRace() {
  paused = false;
  startCountdown(state);
  announce('Race starting. Three laps, eight karts. Good luck!');
}

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 120;

function frame(now) {
  requestAnimationFrame(frame);
  const dpr = Number(canvas.dataset.dpr || 1);
  const viewW = canvas.width / dpr, viewH = canvas.height / dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  let dt = Math.min(0.1, (now - last) / 1000);
  last = now;

  if (!paused && !shot) {
    accumulator += dt;
    const controls = input.read();
    let first = true;
    while (accumulator >= STEP) {
      // The item button is an edge, not a held state: only the first
      // sub-step of the frame may fire it.
      stepRace(state, STEP, first ? controls : { ...controls, useItem: false });
      first = false;
      accumulator -= STEP;
    }
  } else if (shot) {
    state.time += dt * 0.25; // lanterns sway, the scene itself is staged
  }

  for (const event of state.events.splice(0)) {
    sound.play(event);
    if (event.type === 'lap') announce(`Lap ${event.lap} of 3`);
    if (event.type === 'finish') announce(`Finished in position ${event.position} of 8`);
  }
  const player = playerKart(state);
  const racing = state.phase === 'racing' || state.phase === 'countdown';
  sound.updateEngine(player.speed, player.boostTime > 0, player.drifting, racing && !paused);
  sound.updateMusic(dt, state.phase === 'racing' && !paused);

  // Smooth camera: ease toward the speed-aware target each frame.
  const target = makeCamera(state, viewW, viewH);
  if (!camera || shot) camera = target;
  else {
    const k = 1 - Math.pow(0.0015, dt);
    camera.x += (target.x - camera.x) * k;
    camera.y += (target.y - camera.y) * k;
    camera.zoom += (target.zoom - camera.zoom) * k;
    camera.viewW = viewW; camera.viewH = viewH;
  }

  // Dusk vignette base behind the world edges.
  ctx.fillStyle = '#1d5740';
  ctx.fillRect(0, 0, viewW, viewH);
  drawWorld(ctx, state, camera);

  if (state.phase === 'menu') drawMenu(ctx, state, viewW, viewH);
  else {
    drawHud(ctx, state, viewW, viewH);
    if (state.phase === 'finished') drawResults(ctx, state, viewW, viewH);
  }
  if (paused) drawPaused(ctx, viewW, viewH);
}
requestAnimationFrame(frame);

// Test hook: lets a headless check drive a whole race and read the result.
window.__lanternDrift = { state, stepRace, startCountdown, autopilotInput, resetToTrack };
