// Time helpers. Everything here is a pure function of time `t` (seconds):
// no state accumulates between frames, so any frame can be rendered on its own.

export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, u) => a + (b - a) * u;
export const invLerp = (a, b, x) => (a === b ? (x >= b ? 1 : 0) : clamp((x - a) / (b - a)));

export const ease = {
  linear: (u) => u,
  inQuad: (u) => u * u,
  outQuad: (u) => 1 - (1 - u) * (1 - u),
  inOut: (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2), // cubic
  inCubic: (u) => u * u * u,
  outCubic: (u) => 1 - Math.pow(1 - u, 3),
  outQuart: (u) => 1 - Math.pow(1 - u, 4),
  outExpo: (u) => (u >= 1 ? 1 : 1 - Math.pow(2, -10 * u)),
  inOutSine: (u) => -(Math.cos(Math.PI * u) - 1) / 2,
  // Overshoot then settle: mechanical parts "seating".
  outBack: (u, s = 1.70158) => 1 + (s + 1) * Math.pow(u - 1, 3) + s * Math.pow(u - 1, 2),
  // Damped spring, ends exactly at 1.
  spring: (u, damping = 5, freq = 2.2) => (u >= 1 ? 1 : 1 - Math.exp(-damping * u) * Math.cos(freq * Math.PI * 2 * u) * (1 - u)),
  // Hard stop with a small bounce (a part hitting an end-stop).
  bounce: (u) => {
    const n = 7.5625, d = 2.75;
    if (u < 1 / d) return n * u * u;
    if (u < 2 / d) return n * (u -= 1.5 / d) * u + 0.75;
    if (u < 2.5 / d) return n * (u -= 2.25 / d) * u + 0.9375;
    return n * (u -= 2.625 / d) * u + 0.984375;
  },
};

const E = (e) => (typeof e === 'function' ? e : ease[e || 'inOut']);

/** 0→1 between t0 and t1 with easing. */
export const ramp = (t, t0, t1, e = 'inOut') => E(e)(invLerp(t0, t1, t));

/** a→b between t0 and t1 with easing. */
export const tween = (t, t0, t1, a, b, e = 'inOut') => lerp(a, b, ramp(t, t0, t1, e));

/** 0→1→0: rises over [t0, t0+fadeIn], holds, falls over [t1-fadeOut, t1]. */
export const window01 = (t, t0, t1, fadeIn = 0.25, fadeOut = 0.25, e = 'inOut') =>
  Math.min(ramp(t, t0, t0 + fadeIn, e), 1 - ramp(t, t1 - fadeOut, t1, e));

/**
 * Keyframe track. keys: [[time, value, easeIntoThisKey?], ...] sorted by time.
 * value may be a number or an array of numbers (vec3 etc.).
 */
export function kf(t, keys) {
  if (t <= keys[0][0]) return keys[0][1];
  const last = keys[keys.length - 1];
  if (t >= last[0]) return last[1];
  let i = 1;
  while (keys[i][0] < t) i++;
  const [t0, a] = keys[i - 1];
  const [t1, b, e] = keys[i];
  const u = E(e)(invLerp(t0, t1, t));
  if (Array.isArray(a)) return a.map((v, k) => lerp(v, b[k], u));
  return lerp(a, b, u);
}

/** A short 0→1→0 bump centred on t0 (width seconds) — for clicks, flashes, squashes. */
export const pulse = (t, t0, width = 0.2) => {
  const u = (t - t0) / width;
  return Math.abs(u) >= 1 ? 0 : Math.pow(Math.cos((u * Math.PI) / 2), 2);
};

/** Deterministic pseudo-random in [0,1) from an integer seed. */
export const rand = (seed) => {
  let x = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
};

/** Smooth deterministic wobble in [-1,1] (sum of sines) — camera breathing, idle motion. */
export const wobble = (t, seed = 0, speed = 1) =>
  (Math.sin(t * speed * 1.0 + seed * 12.9898) + Math.sin(t * speed * 1.7 + seed * 78.233) * 0.5 + Math.sin(t * speed * 2.9 + seed * 37.719) * 0.25) / 1.75;
