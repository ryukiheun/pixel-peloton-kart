// sprites.js — every picture in the game, drawn procedurally from palette rectangles.
// No image files: karts, palms, the lighthouse, item boxes and signs are pixel shapes
// built here, lit from the upper left (bright top-left faces, shaded bottom-right faces).

import { INK, PALETTE } from './palette.js';

// One axis-aligned pixel block, snapped to the integer grid.
function block(ctx, x, y, w, h, colour) {
  ctx.fillStyle = colour;
  ctx.fillRect(Math.round(x), Math.round(y), Math.max(1, Math.round(w)), Math.max(1, Math.round(h)));
}

function polygon(ctx, points, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(Math.round(points[0][0]), Math.round(points[0][1]));
  for (let i = 1; i < points.length; i++) ctx.lineTo(Math.round(points[i][0]), Math.round(points[i][1]));
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------- karts
// Rear three-quarter view, origin at the ground under the kart's centre.
// opts: paint {body,lit,shade,helmet}, steer -1..1, drift -1..1, spinAngle (radians, one
// full turn while spinning), flame 0..1 boost fire, shield bool, bounce pixels, time.
export function drawKart(ctx, cx, groundY, width, opts) {
  const w = width;
  const h = width * 0.78;
  const unit = w / 32; // the kart is designed on a 32-pixel-wide grid
  const spinSquash = opts.spinAngle ? Math.cos(opts.spinAngle) : 1;
  const facing = spinSquash < 0 ? -1 : 1;
  const squash = Math.max(0.18, Math.abs(spinSquash));
  const lean = (opts.steer || 0) * unit * 1.6 + (opts.drift || 0) * unit * 2.4;
  const bounce = opts.bounce || 0;
  const paint = opts.paint;

  ctx.save();
  ctx.translate(Math.round(cx), Math.round(groundY));
  ctx.scale(squash * facing, 1);
  if (opts.drift) ctx.rotate(opts.drift * -0.06);

  const bx = (gx, gy, gw, gh, colour) =>
    block(ctx, (gx - 16) * unit, -h + gy * unit + bounce, gw * unit, gh * unit, colour);
  const leanBx = (gx, gy, gw, gh, colour) =>
    block(ctx, (gx - 16) * unit + lean * (1 - gy / 26), -h + gy * unit + bounce, gw * unit, gh * unit, colour);

  // Ground shadow, offset down-right because the light sits upper-left.
  block(ctx, -15 * unit, -2.2 * unit, 31 * unit, 2.4 * unit, 'rgba(27,16,53,0.45)');
  block(ctx, -12 * unit, -3.2 * unit, 25 * unit, 1.4 * unit, 'rgba(27,16,53,0.35)');

  // Boost flames pour from both exhausts before anything else is drawn.
  if (opts.flame > 0) {
    const flicker = 0.75 + 0.45 * Math.sin((opts.time || 0) * 46 + cx);
    const length = (3.5 + 6.5 * opts.flame) * flicker;
    for (const pipeX of [9.5, 20.5]) {
      polygon(ctx, [
        [(pipeX - 0.9 - 16) * unit, -h + 21.5 * unit + bounce],
        [(pipeX + 2.9 - 16) * unit, -h + 21.5 * unit + bounce],
        [(pipeX + 1 - 16) * unit, -h + (21.5 + length) * unit + bounce],
      ], INK.red);
      polygon(ctx, [
        [(pipeX + 0.3 - 16) * unit, -h + 21.5 * unit + bounce],
        [(pipeX + 1.7 - 16) * unit, -h + 21.5 * unit + bounce],
        [(pipeX + 1 - 16) * unit, -h + (21.5 + length * 0.68) * unit + bounce],
      ], INK.sunLow);
      polygon(ctx, [
        [(pipeX + 0.6 - 16) * unit, -h + 21.5 * unit + bounce],
        [(pipeX + 1.4 - 16) * unit, -h + 21.5 * unit + bounce],
        [(pipeX + 1 - 16) * unit, -h + (21.5 + length * 0.4) * unit + bounce],
      ], INK.sunCore);
    }
  }

  // Rear wheels: fat, dark, with a lit top-left rim and a bright hub.
  for (const wheelX of [1, 25]) {
    bx(wheelX, 15, 6, 10, INK.outline);
    bx(wheelX + 0.7, 15.7, 4.6, 8.6, INK.asphaltDark);
    bx(wheelX + 0.7, 15.7, 4.6, 1.6, INK.asphaltLight); // lit tread
    bx(wheelX + 2, 18.4, 2, 3.2, INK.metal);
    bx(wheelX + 2.6, 19.2, 0.9, 1.6, INK.white);
  }
  // Front wheels peek out ahead of the bodywork.
  for (const wheelX of [3.4, 24.6]) {
    bx(wheelX, 13.5, 4, 6.5, INK.outline);
    bx(wheelX + 0.6, 14.1, 2.8, 5.3, INK.asphaltDark);
    bx(wheelX + 0.6, 14.1, 2.8, 1.1, INK.asphaltLight);
  }

  // Chassis and rear bodywork: lit face on top, shade underneath.
  leanBx(6, 16, 20, 6.5, paint.shade);
  leanBx(6, 15, 20, 2.2, paint.body);
  leanBx(6, 15, 20, 0.9, paint.lit);
  leanBx(7.5, 12.5, 17, 3.2, paint.body);
  leanBx(7.5, 12.5, 17, 1, paint.lit);
  leanBx(7.5, 12.5, 2.2, 3.2, paint.lit);   // left flank catches the light
  leanBx(22.3, 12.5, 2.2, 3.2, paint.shade);
  // Rear lights and the number plate.
  leanBx(8, 18.6, 3.4, 1.7, INK.red);
  leanBx(20.6, 18.6, 3.4, 1.7, INK.red);
  leanBx(8, 18.6, 3.4, 0.6, INK.candy);
  leanBx(20.6, 18.6, 3.4, 0.6, INK.candy);
  leanBx(13.4, 17.8, 5.2, 3.6, INK.white);
  leanBx(13.4, 17.8, 5.2, 0.7, INK.metal);
  leanBx(14.6, 18.8, 2.8, 0.8, INK.outline); // number plate digit strokes
  leanBx(16.6, 18.8, 0.8, 2.2, INK.outline);
  leanBx(14.6, 20.2, 2.8, 0.8, INK.outline);
  // Exhaust pipes.
  bx(9.5, 21.2, 2, 1.6, INK.metal);
  bx(20.5, 21.2, 2, 1.6, INK.metal);
  bx(9.9, 21.6, 1.2, 0.9, INK.outline);
  bx(20.9, 21.6, 1.2, 0.9, INK.outline);

  // Spoiler on two struts behind the seat, striped in the paint's lit colour.
  leanBx(9.5, 10.2, 1.6, 3.4, INK.asphaltDark);
  leanBx(20.9, 10.2, 1.6, 3.4, INK.asphaltDark);
  leanBx(5.5, 8.6, 21, 2.4, paint.shade);
  leanBx(5.5, 8.6, 21, 1.1, paint.lit);
  leanBx(5.5, 9.7, 21, 0.7, INK.white);
  leanBx(5.5, 7.8, 2.2, 3.2, paint.body);
  leanBx(24.3, 7.8, 2.2, 3.2, paint.shade);

  // Seat, driver torso, arms reaching for the wheel.
  leanBx(11, 9.5, 10, 4.5, INK.asphaltDark);
  leanBx(11, 9.5, 10, 1, INK.asphaltLight);
  leanBx(12.2, 7.6, 7.6, 4.6, paint.shade);        // racing suit
  leanBx(12.2, 7.6, 7.6, 1.4, paint.body);
  leanBx(12.2, 7.6, 2, 4.6, paint.lit);
  leanBx(14.9, 7.6, 2.2, 4.6, INK.white);          // suit stripe down the back
  leanBx(9.6, 8.6, 3, 1.8, paint.body);            // left arm
  leanBx(19.4, 8.6, 3, 1.8, paint.shade);          // right arm in shade
  leanBx(9.2, 9.8, 1.8, 1.6, INK.paper);           // gloves
  leanBx(21, 9.8, 1.8, 1.6, INK.paper);

  // Helmet: round pixel dome, visor band, centre stripe, lit upper-left crescent.
  leanBx(12.6, 1.6, 6.8, 1.6, paint.helmet);
  leanBx(11.6, 2.8, 8.8, 3.4, paint.helmet);
  leanBx(12.2, 6, 7.6, 1.8, paint.helmet);
  leanBx(11.6, 2.8, 2.4, 3.4, INK.white);           // sunlit crescent
  leanBx(18.2, 2.8, 2.2, 3.4, 'rgba(27,16,53,0.28)');
  leanBx(15, 1.2, 2, 6.4, paint.body);             // centre stripe
  leanBx(11.6, 4.6, 8.8, 1.1, INK.outline);         // visor shadow line at the back

  ctx.restore();

  // Bubble shield: a translucent dome with two hard pixel highlights.
  if (opts.shield) {
    const radius = w * 0.54;
    const centreY = groundY - h * 0.48;
    ctx.save();
    ctx.globalAlpha = 0.28 + 0.08 * Math.sin((opts.time || 0) * 6);
    ctx.fillStyle = INK.shield;
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(centreY), Math.round(radius), 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.95;
    ctx.strokeStyle = INK.seaLight;
    ctx.lineWidth = Math.max(2, Math.round(unit * 0.9));
    ctx.stroke();
    ctx.restore();
    block(ctx, cx - radius * 0.62, centreY - radius * 0.72, unit * 3.2, unit * 1.4, INK.white);
    block(ctx, cx - radius * 0.72, centreY - radius * 0.5, unit * 1.6, unit * 2.6, INK.white);
  }
}

// Name tag floating over a rival kart, in the kart's own colour.
export function drawNameTag(ctx, cx, topY, name, colour) {
  ctx.save();
  ctx.font = 'bold 11px "Courier New", monospace';
  ctx.textAlign = 'center';
  const w = ctx.measureText(name).width + 10;
  block(ctx, cx - w / 2, topY - 13, w, 14, 'rgba(27,16,53,0.78)');
  block(ctx, cx - w / 2, topY - 13, w, 2, colour);
  ctx.fillStyle = INK.white;
  ctx.fillText(name, Math.round(cx), Math.round(topY - 2));
  ctx.restore();
}

// ---------------------------------------------------------------- items on the road
// A floating prize box: candy faces, white star, hard outline, readable before you reach it.
export function drawItemBox(ctx, cx, groundY, width, time) {
  const bob = Math.sin(time * 3.4 + cx * 0.05) * width * 0.07;
  const spin = 0.72 + 0.28 * Math.cos(time * 2.6 + cx * 0.03);
  const w = width * spin;
  const h = width * 0.92;
  const top = groundY - h - width * 0.34 + bob;
  // Shadow on the asphalt and a glow halo.
  block(ctx, cx - width * 0.4, groundY - width * 0.06, width * 0.8, width * 0.1, 'rgba(27,16,53,0.4)');
  ctx.save();
  ctx.globalAlpha = 0.3 + 0.14 * Math.sin(time * 5 + cx);
  ctx.fillStyle = INK.star;
  ctx.beginPath();
  ctx.arc(Math.round(cx), Math.round(top + h / 2), Math.round(width * 0.72), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // Cube: lit top face, bright front, shaded right face.
  polygon(ctx, [[cx - w / 2, top], [cx - w / 2 + width * 0.16, top - width * 0.16], [cx + w / 2 + width * 0.16, top - width * 0.16], [cx + w / 2, top]], INK.star);
  polygon(ctx, [[cx + w / 2, top], [cx + w / 2 + width * 0.16, top - width * 0.16], [cx + w / 2 + width * 0.16, top + h - width * 0.16], [cx + w / 2, top + h]], INK.coral);
  block(ctx, cx - w / 2, top, w, h, INK.candy);
  block(ctx, cx - w / 2, top, w, h * 0.16, INK.white);
  block(ctx, cx - w / 2, top, w * 0.16, h, INK.pink);
  block(ctx, cx - w / 2, top + h - h * 0.14, w, h * 0.14, INK.skyLow);
  // The question mark, drawn as pixels so it survives the shrink to thumbnail size.
  const u = width / 16;
  const qx = cx - 2.5 * u;
  const qy = top + h * 0.2;
  const glyph = ['01110', '10001', '00010', '00100', '00100', '00000', '00100'];
  glyph.forEach((row, ry) => {
    [...row].forEach((cell, rx) => {
      if (cell === '1') block(ctx, qx + rx * u, qy + ry * u, u, u, INK.white);
    });
  });
}

// A dropped slick peel: yellow-green, unmistakable, with a warning glint.
export function drawPeel(ctx, cx, groundY, width, time) {
  const u = width / 14;
  block(ctx, cx - 6 * u, groundY - 1.2 * u, 12 * u, 1.4 * u, 'rgba(27,16,53,0.4)');
  const peel = (x, y, w, h, colour) => block(ctx, cx + x * u, groundY + y * u, w * u, h * u, colour);
  peel(-5, -3, 3, 2.4, INK.amber);
  peel(2, -3, 3, 2.4, INK.amber);
  peel(-2.4, -5.4, 4.8, 3, INK.sun);
  peel(-1.2, -7.4, 2.4, 2.4, INK.sunCore);
  peel(-0.7, -9, 1.4, 1.8, INK.grass);
  peel(-4.4, -3.4, 1.4, 1.2, INK.white);
  if (Math.sin(time * 7 + cx) > 0.55) peel(3.4, -6.4, 1.3, 1.3, INK.white);
}

// The homing Seeker Spark: a crackling orb with a comet tail.
export function drawSeekerSpark(ctx, cx, centreY, width, time) {
  const u = width / 12;
  for (let i = 5; i >= 1; i--) {
    const tailY = centreY + i * u * 1.5;
    const wobble = Math.sin(time * 22 + i * 1.7) * u * 0.8;
    block(ctx, cx + wobble - (6 - i) * u * 0.5, tailY, (6 - i) * u, u * 1.3, i > 3 ? INK.violet : INK.spark);
  }
  ctx.save();
  ctx.globalAlpha = 0.45;
  ctx.fillStyle = INK.spark;
  ctx.beginPath();
  ctx.arc(Math.round(cx), Math.round(centreY), Math.round(width * 0.62), 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  block(ctx, cx - 3.4 * u, centreY - 3.4 * u, 6.8 * u, 6.8 * u, INK.spark);
  block(ctx, cx - 2.4 * u, centreY - 2.4 * u, 4.8 * u, 4.8 * u, INK.white);
  block(ctx, cx - 1.1 * u, centreY - 1.1 * u, 2.2 * u, 2.2 * u, INK.star);
  block(ctx, cx - 3.4 * u, centreY - 3.4 * u, 2 * u, 2 * u, INK.white);
}

// ---------------------------------------------------------------- roadside scenery
// Each kind is designed on its own pixel grid; width is the on-screen width in pixels.
const SCENERY = {
  palm(ctx, cx, groundY, w, flip, time) {
    const h = w * 1.9;
    const lean = (flip ? -1 : 1) * w * 0.16;
    const sway = Math.sin(time * 1.3 + cx * 0.02) * w * 0.02;
    // Trunk of stacked, ringed segments leaning away from the road.
    for (let i = 0; i < 9; i++) {
      const t = i / 9;
      const tx = cx + lean * t * t - w * 0.045;
      const ty = groundY - h * 0.72 * t;
      block(ctx, tx, ty - h * 0.085, w * 0.09, h * 0.09, i % 2 ? INK.wood : INK.woodDark);
      block(ctx, tx, ty - h * 0.085, w * 0.03, h * 0.09, INK.woodLight);
    }
    const topX = cx + lean + sway;
    const topY = groundY - h * 0.76;
    // Fronds: stepped pixel arcs fanning out, lit on top, dark underneath.
    const fronds = [[-1, 0.28], [-0.72, -0.34], [-0.25, -0.62], [0.3, -0.6], [0.75, -0.3], [1, 0.3]];
    for (const [fx, fy] of fronds) {
      for (let i = 0; i < 6; i++) {
        const t = i / 6;
        const px = topX + fx * w * 0.52 * t;
        const py = topY + fy * h * 0.3 * t + t * t * h * 0.16;
        block(ctx, px - w * 0.055, py, w * 0.13, h * 0.035, i % 2 ? INK.grass : INK.grassLight);
        block(ctx, px - w * 0.055, py + h * 0.03, w * 0.13, h * 0.02, INK.grassDark);
      }
    }
    block(ctx, topX - w * 0.09, topY + h * 0.01, w * 0.08, w * 0.08, INK.woodDark);
    block(ctx, topX + w * 0.02, topY + h * 0.02, w * 0.08, w * 0.08, INK.wood);
    block(ctx, cx - w * 0.3, groundY - h * 0.02, w * 0.6, h * 0.025, 'rgba(27,16,53,0.35)');
  },

  lighthouse(ctx, cx, groundY, w, flip, time) {
    const h = w * 2.5;
    const towerW = w * 0.34;
    block(ctx, cx - w * 0.55, groundY - h * 0.05, w * 1.1, h * 0.06, INK.asphaltDark);
    block(ctx, cx - w * 0.4, groundY - h * 0.1, w * 0.8, h * 0.06, INK.asphaltLight);
    // Striped tower, narrowing as it rises, lit face left.
    for (let i = 0; i < 6; i++) {
      const t = i / 6;
      const segW = towerW * (1 - t * 0.34);
      const segY = groundY - h * 0.08 - (i + 1) * h * 0.125;
      block(ctx, cx - segW / 2, segY, segW, h * 0.13, i % 2 ? INK.red : INK.white);
      block(ctx, cx - segW / 2, segY, segW * 0.3, h * 0.13, i % 2 ? INK.coral : INK.paper);
      block(ctx, cx + segW * 0.22, segY, segW * 0.28, h * 0.13, 'rgba(27,16,53,0.25)');
    }
    const lampY = groundY - h * 0.86;
    block(ctx, cx - towerW * 0.42, lampY, towerW * 0.84, h * 0.045, INK.outline);
    const glow = 0.65 + 0.35 * Math.sin(time * 2.2);
    ctx.save();
    ctx.globalAlpha = 0.35 * glow;
    ctx.fillStyle = INK.sun;
    ctx.beginPath();
    ctx.arc(Math.round(cx), Math.round(lampY - h * 0.045), Math.round(w * 0.42), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    block(ctx, cx - towerW * 0.3, lampY - h * 0.09, towerW * 0.6, h * 0.09, INK.sunCore);
    block(ctx, cx - towerW * 0.3, lampY - h * 0.09, towerW * 0.2, h * 0.09, INK.white);
    polygon(ctx, [[cx - towerW * 0.48, lampY - h * 0.09], [cx + towerW * 0.48, lampY - h * 0.09], [cx, lampY - h * 0.2]], INK.skyLow);
    block(ctx, cx - towerW * 0.12, groundY - h * 0.2, towerW * 0.24, h * 0.12, INK.outline);
  },

  grandstand(ctx, cx, groundY, w, flip, time) {
    const h = w * 0.62;
    block(ctx, cx - w / 2, groundY - h * 0.08, w, h * 0.08, INK.asphaltDark);
    // Three raked tiers of crowd dots in palette colours, deterministic per seat.
    for (let tier = 0; tier < 3; tier++) {
      const tierY = groundY - h * (0.14 + tier * 0.24);
      const tierW = w * (1 - tier * 0.07);
      block(ctx, cx - tierW / 2, tierY - h * 0.2, tierW, h * 0.22, tier % 2 ? INK.asphalt : INK.asphaltLight);
      const seats = Math.max(6, Math.floor(w / 7));
      for (let seat = 0; seat < seats; seat++) {
        const bounce = Math.abs(Math.sin(time * 4 + seat * 1.3 + tier)) * h * 0.03;
        const colour = PALETTE[28 + ((seat * 7 + tier * 3) % 12)];
        const sx = cx - tierW / 2 + (seat + 0.5) * (tierW / seats);
        const seatW = (tierW / seats) * 0.58;
        block(ctx, sx - seatW / 2, tierY - h * 0.13 - bounce, seatW, h * 0.09, colour);
        block(ctx, sx - seatW * 0.34, tierY - h * 0.19 - bounce, seatW * 0.68, h * 0.06, INK.paper);
      }
    }
    // Roof on posts with a sunset banner.
    block(ctx, cx - w * 0.46, groundY - h * 0.98, w * 0.05, h * 0.3, INK.metal);
    block(ctx, cx + w * 0.41, groundY - h * 0.98, w * 0.05, h * 0.3, INK.metal);
    polygon(ctx, [[cx - w * 0.56, groundY - h * 0.94], [cx + w * 0.56, groundY - h * 0.94], [cx + w * 0.48, groundY - h * 1.08], [cx - w * 0.48, groundY - h * 1.08]], INK.skyLow);
    block(ctx, cx - w * 0.5, groundY - h * 0.94, w, h * 0.09, INK.sunLow);
    block(ctx, cx - w * 0.5, groundY - h * 0.94, w, h * 0.03, INK.sun);
  },

  crowd(ctx, cx, groundY, w, flip, time) {
    const h = w * 0.42;
    block(ctx, cx - w / 2, groundY - h * 0.34, w, h * 0.1, INK.white);
    block(ctx, cx - w / 2, groundY - h * 0.34, w, h * 0.04, INK.red);
    const people = Math.max(5, Math.floor(w / 9));
    for (let i = 0; i < people; i++) {
      const bounce = Math.abs(Math.sin(time * 5 + i * 2.1)) * h * 0.12;
      const px = cx - w / 2 + (i + 0.5) * (w / people);
      block(ctx, px - w * 0.022, groundY - h * 0.62 - bounce, w * 0.044, h * 0.34, PALETTE[28 + ((i * 5) % 12)]);
      block(ctx, px - w * 0.016, groundY - h * 0.8 - bounce, w * 0.032, h * 0.18, INK.paper);
      if (i % 3 === 0) block(ctx, px + w * 0.02, groundY - h * 0.95 - bounce, w * 0.05, h * 0.16, INK.sun);
    }
  },

  umbrella(ctx, cx, groundY, w) {
    const h = w * 1.1;
    block(ctx, cx - w * 0.02, groundY - h * 0.8, w * 0.045, h * 0.8, INK.woodDark);
    for (let i = 0; i < 5; i++) {
      const t = i / 5;
      const segW = w * (1 - t * 0.82);
      block(ctx, cx - segW / 2, groundY - h * (0.78 + t * 0.2), segW, h * 0.07, i % 2 ? INK.white : INK.candy);
    }
    block(ctx, cx - w * 0.34, groundY - h * 0.05, w * 0.68, h * 0.05, 'rgba(27,16,53,0.3)');
  },

  rock(ctx, cx, groundY, w) {
    const h = w * 0.55;
    polygon(ctx, [[cx - w / 2, groundY], [cx - w * 0.28, groundY - h], [cx + w * 0.12, groundY - h * 0.86], [cx + w / 2, groundY]], INK.asphalt);
    polygon(ctx, [[cx - w / 2, groundY], [cx - w * 0.28, groundY - h], [cx - w * 0.05, groundY - h * 0.4], [cx - w * 0.08, groundY]], INK.metal);
    block(ctx, cx - w * 0.3, groundY - h * 0.92, w * 0.2, h * 0.1, INK.white);
  },

  lamp(ctx, cx, groundY, w, flip, time) {
    const h = w * 3.4;
    const dir = flip ? -1 : 1;
    block(ctx, cx - w * 0.05, groundY - h, w * 0.1, h, INK.asphaltDark);
    block(ctx, cx - w * 0.05, groundY - h, w * 0.04, h, INK.metal);
    block(ctx, cx + (dir > 0 ? 0 : -w * 0.85), groundY - h, w * 0.85, w * 0.09, INK.asphaltDark);
    const bulbX = cx + dir * w * 0.8;
    ctx.save();
    ctx.globalAlpha = 0.3 + 0.08 * Math.sin(time * 3 + cx);
    ctx.fillStyle = INK.sun;
    ctx.beginPath();
    ctx.arc(Math.round(bulbX), Math.round(groundY - h + w * 0.22), Math.round(w * 0.5), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    block(ctx, bulbX - w * 0.16, groundY - h + w * 0.06, w * 0.32, w * 0.3, INK.sunCore);
    block(ctx, bulbX - w * 0.16, groundY - h + w * 0.06, w * 0.32, w * 0.1, INK.white);
  },

  stall(ctx, cx, groundY, w) {
    const h = w * 0.78;
    block(ctx, cx - w * 0.44, groundY - h * 0.52, w * 0.88, h * 0.52, INK.wood);
    block(ctx, cx - w * 0.44, groundY - h * 0.52, w * 0.88, h * 0.1, INK.woodLight);
    for (let i = 0; i < 4; i++) {
      block(ctx, cx - w * 0.4 + i * w * 0.21, groundY - h * 0.44, w * 0.16, h * 0.16, PALETTE[28 + (i * 3) % 12]);
    }
    // Striped awning.
    for (let i = 0; i < 6; i++) {
      const sx = cx - w * 0.52 + i * w * 0.175;
      polygon(ctx, [[sx, groundY - h * 0.86], [sx + w * 0.175, groundY - h * 0.86], [sx + w * 0.21, groundY - h * 0.6], [sx - w * 0.035, groundY - h * 0.6]], i % 2 ? INK.white : INK.sea);
    }
    block(ctx, cx - w * 0.5, groundY - h * 0.92, w, h * 0.07, INK.woodDark);
  },

  signRight(ctx, cx, groundY, w) { drawArrowSign(ctx, cx, groundY, w, 1); },
  signLeft(ctx, cx, groundY, w) { drawArrowSign(ctx, cx, groundY, w, -1); },

  signShortcut(ctx, cx, groundY, w, flip, time) {
    const h = w * 1.15;
    block(ctx, cx - w * 0.05, groundY - h * 0.62, w * 0.1, h * 0.62, INK.woodDark);
    block(ctx, cx - w * 0.62, groundY - h, w * 1.24, h * 0.44, INK.wood);
    block(ctx, cx - w * 0.62, groundY - h, w * 1.24, h * 0.09, INK.woodLight);
    block(ctx, cx - w * 0.56, groundY - h * 0.94, w * 1.12, h * 0.32, INK.seaDeep);
    ctx.save();
    ctx.font = `bold ${Math.max(7, Math.round(w * 0.21))}px "Courier New", monospace`;
    ctx.textAlign = 'center';
    ctx.fillStyle = INK.star;
    ctx.fillText('PIER CUT', Math.round(cx), Math.round(groundY - h * 0.78));
    ctx.fillStyle = INK.white;
    ctx.fillText('SHORTCUT >', Math.round(cx), Math.round(groundY - h * 0.64));
    ctx.restore();
    if (Math.sin(time * 4) > 0.2) block(ctx, cx + w * 0.44, groundY - h * 1.06, w * 0.12, w * 0.12, INK.sun);
  },
};

function drawArrowSign(ctx, cx, groundY, w, direction) {
  const h = w * 1.2;
  block(ctx, cx - w * 0.045, groundY - h * 0.66, w * 0.09, h * 0.66, INK.metal);
  block(ctx, cx - w * 0.52, groundY - h, w * 1.04, h * 0.42, INK.sun);
  block(ctx, cx - w * 0.52, groundY - h, w * 1.04, h * 0.08, INK.sunCore);
  block(ctx, cx - w * 0.52, groundY - h * 0.66, w * 1.04, h * 0.08, INK.sunLow);
  // Chevron arrow pointing into the bend.
  const cy = groundY - h * 0.79;
  for (let i = 0; i < 3; i++) {
    const ax = cx + direction * (i - 1) * w * 0.24;
    polygon(ctx, [
      [ax - direction * w * 0.1, cy - h * 0.13],
      [ax + direction * w * 0.12, cy],
      [ax - direction * w * 0.1, cy + h * 0.13],
      [ax - direction * w * 0.02, cy],
    ], INK.outline);
  }
}

export function drawScenery(ctx, kind, cx, groundY, width, flip, time) {
  const draw = SCENERY[kind];
  if (draw) draw(ctx, cx, groundY, Math.max(2, width), flip, time);
}

export function sceneryAspect(kind) {
  return {
    palm: 1.9, lighthouse: 2.5, grandstand: 0.62, crowd: 0.42, umbrella: 1.1,
    rock: 0.55, lamp: 3.4, stall: 0.78, signRight: 1.2, signLeft: 1.2, signShortcut: 1.15,
  }[kind] || 1;
}

// The start/finish gantry: two towers and a banner arching over the whole road.
export function drawGantry(ctx, leftX, rightX, groundY, roadHalfWidth, time) {
  const towerW = Math.max(6, roadHalfWidth * 0.13);
  const topY = groundY - roadHalfWidth * 1.05;
  for (const towerX of [leftX - towerW, rightX]) {
    block(ctx, towerX, topY, towerW, groundY - topY, INK.asphaltDark);
    block(ctx, towerX, topY, towerW * 0.34, groundY - topY, INK.metal);
    for (let i = 0; i < 5; i++) {
      const lightY = topY + (groundY - topY) * (0.16 + i * 0.17);
      block(ctx, towerX + towerW * 0.3, lightY, towerW * 0.42, towerW * 0.42, i % 2 ? INK.red : INK.sun);
    }
  }
  const bannerH = Math.max(10, roadHalfWidth * 0.3);
  block(ctx, leftX - towerW, topY - bannerH, (rightX + towerW) - (leftX - towerW), bannerH, INK.skyTop);
  block(ctx, leftX - towerW, topY - bannerH, (rightX + towerW) - (leftX - towerW), bannerH * 0.22, INK.skyLow);
  // Checker trim under the banner.
  const check = Math.max(3, roadHalfWidth * 0.055);
  for (let x = leftX - towerW; x < rightX + towerW; x += check) {
    const dark = Math.floor((x - leftX) / check) % 2 === 0;
    block(ctx, x, topY - check, check, check, dark ? INK.outline : INK.white);
  }
  ctx.save();
  ctx.font = `bold ${Math.max(9, Math.round(bannerH * 0.58))}px "Courier New", monospace`;
  ctx.textAlign = 'center';
  ctx.fillStyle = INK.sunCore;
  ctx.fillText('SUNSET KART GP', Math.round((leftX + rightX) / 2), Math.round(topY - bannerH * 0.3));
  ctx.restore();
  // Flags fluttering on the towers.
  for (const [flagX, colour] of [[leftX - towerW, INK.candy], [rightX + towerW, INK.spark]]) {
    const wave = Math.sin(time * 7 + flagX) * towerW * 0.24;
    polygon(ctx, [
      [flagX, topY - bannerH - towerW * 0.9],
      [flagX + towerW * 1.5, topY - bannerH - towerW * 0.62 + wave],
      [flagX, topY - bannerH - towerW * 0.34],
    ], colour);
    block(ctx, flagX - 1, topY - bannerH - towerW * 0.95, 2, towerW * 0.95, INK.white);
  }
}
