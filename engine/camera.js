// Camera rig. A shot is described by WHAT it frames, not by where the camera is:
//   { center: [x,y,z], width: worldUnitsAcrossTheFrame, az: degrees, el: degrees }
// az = orbit angle around the vertical axis (0 = straight on from +Z, negative = from the left),
// el = elevation. The framed point lands in the middle of the brand's "subject zone" (above screen
// centre, clear of the captions), not in the middle of the screen.
import { BRAND } from './brand.js';
import { kf, wobble } from './anim.js';

const DEG = Math.PI / 180;

export function applyShot(camera, shot, { subjectY = (BRAND.safe.subjectTop + BRAND.safe.subjectBottom) / 2 } = {}) {
  const W = BRAND.frame.width, H = BRAND.frame.height;
  const { center, width, az = 0, el = 8, roll = 0, fov = 28 } = shot;
  camera.fov = fov;
  camera.aspect = W / H;
  const d = width / (2 * Math.tan((fov * DEG) / 2) * camera.aspect);
  const a = az * DEG, e = el * DEG;
  camera.position.set(center[0] + d * Math.sin(a) * Math.cos(e), center[1] + d * Math.sin(e), center[2] + d * Math.cos(a) * Math.cos(e));
  camera.up.set(Math.sin(roll * DEG), Math.cos(roll * DEG), 0);
  camera.lookAt(center[0], center[1], center[2]);
  camera.near = Math.max(0.05, d * 0.05); camera.far = d * 6;
  // Lens shift: move the framed point from screen centre up into the subject zone.
  camera.setViewOffset(W, H, 0, H / 2 - subjectY, W, H);
  camera.updateProjectionMatrix();
}

/**
 * Keyframed shots. keys: [[time, shot, ease?], ...]. Interpolates in "shot space" (so moves are orbits and
 * push-ins, never straight-line slides through the object). A key with `cut: true` in its shot jumps.
 * `drift` adds a slow never-static breathing motion (degrees / fraction of width).
 */
export function shotAt(t, keys, { drift = 0.6 } = {}) {
  // split into segments at cuts
  let i = 0;
  while (i + 1 < keys.length && keys[i + 1][0] <= t) i++;
  // find segment bounds without crossing a cut
  let a = i; while (a > 0 && !keys[a][1].cut) a--;
  let b = i; while (b + 1 < keys.length && !keys[b + 1][1].cut) b++;
  const seg = keys.slice(a, b + 1);
  const pick = (name, dflt) => kf(t, seg.map(([time, s, e]) => [time, s[name] ?? dflt, e]));
  const center = kf(t, seg.map(([time, s, e]) => [time, s.center, e]));
  const shot = { center, width: pick('width', 4), az: pick('az', 0), el: pick('el', 8), roll: pick('roll', 0), fov: pick('fov', 28) };
  shot.az += wobble(t, 1, 0.55) * drift;
  shot.el += wobble(t, 2, 0.45) * drift * 0.5;
  shot.width *= 1 + wobble(t, 3, 0.4) * 0.004 * drift;
  return shot;
}

/**
 * Whip-pan between two "sets" (two views of the same object that are built separately).
 * The outgoing shot swings `dAz` degrees toward where the next view looks from during its last `d`
 * seconds; the incoming shot arrives from the opposite side. Spread both into a shots array:
 *     ...whipOut(tCut, lastShotOfA, -40), ...whipIn(tCut, firstShotOfB, +45),
 * Pair it with a `whoosh` sound 0.16 s before tCut.
 */
export const whipOut = (t, shot, dAz, d = 0.2) => [[t - d, shot, 'linear'], [t, { ...shot, az: shot.az + dAz, width: shot.width * 1.05 }, 'inCubic']];
export const whipIn = (t, shot, dAz, d = 0.28) => [[t, { ...shot, cut: true, az: shot.az + dAz, width: shot.width * 1.05 }], [t + d, shot, 'outCubic']];

/** Decaying camera shake starting at t0 (add the result to the shot's center x, and 0.4x to y). */
export const shake = (t, t0, amp = 0.035, dur = 0.38) => (t < t0 || t > t0 + dur ? 0 : amp * Math.sin((t - t0) * 70) * Math.pow(1 - (t - t0) / dur, 2));

/** Throws if shot keys are not in time order — call once after building a shots array from cue times. */
export function assertShotOrder(shots) {
  for (let i = 1; i < shots.length; i++) if (shots[i][0] < shots[i - 1][0]) throw new Error(`camera keys out of order at ${i}: ${shots[i - 1][0]} > ${shots[i][0]}`);
}
