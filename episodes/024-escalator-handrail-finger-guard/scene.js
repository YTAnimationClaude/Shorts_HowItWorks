// Episode 024 — the escalator handrail inlet guard (handrail entry device).
// One model of an escalator's top landing: the step band (cleated treads) comes up the incline and slides under the
// comb; on each side a deck carries a glass balustrade with the handrail (orange). At the newel the handrail runs
// round the end of the glass and dives back into the deck through a rubber ring (blue). The ring sits on a carrier
// that is held out by two springs; a striker under it faces the plunger of a safety switch (teal). A mitten riding
// the handrail jams in the ring, the pull shoves the ring in, the striker presses the plunger, and everything stops.
// Every position is a pure function of time: the steps and both handrails ride one chain coordinate, the mitten
// rides the handrail until it meets the ring, and the plunger travel is computed from the ring's real position.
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
      part: cue('part'), problem: cue('problem') - 0.05, float: cue('float') - 0.05, shove: cue('shove'),
      switch: cue('switch'), payoff: cue('payoff') - 0.05, twist: cue('twist') - 0.05, loop: cue('loop') - 0.05, end: duration,
    };
    const tWatch = cue('hook:watching');
    const tHandrail = cue('part:handrail') - 0.05;
    const tGiant = cue('part:giant') - 0.1;
    const tLoopW = cue('part:loop');
    const tInside = cue('part:inside');
    const tDragged = cue('problem:dragged');
    const tGlove = cue('problem:glove');
    const tFinger = cue('problem:finger');
    const tRing = cue('float:rubber') - 0.05;
    const tFixed = cue('float:fixed');
    const tFloats = cue('float:floats');
    const tSprings = cue('float:springs');
    const tJams = cue('shove:jams') + 0.02;
    const tPull = cue('shove:pull');
    const tInward = cue('shove:inward');
    const tPress = cue('switch:presses') + 0.08;
    const tSwitch = cue('switch:switch') - 0.05;
    const tCuts = cue('payoff:cuts') + 0.05;
    const tStops = cue('payoff:stops') + 0.25;
    const tButton = cue('twist:button');
    const tTrapped = cue('twist:trapped');

    // ------------------------------------------------------------------ dimensions (1 unit = 1 m)
    const D = 0.4;                          // step depth = chain pitch
    const HW = 0.5;                         // half the step width
    const XF = -1.0, RT = 1.5, ANG = Math.PI / 6, LARC = RT * ANG;   // flat run from XF; transition arc; 30° incline
    const S_MIN = -8.0, S_MAX = 0.95;       // chain range where steps are drawn
    const X_TIP = -0.13, Y_TOP = 0.03;      // comb tooth tips; landing floor top
    const V0 = 0.5;                         // 0.5 m/s
    const ZB = 0.6;                         // the near balustrade's plane (the far one is at -ZB)
    const Y_DECK = 0.52;                    // deck top above the step nosing line
    const HR = 0.92;                        // handrail centre above the step nosing line
    const CX = 0.6, R = 0.3, CY = HR - R;   // the newel: the handrail's half-turn
    const PHI_P = Math.PI - Math.asin(0.6);
    const PX = CX + R * Math.sin(PHI_P), PY = CY + R * Math.cos(PHI_P);   // the inlet (0.78, 0.38)
    const TH = Math.atan2(0.6, 0.8);        // the inlet axis points out along (0.8, 0.6)
    const X_DT = PX - 0.175 * 0.6;          // where the sloped end face meets the deck top (0.675)
    const X_DB = PX + 0.44 * 0.6;           // where it meets the floor (1.044)
    const RG = 0.27;                        // glass end radius

    // ------------------------------------------------------------------ the chain: one function of time
    const ACC = 0.5;
    const tGo = T.loop + 0.05;
    function sRaw(t) {
      let s = V0 * Math.min(t, tCuts);
      if (t > tCuts) { const Dd = tStops - tCuts, u = Math.min(t, tStops) - tCuts; s += V0 * (u - u * u / (2 * Dd)); }
      if (t > tGo) { const u = Math.min(t, tGo + ACC) - tGo; s += V0 * u * u / (2 * ACC); if (t > tGo + ACC) s += V0 * (t - tGo - ACC); }
      return s;
    }
    const rEnd = ((sRaw(T.end) % D) + D) % D;
    const dLoop = rEnd > D / 2 ? D - rEnd : -rEnd;           // tiny correction so the last frame matches frame 0
    const sAt = (t) => sRaw(t) + dLoop * ramp(t, T.loop + 0.6, T.end, 'inOut');
    const moving = (t) => t < tStops || t > tGo;

    // step nosing line at chain coordinate s (flat run: x = s, y = 0)
    const A0 = [XF - RT * Math.sin(ANG), -RT + RT * Math.cos(ANG)];
    function Q(s) {
      if (s >= XF) return [s, 0];
      if (s >= XF - LARC) { const a = (XF - s) / RT; return [XF - RT * Math.sin(a), -RT + RT * Math.cos(a)]; }
      const u = XF - LARC - s; return [A0[0] - u * Math.cos(ANG), A0[1] - u * Math.sin(ANG)];
    }
    const pathPts = (s0, s1, dy = 0, n = 60) => { const out = []; for (let i = 0; i <= n; i++) { const p = Q(lerp(s0, s1, i / n)); out.push([p[0], p[1] + dy]); } return out; };

    // ------------------------------------------------------------------ the handrail's path (sampled, by arc length)
    const rail = [];
    for (let s = -6.0; s < CX - 1e-6; s += 0.02) { const q = Q(s); rail.push([q[0], q[1] + HR]); }
    for (let i = 0; i <= 80; i++) { const f = PHI_P * i / 80; rail.push([CX + R * Math.sin(f), CY + R * Math.cos(f)]); }
    const iP = rail.length - 1;
    const dX = -0.8, dY = -0.6;
    for (let i = 1; i <= 9; i++) rail.push([PX + dX * 0.02 * i, PY + dY * 0.02 * i]);
    {
      const [x2, y2] = rail[rail.length - 1];
      const rb = 0.1, a0 = Math.atan2(dY, dX);
      const cx2 = x2 + rb * 0.6, cy2 = y2 - rb * 0.8;
      for (let i = 1; i <= 16; i++) { const a = lerp(a0, -Math.PI / 2, i / 16); rail.push([cx2 + rb * Math.sin(a), cy2 - rb * Math.cos(a)]); }
      const [x3, y3] = rail[rail.length - 1];
      for (let y = y3 - 0.02; y > -0.36; y -= 0.02) rail.push([x3, y]);
    }
    const cum = [0];
    for (let i = 1; i < rail.length; i++) cum.push(cum[i - 1] + Math.hypot(rail[i][0] - rail[i - 1][0], rail[i][1] - rail[i - 1][1]));
    const L_RAIL = cum[cum.length - 1];
    const S_P = cum[iP];
    function railAt(s) {
      s = clamp(s, 0, L_RAIL);
      let lo = 0, hi = cum.length - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (cum[m] <= s) lo = m; else hi = m; }
      const u = (s - cum[lo]) / Math.max(1e-9, cum[hi] - cum[lo]);
      const tx = rail[hi][0] - rail[lo][0], ty = rail[hi][1] - rail[lo][1], l = Math.hypot(tx, ty) || 1;
      return { x: lerp(rail[lo][0], rail[hi][0], u), y: lerp(rail[lo][1], rail[hi][1], u), tx: tx / l, ty: ty / l };
    }

    // ------------------------------------------------------------------ the ring's travel (along its axis, inward)
    function push(t) {
      if (t >= T.loop) return 0;
      const jig = 0.008 * Math.sin((t - tFloats) * Math.PI * 2 / 0.34) * window01(t, tFloats - 0.05, tSprings + 0.45, 0.1, 0.25);
      return jig + 0.022 * ramp(t, tJams, tInward + 0.25, 'inOut') + 0.013 * ramp(t, tPress - 0.3, tPress, 'inOut');
    }
    const GAP = 0.024;
    const press = (p) => clamp(p - GAP, 0, 0.012);

    // the mitten rides the handrail until its front meets the ring's lip, then the ring holds it
    const MIT_HALF = 0.085;
    const S_C = S_P - 0.034 - MIT_HALF;
    const m0 = S_C - sAt(tJams);
    const mitS = (t) => Math.min(sAt(t) + m0, S_C + Math.max(0, push(t)));
    const mitOn = (t) => t >= T.problem - 0.3 && t < T.loop;

    // ------------------------------------------------------------------ materials
    const M = {
      tread: mat.metal('#a7afbd', 0.36),
      stepFrame: mat.darkSteel(),
      comb: mat.metal('#c3c9d3', 0.3),
      landing: mat.metal('#737b8a', 0.48),
      truss: mat.metal('#343a46', 0.55),
      deck: mat.metal('#8f98a8', 0.34),
      deckIn: mat.metal('#6f7887', 0.42),
      coverSolid: mat.metal('#8f98a8', 0.34, { transparent: true }),
      coverGhost: mat.ghost(C.ghost, 0.05, 0.5),
      glass: mat.glass('#cfe6ff', 0.12),
      rail: mat.signal(C.hot, 0.04),
      railFar: mat.signal(C.hot, 0.0),
      mark: mat.plastic('#a8500e', 0.6),
      ring: mat.signal(C.cold, 0.06),
      ringFar: mat.signal(C.cold, 0.0),
      switchBody: mat.signal(C.air, 0.08),
      plunger: mat.metal('#d9dde3', 0.25),
      spring: mat.metal(C.steel, 0.28, { emissive: col(C.accent), emissiveIntensity: 0 }),
      rod: mat.metal('#c9ced6', 0.3),
      mitten: mat.rubber('#9b7fd1'),
      cuff: mat.rubber('#7f63b8'),
    };
    M.coverSolid.depthWrite = false;
    const box = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.006) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const slab = (parent, outline, z0, z1, m, bevel = 0) => {
      const e = P.extrude(outline, z1 - z0, m, { bevel, center: false }); e.position.z = z0; parent.add(e); return e;
    };
    // a plate in a frame's local yz plane (outline given as [z, y]), from x0 back to x0 - depth
    const yzPlate = (parent, outline, holes, x0, depth, m) => {
      const e = P.extrude(outline, depth, m, { holes, bevel: 0, center: false }); e.rotation.y = -Math.PI / 2; e.position.x = x0; parent.add(e); return e;
    };

    stage.floor.visible = false;

    // ================================================================== THE STEPS (as on the comb episode)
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
      const tr = P.mesh(treadGeo, M.tread); tr.rotation.y = Math.PI / 2; g.add(tr);
      box(g, 0.0, 0.022, -0.25, -0.04, -HW + 0.01, HW - 0.01, M.stepFrame, 0.004);
      for (const z of [-HW + 0.005, HW - 0.025]) slab(g, sideOutline, z, z + 0.02, M.stepFrame);
      box(g, 0.02, 0.07, -0.25, -0.2, -HW + 0.02, HW - 0.02, M.stepFrame, 0.006);
      steps.push(g);
    }

    // ================================================================== FIXED STRUCTURE
    const fixed = new THREE.Group(); scene.add(fixed);
    {
      const top = pathPts(S_MIN - 1, 0.38, -0.3);
      const bot = pathPts(S_MIN - 1, 0.38, -0.75).reverse();
      slab(fixed, [...top, ...bot], -0.5, 0.5, M.truss);
    }
    box(fixed, 0.38, 2.4, -0.012, Y_TOP, -1.15, 1.15, M.landing, 0.006);                 // landing floor
    box(fixed, -0.02, 0.38, -0.01, Y_TOP, -HW, HW, M.comb, 0.006);                       // comb plate
    for (let k = 0; k < NR - 1; k++) {                                                    // a tooth in every groove
      const zc = ridgeZ(k) + PITCH / 2;
      slab(fixed, [[0.0, Y_TOP], [0.0, -0.01], [X_TIP + 0.012, -0.02], [X_TIP, -0.012], [X_TIP + 0.01, -0.006]], zc - 0.008, zc + 0.008, M.comb);
    }

    // decks: side outline with the sloped end face (perpendicular to the handrail where it dives in)
    const deckOutline = [...pathPts(S_MIN - 1, X_DT, Y_DECK), [X_DB, Y_TOP], [X_DB, -0.3], ...pathPts(S_MIN - 1, X_DB, -0.3).reverse().slice(1)];
    const capOutline = [...pathPts(S_MIN - 1, X_DT, Y_DECK), ...pathPts(S_MIN - 1, X_DT - 0.009, Y_DECK - 0.012).reverse()];
    const glassOutline = (() => {
      const phi1 = Math.asin((X_DT - 0.005 - CX) / RG);
      const arc = []; for (let i = 0; i <= 20; i++) { const f = phi1 * (1 - i / 20); arc.push([CX + RG * Math.sin(f), CY + RG * Math.cos(f)]); }
      return [...pathPts(S_MIN - 1, X_DT - 0.005, Y_DECK), ...arc, ...pathPts(S_MIN - 1, CX, HR - 0.03).reverse().slice(1)];
    })();
    // far side: a solid deck, glass, handrail and ring
    slab(fixed, deckOutline, -ZB - 0.1, -ZB + 0.1, M.deck);
    slab(fixed, glassOutline, -ZB - 0.006, -ZB + 0.006, M.glass).castShadow = false;
    // near side: inner wall and top cap solid; the outer cover dissolves to glass; the end plate is built below
    slab(fixed, deckOutline, ZB - 0.1, ZB - 0.088, M.deckIn);
    slab(fixed, capOutline, ZB - 0.1, ZB + 0.1, M.deck);
    slab(fixed, deckOutline, ZB + 0.088, ZB + 0.1, M.coverSolid);
    slab(fixed, deckOutline, ZB + 0.088, ZB + 0.1, M.coverGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    slab(fixed, glassOutline, ZB - 0.006, ZB + 0.006, M.glass).castShadow = false;

    // the handrails: a flat belt (wider than thick), with seams that show it moving
    const RAIL_R = 0.022, RAIL_W = 2.0;
    const makeRail = (z, m) => {
      const tube = P.tube(rail.map(([x, y]) => [x, y, 0]), RAIL_R, m, { segments: 1400 });
      tube.scale.z = RAIL_W; tube.position.z = z; scene.add(tube);
      return tube;
    };
    makeRail(ZB, M.rail); makeRail(-ZB, M.railFar);
    const MARK = 0.1, NMARK = Math.ceil(L_RAIL / MARK) + 4;
    const markGeo = new THREE.BoxGeometry(0.008, 2 * RAIL_R + 0.003, 2 * RAIL_R * RAIL_W + 0.003);
    const marks = [];
    for (const z of [ZB, -ZB]) for (let i = 0; i < NMARK; i++) { const m = P.mesh(markGeo, M.mark, { cast: false }); m.position.z = z; scene.add(m); marks.push({ m, i }); }

    // ================================================================== THE INLET (built in its own frame: x = out along the axis)
    const mech = new THREE.Group(); mech.position.set(PX, PY, ZB); mech.rotation.z = TH; scene.add(mech);
    const mechFar = new THREE.Group(); mechFar.position.set(PX, PY, -ZB); mechFar.rotation.z = TH; scene.add(mechFar);
    const ringProfile = [[0.05, -0.042], [0.058, -0.042], [0.058, 0.004], [0.08, 0.006], [0.088, 0.018], [0.082, 0.03], [0.062, 0.035], [0.05, 0.03]]
      .map(([r, h]) => new THREE.Vector2(r, h));
    ringProfile.push(ringProfile[0].clone());
    const ringGeo = new THREE.LatheGeometry(ringProfile, 72);
    const ringMesh = (m) => { const o = P.mesh(ringGeo, m); o.rotation.z = -Math.PI / 2; return o; };
    // end plate with the hole (near side)
    yzPlate(mech, P.roundRect(-0.1, -0.44, 0.1, 0.175, 0.004), [P.circlePts(0, 0, 0.062, 48)], 0, 0.012, M.deck);
    // the guard: ring + carrier plate + striker, moving as one along -x
    const guard = new THREE.Group(); mech.add(guard);
    guard.add(ringMesh(M.ring));
    yzPlate(guard, P.roundRect(-0.08, -0.11, 0.08, 0.11, 0.012), [P.circlePts(0, 0, 0.05, 48)], -0.03, 0.012, M.ring);
    box(guard, -0.06, -0.042, -0.18, -0.09, -0.02, 0.02, M.ring, 0.004);
    // fixed inside: spring brackets, guide rods, springs, the switch and its plunger
    for (const y of [0.08, -0.08]) {
      box(mech, -0.222, -0.2, y - 0.025, y + 0.025, -0.088, 0.02, M.deckIn, 0.004);
      const rod = P.axisCylinder(0.0045, -0.2, -0.012, M.rod, { seg: 16 }); rod.position.y = y; mech.add(rod);
    }
    const springs = [0.08, -0.08].map((y) => {
      const s = P.spring({ radius: 0.014, wire: 0.0035, turns: 9, length: 0.158, material: M.spring });
      s.rotation.z = -Math.PI / 2; s.position.set(-0.2, y, 0); mech.add(s); return s;
    });
    box(mech, -0.19, -0.1, -0.19, -0.12, -0.04, 0.04, M.switchBody, 0.008);
    box(mech, -0.17, -0.12, -0.175, -0.135, -0.088, -0.04, M.deckIn, 0.004);
    const plunger = P.axisCylinder(0.008, 0, 1, M.plunger, { seg: 24 }); plunger.position.set(0, -0.155, 0); mech.add(plunger);
    const PL_BASE = -0.1, PL_TIP0 = -0.06 - GAP;
    // far side: just the ring on the end face
    mechFar.add(ringMesh(M.ringFar));

    // ================================================================== THE MITTEN (wraps the handrail)
    const mitten = new THREE.Group(); scene.add(mitten);
    {
      const body = P.extrude(P.roundRect(-0.075, -0.047, 0.075, 0.062, 0.035), 0.118, M.mitten, { bevel: 0.01 }); mitten.add(body);
      const thumb = P.extrude(P.roundRect(-0.018, -0.01, 0.042, 0.04, 0.02), 0.03, M.mitten, { bevel: 0.008 }); thumb.position.set(0.01, 0.005, 0.07); thumb.rotation.z = 0.5; mitten.add(thumb);
      const cuff = P.extrude(P.roundRect(-0.095, -0.05, -0.065, 0.066, 0.012), 0.128, M.cuff, { bevel: 0.006 }); mitten.add(cuff);
    }

    // ================================================================== ANNOTATIONS
    const glowBox = (w, h, d) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.renderOrder = 10; scene.add(o); return o; };
    const glowRing = (parent, r, tube) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64), m); o.renderOrder = 10; parent.add(o); return o; };
    // in the inlet frame: torus axis along x
    const lipGlow = glowRing(mech, 0.1, 0.007); lipGlow.rotation.y = Math.PI / 2; lipGlow.position.x = 0.036;
    const btnGlow = glowRing(mech, 0.105, 0.006); btnGlow.rotation.y = Math.PI / 2; btnGlow.position.x = 0.04;
    const trip = glowRing(mech, 0.024, 0.0045); trip.rotation.y = Math.PI / 2;
    const stopRing = glowRing(mech, 0.11, 0.011), stopRingCore = glowRing(mech, 0.11, 0.0035); stopRing.rotation.y = stopRingCore.rotation.y = Math.PI / 2; stopRingCore.renderOrder = 11;
    const wedge = glowRing(scene, 0.07, 0.011), wedgeCore = glowRing(scene, 0.07, 0.0035); wedgeCore.renderOrder = 11;
    const stopBar = glowBox(0.055, 0.014, 2 * HW + 0.08), stopCore = glowBox(0.012, 0.014, 2 * HW + 0.04); stopCore.renderOrder = 11;
    // the handrail's hidden return run (x-ray line) for "one giant loop"
    const retPts = [[rail[rail.length - 1][0], rail[rail.length - 1][1], ZB], [0.45, -0.52, ZB]];
    for (const p of pathPts(0.2, -6.5, -0.62, 50)) retPts.push([p[0], p[1], ZB]);
    const retMat = mat.glow();
    const ret = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(retPts.map((p) => V3(...p))), 300, 0.02, 10, false), retMat); ret.renderOrder = 10; scene.add(ret);
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mIn = arrowMat(C.accent), mDrag = arrowMat(C.stop), mPush = arrowMat(C.accent), mOut = arrowMat(C.accent), mBack = arrowMat(C.accent);
    const aIn = P.arrow(mIn, { shaft: 0.01, head: 0.03, headLength: 0.065 }); scene.add(aIn);
    const aDrag = P.arrow(mDrag, { shaft: 0.012, head: 0.036, headLength: 0.08 }); scene.add(aDrag);
    const aPush = P.arrow(mPush, { shaft: 0.009, head: 0.027, headLength: 0.055 }); mech.add(aPush);
    const aOut = P.arrow(mOut, { shaft: 0.007, head: 0.022, headLength: 0.045 }); mech.add(aOut);
    const aBack = P.arrow(mBack, { shaft: 0.007, head: 0.022, headLength: 0.045 }); mech.add(aBack);
    for (const a of [aIn, aDrag, aPush, aOut, aBack]) a.traverse((o) => { o.renderOrder = 12; });

    // world point of an inlet-frame point
    const mechWorld = (lx, ly, lz = 0) => V3(PX + lx * Math.cos(TH) - ly * Math.sin(TH), PY + lx * Math.sin(TH) + ly * Math.cos(TH), ZB + lz);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT IS THIS'], [['RING', 'accent'], ' FOR?']];
    overlay.card({ lines: hookLines, from: 0, to: tWatch - 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    overlay.label({ text: 'Handrail', color: C.hot, anchor: () => V3(-0.35, HR + 0.02, ZB), at: [330, 520], from: tHandrail, to: tInside - 0.35 });
    overlay.label({ text: 'Rubber ring', color: C.cold, anchor: () => mechWorld(0.03 - push(lastT), 0.085, 0.02), at: [700, 470], from: tRing, to: T.shove - 0.1 });
    overlay.label({ text: 'Switch', color: C.air, anchor: () => mechWorld(-0.145, -0.19, 0.04), at: [330, 1130], from: tSwitch, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0.6, 0.64, 0.45], width: 1.85, az: 34, el: 15 };
    const LOOPV = { center: [-1.0, -0.3, 0.3], width: 3.7, az: 22, el: 22 };
    const INLET = { center: [0.8, 0.36, 0.6], width: 0.95, az: 42, el: 10 };
    const SIDE = { center: [0.72, 0.3, 0.62], width: 0.82, az: 22, el: 8 };
    const JAM = { center: [0.8, 0.36, 0.62], width: 0.98, az: 30, el: 10 };
    const SW = { center: [0.72, 0.22, 0.62], width: 0.62, az: 14, el: 6 };
    const WIDE = { center: [0.05, 0.2, 0.0], width: 2.7, az: 30, el: 30 };
    const BTN = { center: [0.84, 0.38, 0.62], width: 0.8, az: 14, el: 18 };
    // the tracking shot: follows the mitten up the stairs (keys sampled from its own motion)
    const track = (t) => { const r = railAt(mitS(t)); return { center: [r.x + 0.15, r.y - 0.25, ZB - 0.35], width: 1.45, az: -20, el: 27 }; };
    const trackKeys = [];
    for (let t = T.problem + 0.3; t < T.float - 0.25; t += 0.25) trackKeys.push([t, track(t), 'linear']);
    const shots = [
      [0, A_OPEN],
      [T.part - 0.2, { center: [0.62, 0.6, 0.5], width: 1.7, az: 31, el: 15 }, 'inOut'],
      [tGiant + 0.4, LOOPV, 'inOut'],
      [tLoopW + 0.35, { ...LOOPV, center: [-0.9, -0.18, 0.4], width: 3.6 }, 'linear'],
      [tInside - 0.1, INLET, 'inOut'],
      [T.problem - 0.2, { ...INLET, width: 0.92, az: 40 }, 'linear'],
      ...whipOut(T.problem, { ...INLET, width: 0.92, az: 40 }, -40),
      ...whipIn(T.problem, track(T.problem), 45),
      ...trackKeys,
      ...whipOut(T.float, track(T.float - 0.2), -40),
      ...whipIn(T.float, SIDE, 45),
      [T.shove - 0.1, { ...SIDE, width: 0.76, az: 18 }, 'linear'],
      [tJams - 0.15, JAM, 'inOut'],
      [T.switch - 0.1, { ...JAM, width: 0.94, az: 33 }, 'linear'],
      [tPress - 0.1, SW, 'inOut'],
      [T.payoff - 0.2, { ...SW, az: 19 }, 'linear'],
      ...whipOut(T.payoff, { ...SW, az: 19, width: 0.64 }, -40),
      ...whipIn(T.payoff, WIDE, 45),
      [T.twist - 0.2, { ...WIDE, center: [0.1, 0.2, 0.0], width: 2.55, az: 35 }, 'linear'],
      ...whipOut(T.twist, { ...WIDE, center: [0.1, 0.2, 0.0], width: 2.53, az: 36 }, 40),
      ...whipIn(T.twist, BTN, -45),
      [T.loop - 0.2, { ...BTN, az: 22, width: 0.76 }, 'linear'],
      ...whipOut(T.loop, { ...BTN, az: 22, width: 0.76 }, 40, 0.16),
      ...whipIn(T.loop, { center: [0.62, 0.61, 0.5], width: 1.75, az: 31, el: 15 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6);
    const YEL = col(C.accent).multiplyScalar(2.0), HOT = col(C.hot).multiplyScalar(1.9);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };

    function update(t) {
      lastT = t;
      const s = sAt(t);
      const p = push(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tJams, 0.008, 0.3) + shake(t, tPress, 0.006, 0.28) + shake(t, tStops - 0.05, 0.02, 0.35);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(1.6, sh.width * 0.9), [3.4, 7.5, 7]);

      // the glass move: the near deck's outer cover nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      setOpacity(M.coverSolid, solid); M.coverSolid.depthWrite = false;

      // steps
      const sMod = ((s % D) + D) % D;
      for (let i = 0; i < NSTEP; i++) {
        const si = S_MIN + sMod + i * D;
        const g = steps[i];
        g.visible = si <= S_MAX;
        const q = Q(si); g.position.set(q[0], q[1], 0);
      }
      // handrail seams ride the same chain
      const span = NMARK * MARK;
      for (const { m, i } of marks) {
        const sm = (((i * MARK + s) % span) + span) % span;
        m.visible = sm > 0.02 && sm < L_RAIL - 0.02;
        if (!m.visible) continue;
        const r = railAt(sm);
        m.position.x = r.x; m.position.y = r.y; m.rotation.z = Math.atan2(r.ty, r.tx);
      }

      // the guard and the switch
      guard.position.x = -p;
      const tip = PL_TIP0 - press(p);
      plunger.scale.y = tip - PL_BASE; plunger.position.x = (tip + PL_BASE) / 2;
      for (const sp of springs) sp.setLength(-0.042 - p + 0.2);

      // the mitten
      const ms = mitS(t);
      mitten.visible = mitOn(t);
      const mr = railAt(ms);
      mitten.position.set(mr.x, mr.y, ZB); mitten.rotation.z = Math.atan2(mr.ty, mr.tx);
      const front = railAt(ms + MIT_HALF + 0.005);
      const wa = mitOn(t) ? Math.max(window01(t, tFinger - 0.05, T.float + 0.2, 0.12, 0.3), window01(t, tJams - 0.05, tPull + 0.3, 0.1, 0.3), window01(t, tTrapped - 0.1, T.loop, 0.12, 0.12)) : 0;
      const boost = 1 + 0.8 * pulse(t, tFinger + 0.1, 0.35) + 0.8 * pulse(t, tJams + 0.05, 0.35) + 0.8 * pulse(t, tTrapped + 0.1, 0.35);
      for (const [o, c, a] of [[wedge, RED, 0.9], [wedgeCore, WHITE, 0.85]]) {
        show(o, a * wa); o.position.set(front.x, front.y, ZB + 0.075); o.material.color.copy(c).multiplyScalar(o === wedge ? boost : 1);
      }
      // "dragged": a red arrow running ahead of the mitten along the rail
      const da = mitOn(t) ? window01(t, tDragged - 0.2, T.float, 0.2, 0.2) : 0;
      mDrag.opacity = da; aDrag.visible = da > 0.01;
      if (aDrag.visible) {
        const a = railAt(ms + 0.13), b = railAt(ms + 0.5);
        aDrag.setFromTo([a.x, a.y + 0.1, ZB + 0.06], [b.x, b.y + 0.1, ZB + 0.06], ramp(t, tDragged - 0.2, tDragged + 0.3, 'outCubic'));
      }

      // "watching": the ring's lip glows yellow
      show(lipGlow, 0.9 * window01(t, tWatch - 0.1, T.part + 0.4, 0.15, 0.4));
      lipGlow.position.x = 0.036 - p;
      lipGlow.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tWatch + 0.1, 0.45));

      // "one giant loop": the hidden return run lights up
      show(ret, 0.85 * window01(t, tLoopW - 0.15, tInside - 0.2, 0.25, 0.35));
      retMat.color.copy(HOT).multiplyScalar(1 + 0.5 * pulse(t, tLoopW + 0.1, 0.45));
      // "dives back inside right here": an arrow into the hole
      const ia = window01(t, tInside - 0.15, T.problem, 0.12, 0.1);
      mIn.opacity = ia; aIn.visible = ia > 0.01;
      if (aIn.visible) { const a = mechWorld(0.3, 0.0, 0.0), b = mechWorld(0.06, 0.0, 0.0); a.z += 0.1; b.z += 0.1; aIn.setFromTo(a, b, ramp(t, tInside - 0.15, tInside + 0.3, 'outCubic')); }

      // "floats on springs": out and in arrows by the ring
      const fa = window01(t, tFloats - 0.1, T.shove + 0.1, 0.12, 0.25);
      mOut.opacity = mBack.opacity = fa; aOut.visible = aBack.visible = fa > 0.01;
      if (fa > 0.01) {
        const g = ramp(t, tFloats - 0.1, tFloats + 0.3, 'outCubic');
        aOut.setFromTo([0.06, 0.13, 0.1], [0.17, 0.13, 0.1], g);
        aBack.setFromTo([0.03, 0.13, 0.1], [-0.08, 0.13, 0.1], g);
      }
      // "the pull shoves the ring inward": an arrow along the axis, inward
      const pa = window01(t, tPull - 0.1, T.switch + 0.2, 0.12, 0.25);
      mPush.opacity = pa; aPush.visible = pa > 0.01;
      if (pa > 0.01) aPush.setFromTo([0.12, 0.14, 0.1], [-0.04, 0.14, 0.1], ramp(t, tPull - 0.1, tInward + 0.2, 'outCubic'));

      // part colours
      M.rail.emissiveIntensity = 0.04 + 0.7 * pulse(t, tHandrail + 0.15, 0.5) + 0.3 * window01(t, tHandrail, tInside, 0.2, 0.3) + 0.5 * pulse(t, tLoopW + 0.1, 0.45);
      M.ring.emissiveIntensity = 0.06 + 0.5 * pulse(t, tWatch + 0.1, 0.5) + 0.8 * pulse(t, tRing + 0.15, 0.5) + 0.3 * window01(t, tRing, T.shove + 0.3, 0.2, 0.3)
        + 0.5 * pulse(t, tInward + 0.1, 0.4) + 0.8 * pulse(t, tButton + 0.1, 0.5) + 0.3 * window01(t, tButton, T.loop, 0.2, 0.2);
      M.switchBody.emissiveIntensity = 0.08 + 1.1 * pulse(t, tPress + 0.03, 0.4) + 0.8 * pulse(t, tSwitch + 0.15, 0.45) + 0.35 * window01(t, tPress, T.payoff, 0.1, 0.2);
      M.spring.emissiveIntensity = 0.55 * window01(t, tSprings - 0.1, T.shove + 0.2, 0.12, 0.3) + 0.5 * pulse(t, tSprings + 0.1, 0.4);

      // "presses": red ring round the plunger (circuit open) until the stairs stand
      const tr = window01(t, tPress - 0.05, T.payoff, 0.1, 0.1);
      show(trip, 0.9 * tr); trip.position.set(PL_TIP0 - 0.01, -0.155, 0);
      trip.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tPress + 0.05, 0.4));

      // "stops dead": red bar across the steps at the comb and a red ring at the inlet
      const sb = window01(t, tStops - 0.15, T.twist, 0.15, 0.1);
      show(stopBar, 0.9 * sb); show(stopCore, 0.85 * sb);
      stopBar.position.set(X_TIP - 0.06, 0.012, 0); stopCore.position.set(X_TIP - 0.06, 0.014, 0);
      stopBar.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tStops, 0.4)); stopCore.material.color.copy(WHITE);
      show(stopRing, 0.9 * sb); show(stopRingCore, 0.85 * sb);
      stopRing.position.x = stopRingCore.position.x = 0.04 - p;
      stopRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tStops, 0.4)); stopRingCore.material.color.copy(WHITE);

      // "a button": a yellow ring pulses round the rubber ring
      show(btnGlow, 0.9 * window01(t, tButton - 0.1, T.loop, 0.12, 0.12));
      btnGlow.position.x = 0.045 - p;
      btnGlow.material.color.copy(YEL).multiplyScalar(1 + 0.7 * pulse(t, tButton + 0.1, 0.4));
      btnGlow.scale.setScalar(1 + 0.12 * pulse(t, tButton + 0.1, 0.4));

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    for (let t = 0; t < T.end - 0.05; t += 1 / 120) {
      if (!moving(t) || !moving(t + 1 / 120)) continue;
      const a = Math.floor((sAt(t) - X_TIP) / D), b = Math.floor((sAt(t + 1 / 120) - X_TIP) / D);
      if (a !== b) SND(t, 'tick', -20, { pitch: 0.9 });
    }
    SND(tWatch + 0.1, 'pop', -14, { pitch: 1.2 });
    SND(tHandrail, 'pop', -11);
    SND(tLoopW + 0.05, 'shimmer', -16);
    SND(tInside, 'slide', -15, { dur: 0.4 });
    cutWhoosh(T.problem);
    SND(tDragged + 0.05, 'slide', -14, { dur: 0.5 });
    SND(tGlove + 0.05, 'tick', -14, { pitch: 1.1 });
    SND(tFinger + 0.25, 'buzz', -14);
    cutWhoosh(T.float);
    SND(tRing, 'pop', -11, { pitch: 0.95 });
    SND(tFixed + 0.1, 'tick', -13, { pitch: 1.3 });
    SND(tFloats, 'slide', -16, { dur: 0.5 });
    SND(tSprings + 0.1, 'tick', -14, { pitch: 1.4 });
    SND(tJams, 'thunk', -10);
    SND(tJams + 0.2, 'buzz', -14);
    SND(tPull, 'slide', -13, { dur: tInward + 0.25 - tPull });
    SND(tInward + 0.3, 'clunk', -12);
    SND(tPress - 0.3, 'slide', -15, { dur: 0.3 });
    SND(tPress, 'click', -7, { pitch: 1.25 });
    SND(tSwitch, 'pop', -11, { pitch: 1.05 });
    cutWhoosh(T.payoff);
    SND(tCuts, 'turn', -13, { dur: tStops - tCuts, pitch: 0.8 });
    SND(tStops, 'thunk', -9);
    SND(tStops + 0.08, 'buzz', -15);
    cutWhoosh(T.twist);
    SND(tButton + 0.1, 'ding', -13);
    SND(tTrapped + 0.15, 'buzz', -14);
    cutWhoosh(T.loop);
    SND(tGo, 'turn', -15, { dur: 0.6 });

    return { update, sounds };
  },
};
