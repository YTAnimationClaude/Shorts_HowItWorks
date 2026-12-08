// Episode 012 — the door latch's deadlatch.
// One model of a door's latch edge and the frame, sliced by a horizontal plane through the bolts (y = 0):
// the door (grey) with its latch case (steel) and brass faceplate; the slanted latch bolt (blue) and, beside it, the
// deadlatch plunger (orange); between them, in a window in the case's middle rib, a small locking stop (dark steel)
// pushed by a little spring on the plunger. The frame (darker grey) carries the brass strike plate and the pocket
// behind its hole. A card in the gap pushes on the bolt's slope.
// The plunger, held pressed in by the strike plate, lets the stop snap into a notch in the bolt: the bolt is locked.
// If the strike hole is too wide, the plunger slips into it, the stop comes out, and the card pushes the bolt back.
// Every retraction is computed from the geometry (bolt and plunger against the strike face, the bolt against the
// card), so the parts ride exactly where they touch. Two views joined by whip-pans: a three-quarter view from above
// (A) and a top view (B). Everything is a pure function of time; narration cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), plunger: cue('plunger'), press: cue('press'), lock: cue('lock'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tPlungerH = cue('hook:plunger');
    const tJ1 = cue('hook:latch') + 0.12;
    const tJ2 = cue('hook:stops') + 0.12;
    const tLatch = cue('part:latch');
    const tSlanted = cue('part:slanted');
    const tDoor = cue('part:door');
    const tShuts = cue('part:shuts');
    const tCardP = cue('problem:card');
    const tSlope = cue('problem:slope');
    const tSlide = cue('problem:slide');
    const tBack = cue('problem:back');
    const tSecond = cue('plunger:second');
    const tPlW = cue('plunger:plunger');
    const tDead = cue('plunger:deadlatch');
    const tDoor2 = cue('press:door');
    const tShuts2 = cue('press:shuts');
    const tMisses = cue('press:misses');
    const tStrike = cue('press:strike');
    const tHole = cue('press:hole');
    const tPressed = cue('press:pressed');
    const tLocks = cue('lock:locks');
    const tLatchL = cue('lock:latch');
    const tPlace = cue('lock:place');
    const tCardY = cue('payoff:card');
    const tMeets = cue('payoff:meets');
    const tJ3 = cue('payoff:bolt') + 0.06;
    const tJ4 = cue('payoff:move') + 0.1;
    const tStrikeT = cue('twist:strike');
    const tWide = cue('twist:too');
    const tSlips = cue('twist:slips');
    const tCardT = cue('twist:card');
    const tWins = cue('twist:wins');

    // ------------------------------------------------------------------ dimensions (x: out of the door edge, y: up, z: across the door)
    const XS = 0.12;                                       // strike plate face
    const XJ = 0.16;                                       // frame face (behind the plate)
    const PLATE = { z0: -0.8, z1: 0.75, y: 1.05 };
    const HOLE = { z0: -0.62, z1: 0.04, z1w: 0.5, y: 0.46, depth: 0.8 };
    const JAMB = { x1: 1.45, z0: -1.1, z1: 1.0, y: 1.3 };
    const BOLT = { z0: -0.55, z1: -0.07, bz: -0.15, tip: 0.5, tail: -0.78, y: 0.38, nx0: -0.66, nx1: -0.52, nd: 0.1 };
    const PLG = { z0: 0.14, z1: 0.38, cz: 0.3, cx: 0.2, tip: 0.36, tail: -0.72, y: 0.18 };
    const DOG = { x0: -0.64, x1: -0.54, z0: -0.064, len: 0.138, y: 0.12, travel: 0.1 };
    const CASE = { x0: -1.5, x1: -0.04, z0: -0.66, z1: 0.46, y: 0.5, wall: 0.06 };
    const SPRX = -0.35;                                    // the stop's spring, on the plunger (plunger coordinates)
    const CARD = { x0: 0.046, x1: 0.074, y: 0.8, len: 2.3 };
    const TOPY = 0.56;                                     // the model is cut off just above the case (glass above y = 0)
    const OPEN = 1.7;                                      // how far the door is from shut (along z) when open
    const PMAX = PLG.tip - XS;                             // plunger travel when pressed by the plate
    const SLACK = 0.024;                                   // how far the locked bolt can move before the stop catches it

    // ------------------------------------------------------------------ the mechanism, computed (pure functions of t)
    const face = (z, zH1) => {
      if (z < JAMB.z0 || z > JAMB.z1) return Infinity;
      if (z > HOLE.z0 && z < zH1) return Infinity;
      return z >= PLATE.z0 && z <= PLATE.z1 ? XS : XJ;
    };
    const boltExt = (zr) => (zr < BOLT.z0 || zr > BOLT.z1 ? -Infinity : zr < BOLT.bz ? (BOLT.tip * (zr - BOLT.z0)) / (BOLT.bz - BOLT.z0) : BOLT.tip);
    const plExt = (zr) => (zr < PLG.z0 || zr > PLG.z1 ? -Infinity : zr < PLG.cz ? PLG.cx + ((PLG.tip - PLG.cx) * (zr - PLG.z0)) / (PLG.cz - PLG.z0) : PLG.tip);
    // how far a part must be pushed in so that it does not overlap the frame, with the door at offset dz
    const need = (ext, z0, z1, dz, zH1) => {
      let r = 0;
      const test = (zr) => { if (zr < z0 || zr > z1) return; const f = face(zr + dz, zH1); if (f < Infinity) r = Math.max(r, ext(zr) - f); };
      for (let i = 0; i <= 48; i++) test(lerp(z0, z1, i / 48));
      for (const e of [JAMB.z0, JAMB.z1, HOLE.z0, zH1, PLATE.z0, PLATE.z1]) { test(e - dz + 1e-4); test(e - dz - 1e-4); }
      return Math.max(0, r);
    };
    const rCard = (zc) => (zc < BOLT.z0 ? 0 : Math.max(0, boltExt(Math.min(zc, BOLT.z1)) - CARD.x0));
    const zFromR = (r) => BOLT.z0 + ((r + CARD.x0) / BOLT.tip) * (BOLT.bz - BOLT.z0);
    const zBlock = zFromR(0);
    const jerk = (t, t0) => { const u = t - t0; return u < 0 || u > 0.6 ? 0 : Math.min(ramp(u, 0, 0.07, 'outQuad'), 1 - ramp(u, 0.2, 0.55, 'inOut')); };

    // segments: the state may jump only at these cuts
    const cuts = [0, T.part, T.problem, T.plunger, T.lock, T.twist, T.loop];
    const segStart = (t) => cuts.reduce((m, c) => (c <= t ? c : m), 0);

    const doorDz = (t) => {
      if (t < T.part) return 0;
      if (t < T.problem) return OPEN * (1 - ramp(t, tDoor - 0.2, tShuts + 0.15, 'inOut'));
      if (t < T.plunger) return 0;
      if (t < T.press) return OPEN;
      if (t < T.lock) return OPEN * (1 - ramp(t, tDoor2 - 0.25, tShuts2 + 0.3, 'inOut'));
      return 0;
    };
    const widenA = tWide - 0.05, widenB = widenA + (tSlips + 0.02 - widenA) / ((PLG.z1 + 0.01 - HOLE.z1) / (HOLE.z1w - HOLE.z1));
    const holeZ1 = (t) => (t >= T.twist && t < T.loop ? lerp(HOLE.z1, HOLE.z1w, ramp(t, widenA, widenB, 'linear')) : HOLE.z1);
    const plungerOn = (t) => (t < T.part ? 1 : t < T.plunger ? 0 : t < T.press ? ramp(t, tSecond - 0.05, tSecond + 0.3, 'outBack') : 1);
    // card: world z of its leading edge, or null when it is not in the picture
    // the card's steady approach at the loop, carried on through frame 0 to the slope
    const approach = (u) => zBlock - 0.25 * (tJ1 - u);
    const cardZ = (t) => {
      if (t < T.part) {
        return t < tJ1 ? approach(t) : zFromR(SLACK * (jerk(t, tJ1) + jerk(t, tJ2)));
      }
      if (t >= T.problem && t < T.plunger) {
        if (t < tSlope) return lerp(-2.4, zBlock, ramp(t, tCardP - 0.35, tSlope, 'outCubic'));
        return lerp(zBlock, 0.02, ramp(t, tSlope + 0.05, tBack + 0.2, 'inOut'));
      }
      if (t >= T.payoff && t < T.twist) {
        const z = lerp(-2.4, zBlock, ramp(t, tCardY - 0.3, tMeets + 0.05, 'outCubic'));
        return t < tJ3 ? z : zFromR(SLACK * (jerk(t, tJ3) + jerk(t, tJ4)));
      }
      if (t >= T.twist && t < T.loop) {
        if (t < tCardT - 0.12) return zBlock - 0.12;
        return lerp(zBlock - 0.12, 0.02, ramp(t, tCardT - 0.12, tWins + 0.3, 'inOut'));
      }
      if (t >= T.loop) return approach(t - T.end);
      return null;
    };
    const cardOn = (t) => (cardZ(t) === null ? 0 : 1);

    // raw state, before the springs' small lag
    const raw = (t) => {
      const dz = doorDz(t), zH1 = holeZ1(t);
      const on = plungerOn(t) > 0.5;
      const p = on ? need(plExt, PLG.z0, PLG.z1, dz, zH1) : 0;
      const rJ = need(boltExt, BOLT.z0, BOLT.z1, dz, zH1);
      const zc = cardZ(t);
      const rC = zc === null ? 0 : rCard(zc);
      return { dz, zH1, p, rJ, rC, on };
    };
    // the stop may go in only when the plunger is (nearly) fully pressed and the bolt is fully out
    const armOf = (s) => (s.on ? ramp(s.p, PMAX * 0.75, PMAX * 0.95, 'linear') : 0);
    const alignedOf = (s) => 1 - ramp(s.rJ, 0.004, 0.03, 'linear');
    const LAG = 6, H = 1 / 60;
    const state = (t) => {
      const s0 = raw(t);
      const t0 = segStart(t);
      // springs push the parts back out quickly but not instantly; the stop takes a moment to snap in
      let p = s0.p, r = Math.max(s0.rJ, s0.rC), eng = 0, n = 0;
      for (let k = 0; k <= LAG; k++) {
        const tk = t - k * H;
        if (tk < t0) break;
        const s = k === 0 ? s0 : raw(tk);
        p = Math.max(p, s.p - k * H * 7);
        r = Math.max(r, Math.max(s.rJ, s.rC) - k * H * 7);
        eng += armOf(s) * alignedOf(s); n++;
      }
      eng = n ? eng / (LAG + 1) + (1 - n / (LAG + 1)) * armOf(s0) * alignedOf(s0) : 0;
      // the stop, once in, holds the bolt: it can only move by the slack
      if (eng > 0.5) r = Math.min(r, SLACK);
      return { ...s0, p, r, eng };
    };

    // ------------------------------------------------------------------ materials
    const back = [new THREE.Plane(V3(0, -1, 0), 0)];
    const front = [new THREE.Plane(V3(0, 1, 0), 0)];
    const ghost = withClip(mat.ghost(C.ghost, 0.04, 0.45), front);
    const DOOR = '#4f5664', DOOR_CUT = '#8d94a2', FRAME = '#3c424e', FRAME_CUT = '#7b8290', CASEC = '#aab2bd', CASE_CUT = '#d6dbe2';
    const fronts = [];
    const kit = (makeSolid, cutColor) => {
      const skin = makeSolid({ transparent: true }); withClip(skin, front); fronts.push(skin);
      return { back: withClip(makeSolid(), back), skin, cut: mat.cut(cutColor) };
    };
    const K = {
      door: kit((e) => mat.plastic(DOOR, 0.6, e), DOOR_CUT),
      frame: kit((e) => mat.plastic(FRAME, 0.62, e), FRAME_CUT),
      case: kit((e) => mat.metal(CASEC, 0.34, e), CASE_CUT),
      brass: kit((e) => mat.brass(e), '#e7d3a0'),
    };
    const M = {
      bolt: mat.signal(C.cold, 0.08), plunger: mat.signal(C.hot, 0.08), dog: mat.darkSteel(), spring: mat.steel(),
      card: mat.plastic('#e6eaf0', 0.4),
    };
    M.dog.emissive = col(C.accent); M.dog.emissiveIntensity = 0;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    const unitFace = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);

    // a box-shaped piece of a sliced housing, from its bounds: solid below the cut, glass above, a cut face at y = 0.
    // `dyn` lets its z1 change per frame (the strike hole getting wider).
    const piece = (parent, k, x0, x1, y0, y1, z0, z1) => {
      const parts = [];
      const add = (m, o = {}) => { const me = P.mesh(unitBox, m, o); parent.add(me); parts.push(me); return me; };
      if (y0 < 0) { const b = add(k.back); b.userData.y = [y0, Math.min(y1, 0)]; }
      if (y1 > 0) { const s = add(k.skin); s.userData.y = [Math.max(y0, 0), y1]; const g = noShadow(add(ghost, { cast: false, receive: false })); g.userData.y = [Math.max(y0, 0), y1]; }
      let cf = null;
      if (y0 < 0 && y1 > 0) { cf = P.mesh(unitFace, k.cut, { cast: false }); parent.add(cf); }
      const set = (za, zb) => {
        for (const me of parts) { const [ya, yb] = me.userData.y; me.scale.set(x1 - x0, yb - ya, zb - za); me.position.set((x0 + x1) / 2, (ya + yb) / 2, (za + zb) / 2); }
        if (cf) { cf.scale.set(x1 - x0, 1, zb - za); cf.position.set((x0 + x1) / 2, 0.0005, (za + zb) / 2); }
      };
      set(z0, z1);
      return { set, x0, x1 };
    };
    // a whole moving part from an x–z outline, extruded over y in [-h, h]
    const prism = (pts, h, m) => {
      const s = new THREE.Shape(pts.map(([x, z]) => new THREE.Vector2(x, -z)));
      const g = new THREE.ExtrudeGeometry(s, { depth: 2 * h, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 4 });
      g.rotateX(-Math.PI / 2); g.translate(0, -h, 0);
      return P.mesh(P.smoothExtrusion(g), m);
    };

    stage.floor.position.y = -JAMB.y - 0.01;

    // ================================================================== THE DOOR (moves along z as it shuts)
    const door = new THREE.Group(); scene.add(door);
    {
      const PK = { x0: -1.55, z0: -0.72, z1: 0.5, y: 0.52 };
      piece(door, K.door, -2.8, PK.x0, -JAMB.y, TOPY, -0.9, 0.9);
      piece(door, K.door, PK.x0, 0, -JAMB.y, TOPY, -0.9, PK.z0);
      piece(door, K.door, PK.x0, 0, -JAMB.y, TOPY, PK.z1, 0.9);
      piece(door, K.door, PK.x0, 0, -JAMB.y, -PK.y, PK.z0, PK.z1);
      piece(door, K.door, PK.x0, 0, PK.y, TOPY, PK.z0, PK.z1);
      // latch case: floor, lid, back wall, side walls, front wall with the two openings, the middle rib with the stop's window
      const W = CASE.wall;
      piece(door, K.case, CASE.x0, CASE.x1, -CASE.y, -CASE.y + W, CASE.z0, CASE.z1);
      piece(door, K.case, CASE.x0, CASE.x1, CASE.y - W, CASE.y, CASE.z0, CASE.z1);
      piece(door, K.case, CASE.x0, CASE.x0 + 0.08, -CASE.y, CASE.y, CASE.z0, CASE.z1);
      piece(door, K.case, CASE.x0, CASE.x1, -CASE.y, CASE.y, CASE.z0, CASE.z0 + W);
      piece(door, K.case, CASE.x0, CASE.x1, -CASE.y, CASE.y, CASE.z1 - W, CASE.z1);
      const FW = [-0.12, CASE.x1];
      piece(door, K.case, FW[0], FW[1], -CASE.y, CASE.y, -0.05, 0.12);
      piece(door, K.case, FW[0], FW[1], BOLT.y + 0.02, CASE.y, -0.57, 0.4);
      piece(door, K.case, FW[0], FW[1], -CASE.y, -BOLT.y - 0.02, -0.57, 0.4);
      piece(door, K.case, CASE.x0 + 0.08, DOG.x0 - 0.02, -0.32, 0.32, DOG.z0, DOG.z0 + DOG.len);
      piece(door, K.case, DOG.x1 + 0.02, FW[0], -0.32, 0.32, DOG.z0, DOG.z0 + DOG.len);
      // brass faceplate, flush with the door edge, with the two openings
      const FP = { x0: -0.04, x1: 0, z0: -0.72, z1: 0.5, y: 0.5 };
      piece(door, K.brass, FP.x0, FP.x1, -FP.y, FP.y, FP.z0, -0.57);
      piece(door, K.brass, FP.x0, FP.x1, -FP.y, FP.y, -0.05, 0.12);
      piece(door, K.brass, FP.x0, FP.x1, -FP.y, FP.y, 0.4, FP.z1);
      piece(door, K.brass, FP.x0, FP.x1, BOLT.y + 0.02, FP.y, -0.57, -0.05);
      piece(door, K.brass, FP.x0, FP.x1, -FP.y, -BOLT.y - 0.02, -0.57, -0.05);
      piece(door, K.brass, FP.x0, FP.x1, PLG.y + 0.02, FP.y, 0.12, 0.4);
      piece(door, K.brass, FP.x0, FP.x1, -FP.y, -PLG.y - 0.02, 0.12, 0.4);
    }
    // the latch bolt (blue): slanted face toward -z, a notch for the stop on its +z side
    const bolt = prism([[BOLT.tail, BOLT.z0], [0, BOLT.z0], [BOLT.tip, BOLT.bz], [BOLT.tip, BOLT.z1], [BOLT.nx1, BOLT.z1], [BOLT.nx1, BOLT.z1 - BOLT.nd],
      [BOLT.nx0, BOLT.z1 - BOLT.nd], [BOLT.nx0, BOLT.z1], [BOLT.tail, BOLT.z1]], BOLT.y, M.bolt);
    door.add(bolt);
    const boltSpring = P.spring({ radius: 0.13, wire: 0.018, turns: 6, length: 0.6, material: M.spring });
    boltSpring.rotation.z = -Math.PI / 2; boltSpring.position.set(CASE.x0 + 0.08, 0, (BOLT.z0 + BOLT.z1) / 2); door.add(boltSpring);
    // the deadlatch plunger (orange): chamfered on its leading (-z) side
    const plunger = new THREE.Group(); door.add(plunger);
    plunger.add(prism([[PLG.tail, PLG.z0], [PLG.cx, PLG.z0], [PLG.tip, PLG.cz], [PLG.tip, PLG.z1], [PLG.tail, PLG.z1]], PLG.y, M.plunger));
    const plSpring = P.spring({ radius: 0.075, wire: 0.014, turns: 6, length: 0.6, material: M.spring });
    plSpring.rotation.z = -Math.PI / 2; plSpring.position.set(CASE.x0 + 0.08, 0, (PLG.z0 + PLG.z1) / 2); door.add(plSpring);
    const dogSpring = P.spring({ radius: 0.026, wire: 0.007, turns: 4, length: 0.06, material: M.spring });
    dogSpring.rotation.x = -Math.PI / 2; dogSpring.position.set(SPRX, 0, PLG.z0); plunger.add(dogSpring);
    // the stop (dark steel)
    const dog = P.box(DOG.x1 - DOG.x0, 2 * DOG.y, DOG.len, M.dog, 0.012);
    dog.position.set((DOG.x0 + DOG.x1) / 2, 0, DOG.z0 + DOG.len / 2); door.add(dog);

    // ================================================================== THE FRAME (fixed)
    const frame = new THREE.Group(); scene.add(frame);
    piece(frame, K.frame, HOLE.depth, JAMB.x1, -JAMB.y, TOPY, JAMB.z0, JAMB.z1);
    piece(frame, K.frame, XJ, HOLE.depth, -JAMB.y, TOPY, JAMB.z0, HOLE.z0);
    const jambW = piece(frame, K.frame, XJ, HOLE.depth, -JAMB.y, TOPY, HOLE.z1, JAMB.z1);   // moves when the hole widens
    const jambTop = piece(frame, K.frame, XJ, HOLE.depth, HOLE.y, TOPY, HOLE.z0, HOLE.z1);
    const jambBot = piece(frame, K.frame, XJ, HOLE.depth, -JAMB.y, -HOLE.y, HOLE.z0, HOLE.z1);
    piece(frame, K.brass, XS, XJ, -PLATE.y, TOPY, PLATE.z0, HOLE.z0);
    const plateW = piece(frame, K.brass, XS, XJ, -PLATE.y, TOPY, HOLE.z1, PLATE.z1);
    const plateTop = piece(frame, K.brass, XS, XJ, HOLE.y, TOPY, HOLE.z0, HOLE.z1);
    const plateBot = piece(frame, K.brass, XS, XJ, -PLATE.y, -HOLE.y, HOLE.z0, HOLE.z1);

    // ================================================================== THE CARD
    const card = P.box(CARD.x1 - CARD.x0, 2 * CARD.y, CARD.len, M.card, 0.012);
    scene.add(card);

    // ================================================================== ANNOTATIONS
    const glowMesh = (geo, order = 10) => { const o = new THREE.Mesh(geo, mat.glow()); o.renderOrder = order; scene.add(o); return o; };
    // the slope: a bar along the bolt's slanted face, on its top
    const slopeLen = Math.hypot(BOLT.tip, BOLT.bz - BOLT.z0);
    const slope = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.02, 0.03), mat.glow()); slope.renderOrder = 10;
    slope.rotation.y = -Math.atan2(BOLT.bz - BOLT.z0, BOLT.tip);   // from (0, z0) to (tip, bz)
    slope.position.set(BOLT.tip / 2, BOLT.y + 0.015, (BOLT.z0 + BOLT.bz) / 2); bolt.add(slope);
    // the strike hole's two edges (bars on the plate face) and the pad where the plunger rests
    const edgeA = glowMesh(new THREE.BoxGeometry(0.03, 2 * HOLE.y, 0.03));
    const edgeB = glowMesh(new THREE.BoxGeometry(0.03, 2 * HOLE.y, 0.03));
    const pad = glowMesh(new THREE.BoxGeometry(0.012, 2 * PLG.y + 0.06, PLG.z1 - PLG.z0 + 0.06));
    // the stop's ring (yellow, red with a white core when it holds the bolt)
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 56).rotateX(Math.PI / 2);
    const ring = glowMesh(ringGeo(0.13, 0.011), 10), ringCore = glowMesh(ringGeo(0.13, 0.004), 11);
    // arrows: the card's push (along +z) and the plate pressing the plunger (along -x)
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPush = arrowMat(C.accent);
    const pushArrow = P.arrow(mPush, { shaft: 0.022, head: 0.06, headLength: 0.13 }); pushArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(pushArrow);
    const mPress = arrowMat(C.hot);
    const pressArrow = P.arrow(mPress, { shaft: 0.018, head: 0.05, headLength: 0.11 }); pressArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(pressArrow);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['IT KNOWS THE'], ["DOOR'S ", ['SHUT', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Latch bolt', color: C.cold, anchor: () => V3(-0.3 + bolt.position.x, BOLT.y, (BOLT.z0 + BOLT.z1) / 2 + door.position.z), at: [150, 1090], from: tLatch, to: T.problem - 0.1 });
    overlay.label({ text: 'Deadlatch', color: C.hot, anchor: () => V3(0.1 + plunger.position.x, PLG.y, (PLG.z0 + PLG.z1) / 2 + door.position.z), at: [560, 1110], from: tDead, to: T.press - 0.1 });
    overlay.label({ text: 'Strike plate', color: C.accent, anchor: () => V3(XS, 0.75, 0.55), at: [560, 420], from: tStrike, to: T.lock - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.1, -0.1, -0.2], width: 4.4, az: -26, el: 38 };
    const A_HOOK = { center: [-0.05, -0.1, -0.3], width: 3.7, az: -16, el: 42 };
    const B_PART = { center: [-0.1, 0, 0.45], width: 4.2, az: 4, el: 72 };
    const B_PROB = { center: [-0.1, 0, -0.4], width: 3.4, az: 8, el: 74 };
    const A_PLG = { center: [-0.1, -0.1, 1.2], width: 3.8, az: -30, el: 34 };
    const A_PRESS = { center: [-0.05, -0.1, 0.4], width: 4.2, az: -20, el: 40 };
    const A_PIN = { center: [0.05, -0.1, 0.2], width: 2.8, az: -12, el: 44 };
    const B_CASE = { center: [-0.5, 0, -0.08], width: 2.5, az: 2, el: 76 };
    const B_PAY = { center: [-0.25, 0, -0.4], width: 3.4, az: 6, el: 72 };
    const A_TW = { center: [0.05, -0.1, 0.0], width: 3.4, az: -18, el: 46 };
    const A_WIN = { center: [-0.05, -0.1, -0.2], width: 3.9, az: -22, el: 42 };
    const shots = [
      [0, A_OPEN],
      [1.6, A_HOOK, 'inOut'],
      [T.part - 0.2, { ...A_HOOK, az: -10 }, 'linear'],
      ...whipOut(T.part, { ...A_HOOK, az: -10 }, 40),
      ...whipIn(T.part, B_PART, -45),
      [tShuts + 0.3, { ...B_PART, width: 3.2, center: [-0.05, 0, 0.0] }, 'inOut'],
      [tCardP - 0.1, { ...B_PART, width: 3.0, center: [-0.05, 0, -0.3] }, 'inOut'],
      [tSlope + 0.1, B_PROB, 'inOut'],
      [T.plunger - 0.2, { ...B_PROB, az: 12 }, 'linear'],
      ...whipOut(T.plunger, { ...B_PROB, az: 12 }, -40),
      ...whipIn(T.plunger, A_PLG, 45),
      [tDead + 0.2, { ...A_PLG, az: -24, width: 2.6 }, 'inOut'],
      [tDoor2 - 0.2, { ...A_PLG, az: -22, width: 2.7 }, 'linear'],
      [tShuts2 + 0.4, A_PRESS, 'inOut'],
      [tMisses + 0.1, A_PIN, 'inOut'],
      [T.lock - 0.2, { ...A_PIN, az: -6 }, 'linear'],
      ...whipOut(T.lock, { ...A_PIN, az: -6 }, 40),
      ...whipIn(T.lock, B_CASE, -45),
      [tLatchL, { ...B_CASE, width: 1.7, az: 6 }, 'inOut'],
      [T.payoff - 0.2, { ...B_CASE, width: 1.75, az: 8 }, 'linear'],
      [tMeets, B_PAY, 'inOut'],
      [T.twist - 0.2, { ...B_PAY, az: 10 }, 'linear'],
      ...whipOut(T.twist, { ...B_PAY, az: 10 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tSlips + 0.2, { ...A_TW, az: -12, width: 2.5 }, 'inOut'],
      [tWins + 0.3, A_WIN, 'inOut'],
      [T.loop - 0.16, { ...A_WIN, az: -18 }, 'linear'],
      ...whipOut(T.loop, { ...A_WIN, az: -18 }, 40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -30, width: 3.8 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const blockedAt = [tJ1, tJ2, tJ3, tJ4];

    function update(t) {
      const S = state(t);
      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = blockedAt.reduce((s, tb) => s + shake(t, tb + 0.05, 0.02, 0.32), 0);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.2, sh.width * 0.9), [3.0, 8.0, 5.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      for (const m of fronts) { setOpacity(m, frontA); m.depthWrite = false; }

      // door, bolt, plunger, stop
      door.position.z = S.dz;
      bolt.position.x = -S.r;
      boltSpring.setLength(BOLT.tail - S.r - (CASE.x0 + 0.08));
      const pon = plungerOn(t);
      plunger.visible = pon > 0.01; plSpring.visible = pon > 0.01; dog.visible = pon > 0.01;
      plunger.scale.setScalar(Math.max(0.01, pon)); plunger.position.x = -S.p;
      plunger.position.z = (1 - pon) * (PLG.z0 + PLG.z1) / 2;
      plSpring.setLength(PLG.tail - S.p - (CASE.x0 + 0.08));
      const dogZ = -DOG.travel * S.eng;
      dog.position.z = DOG.z0 + DOG.len / 2 + dogZ;
      dog.scale.setScalar(Math.max(0.01, pon));
      dogSpring.setLength(PLG.z0 - (DOG.z0 + DOG.len + dogZ));

      // the strike hole (wider in the twist)
      const z1 = S.zH1;
      jambW.set(z1, JAMB.z1); jambTop.set(HOLE.z0, z1); jambBot.set(HOLE.z0, z1);
      plateW.set(z1, PLATE.z1); plateTop.set(HOLE.z0, z1); plateBot.set(HOLE.z0, z1);

      // card
      const zc = cardZ(t);
      card.visible = zc !== null;
      if (zc !== null) { const z = Math.min(zc, S.eng > 0.5 ? zFromR(SLACK) : zc); card.position.set((CARD.x0 + CARD.x1) / 2, 0.05, z - CARD.len / 2); }

      // --- annotations
      // the slope (on "slanted" and "slope")
      const sa = Math.max(t >= T.part && t < T.problem ? window01(t, tSlanted - 0.05, T.problem - 0.1, 0.12, 0.25) : 0,
        t >= T.problem && t < T.plunger ? window01(t, tSlope - 0.05, T.plunger - 0.1, 0.12, 0.25) : 0);
      show(slope, 0.95 * sa); slope.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tSlanted + 0.1, 0.4) + 0.5 * pulse(t, tSlope + 0.1, 0.4));
      // the hole's edges: on "hole", and the far edge sliding out on "too wide"
      const ha = Math.max(t >= T.press && t < T.lock ? window01(t, tHole - 0.05, T.lock - 0.1, 0.12, 0.25) : 0,
        t >= T.twist && t < T.loop ? window01(t, tStrikeT, T.loop - 0.05, 0.15, 0.25) : 0);
      show(edgeA, 0.9 * ha); show(edgeB, 0.9 * ha);
      edgeA.position.set(XS - 0.012, 0, HOLE.z0); edgeB.position.set(XS - 0.012, 0, z1);
      const ec = YEL.clone().multiplyScalar(1 + 0.5 * pulse(t, tHole + 0.1, 0.4) + 0.4 * pulse(t, tWide + 0.1, 0.4));
      edgeA.material.color.copy(ec); edgeB.material.color.copy(ec);
      // the pad where the plate holds the plunger in (on "strike plate's")
      const pa = t >= T.press && t < T.lock ? window01(t, tStrike - 0.05, T.lock - 0.1, 0.12, 0.25) : 0;
      show(pad, 0.55 * pa); pad.position.set(XS - 0.008, 0, (PLG.z0 + PLG.z1) / 2 + S.dz);
      pad.material.color.copy(YEL).multiplyScalar(0.9 + 0.5 * pulse(t, tStrike + 0.1, 0.4));
      // the stop's ring: yellow on "locks", red with a white core each time it holds the bolt
      const blockA = blockedAt.reduce((m, tb) => Math.max(m, window01(t, tb - 0.02, tb + 0.75, 0.06, 0.3)), 0);
      let ra = 0, rc = YEL, core = 0;
      if (t >= T.lock && t < T.payoff) { ra = window01(t, tLocks - 0.08, T.payoff + 0.2, 0.12, 0.2); rc = RED; core = ra; }
      if (t >= T.payoff && t < T.twist) { ra = Math.max(window01(t, T.payoff - 0.1, tMeets, 0.05, 0.3) * 0.6, blockA); rc = RED; core = blockA; }
      if (t < T.part && blockA > 0.01) { ra = blockA; rc = RED; core = blockA; }
      if (t >= T.twist && t < T.loop && S.eng < 0.5) { ra = window01(t, tSlips + 0.1, tCardT, 0.15, 0.25) * 0.8; rc = GREEN; }
      show(ring, 0.9 * ra * (pon > 0.5 ? 1 : 0)); show(ringCore, 0.85 * core * (pon > 0.5 ? 1 : 0));
      ring.position.set((DOG.x0 + DOG.x1) / 2, 0.16, S.dz + DOG.z0 + DOG.len / 2 + dogZ); ringCore.position.copy(ring.position);
      ring.material.color.copy(rc).multiplyScalar(1 + 0.6 * blockedAt.reduce((m, tb) => m + pulse(t, tb + 0.04, 0.35), 0) + 0.5 * pulse(t, tLocks + 0.1, 0.4));
      ringCore.material.color.copy(WHITE);
      // the card's push arrow: yellow ("pushed against that slope"), red while held, green when the card wins
      let aa = 0, ac = YEL;
      if (t >= T.problem && t < T.plunger) aa = window01(t, cue('problem:pushed') - 0.1, T.plunger - 0.1, 0.15, 0.25);
      if (t >= T.payoff && t < T.twist) { aa = window01(t, tMeets - 0.15, T.twist - 0.1, 0.12, 0.25); ac = blockA > 0.3 ? RED : YEL; }
      if (t >= T.twist && t < T.loop) { aa = window01(t, tCardT - 0.15, T.loop - 0.05, 0.12, 0.2); ac = GREEN; }
      if (t < T.part) { aa = window01(t, 0.7, T.part - 0.1, 0.2, 0.2); ac = blockA > 0.3 ? RED : YEL; }
      mPush.opacity = 0.95 * aa; mPush.color.copy(ac);
      if (zc !== null) { const z = card.position.z + CARD.len / 2; pushArrow.setFromTo([0.06, CARD.y + 0.18, z - 0.65], [0.06, CARD.y + 0.18, z - 0.05], aa > 0.01 ? 1 : 0); }
      else pushArrow.visible = false;
      // the plate pressing the plunger in ("stays pressed in")
      const pr = t >= T.press && t < T.lock ? window01(t, tPressed - 0.1, T.lock - 0.1, 0.12, 0.2) : 0;
      mPress.opacity = 0.95 * pr;
      pressArrow.setFromTo([XS + 0.42, PLG.y + 0.12, (PLG.z0 + PLG.z1) / 2 + S.dz], [XS + 0.04, PLG.y + 0.12, (PLG.z0 + PLG.z1) / 2 + S.dz], pr > 0.01 ? ramp(t, tPressed - 0.1, tPressed + 0.2, 'outCubic') : 0);

      // part glows
      M.bolt.emissiveIntensity = 0.08 + 0.7 * pulse(t, tLatch + 0.12, 0.5) + 0.5 * pulse(t, tLatchL + 0.12, 0.45);
      M.plunger.emissiveIntensity = 0.08 + 0.8 * pulse(t, tPlW + 0.12, 0.5) + 0.6 * pulse(t, tDead + 0.1, 0.45) + 0.5 * pulse(t, tPressed + 0.1, 0.45) + 0.4 * pulse(t, tPlungerH + 0.1, 0.45) + 0.6 * pulse(t, tSlips + 0.08, 0.4);
      M.dog.emissiveIntensity = 0.25 * pulse(t, tLocks + 0.1, 0.5);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    const blocked = (tb) => { SND(tb + 0.06, 'thunk', -10, { pitch: 1.15 }); SND(tb + 0.1, 'buzz', -15); };
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'slide', -19, { dur: tJ1 - 0.1 });
    blocked(tJ1); blocked(tJ2);
    cutWhoosh(T.part);
    SND(tLatch + 0.05, 'pop', -12);
    SND(tDoor - 0.2, 'whoosh', -17, { dur: tShuts - tDoor + 0.3 });
    // the bolt (and plunger) snapping out: found by scanning the same functions
    const snaps = (a, b, key, gain, pitch) => {
      let prev = null;
      for (let t = a; t < b; t += 1 / 240) {
        const v = key(state(t));
        if (prev !== null && prev - v > 0.06) { SND(t, 'click', gain, { pitch }); t += 0.15; prev = null; continue; }
        prev = v;
      }
    };
    snaps(T.part, T.problem, (s) => s.r, -9, 0.95);
    SND(tCardP - 0.3, 'slide', -17, { dur: tSlope - tCardP + 0.3 });
    SND(tSlope + 0.05, 'tick', -13, { pitch: 1.2 });
    SND(tSlope + 0.1, 'slide', -13, { dur: tBack + 0.25 - tSlope });
    cutWhoosh(T.plunger);
    SND(tSecond + 0.02, 'pop', -11, { pitch: 1.1 });
    SND(tDead + 0.05, 'pop', -12);
    SND(tDoor2 - 0.25, 'whoosh', -17, { dur: tShuts2 - tDoor2 + 0.4 });
    snaps(T.press, T.lock, (s) => s.r, -9, 0.95);
    SND(tShuts2 + 0.35, 'click', -12, { pitch: 1.3 });
    SND(tStrike + 0.05, 'pop', -12);
    SND(tHole + 0.05, 'tick', -14, { pitch: 1.2 });
    SND(tPressed + 0.1, 'tick', -13, { pitch: 1.0 });
    cutWhoosh(T.lock);
    SND(tLocks + 0.12, 'clunk', -11);
    SND(tLatchL + 0.1, 'tick', -15, { pitch: 1.1 });
    SND(tCardY - 0.3, 'slide', -17, { dur: tMeets - tCardY + 0.35 });
    blocked(tJ3); blocked(tJ4);
    cutWhoosh(T.twist);
    SND(widenA, 'slide', -15, { dur: widenB - widenA });
    snaps(T.twist, T.loop, (s) => s.p, -10, 1.25);
    SND(tCardT - 0.1, 'slide', -13, { dur: tWins + 0.4 - tCardT });
    SND(tWins + 0.35, 'clunk', -13);
    cutWhoosh(T.loop);
    SND(T.loop + 0.2, 'slide', -19, { dur: T.end - T.loop - 0.3 });

    return { update, sounds };
  },
};
