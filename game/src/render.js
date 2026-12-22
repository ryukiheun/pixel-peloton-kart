// render.js — draws the world into the 640x360 logical frame: banded sunset sky, sea,
// segment-projected road with rumble strips and the pier shortcut, scenery, item boxes,
// hazards, rival karts, the player kart, particles and boost speed-lines.

import { INK } from './palette.js';
import {
  CAMERA_DEPTH, CAMERA_HEIGHT, DRAW_DISTANCE, PLAYER_Z, ROAD_WIDTH, RUMBLE, SEG_LEN,
  findSegment, projectPoint, segmentPercent,
} from './track.js';
import { drawGantry, drawItemBox, drawKart, drawNameTag, drawPeel, drawScenery, drawSeekerSpark } from './sprites.js';
import { SPIN_DURATION, speedFraction } from './karts.js';
import { clamp, lerp } from './util.js';

export const VIEW_W = 640;
export const VIEW_H = 360;

const SCENERY_WORLD_WIDTH = {
  palm: 2500, lighthouse: 2700, grandstand: 5800, crowd: 4400, umbrella: 1500,
  rock: 1500, lamp: 720, stall: 2700, signRight: 1350, signLeft: 1350, signShortcut: 1500,
};
const KART_WORLD_WIDTH = 770;
const BOX_WORLD_WIDTH = 640;

function rect(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function quad(ctx, x1, y1, x2, y2, x3, y3, x4, y4, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(Math.round(x1), Math.round(y1));
  ctx.lineTo(Math.round(x2), Math.round(y2));
  ctx.lineTo(Math.round(x3), Math.round(y3));
  ctx.lineTo(Math.round(x4), Math.round(y4));
  ctx.closePath();
  ctx.fill();
}

// ------------------------------------------------------------ sky and sea
function drawSky(ctx, state, dt) {
  const playerSegment = findSegment(state.track, state.player.totalDist);
  state.skyOffset += playerSegment.curve * speedFraction(state.player) * dt * 6;
  const horizon = 172;

  const bands = [
    [0, 34, INK.skyTop], [34, 62, INK.skyHigh], [62, 88, INK.skyMid],
    [88, 112, INK.skyLow], [112, 134, INK.skyGlow], [134, 152, INK.horizon],
    [152, horizon, INK.sunLow],
  ];
  for (const [y1, y2, colour] of bands) rect(ctx, 0, y1, VIEW_W, y2 - y1, colour);

  // Early stars in the violet band.
  for (let i = 0; i < 42; i++) {
    const sx = ((i * 173 + 41) % VIEW_W);
    const sy = (i * 37) % 58;
    if (Math.sin(state.time * 2 + i * 2.7) > -0.2) rect(ctx, sx, sy, 2, 2, INK.paper);
  }

  // The big banded sun, drifting slowly against the bends.
  const sunX = 448 - (state.skyOffset % 900) * 0.22;
  const sunY = 128;
  const sunR = 47;
  ctx.save();
  ctx.beginPath();
  ctx.arc(Math.round(sunX), sunY, sunR, 0, Math.PI * 2);
  ctx.clip();
  rect(ctx, sunX - sunR, sunY - sunR, sunR * 2, sunR * 0.62, INK.sunCore);
  rect(ctx, sunX - sunR, sunY - sunR * 0.38, sunR * 2, sunR * 0.55, INK.sun);
  rect(ctx, sunX - sunR, sunY + sunR * 0.17, sunR * 2, sunR * 0.5, INK.sunLow);
  rect(ctx, sunX - sunR, sunY + sunR * 0.67, sunR * 2, sunR * 0.4, INK.horizon);
  // Retro scanline gaps across the lower sun.
  for (let i = 0; i < 4; i++) rect(ctx, sunX - sunR, sunY + 8 + i * 11, sunR * 2, 3 + i, INK.skyGlow);
  ctx.restore();

  // Pixel clouds in three parallax layers.
  const cloudLayers = [
    { y: 44, speed: 0.12, colour: INK.skyMid, scale: 1 },
    { y: 78, speed: 0.3, colour: INK.skyLow, scale: 1.35 },
    { y: 112, speed: 0.55, colour: INK.candy, scale: 1.7 },
  ];
  for (const layer of cloudLayers) {
    for (let i = 0; i < 5; i++) {
      const drift = (state.time * 2.2 * layer.speed + i * 211 - state.skyOffset * layer.speed) % 860;
      const cx = drift - 110;
      const cy = layer.y + ((i * 29) % 17);
      const s = layer.scale;
      rect(ctx, cx, cy, 64 * s, 7 * s, layer.colour);
      rect(ctx, cx + 12 * s, cy - 6 * s, 38 * s, 7 * s, layer.colour);
      rect(ctx, cx + 24 * s, cy - 11 * s, 20 * s, 6 * s, layer.colour);
      rect(ctx, cx + 8 * s, cy + 7 * s, 46 * s, 3 * s, INK.skyLow);
    }
  }

  // Distant headlands and islands silhouetted against the glow.
  const hillShift = -(state.skyOffset * 0.45) % 640;
  for (const base of [hillShift - 640, hillShift, hillShift + 640]) {
    quad(ctx, base - 40, horizon, base + 90, 118, base + 210, horizon, base - 40, horizon, INK.skyHigh);
    quad(ctx, base + 330, horizon, base + 430, 132, base + 540, horizon, base + 330, horizon, INK.skyMid);
    quad(ctx, base + 150, horizon, base + 225, 142, base + 320, horizon, base + 150, horizon, INK.skyLow);
  }

  // Sea band with a glitter path under the sun.
  rect(ctx, 0, horizon, VIEW_W, 26, INK.seaDeep);
  rect(ctx, 0, horizon, VIEW_W, 5, INK.sea);
  for (let i = 0; i < 90; i++) {
    const sparkleX = (i * 97 + Math.floor(state.time * 14) * (1 + (i % 3))) % VIEW_W;
    const sparkleY = horizon + 4 + ((i * 53) % 20);
    const nearSun = Math.abs(sparkleX - sunX) < 90;
    rect(ctx, sparkleX, sparkleY, nearSun ? 12 : 6, 2, nearSun ? INK.sun : INK.seaLight);
  }
  rect(ctx, 0, horizon + 24, VIEW_W, 4, INK.seaFoam);
}

// ------------------------------------------------------------ road
function drawRoadSegment(ctx, segment) {
  const p1 = segment.p1.screen;
  const p2 = segment.p2.screen;
  const light = Math.floor(segment.index / RUMBLE) % 2 === 0;
  const ground = light ? INK.grass : INK.grassDark;
  const shoulder = light ? INK.sand : INK.woodLight;
  const rumble = light ? INK.red : INK.white;
  const road = light ? INK.asphalt : INK.asphaltDark;

  rect(ctx, 0, p2.y, VIEW_W, p1.y - p2.y, ground);
  // Grass texture flecks so the verge is not a flat void at thumbnail size.
  if (p1.y - p2.y > 3) {
    const fleckY = p2.y + (p1.y - p2.y) * 0.55;
    rect(ctx, (segment.index * 137) % 180, fleckY, Math.max(2, p1.w * 0.05), 2, INK.grassLight);
    rect(ctx, VIEW_W - ((segment.index * 211) % 180) - 12, fleckY, Math.max(2, p1.w * 0.05), 2, INK.grassPale);
  }

  const rumbleW1 = p1.w * 1.16;
  const rumbleW2 = p2.w * 1.16;
  const shoulderW1 = p1.w * 1.3;
  const shoulderW2 = p2.w * 1.3;
  quad(ctx, p1.x - shoulderW1, p1.y, p1.x + shoulderW1, p1.y, p2.x + shoulderW2, p2.y, p2.x - shoulderW2, p2.y, shoulder);
  quad(ctx, p1.x - rumbleW1, p1.y, p1.x + rumbleW1, p1.y, p2.x + rumbleW2, p2.y, p2.x - rumbleW2, p2.y, rumble);
  quad(ctx, p1.x - p1.w, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x - p2.w, p2.y, road);

  // Bright edge lines: the track boundary must read instantly.
  const edge1 = Math.max(1, p1.w * 0.035);
  const edge2 = Math.max(1, p2.w * 0.035);
  quad(ctx, p1.x - p1.w, p1.y, p1.x - p1.w + edge1, p1.y, p2.x - p2.w + edge2, p2.y, p2.x - p2.w, p2.y, INK.white);
  quad(ctx, p1.x + p1.w - edge1, p1.y, p1.x + p1.w, p1.y, p2.x + p2.w, p2.y, p2.x + p2.w - edge2, p2.y, INK.white);

  // Lane dashes on the light stripes.
  if (light) {
    for (const laneX of [-0.34, 0.34]) {
      const dash1 = Math.max(1, p1.w * 0.028);
      const dash2 = Math.max(1, p2.w * 0.028);
      quad(
        ctx,
        p1.x + laneX * p1.w - dash1 / 2, p1.y, p1.x + laneX * p1.w + dash1 / 2, p1.y,
        p2.x + laneX * p2.w + dash2 / 2, p2.y, p2.x + laneX * p2.w - dash2 / 2, p2.y,
        INK.sunCore,
      );
    }
  }

  // The pier shortcut: wooden deck bolted to the inside of the bend.
  if (segment.pierShortcut) {
    const deckIn1 = p1.x + p1.w * 0.99;
    const deckOut1 = p1.x + p1.w * 2.05;
    const deckIn2 = p2.x + p2.w * 0.99;
    const deckOut2 = p2.x + p2.w * 2.05;
    quad(ctx, deckIn1, p1.y, deckOut1, p1.y, deckOut2, p2.y, deckIn2, p2.y, light ? INK.woodLight : INK.wood);
    // Plank seams and a glowing guide line down the middle of the deck.
    quad(ctx, deckIn1, p1.y, deckOut1, p1.y, deckOut1, p1.y - Math.max(1, (p1.y - p2.y) * 0.22), deckIn1, p1.y - Math.max(1, (p1.y - p2.y) * 0.22), INK.woodDark);
    const guide1 = p1.x + p1.w * 1.52;
    const guide2 = p2.x + p2.w * 1.52;
    const guideW = Math.max(1, p1.w * 0.045);
    quad(ctx, guide1 - guideW / 2, p1.y, guide1 + guideW / 2, p1.y, guide2 + guideW / 2, p2.y, guide2 - guideW / 2, p2.y, INK.star);
    quad(ctx, deckOut1 - guideW, p1.y, deckOut1, p1.y, deckOut2, p2.y, deckOut2 - guideW, p2.y, INK.red);
  }

  // Boost pad: three glowing chevrons painted on the asphalt.
  if (segment.boostPadX !== null) {
    const padCentre1 = p1.x + segment.boostPadX * p1.w;
    const padCentre2 = p2.x + segment.boostPadX * p2.w;
    const padHalf1 = p1.w * 0.34;
    const padHalf2 = p2.w * 0.34;
    quad(ctx, padCentre1 - padHalf1, p1.y, padCentre1 + padHalf1, p1.y, padCentre2 + padHalf2, p2.y, padCentre2 - padHalf2, p2.y, INK.seaDeep);
    const midY = (p1.y + p2.y) / 2;
    const midCentre = (padCentre1 + padCentre2) / 2;
    const midHalf = (padHalf1 + padHalf2) / 2;
    quad(ctx, midCentre - midHalf * 0.8, p1.y - 1, midCentre, midY, midCentre + midHalf * 0.8, p1.y - 1, midCentre, p1.y - Math.max(2, (p1.y - p2.y) * 0.3), INK.spark);
    quad(ctx, midCentre - midHalf * 0.8, midY, midCentre, p2.y + 1, midCentre + midHalf * 0.8, midY, midCentre, midY - Math.max(2, (p1.y - p2.y) * 0.3), INK.white);
  }

  // Start/finish checkerboard across the full road width.
  if (segment.checkered) {
    const columns = 10;
    for (let i = 0; i < columns; i++) {
      const t1 = -1 + (i / columns) * 2;
      const t2 = -1 + ((i + 1) / columns) * 2;
      quad(
        ctx,
        p1.x + t1 * p1.w, p1.y, p1.x + t2 * p1.w, p1.y,
        p2.x + t2 * p2.w, p2.y, p2.x + t1 * p2.w, p2.y,
        (i + segment.index) % 2 ? INK.outline : INK.white,
      );
    }
  }

  // Sunset haze swallows the far road.
  if (segment.fog > 0.02) {
    ctx.save();
    ctx.globalAlpha = segment.fog * 0.5;
    rect(ctx, 0, p2.y, VIEW_W, p1.y - p2.y, INK.horizon);
    ctx.restore();
  }
}

// Project a world-anchored thing (kart, box, hazard) through its segment.
function projectOnSegment(segment, dist, lateralX, height = 0) {
  const percent = segmentPercent(dist);
  const scale = lerp(segment.p1.screen.scale, segment.p2.screen.scale, percent);
  const baseX = lerp(segment.p1.screen.x, segment.p2.screen.x, percent);
  const baseY = lerp(segment.p1.screen.y, segment.p2.screen.y, percent);
  return {
    x: baseX + scale * lateralX * ROAD_WIDTH * (VIEW_W / 2),
    y: baseY - scale * height * (VIEW_H / 2),
    scale,
    width: (worldWidth) => scale * worldWidth * (VIEW_W / 2),
  };
}

function drawKartOnRoad(ctx, state, kart, projected) {
  const width = clamp(projected.width(KART_WORLD_WIDTH), 4, 240);
  const spinAngle = kart.spinT > 0 ? (1 - kart.spinT / SPIN_DURATION) * Math.PI * 2 : 0;
  const bounce = Math.round(Math.sin(state.time * 26 + kart.id * 2) * speedFraction(kart) * 1.6);
  drawKart(ctx, projected.x, projected.y, width, {
    paint: kart.paint,
    steer: kart.steerVisual,
    drift: kart.driftVisual,
    spinAngle,
    flame: kart.boostT > 0 ? clamp(kart.boostT, 0, 1) * (0.55 + kart.boostPower * 0.55) : 0,
    shield: kart.shield,
    bounce,
    time: state.time + kart.id,
  });
  if (!kart.isPlayer && width > 36) {
    drawNameTag(ctx, projected.x, projected.y - width * 0.86, kart.name, kart.paint.body);
  }
}

// ------------------------------------------------------------ whole scene
export function drawScene(ctx, state, dt) {
  const player = state.player;
  // Segment world Z lives inside one lap, so the camera wraps with it; segments past
  // the start line get a full lap added back through the loop offset below.
  const rawCameraZ = player.totalDist - PLAYER_Z;
  const cameraZ = ((rawCameraZ % state.track.length) + state.track.length) % state.track.length;
  const cameraX = player.x * ROAD_WIDTH;
  const baseSegment = findSegment(state.track, cameraZ);
  const basePercent = segmentPercent(cameraZ);
  const playerSegment = findSegment(state.track, player.totalDist);
  const playerPercent = segmentPercent(player.totalDist);
  const playerY = lerp(playerSegment.p1.world.y, playerSegment.p2.world.y, playerPercent);
  const cameraY = CAMERA_HEIGHT + playerY;

  ctx.save();
  if (state.shake > 0.1) {
    const shakeX = Math.round((state.rng.next() - 0.5) * state.shake * 2);
    const shakeY = Math.round((state.rng.next() - 0.5) * state.shake * 1.4);
    ctx.translate(shakeX, shakeY);
  }

  drawSky(ctx, state, dt);
  rect(ctx, 0, 196, VIEW_W, VIEW_H - 196, INK.grassDark);

  // Project and paint the road from near to far, remembering the visible segments
  // so everything standing on them can be drawn back-to-front afterwards.
  const visible = [];
  let maxY = VIEW_H;
  let x = 0;
  let dx = -(baseSegment.curve * basePercent);
  for (let n = 0; n < DRAW_DISTANCE; n++) {
    const segment = state.track.segments[(baseSegment.index + n) % state.track.segments.length];
    segment.looped = segment.index < baseSegment.index;
    segment.fog = Math.pow(n / DRAW_DISTANCE, 2.1);
    segment.clip = maxY;
    const loopOffset = segment.looped ? state.track.length : 0;
    projectPoint(segment.p1, cameraX - x, cameraY, cameraZ - loopOffset, VIEW_W, VIEW_H);
    projectPoint(segment.p2, cameraX - x - dx, cameraY, cameraZ - loopOffset, VIEW_W, VIEW_H);
    x += dx;
    dx += segment.curve;
    if (segment.p1.camera.z <= CAMERA_DEPTH || segment.p2.screen.y >= segment.p1.screen.y || segment.p2.screen.y >= maxY) {
      continue;
    }
    drawRoadSegment(ctx, segment);
    visible.push(segment);
    maxY = segment.p1.screen.y;
  }
  const visibleByIndex = new Map(visible.map((segment) => [segment.index, segment]));

  // Back-to-front: scenery, boxes, hazards, seekers, then karts.
  for (let i = visible.length - 1; i >= 0; i--) {
    const segment = visible[i];
    for (const sprite of segment.sprites) {
      const projected = projectOnSegment(segment, segment.index * SEG_LEN, sprite.offset);
      let width = projected.width(SCENERY_WORLD_WIDTH[sprite.kind] * sprite.scale);
      if (sprite.kind === 'lamp') width = Math.min(width, 84);
      if (sprite.kind.startsWith('sign')) width = Math.min(width, 150);
      if (width < 3 || projected.x < -width || projected.x > VIEW_W + width) continue;
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, VIEW_W, Math.max(0, segment.clip + 2));
      ctx.clip();
      drawScenery(ctx, sprite.kind, projected.x, projected.y, width, sprite.flip, state.time);
      ctx.restore();
    }
    if (segment.index === 0) {
      const p1 = segment.p1.screen;
      drawGantry(ctx, p1.x - p1.w * 1.12, p1.x + p1.w * 1.12, p1.y, p1.w, state.time);
    }
    for (const box of segment.itemBoxes) {
      if (box.taken) continue;
      const projected = projectOnSegment(segment, segment.index * SEG_LEN + SEG_LEN / 2, box.x);
      const width = clamp(projected.width(BOX_WORLD_WIDTH), 3, 150);
      if (width >= 5) drawItemBox(ctx, projected.x, projected.y, width, state.time);
    }
  }

  const segmentFor = (dist) => {
    const index = Math.floor((((dist % state.track.length) + state.track.length) % state.track.length) / SEG_LEN);
    return visibleByIndex.get(index);
  };

  for (const hazard of state.hazards) {
    const segment = segmentFor(hazard.dist);
    if (!segment) continue;
    const projected = projectOnSegment(segment, hazard.dist, hazard.x);
    const width = clamp(projected.width(560), 3, 120);
    if (width >= 6) drawPeel(ctx, projected.x, projected.y, width, state.time);
  }
  for (const seeker of state.seekers) {
    const segment = segmentFor(seeker.dist);
    if (!segment) continue;
    const projected = projectOnSegment(segment, seeker.dist, seeker.x, 320);
    const width = clamp(projected.width(520), 4, 110);
    if (width >= 6) drawSeekerSpark(ctx, projected.x, projected.y, width, state.time);
  }

  const rivals = state.karts
    .filter((kart) => !kart.isPlayer)
    .sort((a, b) => b.totalDist - a.totalDist);
  for (const kart of rivals) {
    const segment = segmentFor(kart.totalDist);
    if (!segment) continue;
    const projected = projectOnSegment(segment, kart.totalDist, kart.x);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, Math.max(0, segment.clip + 4));
    ctx.clip();
    drawKartOnRoad(ctx, state, kart, projected);
    ctx.restore();
  }

  // Particles (drift sparks, bursts, seeker trails) through their segments.
  for (const particle of state.particles) {
    const segment = segmentFor(particle.dist);
    if (!segment) continue;
    const projected = projectOnSegment(segment, particle.dist, particle.x, particle.height);
    const size = clamp(projected.width(particle.size), 1, 12); // sparks read as sparks, not blobs
    ctx.save();
    ctx.globalAlpha = clamp(1 - particle.life / particle.maxLife, 0, 1);
    rect(ctx, projected.x - size / 2, projected.y - size / 2, size, size, particle.colour);
    ctx.restore();
  }

  // The player kart, big at the bottom centre, leaning into the steering.
  const playerScreenX = VIEW_W / 2 - player.steerVisual * 9 - player.driftVisual * 7;
  const playerGroundY = VIEW_H - 22; // exhaust flames stay inside the frame
  if (player.offRoad && player.speed > 0) {
    for (let i = 0; i < 7; i++) {
      const dustX = playerScreenX + (state.rng.next() - 0.5) * 120;
      const dustY = playerGroundY - state.rng.next() * 26;
      const dustSize = 5 + state.rng.next() * 11;
      ctx.save();
      ctx.globalAlpha = 0.5;
      rect(ctx, dustX, dustY, dustSize, dustSize * 0.7, INK.sand);
      ctx.restore();
    }
  }
  drawKartOnRoad(ctx, state, player, {
    x: playerScreenX,
    y: playerGroundY,
    scale: 0,
    width: () => 142,
  });

  // Boost speed-lines streaking past the edges of the frame.
  if (player.boostT > 0 && player.speed > 0) {
    ctx.save();
    ctx.globalAlpha = clamp(player.boostT, 0, 0.55);
    for (let i = 0; i < 16; i++) {
      const side = i % 2 === 0 ? 0 : 1;
      const lineY = 120 + ((i * 67 + Math.floor(state.time * 900)) % (VIEW_H - 120));
      const lineX = side === 0 ? (i * 13) % 70 : VIEW_W - ((i * 17) % 70) - 46;
      rect(ctx, lineX, lineY, 46, 3, INK.white);
    }
    ctx.restore();
  }

  ctx.restore();
}
