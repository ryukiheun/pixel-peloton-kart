// items.js — the four prize-box items and what they do: Turbo Pop boost, Bubble Shield,
// Slick Peel dropped behind, and the homing Seeker Spark. Trailing racers draw stronger
// comeback items; the leader mostly draws defence.

import { INK } from './palette.js';
import { MAX_SPEED, SEG_LEN } from './track.js';
import { clamp } from './util.js';

export const ITEMS = {
  turbo: {
    id: 'turbo',
    name: 'TURBO POP',
    colour: INK.coral,
    blurb: 'A fizzy burst of speed',
  },
  shield: {
    id: 'shield',
    name: 'BUBBLE SHIELD',
    colour: INK.shield,
    blurb: 'Blocks one hit',
  },
  peel: {
    id: 'peel',
    name: 'SLICK PEEL',
    colour: INK.amber,
    blurb: 'Dropped behind you',
  },
  seeker: {
    id: 'seeker',
    name: 'SEEKER SPARK',
    colour: INK.spark,
    blurb: 'Homes in on the kart ahead',
  },
};

export const ITEM_IDS = Object.keys(ITEMS);

// Weighted draw by race position: 1st place defends, 8th place gets the fireworks.
export function rollItem(place, rng) {
  const table = [
    // place:   turbo shield peel seeker
    [0.18, 0.42, 0.38, 0.02], // 1st
    [0.3, 0.3, 0.3, 0.1],     // 2nd
    [0.38, 0.24, 0.22, 0.16], // 3rd
    [0.42, 0.18, 0.16, 0.24], // 4th
    [0.44, 0.14, 0.12, 0.3],  // 5th
    [0.42, 0.1, 0.1, 0.38],   // 6th
    [0.4, 0.08, 0.08, 0.44],  // 7th
    [0.38, 0.06, 0.06, 0.5],  // 8th
  ][clamp(place, 1, 8) - 1];
  let roll = rng.next();
  for (let i = 0; i < ITEM_IDS.length; i++) {
    roll -= table[i];
    if (roll <= 0) return ITEM_IDS[i];
  }
  return 'turbo';
}

// Fire the held item. helpers: { popup(kart, text, colour), burst(kart, colour, count),
// audio } supplied by the race so this module stays about items only.
export function useItem(state, kart, helpers) {
  if (!kart.item || kart.rouletteT > 0 || kart.spinT > 0) return false;
  const item = kart.item;
  kart.item = null;
  if (item === 'turbo') {
    kart.boostT = Math.max(kart.boostT, 1.7);
    kart.boostPower = 1;
    helpers.burst(kart, INK.sunLow, 26);
    if (kart.isPlayer) {
      helpers.popup(kart, 'TURBO POP!', INK.coral);
      helpers.audio.boost();
    }
  } else if (item === 'shield') {
    kart.shield = true;
    helpers.burst(kart, INK.shield, 18);
    if (kart.isPlayer) helpers.popup(kart, 'BUBBLE SHIELD!', INK.shield);
  } else if (item === 'peel') {
    state.hazards.push({
      dist: kart.totalDist - SEG_LEN * 4,
      x: kart.x,
      ownerId: kart.id,
      bornAt: state.raceTime,
      ttl: 26,
    });
    if (kart.isPlayer) helpers.popup(kart, 'SLICK PEEL!', INK.amber);
  } else if (item === 'seeker') {
    const target = nearestKartAhead(state, kart, MAX_SPEED * 1.6);
    state.seekers.push({
      dist: kart.totalDist + SEG_LEN * 3,
      x: kart.x,
      speed: MAX_SPEED * 1.45,
      ownerId: kart.id,
      targetId: target ? target.id : null,
      ttl: 6,
    });
    if (kart.isPlayer) {
      helpers.popup(kart, target ? `SEEKER -> ${target.name}!` : 'SEEKER SPARK!', INK.spark);
      helpers.audio.boost();
    } else if (target && target.isPlayer) {
      helpers.audio.warning(); // the HUD banner carries the rest of the warning
    }
  }
  return true;
}

export function nearestKartAhead(state, kart, maxGap) {
  let best = null;
  let bestGap = maxGap;
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = other.totalDist - kart.totalDist;
    if (gap > 0 && gap < bestGap) {
      best = other;
      bestGap = gap;
    }
  }
  return best;
}

export function nearestKartBehind(state, kart, maxGap) {
  let best = null;
  let bestGap = maxGap;
  for (const other of state.karts) {
    if (other === kart || other.finished) continue;
    const gap = kart.totalDist - other.totalDist;
    if (gap > 0 && gap < bestGap) {
      best = other;
      bestGap = gap;
    }
  }
  return best;
}

// Dropped peels wait on the asphalt; driving over one spins you exactly once,
// unless a Bubble Shield eats it. helpers.spinKart(kart, cause) applies the hit.
export function updateHazards(state, dt, helpers) {
  for (const hazard of state.hazards) {
    hazard.ttl -= dt;
    if (hazard.ttl <= 0) continue;
    for (const kart of state.karts) {
      if (kart.finished || kart.spinT > 0) continue;
      if (kart.id === hazard.ownerId && state.raceTime - hazard.bornAt < 1.2) continue;
      if (Math.abs(kart.totalDist - hazard.dist) < SEG_LEN * 1.6 && Math.abs(kart.x - hazard.x) < 0.34) {
        hazard.ttl = 0;
        helpers.hitKart(kart, 'peel');
        break;
      }
    }
  }
  state.hazards = state.hazards.filter((hazard) => hazard.ttl > 0);
}

// Seeker Sparks chase the kart ahead, steering across the road as they close in.
export function updateSeekers(state, dt, helpers) {
  for (const seeker of state.seekers) {
    seeker.ttl -= dt;
    if (seeker.ttl <= 0) continue;
    let target = state.karts.find((kart) => kart.id === seeker.targetId && !kart.finished);
    if (!target) {
      target = nearestKartAhead(state, { totalDist: seeker.dist, id: seeker.ownerId }, MAX_SPEED * 1.2);
      seeker.targetId = target ? target.id : null;
    }
    if (target) {
      const steerRate = 2.6 * dt;
      seeker.x += clamp(target.x - seeker.x, -steerRate, steerRate);
      if (Math.abs(target.totalDist - seeker.dist) < SEG_LEN * 2 && Math.abs(target.x - seeker.x) < 0.42) {
        seeker.ttl = 0;
        helpers.hitKart(target, 'seeker');
        continue;
      }
      if (seeker.dist > target.totalDist + SEG_LEN * 6) seeker.ttl = 0; // overshot: fizzle out
    }
    seeker.dist += seeker.speed * dt;
    helpers.seekerTrail(seeker);
  }
  state.seekers = state.seekers.filter((seeker) => seeker.ttl > 0);
}
