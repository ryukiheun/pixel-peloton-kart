// hud.js — everything printed over the race: lap and clock, place, item slot, score,
// minimap, speedometer, drift charge, popups and banners, plus the title, pause and
// results boards. Text is big and outlined so it still reads at thumbnail size.

import { INK } from './palette.js';
import { TOTAL_LAPS } from './track.js';
import { ITEMS, ITEM_IDS } from './items.js';
import { DRIFT_TIER_TIMES, speedFraction } from './karts.js';
import { clamp, formatRaceTime, ordinal } from './util.js';

export const PAUSE_BUTTON = { x: 596, y: 8, w: 36, h: 30 };
export const MUTE_BUTTON = { x: 556, y: 8, w: 36, h: 30 };
export const START_BUTTON = { x: 220, y: 292, w: 200, h: 44 };
export const AGAIN_BUTTON = { x: 220, y: 300, w: 200, h: 40 };

function rect(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
}

function panel(ctx, x, y, w, h, accent = INK.sunLow) {
  rect(ctx, x, y, w, h, 'rgba(27,16,53,0.82)');
  rect(ctx, x, y, w, 3, accent);
  rect(ctx, x, y + h - 2, w, 2, 'rgba(255,255,255,0.25)');
}

// Outlined pixel text: dark halo first, bright face on top.
export function bigText(ctx, text, x, y, size, colour, align = 'center') {
  ctx.save();
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.lineWidth = Math.max(3, size / 6);
  ctx.strokeStyle = INK.outline;
  ctx.lineJoin = 'round';
  ctx.strokeText(text, Math.round(x), Math.round(y));
  ctx.fillStyle = colour;
  ctx.fillText(text, Math.round(x), Math.round(y));
  ctx.restore();
}

function smallText(ctx, text, x, y, size, colour, align = 'left') {
  ctx.save();
  ctx.font = `bold ${size}px "Courier New", monospace`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.fillText(text, Math.round(x), Math.round(y));
  ctx.restore();
}

// ------------------------------------------------------------ item icons
export function drawItemIcon(ctx, itemId, cx, cy, size, time) {
  const u = size / 16;
  const px = (gx, gy, gw, gh, colour) => rect(ctx, cx + (gx - 8) * u, cy + (gy - 8) * u, gw * u, gh * u, colour);
  if (itemId === 'turbo') {
    px(5, 2, 6, 3, INK.metal);            // pop-can lid
    px(4.4, 5, 7.2, 9, INK.coral);        // can body
    px(4.4, 5, 2, 9, INK.sunLow);         // lit flank
    px(4.4, 8, 7.2, 2.4, INK.white);      // label stripe
    px(7, 8.4, 2, 1.6, INK.red);
    const flame = 2.4 + Math.sin(time * 18) * 0.9;
    px(6.4, 14, 3.2, flame, INK.sunLow);   // fizz flame underneath
    px(7.1, 14, 1.8, flame * 0.6, INK.sunCore);
  } else if (itemId === 'shield') {
    ctx.save();
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = INK.shield;
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(cy), size * 0.44, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = INK.seaLight;
    ctx.lineWidth = Math.max(2, u * 1.1);
    ctx.stroke();
    ctx.restore();
    px(3.4, 3.2, 3.4, 1.5, INK.white);
    px(2.8, 4.6, 1.6, 2.6, INK.white);
    px(6.8, 6.4, 2.4, 3.4, INK.seaDeep);  // tiny kart silhouette inside
    px(7.4, 4.8, 1.4, 1.8, INK.seaDeep);
  } else if (itemId === 'peel') {
    px(0.8, 10.6, 4.4, 2.6, INK.amber);
    px(10.8, 10.6, 4.4, 2.6, INK.amber);
    px(2.2, 8.2, 3.4, 3, INK.sun);
    px(10.4, 8.2, 3.4, 3, INK.sun);
    px(4.8, 6, 6.4, 3.6, INK.sunCore);
    px(6.4, 3.6, 3.2, 2.8, INK.sun);
    px(7.3, 1.6, 1.5, 2.2, INK.grass);
    px(3, 8.6, 1.5, 1.3, INK.white);
  } else if (itemId === 'seeker') {
    ctx.save();
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = INK.spark;
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(cy - size * 0.08), size * 0.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    px(4.6, 2.2, 6.8, 6.8, INK.spark);
    px(5.8, 3.4, 4.4, 4.4, INK.white);
    px(6.9, 4.5, 2.2, 2.2, INK.star);
    px(6.4, 10, 3.2, 2, INK.violet);
    px(6.9, 12.4, 2.2, 2, INK.skyLow);
  }
}

// ------------------------------------------------------------ race HUD
export function drawHud(ctx, state, muted) {
  const player = state.player;

  // Lap and clocks, top left.
  panel(ctx, 8, 8, 148, 64, INK.candy);
  bigText(ctx, `LAP ${Math.min(player.lap, TOTAL_LAPS)}/${TOTAL_LAPS}`, 82, 28, 27, INK.white);
  smallText(ctx, `TIME ${formatRaceTime(state.raceTime)}`, 16, 52, 14, INK.sunCore);
  smallText(ctx, `BEST ${player.bestLap ? formatRaceTime(player.bestLap) : '-:--.---'}`, 16, 66, 12, INK.seaFoam);

  // Place, top centre — the number the whole race is about.
  panel(ctx, 252, 8, 136, 64, INK.sun);
  bigText(ctx, ordinal(player.place), 306, 34, 42, player.place === 1 ? INK.sun : INK.white);
  bigText(ctx, '/8', 356, 42, 22, INK.metal);
  const leader = state.karts.find((kart) => kart.place === 1);
  smallText(ctx, leader && !leader.isPlayer ? `LEADER ${leader.name}` : 'YOU LEAD!', 320, 64, 12, INK.sunCore, 'center');

  // Item slot and score, top right.
  panel(ctx, 452, 8, 96, 84, INK.spark);
  rect(ctx, 474, 14, 52, 52, 'rgba(255,255,255,0.1)');
  rect(ctx, 474, 14, 52, 3, INK.white);
  if (player.rouletteT > 0) {
    const shown = ITEM_IDS[Math.floor(state.time * 11) % ITEM_IDS.length];
    drawItemIcon(ctx, shown, 500, 40, 44, state.time);
    smallText(ctx, 'ROLLING...', 500, 76, 11, INK.white, 'center');
  } else if (player.item) {
    const pulse = 1 + Math.sin(state.time * 6) * 0.05;
    drawItemIcon(ctx, player.item, 500, 40, 46 * pulse, state.time);
    smallText(ctx, ITEMS[player.item].name, 500, 76, 11, ITEMS[player.item].colour, 'center');
    smallText(ctx, 'E / R-CLICK', 500, 88, 10, INK.metal, 'center');
  } else {
    bigText(ctx, '?', 500, 41, 34, 'rgba(255,255,255,0.4)');
    smallText(ctx, 'NO ITEM', 500, 76, 11, INK.metal, 'center');
  }
  panel(ctx, 452, 98, 96, 30, INK.mint);
  smallText(ctx, `SCORE ${state.score}`, 500, 114, 14, INK.white, 'center');

  // Pause and mute buttons.
  for (const [button, label] of [[MUTE_BUTTON, muted ? 'MUTE' : 'SOUND'], [PAUSE_BUTTON, 'II']]) {
    panel(ctx, button.x, button.y, button.w, button.h, INK.metal);
    smallText(ctx, label, button.x + button.w / 2, button.y + button.h / 2 + 1, label.length > 2 ? 9 : 14, INK.white, 'center');
  }

  // Incoming seeker warning: a homing spark aimed at the player must read
  // before it hits, not only in the spin that follows.
  if (state.seekers.some((seeker) => seeker.targetId === player.id) && Math.floor(state.time * 3) % 2 === 0) {
    panel(ctx, 246, 78, 148, 24, INK.red);
    smallText(ctx, 'SEEKER INCOMING!', 320, 94, 12, INK.white, 'center');
  }

  drawMinimap(ctx, state);
  drawSpeedometer(ctx, state);
  drawPopupsAndBanner(ctx, state);

  if (state.phase === 'countdown') drawCountdown(ctx, state);
}

function drawMinimap(ctx, state) {
  const boxX = 8;
  const boxY = 252;
  const boxW = 122;
  const boxH = 100;
  panel(ctx, boxX, boxY, boxW, boxH, INK.seaLight);
  smallText(ctx, 'SUNSET COAST', boxX + boxW / 2, boxY + 11, 10, INK.seaFoam, 'center');
  const mapX = boxX + 12;
  const mapY = boxY + 20;
  const mapW = boxW - 24;
  const mapH = boxH - 30;
  const points = state.track.minimap;
  ctx.save();
  ctx.strokeStyle = INK.white;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  points.forEach((point, i) => {
    const px = mapX + point.nx * mapW;
    const py = mapY + point.ny * mapH;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.strokeStyle = INK.asphalt;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
  // Start line tick.
  const start = points[0];
  rect(ctx, mapX + start.nx * mapW - 3, mapY + start.ny * mapH - 3, 6, 6, INK.sun);
  // Kart dots in paint colours; the player gets a white ring.
  const sorted = [...state.karts].sort((a, b) => a.totalDist - b.totalDist);
  for (const kart of sorted) {
    const progress = (((kart.totalDist % state.track.length) + state.track.length) % state.track.length) / state.track.length;
    const point = points[Math.floor(progress * points.length) % points.length];
    const px = mapX + point.nx * mapW;
    const py = mapY + point.ny * mapH;
    if (kart.isPlayer) {
      rect(ctx, px - 5, py - 5, 10, 10, INK.white);
      rect(ctx, px - 3, py - 3, 6, 6, kart.paint.body);
    } else {
      rect(ctx, px - 3, py - 3, 6, 6, kart.paint.body);
      rect(ctx, px - 3, py - 3, 6, 2, kart.paint.lit);
    }
  }
}

function drawSpeedometer(ctx, state) {
  const player = state.player;
  const kmh = Math.round(speedFraction(player) * 182);
  panel(ctx, 502, 268, 130, 84, INK.sunLow);
  bigText(ctx, String(kmh), 552, 298, 40, player.boostT > 0 ? INK.sun : INK.white);
  smallText(ctx, 'km/h', 606, 308, 13, INK.metal, 'center');
  // Drift charge bar with tier colours.
  smallText(ctx, 'DRIFT', 512, 330, 11, INK.seaFoam);
  rect(ctx, 556, 324, 68, 10, 'rgba(255,255,255,0.16)');
  const charge = player.drift.active ? clamp(player.drift.charge / DRIFT_TIER_TIMES[2], 0, 1) : 0;
  const tierColours = [INK.white, INK.spark, INK.sunLow, INK.pink];
  rect(ctx, 556, 324, 68 * charge, 10, tierColours[player.drift.tier]);
  for (const tierTime of DRIFT_TIER_TIMES) {
    const tickX = 556 + 68 * (tierTime / DRIFT_TIER_TIMES[2]);
    rect(ctx, tickX, 322, 2, 14, INK.outline);
  }
  if (player.drift.active && player.drift.tier > 0) {
    smallText(ctx, `x${player.drift.tier} RELEASE!`, 590, 344, 11, tierColours[player.drift.tier], 'center');
  } else if (player.boostT > 0) {
    smallText(ctx, 'BOOSTING!', 590, 344, 11, INK.sunLow, 'center');
  } else if (player.shield) {
    smallText(ctx, 'SHIELD UP', 590, 344, 11, INK.shield, 'center');
  }
}

function drawPopupsAndBanner(ctx, state) {
  // Popups sit below the banner panel while one is up, so the two layers
  // never print over each other.
  const popupBaseY = state.banner ? 222 : 112;
  state.popups.forEach((popup, index) => {
    const age = popup.t / popup.life;
    const scale = age < 0.16 ? 0.7 + (age / 0.16) * 0.42 : 1.12 - Math.max(0, age - 0.16) * 0.14;
    const y = popupBaseY + index * 28 - age * 10;
    ctx.save();
    ctx.globalAlpha = age > 0.75 ? 1 - (age - 0.75) / 0.25 : 1;
    bigText(ctx, popup.text, 320, y, Math.round((popup.small ? 19 : 27) * scale), popup.colour);
    ctx.restore();
  });

  if (state.banner) {
    const banner = state.banner;
    const age = banner.t / banner.life;
    const slide = age < 0.14 ? (age / 0.14 - 1) * 46 : 0;
    ctx.save();
    ctx.globalAlpha = age > 0.82 ? 1 - (age - 0.82) / 0.18 : 1;
    panel(ctx, 196, 124 + slide, 248, banner.sub ? 66 : 52, banner.colour); // ends at x=444, clear of the score panel
    bigText(ctx, banner.text, 320, 148 + slide, banner.text.length > 11 ? 24 : 30, banner.colour);
    if (banner.sub) smallText(ctx, banner.sub, 320, 176 + slide, 13, INK.white, 'center');
    ctx.restore();
  }
}

function drawCountdown(ctx, state) {
  const shown = clamp(Math.ceil(state.countdownT - 0.4), 1, 3);
  // Start lights: three red lamps counting down to green.
  panel(ctx, 248, 96, 144, 40, INK.red);
  for (let i = 0; i < 3; i++) {
    const lit = shown <= 3 - i;
    rect(ctx, 272 + i * 40, 106, 24, 20, lit ? INK.red : 'rgba(255,255,255,0.18)');
    if (lit) rect(ctx, 272 + i * 40, 106, 24, 6, INK.candy);
  }
  const fraction = (state.countdownT - 0.4) % 1;
  const size = Math.round(92 - fraction * 22);
  bigText(ctx, String(shown), 320, 196, size, INK.sun);
  panel(ctx, 148, 232, 344, 24, INK.sun);
  smallText(ctx, 'HOLD ACCELERATE FOR A ROCKET START', 320, 248, 13, INK.white, 'center');
}

// ------------------------------------------------------------ boards
export function drawTitle(ctx, state) {
  rect(ctx, 0, 0, 640, 150, 'rgba(27,16,53,0.55)');
  bigText(ctx, 'PIXEL PELOTON', 323, 48, 54, INK.outline);
  bigText(ctx, 'PIXEL PELOTON', 320, 45, 54, INK.sun);
  bigText(ctx, 'SUNSET KART GP', 320, 88, 30, INK.candy);
  smallText(ctx, '8 KARTS · 3 LAPS · DRIFT BOOSTS · PIER SHORTCUT', 320, 114, 13, INK.white, 'center');

  // Controls card, left.
  panel(ctx, 14, 168, 252, 118, INK.spark);
  smallText(ctx, 'HOW TO DRIVE', 26, 184, 14, INK.sunCore);
  const lines = [
    'ARROWS / WASD   steer + gas',
    'SHIFT / SPACE   drift in bends',
    '  release = mini-boost',
    'E / F / R-CLICK use item',
    'MOUSE point=steer hold=gas',
    'P pause · M mute',
  ];
  lines.forEach((line, i) => smallText(ctx, line, 26, 204 + i * 14, 12, INK.white));

  // Item legend, right.
  panel(ctx, 374, 168, 252, 118, INK.candy);
  smallText(ctx, 'PRIZE BOX ITEMS', 386, 184, 14, INK.sunCore);
  ITEM_IDS.forEach((itemId, i) => {
    const rowY = 202 + i * 24;
    drawItemIcon(ctx, itemId, 400, rowY, 24, state.time);
    smallText(ctx, ITEMS[itemId].name, 420, rowY - 5, 12, ITEMS[itemId].colour);
    smallText(ctx, ITEMS[itemId].blurb, 420, rowY + 7, 10, INK.metal);
  });

  const pulse = 1 + Math.sin(state.time * 4.5) * 0.03;
  ctx.save();
  ctx.translate(320, START_BUTTON.y + START_BUTTON.h / 2);
  ctx.scale(pulse, pulse);
  rect(ctx, -START_BUTTON.w / 2, -START_BUTTON.h / 2, START_BUTTON.w, START_BUTTON.h, INK.red);
  rect(ctx, -START_BUTTON.w / 2, -START_BUTTON.h / 2, START_BUTTON.w, 6, INK.coral);
  rect(ctx, -START_BUTTON.w / 2, START_BUTTON.h / 2 - 5, START_BUTTON.w, 5, INK.skyLow);
  bigText(ctx, 'START RACE', 0, 1, 26, INK.white);
  ctx.restore();
  bigText(ctx, 'or press ENTER', 320, 349, 13, INK.white);
}

export function drawPause(ctx) {
  rect(ctx, 0, 0, 640, 360, 'rgba(27,16,53,0.62)');
  panel(ctx, 170, 78, 300, 204, INK.sun);
  bigText(ctx, 'PAUSED', 320, 112, 38, INK.sun);
  const lines = [
    'ARROWS / WASD   steer + gas',
    'SHIFT / SPACE   drift in bends, release = boost',
    'E / F / R-CLICK use item',
    'MOUSE           point = steer, hold = gas',
    'Grab prize boxes, dodge slick peels,',
    'and try the PIER CUT shortcut!',
    '',
    'P resume · M mute · R restart',
  ];
  lines.forEach((line, i) => smallText(ctx, line, 320, 148 + i * 16, 13, INK.white, 'center'));
}

export function drawResults(ctx, state) {
  rect(ctx, 0, 0, 640, 360, 'rgba(27,16,53,0.58)');
  panel(ctx, 140, 26, 360, 262, INK.sun);
  const player = state.player;
  bigText(ctx, player.place === 1 ? 'CHAMPION!' : 'RESULTS', 320, 56, 36, player.place === 1 ? INK.sun : INK.white);
  smallText(ctx, `SUNSET KART GP · SCORE ${state.score} · BEST LAP ${player.bestLap ? formatRaceTime(player.bestLap) : '-'}`, 320, 82, 12, INK.seaFoam, 'center');

  const sorted = [...state.karts].sort((a, b) => a.place - b.place);
  sorted.forEach((kart, index) => {
    const rowY = 108 + index * 21;
    if (kart.isPlayer) rect(ctx, 156, rowY - 9, 328, 19, 'rgba(255,210,63,0.24)');
    bigText(ctx, ordinal(kart.place), 186, rowY, 16, kart.place === 1 ? INK.sun : INK.white);
    rect(ctx, 214, rowY - 6, 12, 12, kart.paint.body);
    rect(ctx, 214, rowY - 6, 12, 4, kart.paint.lit);
    smallText(ctx, kart.name, 234, rowY, 14, kart.isPlayer ? INK.sunCore : INK.white);
    let timeText;
    if (kart.finished) timeText = formatRaceTime(kart.finishTime);
    else {
      const gapSeconds = (player.totalDist - kart.totalDist) / Math.max(1, kart.speed || 6000);
      timeText = `+${Math.abs(gapSeconds).toFixed(1)}s`;
    }
    smallText(ctx, timeText, 484, rowY, 14, INK.seaFoam, 'right');
  });

  rect(ctx, AGAIN_BUTTON.x, AGAIN_BUTTON.y, AGAIN_BUTTON.w, AGAIN_BUTTON.h, INK.red);
  rect(ctx, AGAIN_BUTTON.x, AGAIN_BUTTON.y, AGAIN_BUTTON.w, 5, INK.coral);
  bigText(ctx, 'RACE AGAIN', 320, AGAIN_BUTTON.y + AGAIN_BUTTON.h / 2 + 1, 22, INK.white);
  smallText(ctx, 'or press ENTER', 320, 352, 11, INK.white, 'center');
}
