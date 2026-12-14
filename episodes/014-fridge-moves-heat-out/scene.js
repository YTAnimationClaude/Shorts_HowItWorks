// Episode 014 — a fridge does not make cold: it moves heat out.
// One set, seen from several sides and joined by whip-pans:
//   a fridge cut in half down its middle (we look at its side; the near half is glass). Inside, food on glass
//   shelves and the cold coil (evaporator) on the far wall; behind it the compressor in the bottom notch and the
//   hot coil (condenser) on the back. The refrigerant runs round the loop as beads: blue and cold inside, orange
//   and hot after the compressor, cooling in the back coil. Heat (orange dots) rises off the food into the cold
//   coil and leaves at the back.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, boil: cue('boil') - 0.08, soak: cue('soak') - 0.08,
      squeeze: cue('squeeze') - 0.08, dump: cue('dump') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tMake = cue('hook:make') - 0.05;
    const tMoves = cue('part:moves') - 0.05;
    const tLiquid = cue('part:liquid') - 0.05;
    const tLoopW = cue('part:loop') - 0.08;
    const tFlows = cue('problem:flows') - 0.05;
    const tWarm = cue('problem:warm') - 0.05;
    const tKitchen = cue('problem:kitchen') - 0.05;
    const tWarmer = cue('problem:warmer');
    const tBoils = cue('boil:boils') - 0.05;
    const tColder = cue('boil:colder') - 0.05;
    const tFood = cue('boil:food');
    const tSoaks = cue('soak:soaks') - 0.08;
    const tFoodHeat = cue("soak:food's") - 0.05;
    const tSweat = cue('soak:drying') - 0.05;
    const tPump = cue('squeeze:pump') - 0.08;
    const tSqueezes = cue('squeeze:squeezes') - 0.05;
    const tSqueezing = cue('squeeze:squeezing') - 0.05;
    const tHot = cue('squeeze:hot');
    const tHotter = cue('dump:hotter') - 0.05;
    const tBack = cue('dump:back') - 0.08;
    const tAway = cue('dump:heat') - 0.05;
    const tCold = cue('payoff:cold') - 0.05;
    const tGone = cue('payoff:gone');
    const tDoor = cue('twist:door') - 0.08;
    const tOpen = cue('twist:open') - 0.05;
    const tCool = cue('twist:cool') - 0.05;
    const tWarmer2 = cue('twist:warmer');

    // ------------------------------------------------------------------ dimensions (scene units)
    // side profile in x-y: back of the fridge at -x, door at +x; width along z, cut at z = 0
    const XB = -0.60, XF = 0.50, WT = 0.08, XD = 0.62;           // outer back, body front, wall, door outer face
    const YT = 1.35, YBOT = -0.78, YG = -1.15, XN = -0.22;        // top, body bottom, ground, notch front
    const ZW = 0.55, ZI = 0.47;                                   // outer / inner half width
    const XI0 = XB + WT, YI0 = YBOT + WT, YI1 = YT - WT;          // inner back, inner floor, inner top
    const ZE = -0.40;                                             // cold coil plane
    const XC = -0.745;                                            // hot coil plane
    const XK = -0.40, YK0 = -1.13, HK = 0.30;                     // compressor axis, bottom, height

    // ------------------------------------------------------------------ the story's state
    // door angle (radians): opens on "open", closes in the loop line
    const doorAng = (t) => 1.25 * ramp(t, tOpen - 0.15, tOpen + 0.55, 'inOut') * (1 - ramp(t, T.loop + 0.1, T.end - 0.25, 'inOut'));
    // how strongly heat leaves at the back (0..1.6)
    const plume = (t) => 0.45 + 0.75 * window01(t, tAway - 0.1, T.payoff + 0.2, 0.4, 0.4) + 1.0 * window01(t, tCool + 0.3, T.loop + 0.6, 0.6, 0.6);
    // heat rising off the food into the cold coil (0..1)
    const foodHeat = (t) => {
      const base = 0.45 * (1 - window01(t, T.problem - 0.1, T.boil - 0.1, 0.2, 0.3));
      const soak = window01(t, tSoaks - 0.1, T.squeeze + 0.2, 0.3, 0.4);
      const gone = 1 - window01(t, tCold - 0.1, T.loop + 0.2, 0.5, 0.5);
      return clamp(Math.max(base, soak) * gone);
    };

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const BODY = '#d9dde3', BODY_CUT = C.cut;
    const BASE = '#3a404b', BASE_CUT = '#626a77';
    const M = {
      body: withClip(mat.plastic(BODY, 0.42), clipBack),
      bodyFront: withClip(mat.plastic(BODY, 0.42, { transparent: true }), clipFront),
      liner: mat.plastic('#eef1f5', 0.5),
      base: withClip(mat.plastic(BASE, 0.6), clipBack),
      baseFront: withClip(mat.plastic(BASE, 0.6, { transparent: true }), clipFront),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      bodyCut: mat.cut(BODY_CUT), baseCut: mat.cut(BASE_CUT),
    };
    M.body.side = THREE.DoubleSide;
    const fronts = [M.bodyFront, M.baseFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const rig = new THREE.Group(); scene.add(rig);
    const triple = (parent, make, back, front) => { parent.add(make(back)); parent.add(make(front)); parent.add(noShadow(make(M.glass))); };
    const boxAt = (x0, y0, z0, x1, y1, z1, m, r = 0.012) => { const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, r); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };

    // ================================================================== CABINET (sectioned at z = 0)
    const walls = [
      [XB, YI1, XF, YT],            // top
      [XB, YBOT, XI0, YI1],         // back
      [XI0, YBOT, XF, YI0],         // floor
    ];
    for (const [x0, y0, x1, y1] of walls) triple(rig, (m) => boxAt(x0, y0, -ZW, x1, y1, ZW, m), M.body, M.bodyFront);
    rig.add(P.cutFace(walls, M.bodyCut, 0.001));
    // far side wall (the back half's inside face) and near side wall (glass)
    rig.add(boxAt(XI0, YI0, -ZW, XF, YI1, -ZI, M.liner, 0.004));
    { const make = (m) => boxAt(XI0, YI0, ZI, XF, YI1, ZW, m, 0.004); rig.add(make(M.bodyFront)); rig.add(noShadow(make(M.glass))); }
    // the plinth under the door, the notch behind it holds the compressor
    triple(rig, (m) => boxAt(XN, YG + 0.02, -ZW, XF, YBOT, ZW, m), M.base, M.baseFront);
    rig.add(P.cutFace([[XN, YG + 0.02, XF, YBOT]], M.baseCut, 0.001));
    // compressor mount plate
    triple(rig, (m) => boxAt(XB + 0.02, YG, -0.3, XN - 0.01, YG + 0.025, 0.3, m, 0.006), M.base, M.baseFront);
    rig.add(P.cutFace([[XB + 0.02, YG, XN - 0.01, YG + 0.025]], M.baseCut, 0.001));

    // glass shelves
    const shelfMat = mat.glass('#cfe6ff', 0.16);
    for (const y of [0.40, -0.18]) { const s = boxAt(XI0 + 0.01, y - 0.012, -ZI + 0.01, XF - 0.04, y + 0.012, ZI - 0.01, shelfMat, 0.006); noShadow(s); rig.add(s); }

    // ================================================================== DOOR (hinged on the far side)
    const doorPivot = new THREE.Group(); doorPivot.position.set(XD, 0, -ZW); rig.add(doorPivot);
    const DY0 = YBOT + 0.02, DY1 = YT;
    const doorLocal = [[-(XD - XF), 0], [0, 0], [0, 2 * ZW], [-(XD - XF), 2 * ZW]];   // (x, z) corners relative to the pivot
    {
      const make = (m) => { const b = P.box(XD - XF, DY1 - DY0, 2 * ZW, m, 0.02); b.position.set(-(XD - XF) / 2, (DY0 + DY1) / 2, ZW); return b; };
      triple(doorPivot, make, M.body, M.bodyFront);
      const handle = (m) => { const b = P.box(0.035, 0.55, 0.05, m, 0.012); b.position.set(0.02, 0.62, 2 * ZW - 0.12); return b; };
      triple(doorPivot, handle, M.base, M.baseFront);
    }
    const doorCut = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.bodyCut); doorCut.position.z = 0.0015; rig.add(doorCut);
    const handleCut = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), M.baseCut); handleCut.position.z = 0.0018; rig.add(handleCut);
    // x-interval where a rectangle (pivot-local x,z corners) crosses the plane z = 0 at door angle a
    const crossing = (corners, a) => {
      const w = corners.map(([lx, lz]) => [XD + lx * Math.cos(a) + lz * Math.sin(a), -ZW - lx * Math.sin(a) + lz * Math.cos(a)]);
      const xs = [];
      for (let i = 0; i < 4; i++) {
        const [x0, z0] = w[i], [x1, z1] = w[(i + 1) % 4];
        if ((z0 <= 0 && z1 > 0) || (z0 > 0 && z1 <= 0)) xs.push(x0 + (x1 - x0) * (0 - z0) / (z1 - z0));
      }
      return xs.length >= 2 ? [Math.min(...xs), Math.max(...xs)] : null;
    };
    const handleLocal = [[0.02 - 0.0175, 2 * ZW - 0.145], [0.02 + 0.0175, 2 * ZW - 0.145], [0.02 + 0.0175, 2 * ZW - 0.095], [0.02 - 0.0175, 2 * ZW - 0.095]];

    // ================================================================== FOOD
    const foodMats = [];
    const food = (m) => { m.emissive = col('#000000'); m.emissiveIntensity = 1; foodMats.push(m); return m; };
    const foods = [];
    const addFood = (o, x, y0, h, z = -0.12) => { o.position.set(x, y0 + h / 2, z); rig.add(o); foods.push([x, y0 + h, z]); };
    addFood(P.box(0.16, 0.27, 0.16, food(mat.plastic('#f1f2f4', 0.5)), 0.02), -0.28, 0.412, 0.27);                 // milk carton
    addFood(P.cylinder(0.075, 0.15, food(mat.plastic('#8e6e5a', 0.35))), 0.14, 0.412, 0.15, -0.14);                // jar
    {
      const pts = [[0, 0], [0.065, 0], [0.068, 0.02], [0.068, 0.25], [0.045, 0.31], [0.025, 0.34], [0.025, 0.39], [0, 0.39]].map(([r, y]) => new THREE.Vector2(r, y - 0.195));
      addFood(P.mesh(new THREE.LatheGeometry(pts, 40), food(mat.plastic('#cdc6b2', 0.3))), -0.30, -0.168, 0.39, -0.14);   // bottle
    }
    addFood(P.box(0.28, 0.13, 0.2, food(mat.plastic('#e4d2ae', 0.5)), 0.02), 0.12, -0.168, 0.13);                  // cake box
    addFood(P.cylinder(0.13, 0.16, food(mat.metal('#b9bec6', 0.35))), -0.06, YI0, 0.16, -0.16);                     // pot

    // ================================================================== THE LOOP OF PIPE
    // polyline curve with arc-length parameter
    class Poly extends THREE.Curve {
      constructor(pts) { super(); this.pts = pts; this.cum = [0]; for (let i = 1; i < pts.length; i++) this.cum.push(this.cum[i - 1] + pts[i].distanceTo(pts[i - 1])); this.L = this.cum[this.cum.length - 1]; }
      getPoint(u, tg = new THREE.Vector3()) {
        const d = clamp(u) * this.L; let lo = 0, hi = this.cum.length - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m] <= d) lo = m; else hi = m; }
        const k = (d - this.cum[lo]) / Math.max(1e-9, this.cum[hi] - this.cum[lo]);
        return tg.copy(this.pts[lo]).lerp(this.pts[hi], k);
      }
      getPointAt(u, tg) { return this.getPoint(u, tg); }
    }
    // round the corners of a polyline
    const roundPoly = (pts, r = 0.05, n = 8) => {
      const out = [pts[0]];
      for (let i = 1; i < pts.length - 1; i++) {
        const A = pts[i - 1], B = pts[i], Cc = pts[i + 1];
        const da = A.clone().sub(B), dc = Cc.clone().sub(B);
        const ra = Math.min(r, da.length() / 2), rc = Math.min(r, dc.length() / 2);
        const p1 = B.clone().add(da.normalize().multiplyScalar(ra)), p2 = B.clone().add(dc.normalize().multiplyScalar(rc));
        for (let k = 0; k <= n; k++) { const s = k / n; out.push(p1.clone().multiplyScalar((1 - s) * (1 - s)).add(B.clone().multiplyScalar(2 * s * (1 - s))).add(p2.clone().multiplyScalar(s * s))); }
      }
      out.push(pts[pts.length - 1]);
      return out;
    };
    // serpentine: rows at heights ys, running between a0 and a1 along one axis, joined by half-circle bends
    const serp = (a0, a1, ys, mk) => {
      const out = [];
      ys.forEach((y, i) => {
        const from = i % 2 === 0 ? a0 : a1, to = i % 2 === 0 ? a1 : a0;
        out.push(mk(from, y), mk(to, y));
        if (i < ys.length - 1) {
          const rr = (y - ys[i + 1]) / 2, cy = (y + ys[i + 1]) / 2, s = Math.sign(to - from);
          for (let k = 1; k < 16; k++) { const th = Math.PI / 2 - Math.PI * k / 16; out.push(mk(to + s * rr * Math.cos(th), cy + rr * Math.sin(th))); }
        }
      });
      return out;
    };
    const EY = [1.17, 1.04, 0.91, 0.78];
    const evapPts = [V3(XB + 0.03, EY[0], ZE), V3(XI0, EY[0], ZE), ...serp(-0.40, 0.30, EY, (a, y) => V3(a, y, ZE)), V3(XI0, EY[3], ZE)];
    const suctPts = roundPoly([V3(XI0, EY[3], ZE), V3(-0.665, EY[3], ZE + 0.06), V3(-0.665, -0.66, -0.26), V3(-0.62, -0.86, -0.12), V3(XK - 0.135, -0.955, -0.05)], 0.07);
    const compPts = roundPoly([V3(XK - 0.135, -0.955, -0.05), V3(XK - 0.04, -0.975, -0.02), V3(XK, -0.935, 0), V3(XK - 0.05, -0.90, 0.03), V3(XK - 0.135, -0.895, 0.06)], 0.03);
    const CY = []; for (let i = 0; i < 11; i++) CY.push(lerp(1.20, -0.60, i / 10));
    const dischPts = roundPoly([V3(XK - 0.135, -0.895, 0.06), V3(-0.62, -0.86, 0.2), V3(-0.705, -0.78, 0.53), V3(-0.705, 1.27, 0.53), V3(XC, 1.27, 0.46), V3(XC, CY[0], 0.36)], 0.07);
    const condPts = serp(0.36, -0.36, CY, (a, y) => V3(XC, y, a));
    const capPts = roundPoly([V3(XC, CY[10], -0.36), V3(-0.70, -0.68, -0.44), V3(-0.645, -0.62, -0.47), V3(-0.645, EY[0], -0.47), V3(XB + 0.03, EY[0], ZE)], 0.06);
    const segs = [
      { name: 'evap', pts: evapPts, r: 0.024, v0: 0.55, v1: 1.45, c0: 0, c1: 0 },
      { name: 'suct', pts: suctPts, r: 0.024, v0: 1.45, v1: 1.45, c0: 0, c1: 0 },
      { name: 'comp', pts: compPts, r: 0, v0: 0.9, v1: 0.7, c0: 0, c1: 1 },
      { name: 'disch', pts: dischPts, r: 0.022, v0: 0.85, v1: 0.85, c0: 1, c1: 1 },
      { name: 'cond', pts: condPts, r: 0.02, v0: 0.85, v1: 0.36, c0: 1, c1: 2 },
      { name: 'cap', pts: capPts, r: 0.015, v0: 0.36, v1: 0.42, c0: 2, c1: 3 },
    ];
    // tubes (see-through, so the beads inside show)
    const tubeMat = (color, o = 0.42, glow = 0.12) => { const m = mat.plastic(color, 0.3, { transparent: true, opacity: o, depthWrite: false, emissive: col(color), emissiveIntensity: glow }); m.side = THREE.DoubleSide; return m; };
    const evapMat = tubeMat(C.cold, 0.5, 0.18), condMat = tubeMat(C.hot, 0.5, 0.14), lineMat = tubeMat('#aab2bd', 0.4, 0.0);
    for (const s of segs) {
      s.curve = new Poly(s.pts);
      if (!s.r) continue;
      const m = s.name === 'evap' ? evapMat : s.name === 'cond' ? condMat : lineMat;
      const tb = P.mesh(new THREE.TubeGeometry(s.curve, Math.max(60, Math.round(s.curve.L * 140)), s.r, 14, false), m, { cast: false });
      tb.renderOrder = 6; rig.add(tb);
    }
    // the cold coil's plate on the far wall, and the hot coil's wires
    rig.add(boxAt(-0.49, 0.70, ZE - 0.045, 0.40, 1.245, ZE - 0.03, mat.metal('#b8c2cc', 0.45), 0.006));
    for (let i = 0; i <= 12; i++) { const w = P.cylinder(0.0045, CY[0] - CY[10] + 0.06, mat.metal('#9aa3ae', 0.4), { segments: 8 }); w.position.set(XC - 0.022, (CY[0] + CY[10]) / 2, lerp(-0.33, 0.33, i / 12)); rig.add(w); }

    // ================================================================== COMPRESSOR (sectioned)
    const compBack = withClip(mat.plastic('#262a33', 0.5), clipBack); compBack.side = THREE.DoubleSide;
    const compFront = withClip(mat.plastic('#262a33', 0.5, { transparent: true }), clipFront);
    fronts.push(compFront);
    {
      const prof = [[0.0, HK], [0.08, HK - 0.007], [0.125, HK - 0.05], [0.14, HK - 0.12], [0.14, 0.02], [0.128, 0.0], [0.116, 0.012], [0.127, 0.03], [0.127, HK - 0.12], [0.114, HK - 0.058], [0.075, HK - 0.02], [0.0, HK - 0.013]];
      const g = P.latheCut(prof, compBack, mat.cut('#5c6370'), { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 64 });
      g.position.set(XK, YK0, 0); rig.add(g);
      const pts = prof.map(([rr, yy]) => new THREE.Vector2(rr, yy)); pts.push(pts[0].clone());
      for (const m of [compFront, M.glass]) { const h = P.mesh(new THREE.LatheGeometry(pts, 64, -Math.PI / 2, Math.PI), m); h.position.set(XK, YK0, 0); if (m === M.glass) noShadow(h); rig.add(h); }
      // motor block in the bottom
      const blk = withClip(mat.metal('#5a616c', 0.45), clipBack);
      const mb = P.cylinder(0.095, 0.11, blk); mb.position.set(XK, YK0 + 0.08, 0); rig.add(mb);
      rig.add(P.cutFace([[XK - 0.095, YK0 + 0.025, XK + 0.095, YK0 + 0.135]], mat.cut('#8a919c'), 0.001));
    }
    // cylinder sleeve, piston and the squeezed gas above it
    const SL0 = YK0 + 0.145, SL1 = YK0 + 0.235, RSL = 0.05;
    {
      const sleeveM = withClip(mat.metal('#7d858f', 0.4), clipBack); sleeveM.side = THREE.DoubleSide;
      const sl = P.cylinder(RSL + 0.012, SL1 - SL0, sleeveM, { open: true }); sl.position.set(XK, (SL0 + SL1) / 2, 0); rig.add(sl);
      const sli = P.cylinder(RSL, SL1 - SL0, sleeveM, { open: true }); sli.position.set(XK, (SL0 + SL1) / 2, 0); rig.add(sli);
      rig.add(P.cutFace([[XK - RSL - 0.012, SL0, XK - RSL, SL1], [XK + RSL, SL0, XK + RSL + 0.012, SL1]], mat.cut('#a7adb6'), 0.002));
      const head = withClip(mat.metal('#5a616c', 0.45), clipBack);
      const hp = P.cylinder(RSL + 0.02, 0.018, head); hp.position.set(XK, SL1 + 0.009, 0); rig.add(hp);
      rig.add(P.cutFace([[XK - RSL - 0.02, SL1, XK + RSL + 0.02, SL1 + 0.018]], mat.cut('#8a919c'), 0.002));
    }
    const piston = P.cylinder(RSL - 0.003, 0.04, mat.steel()); rig.add(piston);
    const gasMat = new THREE.MeshBasicMaterial({ color: col(C.hot), transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false });
    const gasHead = new THREE.Mesh(new THREE.CylinderGeometry(RSL - 0.004, RSL - 0.004, 1, 32), gasMat); gasHead.renderOrder = 7; rig.add(gasHead);
    const pistonY = (t) => SL0 + 0.012 + 0.026 * (0.5 + 0.5 * Math.cos(t * Math.PI * 2 * (t > tSqueezes - 0.2 && t < T.dump ? 2.0 : 3.2)));

    // ================================================================== REFRIGERANT BEADS
    // time-warped travel: slow (and close together) where it is liquid, fast and spread out where it is gas
    const steps = [];
    let tt = 0, LL = 0;
    for (const s of segs) {
      const n = Math.max(20, Math.round(s.curve.L * 60));
      for (let i = 0; i < n; i++) {
        const k0 = i / n, k1 = (i + 1) / n, dl = s.curve.L / n;
        const v = lerp(s.v0, s.v1, s.name === 'evap' ? Math.min(1, ((k0 + k1) / 2) / 0.45) : (k0 + k1) / 2);
        steps.push({ s, k0, k1, t0: tt, t1: tt + dl / v, l0: LL }); tt += dl / v; LL += dl;
      }
    }
    const TLOOP = tt;
    const beadAt = (tau, out) => {         // tau in [0,1) of the loop's travel time -> position, segment, local k
      const target = tau * TLOOP; let lo = 0, hi = steps.length - 1;
      while (lo < hi) { const m = (lo + hi) >> 1; if (steps[m].t1 < target) lo = m + 1; else hi = m; }
      const st = steps[lo]; const k = lerp(st.k0, st.k1, (target - st.t0) / Math.max(1e-9, st.t1 - st.t0));
      st.s.curve.getPoint(k, out); return [st.s, k];
    };
    const COLD = col(C.cold).multiplyScalar(2.1), HOT = col(C.hot).multiplyScalar(2.1), WARM = col('#ffcf9e').multiplyScalar(1.5), COOLW = col('#bcd6f0').multiplyScalar(1.5);
    const tempCol = (c, out) => {          // 0 cold, 1 hot, 2 warm liquid, 3 cold again
      if (c <= 1) return out.copy(COLD).lerp(HOT, c);
      if (c <= 2) return out.copy(HOT).lerp(WARM, c - 1);
      return out.copy(WARM).lerp(COOLW, Math.min(1, (c - 2) * 2)).lerp(COLD, Math.max(0, (c - 2.5) * 2));
    };
    const NB = 320;
    const beads = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false }), NB);
    beads.frustumCulled = false; beads.renderOrder = 5; rig.add(beads);
    beads.setColorAt(0, new THREE.Color());
    const bd = new THREE.Object3D(), bp = new THREE.Vector3(), bc = new THREE.Color();
    // ================================================================== HEAT (orange dots)
    const heatFlows = foods.map(([x, y, z], i) => {
      const tx = lerp(-0.30, 0.22, rand(i * 3 + 1)), ty = lerp(0.80, 1.08, rand(i * 5 + 2));
      const curve = new THREE.CatmullRomCurve3([V3(x, y + 0.02, z), V3(x + 0.04, y + 0.18, z - 0.06), V3(lerp(x, tx, 0.6), lerp(y + 0.3, ty, 0.5), lerp(z, ZE, 0.6)), V3(tx, ty, ZE + 0.03)], false, 'catmullrom', 0.4);
      const f = P.flow(curve, { count: 9, size: 0.017, color: C.hot, intensity: 1.9 }); f.material.transparent = true; f.renderOrder = 8; rig.add(f); return f;
    });
    // heat leaving the hot coil at the back
    const wisps = [];
    for (let i = 0; i < 9; i++) {
      const y = lerp(-0.45, 1.05, i / 8), z = lerp(-0.3, 0.3, rand(i * 7 + 3));
      const curve = new THREE.CatmullRomCurve3([V3(XC - 0.03, y, z), V3(XC - 0.16, y + 0.22, z + 0.03), V3(XC - 0.28, y + 0.5, z - 0.02), V3(XC - 0.36, y + 0.85, z + 0.02)], false, 'catmullrom', 0.5);
      const f = P.flow(curve, { count: 7, size: 0.02, color: C.hot, intensity: 1.8 }); f.material.transparent = true; f.renderOrder = 8; rig.add(f);
      wisps.push(f);
    }
    // cold air spilling out of the open door (twist)
    const spills = [];
    for (let i = 0; i < 6; i++) {
      const y = lerp(-0.55, 0.9, i / 5), z = lerp(-0.25, 0.3, rand(i * 11 + 4));
      const curve = new THREE.CatmullRomCurve3([V3(XF - 0.15, y, z), V3(XF + 0.15, y - 0.12, z), V3(XF + 0.45, y - 0.4, z), V3(XF + 0.7, Math.max(YG + 0.05, y - 0.85), z)], false, 'catmullrom', 0.5);
      const f = P.flow(curve, { count: 7, size: 0.02, color: C.cold, intensity: 1.8 }); f.material.transparent = true; f.renderOrder = 8; rig.add(f);
      spills.push(f);
    }

    // ------------------------------------------------------------------ annotations
    const glowLine = (curve, r = 0.012) => { const m = mat.glow(); const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.round(curve.getLength() * 120), r, 8, false), m); mesh.renderOrder = 12; rig.add(mesh); mesh.userData.n = mesh.geometry.index.count; return mesh; };
    // the whole loop, traced on "loop"
    const loopPts = []; for (const s of segs) for (const p of s.pts) loopPts.push(p.clone().add(V3(0, 0, 0.035)));
    const loopLine = glowLine(new Poly(loopPts), 0.011);
    const YELLOW = col(C.accent).multiplyScalar(2.0), RED = col(C.stop).multiplyScalar(2.4), ORANGE = col(C.hot).multiplyScalar(2.0), BLUE = col(C.cold).multiplyScalar(2.0);
    // problem: heat flows in from the warm kitchen; heat cannot flow out on its own
    const arrIn = P.arrow(mat.glow(), { shaft: 0.03, head: 0.09, headLength: 0.2 }); arrIn.children.forEach((c) => { c.renderOrder = 13; }); rig.add(arrIn);
    const arrOut = P.arrow(mat.glow(), { shaft: 0.03, head: 0.09, headLength: 0.2 }); arrOut.children.forEach((c) => { c.renderOrder = 13; }); rig.add(arrOut);
    const arrSpill = P.arrow(mat.glow(), { shaft: 0.03, head: 0.09, headLength: 0.2 }); arrSpill.children.forEach((c) => { c.renderOrder = 13; }); rig.add(arrSpill);
    const setArrowCol = (a, c, o) => a.children.forEach((m) => { m.material.color.copy(c); m.material.opacity = o; });
    const bar = (w, h) => { const g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.01), mat.glow()); const c = new THREE.Mesh(new THREE.BoxGeometry(w * 0.3, h * 0.85, 0.01), mat.glow()); c.position.z = 0.006; b.renderOrder = 14; c.renderOrder = 15; g.add(b, c); rig.add(g); return g; };
    const blockOut = bar(0.07, 0.42); blockOut.position.set(XD + 0.12, 0.05, 0.12);
    const blockSpill = bar(0.07, 0.42); blockSpill.position.set(XF + 0.55, -0.35, 0.3); blockSpill.rotation.z = -0.5;
    const setBar = (g, o, k = 1) => { g.visible = o > 0.01; g.children[0].material.color.copy(RED).multiplyScalar(k); g.children[0].material.opacity = 0.92 * o; g.children[1].material.color.setScalar(1.6); g.children[1].material.opacity = 0.95 * o; };
    // a yellow ring round the compressor on "pump"
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.175, 0.195, 64), mat.glow()); ring.position.set(XK, YK0 + 0.15, 0.15); ring.renderOrder = 13; rig.add(ring);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHERE ', ['COLD', 'accent']], ['COMES FROM']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:all') + 0.3, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Refrigerant', color: C.cold, anchor: () => V3(-0.05, EY[1], ZE + 0.03), at: [800, 700], from: tLiquid, to: T.problem - 0.15 });
    overlay.label({ text: 'Compressor', anchor: () => V3(XK + 0.1, YK0 + 0.24, 0.05), at: [600, 560], from: tPump, to: T.dump - 0.15 });
    overlay.label({ text: 'Condenser', color: C.hot, anchor: () => V3(XC, 0.5, -0.1), at: [620, 520], from: tBack, to: T.payoff - 0.15 });

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [-0.08, 0.1, 0], width: 3.3, az: -20, el: 6 };
    const PART_SHOT = { center: [-0.18, 0.1, 0], width: 3.45, az: -36, el: 8 };
    const PROB_SHOT = { center: [0.38, 0.2, 0], width: 3.2, az: 14, el: 6 };
    const COIL_SHOT = { center: [-0.06, 0.82, 0], width: 1.85, az: -10, el: 7 };
    const SOAK_SHOT = { center: [-0.06, 0.3, 0], width: 2.65, az: -14, el: 8 };
    const COMP_SHOT = { center: [-0.43, -0.96, 0], width: 0.85, az: -24, el: 8 };
    const BACK_SHOT = { center: [-0.72, 0.3, 0], width: 2.9, az: -66, el: 8 };
    const FOOD_SHOT = { center: [-0.05, 0.15, 0], width: 2.5, az: -12, el: 7 };
    const TWIST_SHOT = { center: [0.38, 0.12, 0], width: 3.9, az: -16, el: 9 };
    const shots = [
      [0, OPEN_SHOT],
      [T.part - 0.3, { ...OPEN_SHOT, az: -16, width: 3.2 }, 'outCubic'],
      [tLoopW + 0.3, PART_SHOT, 'inOut'],
      [T.problem - 0.2, { ...PART_SHOT, az: -39 }, 'linear'],
      ...whipOut(T.problem, { ...PART_SHOT, az: -39 }, 40),
      ...whipIn(T.problem, PROB_SHOT, -45),
      [tKitchen, { ...PROB_SHOT, az: 18, width: 3.1 }, 'inOut'],
      [T.boil - 0.2, { ...PROB_SHOT, az: 20, width: 3.05 }, 'linear'],
      ...whipOut(T.boil, { ...PROB_SHOT, az: 20, width: 3.05 }, -40),
      ...whipIn(T.boil, COIL_SHOT, 45),
      [tColder, { ...COIL_SHOT, az: -14, width: 1.8 }, 'inOut'],
      [T.soak - 0.1, { ...COIL_SHOT, az: -15 }, 'linear'],
      [tFoodHeat + 0.2, SOAK_SHOT, 'inOut'],
      [tSweat + 0.3, { center: [-0.06, 0.72, 0], width: 1.75, az: -11, el: 7 }, 'inOut'],
      [T.squeeze - 0.2, { center: [-0.06, 0.74, 0], width: 1.7, az: -9, el: 7 }, 'linear'],
      ...whipOut(T.squeeze, { center: [-0.06, 0.74, 0], width: 1.7, az: -8, el: 7 }, -40),
      ...whipIn(T.squeeze, COMP_SHOT, 45),
      [tSqueezing, { ...COMP_SHOT, az: -18, width: 0.78 }, 'inOut'],
      [T.dump - 0.2, { ...COMP_SHOT, az: -16, width: 0.77 }, 'linear'],
      ...whipOut(T.dump, { ...COMP_SHOT, az: -16, width: 0.77 }, -40),
      ...whipIn(T.dump, BACK_SHOT, 45),
      [tBack, { ...BACK_SHOT, az: -62, width: 2.8 }, 'inOut'],
      [T.payoff - 0.2, { ...BACK_SHOT, az: -58, width: 2.95, center: [-0.75, 0.42, 0] }, 'inOut'],
      ...whipOut(T.payoff, { ...BACK_SHOT, az: -58, width: 2.95, center: [-0.75, 0.42, 0] }, 40),
      ...whipIn(T.payoff, FOOD_SHOT, -45),
      [tGone, { ...FOOD_SHOT, width: 2.35, az: -10 }, 'inOut'],
      [T.twist - 0.2, { ...FOOD_SHOT, width: 2.3, az: -9 }, 'linear'],
      ...whipOut(T.twist, { ...FOOD_SHOT, width: 2.3, az: -8 }, 40),
      ...whipIn(T.twist, TWIST_SHOT, -45),
      [tWarmer2, { ...TWIST_SHOT, az: -22, width: 3.95 }, 'inOut'],
      [T.loop - 0.2, { ...TWIST_SHOT, az: -23, width: 3.95 }, 'linear'],
      ...whipOut(T.loop, { ...TWIST_SHOT, az: -23, width: 3.95 }, 40, 0.16),
      ...whipIn(T.loop, { ...OPEN_SHOT, az: -12, width: 3.45 }, -45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      stage.floor.position.y = YG - 0.01;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tHot + 0.05, 0.02) + shake(t, tOpen + 0.5, 0.025);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

      // door
      const a = doorAng(t);
      doorPivot.rotation.y = a;
      const dc = crossing(doorLocal, a);
      doorCut.visible = !!dc;
      if (dc) { doorCut.position.set((dc[0] + dc[1]) / 2, (DY0 + DY1) / 2, 0.0015); doorCut.scale.set(Math.max(1e-4, dc[1] - dc[0]), DY1 - DY0, 1); }
      const hc = crossing(handleLocal, a);
      handleCut.visible = !!hc;
      if (hc) { handleCut.position.set((hc[0] + hc[1]) / 2, 0.62, 0.0018); handleCut.scale.set(Math.max(1e-4, hc[1] - hc[0]), 0.55, 1); }

      // compressor
      const py = pistonY(t);
      piston.position.set(XK, py + 0.02, 0);
      const hgt = Math.max(0.002, SL1 - (py + 0.04));
      gasHead.position.set(XK, py + 0.04 + hgt / 2, 0); gasHead.scale.set(1, hgt, 1);
      const squeezeGlow = 0.35 + 0.65 * window01(t, tSqueezing - 0.1, T.dump + 0.3, 0.2, 0.4);
      gasMat.color.copy(ORANGE).multiplyScalar((0.4 + 0.6 * (1 - (hgt - 0.006) / 0.06)) * squeezeGlow);
      gasMat.opacity = 0.75;

      // refrigerant beads
      const clk = t;
      for (let i = 0; i < NB; i++) {
        const tau = (((i / NB) + clk / TLOOP) % 1 + 1) % 1;
        const [sg, k] = beadAt(tau, bp);
        const c = lerp(sg.c0, sg.c1, k);
        const liquid = sg.name === 'cap' ? 1 : sg.name === 'evap' ? 1 - Math.min(1, k / 0.35) : sg.name === 'cond' ? Math.max(0, (k - 0.3) / 0.7) : 0;
        const size = sg.name === 'cap' ? 0.0115 : lerp(0.0135, 0.0175, liquid);
        bd.position.copy(bp); bd.scale.setScalar(size); bd.updateMatrix(); beads.setMatrixAt(i, bd.matrix);
        tempCol(c, bc); beads.setColorAt(i, bc);
      }
      beads.instanceMatrix.needsUpdate = true; beads.instanceColor.needsUpdate = true;

      // the coils glow when they are named
      evapMat.emissiveIntensity = 0.18 + 0.5 * pulse(t, tBoils + 0.1, 0.5) + 0.35 * pulse(t, tColder + 0.1, 0.45) + 0.3 * pulse(t, tLiquid + 0.1, 0.45);
      condMat.emissiveIntensity = 0.14 + 0.55 * window01(t, tHotter, T.payoff, 0.3, 0.4) + 0.4 * pulse(t, tBack + 0.1, 0.45);

      // food: warm pulse on "food's heat", cold glow at the payoff
      const fw = pulse(t, tFoodHeat + 0.1, 0.5);
      const fc = window01(t, tCold, T.twist + 0.1, 0.3, 0.3);
      foodMats.forEach((m) => { m.emissive.copy(col(C.hot)).multiplyScalar(0.25 * fw).add(col(C.cold).multiplyScalar(0.22 * fc + 0.12 * pulse(t, tGone + 0.05, 0.5))); });

      // heat off the food into the cold coil
      const fh = foodHeat(t);
      heatFlows.forEach((f, i) => { f.update(t, { speed: 0.33, amount: 1, phase: i * 0.21 }); f.material.opacity = fh; f.visible = fh > 0.01; });
      // heat out of the back
      const pl = plume(t);
      wisps.forEach((f, i) => { f.update(t, { speed: 0.38, amount: 1, phase: i * 0.37 }); f.material.opacity = Math.min(1, 0.7 * pl * (i % 2 === 0 || pl > 0.9 ? 1 : 0.0)); f.material.color.copy(col(C.hot)).multiplyScalar(1.4 + 0.5 * Math.min(1, pl)); f.visible = f.material.opacity > 0.01; });
      // cold air out of the open door
      const sp = (t >= T.twist && t < T.end) ? ramp(t, tOpen + 0.2, tCool + 0.2) * (1 - ramp(t, T.loop, T.loop + 0.6)) : 0;
      spills.forEach((f, i) => { f.update(t, { speed: 0.5, amount: 1, phase: i * 0.29 }); f.material.opacity = sp; f.visible = sp > 0.01; });

      // the loop, traced on "loop"
      const lo = (t >= T.part && t < T.problem + 0.1) ? ramp(t, tLiquid + 0.1, tLiquid + 0.3) * (1 - ramp(t, T.problem - 0.25, T.problem + 0.05)) : 0;
      loopLine.visible = lo > 0.01;
      loopLine.geometry.setDrawRange(0, Math.max(3, Math.floor(loopLine.userData.n * Math.max(0.02, ramp(t, tLiquid + 0.15, tLoopW + 0.45, 'inOut')) / 3) * 3));
      loopLine.material.color.copy(YELLOW); loopLine.material.opacity = 0.9 * lo;

      // problem arrows
      const ai = (t >= T.problem && t < T.boil) ? ramp(t, tFlows - 0.05, tFlows + 0.2) * (1 - ramp(t, tKitchen - 0.25, tKitchen)) : 0;
      arrIn.setFromTo([XD + 0.75, 0.62, 0.15], [XD + 0.06, 0.48, 0.15], Math.max(0.02, ramp(t, tFlows - 0.05, tWarm + 0.25, 'outCubic')));
      arrIn.visible = ai > 0.01; setArrowCol(arrIn, ORANGE, 0.92 * ai);
      const ao = (t >= T.problem && t < T.boil) ? ramp(t, tKitchen - 0.1, tKitchen + 0.15) * (1 - ramp(t, T.boil - 0.35, T.boil - 0.1)) : 0;
      const aoLen = ramp(t, tKitchen - 0.05, tWarmer - 0.05, 'outCubic');
      arrOut.setFromTo([0.0, 0.08, 0.15], [lerp(0.0, XD + 0.1, aoLen), 0.08, 0.15], 1);
      arrOut.visible = ao > 0.01 && aoLen > 0.05; setArrowCol(arrOut, col(C.hot).multiplyScalar(2.0), 0.92 * ao);
      setBar(blockOut, (t >= T.problem && t < T.boil) ? ramp(t, tWarmer - 0.05, tWarmer + 0.1) * (1 - ramp(t, T.boil - 0.35, T.boil - 0.1)) : 0, 1 + 0.6 * pulse(t, tWarmer + 0.08, 0.4));

      // compressor ring
      const rg = (t >= T.squeeze && t < T.dump) ? window01(t, tPump - 0.05, tSqueezes + 0.4, 0.15, 0.3) : 0;
      ring.visible = rg > 0.01; ring.material.color.copy(YELLOW).multiplyScalar(1 + 0.5 * pulse(t, tPump + 0.12, 0.4)); ring.material.opacity = 0.9 * rg;

      // twist: the cold spill arrow, blocked on "warmer"
      const as = (t >= T.twist && t < T.loop + 0.4) ? ramp(t, tCool - 0.05, tCool + 0.2) * (1 - ramp(t, T.loop - 0.1, T.loop + 0.2)) : 0;
      arrSpill.setFromTo([XF + 0.15, 0.1, 0.3], [XF + 0.95, -0.4, 0.3], Math.max(0.02, ramp(t, tCool - 0.05, tCool + 0.5, 'outCubic')));
      arrSpill.visible = as > 0.01; setArrowCol(arrSpill, BLUE, 0.92 * as);
      blockSpill.position.set(XF + 0.62, -0.19, 0.32);
      setBar(blockSpill, (t >= T.twist && t < T.loop + 0.4) ? ramp(t, tWarmer2 - 0.05, tWarmer2 + 0.1) * (1 - ramp(t, T.loop - 0.1, T.loop + 0.2)) : 0, 1 + 0.6 * pulse(t, tWarmer2 + 0.08, 0.4));

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'slide', -20, { dur: T.part });                          // the loop already running
    SND(cue('hook.end') + 0.05, 'tick', -12, { pitch: 1.0 });
    SND(tMoves + 0.15, 'pop', -14, { pitch: 0.9 });
    SND(tLiquid, 'pop', -12);
    SND(tLiquid + 0.15, 'slide', -14, { dur: tLoopW + 0.3 - tLiquid });
    SND(cue('part:pipe') + 0.25, 'tick', -11, { pitch: 1.2 });
    cutWhoosh(T.problem);
    SND(tFlows, 'whoosh', -16, { dur: 0.7 });
    SND(tKitchen, 'slide', -15, { dur: tWarmer - tKitchen });
    SND(tWarmer + 0.3, 'buzz', -14);
    cutWhoosh(T.boil);
    SND(tBoils + 0.1, 'pop', -13, { pitch: 1.2 });
    SND(tBoils + 0.3, 'pop', -16, { pitch: 1.35 });
    SND(tColder + 0.15, 'tick', -11, { pitch: 1.3 });
    SND(tSoaks, 'whoosh', -16, { dur: 1.1, reverse: true });
    SND(tFoodHeat + 0.1, 'pop', -13, { pitch: 0.95 });
    SND(tSweat + 0.2, 'tick', -12, { pitch: 1.1 });
    cutWhoosh(T.squeeze);
    SND(tPump, 'pop', -12);
    for (let k = 0; k < 4; k++) SND(tSqueezes + k * 0.5, 'click', -15 + (k === 0 ? 2 : 0), { pitch: 0.8 });
    SND(tHot + 0.05, 'thunk', -8); SND(tHot + 0.08, 'clunk', -12);
    cutWhoosh(T.dump);
    SND(tHotter + 0.1, 'slide', -15, { dur: 0.8 });
    SND(tBack, 'pop', -12, { pitch: 1.05 });
    SND(tAway, 'whoosh', -14, { dur: 1.2, reverse: true });
    cutWhoosh(T.payoff);
    SND(tCold + 0.1, 'tick', -12, { pitch: 1.2 });
    SND(cue('payoff.end') + 0.05, 'ding', -10);
    cutWhoosh(T.twist);
    SND(tOpen - 0.1, 'slide', -13, { dur: 0.6 });
    SND(tOpen + 0.5, 'thunk', -12);
    SND(tCool + 0.1, 'whoosh', -16, { dur: 1.0 });
    SND(tWarmer2 + 0.2, 'buzz', -14);
    cutWhoosh(T.loop);
    SND(T.loop + 0.2, 'slide', -15, { dur: T.end - T.loop - 0.45 });
    SND(T.end - 0.3, 'thunk', -14);

    return { update, sounds };
  },
};
