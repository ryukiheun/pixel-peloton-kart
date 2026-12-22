// main.js — boot and the frame loop: integer-scaled 640x360 canvas, phase changes
// (title, countdown, race, results), pause/mute, and the ?shot= / ?auto= hooks.

import { INK } from './palette.js';
import { buildTrack } from './track.js';
import { GameAudio } from './audio.js';
import { Input } from './input.js';
import { createRace, startCountdown, updateRace } from './race.js';
import { VIEW_H, VIEW_W, drawScene } from './render.js';
import {
  AGAIN_BUTTON, MUTE_BUTTON, PAUSE_BUTTON, START_BUTTON,
  drawHud, drawPause, drawResults, drawTitle,
} from './hud.js';
import { applyShot } from './shots.js';
import { makeRng } from './util.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
ctx.imageSmoothingEnabled = false;

// Integer scaling only: the logical frame is blown up by whole pixels, letterboxed.
function fitCanvasToWindow() {
  const fit = Math.min(window.innerWidth / VIEW_W, window.innerHeight / VIEW_H);
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  canvas.style.width = `${Math.round(VIEW_W * scale)}px`;
  canvas.style.height = `${Math.round(VIEW_H * scale)}px`;
}
window.addEventListener('resize', fitCanvasToWindow);
fitCanvasToWindow();

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed')) || 7;
const audio = new GameAudio();
const state = createRace(buildTrack(seed), makeRng(seed * 31 + 5), audio);
state.timeScale = 1;
const input = new Input(canvas, VIEW_W, VIEW_H);
input.onFirstGesture = () => audio.unlock();

const shot = params.get('shot');
if (shot) applyShot(state, shot);
if (params.get('auto') === '1') {
  state.autopilot = true;
  startCountdown(state);
}

let muted = false;
function toggleMute() {
  muted = !muted;
  audio.setMuted(muted);
}

function insideButton(button, x, y) {
  return x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h;
}

function handleMetaInput() {
  if (input.consume('KeyM')) toggleMute();
  if (state.phase === 'title') {
    if (input.consume('Enter', 'Space') || (input.consume('MouseClick') && insideButton(START_BUTTON, input.mouseX, input.mouseY))) {
      audio.unlock();
      startCountdown(state);
    }
  } else if (state.phase === 'results') {
    if (input.consume('Enter', 'Space') || (input.consume('MouseClick') && insideButton(AGAIN_BUTTON, input.mouseX, input.mouseY))) {
      audio.unlock();
      startCountdown(state);
    }
  } else {
    if (input.consume('KeyP', 'Escape')) state.paused = !state.paused;
    if (state.paused && input.consume('KeyR')) {
      state.paused = false;
      startCountdown(state);
    }
    if (input.consume('MouseClick')) {
      if (insideButton(PAUSE_BUTTON, input.mouseX, input.mouseY)) state.paused = !state.paused;
      else if (insideButton(MUTE_BUTTON, input.mouseX, input.mouseY)) toggleMute();
      // a click on the track is gas only; the item lives on right-click / E / F
    }
  }
}

let lastTimestamp = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const rawDt = Math.min(0.05, (now - lastTimestamp) / 1000);
  lastTimestamp = now;
  input.tick(state.time);
  handleMetaInput();

  const controls = input.driving();
  if (!state.paused) {
    updateRace(state, rawDt * (state.timeScale || 1), controls);
  } else {
    state.shake = Math.max(0, state.shake - rawDt * 26); // no endless trembling behind the pause board
  }
  input.endFrame();

  const racing = state.phase === 'countdown' || state.phase === 'race' || state.phase === 'finished';
  audio.updateEngine(
    state.player.speed / (200 * 60),
    state.player.drift.active,
    racing && !state.paused,
  );

  ctx.fillStyle = INK.skyTop;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  drawScene(ctx, state, rawDt);
  if (state.phase === 'title') drawTitle(ctx, state);
  else if (state.phase === 'results') drawResults(ctx, state);
  else drawHud(ctx, state, muted);
  if (state.paused) drawPause(ctx);
}
requestAnimationFrame(frame);

// Debug/testing handle: lets headless checks read race state and start a race.
// It exposes the live state only; it cannot change results or reach the network.
window.__game = {
  state,
  start: () => startCountdown(state),
  version: 'pixel-peloton-1.0',
};
