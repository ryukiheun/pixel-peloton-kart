// shots.js — deterministic screenshot staging behind ?shot=cover|grid|action|final.
// Each shot arranges a real race moment (positions, items, banners) and lets the normal
// renderer draw it in slow motion; nothing is composited or faked. ?auto=1 instead
// hands the player kart to the autopilot for smoke tests. Documented in the README.

import { MAX_SPEED, SEG_LEN } from './track.js';
import { resetRace } from './race.js';
import { INK } from './palette.js';

function placeKart(state, kart, totalDist, x, speedFraction) {
  kart.totalDist = totalDist;
  kart.x = x;
  kart.speed = MAX_SPEED * speedFraction;
  kart.lap = Math.min(3, Math.floor(totalDist / state.track.length) + 1);
  kart.lapStartTime = Math.max(0, state.raceTime - 24);
}

function settlePlaces(state) {
  const sorted = [...state.karts].sort((a, b) => b.totalDist - a.totalDist);
  sorted.forEach((kart, index) => {
    kart.place = index + 1;
    kart.previousPlace = index + 1;
  });
}

function commonRaceState(state, raceTime, score) {
  resetRace(state);
  state.phase = 'race';
  state.raceTime = raceTime;
  state.score = score;
  state.autopilot = true;
  state.timeScale = 0.1; // slow motion keeps the staged composition while flames flicker
  state.player.bestLap = 26.418; // in line with the 24-28s laps the autopilot runs
  state.player.lapTimes = [27.204];
}

export function applyShot(state, name) {
  const trackLength = state.track.length;
  // NB: resetRace replaces state.karts, so name lookup happens after each reset.
  const byName = () => Object.fromEntries(state.karts.map((kart) => [kart.name, kart]));

  if (name === 'grid') {
    resetRace(state);
    state.phase = 'countdown';
    state.countdownT = 2.3; // the "2" is on screen, lights lit, grid full
    state.lastCountShown = 2;
    state.timeScale = 0.06;
    // Four rows of two ahead of the camera so the whole grid and the
    // gantry read in one frame for the countdown shot.
    const rows = [
      [byName().MANGO, -0.42, 0], [byName().VIOLET, 0.42, 0],
      [byName().MINTY, -0.42, 1], [byName().COCOA, 0.42, 1],
      [byName().SKY, -0.42, 2], [byName().PEPPER, 0.42, 2],
      [byName().LEMON, -0.42, 3],
    ];
    for (const [kart, x, row] of rows) {
      kart.totalDist = -1400 - row * 1150;
      kart.x = x;
    }
    state.player.totalDist = -1400 - 3 * 1150;
    state.player.x = 0.42;
    settlePlaces(state);
    return true;
  }

  if (name === 'cover') {
    // Lap 2 on the cliff-top left: rivals ahead in three colours, an item-box row
    // coming up, the player drifting at tier 2 with boost flames lit.
    commonRaceState(state, 41.6, 2450);
    const base = trackLength + 659 * SEG_LEN;
    placeKart(state, state.player, base, -0.18, 0.97);
    placeKart(state, byName().MANGO, base + SEG_LEN * 30, -0.78, 0.95); // left lane, clear of boxes and Violet's tag
    placeKart(state, byName().VIOLET, base + SEG_LEN * 10, -0.42, 0.94);
    placeKart(state, byName().MINTY, base + SEG_LEN * 5, 0.52, 0.93);
    placeKart(state, byName.Cocoa || byName().COCOA, base - SEG_LEN * 14, 0.1, 0.92);
    placeKart(state, byName().SKY, base - SEG_LEN * 24, -0.3, 0.9);
    placeKart(state, byName().PEPPER, base - SEG_LEN * 36, 0.28, 0.88);
    placeKart(state, byName().LEMON, base - SEG_LEN * 50, -0.12, 0.86);
    const player = state.player;
    player.item = 'seeker';
    player.boostT = 1.1;
    player.boostPower = 0.9;
    player.drift.active = true;
    player.drift.direction = -1;
    player.drift.charge = 1.85;
    player.drift.tier = 2;
    player.driftVisual = -0.9;
    player.steerVisual = -0.8;
    byName().VIOLET.shield = true;
    state.shotControls = { steer: -1, accelerate: true, brake: false, drift: true, useItem: false };
    state.popups.push({ text: 'DRIFT x2', colour: INK.sunLow, t: 0.25, life: 9, small: false });
    settlePlaces(state);
    return true;
  }

  if (name === 'action') {
    // On the pier shortcut with the bubble up: a rival spins ahead, a peel waits
    // behind, and a Seeker Spark is already hunting the leader.
    commonRaceState(state, 44.8, 3180);
    const base = trackLength + 928 * SEG_LEN;
    placeKart(state, state.player, base, 1.52, 0.96);
    placeKart(state, byName().MANGO, base + SEG_LEN * 23, 1.02, 0.95);
    placeKart(state, byName().VIOLET, base + SEG_LEN * 17, 0.42, 0.94);
    placeKart(state, byName().PEPPER, base + SEG_LEN * 6.5, 1.42, 0.4);
    placeKart(state, byName().MINTY, base - SEG_LEN * 11, 0.15, 0.92);
    placeKart(state, byName().COCOA, base - SEG_LEN * 22, -0.28, 0.9);
    placeKart(state, byName().SKY, base - SEG_LEN * 34, 0.4, 0.89);
    placeKart(state, byName().LEMON, base - SEG_LEN * 47, -0.05, 0.87);
    const player = state.player;
    player.item = 'peel';
    player.shield = true;
    player.boostT = 0.8;
    player.boostPower = 0.8;
    byName().PEPPER.spinT = 0.62; // mid-spin, exactly one rotation
    state.hazards.push({ dist: base - SEG_LEN * 6, x: 0.2, ownerId: player.id, bornAt: state.raceTime - 2, ttl: 20 });
    state.seekers.push({
      dist: base + SEG_LEN * 13.5, x: 0.5, speed: MAX_SPEED * 1.45,
      ownerId: player.id, targetId: byName().VIOLET.id, ttl: 5,
    });
    state.shotControls = { steer: 0, accelerate: true, brake: false, drift: false, useItem: false };
    state.popups.push({ text: 'SHIELD BLOCK!', colour: INK.shield, t: 0.2, life: 9, small: false });
    state.popups.push({ text: 'PIER CUT SHORTCUT!', colour: INK.seaLight, t: 0.45, life: 9, small: true });
    state.pierAnnouncedLap = player.lap;
    settlePlaces(state);
    return true;
  }

  if (name === 'final') {
    // Final lap, gantry in sight, side by side with MANGO for the win.
    commonRaceState(state, 79.4, 4720);
    const base = trackLength * 2 + (state.track.segments.length - 27) * SEG_LEN;
    placeKart(state, state.player, base, -0.3, 1.02);
    placeKart(state, byName().MANGO, base + SEG_LEN * 7, 0.28, 0.99);
    placeKart(state, byName().VIOLET, base - SEG_LEN * 9, -0.35, 0.94);
    placeKart(state, byName().MINTY, base - SEG_LEN * 21, -0.4, 0.93);
    placeKart(state, byName().COCOA, base - SEG_LEN * 33, 0.3, 0.91);
    placeKart(state, byName().SKY, base - SEG_LEN * 45, -0.15, 0.9);
    placeKart(state, byName().PEPPER, base - SEG_LEN * 58, 0.22, 0.88);
    placeKart(state, byName().LEMON, base - SEG_LEN * 72, -0.32, 0.86);
    const player = state.player;
    player.item = 'turbo';
    player.boostT = 1.2;
    player.boostPower = 1;
    player.lapTimes = [27.204, 26.418];
    state.shotControls = { steer: 0, accelerate: true, brake: false, drift: false, useItem: false };
    state.banner = { text: 'LAST STRAIGHT!', sub: 'Mango is right there', colour: INK.red, t: 0.4, life: 9 };
    state.stablePlace = 2;
    settlePlaces(state);
    return true;
  }

  return false;
}
