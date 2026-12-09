// Episode 013 — why a padlock locks without its key.
// One model of a padlock, sliced by the plane z = 0 (the back half solid brass with matte cut faces, the front half
// glass): the U-shaped shackle (orange), whole, with a notch in its short leg; the latch (blue), a small bar with a
// sloped top face, pushed toward the short leg by a coil spring; under it the key plug (steel) with a cam pin that
// drags the latch back when the key turns; a spring under the long leg that lifts the shackle when it is released.
// Pushing the shackle down: its leg rides on the latch's slope and shoves it aside; when the notch arrives the spring
// snaps the latch in. Pulling up meets the latch's flat underside: nothing moves. Only the key (cam pin) pulls the
// latch out. Every latch position is computed from the geometry (leg outline against the latch outline, cam pin
// against the latch's lug), so the parts ride exactly where they touch, and the click sounds are found by scanning
// the same function. Two views joined by whip-pans: a front view (A) and a three-quarter view from the right (B).
// Everything is a pure function of time; narration cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), slope: cue('slope'), snap: cue('snap'), payoff: cue('payoff'),
      twist: cue('twist'), key: cue('key'), loop: cue('loop'), end: duration,
    };
    const tNever = cue('hook:never');
    const tSpring = cue('part:spring');
    const tPresses = cue('part:presses');
    const tShackle = cue('part:shackle');
    const tLatch = cue('part:latch');
    const tPush = cue('problem:push');
    const tDown = cue('problem:down');
    const tWay = cue('problem:way');
    const tSloped = cue('slope:sloped');
    const tShoves = cue('slope:shoves');
    const tAside = cue('slope:aside');
    const tNotch = cue('snap:notch');
    const tReaches = cue('snap:reaches');
    const tSpring2 = cue('snap:spring');
    const tSnaps = cue('snap:snaps');
    const tClick = cue('payoff:click');
    const tLocked = cue('payoff:locked');
    const tJ1 = cue('twist:hard') + 0.08;
    const tJ2 = cue('twist:like') + 0.12;
    const tNoSlope = cue('twist:slope');
    const tJ3 = cue('twist:nothing') + 0.1;
    const tTurning = cue('key:turning');
    const tKeyW = cue('key:key');
    const tDrags = cue('key:drags');
    const tOut = cue('key:out');

    // ------------------------------------------------------------------ dimensions (x: right, y: up, z: toward the viewer)
    const BODY = { x0: -0.95, x1: 0.95, y0: -1.6, y1: 0, zb: -0.4, zf: 0.42 };
    const R = 0.11;                                    // shackle rod radius
    const XH = -0.55, XT = 0.55;                       // long leg (heel), short leg (toe)
    const ARC_Y = 0.55;                                // centre of the shackle's bend (locked)
    const HEEL_B = -1.3, TOE_B = -0.85;                // leg ends (locked)
    const NOTCH = { b: 0.245, t: 0.46 };               // notch, measured up from the toe's end
    const LAT = { y0: -0.58, y1: -0.42, ys: -0.54, xt: 0.55, xb: 0.42, tail: 0.05, z: 0.12 };   // latch at rest
    const LUG = { x0: 0.06, x1: 0.10, y0: -0.65, z: 0.2 };
    const PLUG = { x: 0.15, r: 0.22, y0: -1.58, y1: -0.66 };
    const CAM = { r: 0.16, pin: 0.035, y0: -0.66, y1: -0.605 };
    const SPR_X = -0.36;                               // the latch spring's fixed end (channel wall)
    const OPEN = 0.45;                                 // how far the heel spring lifts the shackle
    const SLACK = 0.022;                               // how far a locked shackle can be pulled before the latch catches

    // ------------------------------------------------------------------ the mechanism, computed (pure functions)
    // left edge of the toe leg at height y (world), with the toe's end at yb; Infinity where the leg is not
    const legLeft = (y, yb) => {
      if (y < yb) return Infinity;
      if (y < yb + R) { const d = yb + R - y; return XT - Math.sqrt(Math.max(0, R * R - d * d)); }
      if (y >= yb + NOTCH.b && y <= yb + NOTCH.t) return XT;
      return XT - R;
    };
    // right edge of the latch at rest at height y
    const latchRight = (y) => (y <= LAT.ys ? LAT.xt : LAT.xt - ((LAT.xt - LAT.xb) * (y - LAT.ys)) / (LAT.y1 - LAT.ys));
    // how far the leg pushes the latch back, for a shackle lift
    const legPush = (lift) => {
      const yb = TOE_B + lift;
      let o = 0;
      for (let i = 0; i <= 64; i++) {
        const y = lerp(LAT.y0, LAT.y1, i / 64);
        o = Math.min(o, legLeft(y, yb) - latchRight(y));
      }
      return -o;
    };
    // how far the cam pin drags the latch back, for a key angle
    const camPush = (th) => Math.max(0, CAM.r * Math.sin(th) - (PLUG.x - CAM.pin - LUG.x1));
    const CLEAR = R + 0.004;                           // the latch is clear of the notch beyond this

    // lift where the toe first touches the slope; lift while the leg holds the latch fully back (before the notch)
    let L_CONTACT = OPEN;
    for (let l = OPEN; l > 0; l -= 0.001) { if (legPush(l) > 0.002) { L_CONTACT = l + 0.002; break; } }
    const L_HELD = 0.08;

    const jerk = (t, t0) => { const u = t - t0; return u < 0 || u > 0.6 ? 0 : Math.min(ramp(u, 0, 0.07, 'outQuad'), 1 - ramp(u, 0.2, 0.55, 'inOut')); };
    const tLandH = tNever + 0.08;
    const approach = (u) => lerp(OPEN, 0, ramp(u, -0.65, tLandH, 'inOut'));     // the push at the loop, carried on through frame 0

    // key: angle (0 = rest, PI/2 = turned) and how far it is in (0 = out of sight below, 1 = in)
    const keyAngle = (t) => {
      if (t >= T.key && t < T.loop) return (Math.PI / 2) * ramp(t, tTurning - 0.05, tDrags + 0.25, 'inOut');
      if (t >= T.loop) return (Math.PI / 2) * (1 - ramp(t, T.loop + 0.05, T.loop + 0.6, 'inOut'));
      return 0;
    };
    const keyIn = (t) => {
      if (t >= T.key && t < T.loop) return ramp(t, T.key - 0.05, tTurning - 0.05, 'outCubic');
      if (t >= T.loop) return 1 - ramp(t, T.loop + 0.65, T.loop + 1.25, 'inCubic');
      return 0;
    };
    // when the cam has the latch clear of the notch (found by scanning the same functions)
    let tClear = T.loop;
    for (let t = T.key; t < T.loop; t += 1 / 240) { if (camPush(keyAngle(t)) >= CLEAR) { tClear = t; break; } }

    const lift = (t) => {
      if (t < T.part) return approach(t);
      if (t < T.problem) return 0;
      if (t < T.slope) return lerp(OPEN, L_CONTACT, ramp(t, tPush - 0.05, tDown + 0.25, 'inOut'));
      if (t < T.snap) return lerp(L_CONTACT, L_HELD, ramp(t, tShoves - 0.1, tAside + 0.3, 'inOut'));
      if (t < T.payoff) return lerp(L_HELD, 0, ramp(t, tReaches - 0.15, tSnaps + 0.02, 'inOut'));
      if (t < T.twist) return 0;
      if (t < T.key) return SLACK * Math.max(jerk(t, tJ1), jerk(t, tJ2), jerk(t, tJ3));
      if (t < T.loop) return t < tClear ? 0 : Math.min(OPEN + 0.03, OPEN * ramp(t, tClear, tClear + 0.32, 'outBack'));
      return approach(t - T.end);
    };

    // segments: the state may jump only at these cuts
    const cuts = [0, T.part, T.problem, T.slope, T.snap, T.payoff, T.twist, T.key, T.loop];
    const segStart = (t) => cuts.reduce((m, c) => (c <= t ? c : m), 0);
    const rawPush = (t) => {
      const l = lift(t);
      // a locked shackle being pulled does not cam the latch (flat on flat): the latch stays in
      const pulled = t >= T.twist && t < T.key;
      return Math.max(pulled ? 0 : legPush(l), camPush(keyAngle(t)));
    };
    const LAG = 6, H = 1 / 60, SPEED = 5;              // the spring pushes the latch back out fast, not instantly
    const latchBack = (t) => {
      const t0 = segStart(t);
      let r = rawPush(t);
      for (let k = 1; k <= LAG; k++) { const tk = t - k * H; if (tk < t0) break; r = Math.max(r, rawPush(tk) - k * H * SPEED); }
      return r;
    };

    // ------------------------------------------------------------------ materials
    const BRASS_CUT = '#e7d3a0';
    const M = {
      body: mat.brass(), cut: mat.cut(BRASS_CUT), floor: mat.metal('#8a7440', 0.5),
      shackle: mat.signal(C.hot, 0.08), latch: mat.signal(C.cold, 0.08),
      plug: mat.metal('#c3cad3', 0.3), pin: mat.darkSteel(), spring: mat.steel(), spring2: mat.steel(), key: mat.metal('#d5dbe3', 0.26),
    };
    const skinMat = mat.brass({ transparent: true });
    const ghost = mat.ghost(C.ghost, 0.04, 0.45);
    
    stage.floor.position.y = BODY.y0 - 0.02;

    // ================================================================== THE BODY (fixed): sliced at z = 0
    // the solid back half, as boxes around the cavities: the long leg's bore, the short leg's bore, the latch
    // channel (with the spring) and the plug's bore, which opens at the bottom
    const rects = [
      [BODY.x0, BODY.y0, -0.68, BODY.y1],             // left of the long leg
      [-0.68, BODY.y0, -0.42, -1.55],                 // under the long leg's spring
      [-0.42, BODY.y0, -0.09, -0.60],                 // between the long leg and the plug
      [-0.42, -0.60, SPR_X, -0.40],                   // the channel's end wall
      [-0.42, -0.40, 0.42, BODY.y1],                  // over the channel, between the legs
      [0.39, BODY.y0, BODY.x1, -0.95],                // right of the plug, under the short leg
      [0.39, -0.95, 0.42, -0.60],                     // the thin wall between the plug and the short leg
      [0.68, -0.95, BODY.x1, BODY.y1],                // right of the short leg
    ];
    const faceMats = [M.body, M.body, M.body, M.body, M.cut, M.body];
    for (const [x0, y0, x1, y1] of rects) {
      const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, -BODY.zb);
      const m = P.mesh(g, faceMats);
      m.position.set((x0 + x1) / 2, (y0 + y1) / 2, BODY.zb / 2);
      scene.add(m);
    }
    const backPlate = P.box(BODY.x1 - BODY.x0, BODY.y1 - BODY.y0, 0.08, M.floor, 0.05);
    backPlate.position.set(0, (BODY.y0 + BODY.y1) / 2, BODY.zb - 0.03); scene.add(backPlate);
    // the front half: solid brass at frame 0, glass after the glass move
    const skin = P.box(BODY.x1 - BODY.x0, BODY.y1 - BODY.y0, BODY.zf, skinMat, 0.05);
    skin.position.set(0, (BODY.y0 + BODY.y1) / 2, BODY.zf / 2); scene.add(skin);
    const shell = P.mesh(new THREE.BoxGeometry(BODY.x1 - BODY.x0, BODY.y1 - BODY.y0, BODY.zf), ghost, { cast: false, receive: false });
    shell.position.copy(skin.position); scene.add(shell);

    // ================================================================== THE SHACKLE (moves up and down)
    const shackle = new THREE.Group(); scene.add(shackle);
    {
      const cyl = (y0, y1, x, opts = {}) => {
        const m = P.mesh(new THREE.CylinderGeometry(R, R, y1 - y0, 48, 1, false, opts.t0 ?? 0, opts.tl ?? Math.PI * 2), M.shackle);
        m.position.set(x, (y0 + y1) / 2, 0); shackle.add(m); return m;
      };
      cyl(HEEL_B, ARC_Y, XH);
      const arc = P.mesh(new THREE.TorusGeometry(XT, R, 32, 96, Math.PI), M.shackle);
      arc.position.set(0, ARC_Y, 0); shackle.add(arc);
      cyl(TOE_B + NOTCH.t, ARC_Y, XT);
      cyl(TOE_B + NOTCH.b, TOE_B + NOTCH.t, XT, { t0: 0, tl: Math.PI });                       // the notch: half the leg cut away
      const flat = P.box(0.006, NOTCH.t - NOTCH.b, 2 * R, M.shackle, 0.002);
      flat.position.set(XT, TOE_B + (NOTCH.b + NOTCH.t) / 2, 0); shackle.add(flat);
      cyl(TOE_B + R, TOE_B + NOTCH.b, XT);
      const tip = P.mesh(new THREE.SphereGeometry(R, 48, 24, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M.shackle);
      tip.position.set(XT, TOE_B + R, 0); shackle.add(tip);
    }
    const heelSpring = P.spring({ radius: 0.075, wire: 0.015, turns: 7, length: 0.6, material: M.spring2 });
    heelSpring.position.set(XH, -1.55, 0); scene.add(heelSpring);

    // ================================================================== THE LATCH (slides along x)
    const latch = new THREE.Group(); scene.add(latch);
    {
      const pts = [[LAT.tail, LAT.y1], [LAT.tail, LAT.y0], [LUG.x0, LAT.y0], [LUG.x0, LUG.y0], [LUG.x1, LUG.y0], [LUG.x1, LAT.y0],
        [LAT.xt, LAT.y0], [LAT.xt, LAT.ys], [LAT.xb, LAT.y1]];
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      const g = new THREE.ExtrudeGeometry(s, { depth: 2 * LAT.z, bevelEnabled: true, bevelThickness: 0.006, bevelSize: 0.006, bevelSegments: 2 });
      g.translate(0, 0, -LAT.z);
      latch.add(P.mesh(P.smoothExtrusion(g), M.latch));
      // the lug under the latch is wider than the latch, so the cam pin always meets it
      const lug = P.box(LUG.x1 - LUG.x0, LAT.y0 - LUG.y0 + 0.01, 2 * LUG.z, M.latch, 0.008);
      lug.position.set((LUG.x0 + LUG.x1) / 2, (LUG.y0 + LAT.y0) / 2, 0); latch.add(lug);
    }
    const latchSpring = P.spring({ radius: 0.065, wire: 0.013, turns: 7, length: 0.4, material: M.spring });
    latchSpring.rotation.z = -Math.PI / 2; latchSpring.position.set(SPR_X, (LAT.y0 + LAT.y1) / 2, 0); scene.add(latchSpring);

    // ================================================================== THE PLUG, CAM PIN AND KEY (turn about y)
    const plug = new THREE.Group(); plug.position.set(PLUG.x, 0, 0); scene.add(plug);
    {
      const body = P.mesh(new THREE.CylinderGeometry(PLUG.r, PLUG.r, PLUG.y1 - PLUG.y0, 64), M.plug);
      body.position.y = (PLUG.y0 + PLUG.y1) / 2; plug.add(body);
      const pin = P.mesh(new THREE.CylinderGeometry(CAM.pin, CAM.pin, CAM.y1 - CAM.y0 + 0.02, 24), M.pin);
      pin.position.set(0, (CAM.y0 + CAM.y1) / 2 - 0.01, CAM.r); plug.add(pin);
      const slot = P.box(0.06, 0.012, 0.2, M.pin, 0.004);          // the keyway, seen on the plug's face
      slot.position.y = PLUG.y0 - 0.002; plug.add(slot);
    }
    const key = new THREE.Group(); scene.add(key);
    {
      const blade = P.box(0.045, 0.78, 0.15, M.key, 0.012);
      blade.position.y = -1.6 + 0.39 - 0.02; key.add(blade);
      for (let i = 0; i < 4; i++) {                    // the cuts along the blade's edge
        const c = P.box(0.047, 0.07, 0.05, M.key, 0.01);
        c.position.set(0, -1.18 + 0.15 * i, 0.075 + (i % 2 ? 0.006 : 0.018)); key.add(c);
      }
      const shoulder = P.box(0.06, 0.08, 0.24, M.key, 0.02);
      shoulder.position.y = -1.66; key.add(shoulder);
      const bow = P.mesh(new THREE.TorusGeometry(0.19, 0.065, 24, 64), M.key);
      bow.rotation.y = Math.PI / 2; bow.position.y = -1.92; key.add(bow);
    }
    key.position.x = PLUG.x;

    // ================================================================== ANNOTATIONS
    const glowMesh = (geo, parent = scene, order = 10) => { const o = new THREE.Mesh(geo, mat.glow()); o.renderOrder = order; parent.add(o); return o; };
    // the slope: a bar along the latch's sloped face, on its front
    const slope = glowMesh(new THREE.BoxGeometry(Math.hypot(LAT.xt - LAT.xb, LAT.y1 - LAT.ys), 0.024, 0.02), latch);
    slope.rotation.z = Math.atan2(LAT.y1 - LAT.ys, LAT.xb - LAT.xt);
    slope.position.set((LAT.xt + LAT.xb) / 2, (LAT.ys + LAT.y1) / 2, LAT.z + 0.02);
    // the flat underside of the latch's end, and the notch's flat floor under it
    const flatL = glowMesh(new THREE.BoxGeometry(0.12, 0.022, 0.02), latch);
    flatL.position.set(LAT.xt - 0.06, LAT.y0, LAT.z + 0.02);
    const flatN = glowMesh(new THREE.BoxGeometry(0.12, 0.022, 0.02), shackle);
    flatN.position.set(XT - 0.06, TOE_B + NOTCH.b, R + 0.02);
    // the notch, outlined on the leg
    const notchBar = glowMesh(new THREE.BoxGeometry(0.024, NOTCH.t - NOTCH.b, 0.02), shackle);
    notchBar.position.set(XT, TOE_B + (NOTCH.b + NOTCH.t) / 2, R + 0.02);
    // the ring where the latch meets the leg (yellow look-here, red with a white core when it holds, green when free)
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 56);
    const ring = glowMesh(ringGeo(0.17, 0.012), scene, 10), ringCore = glowMesh(ringGeo(0.17, 0.0045), scene, 11);
    // arrows: the push down on the shackle, the pull up
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPush = arrowMat(C.accent);
    const pushArrow = P.arrow(mPush, { shaft: 0.026, head: 0.075, headLength: 0.15 }); pushArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(pushArrow);
    const mSide = arrowMat(C.hot);
    const sideArrow = P.arrow(mSide, { shaft: 0.02, head: 0.06, headLength: 0.12 }); sideArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(sideArrow);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['LISTEN FOR'], ['THE ', ['CLICK', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Shackle', color: C.hot, anchor: () => V3(-0.42, ARC_Y + 0.38 + shackle.position.y, 0.05), at: [190, 470], from: tShackle, to: T.problem - 0.1 });
    overlay.label({ text: 'Latch', color: C.cold, anchor: () => V3(0.2 + latch.position.x, LAT.y0 + 0.02, LAT.z), at: [210, 1110], from: tLatch, to: T.problem - 0.1 });
    overlay.label({ text: 'Notch', color: C.accent, anchor: () => V3(XT + 0.08, TOE_B + 0.36 + shackle.position.y, R), at: [760, 520], from: tNotch, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0.0, 0.4, 0], width: 4.8, az: -22, el: 10 };
    const A_HOOK = { center: [0.1, 0.2, 0], width: 4.3, az: -12, el: 8 };
    const B_PART = { center: [0.05, -0.55, 0], width: 3.1, az: 30, el: 16 };
    const A_PROB = { center: [0.15, 0.3, 0], width: 4.3, az: -14, el: 8 };
    const A_SLOPE = { center: [0.35, -0.35, 0], width: 2.8, az: -8, el: 6 };
    const B_SNAP = { center: [0.3, -0.45, 0], width: 3.0, az: 34, el: 14 };
    const B_PAY = { center: [0.25, -0.2, 0], width: 3.6, az: 26, el: 12 };
    const A_TW = { center: [0.15, 0.35, 0], width: 4.4, az: -16, el: 8 };
    const A_TW2 = { center: [0.3, -0.15, 0], width: 3.1, az: -10, el: 6 };
    const B_KEY = { center: [0.1, -0.55, 0], width: 3.6, az: 30, el: 6 };
    const A_LOOP = { center: [0.05, 0.3, 0], width: 4.6, az: -26, el: 10 };
    const shots = [
      [0, A_OPEN],
      [1.6, A_HOOK, 'inOut'],
      [T.part - 0.2, { ...A_HOOK, az: -8 }, 'linear'],
      ...whipOut(T.part, { ...A_HOOK, az: -8 }, 40),
      ...whipIn(T.part, B_PART, -45),
      [tShackle - 0.1, { ...B_PART, az: 26, width: 3.4, center: [0.0, -0.3, 0] }, 'inOut'],
      [T.problem - 0.2, { ...B_PART, az: 22, width: 3.5, center: [0.0, -0.3, 0] }, 'linear'],
      ...whipOut(T.problem, { ...B_PART, az: 22, width: 3.5, center: [0.0, -0.3, 0] }, -40),
      ...whipIn(T.problem, A_PROB, 45),
      [tDown + 0.3, { ...A_PROB, width: 3.6, center: [0.3, 0.0, 0], az: -10 }, 'inOut'],
      [tSloped - 0.1, A_SLOPE, 'inOut'],
      [T.snap - 0.2, { ...A_SLOPE, az: -4, width: 2.9 }, 'linear'],
      ...whipOut(T.snap, { ...A_SLOPE, az: -4, width: 2.9 }, 40),
      ...whipIn(T.snap, B_SNAP, -45),
      [tSnaps, { ...B_SNAP, width: 2.7, az: 30 }, 'inOut'],
      [T.payoff + 0.1, { ...B_SNAP, width: 2.65, az: 29 }, 'linear'],
      [Math.min(tLocked + 0.3, T.twist - 0.3), B_PAY, 'inOut'],
      [T.twist - 0.2, { ...B_PAY, az: 22 }, 'linear'],
      ...whipOut(T.twist, { ...B_PAY, az: 22 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tJ2 + 0.3, { ...A_TW, az: -12, width: 4.1, center: [0.2, 0.25, 0] }, 'inOut'],
      [tNoSlope, A_TW2, 'inOut'],
      [T.key - 0.2, { ...A_TW2, az: -6 }, 'linear'],
      ...whipOut(T.key, { ...A_TW2, az: -6 }, 40),
      ...whipIn(T.key, B_KEY, -45),
      [tClear + 0.1, { ...B_KEY, width: 3.9, center: [0.1, -0.35, 0], az: 26 }, 'inOut'],
      [T.loop - 0.16, { ...B_KEY, width: 4.0, center: [0.1, -0.3, 0], az: 24 }, 'linear'],
      ...whipOut(T.loop, { ...B_KEY, width: 4.0, center: [0.1, -0.3, 0], az: 24 }, -40, 0.16),
      ...whipIn(T.loop, A_LOOP, 45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const blockedAt = [tJ1, tJ2, tJ3];
    const tops = (l) => ARC_Y + XT + R + l;            // the top of the shackle's bend

    function update(t) {
      const l = lift(t), back = latchBack(t), th = keyAngle(t), kin = keyIn(t);
      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = blockedAt.reduce((s, tb) => s + shake(t, tb + 0.05, 0.02, 0.32), 0) + shake(t, tLocked + 0.15, 0.012, 0.25);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.4, sh.width * 0.9), [3.0, 8.0, 5.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.8, T.end, 'inOut');
      setOpacity(skinMat, frontA); skinMat.depthWrite = false;

      // the moving parts
      shackle.position.y = l;
      heelSpring.setLength(Math.min(HEEL_B + l, -1.55 + 0.7) - -1.55);
      latch.position.x = -back;
      latchSpring.setLength(LAT.tail - back - SPR_X);
      plug.rotation.y = -th;
      key.rotation.y = -th;
      key.position.y = -1.1 * (1 - kin);
      key.visible = kin > 0.002;
      M.key.transparent = kin < 0.999; M.key.opacity = Math.min(1, kin * 2.5); M.key.depthWrite = kin > 0.5;

      // --- annotations
      // the slope (on "sloped face")
      const sa = t >= T.slope && t < T.snap ? window01(t, tSloped - 0.05, T.snap - 0.1, 0.12, 0.25) : 0;
      show(slope, 0.95 * sa); slope.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tSloped + 0.1, 0.4));
      // the flat faces (on "no slope")
      const fa = t >= T.twist && t < T.key ? window01(t, tNoSlope - 0.1, T.key - 0.1, 0.12, 0.25) : 0;
      show(flatL, 0.95 * fa); show(flatN, 0.95 * fa);
      flatL.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tNoSlope + 0.1, 0.4)); flatN.material.color.copy(flatL.material.color);
      // the notch (on "notch")
      const na = t >= T.snap && t < T.payoff ? window01(t, tNotch - 0.05, T.payoff - 0.05, 0.12, 0.25) : 0;
      show(notchBar, 0.95 * na); notchBar.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tNotch + 0.1, 0.4));
      // the ring
      const blockA = blockedAt.reduce((m, tb) => Math.max(m, window01(t, tb - 0.02, tb + 0.7, 0.06, 0.3)), 0);
      let ra = 0, rc = YEL, core = 0, rp = [XT - 0.05, (LAT.y0 + LAT.y1) / 2, 0.2];
      if (t >= T.problem && t < T.slope) { ra = window01(t, tWay - 0.1, T.slope + 0.1, 0.12, 0.2); rp = [XT - 0.06, LAT.y1 - 0.02, 0.2]; }
      if (t >= T.payoff && t < T.twist) ra = window01(t, tClick - 0.05, T.twist - 0.1, 0.1, 0.3);
      if (t >= T.twist && t < T.key) { ra = Math.max(0.5 * window01(t, T.twist + 0.2, tJ1, 0.2, 0.2), blockA); rc = RED; core = blockA; }
      if (t >= T.key && t < T.loop) { ra = t >= tClear ? window01(t, tClear - 0.02, T.loop - 0.05, 0.1, 0.25) * 0.85 : 0; rc = GREEN; }
      show(ring, 0.9 * ra); show(ringCore, 0.85 * core);
      ring.position.set(...rp); ringCore.position.copy(ring.position);
      ring.material.color.copy(rc).multiplyScalar(1 + 0.6 * blockedAt.reduce((m, tb) => m + pulse(t, tb + 0.04, 0.35), 0) + 0.5 * pulse(t, tClick + 0.08, 0.4) + 0.4 * pulse(t, tWay + 0.1, 0.4));
      ringCore.material.color.copy(WHITE);
      // the push down on the shackle (frame 0 and the loop, "push the shackle down", "shoves", "reaches"), the pull up (twist)
      let pa = 0, pc = YEL, up = false;
      if (t < T.part) pa = window01(t, -1, tLandH + 0.15, 0.1, 0.25);
      if (t >= T.loop) pa = window01(t, T.end - 0.75, T.end + 1, 0.2, 0.1);
      if (t >= T.problem && t < T.slope) pa = window01(t, tPush - 0.15, tDown + 0.35, 0.12, 0.25);
      if (t >= T.slope && t < T.snap) pa = window01(t, tShoves - 0.15, tAside + 0.4, 0.12, 0.25);
      if (t >= T.snap && t < T.payoff) pa = window01(t, tReaches - 0.2, tSnaps + 0.15, 0.12, 0.2);
      if (t >= T.twist && t < T.key) { pa = window01(t, cue('twist:pull') - 0.1, T.key - 0.1, 0.12, 0.25); pc = blockA > 0.3 ? RED : YEL; up = true; }
      mPush.opacity = 0.95 * pa; mPush.color.copy(pc);
      const top = tops(l);
      if (up) pushArrow.setFromTo([0, top + 0.06, 0.15], [0, top + 0.46, 0.15], pa > 0.01 ? 1 : 0);
      else pushArrow.setFromTo([0, top + 0.46, 0.15], [0, top + 0.06, 0.15], pa > 0.01 ? 1 : 0);
      // the latch shoved aside (orange, "shoves it aside") and dragged back by the key (green, "back out")
      let sa2 = 0, sc = col(C.hot).multiplyScalar(2.0);
      if (t >= T.slope && t < T.snap) sa2 = window01(t, tShoves - 0.05, T.snap - 0.1, 0.12, 0.25);
      if (t >= T.key && t < T.loop) { sa2 = window01(t, tDrags - 0.1, T.loop - 0.05, 0.12, 0.25); sc = GREEN; }
      mSide.opacity = 0.95 * sa2; mSide.color.copy(sc);
      const ax = LAT.tail - back;
      sideArrow.setFromTo([ax + 0.05, -0.31, 0.14], [ax - 0.3, -0.31, 0.14], sa2 > 0.01 ? 1 : 0);

      // part glows
      M.shackle.emissiveIntensity = 0.08 + 0.55 * pulse(t, tShackle + 0.12, 0.5) + 0.35 * pulse(t, tLocked + 0.1, 0.45);
      M.latch.emissiveIntensity = 0.08 + 0.7 * pulse(t, tLatch + 0.12, 0.5) + 0.5 * pulse(t, tSnaps + 0.1, 0.45) + 0.4 * pulse(t, tSloped + 0.1, 0.4);
      M.spring.emissive = col(C.accent); M.spring.emissiveIntensity = 0.35 * pulse(t, tSpring + 0.12, 0.5) + 0.35 * pulse(t, tSpring2 + 0.1, 0.45);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    const blocked = (tb) => { SND(tb + 0.06, 'thunk', -10, { pitch: 1.15 }); SND(tb + 0.1, 'buzz', -15); };
    // the latch snapping in: found by scanning the same function
    const snaps = (a, b, gain, pitch) => {
      let prev = null;
      for (let t = a; t < b; t += 1 / 240) {
        const v = latchBack(t);
        if (prev !== null && prev - v > 0.06) { SND(t, 'click', gain, { pitch }); t += 0.15; prev = null; continue; }
        prev = v;
      }
    };
    SND(0.0, 'shimmer', -8);
    SND(0.03, 'slide', -19, { dur: tLandH - 0.1 });
    snaps(0, T.part, -8, 1.0);
    cutWhoosh(T.part);
    SND(tSpring + 0.08, 'tick', -15, { pitch: 1.1 });
    SND(tShackle + 0.05, 'pop', -12);
    SND(tLatch + 0.05, 'pop', -12, { pitch: 1.1 });
    cutWhoosh(T.problem);
    SND(tPush - 0.05, 'slide', -17, { dur: tDown + 0.3 - tPush });
    SND(tWay + 0.08, 'tick', -13, { pitch: 1.2 });
    SND(tSloped + 0.08, 'tick', -14, { pitch: 1.3 });
    SND(tShoves - 0.1, 'slide', -14, { dur: tAside + 0.4 - tShoves });
    cutWhoosh(T.snap);
    SND(tNotch + 0.05, 'pop', -12);
    SND(tReaches - 0.15, 'slide', -17, { dur: tSnaps - tReaches + 0.15 });
    snaps(T.snap, T.payoff, -8, 1.0);
    SND(tLocked + 0.18, 'clunk', -11);
    cutWhoosh(T.twist);
    blocked(tJ1); blocked(tJ2); blocked(tJ3);
    SND(tNoSlope + 0.08, 'tick', -14, { pitch: 1.2 });
    cutWhoosh(T.key);
    SND(T.key, 'slide', -16, { dur: tTurning - T.key });
    SND(tTurning - 0.05, 'turn', -11, { dur: tDrags + 0.3 - tTurning });
    SND(tClear + 0.02, 'clunk', -12, { pitch: 1.2 });
    SND(tOut + 0.25, 'ding', -14);
    cutWhoosh(T.loop);
    SND(T.loop + 0.05, 'turn', -15, { dur: 0.55 });
    SND(T.loop + 0.65, 'slide', -18, { dur: 0.6, reverse: true });
    SND(T.end - 0.65, 'slide', -19, { dur: 0.6 });

    return { update, sounds };
  },
};
