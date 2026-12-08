// Episode 012 — the seatbelt retractor's locking ball.
// One model of an emergency-locking retractor, seen with its front cover turned to glass: a steel U-frame (two side
// plates and a back plate), the spool (blue) carrying the wound belt between two flanges, with a ratchet wheel of
// sawtooth teeth on its front end, and under it the vehicle sensor: a steel ball (orange) resting in a shallow cone
// cup (sliced: solid back half, glass front half) with a small lever (teal) lying on top of the ball, pivoted at its
// right end, whose tip sits just under the ratchet's teeth. Paying the belt out turns the spool clockwise.
// When the car brakes, the ball keeps going, rolls up the cup's side, lifts the lever, and the lever's tip catches a
// tooth: the spool stops. On a steep slope the whole retractor tilts, the ball rolls the same way, and it locks too.
// The lever's angle is computed from where the ball sits (the lever lies tangent on the ball), and the spool stops
// exactly where a tooth's steep face meets the tip, so the parts never disagree.
// Sets: A (three-quarter view from the left front), B (end-on, through the glass cover), C (close on the sensor).
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), ball: cue('ball'), roll: cue('roll'), lever: cue('lever'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tFly = cue('hook:fly');
    const tCar = cue('hook:car');
    const tStopH = cue('hook:stop');
    const tRetr = cue('part:retractor');
    const tWinds = cue('part:wraps');
    const tSpoolP = cue('part:spool');
    const tTeethP = cue('part:teeth');
    const tLean = cue('problem:lean');
    const tSpins = cue('problem:spins');
    const tFreely = cue('problem:freely');
    const tSteel = cue('ball:steel');
    const tResting = cue('ball:resting');
    const tCupB = cue('ball:cup');
    const tBrakes = cue('roll:brakes');
    const tKeeps = cue('roll:keeps');
    const tRolls = cue('roll:rolls');
    const tCupR = cue('roll:cup');
    const tLifts = cue('lever:lifts');
    const tLeverW = cue('lever:lever');
    const tTip = cue('lever:tip');
    const tCatches = cue('lever:catches');
    const tTeethL = cue('lever:teeth');
    const tJams = cue('payoff:jams');
    const tLocks = cue('payoff:locks');
    const tSteep = cue('twist:steep');
    const tRolls2 = cue('twist:rolls');
    const tBudge = cue("twist:won't");
    const tBrakeL = cue('loop:brakes');

    // ------------------------------------------------------------------ dimensions (inner-group coordinates)
    const SC = [0, 0.5];                          // spool axis (along z)
    const RT = 0.5, RR = 0.42, NT = 20;           // ratchet tip / root radius, teeth
    const PITCH = (2 * Math.PI) / NT;
    const ROLL = 0.42;                            // radius of the wound belt
    const ZP = 0.31;                              // side plates at z = ±ZP
    const CZ = 0.37;                              // plane of the ratchet wheel and the sensor
    const K = Math.tan(18 * DEG);                 // slope of the cone cup
    const RB = 0.085;                             // ball radius
    const CX = 0.06;                              // cup axis x
    const PV = [0.37, -0.11];                     // lever pivot (on the lever's underside line)
    const BY0 = PV[1] - RB;                       // ball centre at rest (ball top touches the lever)
    const YC = BY0 - RB * Math.sqrt(1 + K * K);   // cone apex
    const RC = 0.22;                              // cup inner radius at the rim
    const PRONG = { x0: -0.55, x1: -0.5, y0: 0.04, y1: 0.11 };   // the lever's tip (local to the pivot)
    const TILT = 22 * DEG;                        // the slope (steeper than the cup's 18°, so the ball rolls)

    // ball position for a displacement d (> 0 = forward, toward -x): it rides up the cone's side
    const ballAt = (d) => [CX - d, YC + K * d + RB * Math.sqrt(1 + K * K)];
    // lever angle (rad, tip up) when it lies tangent on the ball
    const leverAngle = (d) => {
      const [bx, by] = ballAt(d);
      const dx = PV[0] - bx, dy = by - PV[1];
      const R = Math.hypot(dx, dy);
      return Math.atan2(dy, dx) + Math.asin(clamp(RB / R, -1, 1));
    };
    const rotLocal = (x, y, th) => [x * Math.cos(th) + y * Math.sin(th), -x * Math.sin(th) + y * Math.cos(th)];
    const prongTop = (th) => { const [x, y] = rotLocal(PRONG.x1, PRONG.y1, th); return [PV[0] + x, PV[1] + y]; };
    // displacement at which the tip sits 0.065 inside the tip circle's bottom (engaged)
    const TH_LOCK = (() => { let a = 0, b = 0.4; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; (prongTop(m)[1] < 0.065 ? (a = m) : (b = m)); } return (a + b) / 2; })();
    const TH0 = leverAngle(0);
    const DLOCK = (() => { let a = 0, b = 0.2; for (let i = 0; i < 50; i++) { const m = (a + b) / 2; (leverAngle(m) - TH0 < TH_LOCK ? (a = m) : (b = m)); } return (a + b) / 2; })();
    // where the tip meets a tooth's steep face, and the spool angle at which a face sits there
    const CONTACT = prongTop(TH_LOCK);
    const PSI = Math.atan2(CONTACT[1] - SC[1], CONTACT[0] - SC[0]);
    const stopBelow = (phiE) => PSI - PITCH * Math.ceil((PSI - phiE) / PITCH);
    const lockSpin = (t, free, tEng) => (t < tEng ? free(t) : Math.max(free(t), stopBelow(free(tEng))));

    // ------------------------------------------------------------------ states (pure functions of t)
    const W1 = 1.1;                                // slow pay-out at the loop point (rad/s)
    const tEngH = tStopH + 0.12, tEngL = tCatches + 0.05;
    const D1 = 0.45 * DLOCK;
    const ballD = (t) => {
      if (t < T.part) return DLOCK * ramp(t, tCar - 0.05, tEngH, 'inOut');
      if (t < T.roll) return 0;
      if (t < T.lever) return D1 * ramp(t, tRolls - 0.05, tCupR + 0.25, 'inOut');
      if (t < T.twist) return t < T.payoff ? lerp(D1, DLOCK, ramp(t, tLifts - 0.05, tEngL, 'inOut')) : DLOCK;
      if (t < T.loop) return DLOCK * ramp(t, tRolls2 - 0.15, tRolls2 + 0.4, 'inOut');
      return 0;
    };
    const tilt = (t) => (t >= T.twist && t < T.loop ? TILT * ramp(t, tSteep - 0.15, tRolls2 - 0.1, 'inOut') : 0);
    // integral of a linear 0→1 ramp (so a speed change keeps the angle continuous)
    const rampInt = (t, a, b) => (t <= a ? 0 : t < b ? (t - a) ** 2 / (2 * (b - a)) : (b - a) / 2 + (t - b));
    const freeLever = (t) => -0.75 * (t - T.ball);
    const PHI_L = lockSpin(T.payoff - 0.01, freeLever, tEngL);
    const spoolPhi = (t) => {
      if (t < T.part) return lockSpin(t, (u) => -W1 * u, tEngH);
      if (t < T.problem) return 1.5 + tween(t, tWinds - 0.1, tSpoolP + 0.35, 0, 1.7, 'inOut');
      if (t < T.ball) return -1.1 * (t - T.problem) - 1.6 * rampInt(t, tSpins - 0.15, tSpins + 0.35);
      if (t < T.payoff) return lockSpin(t, freeLever, tEngL);
      if (t < T.twist) return PHI_L + 0.004 * Math.sin(70 * (t - tLocks)) * window01(t, tLocks + 0.05, tLocks + 0.4, 0.02, 0.2);
      if (t < T.loop) return PHI_L + 0.004 * Math.sin(70 * (t - tBudge)) * window01(t, tBudge + 0.05, tBudge + 0.4, 0.02, 0.2);
      return -W1 * (t - T.end);
    };
    const lockedAt = (t) => {
      if (t < T.part) return t >= tEngH && spoolPhi(t) > (-W1 * t) + 1e-6 ? 1 : 0;
      if (t >= T.lever && t < T.payoff) return t >= tEngL && spoolPhi(t) > freeLever(t) + 1e-6 ? 1 : 0;
      if (t >= T.payoff && t < T.twist) return 1;
      if (t >= T.twist && t < T.loop) return t > tRolls2 + 0.4 ? 1 : 0;
      return 0;
    };
    // the moments the spool hits the tip (found from the same function)
    const firstLock = (a, b) => { for (let t = a; t < b; t += 1 / 240) if (lockedAt(t)) return t; return null; };
    const tLockH = firstLock(tCar, T.part) ?? tEngH;
    const tLockL = firstLock(T.lever, T.payoff) ?? tEngL;

    // ------------------------------------------------------------------ materials
    const PLATE = '#8f98a6';
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const M = {
      plate: mat.metal(PLATE, 0.36), back: mat.metal('#7d8592', 0.4), axle: mat.steel(),
      spool: mat.signal(C.cold, 0.08), ratchet: mat.signal(C.cold, 0.1), belt: mat.plastic('#3a4150', 0.85), stripe: mat.plastic('#59627a', 0.8),
      ball: mat.signal(C.hot, 0.1), lever: mat.signal(C.air, 0.08),
      cup: mat.plastic('#2c323d', 0.55), cupCut: mat.cut('#5b6473'), mount: mat.plastic('#262b34', 0.6),
      cover: mat.plastic('#2a2f38', 0.5, { transparent: true }), coverEdge: mat.plastic('#2a2f38', 0.5, { transparent: true }),
    };
    M.cup.emissive = col(C.accent); M.cup.emissiveIntensity = 0;
    const fronts = [M.cover, M.coverEdge];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));

    stage.floor.position.y = -0.43;

    // rig: pivots about the frame's bottom-left corner for the slope; inner holds the whole retractor
    const rig = new THREE.Group(); rig.position.set(-0.56, -0.4, 0); scene.add(rig);
    const inner = new THREE.Group(); inner.position.set(0.56, 0.4, 0); rig.add(inner);

    // ================================================================== FRAME
    {
      const outline = P.roundRect(-0.56, -0.02, 0.62, 1.08, 0.1);
      const hole = P.circlePts(SC[0], SC[1], 0.075);
      for (const z of [-ZP, ZP]) {
        const pl = P.extrude(outline, 0.03, M.plate, { holes: [hole], bevel: 0.008 }); pl.position.z = z; inner.add(pl);
      }
      const bp = P.box(0.04, 1.5, 2 * ZP + 0.03, M.back, 0.012); bp.position.set(0.6, 0.33, 0); inner.add(bp);
      // the sensor's mount: a floor under the cup and a web back to the frame
      const fl = P.box(0.78, 0.05, 0.56, M.mount, 0.02); fl.position.set(0.12, YC - 0.075, CZ - 0.05); inner.add(fl);
      const web = P.box(0.78, 0.4, 0.04, M.mount, 0.015); web.position.set(0.12, YC + 0.12, 0.1); inner.add(web);
      const post = P.box(0.05, PV[1] - (YC - 0.05) + 0.02, 0.05, M.back, 0.01); post.position.set(PV[0] + 0.01, (PV[1] + YC - 0.05) / 2, CZ - 0.07); inner.add(post);
      const pin = P.cylinder(0.018, 0.16, M.axle, { segments: 24 }); pin.rotation.x = Math.PI / 2; pin.position.set(PV[0], PV[1] + 0.02, CZ - 0.02); inner.add(pin);
    }

    // ================================================================== SPOOL (turns about z)
    const spool = new THREE.Group(); spool.position.set(SC[0], SC[1], 0); inner.add(spool);
    {
      const axle = P.cylinder(0.06, 0.92, M.axle, { segments: 32 }); axle.rotation.x = Math.PI / 2; axle.position.z = 0.05; spool.add(axle);
      const roll = P.cylinder(ROLL, 0.44, M.belt, { segments: 72 }); roll.rotation.x = Math.PI / 2; spool.add(roll);
      const flHoles = [0, 1, 2, 3, 4].map((i) => P.circlePts(Math.cos(i * 1.2566) * 0.3, Math.sin(i * 1.2566) * 0.3, 0.05, 24));
      for (const z of [-0.245, 0.245]) {
        const f = P.extrude(P.circlePts(0, 0, 0.47, 96, false), 0.025, M.spool, { holes: flHoles, bevel: 0.006 }); f.position.z = z; spool.add(f);
      }
      // ratchet wheel: steep face at angle k·PITCH (leading when the spool turns clockwise), gentle slope behind it
      const saw = (rt, rr) => {
        const pts = [];
        for (let i = 0; i < NT; i++) {
          const a0 = i * PITCH, e = 0.06 * PITCH;
          pts.push([Math.cos(a0) * rr, Math.sin(a0) * rr]);
          for (let j = 0; j <= 6; j++) { const a = a0 + e + (PITCH - e) * (j / 6) * 0.97; const r = rt - (rt - rr) * Math.pow(j / 6, 1.25); pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
        }
        return pts;
      };
      const rHoles = [0, 1, 2, 3].map((i) => P.circlePts(Math.cos(i * Math.PI / 2 + 0.4) * 0.24, Math.sin(i * Math.PI / 2 + 0.4) * 0.24, 0.065, 28));
      const rw = P.extrude(saw(RT, RR), 0.05, M.ratchet, { holes: rHoles, bevel: 0.004 }); rw.position.z = CZ; spool.add(rw);
      const hub = P.cylinder(0.12, 0.1, M.ratchet, { segments: 40 }); hub.rotation.x = Math.PI / 2; hub.position.z = CZ - 0.01; spool.add(hub);
      // glow band along the teeth ("ring of teeth")
      const band = new THREE.Shape(v2(saw(RT + 0.014, RR + 0.01)));
      band.holes.push(new THREE.Path(v2(saw(RT - 0.006, RR - 0.012).reverse())));
      const bandMesh = new THREE.Mesh(new THREE.ShapeGeometry(band), mat.glow()); bandMesh.position.z = CZ + 0.03; bandMesh.renderOrder = 9;
      spool.add(bandMesh); spool.userData.band = bandMesh;
    }

    // ================================================================== BELT (leaves the roll on the left, straight up)
    const BELT = { x: -ROLL - 0.0125, y0: SC[1], y1: 1.98 };
    {
      const strip = P.box(0.025, BELT.y1 - BELT.y0, 0.42, M.belt, 0.006); strip.position.set(BELT.x, (BELT.y0 + BELT.y1) / 2, 0); inner.add(strip);
    }
    const STRIPES = 8, SP = 0.18, SPAN = STRIPES * SP;
    const stripes = [];
    for (let i = 0; i < STRIPES; i++) { const s = P.box(0.034, 0.03, 0.43, M.stripe, 0.006); s.position.x = BELT.x; inner.add(s); stripes.push(s); }

    // ================================================================== SENSOR: cup, ball, lever
    {
      const cupPts = [[0.0001, YC], [RC, YC + RC * K], [RC + 0.03, YC + RC * K], [RC + 0.03, YC - 0.05], [0.0001, YC - 0.05]];
      const lathe = (m, phi0) => P.mesh(new THREE.LatheGeometry(v2([...cupPts, cupPts[0]]), 96, phi0, Math.PI), m);
      const back = lathe(M.cup, Math.PI / 2); back.position.set(CX, 0, CZ); back.material.side = THREE.DoubleSide; inner.add(back);
      const front = noShadow(lathe(ghost, -Math.PI / 2)); front.position.set(CX, 0, CZ); inner.add(front);
      const cutPoly = (s) => new THREE.Shape(v2(cupPts.map(([r, y]) => [CX + s * r, y])));
      const cut = P.mesh(new THREE.ShapeGeometry([cutPoly(1), cutPoly(-1)]), M.cupCut, { cast: false }); cut.position.z = CZ; inner.add(cut);
    }
    const cupRing = new THREE.Mesh(new THREE.TorusGeometry(RC + 0.015, 0.008, 10, 72), mat.glow()); cupRing.rotation.x = Math.PI / 2; cupRing.position.set(CX, YC + RC * K + 0.004, CZ); cupRing.renderOrder = 10; inner.add(cupRing);
    const ball = P.sphere(RB, M.ball, 48); inner.add(ball);
    const lever = new THREE.Group(); inner.add(lever);
    {
      const bar = P.box(0.6, 0.04, 0.07, M.lever, 0.012); bar.position.set(-0.27, 0.02, 0); lever.add(bar);
      const pr = P.box(PRONG.x1 - PRONG.x0, PRONG.y1 - PRONG.y0 + 0.01, 0.07, M.lever, 0.008); pr.position.set((PRONG.x0 + PRONG.x1) / 2, (PRONG.y0 + PRONG.y1) / 2 - 0.005, 0); lever.add(pr);
      const eye = P.cylinder(0.035, 0.075, M.lever, { segments: 32 }); eye.rotation.x = Math.PI / 2; eye.position.set(0, 0.02, 0); lever.add(eye);
    }

    // ================================================================== FRONT COVER (solid at the loop point, glass otherwise)
    {
      const outline = P.roundRect(-0.6, YC - 0.12, 0.66, 1.1, 0.12);
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(v2(outline)), { depth: 0.012, bevelEnabled: false, curveSegments: 12 });
      const face = new THREE.Mesh(g, M.cover); face.position.z = 0.56; inner.add(face);
      const gf = noShadow(new THREE.Mesh(g, ghost)); gf.position.z = 0.56; inner.add(gf);
      // the cover's rim (depth from the plate to the face)
      const rimG = new THREE.ExtrudeGeometry(new THREE.Shape(v2(outline)).clone(), { depth: 0.22, bevelEnabled: false, curveSegments: 12 });
      rimG.translate(0, 0, 0.34);
      const rimShell = noShadow(new THREE.Mesh(rimG, ghost)); inner.add(rimShell);
      const rimSolid = new THREE.Mesh(rimG, M.coverEdge); rimSolid.castShadow = false; inner.add(rimSolid);
    }

    // ================================================================== ANNOTATIONS
    const glowMat = () => mat.glow();
    // lock marker at the tip: red ring with a white core
    const lockRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.011, 12, 48), glowMat()); lockRing.renderOrder = 11;
    const lockCore = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.004, 12, 48), glowMat()); lockCore.renderOrder = 12;
    for (const o of [lockRing, lockCore]) { o.position.set(CONTACT[0], CONTACT[1], CZ + 0.06); inner.add(o); }
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    // the pull on the belt
    const mPull = arrowMat(C.accent);
    const pullArrow = P.arrow(mPull, { shaft: 0.02, head: 0.055, headLength: 0.11 }); pullArrow.traverse((o) => { o.renderOrder = 12; }); inner.add(pullArrow);
    // "the ball keeps going"
    const mGo = arrowMat(C.hot);
    const goArrow = P.arrow(mGo, { shaft: 0.013, head: 0.036, headLength: 0.075 }); goArrow.traverse((o) => { o.renderOrder = 12; }); inner.add(goArrow);
    // "spins freely": a green curved arrow round the hub, clockwise
    const spinArrow = new THREE.Group(); spinArrow.position.set(SC[0], SC[1], CZ + 0.09); inner.add(spinArrow);
    const spinMat = glowMat();
    {
      const r = 0.2, len = 250 * DEG, a0 = 100 * DEG;   // from a0 clockwise by len
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r, 0.014, 10, 64, len), spinMat); arc.rotation.z = a0 - len; arc.renderOrder = 12; spinArrow.add(arc);
      const e = a0 - len;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.1, 24), spinMat); head.renderOrder = 12;
      head.position.set(Math.cos(e) * r, Math.sin(e) * r, 0);
      head.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(Math.sin(e), -Math.cos(e), 0));
      spinArrow.add(head);
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT GRABS'], ['THE ', ['BELT', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const wp = (x, y, z) => () => inner.localToWorld(V3(x, y, z));
    overlay.label({ text: 'Spool', color: C.cold, anchor: wp(0.3, 0.86, CZ + 0.03), at: [800, 420], from: tSpoolP, to: T.problem - 0.1 });
    overlay.label({ text: 'Teeth', color: C.accent, anchor: wp(-0.42, 0.24, CZ + 0.03), at: [250, 1110], from: tTeethP, to: T.problem - 0.1 });
    overlay.label({ text: 'Steel ball', color: C.hot, anchor: () => { const [x, y] = ballAt(ballD(cue('ball'))); return inner.localToWorld(V3(x - 0.03, y + 0.03, CZ + RB * 0.7)); }, at: [300, 470], from: tSteel, to: T.roll - 0.1 });
    overlay.label({ text: 'Lever', color: C.air, anchor: () => lever.localToWorld(V3(-0.2, 0.04, 0.035)), at: [780, 1120], from: tLeverW, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0.0, 0.62, 0.1], width: 2.75, az: -34, el: 16 };
    const A_HOOK = { center: [0.0, 0.42, 0.2], width: 2.3, az: -20, el: 12 };
    const B_PART = { center: [0.0, 0.48, 0.37], width: 2.4, az: 6, el: 6 };
    const B_TEETH = { center: [-0.08, 0.3, 0.37], width: 1.75, az: 10, el: 4 };
    const A_PROB = { center: [-0.12, 0.66, 0.0], width: 2.55, az: -50, el: 14 };
    const A_PROB2 = { center: [-0.05, 0.55, 0.1], width: 2.3, az: -36, el: 10 };
    const C_BALL = { center: [0.08, -0.17, 0.37], width: 1.05, az: 16, el: 12 };
    const C_CUP = { center: [0.05, -0.2, 0.37], width: 0.9, az: 8, el: 20 };
    const C_ROLL = { center: [0.02, -0.16, 0.37], width: 1.0, az: -12, el: 8 };
    const C_LEVER = { center: [0.05, -0.08, 0.37], width: 1.3, az: 6, el: 6 };
    const C_TIP = { center: [-0.1, 0.0, 0.37], width: 0.95, az: 2, el: 4 };
    const B_PAY = { center: [0.0, 0.45, 0.37], width: 2.5, az: -8, el: 8 };
    const B_PAY2 = { center: [-0.05, 0.3, 0.37], width: 2.0, az: -2, el: 6 };
    const A_TW = { center: [0.0, 0.62, 0.15], width: 2.9, az: -24, el: 14 };
    const A_TW2 = { center: [0.0, 0.5, 0.2], width: 2.6, az: -14, el: 12 };
    const shots = [
      [0, A_OPEN],
      [tCar - 0.1, A_HOOK, 'inOut'],
      [T.part - 0.2, { ...A_HOOK, az: -16 }, 'linear'],
      ...whipOut(T.part, { ...A_HOOK, az: -16 }, 40),
      ...whipIn(T.part, B_PART, -45),
      [tSpoolP, { ...B_PART, az: 2, width: 2.3 }, 'inOut'],
      [tTeethP + 0.25, B_TEETH, 'inOut'],
      [T.problem - 0.2, { ...B_TEETH, az: 6 }, 'linear'],
      ...whipOut(T.problem, { ...B_TEETH, az: 6 }, -40),
      ...whipIn(T.problem, A_PROB, 45),
      [tSpins, A_PROB2, 'inOut'],
      [T.ball - 0.2, { ...A_PROB2, az: -32 }, 'linear'],
      ...whipOut(T.ball, { ...A_PROB2, az: -32 }, 40),
      ...whipIn(T.ball, C_BALL, -45),
      [tResting, { ...C_BALL, az: 12 }, 'inOut'],
      [tCupB + 0.2, C_CUP, 'inOut'],
      [T.roll, { ...C_CUP, az: 4 }, 'linear'],
      [tKeeps, C_ROLL, 'inOut'],
      [tCupR + 0.3, { ...C_ROLL, az: -6, width: 1.05 }, 'inOut'],
      [tLifts, { ...C_ROLL, az: -2, width: 1.1 }, 'linear'],
      [tLeverW + 0.3, C_LEVER, 'inOut'],
      [tTip + 0.1, C_TIP, 'inOut'],
      [T.payoff - 0.2, { ...C_TIP, az: 6 }, 'linear'],
      ...whipOut(T.payoff, { ...C_TIP, az: 6 }, -40),
      ...whipIn(T.payoff, B_PAY, 45),
      [tLocks, B_PAY2, 'inOut'],
      [T.twist - 0.2, { ...B_PAY2, az: 2 }, 'linear'],
      ...whipOut(T.twist, { ...B_PAY2, az: 2 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tRolls2, A_TW2, 'inOut'],
      [T.loop - 0.16, { ...A_TW2, az: -10 }, 'linear'],
      ...whipOut(T.loop, { ...A_TW2, az: -10 }, -40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -24, width: 3.0 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const jolts = [tLockH, tLockL, tJams, tBudge];

    function update(t) {
      // the slope (rig tilts about its bottom-left corner)
      const al = tilt(t);
      rig.rotation.z = al;
      rig.updateMatrixWorld(true);

      // camera (follows the tilt, so the retractor stays framed while the slope shows)
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const ref = inner.localToWorld(V3(0, 0.55, 0));
      const k = shake(t, tLockH + 0.02, 0.02, 0.3) + shake(t, tLockL + 0.02, 0.012, 0.3) + shake(t, tJams + 0.05, 0.02, 0.32) + shake(t, tBudge + 0.08, 0.02, 0.32) + shake(t, tBrakes + 0.02, 0.012, 0.25);
      sh.center = [sh.center[0] + (ref.x - 0) * 0.85 + k, sh.center[1] + (ref.y - 0.55) * 0.85 + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.0, sh.width * 0.9), [3.0, 7.5, 6.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      for (const m of fronts) { setOpacity(m, frontA); m.depthWrite = false; }

      // spool and belt
      const phi = spoolPhi(t);
      spool.rotation.z = phi;
      const s = -phi * ROLL;                      // belt paid out
      stripes.forEach((st, i) => {
        const u = ((((i * SP + s) % SPAN) + SPAN) % SPAN);
        st.position.y = BELT.y0 + 0.12 + u;
        const edge = Math.min(u / 0.08, (SPAN - u) / 0.08, 1);
        st.scale.set(1, Math.max(0.02, edge), 1);
      });

      // ball and lever
      const d = ballD(t);
      const [bx, by] = ballAt(d);
      ball.position.set(bx, by, CZ);
      ball.rotation.z = d / RB;
      const th = leverAngle(d) - TH0;
      lever.position.set(PV[0], PV[1], CZ);
      lever.rotation.z = -th;

      // lock marker
      const L = lockedAt(t);
      const lockA = L ? Math.max(window01(t, tLockH, T.part, 0.05, 0.1) * (t < T.part ? 1 : 0), t >= T.lever && t < T.payoff ? window01(t, tLockL, T.payoff, 0.05, 0.1) : 0,
        t >= T.payoff && t < T.twist ? window01(t, tJams - 0.05, T.twist, 0.06, 0.1) : 0, t >= T.twist && t < T.loop ? window01(t, tBudge, T.loop, 0.06, 0.1) : 0) : 0;
      show(lockRing, 0.95 * lockA); show(lockCore, 0.85 * lockA);
      lockRing.material.color.copy(RED).multiplyScalar(1 + 0.6 * jolts.reduce((m, tb) => m + pulse(t, tb + 0.05, 0.35), 0));
      lockCore.material.color.copy(WHITE);

      // pull arrow on the belt: yellow while you pull, green while it spins free, red once locked
      let pa = 0, pc = YEL, pull = 1;
      if (t < T.part) { pa = window01(t, tFly - 0.2, T.part - 0.05, 0.15, 0.2); if (L) pc = RED; }
      else if (t >= T.problem && t < T.ball) { pa = window01(t, tLean - 0.1, T.ball, 0.15, 0.15); pc = t > tSpins - 0.1 ? GREEN : YEL; }
      else if (t >= T.payoff && t < T.twist) { pa = window01(t, tLocks - 0.3, T.twist, 0.12, 0.15); pc = t > tLocks ? RED : YEL; pull = 1 + 0.12 * pulse(t, tLocks + 0.05, 0.3); }
      else if (t >= T.twist && t < T.loop) { pa = window01(t, tBudge - 0.35, T.loop, 0.12, 0.15); pc = t > tBudge + 0.05 ? RED : YEL; pull = 1 + 0.15 * pulse(t, tBudge + 0.08, 0.3); }
      else if (t >= T.loop) { pa = window01(t, T.loop + 0.2, T.end + 1, 0.3, 0.1); }
      mPull.opacity = pa; mPull.color.copy(pc);
      pullArrow.setFromTo([BELT.x - 0.08, 1.12, 0.0], [BELT.x - 0.08, 1.12 + 0.38 * pull, 0.0], pa > 0.01 ? 1 : 0);

      // "the ball keeps going" arrow
      const ga = t >= T.roll && t < T.lever ? window01(t, tKeeps - 0.1, T.lever - 0.1, 0.15, 0.25) : 0;
      mGo.opacity = ga;
      goArrow.setFromTo([bx - RB - 0.02, by, CZ + 0.02], [bx - RB - 0.2, by, CZ + 0.02], ga > 0.01 ? ramp(t, tKeeps - 0.1, tKeeps + 0.25, 'outCubic') : 0);

      // "spins freely"
      const sa = t >= T.problem && t < T.ball ? window01(t, tSpins - 0.1, T.ball - 0.05, 0.15, 0.15) : 0;
      spinArrow.visible = sa > 0.01; spinMat.opacity = 0.95 * sa; spinMat.color.copy(GREEN);
      spinArrow.rotation.z = -0.6 * (t - tSpins);

      // teeth glow ("ring of teeth", "catches the spool's teeth")
      const band = spool.userData.band;
      const ta = Math.max(t >= T.part && t < T.problem ? window01(t, tTeethP - 0.05, T.problem - 0.05, 0.12, 0.2) : 0, t >= T.lever && t < T.payoff ? window01(t, tTeethL - 0.1, T.payoff - 0.05, 0.12, 0.2) : 0);
      show(band, 0.75 * ta); band.material.color.copy(YEL).multiplyScalar(0.9 + 0.5 * pulse(t, tTeethP + 0.1, 0.4) + 0.5 * pulse(t, tTeethL + 0.1, 0.4));

      // cup glow ("a shallow cup")
      const ca = t >= T.ball && t < T.roll ? window01(t, tCupB - 0.05, T.roll - 0.05, 0.12, 0.2) : 0;
      show(cupRing, 0.85 * ca); cupRing.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tCupB + 0.1, 0.4));

      // part glows
      M.ball.emissiveIntensity = 0.1 + 0.8 * pulse(t, tSteel + 0.12, 0.5) + 0.5 * pulse(t, tRolls + 0.2, 0.45) + 0.5 * pulse(t, tRolls2 + 0.2, 0.45);
      M.lever.emissiveIntensity = 0.08 + 0.8 * pulse(t, tLeverW + 0.12, 0.5) + 0.5 * pulse(t, tCatches + 0.1, 0.4);
      M.ratchet.emissiveIntensity = 0.1 + 0.5 * pulse(t, tSpoolP + 0.12, 0.5);
      M.spool.emissiveIntensity = 0.08 + 0.4 * pulse(t, tSpoolP + 0.12, 0.5);
      M.cup.emissiveIntensity = 0.12 * pulse(t, tCupB + 0.12, 0.5);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'turn', -20, { dur: Math.max(0.3, tCar - 0.2) });
    SND(tCar - 0.02, 'slide', -15, { dur: 0.3 });                // the ball rolls
    SND(tLockH + 0.02, 'thunk', -9, { pitch: 1.05 });            // the tip catches
    cutWhoosh(T.part);
    SND(tWinds - 0.05, 'turn', -16, { dur: tSpoolP + 0.35 - tWinds });
    SND(tSpoolP + 0.05, 'pop', -12);
    SND(tTeethP + 0.05, 'tick', -13, { pitch: 1.2 });
    cutWhoosh(T.problem);
    SND(tLean - 0.05, 'turn', -17, { dur: tSpins - tLean });
    SND(tSpins, 'turn', -14, { dur: T.ball - tSpins - 0.1 });
    SND(tFreely + 0.3, 'ding', -14);
    cutWhoosh(T.ball);
    SND(tSteel + 0.05, 'pop', -12, { pitch: 1.1 });
    SND(tCupB + 0.12, 'tick', -14, { pitch: 1.1 });
    SND(tBrakes + 0.02, 'thunk', -16, { pitch: 0.8 });
    SND(tKeeps, 'slide', -17, { dur: 0.35 });
    SND(tRolls - 0.05, 'slide', -14, { dur: tCupR + 0.3 - tRolls });
    SND(tLifts - 0.05, 'slide', -16, { dur: tEngL - tLifts });
    SND(tLeverW + 0.05, 'pop', -12);
    SND(tLockL + 0.02, 'click', -9, { pitch: 1.1 });
    cutWhoosh(T.payoff);
    SND(tJams + 0.06, 'thunk', -9);
    SND(tLocks + 0.1, 'clunk', -10);
    cutWhoosh(T.twist);
    SND(tSteep - 0.1, 'slide', -16, { dur: tRolls2 - tSteep });
    SND(tRolls2 + 0.05, 'slide', -14, { dur: 0.4 });
    SND(tRolls2 + 0.45, 'click', -12, { pitch: 1.0 });
    SND(tBudge + 0.08, 'thunk', -10, { pitch: 1.1 });
    SND(tBudge + 0.12, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(T.loop + 0.2, 'turn', -18, { dur: T.end - T.loop - 0.3 });

    void tRetr; void tBrakeL;
    return { update, sounds };
  },
};
