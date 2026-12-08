// Episode 012 — the circuit breaker's trip-free knee.
// One miniature circuit breaker standing in the XY plane, seen from the side (its front face, with the
// switch, on the right), sliced down the middle: the back half solid, the near half glass.
// The mechanism is computed, never faked:
//   H  the switch's pivot. The switch's inner crank carries pin P.
//   P -> K -> Q  the knee: two equal links (blue) joined at K. Q is a pin on the contact arm.
//   A  the contact arm's pivot. The arm's tip carries the moving contact; a spring under the arm pushes it open.
// Latched (the latch, orange, hooks across the knee) the two links act as one stiff bar of length LK:
// the arm's angle follows from the switch through the four-bar H-P-Q-A (switch on = contacts shut,
// switch off = contacts open). Unlatched, the spring drives the arm open by itself and K follows from the
// two circles: the knee folds, whatever the switch is doing.
// Everything is a pure function of time; cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ geometry (1 unit ≈ 27 mm)
    const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
    const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
    const mul = (p, s) => [p[0] * s, p[1] * s];
    const len = (p) => Math.hypot(p[0], p[1]);
    const dir = (a) => [Math.cos(a * DEG), Math.sin(a * DEG)];
    const rot = (p, a) => [p[0] * Math.cos(a * DEG) - p[1] * Math.sin(a * DEG), p[0] * Math.sin(a * DEG) + p[1] * Math.cos(a * DEG)];
    const angOf = (p) => Math.atan2(p[1], p[0]) / DEG;

    const H = [0.65, 0.35], RC = 0.3, CRANK = 211;          // switch pivot, crank radius, crank angle (switch at 0°)
    const TH_ON = 30, TH_OFF = -30;                          // switch angles
    const A = [0.45, -0.7], LA = 1.2, RQ = 0.55;             // contact arm pivot, length, knee pin radius
    const AL_SHUT = 181, AL_OPEN = 165;                      // arm angles: contacts shut / fully open
    const LK = 1.0, L1 = 0.5;                                // the knee, straight (two links of 0.5)
    const pinP = (th) => add(H, mul(dir(th + CRANK), RC));
    const pinQ = (al) => add(A, mul(dir(al), RQ));
    /** Arm angle for a stiff (latched) knee: Q on the circle about A, LK from P. */
    function alphaLatched(Pp) {
      const d = sub(Pp, A), dl = len(d);
      const a = (RQ * RQ - LK * LK + dl * dl) / (2 * dl);
      const h = Math.sqrt(Math.max(0, RQ * RQ - a * a));
      const base = add(A, mul(d, a / dl)), n = [-d[1] / dl, d[0] / dl];
      const cands = [add(base, mul(n, h)), add(base, mul(n, -h))].map((q) => ((angOf(sub(q, A)) % 360) + 360) % 360);
      return cands.reduce((b, c) => (Math.abs(c - 173) < Math.abs(b - 173) ? c : b));
    }
    /** The knee joint K for pins P and Q (folds to the lower right when they come closer than LK). */
    function kneeOf(Pp, Qp) {
      const d = sub(Qp, Pp), dl = len(d), u = mul(d, 1 / dl);
      const a = Math.min(dl / 2, L1), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
      return add(add(Pp, mul(u, a)), mul([-u[1], u[0]], h));
    }

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, close: cue('close') - 0.08, trip: cue('trip') - 0.08,
      fold: cue('fold') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.06, end: duration,
    };
    // hook: the breaker trips just after "trips", with the switch held on
    const tTrip = cue('hook:trips') + 0.2;
    // part
    const tSwitchP = cue('part:switch') - 0.05, tContactsP = cue('part:contacts') - 0.05;
    const tJointed = cue('part:jointed') - 0.05, tKnee = cue('part:knee') - 0.08;
    // problem: unlatched, the push only folds the knee; back off, and the latch swings in
    const tFoldPush = [cue('problem:folds') - 0.15, cue('problem:easily') + 0.25];
    const tBackOff = [cue('problem:so') - 0.25, cue('problem:so') + 0.3];
    const tLatchIn = [cue('problem:latch') - 0.12, cue('problem:latch') + 0.22];
    const tStiff = cue('problem:locked') - 0.05;
    // close
    const tPush = [cue('close:push') + 0.05, cue('close:shut') + 0.05];
    const tShut = cue('close:shut') + 0.05;
    const tContactsC = cue('close:contacts') - 0.08, tSpringC = cue('close:spring') - 0.08;
    const tStiffC = cue('close:stiff') - 0.05;
    // trip
    const tFault = cue('trip:fault') - 0.05;
    const tCoil = cue('trip:trip') - 0.08;
    const tFire = [cue('trip:fires') + 0.02, cue('trip:fires') + 0.2];
    const tKnock = [cue('trip:knocks') - 0.02, cue('trip:knocks') + 0.2];
    // fold + payoff
    const tFoldStart = tKnock[1] + 0.05;
    const tKneeF = cue('fold:knee') - 0.05, tNothing = cue('fold:nothing') - 0.05;
    const tSnap = cue('payoff:snaps') + 0.05;
    const tOpenW = cue('payoff:open') + 0.05;
    // twist
    const tFree = cue('twist:tripfree') - 0.05;
    const tThumb = cue('twist:thumb'), tTape = cue('twist:tape'), tJam = cue('twist:jammed');
    const tLetGo = [cue('twist:on') + 0.02, cue('twist:on') + 0.24];
    const tRelatch = [tLetGo[1] + 0.02, tLetGo[1] + 0.2];
    // loop
    const tPushL = [cue('loop:push') - 0.05, T.end - 0.12];

    // the switch: 1 = on, 0 = off
    const switchAt = (t) => {
      if (t < T.problem) return 1;
      if (t < T.close) return Math.min(ramp(t, tFoldPush[0], tFoldPush[1], 'inOut'), 1 - ramp(t, tBackOff[0], tBackOff[1], 'inOut'));
      if (t < T.trip) return ramp(t, tPush[0], tPush[1], 'inOut');
      if (t < T.loop) return 1 - ramp(t, tLetGo[0], tLetGo[1], 'inQuad');
      return ramp(t, tPushL[0], tPushL[1], 'inOut');
    };
    // the latch: 0 = hooked across the knee, 1 = knocked away
    const latchAt = (t) => {
      if (t < T.part) return ramp(t, tTrip + 0.03, tTrip + 0.1, 'outQuad');
      if (t < T.problem) return 0;
      if (t < T.close) return 1 - ramp(t, tLatchIn[0], tLatchIn[1], 'inOut');
      if (t < T.trip) return 0;
      if (t < T.twist) return ramp(t, tKnock[0] + 0.04, tKnock[1], 'outQuad');
      if (t < T.loop) return 1 - ramp(t, tRelatch[0], tRelatch[1], 'outQuad');
      return 0;
    };
    // the plunger's stroke (0..1)
    const plungerAt = (t) => {
      if (t < T.part) return Math.min(ramp(t, tTrip - 0.04, tTrip + 0.06, 'inQuad'), 1 - ramp(t, tTrip + 0.4, tTrip + 0.9, 'inOut'));
      if (t >= T.trip && t < T.twist) return Math.min(0.32 * ramp(t, tFire[0], tFire[1], 'outQuad') + 0.68 * ramp(t, tKnock[0], tKnock[1] - 0.04, 'inQuad'),
        1 - ramp(t, tKnock[1] + 0.6, tKnock[1] + 1.4, 'inOut'));
      return 0;
    };
    // when unlatched, how far the spring has driven the arm open (0 = from where the knee left it, 1 = fully open)
    const springOpenAt = (t) => {
      if (t < T.part) return ramp(t, tTrip + 0.06, tTrip + 0.22, 'outQuad');
      if (t >= T.trip && t < T.twist) return 0.42 * ramp(t, tFoldStart, tNothing + 0.3, 'outCubic') + 0.58 * ramp(t, tSnap, tSnap + 0.14, 'inQuad');
      return 1;
    };
    const latchedAt = (t) => {
      if (t < T.part) return t < tTrip + 0.06;
      if (t < T.problem) return true;
      if (t < T.close) return t >= tLatchIn[0];
      if (t < T.trip) return true;
      if (t < T.twist) return t < tFoldStart;
      if (t < T.loop) return t >= tRelatch[0];
      return true;
    };

    /** The pose of every moving part at time t. */
    function pose(t) {
      const s = switchAt(t), th = lerp(TH_OFF, TH_ON, s);
      const Pp = pinP(th);
      let al;
      if (latchedAt(t)) al = alphaLatched(Pp);
      else if (t >= T.problem && t < T.close) al = AL_OPEN;
      else if (t >= T.twist && t < T.loop) al = AL_OPEN;
      else al = lerp(AL_SHUT, AL_OPEN, springOpenAt(t));
      const Qp = pinQ(al);
      const K = kneeOf(Pp, Qp);
      return { s, th, P: Pp, Q: Qp, K, al, latch: latchAt(t), plunger: plungerAt(t) };
    }
    const shutness = (al) => clamp((al - (AL_SHUT - 1.2)) / 1.0);   // 1 while the contacts touch

    // ------------------------------------------------------------------ helpers
    const arc = (cx, cy, r, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * DEG; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
    function slab(outline, z0, z1, material, bevel = 0.008) {
      const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
      const depth = Math.max(0.002, z1 - z0 - 2 * bevel);
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 16 });
      g.translate(0, 0, z0 + bevel);
      return P.mesh(P.smoothExtrusion(g), material);
    }
    /** A bar from p to q with round ends, as an outline. */
    const barOut = (p, q, hw) => { const a = angOf(sub(q, p)); return [...arc(p[0], p[1], hw, a + 90, a + 270, 10), ...arc(q[0], q[1], hw, a - 90, a + 90, 10)]; };
    const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const pinZ = (x, y, r, z0, z1, material) => { const m = P.mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 32), material); m.rotation.x = Math.PI / 2; m.position.set(x, y, (z0 + z1) / 2); return m; };
    const noShadow = (o) => { o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; }); return o; };

    // ------------------------------------------------------------------ materials
    const HOUSE = '#dfe3ea', HOUSE_CUT = '#e9dcc3';
    const M = {
      house: mat.plastic(HOUSE, 0.5),
      houseFront: mat.plastic(HOUSE, 0.5, { transparent: true }),
      cut: mat.cut(HOUSE_CUT),
      glass: mat.ghost(C.ghost, 0.035, 0.45),
      switchP: mat.plastic('#3b4252', 0.5),
      link: mat.signal(C.cold, 0.12),
      latch: mat.signal(C.hot, 0.12),
      arm: mat.copper(),
      bar: mat.copper(),
      coil: mat.copper(),
      silver: mat.metal('#dde2ea', 0.2),
      steel: mat.steel(),
      pin: mat.metal('#d3d8e0', 0.22),
      core: mat.darkSteel(),
      spring: mat.steel(),
    };
    for (const m of [M.coil, M.silver, M.spring, M.switchP]) { m.emissive = col(C.accent); m.emissiveIntensity = 0; }

    // ================================================================== THE HOUSING (sliced at z = 0)
    const ZW = 0.3, ZP = 0.36;
    const outer = [[-1.25, -1.5], [0.78, -1.5], [0.78, -0.45], [1.02, -0.45], [1.02, 1.05], [0.78, 1.05], [0.78, 1.5], [-1.25, 1.5]];
    const walls = [
      [-1.25, -1.5, -1.17, 1.5], [-1.25, 1.42, 0.78, 1.5], [-1.25, -1.5, 0.78, -1.42],
      [0.7, 1.05, 0.78, 1.5], [0.7, 0.97, 1.02, 1.05], [0.7, -1.5, 0.78, -0.45], [0.7, -0.45, 1.02, -0.37],
      [0.94, -0.45, 1.02, 0.03], [0.94, 0.67, 1.02, 1.05],
    ];
    const house = new THREE.Group(); scene.add(house);
    house.add(slab(outer, -ZP, -ZW, M.house, 0.01));
    for (const [x0, y0, x1, y1] of walls) {
      const sh = new THREE.Shape(rect(x0, y0, x1, y1).map(([x, y]) => new THREE.Vector2(x, y)));
      const g = new THREE.ExtrudeGeometry(sh, { depth: ZW, bevelEnabled: false }); g.translate(0, 0, -ZW);
      house.add(P.mesh(g, [M.cut, M.house]));
    }
    // the near half: walls + plate, solid at frame 0, then glass
    const front = new THREE.Group(); house.add(front);
    const frontMeshes = [];
    { const pl = slab(outer, ZW, ZP, M.houseFront, 0.01); front.add(pl); frontMeshes.push(pl);
      for (const [x0, y0, x1, y1] of walls) {
        const sh = new THREE.Shape(rect(x0, y0, x1, y1).map(([x, y]) => new THREE.Vector2(x, y)));
        const g = new THREE.ExtrudeGeometry(sh, { depth: ZW, bevelEnabled: false });
        const m = P.mesh(g, M.houseFront); front.add(m); frontMeshes.push(m);
      }
      for (const m of [...frontMeshes]) front.add(noShadow(new THREE.Mesh(m.geometry, M.glass)));
    }
    // ribs that carry the pivots (back half only)
    house.add(slab(rect(0.3, -1.42, 0.6, -0.95), -ZW, -0.17, M.house));
    house.add(slab(rect(-0.5, -1.42, -0.18, -1.36), -ZW, 0.12, M.house));          // the spring's seat

    // terminals: steel cages with a clamping screw, top and bottom
    function terminal(x0, x1, y0, y1, screwUp) {
      const g = new THREE.Group(); house.add(g);
      g.add(slab(rect(x0, y0, x1, y0 + 0.05), -0.2, 0.2, M.steel));
      g.add(slab(rect(x0, y1 - 0.05, x1, y1), -0.2, 0.2, M.steel));
      g.add(slab(rect(x0, y0, x0 + 0.05, y1), -0.2, 0.2, M.steel));
      const sc = P.mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 28), M.steel); sc.position.set((x0 + x1) / 2, screwUp ? y1 + 0.05 : y0 - 0.05, 0); g.add(sc);
      return g;
    }
    terminal(-0.95, -0.4, 1.1, 1.36, true);
    terminal(0.05, 0.6, -1.4, -1.14, false);

    // ================================================================== THE TRIP COIL + PLUNGER (fixed)
    const YC = -0.08, CX0 = -0.95, CX1 = -0.45;
    const coil = new THREE.Group(); house.add(coil);
    { const core = P.axisCylinder(0.1, CX0 - 0.02, CX1 + 0.02, M.core, { seg: 40 }); core.position.y = YC; coil.add(core);
      for (const x of [CX0 - 0.02, CX1 + 0.02]) { const fl = P.mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 40), M.core); fl.rotation.z = Math.PI / 2; fl.position.set(x, YC, 0); coil.add(fl); }
      for (let x = CX0 + 0.03; x < CX1 - 0.01; x += 0.042) { const r = P.mesh(new THREE.TorusGeometry(0.135, 0.021, 8, 40), M.coil); r.rotation.y = Math.PI / 2; r.position.set(x, YC, 0); coil.add(r); } }
    const PL_REST = -0.27, PL_STROKE = 0.19;
    const plunger = new THREE.Group(); house.add(plunger);
    { const rod = P.axisCylinder(0.045, -0.85, PL_REST, M.steel, { seg: 32 }); rod.position.y = YC; plunger.add(rod);
      const head = P.axisCylinder(0.06, PL_REST - 0.04, PL_REST, M.steel, { seg: 32 }); head.position.y = YC; plunger.add(head); }

    // ================================================================== CONTACTS, BAR, BRAID, SPRING
    // moving contact arm (pivots at A), built along +x, local +y = the side facing the fixed contact
    const armG = new THREE.Group(); armG.position.set(A[0], A[1], 0); scene.add(armG);
    armG.add(slab([...arc(0, 0, 0.07, 90, 270, 12), [LA, -0.045], [LA, 0.045]], -0.05, 0.05, M.arm, 0.006));
    armG.add(slab(rect(LA - 0.13, 0.045, LA - 0.01, 0.08), -0.045, 0.045, M.silver, 0.004));
    armG.add(pinZ(RQ, 0, 0.035, -0.07, 0.1, M.pin));
    armG.add(slab(rect(0.74, 0.04, 0.86, 0.065), -0.05, 0.05, M.steel, 0.004));       // the spring's cup
    house.add(pinZ(A[0], A[1], 0.04, -ZW, 0.08, M.pin));
    const armToWorld = (q, al) => add(A, rot(q, al));
    // fixed contact: its silver pad sits exactly under the moving pad when the arm is shut
    const padShut = armToWorld([LA - 0.07, 0.08], AL_SHUT);
    const FIX = [padShut[0], padShut[1] - 0.02];
    house.add(slab(rect(FIX[0] - 0.07, FIX[1] - 0.02, FIX[0] + 0.07, FIX[1] + 0.02), -0.045, 0.045, M.silver, 0.004));
    const barPts = [[CX0 - 0.04, YC - 0.12, 0], [-1.07, -0.3, 0], [-1.08, -0.62, 0], [-1.02, -0.86, 0], [-0.8, -0.89, 0], [FIX[0], FIX[1] - 0.06, 0]];
    house.add(P.tube(barPts, 0.032, M.bar, { tension: 0.2, segments: 80 }));
    const wirePts = [[-0.7, 1.12, 0], [-0.66, 0.7, 0], [-0.52, 0.3, 0], [CX1 + 0.01, YC + 0.14, 0]];
    house.add(P.tube(wirePts, 0.024, M.bar, { tension: 0.3, segments: 60 }));
    const braidPts = [[A[0], A[1] - 0.04, -0.06], [0.56, -0.86, -0.06], [0.44, -1.02, -0.06], [0.33, -1.14, -0.06]];
    house.add(P.tube(braidPts, 0.04, mat.copper(), { tension: 0.4, segments: 60 }));
    // the opening spring, under the arm
    const SPR_X = -0.33, SPR_Y0 = -1.36;
    const spring = P.spring({ radius: 0.075, wire: 0.016, turns: 7, length: 0.6, material: M.spring }); spring.position.set(SPR_X, SPR_Y0, 0); scene.add(spring);
    const springTop = (al) => armToWorld([0.8, 0.065], al);

    // ================================================================== THE SWITCH (pivots at H)
    const swG = new THREE.Group(); swG.position.set(H[0], H[1], 0); scene.add(swG);
    swG.add(pinZ(0, 0, 0.2, -0.13, 0.13, M.switchP));
    swG.add(slab([[0.1, -0.075], [0.72, -0.065], [0.78, -0.03], [0.78, 0.03], [0.72, 0.065], [0.1, 0.075]], -0.11, 0.11, M.switchP, 0.015));
    { const cp = dir(CRANK).map((v) => v * RC); swG.add(slab(barOut([0, 0], cp, 0.06), -0.05, 0.05, M.switchP, 0.006)); swG.add(pinZ(cp[0], cp[1], 0.032, -0.06, 0.1, M.pin)); }
    house.add(pinZ(H[0], H[1], 0.05, -ZW, 0.15, M.pin));

    // ================================================================== THE KNEE: two links + the latch
    // link 1 from P to K (z -0.03..0.03), link 2 from K to Q (z 0.035..0.085), the latch on link 2 (z 0.09..0.13)
    const l1G = new THREE.Group(); scene.add(l1G);
    l1G.add(slab(barOut([0, 0], [L1, 0], 0.045), -0.03, 0.03, M.link, 0.005));
    const HOOK_S = 0.11;                                     // the hook's pin sits this far from K on link 1
    l1G.add(pinZ(L1 - HOOK_S, 0, 0.025, -0.03, 0.135, M.pin));
    const l2G = new THREE.Group(); scene.add(l2G);
    l2G.add(slab(barOut([0, 0], [L1, 0], 0.045), 0.035, 0.085, M.link, 0.005));
    l2G.add(pinZ(0, 0, 0.032, -0.05, 0.1, M.pin));
    // the latch, laid out in the shut pose: pivot on link 2, a tail reaching to the plunger, a hook over link 1's pin
    const P_ON = pinP(TH_ON), Q_ON = pinQ(alphaLatched(P_ON)), K_ON = kneeOf(P_ON, Q_ON);
    const A2_ON = angOf(sub(Q_ON, K_ON));
    const toL2 = (w) => rot(sub(w, K_ON), -A2_ON);
    const LP = toL2(add(K_ON, mul(sub(Q_ON, K_ON), 0.13 / L1)));
    const TAIL = toL2([PL_REST + 0.055, YC]);
    const HOOK = toL2(add(K_ON, mul(sub(P_ON, K_ON), HOOK_S / L1)));
    const latchG = new THREE.Group(); latchG.position.set(LP[0], LP[1], 0); l2G.add(latchG);
    { const tl = sub(TAIL, LP), hk = sub(HOOK, LP);
      latchG.add(slab(barOut([0, 0], tl, 0.04), 0.09, 0.13, M.latch, 0.005));
      latchG.add(slab(barOut([0, 0], hk, 0.04), 0.09, 0.13, M.latch, 0.005));
      // the hook's nose wraps the far side of the pin
      const hn = mul(hk, 1 / len(hk)), hp = [-hn[1], hn[0]];
      latchG.add(slab(barOut(add(hk, mul(hp, -0.05)), add(hk, add(mul(hn, 0.05), mul(hp, -0.05))), 0.028), 0.09, 0.13, M.latch, 0.004));
      // a tab at the tail end, deep enough to meet the plunger
      latchG.add(slab(barOut(add(tl, mul(tl, -0.06 / len(tl))), tl, 0.045), -0.03, 0.09, M.latch, 0.004));
      latchG.add(pinZ(0, 0, 0.028, 0.08, 0.14, M.pin)); }
    const LATCH_SWING = -21;                                 // degrees: knocked clockwise, the hook lifts off the pin

    stage.floor.position.y = -2.2;

    // ------------------------------------------------------------------ annotations
    const glow = () => mat.glow();
    const ACC = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.0), RED = col(C.stop).multiplyScalar(2.3);
    // the current: green beads along the path through the breaker (shown while the contacts touch)
    const flowPts = [[-0.7, 1.12], [-0.66, 0.7], [-0.52, 0.3], [-0.45, 0.06], [-0.6, YC + 0.17], [-0.92, YC + 0.17], [-1.07, -0.3], [-1.08, -0.62], [-1.0, -0.88],
      [-0.8, -0.9], [FIX[0], FIX[1] - 0.02], [FIX[0] + 0.05, FIX[1] + 0.08], [-0.2, A[1] + 0.06], [0.3, A[1] + 0.05], [0.5, -0.86], [0.42, -1.02], [0.33, -1.14]].map(([x, y]) => V3(x, y, 0.2));
    const flowCurve = new THREE.CatmullRomCurve3(flowPts, false, 'catmullrom', 0.3);
    const current = P.flow(flowCurve, { count: 34, size: 0.03, color: C.go, intensity: 2.0 }); current.renderOrder = 11; scene.add(current);
    // the blocked marker in the gap: a red bar with a white core
    const gapG = new THREE.Group(); scene.add(gapG);
    const gapRed = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.06, 0.01), glow()); gapRed.renderOrder = 12; gapG.add(gapRed);
    const gapCore = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.018, 0.01), glow()); gapCore.renderOrder = 13; gapCore.position.z = 0.005; gapG.add(gapCore);
    gapCore.material.color.set('#ffffff');
    // rings: the knee joint, the contacts
    const ringK = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.013, 10, 48), glow()); ringK.renderOrder = 13; scene.add(ringK);
    const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 10, 48), glow()); ringC.renderOrder = 13; scene.add(ringC);
    const ringS = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.014, 10, 64), glow()); ringS.renderOrder = 13; scene.add(ringS);
    // arrows: the thumb holding the switch on (yellow)
    const mkArrow = (o = {}) => { const m = glow(); const a = P.arrow(m, { shaft: 0.03, head: 0.085, headLength: 0.17, ...o }); a.traverse((x) => { x.renderOrder = 14; }); a.m = m; scene.add(a); return a; };
    const thumb = mkArrow();
    const springArrow = mkArrow({ shaft: 0.026, head: 0.075, headLength: 0.15 });   // the spring's push (green, payoff)

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY YOUR THUMB'], [["CAN'T", 'accent'], ' WIN']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:switch') - 0.05, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let PS = pose(0);
    const kneeAnchor = () => V3(PS.K[0], PS.K[1], 0.1);
    const latchAnchor = () => { const a2 = angOf(sub(PS.Q, PS.K)); const w = add(PS.K, rot(add(LP, rot(mul(sub(TAIL, LP), 0.55), PS.latch * LATCH_SWING)), a2)); return V3(w[0], w[1], 0.12); };
    overlay.label({ text: 'Knee', color: C.cold, anchor: kneeAnchor, at: [800, 1060], from: tKnee, to: T.problem - 0.1 });
    overlay.label({ text: 'Latch', color: C.hot, anchor: latchAnchor, at: [270, 470], from: cue('problem:latch') - 0.08, to: T.close - 0.1 });
    overlay.label({ text: 'Contacts', anchor: [FIX[0], FIX[1] + 0.02, 0.06], at: [300, 1110], from: tContactsC, to: T.trip - 0.1 });
    overlay.label({ text: 'Spring', anchor: () => V3(SPR_X + 0.08, lerp(SPR_Y0, springTop(PS.al)[1], 0.55), 0.06), at: [760, 1110], from: tSpringC, to: T.trip - 0.1 });
    overlay.label({ text: 'Trip coil', anchor: [-0.72, YC + 0.16, 0.12], at: [330, 440], from: tCoil, to: T.fold - 0.1 });

    // ------------------------------------------------------------------ camera
    const WIDE0 = { center: [0.05, -0.05, 0], width: 3.55, az: -18, el: 8 };
    const PART_A = { center: [0.25, -0.12, 0], width: 2.95, az: 24, el: 8 };
    const PROB_A = { center: [0.3, -0.15, 0], width: 2.6, az: -24, el: 6 };
    const CLOSE_A = { center: [-0.05, -0.3, 0], width: 3.3, az: 16, el: 8 };
    const TRIP_A = { center: [-0.4, -0.1, 0], width: 2.5, az: -28, el: 8 };
    const FOLD_A = { center: [0.45, 0.0, 0], width: 2.7, az: 22, el: 6 };
    const PAY_A = { center: [-0.25, -0.45, 0], width: 2.9, az: -16, el: 10 };
    const TWIST_A = { center: [0.1, -0.05, 0], width: 3.6, az: 26, el: 4 };
    const shots = [
      [0, WIDE0],
      [T.part - 0.25, { center: [0.05, -0.05, 0], width: 3.45, az: -10, el: 8 }, 'outCubic'],
      ...whipOut(T.part, { center: [0.05, -0.05, 0], width: 3.43, az: -8, el: 8 }, 40),
      ...whipIn(T.part, PART_A, -45),
      [tJointed, { center: [0.42, -0.08, 0], width: 2.55, az: 20, el: 7 }, 'inOut'],
      [T.problem - 0.2, { center: [0.38, -0.12, 0], width: 2.45, az: 15, el: 7 }, 'linear'],
      ...whipOut(T.problem, { center: [0.38, -0.12, 0], width: 2.42, az: 13, el: 7 }, -40),
      ...whipIn(T.problem, PROB_A, 45),
      [tBackOff[1], { center: [0.25, -0.12, 0], width: 2.45, az: -17, el: 6 }, 'inOut'],
      [T.close - 0.2, { center: [0.2, -0.12, 0], width: 2.35, az: -13, el: 6 }, 'linear'],
      ...whipOut(T.close, { center: [0.2, -0.12, 0], width: 2.33, az: -11, el: 6 }, 40),
      ...whipIn(T.close, CLOSE_A, -45),
      [tShut, { center: [-0.1, -0.35, 0], width: 3.15, az: 10, el: 8 }, 'inOut'],
      [T.trip - 0.2, { center: [-0.1, -0.38, 0], width: 3.08, az: 7, el: 8 }, 'linear'],
      ...whipOut(T.trip, { center: [-0.1, -0.38, 0], width: 3.06, az: 5, el: 8 }, -40),
      ...whipIn(T.trip, TRIP_A, 45),
      [tCoil, { center: [-0.42, -0.1, 0], width: 2.4, az: -21, el: 7 }, 'inOut'],
      [T.fold - 0.2, { center: [-0.3, -0.15, 0], width: 2.35, az: -15, el: 7 }, 'linear'],
      ...whipOut(T.fold, { center: [-0.3, -0.15, 0], width: 2.33, az: -13, el: 7 }, 40),
      ...whipIn(T.fold, FOLD_A, -45),
      [tNothing, { center: [0.5, 0.05, 0], width: 2.55, az: 15, el: 6 }, 'inOut'],
      [T.payoff - 0.2, { center: [0.48, 0.05, 0], width: 2.5, az: 12, el: 6 }, 'linear'],
      ...whipOut(T.payoff, { center: [0.48, 0.05, 0], width: 2.48, az: 10, el: 6 }, -40),
      ...whipIn(T.payoff, PAY_A, 45),
      [tOpenW, { center: [-0.25, -0.45, 0], width: 2.75, az: -10, el: 9 }, 'inOut'],
      [T.twist - 0.2, { center: [-0.25, -0.45, 0], width: 2.7, az: -7, el: 9 }, 'linear'],
      ...whipOut(T.twist, { center: [-0.25, -0.45, 0], width: 2.68, az: -5, el: 9 }, 40),
      ...whipIn(T.twist, TWIST_A, -45),
      [tJam, { center: [0.1, -0.05, 0], width: 3.5, az: 19, el: 5 }, 'inOut'],
      [T.loop - 0.2, { center: [0.08, -0.05, 0], width: 3.52, az: 15, el: 6 }, 'linear'],
      ...whipOut(T.loop, { center: [0.08, -0.05, 0], width: 3.5, az: 13, el: 6 }, -40),
      ...whipIn(T.loop, { center: [0.05, -0.05, 0], width: 3.55, az: -2, el: 8 }, 45),
      [T.end, WIDE0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const setRing = (m, p, z, a, color, k = 1) => { m.visible = a > 0.01; m.position.set(p[0], p[1], z); m.material.opacity = a; m.material.color.copy(color).multiplyScalar(k); };
    const placeLink = (g, p, q) => { g.position.set(p[0], p[1], 0); g.rotation.z = angOf(sub(q, p)) * DEG; };

    function update(t) {
      const ps = pose(t); PS = ps;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tTrip + 0.2, 0.02, 0.3) + shake(t, tShut, 0.012, 0.25) + shake(t, tKnock[1], 0.012, 0.25) + shake(t, tSnap + 0.12, 0.024, 0.32) + shake(t, tLetGo[1], 0.014, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([0.0, -0.1, 0], 3.6, [3.0, 8.0, 7.0]);

      // the glass move: near half solid at frame 0, glass by 0.6 s, solid again in the last second
      let solid = 0;
      if (t < 2) solid = 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut'));
      else if (t >= T.loop) solid = 0.94 * ramp(t, T.loop + 0.5, T.end, 'inOut');
      setOpacity(M.houseFront, solid);
      for (const m of frontMeshes) m.visible = solid > 0.004;

      // parts
      swG.rotation.z = ps.th * DEG;
      armG.rotation.z = ps.al * DEG;
      placeLink(l1G, ps.P, ps.K);
      placeLink(l2G, ps.K, ps.Q);
      latchG.rotation.z = ps.latch * LATCH_SWING * DEG;
      plunger.position.x = PL_STROKE * ps.plunger;
      const st = springTop(ps.al);
      spring.setLength(st[1] - SPR_Y0);

      // glows
      M.link.emissiveIntensity = 0.12 + 0.9 * window01(t, tJointed, T.problem, 0.2, 0.3) + 0.6 * pulse(t, tKnee + 0.1, 0.4)
        + 0.6 * window01(t, tStiff, T.close, 0.15, 0.2) + 0.7 * window01(t, tStiffC, tShut + 0.4, 0.15, 0.3) + 0.7 * window01(t, tKneeF, tNothing, 0.12, 0.3) + 0.9 * pulse(t, tFree + 0.15, 0.5);
      M.latch.emissiveIntensity = 0.12 + 0.9 * window01(t, cue('problem:latch') - 0.1, T.close, 0.12, 0.2) + 0.9 * window01(t, cue('trip:latch') - 0.1, T.fold, 0.1, 0.2);
      M.silver.emissiveIntensity = 0.6 * window01(t, tContactsP, tContactsP + 1.1, 0.12, 0.4) + 0.6 * window01(t, tContactsC, tShut + 0.8, 0.12, 0.4) + 0.4 * window01(t, cue('payoff:contacts') - 0.05, T.twist, 0.12, 0.3);
      M.spring.emissiveIntensity = 0.55 * window01(t, tSpringC, T.trip, 0.12, 0.2) + 0.55 * window01(t, cue('payoff:spring') - 0.05, tOpenW, 0.1, 0.3);
      const fault = t >= T.trip && t < T.fold ? window01(t, tFault, tKnock[0] + 0.1, 0.12, 0.05) : 0;
      M.coil.emissiveIntensity = 0.55 * window01(t, tCoil, tKnock[1] + 0.3, 0.12, 0.3) + 0.4 * fault * (0.5 + 0.5 * Math.sin(t * 40));

      // the current: flows while the contacts touch; a fault makes it race
      const shutA = shutness(ps.al);
      const fill = t >= T.close && t < T.trip ? ramp(t, tShut - 0.05, tShut + 0.45, 'linear') : 1;
      current.update(t, { speed: 0.32 + 0.9 * fault, amount: shutA * fill });
      current.material.color.copy(col(C.go)).multiplyScalar(2.0 + 0.5 * fault);
      current.visible = shutA * fill > 0.01;

      // the blocked marker in the gap, after a trip
      const gA = Math.max(t < T.part ? ramp(t, tTrip + 0.2, tTrip + 0.35) : 0,
        t >= T.payoff && t < T.loop ? window01(t, tSnap + 0.12, T.loop - 0.05, 0.12, 0.25) : 0);
      gapG.visible = gA > 0.01;
      if (gapG.visible) {
        const tip = armToWorld([LA - 0.07, 0.08], ps.al);
        gapG.position.set(FIX[0], (FIX[1] + 0.03 + tip[1]) / 2, 0.22);
        gapRed.material.opacity = gA; gapCore.material.opacity = gA;
        gapRed.material.color.copy(RED).multiplyScalar(1 + 0.5 * pulse(t, tSnap + 0.2, 0.4) + 0.3 * (pulse(t, tThumb + 0.1, 0.3) + pulse(t, tTape + 0.1, 0.3) + pulse(t, tJam + 0.1, 0.3)));
      }

      // rings
      const kA = Math.max(t >= T.part && t < T.problem ? window01(t, tKnee, T.problem, 0.12, 0.2) : 0,
        t >= T.problem && t < T.close ? window01(t, tFoldPush[0], tBackOff[1], 0.12, 0.3) : 0,
        t >= T.fold && t < T.payoff ? window01(t, tKneeF, tNothing + 0.3, 0.12, 0.3) : 0);
      setRing(ringK, ps.K, 0.16, kA, ACC, 1 + 0.6 * pulse(t, tKnee + 0.12, 0.4) + 0.5 * pulse(t, cue('problem:folds'), 0.4) + 0.5 * pulse(t, tKneeF + 0.15, 0.4));
      const cA = t >= T.part && t < T.problem ? window01(t, tContactsP, tContactsP + 1.1, 0.12, 0.4) : 0;
      setRing(ringC, [FIX[0], FIX[1] + 0.02], 0.16, cA, ACC, 1 + 0.5 * pulse(t, tContactsP + 0.15, 0.4));
      const sA = t >= T.part && t < T.problem ? window01(t, tSwitchP, tContactsP + 0.2, 0.12, 0.3) : 0;
      setRing(ringS, H, 0.16, sA, ACC, 1 + 0.5 * pulse(t, tSwitchP + 0.15, 0.4));

      // the thumb (yellow arrow) on the switch's underside
      const thA = Math.max(t < T.part ? 1 : 0,
        t >= T.problem && t < T.close ? window01(t, tFoldPush[0] - 0.2, tBackOff[0] + 0.05, 0.15, 0.15) : 0,
        t >= T.close && t < T.trip ? window01(t, tPush[0] - 0.25, tShut + 0.3, 0.15, 0.25) : 0,
        t >= T.fold && t < T.payoff ? window01(t, T.fold + 0.15, T.payoff + 0.2, 0.2, 0.01) : 0,
        t >= T.payoff && t < T.twist ? 1 : 0,
        t >= T.twist && t < T.loop ? 1 - ramp(t, tLetGo[0] - 0.05, tLetGo[0] + 0.12) : 0,
        t >= T.loop ? ramp(t, T.loop + 0.15, tPushL[0]) : 0);
      const push = 0.1 * (pulse(t, cue('fold:pushing'), 0.35) + pulse(t, tThumb + 0.05, 0.3) + pulse(t, tTape + 0.05, 0.3) + pulse(t, tJam + 0.05, 0.3));
      const under = add(H, rot([0.66, -0.075], ps.th));
      thumb.setFromTo([under[0], under[1] - 0.6 + push, 0.16], [under[0], under[1] - 0.02, 0.16], thA);
      thumb.m.opacity = thA; thumb.m.color.copy(ACC).multiplyScalar(1 + 2.5 * push);
      thumb.visible = thA > 0.01;

      // the spring's push (green), payoff: it drives the arm up
      const spA = t >= T.payoff && t < T.twist ? window01(t, cue('payoff:spring') - 0.1, tOpenW + 0.2, 0.12, 0.3) : 0;
      if (spA > 0.01) { springArrow.setFromTo([SPR_X - 0.22, st[1] - 0.45, 0.2], [SPR_X - 0.22, st[1] + 0.02, 0.2], spA); springArrow.m.color.copy(GREEN); }
      springArrow.m.opacity = spA; springArrow.visible = spA > 0.01;
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    /** First moment in [t0, t1] where the contacts part or meet. */
    const contactEdge = (t0, t1) => { const st = (t) => shutness(pose(t).al) > 0.5; for (let t = t0; t < t1; t += 1 / 240) if (st(t) !== st(t + 1 / 240)) return t + 1 / 240; return t0; };
    // hook
    S(0.0, 'shimmer', -8);
    S(tTrip - 0.04, 'click', -8, { pitch: 1.3 });
    S(contactEdge(tTrip, tTrip + 0.4), 'thunk', -8);
    S(tTrip + 0.24, 'buzz', -15);
    // part
    cutWhoosh(T.part);
    S(tSwitchP + 0.05, 'tick', -13);
    S(tContactsP + 0.1, 'tick', -12, { pitch: 1.3 });
    S(tJointed + 0.1, 'tick', -13, { pitch: 0.9 });
    S(tKnee, 'pop', -12);
    // problem
    cutWhoosh(T.problem);
    S(tFoldPush[0], 'slide', -12, { dur: tFoldPush[1] - tFoldPush[0] });
    S(cue('problem:easily'), 'buzz', -15);
    S(tBackOff[0], 'slide', -14, { dur: tBackOff[1] - tBackOff[0] });
    S(tLatchIn[1] - 0.04, 'click', -8, { pitch: 1.2 });
    S(cue('problem:latch') - 0.08, 'pop', -13);
    S(tStiff + 0.1, 'tick', -13, { pitch: 1.4 });
    // close
    cutWhoosh(T.close);
    S(tPush[0], 'slide', -12, { dur: tPush[1] - tPush[0] });
    S(contactEdge(tPush[0], tPush[1] + 0.1), 'clunk', -9);
    S(tContactsC, 'pop', -13);
    S(tSpringC, 'pop', -13, { pitch: 0.9 });
    // trip
    cutWhoosh(T.trip);
    S(tFault, 'buzz', -12);
    S(tCoil, 'pop', -13);
    S(tFire[0], 'slide', -14, { dur: tFire[1] - tFire[0] });
    S(tKnock[0] + 0.06, 'click', -6, { pitch: 1.1 });
    S(tKnock[1], 'thunk', -11);
    // fold + payoff
    cutWhoosh(T.fold);
    S(tFoldStart, 'slide', -13, { dur: tNothing - tFoldStart });
    S(cue('fold:nothing') + 0.1, 'tick', -12, { pitch: 0.8 });
    cutWhoosh(T.payoff);
    S(contactEdge(tSnap - 0.1, tSnap + 0.3) - 0.02, 'whoosh', -15, { dur: 0.3 });
    S(tSnap + 0.13, 'thunk', -7);
    S(cue('payoff.end') + 0.03, 'ding', -10);
    // twist
    cutWhoosh(T.twist);
    S(tFree + 0.1, 'tick', -12, { pitch: 1.2 });
    for (const tt of [tThumb, tTape, tJam]) S(tt + 0.08, 'tick', -13, { pitch: 0.9 });
    S(tLetGo[1], 'clunk', -10);
    S(tRelatch[1], 'click', -9, { pitch: 1.2 });
    // loop
    cutWhoosh(T.loop);
    S(tPushL[0] + 0.05, 'slide', -14, { dur: tPushL[1] - tPushL[0] - 0.05 });

    return { update, sounds };
  },
};
