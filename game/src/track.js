// track.js — the Sunset Coast circuit: segment-built curves and hills, roadside scenery,
// item-box rows, boost pads, the pier shortcut, and the perspective projection maths.

import { makeRng, clamp } from './util.js';

export const SEG_LEN = 200;          // world units per road segment
export const ROAD_WIDTH = 2000;      // half-width of the asphalt, world units
export const RUMBLE = 3;             // segments per red/white rumble stripe
export const CAMERA_HEIGHT = 1050;   // camera height above the road, world units
export const CAMERA_DEPTH = 0.84;    // 1 / tan(field-of-view / 2), field of view about 100 degrees
export const PLAYER_Z = CAMERA_HEIGHT * CAMERA_DEPTH; // camera sits this far behind the player kart
export const MAX_SPEED = SEG_LEN * 60;                // one segment per frame at 60 fps
export const DRAW_DISTANCE = 110;    // segments drawn ahead of the camera
export const TOTAL_LAPS = 3;

const easeInOut = (a, b, t) => a + (b - a) * (-Math.cos(t * Math.PI) / 2 + 0.5);
const easeIn = (a, b, t) => a + (b - a) * t * t;

function lastY(segments) {
  return segments.length === 0 ? 0 : segments[segments.length - 1].p2.world.y;
}

function addSegment(segments, curve, y) {
  const n = segments.length;
  segments.push({
    index: n,
    curve,
    p1: { world: { x: 0, y: lastY(segments), z: n * SEG_LEN }, camera: {}, screen: {} },
    p2: { world: { x: 0, y, z: (n + 1) * SEG_LEN }, camera: {}, screen: {} },
    sprites: [],
    itemBoxes: [],
    boostPadX: null,
    pierShortcut: false,
    checkered: n < 3,
    looped: false,
    fog: 0,
    clip: 0,
  });
}

// One stretch of road: curve and hill ease in, hold, then ease back out.
function addRoad(segments, enter, hold, leave, curve, hill) {
  const startY = lastY(segments);
  const endY = startY + hill * SEG_LEN;
  const total = enter + hold + leave;
  for (let n = 0; n < enter; n++) {
    addSegment(segments, easeInOut(0, curve, n / enter), easeInOut(startY, endY, n / total));
  }
  for (let n = 0; n < hold; n++) {
    addSegment(segments, curve, easeInOut(startY, endY, (enter + n) / total));
  }
  for (let n = 0; n < leave; n++) {
    addSegment(segments, easeInOut(curve, 0, n / leave), easeInOut(startY, endY, (enter + hold + n) / total));
  }
}

// The circuit, sector by sector. Positive curve bends right, negative bends left;
// hill is the height gained over the sector, in segment lengths.
const SECTORS = [
  { enter: 30, hold: 40, leave: 30, curve: 0, hill: 6 },     // start straight, gentle rise past the grandstand
  { enter: 35, hold: 45, leave: 35, curve: 3, hill: 10 },    // lighthouse right sweeper, climbing
  { enter: 30, hold: 35, leave: 30, curve: -4, hill: -14 },  // downhill left onto the beach straight
  { enter: 25, hold: 30, leave: 25, curve: 0, hill: -4 },    // beach straight, boost pads
  { enter: 40, hold: 50, leave: 40, curve: -5, hill: 8 },    // long left around the bay
  { enter: 30, hold: 30, leave: 30, curve: 4, hill: 16 },    // right climb to the cliff
  { enter: 35, hold: 40, leave: 35, curve: -3, hill: -6 },   // cliff-top left, sea below
  { enter: 25, hold: 25, leave: 25, curve: 6, hill: -18 },   // steep right drop — drift country
  { enter: 30, hold: 35, leave: 30, curve: -2, hill: 4 },    // harbour esses begin
  { enter: 30, hold: 35, leave: 30, curve: 5, hill: 6 },     // pier right: the wooden shortcut cuts this corner
  { enter: 35, hold: 40, leave: 35, curve: -6, hill: -10 },  // tight left hairpin by the market stalls
  { enter: 30, hold: 45, leave: 30, curve: 2, hill: 12 },    // uphill right toward the palms
  { enter: 35, hold: 40, leave: 35, curve: -4, hill: -16 },  // sunset left, dropping to the shore
  { enter: 30, hold: 50, leave: 30, curve: 3, hill: 2 },     // final right onto the home straight
];

export function buildTrack(seed = 7) {
  const segments = [];
  for (const sector of SECTORS) {
    addRoad(segments, sector.enter, sector.hold, sector.leave, sector.curve, sector.hill);
  }
  // Close the loop vertically: ease the last stretch back to the start height.
  const drop = lastY(segments);
  const closing = 60;
  for (let n = 0; n < closing; n++) {
    addSegment(segments, easeInOut(0, 0, n / closing), easeIn(drop, 0, (n + 1) / closing));
  }

  const rng = makeRng(seed);
  const total = segments.length;

  // The pier shortcut hugs the inside of the harbour right-hander (sector 10).
  let sectorStart = 0;
  const sectorStarts = SECTORS.map((sector) => {
    const start = sectorStart;
    sectorStart += sector.enter + sector.hold + sector.leave;
    return start;
  });
  const pierFrom = sectorStarts[9] + 18;
  const pierTo = sectorStarts[9] + SECTORS[9].enter + SECTORS[9].hold + 14;
  for (let i = pierFrom; i < pierTo && i < total; i++) segments[i].pierShortcut = true;

  for (let i = 0; i < total; i++) {
    const segment = segments[i];

    // Roadside scenery, denser near the start and the harbour.
    const roll = rng.next();
    if (i % 9 === 0 && roll < 0.85) {
      segment.sprites.push({ kind: 'palm', offset: -rng.range(1.7, 3.4), scale: rng.range(0.9, 1.5), flip: rng.next() < 0.5 });
    }
    if (i % 13 === 0 && roll > 0.25) {
      segment.sprites.push({ kind: 'palm', offset: rng.range(1.8, 3.6), scale: rng.range(0.8, 1.4), flip: rng.next() < 0.5 });
    }
    if (i % 47 === 0) segment.sprites.push({ kind: 'umbrella', offset: -rng.range(1.6, 2.4), scale: 1, flip: false });
    if (i % 61 === 0) segment.sprites.push({ kind: 'rock', offset: rng.range(1.7, 2.6), scale: rng.range(0.8, 1.3), flip: false });
    if (i % 37 === 0) segment.sprites.push({ kind: 'lamp', offset: -1.35, scale: 1, flip: false });
    if (i % 37 === 18) segment.sprites.push({ kind: 'lamp', offset: 1.35, scale: 1, flip: true });

    // Warning signs stand before each real bend, on the outside of the turn.
    const ahead = segments[(i + 55) % total];
    if (i % 55 === 0 && Math.abs(ahead.curve) >= 3.5) {
      segment.sprites.push({ kind: ahead.curve > 0 ? 'signRight' : 'signLeft', offset: ahead.curve > 0 ? -1.45 : 1.45, scale: 1, flip: false });
    }
  }

  // Landmarks: grandstand and gantry at the line, lighthouse on the first sweeper,
  // market stalls at the hairpin, a shortcut sign where the pier begins.
  for (let i = 6; i < 90; i += 14) segments[i].sprites.push({ kind: 'grandstand', offset: -3.1, scale: 1.05, flip: false });
  for (let i = 10; i < 80; i += 18) segments[i].sprites.push({ kind: 'crowd', offset: 2.7, scale: 0.95, flip: false });
  segments[sectorStarts[1] + 55].sprites.push({ kind: 'lighthouse', offset: 3.4, scale: 2.6, flip: false });
  segments[sectorStarts[1] + 120].sprites.push({ kind: 'lighthouse', offset: -3.8, scale: 2.0, flip: false });
  for (let i = 0; i < 5; i++) {
    segments[sectorStarts[10] + 30 + i * 16].sprites.push({ kind: 'stall', offset: -2.2, scale: 1.2, flip: false });
  }
  segments[pierFrom - 26].sprites.push({ kind: 'signShortcut', offset: 1.5, scale: 1.15, flip: false });
  segments[pierFrom - 4].sprites.push({ kind: 'signShortcut', offset: 1.5, scale: 1.15, flip: false });

  // Item-box rows: three boxes across the road, spaced so a lap offers several pickups.
  for (let i = 150; i < total - 40; i += 175) {
    for (const x of [-0.55, 0, 0.55]) {
      segments[i].itemBoxes.push({ x, taken: false, respawnAt: 0 });
    }
  }
  // Boost pads on the straights, alternating sides so the racing line matters.
  const padSpots = [sectorStarts[3] + 30, sectorStarts[3] + 62, sectorStarts[7] + 55, sectorStarts[11] + 60, sectorStarts[13] + 55];
  padSpots.forEach((index, n) => {
    if (segments[index]) segments[index].boostPadX = n % 2 === 0 ? -0.45 : 0.45;
  });

  return {
    segments,
    length: total * SEG_LEN,
    pierFrom,
    pierTo,
    minimap: buildMinimapPoints(segments),
  };
}

// A closed-loop outline for the HUD minimap, integrated from the curve of each segment.
function buildMinimapPoints(segments) {
  const points = [];
  let heading = -Math.PI / 2;
  let x = 0;
  let y = 0;
  // A constant turning bias closes the loop; each bend's curve wiggles the outline.
  const steps = Math.ceil(segments.length / 6);
  const closingBias = (Math.PI * 2) / steps;
  for (let i = 0; i < segments.length; i += 6) {
    heading += closingBias + segments[i].curve * 0.0028 * 6;
    x += Math.cos(heading) * 6;
    y += Math.sin(heading) * 6;
    points.push({ x, y, segment: i });
  }
  // Spread the closing gap evenly so the outline joins up like a real circuit map.
  const gapX = -x;
  const gapY = -y;
  points.forEach((point, i) => {
    const t = i / points.length;
    point.x += gapX * t;
    point.y += gapY * t;
  });
  const xs = points.map((point) => point.x);
  const ys = points.map((point) => point.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const span = Math.max(maxX - minX, maxY - minY) || 1;
  for (const point of points) {
    point.nx = (point.x - minX) / span;
    point.ny = (point.y - minY) / span;
  }
  return points;
}

export function findSegment(track, z) {
  const wrapped = ((z % track.length) + track.length) % track.length;
  return track.segments[Math.floor(wrapped / SEG_LEN) % track.segments.length];
}

// Project one road point into the 640x360 logical frame. Screen coordinates are rounded
// to whole pixels: the whole game moves on the integer pixel grid.
export function projectPoint(point, cameraX, cameraY, cameraZ, width, height) {
  point.camera.x = (point.world.x || 0) - cameraX;
  point.camera.y = (point.world.y || 0) - cameraY;
  point.camera.z = (point.world.z || 0) - cameraZ;
  point.screen.scale = CAMERA_DEPTH / Math.max(1, point.camera.z);
  point.screen.x = Math.round(width / 2 + point.screen.scale * point.camera.x * (width / 2));
  point.screen.y = Math.round(height / 2 - point.screen.scale * point.camera.y * (height / 2));
  point.screen.w = Math.round(point.screen.scale * ROAD_WIDTH * (width / 2));
}

export function segmentPercent(z) {
  return (z % SEG_LEN) / SEG_LEN;
}

export function isOffRoad(x, segment) {
  if (Math.abs(x) <= 1) return false;
  // The pier planks count as road while the shortcut lasts.
  if (segment && segment.pierShortcut && x > 1 && x < 2.05) return false;
  return true;
}

export function clampToWorld(x) {
  return clamp(x, -2.6, 2.6);
}
