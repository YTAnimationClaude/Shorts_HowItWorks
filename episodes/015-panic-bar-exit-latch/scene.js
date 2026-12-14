// Episode 015 — the fire exit bar (crossbar exit device).
// One model: the inside face of an outward-opening door (grey) with a crossbar exit device. The bar (blue) hangs on
// two arms (orange) that pivot on one common axis, one in each end case. Because the bar is rigid and both arms
// turn about the same axis, a push anywhere along the bar swings both arms in by the same angle: the bar moves in
// level. In the active case (latch end) a finger on the arm's hub presses down a lever (dark steel, pivoting
// across the door face); its upright leg drags the latch bolt (steel) back out of the strike on the frame (brass).
// What-if (problem line): the hinge-end arm is taken away, and a push at the far end only tips the bar; the latch
// stays put. Twist: a knob (red ghost) needs a twist; a shove on the bar opens the door.
// The latch travel is computed from the arm angle through the lever's geometry, so the parts touch where they
// should at every frame. Two sets joined by whip-pans: a three-quarter front view (A) and a top view (B).
// Everything is a pure function of time; narration cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), arms: cue('arms'), level: cue('level'), pull: cue('pull'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tSlam = cue('part:slam'), tAny = cue('part:anywhere'), tFar = cue('part:far'), tLatchP = cue('part:latch');
    const tHeld = cue('problem:held'), tTip = cue('problem:tip'), tLatchQ = cue('problem:latch'), tStays = cue('problem:stays');
    const tBarA = cue('arms:bar'), tHangs = cue('arms:hangs'), tArmsA = cue('arms:arms'), tSwing = cue('arms:swing'), tRopes = cue('arms:ropes');
    const tAnyL = cue('level:anywhere'), tBoth = cue('level:both'), tTog = cue('level:together'), tLevel = cue('level:level');
    const tSwinging = cue('pull:swinging'), tArmP = cue('pull:arm'), tPulls = cue('pull:pulls'), tLatchU = cue('pull:latch'), tFrame = cue('pull:frame');
    const tFlies = cue('payoff:flies'), tOpen = cue('payoff:open');
    const tKnob = cue('twist:knob'), tHand = cue('twist:hand'), tTwist = cue('twist:twist'), tThis = cue('twist:this'), tShove = cue('twist:shove');

    // ------------------------------------------------------------------ dimensions (x: across the door, y: up, z: out of the door face)
    const DOOR = { x0: -1.8, x1: 1.8, y0: -3.4, y1: 4.2, th: 0.18 };
    const PIV = { y: 0.35, z: 0.12 };                     // the arms' common pivot axis (along x)
    const L = 0.5;                                        // arm length, pivot to bar axis
    const A0 = 35 * DEG, A1 = 5 * DEG;                    // arm angle at rest / pushed in (from straight down, out)
    const XA = 1.12, XD = -1.45;                          // active arm (latch end), dummy arm (hinge end)
    const BAR = { x0: -1.62, x1: 1.26, r: 0.07 };
    const FING = 0.2;                                     // the finger on the active hub
    const CR = { x: 1.27, z: 0.285, legA: 0.24, legB: 0.55, th: 0.04 };
    const yFing = (a) => PIV.y + FING * Math.sin(a);
    CR.y = yFing(A0) - CR.th / 2;                         // lever pivot: leg A's top just touches the finger at rest
    const dCont = CR.x - XA;                              // where the finger presses on leg A
    const BOLT = { y: CR.y + CR.legB, z: 0.2, h: 0.16, d: 0.14, tail: 1.2, tip: 2.08 };
    const CASE_A = { x0: 0.98, x1: 1.78, y0: 0.12, y1: 1.16, z1: 0.38 };
    const CASE_D = { x0: -1.72, x1: -1.28, y0: 0.12, y1: 0.62, z1: 0.38 };
    const JAMB = { x0: 1.83, x1: 2.55, z0: -0.5, z1: 0.04 };
    const STR = { x0: 1.86, x1: 2.34, y0: BOLT.y - 0.26, y1: BOLT.y + 0.26, z0: 0.04, z1: 0.38, py: 0.1, back: 2.22, rear: 0.11 };

    // ------------------------------------------------------------------ the mechanism, computed (pure functions of t)
    const armAngle = (u) => lerp(A0, A1, clamp(u));
    // lever angle from the finger's height (leg A pressed down at distance dCont from the lever pivot)
    const leverOf = (a) => Math.atan(Math.max(0, yFing(A0) - yFing(a)) / dCont);
    const boltBack = (a) => CR.legB * Math.sin(leverOf(a));
    const FULL = boltBack(A1);
    // one push on the bar: in, hold, out
    const press = (t, t0, tin, t1, tout) => Math.min(ramp(t, t0, tin, 'inOut'), 1 - ramp(t, t1, tout, 'inOut'));
    const swingBob = (t, t0) => { const u = t - t0; return u < 0 ? 0 : 0.34 * Math.pow(Math.sin(Math.PI * u / 0.55), 2) * Math.exp(-1.1 * u); };

    // the bar's push amount u (0 rest, 1 fully in), the tip (yaw, problem only), the door angle
    const pushU = (t) => {
      if (t < T.part) return press(t, 0.3, 0.95, 1.85, 2.45);
      if (t < T.problem) return Math.max(press(t, tSlam - 0.12, tSlam + 0.22, tSlam + 0.4, tAny - 0.08),
        press(t, tAny - 0.04, tAny + 0.3, tAny + 0.7, tAny + 1.05), press(t, tFar - 0.15, tFar + 0.3, T.problem - 0.55, T.problem - 0.1));
      if (t < T.arms) return 0;
      if (t < T.level) return swingBob(t, tSwing - 0.1);
      if (t < T.pull) return ramp(t, tBoth - 0.15, tTog + 0.25, 'inOut');
      if (t < T.payoff) return ramp(t, tSwinging + 0.1, tFrame + 0.05, 'inOut');
      if (t < T.twist) return 1;
      if (t < T.loop) return ramp(t, tShove - 0.05, tShove + 0.3, 'outCubic');
      return 1 - ramp(t, T.end - 0.62, T.end - 0.12, 'inOut');
    };
    const tipYaw = (t) => (t >= T.problem && t < T.arms ? -7.5 * DEG * ramp(t, tTip - 0.12, tTip + 0.45, 'outCubic') : 0);
    const dummyOn = (t) => (t >= T.problem && t < T.arms ? 1 - ramp(t, tHeld - 0.05, tHeld + 0.35, 'inOut') : 1);
    const doorAng = (t) => {
      if (t >= T.payoff && t < T.twist) return 62 * DEG * ramp(t, tFlies - 0.05, tOpen + 0.55, 'outCubic');
      if (t >= T.twist && t < T.loop) return 26 * DEG * ramp(t, tShove + 0.2, T.loop + 0.05, 'outCubic');
      if (t >= T.loop) return 26 * DEG * (1 - ramp(t, T.loop + 0.05, T.end - 0.66, 'inOut'));
      return 0;
    };

    // ------------------------------------------------------------------ materials
    const DOORC = '#4f5664', FRAMEC = '#3c424e', CASEC = '#aab2bd';
    const M = {
      door: mat.plastic(DOORC, 0.6), frame: mat.plastic(FRAMEC, 0.62),
      bar: mat.signal(C.cold, 0.08), arm: mat.signal(C.hot, 0.08), armGhost: mat.ghost(C.stop, 0.12, 0.7),
      bolt: mat.steel(), lever: mat.darkSteel(), pin: mat.steel(), brass: mat.brass(),
      caseBack: mat.metal(CASEC, 0.34), caseSkin: mat.metal(CASEC, 0.34, { transparent: true }),
      ghost: mat.ghost(C.ghost, 0.04, 0.45), knob: mat.ghost(C.stop, 0.16, 0.8),
    };
    M.bolt.emissive = col(C.accent); M.bolt.emissiveIntensity = 0;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const boxAt = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.012) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, r); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };

    stage.floor.position.y = DOOR.y0 - 0.01;

    // ================================================================== THE DOOR (turns about its hinge edge)
    const door = new THREE.Group(); door.position.set(DOOR.x0, 0, -DOOR.th); scene.add(door);
    const dl = new THREE.Group(); dl.position.set(-DOOR.x0, 0, DOOR.th); door.add(dl);    // door-local = world when shut
    boxAt(dl, DOOR.x0, DOOR.x1, DOOR.y0, DOOR.y1, -DOOR.th, 0, M.door, 0.02);

    // the cases: a solid back plate, a skin that turns to glass, and a ghost shell
    const skins = [];
    const caseBox = (c) => {
      boxAt(dl, c.x0, c.x1, c.y0, c.y1, 0, 0.05, M.caseBack, 0.02);
      const s = boxAt(dl, c.x0, c.x1, c.y0, c.y1, 0.05, c.z1, M.caseSkin, 0.03); s.castShadow = false; skins.push(s);
      noShadow(boxAt(dl, c.x0, c.x1, c.y0, c.y1, 0.05, c.z1, M.ghost, 0.03));
    };
    caseBox(CASE_A); caseBox(CASE_D);
    // pivot brackets (dark steel lugs on the back plates)
    for (const x of [XA, XD]) for (const dx of [-0.07, 0.07]) boxAt(dl, x + dx - 0.015, x + dx + 0.015, PIV.y - 0.08, PIV.y + 0.08, 0.05, PIV.z + 0.05, M.lever, 0.01);

    // the swinging part: both arms and the bar turn together about the pivot axis
    const swing = new THREE.Group(); swing.position.set(0, PIV.y, PIV.z); dl.add(swing);
    const hubGeo = new THREE.CylinderGeometry(0.06, 0.06, 0.1, 32).rotateZ(Math.PI / 2);
    const armActive = new THREE.Group(); swing.add(armActive);
    armActive.add(P.mesh(hubGeo, M.arm));
    { const a = P.box(0.06, L, 0.09, M.arm, 0.015); a.position.set(XA, -L / 2, 0); armActive.add(a); armActive.children[0].position.x = XA; }
    // the finger on the active hub (points out of the door at rest; turns down as the arm swings in)
    const finger = P.box(0.05, 0.045, FING, M.arm, 0.012); finger.position.set(XA, 0, FING / 2); armActive.add(finger);
    const armDummy = new THREE.Group(); swing.add(armDummy);
    { const h = P.mesh(hubGeo, M.arm); h.position.x = XD; armDummy.add(h); const a = P.box(0.06, L, 0.09, M.arm, 0.015); a.position.set(XD, -L / 2, 0); armDummy.add(a); }
    const dummyGhost = new THREE.Group(); swing.add(dummyGhost);
    { const h = P.mesh(hubGeo, M.armGhost); h.position.x = XD; dummyGhost.add(h); const a = P.box(0.06, L, 0.09, M.armGhost, 0.015); a.position.set(XD, -L / 2, 0); dummyGhost.add(a); noShadow(dummyGhost); }
    // the bar, in its own group so it can tip about the active arm (what-if only)
    const barYaw = new THREE.Group(); barYaw.position.set(XA, -L, 0); swing.add(barYaw);
    const barMesh = new THREE.Group(); barMesh.position.x = -XA; barYaw.add(barMesh);
    {
      const len = BAR.x1 - BAR.x0;
      const tube = P.mesh(new THREE.CylinderGeometry(BAR.r, BAR.r, len, 40).rotateZ(Math.PI / 2), M.bar);
      tube.position.x = (BAR.x0 + BAR.x1) / 2; barMesh.add(tube);
      for (const x of [BAR.x0, BAR.x1]) { const cap = P.sphere(BAR.r, M.bar, 32); cap.position.x = x; barMesh.add(cap); }
    }
    // the level line along the bar (look here)
    const levelLine = new THREE.Mesh(new THREE.BoxGeometry(BAR.x1 - BAR.x0 + 0.3, 0.02, 0.02), mat.glow()); levelLine.renderOrder = 10;
    levelLine.position.set((BAR.x0 + BAR.x1) / 2, BAR.r + 0.04, 0); barMesh.add(levelLine);

    // the lever (dark steel): leg A reaches over the finger, leg B stands up to the latch bolt
    const lever = new THREE.Group(); lever.position.set(CR.x, CR.y, CR.z); dl.add(lever);
    { const a = P.box(CR.legA + 0.04, CR.th, 0.08, M.lever, 0.01); a.position.set(-CR.legA / 2 + 0.02, 0, 0); lever.add(a);
      const b = P.box(0.05, CR.legB + 0.03, 0.06, M.lever, 0.01); b.position.set(0, CR.legB / 2, 0); lever.add(b);
      const pv = P.cylinder(0.035, 0.12, M.pin, { segments: 24 }); pv.rotation.x = Math.PI / 2; lever.add(pv);
      const pn = P.cylinder(0.03, 0.2, M.pin, { segments: 24 }); pn.rotation.x = Math.PI / 2; pn.position.set(0, CR.legB, -0.05); lever.add(pn); }
    boxAt(dl, CR.x - 0.03, CR.x + 0.03, CR.y - 0.03, CR.y + 0.03, 0.05, CR.z - 0.06, M.lever, 0.008);
    // the latch bolt (steel, glows yellow when it matters)
    const bolt = new THREE.Group(); dl.add(bolt);
    { const b = P.box(BOLT.tip - BOLT.tail, BOLT.h, BOLT.d, M.bolt, 0.02); b.position.set((BOLT.tail + BOLT.tip) / 2, BOLT.y, BOLT.z - 0.05); bolt.add(b); }

    // ================================================================== THE FRAME (fixed) and the strike
    const frame = new THREE.Group(); scene.add(frame);
    boxAt(frame, JAMB.x0, JAMB.x1, DOOR.y0, DOOR.y1, JAMB.z0, JAMB.z1, M.frame, 0.02);
    boxAt(frame, -JAMB.x1, -JAMB.x0, DOOR.y0, DOOR.y1, JAMB.z0, JAMB.z1, M.frame, 0.02);
    // the strike: a catch plate behind the bolt, a cap above and below, a back wall; open toward the viewer
    boxAt(frame, STR.x0, STR.x1, STR.y0, STR.y1, STR.z0, STR.rear, M.brass);
    boxAt(frame, STR.x0, STR.x1, BOLT.y + STR.py, STR.y1, STR.rear, STR.z1, M.brass);
    boxAt(frame, STR.x0, STR.x1, STR.y0, BOLT.y - STR.py, STR.rear, STR.z1, M.brass);
    boxAt(frame, STR.back, STR.x1, BOLT.y - STR.py, BOLT.y + STR.py, STR.rear, STR.z1, M.brass);

    // ================================================================== THE KNOB (twist only)
    const knob = new THREE.Group(); knob.position.set(1.42, -0.85, 0); dl.add(knob);
    const KS = 1.5;
    { const rose = P.cylinder(0.16, 0.04, M.knob); rose.rotation.x = Math.PI / 2; rose.position.z = 0.02; knob.add(rose);
      const neck = P.cylinder(0.05, 0.2, M.knob); neck.rotation.x = Math.PI / 2; neck.position.z = 0.12; knob.add(neck);
      const ball = P.sphere(0.16, M.knob); ball.scale.set(1, 1, 0.7); ball.position.z = 0.3; knob.add(ball); noShadow(knob); }

    // ================================================================== ANNOTATIONS
    const glowMesh = (geo, parent = scene, order = 10) => { const o = new THREE.Mesh(geo, mat.glow()); o.renderOrder = order; parent.add(o); return o; };
    // the latch ring, round the bolt where it crosses the gap (green when free, red when it holds)
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 56).rotateY(Math.PI / 2);
    const ring = glowMesh(ringGeo(0.2, 0.014), dl, 10), ringCore = glowMesh(ringGeo(0.2, 0.005), dl, 11);
    ring.position.set(1.84, BOLT.y, BOLT.z - 0.05); ringCore.position.copy(ring.position);
    // arrows
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPush = arrowMat(C.accent);
    const pushArrow = P.arrow(mPush, { shaft: 0.03, head: 0.085, headLength: 0.18 }); pushArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(pushArrow);
    const mArmA = arrowMat(C.hot);
    const armArrows = [0, 1].map(() => { const a = P.arrow(mArmA, { shaft: 0.02, head: 0.06, headLength: 0.12 }); a.traverse((o) => { o.renderOrder = 12; }); scene.add(a); return a; });
    // the twist arrow round the knob
    const mTwist = arrowMat(C.stop);
    const twistArc = new THREE.Group(); knob.add(twistArc); twistArc.position.z = 0.3;
    { const arc = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.022, 10, 60, Math.PI * 1.4), mTwist); twistArc.add(arc);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.14, 20), mTwist);
      const ang = Math.PI * 1.4; head.position.set(0.3 * Math.cos(ang), 0.3 * Math.sin(ang), 0); head.rotation.z = ang; twistArc.add(head);
      twistArc.traverse((o) => { o.renderOrder = 12; }); }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['EVEN THE'], [['FAR', 'accent'], ' END?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 110, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 110 });
    const wp = (o, x = 0, y = 0, z = 0) => () => o.localToWorld(V3(x, y, z));
    overlay.label({ text: 'Latch', color: C.accent, anchor: wp(dl, 1.9, BOLT.y + 0.05, BOLT.z), at: [640, 470], from: tLatchP - 0.05, to: T.problem - 0.1 });
    overlay.label({ text: 'Bar', color: C.cold, anchor: wp(barMesh, -0.6, BAR.r * 0.6, 0), at: [170, 1120], from: tBarA - 0.05, to: T.level - 0.1 });
    overlay.label({ text: 'Arms', color: C.hot, anchor: wp(armDummy, XD, -0.25, 0), at: [170, 520], from: tArmsA - 0.05, to: T.level - 0.1 });
    overlay.label({ text: 'Latch', color: C.accent, anchor: wp(bolt, 1.95, BOLT.y + 0.06, BOLT.z - 0.05), at: [560, 420], from: tLatchU - 0.05, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_HOOK = { center: [0.05, 0.25, 0.25], width: 4.7, az: -26, el: 22 };
    const B_PART = { center: [0.1, 0.2, 0.2], width: 4.5, az: -4, el: 62 };
    const B_PROB = { center: [-0.05, 0.15, 0.2], width: 4.2, az: 4, el: 66 };
    const A_ARMS = { center: [-0.4, 0.15, 0.25], width: 3.4, az: -64, el: 12 };
    const B_LEV = { center: [0.0, 0.2, 0.2], width: 4.4, az: 6, el: 64 };
    const A_PULL = { center: [1.35, 0.42, 0.25], width: 2.45, az: -22, el: 16 };
    const A_PAY = { center: [0.3, 0.4, -0.6], width: 5.6, az: 16, el: 24 };
    const A_TW = { center: [0.75, -0.35, 0.25], width: 3.3, az: -24, el: 16 };
    const shots = [
      [0, A_HOOK],
      [T.part - 0.2, { ...A_HOOK, az: -21, width: 4.5 }, 'linear'],
      ...whipOut(T.part, { ...A_HOOK, az: -21, width: 4.5 }, 40),
      ...whipIn(T.part, B_PART, -45),
      [tFar - 0.2, { ...B_PART, width: 4.3, az: -2 }, 'inOut'],
      [tLatchP + 0.2, { ...B_PART, width: 4.0, center: [0.4, 0.2, 0.2], az: 0 }, 'inOut'],
      [T.problem, { ...B_PROB, az: 2 }, 'inOut'],
      [tStays, { ...B_PROB, width: 3.8, center: [0.25, 0.2, 0.2], az: 6 }, 'inOut'],
      [T.arms - 0.2, { ...B_PROB, width: 3.75, center: [0.25, 0.2, 0.2], az: 8 }, 'linear'],
      ...whipOut(T.arms, { ...B_PROB, width: 3.75, center: [0.25, 0.2, 0.2], az: 8 }, -40),
      ...whipIn(T.arms, A_ARMS, 45),
      [tArmsA + 0.3, { ...A_ARMS, az: -70, width: 3.1 }, 'inOut'],
      [tRopes, { ...A_ARMS, az: -74, width: 2.9, center: [-0.5, 0.1, 0.25] }, 'inOut'],
      [T.level - 0.2, { ...A_ARMS, az: -75, width: 2.85, center: [-0.5, 0.1, 0.25] }, 'linear'],
      ...whipOut(T.level, { ...A_ARMS, az: -75, width: 2.85, center: [-0.5, 0.1, 0.25] }, 40),
      ...whipIn(T.level, B_LEV, -45),
      [tTog + 0.3, { ...B_LEV, az: 2, width: 4.2 }, 'inOut'],
      [T.pull - 0.2, { ...B_LEV, az: 0, width: 4.1 }, 'linear'],
      ...whipOut(T.pull, { ...B_LEV, az: 0, width: 4.1 }, -40),
      ...whipIn(T.pull, A_PULL, 45),
      [tLatchU, { ...A_PULL, az: -16, width: 2.3, center: [1.45, 0.5, 0.25] }, 'inOut'],
      [T.payoff - 0.2, { ...A_PULL, az: -14, width: 2.25, center: [1.47, 0.52, 0.25] }, 'linear'],
      ...whipOut(T.payoff, { ...A_PULL, az: -14, width: 2.25, center: [1.47, 0.52, 0.25] }, 40),
      ...whipIn(T.payoff, A_PAY, -45),
      [T.twist - 0.2, { ...A_PAY, az: 20, width: 5.4 }, 'linear'],
      ...whipOut(T.twist, { ...A_PAY, az: 20, width: 5.4 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tThis, { ...A_TW, az: -20, width: 3.5, center: [0.5, -0.2, 0.25] }, 'inOut'],
      [T.loop - 0.16, { ...A_TW, az: -24, width: 4.2, center: [0.4, 0.0, 0.0] }, 'inOut'],
      ...whipOut(T.loop, { ...A_TW, az: -24, width: 4.2, center: [0.4, 0.0, 0.0] }, 40, 0.16),
      ...whipIn(T.loop, { ...A_HOOK, az: -32, width: 4.9 }, -45),
      [T.end, A_HOOK, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ the push arrow: which push, where, what colour
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0), ORA = col(C.hot).multiplyScalar(2.0);
    const pushOf = (t) => {
      // { x along the bar, opacity, colour, length }
      if (t < T.part) return { x: -1.3, a: 1 - ramp(t, 2.0, 2.5, 'inOut'), c: YEL, g: ramp(t + 0.45, 0, 0.8, 'outCubic') };
      if (t < T.problem) {
        if (t < tAny - 0.06) return { x: 0.1, a: window01(t, tSlam - 0.3, tAny - 0.06, 0.12, 0.1), c: YEL, g: ramp(t, tSlam - 0.3, tSlam, 'outCubic') };
        if (t < tFar - 0.3) return { x: 0.95, a: window01(t, tAny - 0.06, tAny + 1.0, 0.1, 0.2), c: YEL, g: ramp(t, tAny - 0.06, tAny + 0.15, 'outCubic') };
        return { x: -1.32, a: window01(t, tFar - 0.3, T.problem - 0.2, 0.12, 0.2), c: YEL, g: ramp(t, tFar - 0.3, tFar, 'outCubic') };
      }
      if (t < T.arms) return { x: -1.32, a: window01(t, tTip - 0.4, T.arms - 0.05, 0.12, 0.15), c: t > tStays - 0.1 ? RED : YEL, g: ramp(t, tTip - 0.4, tTip, 'outCubic') };
      if (t < T.level) return { x: 0, a: 0, c: YEL, g: 0 };
      if (t < T.pull) return { x: -0.9, a: window01(t, tAnyL - 0.2, T.pull - 0.05, 0.12, 0.15), c: YEL, g: ramp(t, tAnyL - 0.2, tAnyL + 0.2, 'outCubic') };
      if (t < T.payoff) return { x: 0.88, a: window01(t, T.pull + 0.05, T.payoff - 0.05, 0.15, 0.15), c: t > tFrame ? GREEN : YEL, g: ramp(t, T.pull + 0.05, tSwinging + 0.4, 'outCubic') };
      if (t < T.twist) return { x: 0, a: 0, c: YEL, g: 0 };
      if (t < T.loop) return { x: -0.35, a: window01(t, tShove - 0.4, T.loop - 0.05, 0.1, 0.2), c: GREEN, g: ramp(t, tShove - 0.4, tShove, 'outCubic'), len: 1.3, big: true };
      return { x: -1.3, a: ramp(t, T.end - 0.45, T.end - 0.3, 'linear'), c: YEL, g: ramp(t - (T.end - 0.45), 0, 0.8, 'outCubic') };
    };

    // ------------------------------------------------------------------ per-frame
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const tmp = new THREE.Vector3();

    function update(t) {
      const u = pushU(t), a = armAngle(u), yaw = tipYaw(t);
      // in the what-if the bar tips about the active arm: the arms (and the latch) do not move
      const aEff = yaw !== 0 ? A0 : a;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tStays + 0.05, 0.03, 0.4) + shake(t, tTwist + 0.1, 0.02, 0.32);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.4, sh.width * 0.85), [3.0, 8.0, 6.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const skinA = t < 2 ? 0.92 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.92 * ramp(t, T.loop + 0.7, T.end, 'inOut');
      setOpacity(M.caseSkin, skinA); M.caseSkin.depthWrite = false;

      // door
      door.rotation.y = doorAng(t);

      // arms + bar
      swing.rotation.x = -aEff;
      barYaw.rotation.y = yaw;
      const dOn = dummyOn(t);
      armDummy.visible = dOn > 0.5;
      dummyGhost.visible = dOn < 0.98 && t >= T.problem && t < T.arms;
      M.armGhost.uniforms.uOpacity.value = 0.1 * (1 - dOn); M.armGhost.uniforms.uRim.value = 0.6 * (1 - dOn) * (1 - ramp(t, tTip, tTip + 0.6, 'linear') * 0.5);

      // lever and latch bolt, from the arm angle
      const beta = leverOf(aEff);
      lever.rotation.z = beta;
      const back = boltBack(aEff);
      bolt.position.x = -back;

      // knob
      const ka = t >= T.twist && t < T.loop ? Math.min(ramp(t, tKnob - 0.15, tKnob + 0.25, 'outBack'), 1 - ramp(t, tThis - 0.05, tThis + 0.3, 'inOut')) : 0;
      knob.visible = ka > 0.01; knob.scale.setScalar(Math.max(0.01, ka) * KS);
      knob.rotation.z = t >= T.twist ? -1.1 * ramp(t, tTwist - 0.15, tTwist + 0.45, 'inOut') * Math.sin(Math.PI * ramp(t, tTwist - 0.15, tThis, 'linear')) : 0;
      M.knob.uniforms.uOpacity.value = 0.16 + 0.12 * pulse(t, tHand + 0.1, 0.45);
      const ta = t >= T.twist && t < T.loop ? window01(t, tTwist - 0.15, tThis + 0.1, 0.15, 0.25) : 0;
      mTwist.opacity = 0.95 * ta; twistArc.visible = ta > 0.01; twistArc.rotation.z = -0.9 * ramp(t, tTwist - 0.15, tThis, 'linear');

      // --- annotations
      // the latch ring: green when the bolt is clear of the strike, red when it holds (problem), white core on red
      let ra = 0, rc = GREEN, core = 0;
      const free = back > FULL * 0.92;
      if (t < T.part) ra = window01(t, 0.8, 2.3, 0.12, 0.25) * (free ? 1 : 0);
      else if (t < T.problem) ra = free ? window01(t, tFar + 0.25, T.problem - 0.2, 0.12, 0.2) : 0;
      else if (t < T.arms) { ra = window01(t, tLatchQ - 0.08, T.arms - 0.05, 0.12, 0.15); rc = RED; core = ra; }
      else if (t >= T.pull && t < T.payoff) ra = window01(t, tFrame - 0.1, T.payoff - 0.05, 0.12, 0.15) * (free ? 1 : 0);
      else if (t >= T.payoff && t < T.twist) ra = window01(t, T.payoff, tFlies + 0.4, 0.1, 0.3);
      show(ring, 0.9 * ra); show(ringCore, 0.85 * core);
      ring.material.color.copy(rc).multiplyScalar(1 + 0.6 * pulse(t, tStays + 0.05, 0.4) + 0.4 * pulse(t, tFrame + 0.1, 0.4));
      ringCore.material.color.copy(WHITE);
      // the level line along the bar
      const la = t >= T.level && t < T.pull ? window01(t, tLevel - 0.25, T.pull - 0.05, 0.15, 0.15) : 0;
      show(levelLine, 0.9 * la); levelLine.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tLevel + 0.1, 0.4));
      // the push arrow, on the bar at x, pointing into the door
      const pa = pushOf(t);
      mPush.opacity = 0.95 * pa.a; mPush.color.copy(pa.c);
      if (pa.a > 0.01) {
        barMesh.updateWorldMatrix(true, false);
        const hit = barMesh.localToWorld(V3(pa.x, 0, BAR.r + 0.04));
        const n = barMesh.localToWorld(V3(pa.x, 0, 1)).sub(barMesh.localToWorld(V3(pa.x, 0, 0))).normalize();
        const from = hit.clone().addScaledVector(n, pa.len || 0.8);
        pushArrow.scale.setScalar(1);
        pushArrow.setFromTo(from, hit, pa.g);
        if (pa.big) { pushArrow.scale.set(1.8, 1, 1.8); }
      } else pushArrow.visible = false;
      // the two orange arrows on the arms ("both arms swing in together")
      const aa = t >= T.level && t < T.pull ? window01(t, tBoth - 0.1, tLevel - 0.2, 0.15, 0.2) : 0;
      mArmA.opacity = 0.95 * aa;
      swing.updateWorldMatrix(true, false);
      for (const [i, x] of [XA, XD].entries()) {
        if (aa < 0.01) { armArrows[i].visible = false; continue; }
        const p0 = swing.localToWorld(V3(x, -L + 0.02, 0.22)), p1 = swing.localToWorld(V3(x, -L + 0.02, 0.62));
        armArrows[i].setFromTo(p1, p0, ramp(t, tBoth - 0.1, tBoth + 0.25, 'outCubic'));
      }

      // part glows
      M.bar.emissiveIntensity = 0.08 + 0.7 * pulse(t, tBarA + 0.12, 0.5) + 0.4 * pulse(t, tLevel + 0.1, 0.45);
      M.arm.emissiveIntensity = 0.08 + 0.8 * pulse(t, tArmsA + 0.1, 0.5) + 0.5 * pulse(t, tTog + 0.1, 0.45) + 0.6 * pulse(t, tArmP + 0.1, 0.45);
      M.bolt.emissiveIntensity = 0.35 * (pulse(t, tLatchP + 0.1, 0.5) + pulse(t, tLatchU + 0.1, 0.5) + pulse(t, tLatchQ + 0.1, 0.5));

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    // the latch clicking free / snapping back: found by scanning the same functions
    const latchClicks = (a, b) => {
      let prev = null;
      for (let t = a; t < b; t += 1 / 240) {
        const v = tipYaw(t) !== 0 ? 0 : boltBack(armAngle(pushU(t))) / FULL;
        if (prev !== null && prev < 0.9 && v >= 0.9) SND(t, 'click', -10, { pitch: 1.1 });
        if (prev !== null && prev > 0.15 && v <= 0.15) SND(t, 'tick', -13, { pitch: 0.9 });
        prev = v;
      }
    };
    SND(0.0, 'shimmer', -8);
    SND(0.32, 'thunk', -12, { pitch: 0.9 });
    latchClicks(0, T.end);
    cutWhoosh(T.part);
    SND(tSlam + 0.2, 'thunk', -10, { pitch: 1.0 });
    SND(tAny + 0.28, 'thunk', -11, { pitch: 1.1 });
    SND(tFar + 0.28, 'thunk', -10, { pitch: 0.95 });
    SND(tLatchP + 0.05, 'pop', -12);
    SND(tHeld + 0.05, 'pop', -12, { pitch: 0.8 });
    SND(tTip + 0.35, 'thunk', -11, { pitch: 0.85 });
    SND(tStays + 0.06, 'clunk', -11);
    SND(tStays + 0.1, 'buzz', -15);
    cutWhoosh(T.arms);
    SND(tBarA + 0.08, 'pop', -12, { pitch: 1.1 });
    SND(tArmsA + 0.08, 'pop', -12);
    SND(tSwing - 0.05, 'slide', -17, { dur: 1.2 });
    cutWhoosh(T.level);
    SND(tBoth - 0.1, 'slide', -15, { dur: tTog + 0.3 - tBoth });
    SND(tTog + 0.25, 'thunk', -11);
    SND(tLevel + 0.08, 'tick', -12, { pitch: 1.2 });
    cutWhoosh(T.pull);
    SND(tSwinging + 0.1, 'slide', -15, { dur: tFrame - tSwinging });
    SND(tArmP + 0.08, 'pop', -13);
    cutWhoosh(T.payoff);
    SND(tFlies - 0.05, 'whoosh', -12, { dur: 0.9 });
    SND(tOpen + 0.3, 'shimmer', -12, { pitch: 1.2 });
    cutWhoosh(T.twist);
    SND(tKnob, 'pop', -12, { pitch: 0.9 });
    SND(tTwist - 0.1, 'turn', -13, { dur: 0.7 });
    SND(tTwist + 0.4, 'buzz', -16);
    SND(tShove + 0.22, 'thunk', -9, { pitch: 1.0 });
    SND(tShove + 0.3, 'whoosh', -15, { dur: 0.6 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.1, 'slide', -19, { dur: T.end - T.loop - 0.7 });
    SND(T.end - 0.66, 'clunk', -14, { pitch: 1.1 });
    sounds.sort((p, q) => p.t - q.t);

    return { update, sounds };
  },
};
