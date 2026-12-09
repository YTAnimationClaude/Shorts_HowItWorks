// Episode 013 — the parking pawl: what P in an automatic car really does.
// One model of the end of an automatic gearbox, seen through its glass front cover: the output shaft (along z) carries
// the parking gear (blue, ten square teeth), and behind the gearbox the same shaft turns a wheel. Above the gear hangs
// the parking pawl (orange): a bar pivoted at its right end, with one tooth underneath. Over the pawl's left end a
// wedge slides along the underside of a fixed support plate; the wedge is pushed by the shift rod through a coil
// spring (teal). Shifting into Park drives the rod in: the wedge forces the pawl down, its tooth drops into a gap
// between two of the gear's teeth, and the gear (so the wheel) cannot turn. If the pawl lands on a tooth instead,
// the wedge stops and the spring is squeezed; when the car rolls a little the gap comes round and the spring snaps
// the pawl in.
// The pawl's angle is always computed: the wedge sets how far down it is pushed, the gear's teeth limit how far it
// can go, and the wedge stops (spring squeezed) when the teeth hold the pawl up. The gear stops exactly where a
// tooth flank meets the pawl's tooth. So the parts never disagree.
// Sets: A (front three-quarter through the glass cover), B (from the right, with the wheel behind the gearbox),
// C (close on the pawl, the wedge and the spring).
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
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
      part: cue('part'), problem: cue('problem'), pawl: cue('pawl'), drop: cue('drop'), payoff: cue('payoff'),
      twist: cue('twist'), snap: cue('snap'), clunk: cue('clunk'), loop: cue('loop'), end: duration,
    };
    const tBrakeH = cue('hook:brake');
    const tToothed = cue('part:toothed');
    const tWheels = cue('part:wheels');
    const tNeutral = cue('problem:neutral');
    const tRollsF = cue('problem:rolls');
    const tFreely = cue('problem:freely');
    const tPush = cue('pawl:push');
    const tFinger = cue('pawl:finger');
    const tPawlW = cue('pawl:pawl');
    const tDrops = cue('drop:drops');
    const tGap = cue('drop:gap');
    const tTeethD = cue('drop:teeth');
    const tTrapped = cue('payoff:trapped');
    const tRollP = cue('payoff:roll');
    const tPawlT = cue('twist:pawl');
    const tHits = cue('twist:hits');
    const tToothT = cue('twist:tooth');
    const tSpring = cue('twist:spring');
    const tPressing = cue('twist:pressing');
    const tRollsS = cue('snap:rolls');
    const tSnaps = cue('snap:snaps');
    const tClunk = cue('clunk:clunk');
    const tShiftL = cue('loop:shift');

    // ------------------------------------------------------------------ geometry (scene units)
    const NT = 10, PITCH = (2 * Math.PI) / NT;
    const RT = 0.6, RR = 0.46;                    // gear tip / root radius; gear centre at the origin
    const GZ = 0.11;                              // half thickness of the gear and the pawl
    // gear outline as a polar function (gear-local angle): rise, flat top, fall, then the gap
    const U1 = 0.07, U2 = 0.43, U3 = 0.5;
    const rProfile = (a) => {
      const u = (((a / PITCH) % 1) + 1) % 1;
      if (u < U1) return RR + (RT - RR) * (u / U1);
      if (u < U2) return RT;
      if (u < U3) return RT - (RT - RR) * ((u - U2) / (U3 - U2));
      return RR;
    };
    const gearOutline = (dr = 0) => {
      const pts = [];
      const us = [0, U1, 0.13, 0.19, 0.25, 0.31, 0.37, U2, U3, 0.6, 0.7, 0.8, 0.9];
      for (let i = 0; i < NT; i++) for (const u of us) { const a = (i + u) * PITCH; const r = rProfile(a + 1e-6) + dr; pts.push([Math.cos(a) * r, Math.sin(a) * r]); }
      return pts;
    };

    // the pawl, in its own frame (origin at the pivot, unrotated)
    const PV = [0.85, 0.88];
    const PAWL = [[-1.35, -0.07], [-0.905, -0.07], [-0.885, -0.23], [-0.815, -0.23], [-0.795, -0.07], [0.0, -0.07], [0.0, 0.07], [-1.35, 0.07]];
    const BUMP = [-1.2, 0.07], RBUMP = 0.05;       // the round heel the wedge presses on
    const rot = ([x, y], th) => [x * Math.cos(th) - y * Math.sin(th), x * Math.sin(th) + y * Math.cos(th)];
    const toWorld = (p, th) => { const [x, y] = rot(p, th); return [PV[0] + x, PV[1] + y]; };   // th > 0 = tooth end down
    // sample points on the pawl's tooth (bottom edge and the lower part of both sides)
    const TOOTH_PTS = [];
    for (let i = 0; i <= 4; i++) TOOTH_PTS.push([lerp(-0.885, -0.815, i / 4), -0.23]);
    for (let i = 1; i <= 4; i++) { const u = 0.35 + 0.65 * (i / 4); TOOTH_PTS.push([lerp(-0.905, -0.885, u), lerp(-0.07, -0.23, u)], [lerp(-0.795, -0.815, u), lerp(-0.07, -0.23, u)]); }
    const MARGIN = 0.012;
    const collide = (phi, th) => {
      for (const p of TOOTH_PTS) {
        const [x, y] = toWorld(p, th);
        const rho = Math.hypot(x, y);
        if (rho < RT + MARGIN && rho < rProfile(Math.atan2(y, x) - phi) + MARGIN) return true;
      }
      return false;
    };
    const toothBottomY = (th) => toWorld([-0.85, -0.23], th)[1];
    const solveTh = (f) => { let a = 0, b = 0.5; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; (f(m) ? (b = m) : (a = m)); } return (a + b) / 2; };
    const TH_FULL = solveTh((th) => toothBottomY(th) < RR + 0.025);     // fully in: just clear of the root
    const TH_TIP = solveTh((th) => toothBottomY(th) < RT + MARGIN + 0.004); // resting on a tooth's top
    const TH_NEAR = solveTh((th) => toothBottomY(th) < RT + 0.03);      // just above the teeth
    const TH_ENG = solveTh((th) => toothBottomY(th) < RT - 0.05);       // deep enough to hold the gear
    // how far down the teeth let the pawl go, for a gear angle phi
    const allowedTh = (phi) => {
      if (!collide(phi, TH_FULL)) return TH_FULL;
      let a = 0, b = TH_FULL;
      for (let i = 0; i < 24; i++) { const m = (a + b) / 2; (collide(phi, m) ? (b = m) : (a = m)); }
      return a;
    };
    // angle of the pawl's tooth (gear-centred) when fully in: the gear angle that centres a gap / a tooth under it
    const TB = toWorld([-0.85, -0.23], TH_FULL);
    const ALPHA_T = Math.atan2(TB[1], TB[0]);
    const PHI_GAP = ALPHA_T - 0.75 * PITCH;       // gap centre (u = 0.75) under the pawl's tooth
    const PHI_TOP = ALPHA_T - 0.25 * PITCH;       // tooth centre (u = 0.25) under it

    // the wedge (in the frame of its tip, x = tip) and the support plate above it
    const YS = 1.07, YT = 1.01, TP = 0.3, WL = 0.6, S0 = 0.36;
    const bumpAt = (th) => toWorld(BUMP, th);
    const YF = bumpAt(TH_FULL)[1] + RBUMP;        // flat underside: pushes the pawl exactly fully in
    const YR = (YS + YF) / 2;                     // rod and spring axis
    const segDist = (px, py, ax, ay, bx, by) => {
      const dx = bx - ax, dy = by - ay, u = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy));
      return Math.hypot(px - ax - u * dx, py - ay - u * dy);
    };
    const hitsWedge = (w, th) => {
      const [cx, cy] = bumpAt(th);
      if (cx - RBUMP > w || cx + RBUMP < w - WL) return false;
      const d = Math.min(segDist(cx, cy, w - WL, YF, w - TP, YF), segDist(cx, cy, w - TP, YF, w, YT), segDist(cx, cy, w, YT, w, YS));
      if (d < RBUMP) return true;
      // centre inside the wedge?
      if (cx > w || cx < w - WL) return false;
      const lower = cx < w - TP ? YF : lerp(YF, YT, (cx - (w - TP)) / TP);
      return cy > lower;
    };
    const camTh = (w) => {
      if (!hitsWedge(w, 0)) return 0;
      let a = 0, b = TH_FULL + 0.02;
      for (let i = 0; i < 24; i++) { const m = (a + b) / 2; (hitsWedge(w, m) ? (a = m) : (b = m)); }
      return b;
    };
    const W_OUT = -0.5, W_IN = 0.0;               // wedge tip, rod out / rod in
    const R_OUT = W_OUT - WL - S0, R_IN = W_IN - WL - S0;   // rod end (where the spring sits)
    const wedgeFor = (th) => { let a = W_OUT, b = W_IN + 0.05; for (let i = 0; i < 24; i++) { const m = (a + b) / 2; (camTh(m) <= th + 1e-4 ? (a = m) : (b = m)); } return a; };
    const W_NEAR = wedgeFor(TH_NEAR);
    const R_NEAR = W_NEAR - WL - S0;

    // the whole state for a rod position and a gear angle
    const stateOf = (r, phi) => {
      const wFree = r + S0 + WL;
      const thA = allowedTh(phi), thC = camTh(wFree);
      if (thC <= thA + 1e-5) return { th: thC, w: wFree, blocked: false };
      return { th: thA, w: wedgeFor(thA), blocked: true };
    };

    // ------------------------------------------------------------------ motions (pure functions of t)
    // rampInt: integral of a 0→1 linear ramp (a speed change keeps the angle continuous)
    const rampInt = (t, a, b) => (t <= a ? 0 : t < b ? (t - a) ** 2 / (2 * (b - a)) : (b - a) / 2 + (t - b));
    // a phase where the gear turns (phi decreasing) while the rod moves: once the pawl is deep enough, the gear
    // stops where its tooth flank meets the pawl's tooth (found by scanning the same functions)
    const lockPhase = (phiFree, rodAt, t0, t1) => {
      for (let t = t0; t < t1; t += 1 / 240) {
        const s = stateOf(rodAt(t), phiFree(t));
        if (s.th >= TH_ENG) {
          let phi = phiFree(t);
          if (collide(phi, TH_FULL)) return { tE: t, stop: phi };
          while (!collide(phi - 0.0005, TH_FULL) && phi > phiFree(t) - PITCH) phi -= 0.0005;
          return { tE: t, stop: phi };
        }
      }
      return { tE: Infinity, stop: -Infinity };
    };
    const W1 = 0.42;                               // slow roll at the loop point (rad/s)

    // hook: the rod finishes its stroke on "brake"; the gap is centred under the pawl's tooth at that moment
    const rodHook = (t) => lerp(R_NEAR, R_IN, ramp(t, tBrakeH - 0.22, tBrakeH + 0.12, 'inOut'));
    const PHI_H = PHI_GAP + 0.04 + W1 * tBrakeH;
    const phiFreeHook = (t) => PHI_H - W1 * t;
    const LH = lockPhase(phiFreeHook, rodHook, 0, T.part);
    // part / problem: rod out, the gear and the wheel turn freely
    const W2 = 1.0, W3 = 1.0;
    // pawl + drop: the rod pushes the pawl to just above the teeth ("push"), then in on "drops"
    const rodPD = (t) => t < tDrops - 0.15 ? lerp(R_OUT, R_NEAR, ramp(t, tPush - 0.08, tPawlW + 0.1, 'inOut'))
      : lerp(R_NEAR, R_IN, ramp(t, tDrops - 0.12, tDrops + 0.2, 'inOut'));
    const W4 = 0.4;
    const PHI_PD = PHI_GAP + 0.04 + W4 * (tDrops + 0.02 - T.pawl);
    const phiFreePD = (t) => PHI_PD - W4 * (t - T.pawl);
    const LPD = lockPhase(phiFreePD, rodPD, T.pawl, T.payoff);
    // twist: a tooth is centred under the pawl; the rod pushes, the pawl lands on the tooth, the spring is squeezed
    const rodTw = (t) => t < tHits - 0.12 ? lerp(R_OUT, R_NEAR, ramp(t, T.twist + 0.05, tPawlT + 0.15, 'inOut'))
      : lerp(R_NEAR, R_IN, ramp(t, tHits - 0.1, tPressing + 0.15, 'inOut'));
    const PHI_T = PHI_TOP;
    // snap: the car rolls a little; the gear turns until the next gap comes round and the spring snaps the pawl in
    const DELTA = (() => { let d = 0; while (d < PITCH && stateOf(R_IN, PHI_T - d).th < TH_ENG) d += 0.0005; return d; })();
    const SA = tRollsS - 0.1, SB = tRollsS + 0.35;
    const W5 = DELTA / Math.max(0.2, rampInt(tSnaps + 0.05, SA, SB));
    const phiFreeS = (t) => PHI_T - W5 * rampInt(t, SA, SB);
    const LS = lockPhase(phiFreeS, () => R_IN, T.snap, T.loop);
    // loop: rod out, then pushed to just above the teeth while the gear rolls on into frame 0
    const rodLoop = (t) => lerp(R_OUT, R_NEAR, ramp(t, tShiftL - 0.05, T.end, 'inOut'));
    const phiLoop = (t) => PHI_H - W1 * (t - T.end);

    const rodAt = (t) => {
      if (t < T.part) return rodHook(t);
      if (t < T.pawl) return R_OUT;
      if (t < T.payoff) return rodPD(t);
      if (t < T.twist) return R_IN;
      if (t < T.snap) return rodTw(t);
      if (t < T.loop) return R_IN;
      return rodLoop(t);
    };
    const lockedPhi = (L, free, t) => (t < L.tE ? free(t) : Math.max(free(t), L.stop));
    const jig = (t, t0, amp = 0.006) => amp * Math.sin(60 * (t - t0)) * window01(t, t0, t0 + 0.4, 0.02, 0.25);
    const phiAt = (t) => {
      if (t < T.part) return lockedPhi(LH, phiFreeHook, t);
      if (t < T.problem) return -0.3 - W2 * (t - T.part);
      if (t < T.pawl) return -1.0 - 0.6 * (t - T.problem) - W3 * rampInt(t, tRollsF - 0.1, tFreely);
      if (t < T.payoff) return lockedPhi(LPD, phiFreePD, t);
      if (t < T.twist) return LPD.stop + Math.abs(jig(t, tTrapped + 0.05)) + Math.abs(jig(t, tRollP + 0.15));
      if (t < T.snap) return PHI_T;
      if (t < T.loop) return lockedPhi(LS, phiFreeS, t);
      return phiLoop(t);
    };
    const stateAt = (t) => {
      const r = rodAt(t), phi = phiAt(t);
      return { r, phi, ...stateOf(r, phi) };
    };
    // the moments the pawl lands (computed from the same functions)
    const firstWhen = (a, b, f) => { for (let t = a; t < b; t += 1 / 240) if (f(t)) return t; return null; };
    const tLandT = firstWhen(T.twist, T.snap, (t) => stateAt(t).blocked) ?? tHits;
    const tClk = cue('clunk');

    // ------------------------------------------------------------------ materials
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const M = {
      back: mat.metal('#6f7784', 0.45), bracket: mat.metal('#8f98a6', 0.36), axle: mat.steel(), rod: mat.steel(),
      wedge: mat.metal('#a7afbb', 0.3),
      gear: mat.signal(C.cold, 0.08), pawl: mat.signal(C.hot, 0.08), spring: mat.signal(C.air, 0.1),
      tire: mat.rubber('#1d2129'), tread: mat.rubber('#2a303b'), rim: mat.metal('#9aa3b0', 0.3),
      cover: mat.plastic('#2a2f38', 0.5, { transparent: true }), coverEdge: mat.plastic('#2a2f38', 0.5, { transparent: true }),
    };
    M.tire.emissive = col(C.accent); M.tire.emissiveIntensity = 0;
    const fronts = [M.cover, M.coverEdge];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));

    stage.floor.position.y = -0.78;
    const root = new THREE.Group(); scene.add(root);

    // ================================================================== HOUSING (back plate solid, front glass)
    const HX0 = -1.72, HX1 = 1.2, HY0 = -0.72, HY1 = 1.32, HZ0 = -0.34, HZ1 = 0.32;
    const outline = P.roundRect(HX0, HY0, HX1, HY1, 0.16);
    {
      const bp = P.extrude(outline, 0.04, M.back, { bevel: 0.01 }); bp.position.z = HZ0; root.add(bp);
      // support plate for the wedge, with a web back to the plate
      const spZ0 = HZ0 + 0.04, spZ1 = GZ + 0.02;
      const sp = P.box(1.25, 0.09, spZ1 - spZ0, M.bracket, 0.015); sp.position.set(-0.4, YS + 0.045, (spZ0 + spZ1) / 2); root.add(sp);
      // the pawl's pivot pin
      const pin = P.cylinder(0.04, GZ + 0.06 - (HZ0 + 0.04), M.axle, { segments: 24 }); pin.rotation.x = Math.PI / 2; pin.position.set(PV[0], PV[1], (HZ0 + 0.04 + GZ + 0.06) / 2); root.add(pin);
      // the rod's guide in the left wall
      const guide = P.box(0.16, 0.16, 0.16, M.bracket, 0.02); guide.position.set(HX0 + 0.08, YR, 0); root.add(guide);
    }
    {
      const g = new THREE.ExtrudeGeometry(new THREE.Shape(v2(outline)), { depth: 0.012, bevelEnabled: false, curveSegments: 12 });
      const face = new THREE.Mesh(g, M.cover); face.position.z = HZ1; root.add(face);
      const gf = noShadow(new THREE.Mesh(g, ghost)); gf.position.z = HZ1; root.add(gf);
      const rimG = new THREE.ExtrudeGeometry(new THREE.Shape(v2(outline)), { depth: HZ1 - HZ0 - 0.04, bevelEnabled: false, curveSegments: 12 });
      rimG.translate(0, 0, HZ0 + 0.04);
      const rimShell = noShadow(new THREE.Mesh(rimG, ghost)); root.add(rimShell);
      const rimSolid = new THREE.Mesh(rimG, M.coverEdge); rimSolid.castShadow = false; root.add(rimSolid);
    }

    // ================================================================== SHAFT, GEAR AND WHEEL (turn about z)
    const TZ = -1.5;                               // the wheel's plane
    const spin = new THREE.Group(); root.add(spin);
    {
      const shaft = P.cylinder(0.075, 0.3 - TZ + 0.1, M.axle, { segments: 32 }); shaft.rotation.x = Math.PI / 2; shaft.position.z = (0.3 + TZ) / 2; spin.add(shaft);
      const holes = [0, 1, 2, 3].map((i) => P.circlePts(Math.cos(i * Math.PI / 2 + 0.3) * 0.27, Math.sin(i * Math.PI / 2 + 0.3) * 0.27, 0.075, 28));
      const gear = P.extrude(gearOutline(), 2 * GZ, M.gear, { holes, bevel: 0.006 }); spin.add(gear);
      const hub = P.cylinder(0.14, 2 * GZ + 0.06, M.gear, { segments: 40 }); hub.rotation.x = Math.PI / 2; spin.add(hub);
      // glow band along the teeth
      const band = new THREE.Shape(v2(gearOutline(0.016)));
      band.holes.push(new THREE.Path(v2(gearOutline(-0.008).reverse())));
      const bandMesh = new THREE.Mesh(new THREE.ShapeGeometry(band), mat.glow()); bandMesh.position.z = GZ + 0.02; bandMesh.renderOrder = 9;
      spin.add(bandMesh); spin.userData.band = bandMesh;
      // the wheel
      const tire = P.mesh(new THREE.TorusGeometry(0.56, 0.17, 24, 72), M.tire); tire.position.z = TZ; tire.scale.z = 1.25; spin.add(tire);
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2;
        const blk = P.box(0.07, 0.06, 0.34, M.tread, 0.015); blk.position.set(Math.cos(a) * 0.72, Math.sin(a) * 0.72, TZ); blk.rotation.z = a; spin.add(blk);
      }
      const rimHoles = [0, 1, 2, 3, 4].map((i) => P.circlePts(Math.cos(i * 1.2566) * 0.25, Math.sin(i * 1.2566) * 0.25, 0.08, 24));
      const rim = P.extrude(P.circlePts(0, 0, 0.47, 72, false), 0.06, M.rim, { holes: rimHoles, bevel: 0.01 }); rim.position.z = TZ + 0.1; spin.add(rim);
      const cap = P.cylinder(0.1, 0.12, M.rim, { segments: 32 }); cap.rotation.x = Math.PI / 2; cap.position.z = TZ + 0.14; spin.add(cap);
    }

    // ================================================================== PAWL (pivots about PV)
    const pawl = new THREE.Group(); pawl.position.set(PV[0], PV[1], 0); root.add(pawl);
    {
      const body = P.extrude(PAWL, 2 * GZ - 0.04, M.pawl, { bevel: 0.006 }); pawl.add(body);
      const eye = P.cylinder(0.11, 2 * GZ - 0.02, M.pawl, { segments: 40 }); eye.rotation.x = Math.PI / 2; pawl.add(eye);
      const heel = P.cylinder(RBUMP, 2 * GZ - 0.04, M.pawl, { segments: 32 }); heel.rotation.x = Math.PI / 2; heel.position.set(BUMP[0], BUMP[1], 0); pawl.add(heel);
    }

    // ================================================================== WEDGE, SPRING AND ROD (slide along x)
    const wedge = P.extrude([[0, YT], [0, YS], [-WL, YS], [-WL, YF], [-TP, YF]], 2 * GZ - 0.02, M.wedge, { bevel: 0.006 }); root.add(wedge);
    const spr = P.spring({ radius: 0.075, wire: 0.016, turns: 7, length: S0, material: M.spring }); spr.rotation.z = -Math.PI / 2; spr.position.set(0, YR, 0); root.add(spr);
    const rod = new THREE.Group(); root.add(rod);
    {
      const ROD_L = 0.75;
      const bar = P.cylinder(0.032, ROD_L, M.rod, { segments: 24 }); bar.rotation.z = Math.PI / 2; bar.position.set(-ROD_L / 2, YR, 0); rod.add(bar);
      const collar = P.cylinder(0.09, 0.04, M.rod, { segments: 32 }); collar.rotation.z = Math.PI / 2; collar.position.set(-0.02, YR, 0); rod.add(collar);
      const knob = P.sphere(0.07, M.rod, 24); knob.position.set(-ROD_L, YR, 0); rod.add(knob);
    }

    // ================================================================== ANNOTATIONS
    const glowMat = () => mat.glow();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 12, 48), glowMat()); ring.renderOrder = 11;
    const ringCore = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.005, 12, 48), glowMat()); ringCore.renderOrder = 12;
    root.add(ring, ringCore);
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPush = arrowMat(C.accent);
    const pushArrow = P.arrow(mPush, { shaft: 0.022, head: 0.06, headLength: 0.12 }); pushArrow.traverse((o) => { o.renderOrder = 12; }); root.add(pushArrow);
    // curved arrows: round the gear's hub, and round the wheel
    const curved = (r, tube, headR, headL) => {
      const g = new THREE.Group(); const m = glowMat();
      const len = 250 * DEG, a0 = 100 * DEG;
      const arc = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 64, len), m); arc.rotation.z = a0 - len; arc.renderOrder = 12; g.add(arc);
      const e = a0 - len;
      const head = new THREE.Mesh(new THREE.ConeGeometry(headR, headL, 24), m); head.renderOrder = 12;
      head.position.set(Math.cos(e) * r, Math.sin(e) * r, 0);
      head.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(Math.sin(e), -Math.cos(e), 0));
      g.add(head); g.userData.m = m; return g;
    };
    const gearArrow = curved(0.3, 0.016, 0.05, 0.11); gearArrow.position.set(0, 0, GZ + 0.12); root.add(gearArrow);
    const wheelArrow = curved(0.98, 0.026, 0.08, 0.17); wheelArrow.position.set(0, 0, TZ); root.add(wheelArrow);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT ', ['HOLDS', 'accent']], ['YOUR CAR?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const wp = (x, y, z) => () => root.localToWorld(V3(x, y, z));
    overlay.label({ text: 'Parking gear', color: C.cold, anchor: wp(-0.42, -0.3, GZ + 0.01), at: [260, 1130], from: tToothed, to: T.problem - 0.1 });
    overlay.label({ text: 'Wheel', color: C.accent, anchor: wp(0.0, -0.62, TZ + 0.2), at: [820, 470], from: tWheels, to: T.problem - 0.1 });
    overlay.label({ text: 'Parking pawl', color: C.hot, anchor: () => pawl.localToWorld(V3(-0.5, 0.05, GZ)), at: [700, 470], from: tPawlW, to: T.payoff - 0.1 });
    overlay.label({ text: 'Spring', color: C.air, anchor: () => { const s = stateAt(cue('twist:spring')); return root.localToWorld(V3((s.r + s.w - WL) / 2, YR + 0.08, 0.05)); }, at: [300, 470], from: tSpring, to: T.snap - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.3, 0.32, 0.1], width: 3.9, az: -24, el: 14 };
    const A_HOOK = { center: [-0.12, 0.45, 0.1], width: 2.8, az: -14, el: 10 };
    const B_PART = { center: [0.25, 0.2, -0.65], width: 3.9, az: 56, el: 16 };
    const B_PART2 = { center: [0.15, 0.1, -0.7], width: 3.5, az: 46, el: 14 };
    const A_PROB = { center: [-0.05, 0.25, 0.1], width: 2.7, az: 10, el: 6 };
    const A_PROB2 = { center: [0.0, 0.2, 0.1], width: 2.45, az: 2, el: 4 };
    const C_PAWL = { center: [-0.45, 0.6, 0.15], width: 2.7, az: -12, el: 6 };
    const C_PAWL2 = { center: [-0.2, 0.58, 0.15], width: 2.25, az: -4, el: 4 };
    const C_DROP = { center: [0.05, 0.5, 0.15], width: 1.75, az: 4, el: 3 };
    const B_PAY = { center: [0.2, 0.2, -0.65], width: 3.7, az: 50, el: 15 };
    const B_PAY2 = { center: [0.1, 0.15, -0.7], width: 3.35, az: 42, el: 13 };
    const C_TW = { center: [-0.45, 0.6, 0.15], width: 2.7, az: -10, el: 6 };
    const C_TW2 = { center: [-0.55, 0.7, 0.15], width: 2.1, az: -4, el: 4 };
    const C_SNAP = { center: [0.02, 0.5, 0.15], width: 1.75, az: 6, el: 3 };
    const B_CL = { center: [0.15, 0.25, -0.6], width: 3.5, az: 38, el: 13 };
    const shots = [
      [0, A_OPEN],
      [tBrakeH + 0.2, A_HOOK, 'inOut'],
      [T.part - 0.2, { ...A_HOOK, az: -10 }, 'linear'],
      ...whipOut(T.part, { ...A_HOOK, az: -10 }, 40),
      ...whipIn(T.part, B_PART, -45),
      [tWheels + 0.3, B_PART2, 'inOut'],
      [T.problem - 0.2, { ...B_PART2, az: 42 }, 'linear'],
      ...whipOut(T.problem, { ...B_PART2, az: 42 }, -40),
      ...whipIn(T.problem, A_PROB, 45),
      [tFreely, A_PROB2, 'inOut'],
      [T.pawl - 0.2, { ...A_PROB2, az: -2 }, 'linear'],
      ...whipOut(T.pawl, { ...A_PROB2, az: -2 }, -40),
      ...whipIn(T.pawl, C_PAWL, 45),
      [tPawlW + 0.2, C_PAWL2, 'inOut'],
      [tDrops + 0.1, C_DROP, 'inOut'],
      [T.payoff - 0.2, { ...C_DROP, az: 8 }, 'linear'],
      ...whipOut(T.payoff, { ...C_DROP, az: 8 }, 40),
      ...whipIn(T.payoff, B_PAY, -45),
      [tRollP, B_PAY2, 'inOut'],
      [T.twist - 0.2, { ...B_PAY2, az: 38 }, 'linear'],
      ...whipOut(T.twist, { ...B_PAY2, az: 38 }, -40),
      ...whipIn(T.twist, C_TW, 45),
      [tToothT, { ...C_TW, az: -6 }, 'inOut'],
      [tSpring + 0.2, C_TW2, 'inOut'],
      [T.snap, { ...C_TW2, az: -2 }, 'linear'],
      [tRollsS + 0.3, C_SNAP, 'inOut'],
      [T.clunk - 0.2, { ...C_SNAP, az: 10 }, 'linear'],
      ...whipOut(T.clunk, { ...C_SNAP, az: 10 }, 40),
      ...whipIn(T.clunk, B_CL, -45),
      [T.loop - 0.16, { ...B_CL, az: 32, width: 3.3 }, 'linear'],
      ...whipOut(T.loop, { ...B_CL, az: 32, width: 3.3 }, -40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -14, width: 3.7 }, 45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const tLockH = LH.tE, tLockPD = LPD.tE, tLockS = LS.tE;

    function update(t) {
      const s = stateAt(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tLockH + 0.02, 0.015, 0.3) + shake(t, tLockPD + 0.02, 0.012, 0.3) + shake(t, tTrapped + 0.08, 0.02, 0.32)
        + shake(t, tLandT + 0.01, 0.01, 0.25) + shake(t, tLockS + 0.02, 0.02, 0.32) + shake(t, tClunk + 0.12, 0.025, 0.34);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.2, sh.width * 0.9), [3.0, 7.5, 6.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      for (const m of fronts) { setOpacity(m, frontA); m.depthWrite = false; }

      // parts
      spin.rotation.z = s.phi;
      pawl.rotation.z = s.th;
      wedge.position.x = s.w;
      spr.position.x = s.r;
      spr.setLength(Math.max(0.05, s.w - WL - s.r));
      rod.position.x = s.r;

      // the ring at the pawl's tooth: red when it holds the gear, yellow when it sits on a tooth
      const tip = toWorld([-0.85, -0.23], s.th);
      ring.position.set(tip[0], tip[1] - 0.02, GZ + 0.05); ringCore.position.copy(ring.position);
      let ra = 0, rc = RED;
      if (t < T.part) ra = window01(t, tLockH, T.part, 0.06, 0.1);
      else if (t >= T.pawl && t < T.payoff) ra = window01(t, tLockPD, T.payoff, 0.06, 0.1);
      else if (t >= T.payoff && t < T.twist) ra = window01(t, tTrapped - 0.05, T.twist, 0.06, 0.1);
      else if (t >= T.twist && t < T.snap) { ra = window01(t, tLandT, T.snap + 0.2, 0.06, 0.1); rc = YEL; }
      else if (t >= T.snap && t < T.loop) {
        if (t < tLockS) { ra = 1 - ramp(t, tRollsS, tRollsS + 0.3, 'linear'); rc = YEL; }
        else ra = window01(t, tLockS, T.loop, 0.04, 0.1);
      }
      const bump = 1 + 0.6 * [tLockH, tLockPD, tTrapped, tRollP, tLandT, tLockS, tClunk].reduce((m, tb) => m + pulse(t, tb + 0.05, 0.35), 0);
      show(ring, 0.95 * ra); show(ringCore, rc === RED ? 0.85 * ra : 0);
      ring.material.color.copy(rc).multiplyScalar(bump);
      ringCore.material.color.copy(WHITE);
      ring.scale.setScalar(1 + 0.5 * pulse(t, tClunk + 0.1, 0.45));

      // push arrow on the rod (outside the gearbox): yellow while you shift
      let pa = 0;
      if (t < T.part) pa = window01(t, -1, tBrakeH + 0.35, 0.1, 0.25);
      else if (t >= T.pawl && t < T.payoff) pa = window01(t, tPush - 0.15, tDrops + 0.4, 0.15, 0.25);
      else if (t >= T.twist && t < T.snap) pa = window01(t, T.twist + 0.05, tPressing + 0.3, 0.15, 0.25);
      else if (t >= T.loop) pa = window01(t, tShiftL - 0.15, T.end + 1, 0.15, 0.1);
      mPush.opacity = pa; mPush.color.copy(YEL);
      const push = 0.06 * Math.sin(Math.min(1, Math.max(0, (t % 1)))) * 0;
      pushArrow.setFromTo([HX0 - 0.42 + push, YR + 0.2, 0.0], [HX0 - 0.06 + push, YR + 0.2, 0.0], pa > 0.01 ? 1 : 0);

      // "rolls freely": green curved arrow round the gear's hub
      const ga = t >= T.problem && t < T.pawl ? window01(t, tRollsF - 0.1, T.pawl - 0.05, 0.15, 0.15) : 0;
      gearArrow.visible = ga > 0.01; gearArrow.userData.m.opacity = 0.95 * ga; gearArrow.userData.m.color.copy(GREEN);
      gearArrow.rotation.z = s.phi * 0.5;

      // the wheel's arrow: yellow as it turns with the gear, red when it cannot roll
      let wa = 0, wc = YEL;
      if (t >= T.part && t < T.problem) wa = window01(t, tWheels - 0.1, T.problem - 0.05, 0.15, 0.15);
      else if (t >= T.payoff && t < T.twist) { wa = window01(t, tRollP - 0.35, T.twist - 0.05, 0.15, 0.15); wc = t > tRollP + 0.05 ? RED : YEL; }
      wheelArrow.visible = wa > 0.01; wheelArrow.userData.m.opacity = 0.9 * wa; wheelArrow.userData.m.color.copy(wc);
      wheelArrow.rotation.z = t < T.problem ? s.phi * 0.6 : -0.25 * ramp(t, tRollP - 0.35, tRollP, 'outCubic');

      // teeth glow ("toothed wheel", "between two teeth", "hits a tooth")
      const band = spin.userData.band;
      const ta = Math.max(t >= T.part && t < T.problem ? window01(t, tToothed - 0.05, tWheels, 0.12, 0.2) : 0,
        t >= T.drop && t < T.payoff ? window01(t, tTeethD - 0.1, T.payoff - 0.05, 0.12, 0.2) : 0,
        t >= T.twist && t < T.snap ? window01(t, tToothT - 0.1, tSpring - 0.1, 0.12, 0.2) : 0);
      show(band, 0.7 * ta); band.material.color.copy(YEL).multiplyScalar(0.9 + 0.5 * pulse(t, tToothed + 0.1, 0.4) + 0.5 * pulse(t, tTeethD + 0.1, 0.4));

      // part glows
      M.gear.emissiveIntensity = 0.08 + 0.5 * pulse(t, tToothed + 0.12, 0.5);
      M.pawl.emissiveIntensity = 0.08 + 0.8 * pulse(t, tFinger + 0.12, 0.5) + 0.5 * pulse(t, tPawlW + 0.1, 0.4) + 0.4 * pulse(t, tPawlT + 0.1, 0.4) + 0.5 * pulse(t, tGap + 0.1, 0.4);
      M.spring.emissiveIntensity = 0.1 + 0.9 * window01(t, tSpring, T.snap + 0.3, 0.1, 0.3) * (t >= T.twist && t < T.loop ? 1 : 0) + 0.6 * pulse(t, tPressing + 0.1, 0.4) + 0.6 * pulse(t, tLockS, 0.3);
      M.tire.emissiveIntensity = 0.25 * pulse(t, tWheels + 0.12, 0.5);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'turn', -20, { dur: Math.max(0.3, tBrakeH - 0.3) });
    SND(tBrakeH - 0.22, 'slide', -15, { dur: 0.3 });              // the rod drives the wedge in
    SND(tLockH + 0.02, 'clunk', -10, { pitch: 1.05 });           // the pawl's tooth meets the gear
    cutWhoosh(T.part);
    SND(T.part + 0.1, 'turn', -17, { dur: T.problem - T.part - 0.3 });
    SND(tToothed + 0.08, 'pop', -12);
    SND(tWheels + 0.08, 'pop', -13, { pitch: 1.1 });
    cutWhoosh(T.problem);
    SND(T.problem + 0.1, 'turn', -17, { dur: tRollsF - T.problem });
    SND(tRollsF, 'turn', -14, { dur: T.pawl - tRollsF - 0.2 });
    SND(tFreely + 0.35, 'ding', -14);
    cutWhoosh(T.pawl);
    SND(tPush - 0.08, 'slide', -14, { dur: tPawlW + 0.18 - tPush });
    SND(tPawlW + 0.08, 'pop', -12);
    SND(tDrops - 0.12, 'slide', -16, { dur: 0.3 });
    SND(tLockPD + 0.02, 'click', -9, { pitch: 0.9 });
    SND(tGap + 0.1, 'tick', -14, { pitch: 1.2 });
    cutWhoosh(T.payoff);
    SND(tTrapped + 0.08, 'thunk', -9);
    SND(tRollP + 0.12, 'thunk', -12, { pitch: 1.1 });
    SND(tRollP + 0.16, 'buzz', -15);
    cutWhoosh(T.twist);
    SND(T.twist + 0.05, 'slide', -16, { dur: tPawlT + 0.15 - T.twist });
    SND(tLandT + 0.01, 'tick', -10, { pitch: 0.8 });
    SND(tHits, 'slide', -17, { dur: tPressing + 0.15 - tHits });
    SND(tSpring + 0.08, 'pop', -12);
    SND(SA + 0.05, 'turn', -18, { dur: Math.max(0.3, tLockS - SA) });
    SND(tLockS + 0.01, 'clunk', -8);
    cutWhoosh(T.clunk);
    SND(tClunk + 0.12, 'thunk', -13, { pitch: 0.85 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.2, 'turn', -19, { dur: T.end - T.loop - 0.3 });
    SND(tShiftL - 0.05, 'slide', -17, { dur: 0.5 });

    void tNeutral; void tClk; void TH_TIP;
    return { update, sounds };
  },
};
