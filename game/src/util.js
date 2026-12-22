// util.js — small shared maths: clamping, easing, a seeded random generator, time formatting.

export const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
export const lerp = (from, to, t) => from + (to - from) * t;
export const overlap = (x1, w1, x2, w2) => Math.abs(x1 - x2) < (w1 + w2) / 2;
export const sign = (value) => (value < 0 ? -1 : value > 0 ? 1 : 0);

// Deterministic random source so screenshot staging and tests replay the same race every time.
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return {
    next() {
      state ^= state << 13;
      state ^= state >>> 17;
      state ^= state << 5;
      state >>>= 0;
      return state / 4294967296;
    },
    range(low, high) {
      return low + this.next() * (high - low);
    },
    pick(list) {
      return list[Math.floor(this.next() * list.length) % list.length];
    },
  };
}

// Race clock as M:SS.mmm, the way timing screens print it.
export function formatRaceTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '-:--.---';
  const minutes = Math.floor(seconds / 60);
  const rest = seconds - minutes * 60;
  const whole = Math.floor(rest);
  const millis = Math.floor((rest - whole) * 1000);
  return `${minutes}:${String(whole).padStart(2, '0')}.${String(millis).padStart(3, '0')}`;
}

export function ordinal(place) {
  if (place === 1) return '1st';
  if (place === 2) return '2nd';
  if (place === 3) return '3rd';
  return `${place}th`;
}
