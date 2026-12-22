// race.js — race direction: countdown, laps, places, pickups, boost pads, the pier
// shortcut bonus, collisions, hits with hitstop, particles, popups, score and the
// finish. Also the autopilot that drives screenshot staging and smoke tests.

import { INK } from './palette.js';
import { MAX_SPEED, SEG_LEN, TOTAL_LAPS, findSegment } from './track.js';
import { createGrid, kartSegment, updateAiKart, updatePlayerKart, SPIN_DURATION } from './karts.js';
import { rollItem, updateHazards, updateSeekers } from './items.js';
import { clamp, ordinal, sign } from './util.js';

export const HITSTOP_HIT_MS = 65;      // freeze-frame on a solid hit
export const HITSTOP_FINISHER_MS = 110; // longer freeze on the finish / taking the lead

export function createRace(track, rng, audio) {
  const state = {
    track,
    rng,
    audio,
    phase: 'title', // title -> countdown -> race -> finished -> results
    paused: false,
    time: 0,
    raceTime: 0,
    countdownT: 0,
    lastCountShown: 4,
    karts: createGrid(),
    hazards: [],
    seekers: [],
    particles: [],
    popups: [],
    banner: null,
    score: 0,
    shake: 0,
    hitstopMs: 0,
    skyOffset: 0,
    hillOffset: 0,
    pierAnnouncedLap: 0,
    bumpCooldown: 0,
    finishTimer: 0,
    stablePlace: 4, // last place the feedback layer has announced
    pendingPlace: null,
    pendingPlaceT: 0,
    dnfTimer: 0,
    autopilot: false,
    autoDriftT: 0,
  };
  state.player = state.karts[0];
  return state;
}

export function resetRace(state) {
  state.karts = createGrid();
  state.player = state.karts[0];
  state.hazards = [];
  state.seekers = [];
  state.particles = [];
  state.popups = [];
  state.banner = null;
  state.score = 0;
  state.raceTime = 0;
  state.shake = 0;
  state.hitstopMs = 0;
  state.pierAnnouncedLap = 0;
  state.finishTimer = 0;
  state.stablePlace = state.player.place;
  state.pendingPlace = null;
  state.pendingPlaceT = 0;
  state.dnfTimer = 0;
  for (const segment of state.track.segments) {
    for (const box of segment.itemBoxes) box.taken = false;
  }
}

export function startCountdown(state) {
  resetRace(state);
  state.phase = 'countdown';
  state.countdownT = 3.4;
  state.lastCountShown = 4;
}

// ------------------------------------------------------------ feedback helpers
function makeHelpers(state) {
  return {
    audio: state.audio,
    popup(kart, text, colour, small = false, important = false) {
      if (kart && !kart.isPlayer && !small) return;
      state.popups.push({ text, colour, t: 0, life: small ? 0.9 : 1.5, small, important });
      // Overflow drops the oldest ordinary popup first, so a spin-out or a
      // shield block is never pushed off screen by small fry.
      while (state.popups.length > 4) {
        const dropIndex = state.popups.findIndex((popup) => !popup.important);
        state.popups.splice(dropIndex === -1 ? 0 : dropIndex, 1);
      }
    },
    burst(kart, colour, count) {
      for (let i = 0; i < count; i++) {
        state.particles.push({
          dist: kart.totalDist - SEG_LEN,
          x: kart.x + state.rng.range(-0.3, 0.3),
          height: state.rng.range(60, 420),
          vx: state.rng.range(-0.9, 0.9),
          vHeight: state.rng.range(120, 620),
          life: 0,
          maxLife: state.rng.range(0.35, 0.85),
          colour,
          size: state.rng.range(90, 210),
        });
      }
    },
    driftSparks(kart) {
      const colours = [INK.spark, INK.sunLow, INK.pink];
      const colour = colours[Math.max(0, kart.drift.tier - 1)] || INK.white;
      for (let i = 0; i < 2; i++) {
        state.particles.push({
          dist: kart.totalDist - SEG_LEN * 1.5,
          x: kart.x + (i - 1) * 0.22,
          height: state.rng.range(20, 130),
          vx: -kart.drift.direction * state.rng.range(0.4, 1.3),
          vHeight: state.rng.range(60, 300),
          life: 0,
          maxLife: state.rng.range(0.25, 0.55),
          colour: kart.drift.tier > 0 ? colour : INK.white,
          size: state.rng.range(45, 95),
        });
      }
    },
    seekerTrail(seeker) {
      state.particles.push({
        dist: seeker.dist - SEG_LEN,
        x: seeker.x + state.rng.range(-0.08, 0.08),
        height: 300 + state.rng.range(-60, 60),
        vx: 0,
        vHeight: -40,
        life: 0,
        maxLife: 0.4,
        colour: INK.spark,
        size: 130,
      });
    },
    hitKart(kart, cause) {
      hitKart(state, kart, cause, this);
    },
  };
}

// A hit spins the kart exactly once — unless the Bubble Shield eats it.
export function hitKart(state, kart, cause, helpers) {
  if (kart.finished || kart.spinT > 0 || kart.invulnT > 0) return;
  if (kart.shield) {
    kart.shield = false;
    helpers.burst(kart, INK.shield, 22);
    if (kart.isPlayer) {
      helpers.popup(kart, 'SHIELD BLOCK!', INK.shield, false, true);
      state.audio.shieldBlock();
      state.hitstopMs = Math.max(state.hitstopMs, HITSTOP_HIT_MS);
      state.shake = Math.max(state.shake, 3);
      state.score += 150;
    } else if (Math.abs(kart.totalDist - state.player.totalDist) < MAX_SPEED) {
      helpers.popup(state.player, `${kart.name} BLOCKED IT!`, INK.shield, true);
    }
    return;
  }
  kart.spinT = SPIN_DURATION;
  kart.drift.active = false;
  kart.drift.charge = 0;
  kart.drift.tier = 0;
  kart.boostT = 0;
  helpers.burst(kart, INK.star, 20);
  if (kart.isPlayer) {
    helpers.popup(kart, cause === 'peel' ? 'SLICK PEEL! SPUN OUT!' : 'SEEKER HIT! SPUN OUT!', INK.red, false, true);
    state.audio.hit();
    state.hitstopMs = Math.max(state.hitstopMs, HITSTOP_HIT_MS);
    state.shake = Math.max(state.shake, 6);
  } else if (Math.abs(kart.totalDist - state.player.totalDist) < MAX_SPEED * 1.2) {
    helpers.popup(state.player, `${kart.name} SPUN OUT!`, INK.star, true);
    state.score += 100;
  }
}

function showBanner(state, text, sub, colour, life = 2.2) {
  state.banner = { text, sub, colour, t: 0, life };
}

// ------------------------------------------------------------ per-frame update
export function updateRace(state, dt, controls) {
  state.time += dt;
  const helpers = makeHelpers(state);

  // Hitstop: the world freezes for a few frames so impacts land with weight.
  if (state.hitstopMs > 0) {
    state.hitstopMs -= dt * 1000;
    updateParticles(state, dt * 0.25);
    return;
  }
  state.shake = Math.max(0, state.shake - dt * 26);
  state.bumpCooldown = Math.max(0, state.bumpCooldown - dt);
  for (const popup of state.popups) popup.t += dt;
  state.popups = state.popups.filter((popup) => popup.t < popup.life);
  if (state.banner) {
    state.banner.t += dt;
    if (state.banner.t > state.banner.life) state.banner = null;
  }
  updateParticles(state, dt);

  if (state.phase === 'title' || state.phase === 'results') return;

  if (state.phase === 'countdown') {
    state.countdownT -= dt;
    const shown = Math.ceil(state.countdownT - 0.4);
    if (shown !== state.lastCountShown && shown >= 1 && shown <= 3) {
      state.lastCountShown = shown;
      state.audio.countdownBeep(false);
    }
    if (state.countdownT <= 0.4) {
      state.phase = 'race';
      state.raceTime = 0;
      state.audio.countdownBeep(true);
      showBanner(state, 'GO!', 'Sunset Kart GP — 3 laps', INK.mint, 1.1);
      if (controls.accelerate) {
        state.player.boostT = 0.75;
        state.player.boostPower = 0.7;
        helpers.popup(state.player, 'ROCKET START!', INK.sun);
        state.score += 100;
      }
    }
    return;
  }

  // Racing (and the short finished roll-out before the results board).
  state.raceTime += dt;
  const driving = state.shotControls || (state.autopilot ? autopilotControls(state, dt) : controls);
  if (!state.player.finished) updatePlayerKart(state, dt, driving, helpers);
  else {
    // Victory roll: the player kart cruises while the field comes home.
    state.player.speed = Math.max(MAX_SPEED * 0.4, state.player.speed - MAX_SPEED * 0.2 * dt);
    state.player.totalDist += state.player.speed * dt;
  }
  for (const kart of state.karts) {
    if (!kart.isPlayer && !kart.finished) updateAiKart(state, kart, dt, helpers);
  }

  updatePickups(state, helpers);
  updateBoostPadsAndPier(state, helpers);
  for (const kart of state.karts) kart.prevDist = kart.totalDist;
  updateHazards(state, dt, helpers);
  updateSeekers(state, dt, helpers);
  resolveKartBumps(state, helpers);
  updatePlacesAndLaps(state, helpers, dt);

  // DNF guard: if the whole field has finished and the player still has not,
  // the race ends on a grace timer instead of running forever.
  if (state.phase === 'race' && !state.player.finished) {
    const fieldHome = state.karts.every((kart) => kart.isPlayer || kart.finished);
    state.dnfTimer = fieldHome ? state.dnfTimer + dt : 0;
    if (state.dnfTimer > 20 || state.raceTime > 300) {
      state.player.finished = true;
      state.player.finishTime = state.raceTime;
      finishPlayerRace(state, helpers);
    }
  }

  if (state.phase === 'finished') {
    state.finishTimer -= dt;
    if (state.finishTimer <= 0) state.phase = 'results';
  }
}

function updateParticles(state, dt) {
  for (const particle of state.particles) {
    particle.life += dt;
    particle.x += particle.vx * dt;
    particle.height += particle.vHeight * dt;
    particle.vHeight -= 900 * dt;
    if (particle.height < 0) particle.height = 0;
  }
  state.particles = state.particles.filter((particle) => particle.life < particle.maxLife);
  if (state.particles.length > 420) state.particles.splice(0, state.particles.length - 420);
}

// Every segment the kart crossed since last frame. At boost speed a kart
// covers more than one segment per frame, so testing only the segment it
// lands on would let it jump clean over item boxes and boost pads.
function crossedSegments(state, kart) {
  const first = Math.floor(kart.prevDist / SEG_LEN);
  const last = Math.floor(kart.totalDist / SEG_LEN);
  const segments = [];
  for (let index = first; index <= last; index++) {
    segments.push(findSegment(state.track, index * SEG_LEN + 1));
  }
  return segments;
}

function updatePickups(state, helpers) {
  for (const kart of state.karts) {
    if (kart.finished || kart.item || kart.spinT > 0) continue;
    for (const segment of crossedSegments(state, kart)) {
    for (const box of segment.itemBoxes) {
      if (box.taken && state.raceTime >= box.respawnAt) box.taken = false;
      if (!box.taken && Math.abs(kart.x - box.x) < 0.38) {
        box.taken = true;
        box.respawnAt = state.raceTime + 9;
        kart.item = rollItem(kart.place, state.rng);
        kart.rouletteT = kart.isPlayer ? 0.95 : 0.45;
        helpers.burst(kart, INK.candy, 16);
        if (kart.isPlayer) {
          state.audio.itemPickup();
          helpers.popup(kart, 'ITEM BOX!', INK.candy, true);
          state.score += 50;
        }
        break;
      }
    }
    if (kart.item) break;
    }
  }
}

function updateBoostPadsAndPier(state, helpers) {
  for (const kart of state.karts) {
    if (kart.finished || kart.spinT > 0) continue;
    const segment = crossedSegments(state, kart)
      .find((crossed) => crossed.boostPadX !== null && Math.abs(kart.x - crossed.boostPadX) < 0.42);
    if (segment && kart.boostT < 0.25) {
      kart.boostT = 0.95;
      kart.boostPower = 0.85;
      helpers.burst(kart, INK.spark, 18);
      if (kart.isPlayer) {
        helpers.popup(kart, 'BOOST PAD!', INK.spark);
        state.audio.boost();
        state.score += 75;
      }
    }
  }
  const player = state.player;
  if (player.onPier && state.pierAnnouncedLap !== player.lap && !player.finished) {
    state.pierAnnouncedLap = player.lap;
    helpers.popup(player, 'PIER CUT SHORTCUT!', INK.seaLight);
    state.score += 200;
    helpers.burst(player, INK.seaFoam, 20);
  }
}

function resolveKartBumps(state, helpers) {
  for (let i = 0; i < state.karts.length; i++) {
    for (let j = i + 1; j < state.karts.length; j++) {
      const a = state.karts[i];
      const b = state.karts[j];
      if (a.finished || b.finished) continue;
      if (Math.abs(a.totalDist - b.totalDist) < SEG_LEN * 3.1 && Math.abs(a.x - b.x) < 0.44) {
        const push = (0.44 - Math.abs(a.x - b.x)) / 2;
        const direction = a.x >= b.x ? 1 : -1;
        a.x += direction * push;
        b.x -= direction * push;
        const slower = Math.min(a.speed, b.speed);
        const faster = Math.max(a.speed, b.speed);
        if (a.speed > b.speed) a.speed = slower + (faster - slower) * 0.35;
        else b.speed = slower + (faster - slower) * 0.35;
        if ((a.isPlayer || b.isPlayer) && state.bumpCooldown <= 0) {
          state.bumpCooldown = 0.5;
          state.shake = Math.max(state.shake, 2.5);
          helpers.burst(state.player, INK.white, 8);
          state.audio.hit();
        }
      }
    }
  }
}

function updatePlacesAndLaps(state, helpers, dt) {
  const sorted = [...state.karts].sort((a, b) => {
    if (a.finished && b.finished) return a.finishTime - b.finishTime;
    if (a.finished) return -1;
    if (b.finished) return 1;
    return b.totalDist - a.totalDist;
  });
  sorted.forEach((kart, index) => {
    kart.previousPlace = kart.place;
    kart.place = index + 1;
  });

  const player = state.player;
  // Place feedback waits for the new place to hold for half a second, so
  // running side by side cannot farm popups, score and lead-change hitstop.
  if (state.phase === 'race' && state.raceTime > 2 && player.place !== state.stablePlace) {
    if (state.pendingPlace !== player.place) {
      state.pendingPlace = player.place;
      state.pendingPlaceT = 0;
    }
    state.pendingPlaceT += dt;
    if (state.pendingPlaceT >= 0.5) {
      const fromPlace = state.stablePlace;
      state.stablePlace = player.place;
      state.pendingPlace = null;
      state.pendingPlaceT = 0;
      if (player.place < fromPlace) {
        state.score += 120 * (fromPlace - player.place);
        if (player.place === 1) {
          helpers.popup(player, 'YOU LEAD THE RACE!', INK.sun, false, true);
          state.hitstopMs = Math.max(state.hitstopMs, HITSTOP_FINISHER_MS);
          state.audio.overtake();
        } else {
          helpers.popup(player, `${ordinal(player.place).toUpperCase()} PLACE!`, INK.mint, true);
          state.audio.overtake();
        }
      } else {
        helpers.popup(player, `DOWN TO ${ordinal(player.place).toUpperCase()}`, INK.coral, true);
      }
    }
  } else {
    state.pendingPlace = null;
    state.pendingPlaceT = 0;
    if (state.raceTime <= 2) state.stablePlace = player.place;
  }

  for (const kart of state.karts) {
    if (kart.finished) continue;
    const lap = clamp(Math.floor(kart.totalDist / state.track.length) + 1, 1, TOTAL_LAPS + 1);
    if (lap > kart.lap) {
      const lapTime = state.raceTime - kart.lapStartTime;
      if (kart.lap >= 1 && kart.totalDist > 0) {
        kart.lapTimes.push(lapTime);
        if (kart.bestLap === null || lapTime < kart.bestLap) kart.bestLap = lapTime;
      }
      kart.lap = lap;
      kart.lapStartTime = state.raceTime;
      if (kart.isPlayer && lap <= TOTAL_LAPS) {
        if (lap === TOTAL_LAPS) {
          showBanner(state, 'FINAL LAP!', 'Bring it home', INK.red, 2.4);
          state.audio.lapBell(true);
        } else {
          showBanner(state, `LAP ${lap} / ${TOTAL_LAPS}`, '', INK.white, 1.6);
          state.audio.lapBell(false);
        }
      }
    }
    if (kart.totalDist >= TOTAL_LAPS * state.track.length) {
      kart.finished = true;
      kart.finishTime = state.raceTime;
      if (kart.isPlayer) finishPlayerRace(state, helpers);
    }
  }
}

function finishPlayerRace(state, helpers) {
  const player = state.player;
  state.phase = 'finished';
  state.finishTimer = 3.2;
  state.hitstopMs = Math.max(state.hitstopMs, HITSTOP_FINISHER_MS);
  const won = player.place === 1;
  showBanner(
    state,
    won ? 'YOU WIN!' : `FINISH — ${ordinal(player.place).toUpperCase()}`,
    won ? 'Sunset Kart GP champion' : 'The peloton salutes you',
    won ? INK.sun : INK.white,
    3.1,
  );
  state.audio.fanfare(won);
  state.score += Math.max(0, (9 - player.place) * 500);
  for (let i = 0; i < 5; i++) {
    helpers.burst(player, [INK.candy, INK.spark, INK.sun, INK.mint, INK.pink][i], 30);
  }
}

// ------------------------------------------------------------ autopilot
// Drives the player kart competently: racing line, drift through long bends,
// item-box hunting, peel dodging, item use. Used by ?shot= staging and ?auto= tests.
export function autopilotControls(state, dt) {
  const player = state.player;
  const segment = kartSegment(state, player);
  const ahead = findSegment(state.track, player.totalDist + SEG_LEN * 26);
  let targetX = clamp(-ahead.curve * 0.085, -0.62, 0.62) + segment.curve * 0.045; // lean against the centrifugal push
  if (segment.pierShortcut) targetX = 1.5;
  targetX = clamp(targetX, -0.85, 1.55);

  if (!player.item) {
    for (let i = 4; i < 42; i++) {
      const probe = findSegment(state.track, player.totalDist + SEG_LEN * i);
      const box = probe.itemBoxes.find((candidate) => !candidate.taken);
      if (box) {
        targetX = box.x;
        break;
      }
    }
  }
  for (const hazard of state.hazards) {
    const gap = hazard.dist - player.totalDist;
    if (gap > 0 && gap < SEG_LEN * 16 && Math.abs(hazard.x - player.x) < 0.5) {
      targetX = hazard.x + (player.x >= hazard.x ? 0.85 : -0.85);
    }
  }

  const steer = clamp((targetX - player.x) * 3.1, -1, 1);
  const bend = Math.max(Math.abs(segment.curve), Math.abs(ahead.curve) * 0.8);
  state.autoDriftT = Math.max(0, state.autoDriftT - dt);
  let drift = false;
  let driftSteer = steer;
  if (bend > 3.3 && player.speed > MAX_SPEED * 0.55 && player.spinT <= 0) {
    drift = true;
    driftSteer = sign(ahead.curve || segment.curve) || steer;
    state.autoDriftT = 0.4;
  } else if (player.drift.active && player.drift.charge < 1.65 && state.autoDriftT > 0) {
    drift = true;
    driftSteer = player.drift.direction;
  }

  let useItemNow = false;
  if (player.item && player.rouletteT <= 0) {
    useItemNow = state.rng.next() < dt * 0.8;
  }
  return {
    steer: drift ? driftSteer : steer,
    accelerate: true,
    brake: false,
    drift,
    useItem: useItemNow,
  };
}
