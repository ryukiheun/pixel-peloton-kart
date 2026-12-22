// palette.js — the one fixed 40-colour sunset palette every pixel in the game is drawn from.
// Light comes from the upper left: each material lists a lit face, a base face and a shade face,
// and sprites always put the lit face on their top-left edges and the shade on the bottom-right.

export const PALETTE = [
  '#1b1035', '#2d1b4e', '#472b6b', '#6b3a7d', //  0-3   dusk violet ramp (sky top, outlines)
  '#a13d63', '#d94f5c', '#f2762e', '#f9a03f', //  4-7   sunset reds and oranges
  '#ffd23f', '#fff3b0', '#ffffff', '#ffe8d6', //  8-11  sun yellow, cream, white, warm paper
  '#0f4c5c', '#177e89', '#2ec4b6', '#9bf6e8', // 12-15  sea teal ramp
  '#14532d', '#1f7a3d', '#38b24a', '#8ee06a', // 16-19  palm / grass green ramp
  '#5c3a21', '#8a5a2b', '#c98a4b', '#e8c07d', // 20-23  wood and sand ramp
  '#23232e', '#3a3a4a', '#5b5b70', '#9a9ab0', // 24-27  asphalt and metal ramp
  '#e63946', '#ff7b54', '#ffb703', '#8ecae6', // 28-31  kart paints: red, coral, amber, sky
  '#4361ee', '#7209b7', '#f72585', '#06d6a0', // 32-35  kart paints: blue, violet, pink, mint
  '#ff5d8f', '#4cc9f0', '#caffbf', '#fdffb6', // 36-39  candy accents: item glow, spark, shield, star
];

const p = (index) => PALETTE[index];

// Named inks so drawing code says what a colour is for, never a bare hex value.
export const INK = {
  outline: p(0),
  skyTop: p(1),
  skyHigh: p(2),
  skyMid: p(3),
  skyLow: p(4),
  skyGlow: p(5),
  horizon: p(6),
  sunLow: p(7),
  sun: p(8),
  sunCore: p(9),
  white: p(10),
  paper: p(11),
  seaDeep: p(12),
  sea: p(13),
  seaLight: p(14),
  seaFoam: p(15),
  grassDark: p(16),
  grass: p(17),
  grassLight: p(18),
  grassPale: p(19),
  woodDark: p(20),
  wood: p(21),
  woodLight: p(22),
  sand: p(23),
  asphaltDark: p(24),
  asphalt: p(25),
  asphaltLight: p(26),
  metal: p(27),
  red: p(28),
  coral: p(29),
  amber: p(30),
  skyBlue: p(31),
  blue: p(32),
  violet: p(33),
  pink: p(34),
  mint: p(35),
  candy: p(36),
  spark: p(37),
  shield: p(38),
  star: p(39),
};

// Kart paint jobs: body, lit top-left face, shaded bottom-right face, helmet.
export const KART_PAINTS = [
  { body: p(28), lit: p(29), shade: p(4), helmet: p(10) },  // player: sunset red
  { body: p(30), lit: p(8), shade: p(6), helmet: p(24) },   // amber
  { body: p(33), lit: p(34), shade: p(2), helmet: p(9) },   // violet
  { body: p(35), lit: p(14), shade: p(13), helmet: p(10) }, // mint
  { body: p(21), lit: p(22), shade: p(20), helmet: p(23) }, // cocoa
  { body: p(31), lit: p(37), shade: p(32), helmet: p(10) }, // sky
  { body: p(24), lit: p(26), shade: p(0), helmet: p(28) },  // pepper black
  { body: p(8), lit: p(9), shade: p(7), helmet: p(17) },    // lemon
];
