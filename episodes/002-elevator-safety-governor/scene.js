// Episode 002 — the elevator speed governor and safety gear.
// Three "sets" share the stage and are joined by whip-pans:
//   car   — the car in its shaft, front half glass; the camera rides with the car, so the shaft (rails,
//           brackets, governor) moves past it. Hoist ropes and the governor rope, tie lever on top.
//   gov   — the governor up top, face-on: sheave, two flyweights on springs, trip lever, rope jaw.
//   safe  — one safety gear sliced across: the guide rail's blade between two wedges in tapered pockets.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, invLerp, ease, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const mod = (a, m) => ((a % m) + m) % m;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      gov: cue('gov') - 0.08, fly: cue('fly') - 0.08, trip: cue('trip') - 0.08, wedge: cue('wedge') - 0.08,
      stop: cue('stop') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tSafe = cue('wedge:two') - 0.12;                           // whip to the safety-gear close-up
    const tCables = cue('hook:cables') + 0.05;
    const tSave = cue('hook:save') - 0.05;                           // the governor rope lights up
    const tCraneUp = [cue('gov:spins') - 0.3, cue('gov:called') + 0.05];
    const tCraneDown = [cue('gov:thin') - 0.2, cue('gov:car') + 0.05];
    const tTied = cue('gov:car') + 0.1;
    const tAcc = cue('fly:faster') - 0.05;                           // the car starts to run away
    const tFly = cue('fly:flyweights') - 0.08;
    const tSpring = cue('fly:spring') + 0.05;
    const tTrip = cue('trip:a') + 0.02;                              // a flyweight kicks the trip lever, just after "trip"
    const tClamp = cue('trip:the') - 0.06;                           // the jaw closes on the rope, just after "clamps"
    const tJaw = [cue('trip:jaw') + 0.02, tClamp];
    const tStill = cue('trip:still') + 0.12;
    const tFall = cue('wedge:falling') - 0.05;
    const tStopped = cue('wedge:stopped') - 0.05;
    const tYank = [T.wedge + 0.15, Math.min(cue('wedge:yanks') + 0.2, cue('wedge:two') - 0.17)];        // the tie lever is pulled up (car frame)
    const tWedges = cue('wedge:wedges') - 0.08;
    const tContact = cue('wedge:rails') + 0.12;                       // wedges touch the blade, just after "rails"
    const tFric = cue('stop:friction') + 0.05;
    const tTighter = cue('stop:tighter') - 0.05;
    const tStop = cue('stop.end') - 0.12;                             // the car stops, just after "stops"
    const tThin = cue('twist:thin') - 0.08;
    const tNothing = cue('twist:holding') - 0.05;

    // ------------------------------------------------------------------ car speed (the story's speed)
    // Normal run at v0; runs away from "faster" until the jaw clamps; holds until the wedges bite; then a
    // constant (friction) deceleration to zero. In units of the car set per second.
    const v0 = 0.7, vMax = 1.9;
    const vCar = (t) => {
      if (t >= T.loop || t < tAcc) return v0;
      if (t < tClamp) return lerp(v0, vMax, ease.inQuad(invLerp(tAcc, tClamp, t)));
      if (t < tContact) return vMax;
      return vMax * (1 - invLerp(tContact, tStop, t));
    };
    // distance travelled, analytic for the part before the clamp (the only part the rope and governor see)
    const D = tClamp - tAcc;
    const dist = (t) => {
      const tt = Math.min(t, tClamp);
      if (tt <= tAcc) return v0 * tt;
      const u = (tt - tAcc) / D;
      return v0 * tt + (vMax - v0) * D * u * u * u / 3;
    };

    // ================================================================== CAR SET
    const car = new THREE.Group(); scene.add(car);
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const SKIN = '#8f98a8', CAR_IN = '#59606e';
    const M = {
      skin: withClip(mat.metal(SKIN, 0.36), clipBack),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col(CAR_IN), metalness: 0.5, roughness: 0.55, side: THREE.DoubleSide }), clipBack),
      skinFront: withClip(mat.metal(SKIN, 0.36, { transparent: true }), clipFront),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      frame: mat.darkSteel(),
      rail: mat.metal('#b4bcc8', 0.3),
      bracket: mat.metal('#3b4250', 0.5),
      rope: mat.metal('#c3c9d2', 0.42),
      ropeMark: mat.metal('#4a515e', 0.5),
    };
    // car body: a box of panels. Back half solid, front half glass (+ a solid skin that dissolves in the hook)
    const CW = 1.05, CH = 1.3, CD = 0.85, TH = 0.05;
    const panels = (m) => {
      const g = new THREE.Group();
      const add = (w, h, d, x, y, z) => { const b = P.mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); };
      add(TH, CH * 2, CD * 2, -CW, 0, 0); add(TH, CH * 2, CD * 2, CW, 0, 0);          // side walls
      add(CW * 2, TH, CD * 2, 0, -CH, 0); add(CW * 2, TH, CD * 2, 0, CH, 0);          // floor, ceiling
      add(CW * 2, CH * 2, TH, 0, 0, -CD); add(CW * 2, CH * 2, TH, 0, 0, CD);          // back, front
      return g;
    };
    car.add(panels(M.skin));
    const carFront = panels(M.skinFront); car.add(carFront);
    const carGlass = panels(M.glass); carGlass.traverse((o) => { o.castShadow = false; o.receiveShadow = false; }); car.add(carGlass);
    {
      const backPanel = P.mesh(new THREE.BoxGeometry(CW * 2 - 0.12, CH * 2 - 0.12, 0.02), M.inner); backPanel.position.set(0, 0, -CD + 0.04); car.add(backPanel);
      const rail = P.tube([[-0.8, -0.2, -CD + 0.14], [0, -0.2, -CD + 0.14], [0.8, -0.2, -CD + 0.14]], 0.025, mat.metal('#d9dde3', 0.25)); car.add(rail);
      const lamp = P.mesh(new THREE.BoxGeometry(1.2, 0.03, 0.9), mat.plastic('#eef1f5')); lamp.position.set(0, CH - 0.05, -0.3); car.add(lamp);
    }
    // car frame (sling): stiles, crosshead, safety plank, safety blocks and guide shoes at the rails
    const RX = 1.46;                                  // rail centre line (blade tip at RX - 0.16)
    {
      const add = (w, h, d, x, y, z, m = M.frame) => { const b = P.box(w, h, d, m, 0.02); b.position.set(x, y, z); car.add(b); return b; };
      for (const s of [-1, 1]) {
        add(0.1, 3.4, 0.26, s * 1.15, 0, 0);
        add(0.42, 0.36, 0.5, s * (RX - 0.04), -1.62, 0);   // safety block around the rail blade
        add(0.3, 0.2, 0.36, s * (RX - 0.06), 1.62, 0);     // guide shoe
      }
      add(2.5, 0.2, 0.3, 0, 1.62, 0);                       // crosshead
      add(2.5, 0.2, 0.3, 0, -1.62, 0);                      // safety plank
      add(0.5, 0.08, 0.3, 0, 1.76, 0);                      // rope hitch plate
    }
    // hoist ropes: fixed to the car, so they ride with it (static in this set)
    const hoistX = [-0.18, -0.06, 0.06, 0.18];
    const hoist = hoistX.map((x) => { const c = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 30, 16), M.rope); c.position.set(x, 1.8 + 15, 0); car.add(c); return c; });
    const hoistGlow = hoistX.map((x) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 12), mat.glow()); m.position.set(x, 1.8 + 3, 0.02); m.renderOrder = 10; car.add(m); return m;
    });
    // tie lever on the crosshead: the governor rope is tied to its tip; pulling it up works the safeties
    const LEV_P = V3(-1.18, 1.76, 0.42), LEV_L = 0.6;
    const lever = new THREE.Group(); lever.position.copy(LEV_P); car.add(lever);
    {
      const arm = P.box(LEV_L + 0.08, 0.07, 0.07, mat.metal('#d7a23f', 0.3), 0.015); arm.position.x = -LEV_L / 2; lever.add(arm);
      const hub = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 24), M.frame); hub.rotation.x = Math.PI / 2; lever.add(hub);
    }
    const liftRod = P.mesh(new THREE.CylinderGeometry(0.022, 0.022, 3.3, 12), mat.metal('#d7a23f', 0.3)); car.add(liftRod);
    const leverTip = (t) => {                     // tip of the tie lever in car-set coordinates
      const a = Math.asin(clamp(liftA(t) / LEV_L, 0, 0.9));
      return { a, x: LEV_P.x - LEV_L * Math.cos(a), y: LEV_P.y + LEV_L * Math.sin(a) };
    };
    // shaft: two T-section guide rails with brackets; moves past the car
    const PA = 2.2;                                   // bracket spacing
    const shaft = new THREE.Group(); car.add(shaft);
    for (const s of [-1, 1]) {
      const prof = [[-0.16, -0.055], [0.12, -0.055], [0.12, -0.27], [0.2, -0.27], [0.2, 0.27], [0.12, 0.27], [0.12, 0.055], [-0.16, 0.055]];
      const pts = prof.map(([x, z]) => [s * (RX + x), -z]);
      if (s < 0) pts.reverse();
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([a, b]) => new THREE.Vector2(a, b))), { depth: 44, bevelEnabled: false });
      geo.rotateX(-Math.PI / 2); geo.translate(0, -22, 0);
      shaft.add(P.mesh(geo, M.rail));
      for (let k = -10; k <= 10; k++) {
        const b = P.box(0.34, 0.16, 0.7, M.bracket, 0.02); b.position.set(s * (RX + 0.37), k * PA, 0); shaft.add(b);
      }
    }
    // the governor up top (machine room): sheave on a stand, a floor slab the rope passes through
    const RA = 0.36, GX = -2.12, GZ = 0.42, G0 = 6.0, TIE_Y0 = LEV_P.y;
    const RUN_A = GX + RA, RUN_B = GX - RA;
    const govA = new THREE.Group(); car.add(govA);
    const sheaveA = new THREE.Group(); sheaveA.position.set(GX, 0, GZ); govA.add(sheaveA);
    {
      const holes = [0, 1, 2, 3].map((i) => P.circlePts(Math.cos(i * Math.PI / 2 + 0.6) * 0.2, Math.sin(i * Math.PI / 2 + 0.6) * 0.2, 0.065));
      sheaveA.add(P.extrude(P.circlePts(0, 0, RA - 0.03, 64, false), 0.12, mat.metal('#9aa2b0', 0.3), { holes, bevel: 0.01 }));
      const hub = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.2, 24), M.frame); hub.rotation.x = Math.PI / 2; sheaveA.add(hub);
      const stand = P.box(0.16, 0.62, 0.16, M.frame, 0.02); stand.position.set(GX, -0.34, GZ - 0.12); govA.add(stand);
      const base = P.box(0.6, 0.12, 0.5, M.frame, 0.02); base.position.set(GX, -0.62, GZ - 0.05); govA.add(base);
    }
    // governor rope: run A (car side) from the lever tip up to the sheave, the wrap, run B down to the pit
    const runA = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 12), M.rope); car.add(runA);
    const runB = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 12), M.rope); car.add(runB);
    const wrap = P.mesh(new THREE.TorusGeometry(RA, 0.03, 10, 40, Math.PI), M.rope); car.add(wrap);
    const runAGlowMat = mat.glow();
    const runAGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 12), runAGlowMat); runAGlow.renderOrder = 10; car.add(runAGlow);
    const NMARK = 70, MARK_SP = 0.42;
    const marks = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.034, 0.034, 0.05, 12), M.ropeMark, NMARK); marks.frustumCulled = false; car.add(marks);
    const tieKnot = P.sphere(0.055, mat.metal('#d7a23f', 0.3), 20); car.add(tieKnot);
    // "falling" arrow drawn on the car's glass front
    const fallMat = mat.emissive(C.accent, 2.0); fallMat.transparent = true;
    const fallArrow = P.arrow(fallMat, { shaft: 0.05, head: 0.15, headLength: 0.3 }); fallArrow.renderOrder = 12; car.add(fallArrow);
    // green markers at the safety blocks when the car is held by its safeties
    const holdMat = mat.glow();
    const holdBars = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.02), holdMat); m.position.set(s * (RX - 0.16 - 0.03), -1.62, 0.3); m.renderOrder = 10; car.add(m); return m; });

    // ================================================================== GOVERNOR SET (face-on)
    const gov = new THREE.Group(); scene.add(gov);
    const RB = 0.98, RROPE = RB + 0.045, ZW = 0.17;
    const sheaveB = new THREE.Group(); gov.add(sheaveB);
    const G = {};
    {
      const holes = [0, 1, 2, 3].map((i) => P.circlePts(Math.cos(i * Math.PI / 2 + Math.PI / 4) * 0.6, Math.sin(i * Math.PI / 2 + Math.PI / 4) * 0.6, 0.15));
      sheaveB.add(P.extrude(P.circlePts(0, 0, RB, 96, false), 0.2, mat.metal('#8d95a4', 0.3), { holes, bevel: 0.015 }));
      const rim = P.mesh(new THREE.TorusGeometry(RB - 0.01, 0.035, 12, 96), mat.metal('#a7aebb', 0.28)); rim.position.z = 0.1; sheaveB.add(rim);
      const rim2 = rim.clone(); rim2.position.z = -0.1; sheaveB.add(rim2);
      const hub = P.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.36, 32), M.frame); hub.rotation.x = Math.PI / 2; gov.add(hub);
      // bed plate and posts behind
      const bed = P.box(3.1, 3.5, 0.14, mat.metal('#343b48', 0.55), 0.04); bed.position.set(0.1, -0.45, -0.42); gov.add(bed);
      const post = P.box(0.22, 0.22, 0.5, M.frame, 0.03); post.position.set(0, 0, -0.22); gov.add(post);
    }
    // the rope over the sheave and down both sides
    const ropeCurveB = new THREE.CurvePath();
    ropeCurveB.add(new THREE.LineCurve3(V3(RROPE, -7, 0), V3(RROPE, 0, 0)));
    {
      const arcPts = []; for (let i = 0; i <= 64; i++) { const a = (i / 64) * Math.PI; arcPts.push(V3(Math.cos(a) * RROPE, Math.sin(a) * RROPE, 0)); }
      ropeCurveB.add(new THREE.CatmullRomCurve3(arcPts));
    }
    ropeCurveB.add(new THREE.LineCurve3(V3(-RROPE, 0, 0), V3(-RROPE, -7, 0)));
    const ropeB = P.mesh(new THREE.TubeGeometry(ropeCurveB, 300, 0.045, 12, false), M.rope); gov.add(ropeB);
    const ropeBGlowMat = mat.glow(); ropeBGlowMat.depthTest = true;
    const ropeBGlow = new THREE.Mesh(new THREE.TubeGeometry(ropeCurveB, 300, 0.06, 12, false), ropeBGlowMat); ropeBGlow.renderOrder = 10; gov.add(ropeBGlow);
    const ROPE_LEN_B = ropeCurveB.getLength();
    const NMB = 64, MB_SP = ROPE_LEN_B / NMB;
    const marksB = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.048, 0.048, 0.07, 12), M.ropeMark, NMB); marksB.frustumCulled = false; gov.add(marksB);
    // flyweights: crescents pivoted on the sheave face; they swing out against springs as it spins faster
    const FW_R0 = 0.44, FW_R1 = 0.64, FW_A0 = Math.PI / 2, FW_A1 = Math.PI / 2 - 1.3;   // band radii, pivot end angle, free end angle
    const fwPts = [];
    for (let i = 0; i <= 24; i++) { const a = lerp(FW_A0, FW_A1, i / 24); fwPts.push([Math.cos(a) * FW_R1, Math.sin(a) * FW_R1]); }
    for (let i = 24; i >= 0; i--) { const a = lerp(FW_A0, FW_A1, i / 24); fwPts.push([Math.cos(a) * FW_R0, Math.sin(a) * FW_R0]); }
    const PIV = [0, (FW_R0 + FW_R1) / 2 + 0.0];                                         // pivot on the band, at the pivot end
    const fwLocal = fwPts.map(([x, y]) => [x - PIV[0], y - PIV[1]]);
    const fwMat = mat.signal(C.hot, 0.18);
    const weights = [0, 1].map((k) => {
      const holder = new THREE.Group(); sheaveB.add(holder); holder.rotation.z = k * Math.PI;
      const pv = new THREE.Group(); pv.position.set(PIV[0], PIV[1], ZW); holder.add(pv);
      const w = P.extrude(fwLocal, 0.1, fwMat, { bevel: 0.015 }); pv.add(w);
      const pin = P.mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 20), M.frame); pin.rotation.x = Math.PI / 2; pv.add(pin);
      const spring = P.spring({ radius: 0.035, wire: 0.011, turns: 9, length: 0.3, material: mat.metal('#c9ced6', 0.3) });
      const sh = new THREE.Group(); holder.add(sh); sh.add(spring);
      const post = P.mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.14, 16), M.frame); post.rotation.x = Math.PI / 2; post.position.set(0.52, -0.22, ZW); holder.add(post);
      return { holder, pv, spring, sh };
    });
    // free-end outer corner (weight-local) and how far out it reaches for a swing angle
    const tipLocal = [Math.cos(FW_A1) * FW_R1 - PIV[0], Math.sin(FW_A1) * FW_R1 - PIV[1]];
    const springLocal = [Math.cos(FW_A1 + 0.18) * (FW_R0 + 0.02) - PIV[0], Math.sin(FW_A1 + 0.18) * (FW_R0 + 0.02) - PIV[1]];
    const rot2 = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
    const tipAt = (phi) => { const [x, y] = rot2(tipLocal, phi); return [x + PIV[0], y + PIV[1]]; };
    const R_TRIP = 0.88;                              // radius of the trip lever's nose
    let PHI_MAX = 0; for (let k = 0; k < 400; k++) { const p = k * 0.002; if (Math.hypot(...tipAt(p)) >= R_TRIP) { PHI_MAX = p; break; } }
    const PHI_N = 0.06;                               // swing at normal speed
    // sheave rotation (clockwise when the car goes down: the car-side run on the right moves down)
    const KB = 3.2;
    const travelB = (t) => KB * dist(Math.min(t, tClamp)) + (t > tClamp ? 0.025 * Math.sin((t - tClamp) * 40) * Math.exp(-(t - tClamp) * 9) : 0);
    const thetaB0 = (t) => -travelB(t) / RROPE;
    // put the trip lever where a flyweight's nose actually is at the trip moment
    const tipAngle0 = Math.atan2(tipAt(PHI_MAX)[1], tipAt(PHI_MAX)[0]);
    const A_TRIP = 0.62;                              // ~35 degrees: upper right
    const THETA_OFF = A_TRIP - (thetaB0(tTrip) + tipAngle0);
    const thetaB = (t) => thetaB0(t) + THETA_OFF;
    const vTripSpeed = vCar(tTrip);
    const phiOf = (t) => {
      if (t >= tTrip) return PHI_MAX;
      const u = clamp((vCar(t) - v0) / (vTripSpeed - v0));
      return lerp(PHI_N, PHI_MAX, u * u * (1.6 - 0.6 * u));
    };
    // trip lever (fixed to the frame) and the rope jaw on the right-hand run
    const TL_P = V3(1.5, 1.08, ZW + 0.05);
    const nose = V3(Math.cos(A_TRIP) * R_TRIP, Math.sin(A_TRIP) * R_TRIP, 0);
    const TL_V = [nose.x - TL_P.x, nose.y - TL_P.y], TL_LEN = Math.hypot(...TL_V), TL_ANG = Math.atan2(TL_V[1], TL_V[0]);
    const tripLever = new THREE.Group(); tripLever.position.copy(TL_P); gov.add(tripLever);
    G.tlMat = mat.signal('#d7a23f', 0.0);
    {
      const arm = P.box(TL_LEN + 0.06, 0.1, 0.08, G.tlMat, 0.02); arm.position.x = TL_LEN / 2 - 0.03; tripLever.add(arm);
      const hub = P.mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.14, 24), M.frame); hub.rotation.x = Math.PI / 2; tripLever.add(hub);
      const bracket = P.box(0.26, 0.5, 0.3, M.frame, 0.03); bracket.position.set(TL_P.x + 0.1, TL_P.y + 0.12, -0.1); gov.add(bracket);
    }
    const JY = -0.95;
    const jawFixed = P.box(0.3, 0.62, 0.36, M.frame, 0.03); jawFixed.position.set(RROPE - 0.045 - 0.15 - 0.005, JY, 0); gov.add(jawFixed);
    G.jawMat = mat.metal('#d7a23f', 0.3);
    const jawMove = P.box(0.3, 0.62, 0.36, G.jawMat, 0.03); gov.add(jawMove);
    const JAW_CLOSED = RROPE + 0.045 + 0.15 + 0.004, JAW_OPEN = JAW_CLOSED + 0.2;
    const jawGuide = P.box(0.12, 1.9, 0.12, M.frame, 0.02); jawGuide.position.set(JAW_OPEN + 0.32, JY + 0.75, -0.12); gov.add(jawGuide);
    const latchRod = P.mesh(new THREE.CylinderGeometry(0.025, 0.025, 1, 12), mat.metal('#c9ced6', 0.3)); gov.add(latchRod);

    // ================================================================== SAFETY SET (sliced across the rail)
    const safe = new THREE.Group(); scene.add(safe);
    const S = {};
    const BL = 0.12;                                  // half thickness of the rail blade
    const TAN = 0.147, WY0 = -0.75, WH = 0.8, WX0 = 0.19;    // pocket taper, wedge bottom, height, inner face at rest
    const S_CONTACT = (WX0 - BL) / TAN, S_EXTRA = 0.06;
    const wall = (y) => 0.72 - (y - WY0) * TAN;      // pocket's outer wall x (right side)
    const HOUSE = '#5c6474', HOUSE_CUT = '#7d8799';
    {
      const right = [[0.95, -0.85], [0.95, 0.85], [0.16, 0.85], [0.16, 0.62], [wall(0.62), 0.62], [0.72, WY0], [0.3, WY0], [0.3, -0.85]];
      const piece = (s, z0, z1, m) => {
        const pts = right.map(([x, y]) => [s * x, y]); if (s < 0) pts.reverse();
        const g = new THREE.ExtrudeGeometry(new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y))), { depth: z1 - z0, bevelEnabled: false });
        g.translate(0, 0, z0);
        return P.mesh(g, m);
      };
      for (const s of [-1, 1]) {
        safe.add(piece(s, -0.5, 0, [mat.cut(HOUSE_CUT), mat.metal(HOUSE, 0.38)]));
        const gl = piece(s, 0, 0.5, mat.ghost(C.ghost, 0.03, 0.4)); gl.castShadow = false; safe.add(gl);
      }
      // back plate joining the two halves (behind the rail flange)
      const plate = P.box(1.9, 1.7, 0.08, mat.metal(HOUSE, 0.4), 0.02); plate.position.set(0, 0, -0.72); safe.add(plate);
      // the car's safety plank, bolted to the housing (sliced too)
      const plankG = new THREE.ExtrudeGeometry(new THREE.Shape([[-2.9, 0.5], [-0.95, 0.5], [-0.95, 0.95], [-2.9, 0.95]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.45, bevelEnabled: false });
      plankG.translate(0, 0, -0.45); safe.add(P.mesh(plankG, [mat.cut('#8b919c'), mat.darkSteel()]));
      const stileG = new THREE.ExtrudeGeometry(new THREE.Shape([[-2.75, 0.95], [-2.5, 0.95], [-2.5, 5], [-2.75, 5]].map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.3, bevelEnabled: false });
      stileG.translate(0, 0, -0.3); safe.add(P.mesh(stileG, [mat.cut('#8b919c'), mat.darkSteel()]));
    }
    // rail (moves past the housing): blade + flange + clips; scratch marks on the blade face show the motion
    const PC = 1.6;
    const railC = new THREE.Group(); safe.add(railC);
    {
      const blade = P.mesh(new THREE.BoxGeometry(BL * 2, 30, 0.9), mat.metal('#b4bcc8', 0.26)); blade.position.z = 0; railC.add(blade);
      const flange = P.mesh(new THREE.BoxGeometry(1.1, 30, 0.12), mat.metal('#b4bcc8', 0.3)); flange.position.z = -0.52; railC.add(flange);
      for (let k = -9; k <= 9; k++) {
        const clip = P.box(1.5, 0.22, 0.1, M.bracket, 0.02); clip.position.set(0, k * PC, -0.63); railC.add(clip);
        for (let j = 0; j < 4; j++) {
          const sc = new THREE.Mesh(new THREE.BoxGeometry(BL * 2 - 0.02, 0.018, 0.004), new THREE.MeshBasicMaterial({ color: col('#5d6573') }));
          sc.position.set(0, k * PC + j * PC / 4, 0.452); railC.add(sc);
        }
      }
    }
    // wedges (whole, coded blue), their lift rods, crossbar and the pull rod up to the governor rope
    const wedgePts = [[WX0, WY0], [wall(WY0), WY0], [wall(WY0 + WH), WY0 + WH], [WX0, WY0 + WH]];
    S.wedgeMat = mat.signal(C.cold, 0.18);
    const wedges = [-1, 1].map((s) => {
      const pts = wedgePts.map(([x, y]) => [s * x, y]); if (s < 0) pts.reverse();
      const w = P.extrude(pts, 0.7, S.wedgeMat, { bevel: 0.012 }); safe.add(w); return w;
    });
    const rodMat = mat.metal('#d7a23f', 0.3);
    const rods = [-1, 1].map(() => { const r = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 12), rodMat); safe.add(r); return r; });
    const crossbar = P.box(1.1, 0.1, 0.08, rodMat, 0.02); safe.add(crossbar);
    const pullRope = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 5, 12), M.rope); safe.add(pullRope);
    const pullGlowMat = mat.glow(); pullGlowMat.depthTest = true;
    const pullGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 5, 12), pullGlowMat); pullGlow.renderOrder = 10; safe.add(pullGlow);
    // contact glow along each wedge face, and the car-speed arrow
    const contactMat = mat.glow();
    const contacts = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.035, WH, 0.02), contactMat); m.renderOrder = 11; safe.add(m); m.userData.s = s; return m; });
    const speedMat = mat.emissive(C.accent, 2.0); speedMat.transparent = true;
    const speedArrow = P.arrow(speedMat, { shaft: 0.04, head: 0.12, headLength: 0.24 }); speedArrow.renderOrder = 12; safe.add(speedArrow);

    // wedge lift in the safety set: rope and rail are both still in the building, so in the car's frame
    // they rise together; the wedges rise with them until they touch, are dragged a little tighter, and
    // then the rail slides past them until the car stops.
    const RATE_C = S_CONTACT / (tContact - tSafe);
    const railTravelC = (t) => {
      if (t < tContact) return RATE_C * (t - tSafe);
      const u = invLerp(tContact, tStop, t);
      return S_CONTACT + RATE_C * (tStop - tContact) * (u - u * u / 2);
    };
    const wedgeS = (t) => Math.min(railTravelC(t), S_CONTACT + S_EXTRA);
    // lever lift in the car set (same idea, its own scale)
    const H_MAX = 0.3;
    function liftA(t) {
      if (t < T.wedge || t >= T.loop) return 0;
      return H_MAX * ramp(t, tYank[0], tYank[1], 'linear');
    }
    // how far the shaft has moved past the car (car-set units)
    const offA = (t) => {
      if (t >= T.loop) return v0 * (t - T.end);          // the loop: arrives back at frame 0's position
      if (t < tClamp) return dist(t);
      return dist(tClamp) + liftA(t);
    };

    stage.floor.position.y = -2.15;

    // ------------------------------------------------------------------ which set is on screen
    const setAt = (t) => (t < T.fly ? 'car' : t < T.wedge ? 'gov' : t < tSafe ? 'car' : t < T.twist ? 'safe' : 'car');

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY A ', ['FALLING', 'accent']], ['ELEVATOR STOPS']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:but') + 0.2, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });
    overlay.label({ text: 'Governor', anchor: () => V3(GX, G0 + offA(lastT) + 0.15, GZ + 0.07), at: [790, 520], from: cue('gov:governor') - 0.08, to: tCraneDown[0] + 0.1 });
    overlay.label({ text: 'Flyweights', color: C.hot, anchor: () => { const p = weights[0].pv.localToWorld(V3(...rot2([tipLocal[0] * 0.5, tipLocal[1] * 0.5 - 0.05], 0), 0.05)); return p; }, at: [300, 470], from: tFly, to: T.trip + 0.25 });
    overlay.label({ text: 'Wedges', color: C.cold, anchor: () => wedges[0].position.clone().add(V3(-0.42, WY0 + 0.3, 0.36)), at: [210, 1150], from: tWedges, to: T.twist - 0.3 });
    overlay.label({ text: 'Guide rail', anchor: () => V3(0, 1.15, 0.46), at: [690, 420], from: cue('wedge:guide') - 0.08, to: T.twist - 0.3 });
    overlay.label({ text: 'Governor rope', anchor: () => V3(RUN_A, 3.0, GZ), at: [610, 430], from: tThin, to: T.loop - 0.25 });
    let lastT = 0;

    // ------------------------------------------------------------------ camera
    const CAR0 = { center: [-0.25, 0.25, 0], width: 5.0, az: -24, el: 10 };
    const shots = [
      [0, CAR0],
      [1.5, { center: [-0.3, 0.55, 0], width: 4.6, az: -14, el: 14 }, 'outCubic'],
      [cue('hook:aren\'t'), { center: [-0.55, 0.6, 0], width: 4.3, az: -8, el: 12 }, 'inOut'],
      [tCraneUp[0], { center: [-0.8, 0.6, 0], width: 4.1, az: -6, el: 11 }, 'linear'],
      [tCraneUp[1], { center: [-1.7, 0.0, 0], width: 3.4, az: -16, el: 4 }, 'inOut'],
      [tCraneDown[0], { center: [-1.65, 0.0, 0], width: 3.5, az: -22, el: 5 }, 'linear'],
      [tCraneDown[1] + 0.2, { center: [-1.0, 0.75, 0], width: 3.9, az: -20, el: 12 }, 'inOut'],
      ...whipOut(T.fly, { center: [-0.95, 0.72, 0], width: 3.85, az: -18, el: 12 }, -40),
      ...whipIn(T.fly, { center: [0.15, -0.1, 0], width: 3.7, az: -16, el: 7 }, 45),
      [tFly - 0.2, { center: [0.15, -0.05, 0], width: 3.5, az: -10, el: 7 }, 'linear'],
      [tFly + 0.6, { center: [0.05, 0.05, 0], width: 3.2, az: -4, el: 6 }, 'inOut'],
      [T.trip, { center: [0.1, 0.05, 0], width: 3.1, az: 0, el: 6 }, 'linear'],
      [tTrip - 0.25, { center: [0.5, 0.2, 0], width: 2.9, az: 8, el: 6 }, 'inOut'],
      [tJaw[0] + 0.15, { center: [0.6, -0.3, 0], width: 3.0, az: 12, el: 3 }, 'inOut'],
      [tStill, { center: [0.55, -0.25, 0], width: 3.1, az: 9, el: 4 }, 'linear'],
      ...whipOut(T.wedge, { center: [0.55, -0.25, 0], width: 3.15, az: 8, el: 4 }, 40),
      ...whipIn(T.wedge, { center: [-0.35, 0.55, 0], width: 4.5, az: -20, el: 11 }, -45),
      [tStopped - 0.2, { center: [-0.8, 0.9, 0], width: 3.7, az: -24, el: 10 }, 'inOut'],
      [tSafe - 0.45, { center: [-1.15, 1.2, 0], width: 3.1, az: -28, el: 9 }, 'inOut'],
      ...whipOut(tSafe, { center: [-1.15, 1.2, 0], width: 3.05, az: -26, el: 9 }, -40),
      ...whipIn(tSafe, { center: [0.0, 0.3, 0], width: 3.4, az: -22, el: 9 }, 45),
      [tWedges + 0.2, { center: [-0.1, 0.15, 0], width: 3.2, az: -14, el: 8 }, 'inOut'],
      [tContact - 0.1, { center: [0.0, 0.25, 0], width: 3.1, az: -10, el: 8 }, 'linear'],
      [tTighter + 0.3, { center: [0.1, 0.15, 0], width: 2.95, az: -3, el: 6 }, 'inOut'],
      [tStop - 0.1, { center: [0.1, 0.2, 0], width: 3.0, az: 3, el: 6 }, 'linear'],
      [T.twist - 0.25, { center: [0.05, 0.2, 0], width: 3.0, az: 6, el: 7 }, 'inOut'],
      ...whipOut(T.twist, { center: [0.05, 0.2, 0], width: 3.05, az: 6, el: 7 }, 40),
      ...whipIn(T.twist, { center: [-0.7, 0.9, 0], width: 5.0, az: -26, el: 8 }, -45),
      [tThin, { center: [-0.95, 1.2, 0], width: 4.6, az: -22, el: 7 }, 'inOut'],
      [T.loop - 0.2, { center: [-1.2, 2.3, 0], width: 4.7, az: -16, el: 3 }, 'inOut'],
      ...whipOut(T.loop, { center: [-1.2, 2.3, 0], width: 4.75, az: -15, el: 3 }, 40, 0.16),
      ...whipIn(T.loop, { center: [-0.2, 0.3, 0], width: 4.6, az: -14, el: 9 }, -45),
      [T.end, CAR0, 'inOut'],
    ];
    assertShotOrder(shots);
    // the crane up the rope to the governor and back down (added to the shot's centre height)
    const craneY = (t) => {
      if (t < tCraneUp[0] || t > tCraneDown[1] + 0.2) return 0;
      const top = G0 + offA(t) - 0.95;
      const up = ramp(t, tCraneUp[0], tCraneUp[1], 'inOut');
      const down = ramp(t, tCraneDown[0], tCraneDown[1] + 0.2, 'inOut');
      return lerp(0, top, up * (1 - down));
    };

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4), YELLOW = col(C.accent).multiplyScalar(2.0), NEUTRAL = col('#fff1c9').multiplyScalar(1.15);
    const tmpM = new THREE.Matrix4(), tmpQ = new THREE.Quaternion(), tmpS = new THREE.Vector3(1, 1, 1), tmpP = new THREE.Vector3(), Yup = V3(0, 1, 0);
    const placeCyl = (m, x, y0, y1, z) => { const L = Math.max(1e-3, y1 - y0); m.position.set(x, (y0 + y1) / 2, z); m.scale.set(1, L, 1); };
    const ropeColour = (t) => (t < tClamp ? YELLOW : RED);

    function update(t) {
      lastT = t;
      const set = setAt(t);
      car.visible = set === 'car'; gov.visible = set === 'gov'; safe.visible = set === 'safe';

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tClamp, 0.04) + shake(t, tTrip, 0.015, 0.2) + shake(t, tContact, 0.02, 0.25) + shake(t, tStop - 0.05, 0.045, 0.4) + shake(t, tYank[1] - 0.05, 0.015, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4 + (set === 'car' ? craneY(t) : 0), s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      if (set === 'car') {
        // the glass move: solid near skin dissolves in the hook, comes back for the loop
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        setOpacity(M.skinFront, solid); carFront.visible = solid > 0.004; M.skinFront.depthWrite = false;

        const off = offA(t);
        shaft.position.y = mod(off, PA);
        govA.position.y = G0 + off;
        const yg = G0 + off;
        // sheave turns with the rope (stops when the jaw clamps); in the loop it is turning again
        const travel = t >= T.loop ? off : dist(t);
        sheaveA.rotation.z = -travel / RA;
        // tie lever, lift rod
        const tip = leverTip(t);
        lever.rotation.z = -tip.a;
        liftRod.position.set(LEV_P.x - 0.12, (1.62 + -1.5) / 2 + (tip.y - TIE_Y0) * 0.2, GZ - 0.04);
        tieKnot.position.set(tip.x, tip.y, GZ);
        // rope runs
        placeCyl(runA, RUN_A, tip.y, yg, GZ);
        runA.position.x = (tip.x + RUN_A) / 2;
        placeCyl(runB, RUN_B, -25, yg, GZ);
        wrap.position.set(GX, yg, GZ);
        // rope marks: material points of the loop, measured from the tie (they ride with the car until
        // the jaw clamps; after that the rope is still in the building, so they rise with the shaft)
        const LA = yg - tip.y;
        for (let k = 0; k < NMARK; k++) {
          const sg = k * MARK_SP + 0.25;                              // material coordinate along the rope
          let x, y;
          if (sg < LA) { x = RUN_A; y = tip.y + sg; }
          else if (sg < LA + Math.PI * RA) { const a = (sg - LA) / RA; x = GX + Math.cos(a) * RA; y = yg + Math.sin(a) * RA; }
          else { x = RUN_B; y = yg - (sg - LA - Math.PI * RA); }
          const onArc = sg >= LA && sg < LA + Math.PI * RA;
          if (onArc) { const a = (sg - LA) / RA; tmpQ.setFromAxisAngle(V3(0, 0, 1), a); } else tmpQ.identity();
          tmpP.set(x, y, GZ);
          tmpM.compose(tmpP, tmpQ, tmpS);
          marks.setMatrixAt(k, tmpM);
        }
        marks.instanceMatrix.needsUpdate = true;
        // hoist rope glint on "steel cables"
        const hg = window01(t, tCables - 0.1, cue('hook:aren\'t') + 0.1, 0.2, 0.35) * (t < T.gov ? 1 : 0);
        hoistGlow.forEach((m) => { m.visible = hg > 0.01; m.material.color.copy(NEUTRAL).multiplyScalar(1 + 0.6 * pulse(t, tCables + 0.1, 0.4)); m.material.opacity = 0.55 * hg; });
        // governor rope glow (run A): sweeps up on "save you", stays through the crane, red once clamped,
        // sweeps up again on "the thin one"
        let gAlpha = 0, gLen = 0, gCol = YELLOW, gBoost = 1;
        if (t < T.fly) {
          gAlpha = ramp(t, tSave, tSave + 0.25) * (1 - ramp(t, T.fly - 0.6, T.fly - 0.1));
          gLen = (LA) * ramp(t, tSave, tSave + 0.9, 'outCubic') + (t > tCraneUp[0] ? LA : 0);
          gBoost = 1 + 0.6 * pulse(t, tTied + 0.1, 0.4) + 0.5 * pulse(t, cue('gov:turned') + 0.1, 0.4);
        } else if (t < tSafe) {
          gAlpha = 1; gLen = LA; gCol = RED; gBoost = 0.8 + 0.7 * pulse(t, tStopped + 0.15, 0.45) + 0.4 * pulse(t, tYank[1], 0.3);
        } else if (t < T.loop) {
          gAlpha = ramp(t, tThin, tThin + 0.2); gLen = LA * ramp(t, tThin, tThin + 1.0, 'outCubic'); gBoost = 1 + 0.6 * pulse(t, tNothing + 0.3, 0.5);
        }
        gLen = Math.min(gLen, LA);
        runAGlow.visible = gAlpha > 0.01 && gLen > 0.02;
        if (runAGlow.visible) { placeCyl(runAGlow, RUN_A, tip.y, tip.y + gLen, GZ); runAGlowMat.color.copy(gCol).multiplyScalar(gBoost); runAGlowMat.opacity = 0.75 * gAlpha; }
        // falling arrow (only after the clamp, in the car set)
        const fa = t >= T.wedge && t < tSafe ? ramp(t, tFall - 0.1, tFall + 0.2) : 0;
        fallMat.opacity = fa; fallArrow.visible = fa > 0.01;
        if (fallArrow.visible) { const L = 1.0 + 0.25 * pulse(t, tFall + 0.25, 0.5); fallArrow.setFromTo([0.25, 0.75, CD + 0.06], [0.25, 0.75 - L, CD + 0.06], ramp(t, tFall - 0.1, tFall + 0.3, 'outCubic')); }
        // held by the safeties (twist): green markers
        const ha = 0;   // (markers removed: they sat in the caption zone)
        holdBars.forEach((m) => { m.visible = ha > 0; m.material.color.copy(GREEN); m.material.opacity = 0.9; });
      } else if (set === 'gov') {
        const th = thetaB(t);
        sheaveB.rotation.z = th;
        const phi = phiOf(t);
        weights.forEach((w) => {
          w.pv.rotation.z = phi;
          // spring from a post near the hub to the weight's free end
          const a = rot2(springLocal, phi); const end = V3(a[0] + PIV[0], a[1] + PIV[1], ZW + 0.05);
          const start = V3(0.52, -0.22, ZW + 0.05);
          const d = end.clone().sub(start);
          w.sh.position.copy(start); w.sh.quaternion.setFromUnitVectors(Yup, d.clone().normalize());
          w.spring.setLength(d.length());
        });
        fwMat.emissiveIntensity = 0.18 + 0.9 * pulse(t, tFly + 0.2, 0.45) + 0.6 * pulse(t, tTrip + 0.05, 0.3) + 0.3 * ramp(t, cue('fly:swing'), cue('fly:outward') + 0.3) * (1 - ramp(t, T.trip, T.trip + 0.6));
        // trip lever: kicked by the passing nose at the trip moment
        const kick = 0.7 * ramp(t, tTrip, tTrip + 0.14, 'outCubic');
        tripLever.rotation.z = TL_ANG + kick;
        G.tlMat.emissiveIntensity = 0.0 + 1.1 * pulse(t, tTrip + 0.08, 0.35);
        // jaw slides in once released and closes on the rope
        const jx = lerp(JAW_OPEN, JAW_CLOSED, ramp(t, tJaw[0], tJaw[1], 'inCubic'));
        jawMove.position.set(jx, JY, 0);
        const rodTop = V3(TL_P.x - 0.02, TL_P.y - 0.08 - 0.12 * ramp(t, tTrip, tTrip + 0.2), 0.12);
        const rodBot = V3(jx + 0.06, JY + 0.31, 0.12);
        const rd = rodTop.clone().sub(rodBot);
        latchRod.position.copy(rodBot.clone().add(rodTop).multiplyScalar(0.5)); latchRod.quaternion.setFromUnitVectors(Yup, rd.clone().normalize()); latchRod.scale.set(1, rd.length(), 1);
        // rope marks travel with the rope; they stop with it
        const tr = travelB(t);
        for (let k = 0; k < NMB; k++) {
          const u = mod(k * MB_SP + tr, ROPE_LEN_B) / ROPE_LEN_B;     // right run moves down = toward u=0
          const uu = 1 - u;
          ropeCurveB.getPointAt(uu, tmpP);
          const tan = ropeCurveB.getTangentAt(uu); tmpQ.setFromUnitVectors(Yup, tan);
          tmpM.compose(tmpP, tmpQ, tmpS); marksB.setMatrixAt(k, tmpM);
        }
        marksB.instanceMatrix.needsUpdate = true;
        // rope glow: faint yellow while it runs, red once clamped
        const clamped = t >= tClamp;
        ropeBGlowMat.color.copy(clamped ? RED : YELLOW).multiplyScalar(clamped ? 1 + 0.8 * pulse(t, tStill, 0.45) + 0.5 * pulse(t, tClamp + 0.1, 0.35) : 0.9);
        ropeBGlowMat.opacity = clamped ? 0.7 : 0.28 * (1 - ramp(t, tTrip - 0.2, tTrip + 0.1)) + 0.0;
        ropeBGlow.visible = ropeBGlowMat.opacity > 0.01;
        G.jawMat.color.copy(col('#d7a23f'));
      } else {
        // SAFETY: rail slides up past the housing; wedges rise with it, bite, and the car stops
        const rt = railTravelC(t);
        railC.position.y = mod(rt, PC);
        const sw = wedgeS(t);
        const dx = -Math.min(sw, S_CONTACT) * TAN;
        wedges.forEach((w, i) => { const sgn = i === 0 ? -1 : 1; w.position.set(sgn * dx, sw, 0); });
        rods.forEach((r, i) => {
          const sgn = i === 0 ? -1 : 1;
          const x = sgn * (0.40 + dx), y0 = WY0 + WH + sw - 0.05, y1 = 1.35 + sw;
          r.position.set(x, (y0 + y1) / 2, 0.42); r.scale.set(1, y1 - y0, 1);
        });
        crossbar.position.set(0, 1.35 + sw, 0.5);
        pullRope.position.set(0, 1.35 + sw + 2.5, 0.5);
        pullGlow.position.copy(pullRope.position);
        pullGlowMat.color.copy(RED).multiplyScalar(0.85 + 0.5 * pulse(t, tSafe + 0.35, 0.4));
        pullGlowMat.opacity = 0.75;
        S.wedgeMat.emissiveIntensity = 0.18 + 0.9 * pulse(t, tWedges + 0.2, 0.45) + 0.5 * pulse(t, cue('stop:wedges') + 0.1, 0.4);
        // contact: yellow while the rail drags past (friction), green when the car is stopped
        const touching = t >= tContact - 0.02;
        const stopped = t >= tStop;
        contacts.forEach((m) => {
          const sgn = m.userData.s;
          m.visible = touching;
          m.position.set(sgn * (BL + 0.012), WY0 + WH / 2 + sw, 0.37);
          m.scale.y = 1;
          const c = stopped ? GREEN : YELLOW;
          m.material.color.copy(c).multiplyScalar(stopped ? 1 + 0.8 * pulse(t, tStop + 0.1, 0.45) : 0.8 + 0.6 * pulse(t, tContact + 0.05, 0.3) + 0.5 * pulse(t, tTighter + 0.1, 0.4) + 0.15 * Math.sin(t * 40));
          m.material.opacity = ramp(t, tContact - 0.02, tContact + 0.1);
        });
        // car-speed arrow: full while falling, shrinks to nothing as the wedges stop the car
        const v = vCar(t) / vMax;
        const sa = ramp(t, tSafe + 0.15, tSafe + 0.45) * (v > 0.03 ? 1 : 0);
        speedMat.opacity = sa; speedArrow.visible = sa > 0.01;
        if (speedArrow.visible) speedArrow.setFromTo([1.12, 1.25, 0.3], [1.12, 1.25 - 1.15 * v, 0.3]);
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'slide', -13, { dur: 2.0 });
    SND(tCables + 0.1, 'tick', -12, { pitch: 0.9 });
    SND(tSave + 0.05, 'tick', -10, { pitch: 1.25 });
    SND(tCraneUp[0] + 0.1, 'whoosh', -14, { dur: 0.6 });
    SND(cue('gov:governor') - 0.08, 'pop', -12);
    SND(tCraneDown[0] + 0.1, 'whoosh', -15, { dur: 0.6, reverse: true });
    SND(tTied + 0.05, 'click', -10);
    cutWhoosh(T.fly);
    // governor: a tick every time a flyweight nose passes the trip lever's angle (speeds up with the sheave)
    {
      let prev = Math.floor((thetaB(T.fly) + tipAngle0 - A_TRIP) / Math.PI);
      for (let t = T.fly; t < tTrip - 0.05; t += 1 / 240) {
        const n = Math.floor((thetaB(t) + tipAngle0 - A_TRIP) / Math.PI);
        if (n !== prev) { SND(t, 'tick', -16 + 5 * clamp((t - tAcc) / (tTrip - tAcc)), { pitch: 0.8 + 0.5 * clamp((t - tAcc) / (tTrip - tAcc)) }); prev = n; }
      }
    }
    SND(tAcc, 'turn', -12, { dur: tClamp - tAcc });
    SND(tFly, 'pop', -11, { pitch: 0.9 });
    SND(tSpring, 'click', -13, { pitch: 1.3 });
    SND(tTrip, 'click', -6, { pitch: 0.9 });
    SND(tJaw[0], 'slide', -13, { dur: tJaw[1] - tJaw[0] });
    SND(tClamp, 'thunk', -6); SND(tClamp + 0.02, 'clunk', -11);
    SND(tStill, 'buzz', -15);
    cutWhoosh(T.wedge);
    SND(tFall, 'whoosh', -15, { dur: 0.8 });
    SND(tYank[1] - 0.05, 'click', -8, { pitch: 0.8 });
    cutWhoosh(tSafe);
    SND(tSafe + 0.1, 'slide', -13, { dur: tContact - tSafe - 0.1 });
    SND(tWedges, 'pop', -11, { pitch: 1.1 });
    SND(cue('wedge:guide') - 0.08, 'pop', -12, { pitch: 0.85 });
    SND(tContact, 'click', -6, { pitch: 0.75 });
    SND(tFric, 'slide', -10, { dur: tStop - tFric });
    SND(tTighter + 0.1, 'tick', -12, { pitch: 0.9 });
    SND(tStop - 0.05, 'clunk', -5);
    SND(tStop + 0.12, 'ding', -10);
    cutWhoosh(T.twist);
    SND(tThin - 0.02, 'pop', -12);
    SND(tNothing + 0.3, 'tick', -14, { pitch: 1.2 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.6, 'whoosh', -13, { dur: 1.0 });
    SND(T.end - 0.35, 'slide', -14, { dur: 0.4 });

    return { update, sounds };
  },
};
