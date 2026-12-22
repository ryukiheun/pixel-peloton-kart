// karts.js — the eight racers: grid creation, player driving physics (steering, drift
// charge into mini-boosts, off-road drag, one exact spin when hit) and rival AI with
// individual skill, racing lines, item habits and only a whisper of rubber-banding.

import { KART_PAINTS } from './palette.js';
import { MAX_SPEED, SEG_LEN, clampToWorld, findSegment, isOffRoad } from './track.js';
import { nearestKartAhead, nearestKartBehind, useItem } from './items.js';
import { clamp, sign } from './util.js';

export const RACERS = [
  { name: 'YOU', skill: 1, lineOffset: 0, aggression: 0.5 },
  { name: 'MANGO', skill: 0.978, lineOffset: -0.18, aggression: 0.8 },
  { name: 'VIOLET', skill: 0.97, lineOffset: 0.22, aggression: 0.65 },
  { name: 'MINTY', skill: 0.961, lineOffset: -0.3, aggression: 0.45 },
  { name: 'COCOA', skill: 0.952, lineOffset: 0.12, aggression: 0.55 },
  { name: 'SKY', skill: 0.941, lineOffset: -0.08, aggression: 0.7 },
  { name: 'PEPPER', skill: 0.929, lineOffset: 0.34, aggression: 0.9 },
  { name: 'LEMON', skill: 0.914, lineOffset: -0.38, aggression: 0.35 },
];

export const DRIFT_TIER_TIMES = [0.7, 1.6, 2.6]; // seconds of drift per mini-boost tier
export const SPIN_DURATION = 1.15;               // one full 360-degree spin, then control returns

export function createKart(id) {
  const racer = RACERS[id];
  // Two-column starting grid behind the line; the player starts 4th, mid-pack.
  const gridOrder = [3, 0, 1, 2, 4, 5, 6, 7]; // kart id -> grid slot
  const slot = gridOrder[id];
  const row = Math.floor(slot / 2);
  const column = slot % 2;
  return {
    id,
    name: racer.name,
    isPlayer: id === 0,
    paint: KART_PAINTS[id],
    skill: racer.skill,
    lineOffset: racer.lineOffset,
    aggression: racer.aggression,
    totalDist: -(row * SEG_LEN * 9 + SEG_LEN * 6),
    x: column === 0 ? -0.42 : 0.42,
    speed: 0,
    steerVisual: 0,
    drift: { active: false, direction: 0, charge: 0, tier: 0 },
    driftVisual: 0,
    boostT: 0,
    boostPower: 0,
    spinT: 0,
    invulnT: 0, // brief grace after a spin so one hit never chains into the next
    prevDist: -(row * SEG_LEN * 9 + SEG_LEN * 6),
    shield: false,
    item: null,
    rouletteT: 0,
    rouletteShown: null,
    place: slot + 1,
    previousPlace: slot + 1,
    lap: 1,
    lapStartTime: 0,
    lapTimes: [],
    bestLap: null,
    finished: false,
    finishTime: null,
    offRoad: false,
    onPier: false,
    itemCooldown: 2 + id,
    wobbleSeed: id * 1.73,
  };
}

export function createGrid() {
  return RACERS.map((_, id) => createKart(id));
}

export function kartSegment(state, kart) {
  return findSegment(state.track, kart.totalDist);
}

export function speedFraction(kart) {
  return clamp(kart.speed / MAX_SPEED, 0, 1.45);
}

// Shared per-kart timers: boost burn-down, roulette, the single spin.
function tickKartTimers(state, kart, dt, helpers) {
  if (kart.boostT > 0) kart.boostT = Math.max(0, kart.boostT - dt);
  if (kart.spinT > 0) {
    kart.spinT = Math.max(0, kart.spinT - dt);
    if (kart.spinT === 0) kart.invulnT = 1;
  }
  if (kart.invulnT > 0) kart.invulnT = Math.max(0, kart.invulnT - dt);
  if (kart.rouletteT > 0) {
    kart.rouletteT -= dt;
    if (kart.isPlayer && Math.floor(state.time * 14) !== Math.floor((state.time - dt) * 14)) {
      helpers.audio.rouletteTick();
    }
    if (kart.rouletteT <= 0 && kart.isPlayer) helpers.audio.itemReady();
  }
  kart.itemCooldown = Math.max(0, kart.itemCooldown - dt);
}

function applyRoadDrag(state, kart, dt) {
  const segment = kartSegment(state, kart);
  kart.offRoad = isOffRoad(kart.x, segment);
  kart.onPier = Boolean(segment.pierShortcut && kart.x > 1 && kart.x < 2.05);
  return segment;
}

// ------------------------------------------------------------ player driving
export function updatePlayerKart(state, dt, controls, helpers) {
  const kart = state.player;
  tickKartTimers(state, kart, dt, helpers);
  const segment = applyRoadDrag(state, kart, dt);
  const speedPct = speedFraction(kart);
  const boosting = kart.boostT > 0;

  // Longitudinal: accelerate, brake, coast, boost surge, off-road bog-down.
  const topSpeed = MAX_SPEED * (boosting ? 1.34 : kart.onPier ? 1.15 : kart.offRoad ? 0.44 : 1); // pier planks raise the cap: the shortcut pays
  if (kart.spinT > 0) {
    kart.speed = Math.max(MAX_SPEED * 0.16, kart.speed - MAX_SPEED * 1.5 * dt);
  } else if (boosting) {
    kart.speed += MAX_SPEED * 0.85 * dt;
  } else if (controls.accelerate) {
    kart.speed += MAX_SPEED * 0.42 * (1 - speedPct * 0.55) * dt;
  } else if (controls.brake) {
    kart.speed -= MAX_SPEED * 0.9 * dt;
  } else {
    kart.speed -= MAX_SPEED * 0.12 * dt;
  }
  if (kart.offRoad && !boosting) kart.speed -= MAX_SPEED * 0.55 * dt;
  if (kart.onPier) kart.speed += MAX_SPEED * 0.1 * dt; // the pier planks are quick
  kart.speed = clamp(kart.speed, 0, Math.max(topSpeed, kart.speed - MAX_SPEED * 1.2 * dt));
  if (!boosting && kart.speed > topSpeed) kart.speed = Math.max(topSpeed, kart.speed - MAX_SPEED * 0.8 * dt);

  // Steering: stronger at speed, and the bend itself pushes the kart wide.
  const steerRate = 2.75 * Math.min(1, speedPct * 1.6 + 0.12);
  kart.steerVisual += (controls.steer - kart.steerVisual) * Math.min(1, dt * 10);

  const wantsDrift = controls.drift && controls.steer !== 0 && kart.speed > MAX_SPEED * 0.42 && kart.spinT <= 0;
  if (wantsDrift && !kart.drift.active) {
    kart.drift.active = true;
    kart.drift.direction = sign(controls.steer);
    kart.drift.charge = 0;
    kart.drift.tier = 0;
  }
  if (kart.drift.active) {
    if (!controls.drift || kart.speed < MAX_SPEED * 0.3 || kart.spinT > 0) {
      // Release: bank the charge as a mini-boost, bigger for higher tiers.
      if (kart.drift.tier > 0 && kart.spinT <= 0) {
        kart.boostT = Math.max(kart.boostT, 0.45 + kart.drift.tier * 0.42);
        kart.boostPower = 0.55 + kart.drift.tier * 0.22;
        helpers.popup(kart, ['MINI BOOST!', 'SUPER BOOST!', 'ULTRA BOOST!'][kart.drift.tier - 1],
          ['#4cc9f0', '#f9a03f', '#f72585'][kart.drift.tier - 1]);
        helpers.audio.boost();
        helpers.burst(kart, '#ffd23f', 14 + kart.drift.tier * 8);
      }
      kart.drift.active = false;
      kart.drift.charge = 0;
      kart.drift.tier = 0;
    } else {
      kart.drift.charge += dt * (1 + Math.abs(segment.curve) * 0.06);
      const tier = DRIFT_TIER_TIMES.filter((time) => kart.drift.charge >= time).length;
      if (tier > kart.drift.tier) {
        kart.drift.tier = tier;
        helpers.audio.driftTier(tier);
        helpers.popup(kart, `DRIFT x${tier}`, ['#4cc9f0', '#f9a03f', '#f72585'][tier - 1], true);
      }
      // While drifting the kart slides toward the drift direction; steering trims the line.
      kart.x += kart.drift.direction * steerRate * 0.42 * dt;
      kart.x += controls.steer * steerRate * 0.3 * dt;
      kart.speed -= MAX_SPEED * 0.045 * dt; // a little scrub, repaid by the mini-boost
      helpers.driftSparks(kart);
    }
  }
  if (!kart.drift.active && kart.spinT <= 0) {
    kart.x += controls.steer * steerRate * dt;
  }
  kart.driftVisual += ((kart.drift.active ? kart.drift.direction : 0) - kart.driftVisual) * Math.min(1, dt * 8);

  // Centrifugal push: fast through a bend and the road tries to throw you wide.
  kart.x -= segment.curve * speedPct * speedPct * dt * 0.185;
  kart.x = clampToWorld(kart.x);

  if (controls.useItem) useItem(state, kart, helpers);
  kart.totalDist += kart.speed * dt;
}

// ------------------------------------------------------------ rival AI
export function updateAiKart(state, kart, dt, helpers) {
  tickKartTimers(state, kart, dt, helpers);
  const segment = applyRoadDrag(state, kart, dt);
  const player = state.player;

  // Weak rubber-banding: a rival far behind finds a little pace, a runaway leader
  // eases off a touch. Never enough to decide the race by itself.
  const gapToPlayer = player.totalDist - kart.totalDist;
  const rubber = clamp(gapToPlayer / (MAX_SPEED * 14), -0.022, 0.032);

  const bendSlowdown = 1 - Math.min(0.4, Math.abs(segment.curve) * 0.055) * (1.35 - kart.skill);
  let topSpeed = MAX_SPEED * kart.skill * bendSlowdown * (1 + rubber);
  if (kart.boostT > 0) topSpeed = MAX_SPEED * 1.3;
  else if (kart.onPier) topSpeed *= 1.13; // rivals who know the cut get its pace too
  if (kart.offRoad) topSpeed = Math.min(topSpeed, MAX_SPEED * 0.46);
  if (kart.spinT > 0) topSpeed = MAX_SPEED * 0.15;

  const accel = kart.boostT > 0 ? 0.8 : 0.3;
  if (kart.speed < topSpeed) kart.speed = Math.min(topSpeed, kart.speed + MAX_SPEED * accel * dt);
  else kart.speed = Math.max(topSpeed, kart.speed - MAX_SPEED * 0.85 * dt);

  // Racing line: hug the inside of the bend, plus a personal offset and gentle weave.
  let targetX = clamp(-segment.curve * 0.085, -0.62, 0.62) + kart.lineOffset;
  targetX += Math.sin(state.raceTime * 0.55 + kart.wobbleSeed * 4) * 0.13;
  // Some rivals know the pier shortcut and dive for it.
  if (segment.pierShortcut && kart.aggression > 0.62) targetX = 1.5;
  // Dodge dropped peels when there is time to react.
  for (const hazard of state.hazards) {
    const ahead = hazard.dist - kart.totalDist;
    if (ahead > 0 && ahead < SEG_LEN * 14 && Math.abs(hazard.x - kart.x) < 0.45) {
      targetX = hazard.x + (kart.x >= hazard.x ? 0.75 : -0.75);
    }
  }
  // Do not drive through the kart directly ahead: lift and swing out.
  const aheadKart = nearestKartAhead(state, kart, SEG_LEN * 5);
  if (aheadKart && Math.abs(aheadKart.x - kart.x) < 0.4 && kart.boostT <= 0) {
    targetX = kart.x + (kart.x >= aheadKart.x ? 0.7 : -0.7);
    if (aheadKart.speed < kart.speed) kart.speed = Math.max(aheadKart.speed, kart.speed - MAX_SPEED * 0.5 * dt);
  }

  const lateralRate = 1.55 * Math.min(1, speedFraction(kart) * 1.5);
  const dx = clamp(targetX - kart.x, -lateralRate * dt, lateralRate * dt);
  kart.x = clampToWorld(kart.x + dx);
  kart.steerVisual += (clamp(dx / Math.max(dt, 0.001), -1, 1) - kart.steerVisual) * Math.min(1, dt * 6);
  const driftingVisually = Math.abs(segment.curve) > 3.4 && kart.speed > MAX_SPEED * 0.55 && kart.spinT <= 0;
  kart.driftVisual += ((driftingVisually ? sign(segment.curve) : 0) - kart.driftVisual) * Math.min(1, dt * 5);
  if (driftingVisually && state.rng.next() < dt * 0.12) {
    // A rival occasionally banks a drift mini-boost out of a long bend.
    kart.boostT = Math.max(kart.boostT, 0.55);
    kart.boostPower = 0.6;
  }

  // Item habits: shield early, peel with a chaser close, seeker with a target in range,
  // turbo on the straights. Aggression shortens the thinking time.
  if (kart.item && kart.rouletteT <= 0 && kart.itemCooldown <= 0 && kart.spinT <= 0) {
    const chaser = nearestKartBehind(state, kart, SEG_LEN * 16);
    const target = nearestKartAhead(state, kart, MAX_SPEED * 1.3);
    const shouldUse =
      (kart.item === 'shield' && !kart.shield) ||
      (kart.item === 'peel' && chaser) ||
      (kart.item === 'seeker' && target) ||
      (kart.item === 'turbo' && Math.abs(segment.curve) < 2.2);
    if (shouldUse && state.rng.next() < dt * (0.7 + kart.aggression)) {
      useItem(state, kart, helpers);
      kart.itemCooldown = 3.5 - kart.aggression * 1.6;
    }
  }

  kart.totalDist += kart.speed * dt;
}
