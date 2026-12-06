// Episode 007 — the escalator comb plate and its safety switch (comb impact device).
// One model of an escalator's top landing: the step band (cleated treads, orange) comes up the incline, runs
// flat and slides under the comb plate (blue), whose teeth sit in the cleat grooves; the plate rests on side
// rails, held forward by a spring, and a striker under its side edge faces the plunger of a safety switch
// (teal). Two views, joined by whip-pans: a three-quarter view from the stairs (A) and a side view through the
// glass skirt (B). Step motion is one function of time (run, brake, stand, run again), the coin and the shoe
// ride the same chain coordinate, and the plunger travel is computed from the plate's real position.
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

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), sweep: cue('sweep'), problem: cue('problem') - 0.05, float: cue('float'), shove: cue('shove'),
      switch: cue('switch'), payoff: cue('payoff') - 0.05, twist: cue('twist') - 0.05, loop: cue('loop') - 0.05, end: duration,
    };
    const tWatch = cue('hook:watching');
    const tCleats = cue('part:cleats') - 0.05;
    const tTeeth = cue("part:comb's") - 0.05;
    const tGuide = cue('sweep:guide');
    const tFloor = cue('sweep:floor') + 0.05;
    const tWedged = cue('problem:wedged') + 0.05;
    const tPlate = cue('float:comb') - 0.05;
    const tBolted = cue('float:bolted') - 0.05;
    const tMove = cue('float:move') - 0.1;
    const tJams = cue('shove:jams');
    const tShoves = cue('shove:shoves') - 0.05;
    const tBack = cue('shove:back');
    const tUp = cue('shove:up');
    const tTrips = cue('switch:trips') + 0.05;
    const tSafety = cue('switch:safety') - 0.05;
    const tCuts = cue('payoff:cuts') + 0.05;
    const tStops = cue('payoff:stops') + 0.2;
    const tBolt0 = cue('twist:comb') - 0.1, tBolt1 = cue('twist:solid') + 0.1;
    const tGo = cue('twist:step') - 0.15;
    const tPull = cue('twist:pulling');

    // ------------------------------------------------------------------ dimensions (1 unit = 1 m)
    const D = 0.4;                          // step depth = chain pitch
    const HW = 0.5;                         // half the step width
    const XF = -1.0, RT = 1.5, ANG = Math.PI / 6, LARC = RT * ANG;   // flat run starts at XF; transition arc; 30° incline
    const S_MIN = -8.0, S_MAX = 0.95;       // chain range where steps are drawn (beyond: hidden under the landing / off frame)
    const X_TIP = -0.13, Y_TIP = -0.008, Y_TOP = 0.03;   // comb tooth tips (in the grooves) and the plate's top
    const PIV = [0.38, -0.01];              // the comb plate's rear bottom edge (its pivot when it lifts)
    const PLUNGER0 = 0.38;                  // plunger tip at rest; the striker's rear face sits 0.03 in front of it
    const V0 = 0.5;                         // 0.5 m/s

    // ------------------------------------------------------------------ the step chain: one function of time
    const ACC = 0.5;
    function sRaw(t) {
      let s = V0 * Math.min(t, tCuts);
      if (t > tCuts) { const Dd = tStops - tCuts, u = Math.min(t, tStops) - tCuts; s += V0 * (u - u * u / (2 * Dd)); }
      if (t > tGo) { const u = Math.min(t, tGo + ACC) - tGo; s += V0 * u * u / (2 * ACC); if (t > tGo + ACC) s += V0 * (t - tGo - ACC); }
      return s;
    }
    const rEnd = ((sRaw(T.end) % D) + D) % D;
    const dLoop = rEnd > D / 2 ? D - rEnd : -rEnd;           // tiny correction so the last frame matches frame 0
    const sAt = (t) => sRaw(t) + dLoop * ramp(t, T.loop, T.end, 'inOut');
    const moving = (t) => t < tStops || t > tGo;

    // back-edge top point of a step at chain coordinate s (flat run: x = s, y = 0)
    const A0 = [XF - RT * Math.sin(ANG), -RT + RT * Math.cos(ANG)];
    function Q(s) {
      if (s >= XF) return [s, 0];
      if (s >= XF - LARC) { const a = (XF - s) / RT; return [XF - RT * Math.sin(a), -RT + RT * Math.cos(a)]; }
      const u = XF - LARC - s; return [A0[0] - u * Math.cos(ANG), A0[1] - u * Math.sin(ANG)];
    }
    // the path sampled for skirts, truss and handrail
    const pathPts = (s0, s1, dy = 0, n = 60) => { const out = []; for (let i = 0; i <= n; i++) { const p = Q(lerp(s0, s1, i / n)); out.push([p[0], p[1] + dy]); } return out; };

    // ------------------------------------------------------------------ comb plate state
    // pushed back on "shoves ... back", lifted on "up", pushed the last bit onto the plunger on "trips";
    // bolted at rest in the twist; at rest again for the loop.
    function combState(t) {
      if (t >= T.twist) return { dx: 0, dy: 0, th: 0 };
      const dx = 0.03 * ramp(t, tShoves, tBack + 0.15, 'inOut') + 0.024 * ramp(t, tTrips - 0.28, tTrips, 'inOut');
      const up = ramp(t, tUp - 0.15, tUp + 0.25, 'inOut');
      return { dx, dy: 0.012 * up, th: -0.04 * up };
    }
    // world x of a point given in comb-local coordinates relative to the pivot
    const combX = (st, lx, ly) => PIV[0] + st.dx + lx * Math.cos(st.th) - ly * Math.sin(st.th);
    const strikerX = (st) => combX(st, -0.03, -0.11);
    const press = (st) => clamp(strikerX(st) - PLUNGER0, 0, 0.03);

    // ------------------------------------------------------------------ materials
    const M = {
      tread: mat.signal(C.hot, 0.04),
      stepFrame: mat.darkSteel(),
      comb: mat.signal(C.cold, 0.06),
      landing: mat.metal('#9aa2b0', 0.38),
      rail: mat.metal('#7d8696', 0.38),
      truss: mat.metal('#343a46', 0.55),
      skirtSolid: mat.metal('#8f98a8', 0.34, { transparent: true }),
      skirtGhost: mat.ghost(C.ghost, 0.05, 0.5),
      farSkirt: mat.metal('#6f7887', 0.4),
      balGlass: mat.glass('#cfe6ff', 0.12),
      handrail: mat.rubber('#1d2028'),
      switchBody: mat.signal(C.air, 0.08),
      plunger: mat.metal('#d9dde3', 0.25),
      spring: mat.steel(),
      coin: mat.brass(),
      sole: mat.rubber('#2a2f3a'),
      upper: mat.plastic('#a3acbd', 0.5),
      bolt: mat.metal('#c9ced6', 0.3),
    };
    M.skirtSolid.depthWrite = false;
    const box = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.006) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    // a side profile (xy outline) extruded across z from z0 to z1
    const slab = (parent, outline, z0, z1, m, bevel = 0) => {
      const e = P.extrude(outline, z1 - z0, m, { bevel, center: false }); e.position.z = z0; parent.add(e); return e;
    };

    stage.floor.visible = false;

    // ================================================================== THE STEPS
    // tread: the cleat profile (ridges along the travel direction) extruded along x
    const PITCH = 0.05, WR = 0.022, NR = 20;
    const ridgeZ = (k) => -HW + PITCH / 2 + PITCH * k;
    const treadOutline = [[-HW, -0.045], [HW, -0.045], [HW, -0.024]];
    for (let k = NR - 1; k >= 0; k--) { const z = ridgeZ(k); treadOutline.push([z + WR / 2, -0.024], [z + WR / 2, 0], [z - WR / 2, 0], [z - WR / 2, -0.024]); }
    treadOutline.push([-HW, -0.024]);
    const treadGeo = new THREE.ExtrudeGeometry(new THREE.Shape(treadOutline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: D - 0.006, bevelEnabled: false });
    const sideOutline = [[0, -0.045], [D - 0.006, -0.045], [D - 0.006, -0.075], [0.07, -0.25], [0, -0.25]];
    const NSTEP = Math.ceil((S_MAX - S_MIN) / D) + 1;
    const steps = [];
    for (let i = 0; i < NSTEP; i++) {
      const g = new THREE.Group(); scene.add(g);
      const tr = P.mesh(treadGeo, M.tread); tr.rotation.y = Math.PI / 2; g.add(tr);       // local z (extrusion) -> world x
      box(g, 0.0, 0.022, -0.25, -0.04, -HW + 0.01, HW - 0.01, M.stepFrame, 0.004);       // riser
      for (const z of [-HW + 0.005, HW - 0.025]) slab(g, sideOutline, z, z + 0.02, M.stepFrame);
      box(g, 0.02, 0.07, -0.25, -0.2, -HW + 0.02, HW - 0.02, M.stepFrame, 0.006);         // cross member at the trailing wheels
      steps.push(g);
    }

    // ================================================================== FIXED STRUCTURE
    const fixed = new THREE.Group(); scene.add(fixed);
    // truss under the incline and the flat run, up to the landing pit
    {
      const top = pathPts(S_MIN - 1, 0.62, -0.3);
      const bot = pathPts(S_MIN - 1, 0.62, -0.75).reverse();
      slab(fixed, [...top, ...bot], -0.66, 0.66, M.truss);
    }
    // landing pit: walls and floor (the steps run on underneath, out of sight)
    box(fixed, 0.6, 2.3, -0.95, -0.012, 0.62, 0.68, M.truss, 0.01);
    box(fixed, 0.6, 2.3, -0.95, -0.012, -0.68, -0.62, M.truss, 0.01);
    box(fixed, 0.6, 2.3, -0.99, -0.95, -0.68, 0.68, M.truss, 0.01);
    // landing floor plate
    box(fixed, 0.44, 2.3, -0.012, Y_TOP, -0.72, 0.72, M.landing, 0.006);
    // side rails the comb plate rests on
    for (const s of [1, -1]) box(fixed, -0.2, 0.6, -0.06, -0.012, s > 0 ? 0.56 : -0.66, s > 0 ? 0.66 : -0.56, M.rail, 0.004);
    // switch post, switch body (fixed) under the near rail
    box(fixed, 0.55, 0.59, -0.3, -0.012, 0.5, 0.6, M.rail, 0.004);
    const swBody = box(fixed, 0.41, 0.55, -0.17, -0.08, 0.505, 0.56, M.switchBody, 0.008);
    void swBody;
    const plunger = P.axisCylinder(0.011, 0, 1, M.plunger, { seg: 24 }); plunger.position.set(0, -0.125, 0.533); fixed.add(plunger);
    const spring = P.spring({ radius: 0.013, wire: 0.0035, turns: 9, length: 0.2, material: M.spring }); spring.rotation.z = -Math.PI / 2; spring.position.set(0.35, -0.05, 0.533); fixed.add(spring);

    // skirts: near (solid at frame 0, glass after the glass move), far (solid) with glass balustrade and handrail
    const skirtOutline = (() => {
      const top = pathPts(S_MIN - 1, -0.25, 0.15).concat([[-0.12, 0.04], [0.6, 0.04]]);
      const bot = pathPts(S_MIN - 1, 0.6, -0.32).reverse();
      return [...top, ...bot];
    })();
    slab(fixed, skirtOutline, 0.66, 0.68, M.skirtSolid);
    slab(fixed, skirtOutline, 0.66, 0.68, M.skirtGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    slab(fixed, skirtOutline, -0.68, -0.66, M.farSkirt);
    {
      const top = pathPts(S_MIN - 1, 0.55, 0.9).concat([[1.0, 0.92]]);
      const bot = pathPts(S_MIN - 1, -0.25, 0.15).concat([[-0.12, 0.04], [1.0, 0.04]]).reverse();
      const bal = slab(fixed, [...top, ...bot], -0.675, -0.665, M.balGlass); bal.castShadow = false;
      const rail = pathPts(S_MIN - 1, 0.55, 0.95, 50).map(([x, y]) => [x, y, -0.67]);
      for (let i = 0; i <= 12; i++) { const a = Math.PI / 2 - (i / 12) * Math.PI; rail.push([1.0 + 0.13 * Math.cos(a), 0.82 + 0.13 * Math.sin(a), -0.67]); }
      rail.push([0.82, 0.69, -0.67]);
      fixed.add(P.tube(rail.map((p) => V3(...p)), 0.032, M.handrail, { segments: 400 }));
    }

    // ================================================================== THE COMB PLATE (moves as one)
    const comb = new THREE.Group(); scene.add(comb);
    const combBody = new THREE.Group(); combBody.position.set(-PIV[0], -PIV[1], 0); comb.add(combBody);   // children in world coords at rest
    box(combBody, 0.0, 0.38, -0.01, Y_TOP, -0.62, 0.62, M.comb, 0.006);                                    // the plate
    for (let k = 0; k < NR - 1; k++) {                                                                       // a tooth in every groove
      const zc = ridgeZ(k) + PITCH / 2;
      slab(combBody, [[0.01, Y_TOP], [0.01, -0.01], [X_TIP + 0.012, -0.02], [X_TIP, Y_TIP - 0.004], [X_TIP + 0.01, Y_TIP + 0.002]], zc - 0.008, zc + 0.008, M.comb);
    }
    for (const s of [1, -1]) box(combBody, 0.3, 0.35, -0.15, -0.01, s > 0 ? 0.515 : -0.55, s > 0 ? 0.55 : -0.515, M.comb, 0.004);   // strikers
    // bolts for the twist (hypothetical: the plate bolted down solid)
    const bolts = [];
    for (const x of [0.08, 0.3]) for (const z of [0.6, -0.6]) {
      const b = new THREE.Group(); scene.add(b);
      const head = P.mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.014, 6), M.bolt); head.position.y = 0.007; b.add(head);
      const shank = P.mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.09, 16), M.bolt); shank.position.y = -0.045; b.add(shank);
      bolts.push({ g: b, x, z });
    }

    // ================================================================== THE COIN AND THE SHOE
    const coin = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.008, 40), M.coin); scene.add(coin);
    const COIN_Z = -0.24, COIN_R = 0.035;
    const shoe = new THREE.Group(); scene.add(shoe);
    const SHOE_Z = 0.2, SHOE_L = 0.3;
    {
      const sole = P.extrude(P.roundRect(0.0, 0.0, SHOE_L, 0.026, 0.012), 0.1, M.sole, { bevel: 0.008 }); sole.position.set(0, 0.008, 0); shoe.add(sole);
      const up = [[0.02, 0.03], [0.285, 0.03], [0.3, 0.05], [0.275, 0.078], [0.2, 0.1], [0.12, 0.112], [0.06, 0.122], [0.012, 0.118], [0.0, 0.09]];
      const upper = P.extrude(up, 0.085, M.upper, { bevel: 0.014 }); upper.position.set(0, 0.008, 0); shoe.add(upper);
    }
    // chain offsets so the coin's edge reaches the tooth tips just before "guide" and the shoe's toe on "wedged"
    const coinS0 = (X_TIP - COIN_R - 0.004) - sAt(tGuide - 0.35);
    const shoeTip = X_TIP + 0.015;
    const shoeS0 = (shoeTip - SHOE_L - 0.022) - sAt(tWedged - 0.2);
    const toothTopY = (x) => (x >= 0 ? Y_TOP : x <= X_TIP ? Y_TIP : lerp(Y_TIP, Y_TOP, (x - X_TIP) / -X_TIP));

    // ================================================================== ANNOTATIONS
    const glowBox = (w, h, d) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.renderOrder = 10; scene.add(o); return o; };
    const glowRing = (r, tube) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), m); o.renderOrder = 10; scene.add(o); return o; };
    const tipLine = glowBox(0.012, 0.012, 2 * HW);                                   // "look here": the tooth tips
    const coinRing = glowRing(0.06, 0.006); coinRing.rotation.x = Math.PI / 2;      // green: guided onto the floor
    const wedgeRing = glowRing(0.055, 0.011), wedgeCore = glowRing(0.055, 0.0035); wedgeCore.renderOrder = 11;
    const stopBar = glowBox(0.055, 0.014, 2 * HW + 0.08), stopCore = glowBox(0.012, 0.014, 2 * HW + 0.04); stopCore.renderOrder = 11;
    const tripRing = glowRing(0.03, 0.005); tripRing.rotation.y = Math.PI / 2;
    const boltRings = bolts.map(() => { const r = glowRing(0.036, 0.0055); r.rotation.x = Math.PI / 2; return r; });
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mBack = arrowMat(C.accent), mUp = arrowMat(C.accent), mPush = arrowMat(C.accent);
    const aBack = P.arrow(mBack, { shaft: 0.009, head: 0.026, headLength: 0.055 }); scene.add(aBack);
    const aUp = P.arrow(mUp, { shaft: 0.009, head: 0.026, headLength: 0.055 }); scene.add(aUp);
    const aPush = P.arrow(mPush, { shaft: 0.011, head: 0.03, headLength: 0.065 }); scene.add(aPush);
    for (const a of [aBack, aUp, aPush]) a.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT ARE THESE'], [['TEETH', 'accent'], ' FOR?']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:watching') - 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    overlay.label({ text: 'Cleats', color: C.hot, anchor: () => V3(-0.62, 0.0, 0.3), at: [300, 1120], from: tCleats, to: tTeeth - 0.1 });
    overlay.label({ text: 'Comb', color: C.cold, anchor: () => V3(-0.05, 0.02, 0.33), at: [790, 560], from: tTeeth, to: T.sweep + 0.6 });
    overlay.label({ text: 'Comb plate', color: C.cold, anchor: () => V3(0.22 + combState(lastT).dx, Y_TOP + combState(lastT).dy, 0.45), at: [700, 480], from: tPlate, to: T.shove - 0.1 });
    overlay.label({ text: 'Safety switch', color: C.air, anchor: () => V3(0.5, -0.08, 0.56), at: [560, 1120], from: tSafety, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.32, -0.02, 0.05], width: 2.3, az: -40, el: 24 };
    const B_IN = { center: [-0.12, -0.04, 0.15], width: 1.15, az: -6, el: 14 };
    const A_WIDE = { center: [-0.5, -0.1, 0.05], width: 2.4, az: -36, el: 20 };
    const B_TW = { center: [-0.02, -0.03, 0.2], width: 1.02, az: -4, el: 14 };
    const SW = { center: [0.4, -0.1, 0.5], width: 0.72, az: 16, el: 6 };
    const shots = [
      [0, A_OPEN],
      [2.6, { center: [-0.27, -0.02, 0.05], width: 2.05, az: -34, el: 22 }, 'inOut'],
      [tCleats - 0.5, { center: [-0.32, 0.0, 0.1], width: 1.25, az: -62, el: 30 }, 'inOut'],
      [tTeeth - 0.2, { center: [-0.1, 0.0, 0.1], width: 0.95, az: -70, el: 34 }, 'inOut'],
      [T.sweep + 0.6, { center: [-0.15, 0.0, -0.05], width: 1.05, az: -50, el: 30 }, 'inOut'],
      [tFloor + 0.2, { center: [-0.08, 0.0, -0.1], width: 1.1, az: -40, el: 28 }, 'linear'],
      ...whipOut(T.problem, { center: [-0.08, 0.0, -0.1], width: 1.12, az: -38, el: 28 }, 40),
      ...whipIn(T.problem, B_IN, -45),
      [tWedged - 0.3, { center: [-0.1, -0.04, 0.15], width: 1.05, az: -4, el: 14 }, 'inOut'],
      [T.float + 0.6, { center: [0.12, -0.07, 0.3], width: 0.95, az: 6, el: 14 }, 'inOut'],
      [tMove, { center: [0.12, -0.06, 0.3], width: 0.92, az: 9, el: 14 }, 'linear'],
      [tShoves, { center: [0.02, -0.05, 0.25], width: 1.0, az: 3, el: 12 }, 'inOut'],
      [tUp + 0.3, { center: [0.06, -0.05, 0.25], width: 0.95, az: 9, el: 12 }, 'linear'],
      [tTrips - 0.15, SW, 'inOut'],
      [T.payoff - 0.2, { ...SW, az: 22 }, 'linear'],
      ...whipOut(T.payoff, { ...SW, az: 22, width: 0.74 }, -40),
      ...whipIn(T.payoff, A_WIDE, 45),
      [tStops + 0.4, { center: [-0.45, -0.08, 0.05], width: 2.2, az: -30, el: 19 }, 'linear'],
      ...whipOut(T.twist, { center: [-0.45, -0.08, 0.05], width: 2.18, az: -29, el: 19 }, 40),
      ...whipIn(T.twist, B_TW, -45),
      [tPull + 0.3, { ...B_TW, center: [0.0, -0.03, 0.2], width: 0.98, az: 4 }, 'linear'],
      ...whipOut(T.loop, { ...B_TW, center: [0.0, -0.03, 0.2], width: 0.98, az: 5 }, -40, 0.16),
      ...whipIn(T.loop, { center: [-0.3, -0.02, 0.05], width: 2.2, az: -36, el: 23 }, 45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };

    function update(t) {
      lastT = t;
      const s = sAt(t);
      const st = combState(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shot0(t);
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(1.6, sh.width * 0.9), [3.4, 7.5, 7]);
      function shot0(tt) {
        const x = shotAt(tt, shots, { drift });
        const k = shake(tt, tWedged - 0.1, 0.012, 0.3) + shake(tt, tUp + 0.1, 0.01, 0.3) + shake(tt, tStops - 0.05, 0.02, 0.35) + shake(tt, tPull + 0.1, 0.012, 0.3);
        x.center = [x.center[0] + k, x.center[1] + k * 0.4, x.center[2]];
        return x;
      }

      // the glass move: near skirt nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      setOpacity(M.skirtSolid, solid); M.skirtSolid.depthWrite = false;

      // steps
      const sMod = ((s % D) + D) % D;
      for (let i = 0; i < NSTEP; i++) {
        const si = S_MIN + sMod + i * D;
        const g = steps[i];
        g.visible = si <= S_MAX;
        const q = Q(si); g.position.set(q[0], q[1], 0);
      }

      // comb plate
      comb.position.set(PIV[0] + st.dx, PIV[1] + st.dy, 0); comb.rotation.z = st.th;
      // plunger and spring follow the striker
      const pr = press(st);
      const tip = PLUNGER0 + pr;
      plunger.scale.y = 0.41 - tip; plunger.position.x = (tip + 0.41) / 2;
      const sx = combX(st, -0.03, -0.04);
      spring.position.x = sx; spring.setLength(0.55 - sx);

      // bolts: dropped in for the twist, gone for the loop
      bolts.forEach((b, i) => {
        const d0 = tBolt0 + i * 0.12;
        const u = ramp(t, d0, d0 + 0.32, 'inCubic');
        const on = t >= T.twist && t < T.loop;
        b.g.visible = on;
        b.g.position.set(b.x, Y_TOP + 0.35 * (1 - u), b.z);
        const r = boltRings[i];
        const a = on ? ramp(t, d0 + 0.3, d0 + 0.45) * (1 - ramp(t, T.loop - 0.2, T.loop)) : 0;
        show(r, 0.9 * a); r.position.set(b.x, Y_TOP + 0.016, b.z);
        r.material.color.copy(RED).multiplyScalar(1 + 0.7 * pulse(t, d0 + 0.35, 0.35));
      });

      // coin: rides the step, then the teeth lift it onto the plate
      {
        const sc = s + coinS0;
        const xFree = Q(sc)[0];
        const xHit = X_TIP - COIN_R - 0.004;
        let x = xFree, y = Q(sc)[1];
        const onComb = xFree > xHit;
        if (onComb) { x = xHit + 0.21 * (1 - Math.exp(-(xFree - xHit) / 0.16)); y = Math.max(0, toothTopY(x + COIN_R * 0.3)); }
        let z = COIN_Z;
        if (onComb) { const w = ramp(x, xHit, 0, 'linear'); x += st.dx * w; y += st.dy * w; }
        coin.visible = sc > S_MIN + 0.2 && t < T.loop;
        coin.position.set(x, y + 0.004, z);
        const a = window01(t, tFloor - 0.05, tFloor + 1.3, 0.15, 0.35);
        show(coinRing, 0.85 * a); coinRing.position.set(x, y + 0.006, z);
        coinRing.material.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, tFloor + 0.1, 0.4));
      }

      // shoe: rides the step, its toe catches at the tooth tips on "wedged"; the step's pull shoves the plate;
      // in the twist (plate bolted) the step keeps pulling and the toe is drawn under the teeth
      {
        const ss = s + shoeS0;
        const xFree = Q(ss)[0] + 0.022;
        const xStop = shoeTip - SHOE_L;
        let x = xFree, y = Q(ss)[1], th = 0;
        if (t >= T.twist) {
          x = xStop + 0.06 * ramp(t, tGo + 0.1, tPull + 0.35, 'inOut');
          th = -0.06 - 0.16 * ramp(t, tGo + 0.1, tPull + 0.35, 'inOut'); y = 0;
        } else if (xFree >= xStop) {
          x = xStop + st.dx; y = st.dy * 0.5; th = -0.06 * ramp(xFree, xStop, xStop + 0.05, 'linear');
        }
        shoe.visible = ss > S_MIN + 0.4 && t < T.loop;
        shoe.position.set(x, y, SHOE_Z); shoe.rotation.z = th;
        // red ring at the toe on "wedged" and "jams"; again in the twist on "pulling"
        const a = Math.max(window01(t, tWedged - 0.05, T.float + 0.4, 0.12, 0.3), window01(t, tJams - 0.1, tShoves + 0.2, 0.12, 0.3), window01(t, tPull - 0.1, T.loop, 0.12, 0.15));
        const toe = V3(x + SHOE_L * Math.cos(th) + 0.004, y + 0.012 + SHOE_L * Math.sin(th), SHOE_Z + 0.07);
        const boost = 1 + 0.8 * pulse(t, tWedged + 0.1, 0.35) + 0.8 * pulse(t, tJams + 0.05, 0.35) + 0.8 * pulse(t, tPull + 0.1, 0.35);
        show(wedgeRing, 0.9 * a); wedgeRing.position.copy(toe); wedgeRing.material.color.copy(RED).multiplyScalar(boost);
        show(wedgeCore, 0.85 * a); wedgeCore.position.copy(toe); wedgeCore.material.color.copy(WHITE);
        // the step's pull on the shoe: "shoves" (yellow) and "keep pulling" (red)
        const pa = Math.max(window01(t, tShoves - 0.35, tUp + 0.5, 0.15, 0.3), window01(t, tGo, T.loop, 0.15, 0.12));
        mPush.opacity = pa; aPush.visible = pa > 0.01;
        if (aPush.visible) {
          mPush.color.copy(t >= T.twist ? RED : YEL);
          const yA = y + 0.17;
          aPush.setFromTo([x - 0.02, yA, SHOE_Z + 0.02], [x + 0.27, yA, SHOE_Z + 0.02], ramp(t, t >= T.twist ? tGo : tShoves - 0.35, (t >= T.twist ? tGo : tShoves - 0.35) + 0.4, 'outCubic'));
        }
      }

      // "look here": the tooth tips on "watching"
      show(tipLine, 0.9 * window01(t, tWatch - 0.1, T.part + 0.3, 0.15, 0.4));
      tipLine.position.set(X_TIP + 0.01, 0.004, 0); tipLine.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tWatch + 0.1, 0.45));

      // part colours: cleats glow on "cleats", teeth on "teeth", the plate on "comb plate", "trips" and twist
      M.tread.emissiveIntensity = 0.04 + 0.75 * pulse(t, tCleats + 0.15, 0.5) + 0.3 * window01(t, tCleats, tTeeth - 0.1, 0.2, 0.3);
      M.comb.emissiveIntensity = 0.06 + 0.5 * pulse(t, tWatch + 0.1, 0.5) + 0.8 * pulse(t, tTeeth + 0.15, 0.5) + 0.3 * window01(t, tTeeth, T.sweep + 0.6, 0.2, 0.3)
        + 0.8 * pulse(t, tPlate + 0.15, 0.5) + 0.3 * window01(t, tPlate, T.shove, 0.2, 0.3) + 0.5 * pulse(t, tBack + 0.1, 0.4);
      M.switchBody.emissiveIntensity = 0.08 + 1.1 * pulse(t, tTrips + 0.05, 0.4) + 0.8 * pulse(t, tSafety + 0.15, 0.45) + 0.35 * window01(t, tTrips, T.payoff, 0.1, 0.2);

      // "it can move": back and up arrows on the plate
      const ma = window01(t, tMove - 0.15, T.shove + 0.5, 0.15, 0.3);
      mBack.opacity = ma; mUp.opacity = ma; aBack.visible = aUp.visible = ma > 0.01;
      if (ma > 0.01) {
        const g = ramp(t, tMove - 0.15, tMove + 0.3, 'outCubic');
        aBack.setFromTo([0.1, Y_TOP + 0.05, 0.64], [0.3, Y_TOP + 0.05, 0.64], g);
        aUp.setFromTo([0.1, Y_TOP + 0.05, 0.64], [0.1, Y_TOP + 0.22, 0.64], g);
      }

      // switch tripped: red ring round the plunger (open circuit) from "trips" until the stairs stand
      const tr = window01(t, tTrips - 0.05, T.payoff, 0.1, 0.1);
      show(tripRing, 0.9 * tr); tripRing.position.set(0.405, -0.125, 0.533);
      tripRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tTrips + 0.05, 0.4));

      // "stops": red bar across the step band at the comb
      const sb = window01(t, tStops - 0.15, T.twist, 0.15, 0.1);
      show(stopBar, 0.9 * sb); show(stopCore, 0.85 * sb);
      stopBar.position.set(X_TIP - 0.06, 0.01, 0); stopCore.position.set(X_TIP - 0.06, 0.012, 0);
      stopBar.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tStops, 0.4)); stopCore.material.color.copy(WHITE);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // a soft tick each time a step joint passes under the tooth tips
    for (let t = 0; t < T.end - 0.05; t += 1 / 120) {
      if (!moving(t) || !moving(t + 1 / 120)) continue;
      const a = Math.floor((sAt(t) - X_TIP) / D), b = Math.floor((sAt(t + 1 / 120) - X_TIP) / D);
      if (a !== b) SND(t, 'tick', -19, { pitch: 0.9 });
    }
    SND(tWatch + 0.1, 'pop', -14, { pitch: 1.2 });
    SND(tCleats, 'pop', -11);
    SND(tTeeth, 'pop', -11, { pitch: 1.1 });
    // coin: edge reaches the teeth, slides up, settles
    { let tHit = null; for (let t = 0; t < T.problem; t += 1 / 120) { if (Q(sAt(t) + coinS0)[0] > X_TIP - COIN_R - 0.004) { tHit = t; break; } }
      if (tHit !== null) { SND(tHit, 'click', -12, { pitch: 1.4 }); SND(tHit + 0.05, 'slide', -16, { dur: 0.7 }); } }
    SND(tFloor + 0.25, 'ding', -12);
    cutWhoosh(T.problem);
    { let tHit = null; for (let t = T.problem; t < T.float; t += 1 / 120) { if (Q(sAt(t) + shoeS0)[0] + 0.022 >= shoeTip - SHOE_L) { tHit = t; break; } }
      if (tHit !== null) SND(tHit, 'thunk', -10); }
    SND(tWedged + 0.45, 'buzz', -14);
    SND(tPlate, 'pop', -11, { pitch: 0.95 });
    SND(tMove + 0.05, 'tick', -12, { pitch: 1.3 });
    SND(tJams + 0.1, 'buzz', -13);
    SND(tShoves, 'slide', -12, { dur: tBack + 0.15 - tShoves });
    SND(tBack + 0.2, 'clunk', -11);
    SND(tUp + 0.1, 'click', -9, { pitch: 0.9 });
    SND(tTrips - 0.25, 'slide', -15, { dur: 0.25 });
    SND(tTrips, 'click', -7, { pitch: 1.25 });
    SND(tSafety, 'pop', -11, { pitch: 1.05 });
    cutWhoosh(T.payoff);
    SND(tCuts, 'turn', -13, { dur: tStops - tCuts, pitch: 0.8 });
    SND(tStops, 'thunk', -9);
    SND(tStops + 0.08, 'buzz', -15);
    cutWhoosh(T.twist);
    bolts.forEach((b, i) => SND(tBolt0 + i * 0.12 + 0.32, 'click', -9, { pitch: 0.8 + 0.08 * i }));
    SND(tGo, 'turn', -14, { dur: 0.6 });
    SND(tGo + 0.2, 'slide', -13, { dur: tPull + 0.35 - tGo - 0.2 });
    SND(tPull + 0.35, 'buzz', -12);
    cutWhoosh(T.loop);
    SND(T.end - 0.35, 'slide', -15, { dur: 0.35 });

    return { update, sounds };
  },
};
