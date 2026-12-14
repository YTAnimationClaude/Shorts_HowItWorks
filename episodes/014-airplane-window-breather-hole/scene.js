// Episode 014 — the breather hole in a plane window.
// One set, joined by whip-pans between its regions:
//   a piece of fuselage wall cut in half along the cabin (section plane z = 0, the front half drawn as glass):
//   the cabin lining with the thin inner pane, the window well, then the window itself in its rubber seal and
//   frame: the middle pane (blue) with its tiny hole near the bottom, a gap, and the outer pane (orange) in the
//   skin. X runs from the cabin (-) to the outside (+).
//   Cabin air is teal dots. The hole lets cabin air into the gap, so the middle pane has the same push on both
//   sides; the outer pane carries the load (it bows out). The outer pane cracks: the gap air escapes, the middle
//   pane takes the load.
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
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, fill: cue('fill') - 0.08, equal: cue('equal') - 0.08,
      outer: cue('outer') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tHookHole = cue('hook:hole') - 0.05;
    const tDamage = cue('hook:damage');
    const tPurpose = cue('hook:purpose');
    const tThree = cue('part:three') - 0.05;
    const tPanes = cue('part:panes') - 0.05;
    const tPartHole = cue('part:hole') - 0.05;
    const tMiddle = cue('part:middle') - 0.05;
    const tHeight = cue('problem:cruising');
    const tAir = cue('problem:air') - 0.05;
    const tPushes = cue('problem:pushes') - 0.05;
    const tHard = cue('problem:hard');
    const tFillHole = cue('fill:hole') - 0.05;
    const tFillCabin = cue('fill:cabin') - 0.1;
    const tGap = cue('fill:gap') - 0.05;
    const tFillPane = cue('fill:pane');
    const tSame = cue('equal:same') - 0.05;
    const tBoth = cue('equal:both') - 0.05;
    const tOuterW = cue('outer:outer') - 0.05;
    const tTakes = cue('outer:takes') - 0.05;
    const tWhole = cue('outer:whole') - 0.05;
    const tLoad = cue('outer:load');
    const tWaits = cue('payoff:waits') - 0.05;
    const tSpare = cue('payoff:spare') - 0.05;
    const tCracks = cue('twist:cracks');
    const tFresh = cue('twist:fresh') - 0.05;
    const tTwTakes = cue('twist:takes') - 0.05;
    const tTwLoad = cue('twist:load');

    // ------------------------------------------------------------------ dimensions (scene units)
    const NSE = 2.6;                                             // window outline: a superellipse
    const se = (th) => { const c = Math.cos(th), s = Math.sin(th); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / NSE), Math.sign(s) * Math.pow(Math.abs(s), 2 / NSE)]; };
    const ovalPts = (a, b, n = 96, cw = false) => { const out = []; for (let i = 0; i < n; i++) { const th = (i / n) * Math.PI * 2 * (cw ? -1 : 1); const [cz, cy] = se(th); out.push([cz * b, cy * a]); } return out; };
    const AP = 0.78, BP = 0.53;                                  // middle + outer pane: half-height, half-width
    const AI = 0.92, BI = 0.67;                                  // inner pane and window well
    const XM = -0.14, TM = 0.05;                                 // middle pane: centre, thickness
    const XO = 0.08, TO = 0.07;                                  // outer pane
    const XI = -0.59, TI = 0.022;                                // inner (scratch) pane
    const YH = -0.6, RH = 0.024;                                 // the hole (drawn larger than life)
    const GAP0 = XM + TM / 2, GAP1 = XO - TO / 2;                // the gap between middle and outer pane
    const WY = 1.35, WZ = 1.1;                                   // wall panel half-height / half-width
    const LIN0 = -0.64, LIN1 = -0.6;                             // cabin lining
    const SK0 = 0.115, SK1 = 0.155;                              // skin
    const FR0 = -0.2, FR1 = SK0;                                 // window frame (forging)
    const SE0 = -0.175, SE1 = 0.11;                              // rubber seal

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const LINING = '#8c93a0', LINING_CUT = '#c6cbd3';
    const FRAME = '#8a919c', FRAME_CUT = '#b9bec6';
    const SKIN = '#c9ced6', SKIN_CUT = '#e2e5ea';
    const SEAL = '#2a2e38', SEAL_CUT = '#4a505c';
    const M = {
      lining: withClip(mat.plastic(LINING, 0.55), clipBack), liningFront: withClip(mat.plastic(LINING, 0.55, { transparent: true }), clipFront),
      frame: withClip(mat.metal(FRAME, 0.38), clipBack), frameFront: withClip(mat.metal(FRAME, 0.38, { transparent: true }), clipFront),
      skin: withClip(mat.metal(SKIN, 0.3), clipBack), skinFront: withClip(mat.metal(SKIN, 0.3, { transparent: true }), clipFront),
      seal: withClip(mat.plastic(SEAL, 0.7), clipBack), sealFront: withClip(mat.plastic(SEAL, 0.7, { transparent: true }), clipFront),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      liningCut: mat.cut(LINING_CUT), frameCut: mat.cut(FRAME_CUT), skinCut: mat.cut(SKIN_CUT), sealCut: mat.cut(SEAL_CUT),
    };
    for (const k of ['lining', 'frame', 'skin', 'seal']) M[k].side = THREE.DoubleSide;
    const fronts = [M.liningFront, M.frameFront, M.skinFront, M.sealFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const rig = new THREE.Group(); scene.add(rig);

    // a layer of the wall: an outline with an oval hole, extruded through X from x0 to x1, sectioned
    const layer = (outer, hole, x0, x1, back, front) => {
      for (const m of [back, front, M.glass]) {
        const g = P.extrude(outer, x1 - x0, m, { holes: [hole], bevel: 0 });
        g.rotation.y = Math.PI / 2; g.position.x = (x0 + x1) / 2;
        if (m === M.glass) noShadow(g);
        rig.add(g);
      }
    };
    const rectPts = (hw, hh) => [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]];
    // lining, skin (big panels with the window opening)
    layer(rectPts(WZ, WY), ovalPts(AI, BI, 96, true), LIN0, LIN1, M.lining, M.liningFront);
    rig.add(P.cutFace([[LIN0, AI, LIN1, WY], [LIN0, -WY, LIN1, -AI]], M.liningCut, 0.001));
    layer(rectPts(WZ, WY), ovalPts(AP + 0.05, BP + 0.05, 96, true), SK0, SK1, M.skin, M.skinFront);
    rig.add(P.cutFace([[SK0, AP + 0.05, SK1, WY], [SK0, -WY, SK1, -(AP + 0.05)]], M.skinCut, 0.001));
    // the window well from the lining to the frame
    layer(ovalPts(AI + 0.022, BI + 0.022), ovalPts(AI, BI, 96, true), LIN1, FR0, M.lining, M.liningFront);
    rig.add(P.cutFace([[LIN1, AI, FR0, AI + 0.022], [LIN1, -AI - 0.022, FR0, -AI]], M.liningCut, 0.001));
    // window frame (forging) and the rubber seal that holds both panes
    layer(ovalPts(AI + 0.06, BI + 0.06), ovalPts(AP + 0.05, BP + 0.05, 96, true), FR0, FR1, M.frame, M.frameFront);
    rig.add(P.cutFace([[FR0, AP + 0.05, FR1, AI + 0.06], [FR0, -AI - 0.06, FR1, -(AP + 0.05)]], M.frameCut, 0.0012));
    layer(ovalPts(AP + 0.05, BP + 0.05), ovalPts(AP - 0.045, BP - 0.045, 96, true), SE0, SE1, M.seal, M.sealFront);
    rig.add(P.cutFace([[SE0, AP - 0.045, SE1, AP + 0.05], [SE0, -AP - 0.05, SE1, -(AP - 0.045)]], M.sealCut, 0.0016));

    // ------------------------------------------------------------------ panes (they can bow outward)
    // pane surface: two faces on a polar grid + the rim; x is displaced by bulge * (1 - s^2)
    const paneGeo = (a, b, th, NR = 14, NA = 80) => {
      const pos = [], w = [], idx = [];
      for (const f of [-1, 1]) {
        const base = pos.length / 3;
        for (let k = 0; k <= NR; k++) {
          const s = k / NR;
          for (let j = 0; j < NA; j++) { const [cz, cy] = se((j / NA) * Math.PI * 2); pos.push(f * th / 2, s * cy * a, s * cz * b); w.push(1 - s * s); }
        }
        for (let k = 0; k < NR; k++) for (let j = 0; j < NA; j++) {
          const i0 = base + k * NA + j, i1 = base + k * NA + (j + 1) % NA, i2 = i0 + NA, i3 = i1 + NA;
          if (f > 0) idx.push(i0, i2, i1, i1, i2, i3); else idx.push(i0, i1, i2, i1, i3, i2);
        }
      }
      const rb = pos.length / 3;
      for (const f of [-1, 1]) for (let j = 0; j < NA; j++) { const [cz, cy] = se((j / NA) * Math.PI * 2); pos.push(f * th / 2, cy * a, cz * b); w.push(0); }
      for (let j = 0; j < NA; j++) { const i0 = rb + j, i1 = rb + (j + 1) % NA, i2 = i0 + NA, i3 = i1 + NA; idx.push(i0, i1, i2, i1, i3, i2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      g.userData = { x0: Float32Array.from(pos.filter((_, i) => i % 3 === 0)), w: Float32Array.from(w), b: null };
      g.computeVertexNormals();
      return g;
    };
    const bendGeo = (g, bulge) => {
      if (g.userData.b !== null && Math.abs(g.userData.b - bulge) < 1e-6) return;
      g.userData.b = bulge;
      const p = g.attributes.position, { x0, w } = g.userData;
      for (let i = 0; i < p.count; i++) p.setX(i, x0[i] + bulge * w[i]);
      p.needsUpdate = true; g.computeVertexNormals();
    };
    // the pane's cut face at z = 0: a strip from y0 to y1, following the bulge
    const stripGeo = (y0, y1, a, th, N = 48) => {
      const g = new THREE.BufferGeometry(), pos = [], idx = [];
      for (let i = 0; i <= N; i++) { const y = lerp(y0, y1, i / N); pos.push(-th / 2, y, 0, th / 2, y, 0); }
      for (let i = 0; i < N; i++) { const a0 = 2 * i; idx.push(a0, a0 + 1, a0 + 2, a0 + 1, a0 + 3, a0 + 2); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
      g.userData = { a, th, b: null }; g.computeVertexNormals();
      return g;
    };
    const bendStrip = (g, bulge) => {
      if (g.userData.b !== null && Math.abs(g.userData.b - bulge) < 1e-6) return;
      g.userData.b = bulge;
      const p = g.attributes.position, { a, th } = g.userData;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i), s = y / a; p.setX(i, (i % 2 ? th / 2 : -th / 2) + bulge * (1 - s * s)); }
      p.needsUpdate = true;
    };
    const glowCut = (c) => { const m = mat.cut(c); m.emissive = col(c); m.emissiveIntensity = 0; return m; };
    const makePane = (a, b, th, xc, tint, glassOp, cutCol, splitAt = null) => {
      const g = paneGeo(a, b, th);
      const back = withClip(mat.glass(tint, glassOp), clipBack);
      const front = withClip(mat.glass(tint, glassOp), clipFront);
      const ghost = withClip(mat.ghost(C.ghost, 0.03, 0.4), clipFront);
      const meshes = [back, front, ghost].map((m) => { const o = P.mesh(g, m, { cast: false }); o.position.x = xc; o.renderOrder = 2; rig.add(o); return o; });
      const cutM = glowCut(cutCol);
      const strips = (splitAt ? [[-a, splitAt[0]], [splitAt[1], a]] : [[-a, a]]).map(([y0, y1]) => {
        const sg = stripGeo(y0, y1, a, th); const o = P.mesh(sg, cutM, { cast: false }); o.position.set(xc, 0, 0.0022); rig.add(o); return sg;
      });
      return { g, back, front, cutM, strips, meshes, xc, th, a };
    };
    const inner = makePane(AI, BI, TI, XI, '#cfe6ff', 0.16, '#dfe7f0');
    const middle = makePane(AP, BP, TM, XM, C.cold, 0.22, '#6cbcff', [YH - RH, YH + RH]);
    const outer = makePane(AP, BP, TO, XO, C.hot, 0.2, '#ffa95e');
    const panes = [inner, middle, outer];
    const paneFronts = panes.map((p) => p.front);

    // the hole: a dark rim on the middle pane, and an accent ring when it is pointed at
    const holeRim = new THREE.Mesh(new THREE.TorusGeometry(RH + 0.004, 0.005, 10, 40), mat.metal('#3a404b', 0.5));
    holeRim.rotation.y = Math.PI / 2; holeRim.position.set(XM - TM / 2 - 0.002, YH, 0); rig.add(holeRim);
    const holeRim2 = holeRim.clone(); holeRim2.position.x = XM + TM / 2 + 0.002; rig.add(holeRim2);
    const ringMat = mat.glow();
    const holeRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.009, 12, 56), ringMat);
    holeRing.rotation.y = Math.PI / 2; holeRing.position.set(XM - TM / 2 - 0.01, YH, 0.0); holeRing.renderOrder = 14; rig.add(holeRing);
    const holeRingSide = new THREE.Mesh(new THREE.RingGeometry(0.06, 0.078, 48), ringMat);
    holeRingSide.position.set(XM, YH, 0.03); holeRingSide.renderOrder = 14; rig.add(holeRingSide);

    // ------------------------------------------------------------------ air (teal dots)
    const dotGeo = new THREE.SphereGeometry(0.021, 12, 8);
    const dots = (n, size = 1) => {
      const m = mat.emissive(C.air, 1.9); m.transparent = true;
      const inst = new THREE.InstancedMesh(dotGeo, m, n); inst.frustumCulled = false; inst.renderOrder = 9; rig.add(inst);
      inst.userData.size = size;
      return inst;
    };
    const ovalSample = (i, a, b, sMax, zMin, zMax) => {
      for (let k = 0; k < 40; k++) {
        const s = sMax * Math.sqrt(rand(i * 31 + k * 7 + 3)), th = rand(i * 17 + k * 11 + 5) * Math.PI * 2;
        const [cz, cy] = se(th); const z = s * cz * b, y = s * cy * a;
        if (z >= zMin && z <= zMax) return [y, z];
      }
      return [0, (zMin + zMax) / 2];
    };
    // cabin (room side of the lining), the window well (between inner and middle pane), the gap, outside
    const NA_ = 30, NB = 44, NG = 30, NOUT = 9;
    const baseA = [], baseB = [], baseG = [], baseO = [];
    for (let i = 0; i < NA_; i++) baseA.push([lerp(-1.5, -0.78, rand(i * 5 + 1)), lerp(-1.05, 1.05, rand(i * 9 + 2)), lerp(-0.9, -0.05, rand(i * 13 + 3))]);
    for (let i = 0; i < NB; i++) { const [y, z] = ovalSample(i + 100, AI, BI, 0.86, -0.6, 0.18); baseB.push([lerp(XI + 0.06, XM - 0.06, rand(i * 7 + 11)), y, z]); }
    for (let i = 0; i < NG; i++) { const [y, z] = ovalSample(i + 300, AP, BP, 0.88, -0.45, 0.1); baseG.push([lerp(GAP0 + 0.03, GAP1 - 0.03, rand(i * 3 + 17)), y, z]); }
    for (let i = 0; i < NOUT; i++) baseO.push([lerp(0.32, 1.35, rand(i * 19 + 23)), lerp(-1.0, 1.0, rand(i * 23 + 29)), lerp(-0.7, 0.3, rand(i * 29 + 31))]);
    const jit = (i, t, amp) => [amp * Math.sin(t * (2.1 + rand(i * 3 + 1) * 1.6) + rand(i * 5 + 2) * 6.28), amp * Math.sin(t * (1.7 + rand(i * 7 + 3) * 1.5) + rand(i * 11 + 4) * 6.28), amp * Math.sin(t * (1.9 + rand(i * 13 + 5) * 1.4) + rand(i * 17 + 6) * 6.28)];
    const dA = dots(NA_), dB = dots(NB), dG = dots(NG), dO = dots(NOUT);
    const dObj = new THREE.Object3D();
    const setDot = (inst, i, x, y, z, s) => { dObj.position.set(x, y, z); dObj.scale.setScalar(Math.max(1e-4, s)); dObj.updateMatrix(); inst.setMatrixAt(i, dObj.matrix); };
    const H0 = V3(XM - TM / 2 - 0.16, YH + 0.02, 0.01), H1 = V3(XM, YH, 0.01), H2 = V3(XM + TM / 2 + 0.03, YH + 0.02, 0.0);
    const KR = V3(XO, 0.25, -0.02);                              // where the outer pane cracks through
    // a dot entering the gap through the hole (u 0..1), ending on its place in the gap
    const pv = new THREE.Vector3();
    const enterPath = (u, bx, by, bz) => {
      if (u < 0.4) return pv.copy(H0).lerp(H1, u / 0.4);
      if (u < 0.55) return pv.copy(H1).lerp(H2, (u - 0.4) / 0.15);
      const k = anim.ease.outQuad((u - 0.55) / 0.45); return pv.copy(H2).lerp(V3(bx, by, bz), k);
    };
    const escapePath = (u, bx, by, bz, ox, oy, oz) => {
      if (u < 0.45) return pv.set(bx, by, bz).lerp(KR, anim.ease.inQuad(u / 0.45));
      return pv.copy(KR).lerp(V3(ox, oy, oz), anim.ease.outQuad((u - 0.45) / 0.55));
    };
    const tEnter = (i) => tFillCabin + (i / NG) * Math.max(0.6, tFillPane - tFillCabin - 0.3);
    const ENTER_D = 0.75;
    const tEscape = (i) => tCracks + 0.08 + (i / NG) * 0.9;
    const ESC_D = 0.7;
    // after the crack: a thin trickle of cabin air through the hole and out of the crack
    const trickle = P.flow(new THREE.CatmullRomCurve3([V3(XM - 0.3, YH + 0.04, 0.01), H1, V3(XM + 0.07, YH + 0.06, 0.01), V3(-0.02, -0.1, 0.0), V3(0.03, 0.2, -0.01), KR, V3(0.45, 0.32, -0.05), V3(0.9, 0.42, -0.1)], false, 'catmullrom', 0.3), { count: 12, size: 0.017, color: C.air, intensity: 1.7 });
    trickle.material.transparent = true; trickle.renderOrder = 9; rig.add(trickle);
    // the gap glows when it is named
    const gapGlowMat = mat.glow();
    const gapGlow = P.cutFace([[GAP0, -AP + 0.03, GAP1, AP - 0.03]], gapGlowMat, 0.003); gapGlow.renderOrder = 6; rig.add(gapGlow);

    // ------------------------------------------------------------------ arrows (the push of the air)
    const arrowSet = (list, opts) => list.map(([a, b]) => { const m = mat.emissive(C.air, 2.0); m.transparent = true; m.depthTest = false; const g = P.arrow(m, opts); g.renderOrder = 12; g.userData = { a, b, m }; rig.add(g); return g; });
    const AY = [-0.3, 0.08, 0.44];
    const bigPush = arrowSet(AY.map((y) => [[XI + 0.08, y, 0.02], [XM - TM / 2 - 0.02, y, 0.02]]), { shaft: 0.016, head: 0.045, headLength: 0.085 });
    const midL = arrowSet(AY.map((y) => [[XM - TM / 2 - 0.17, y, 0.02], [XM - TM / 2 - 0.012, y, 0.02]]), { shaft: 0.011, head: 0.032, headLength: 0.055 });
    const midR = arrowSet(AY.map((y) => [[GAP1 - 0.008, y, 0.02], [GAP0 + 0.012, y, 0.02]]), { shaft: 0.011, head: 0.032, headLength: 0.055 });
    const outR = arrowSet(AY.map((y) => [[GAP0 + 0.008, y, 0.02], [GAP1 - 0.012, y, 0.02]]), { shaft: 0.011, head: 0.032, headLength: 0.055 });
    const outside = arrowSet(AY.map((y) => [[SK1 + 0.1, y, 0.02], [SK1 + 0.02, y, 0.02]]), { shaft: 0.007, head: 0.02, headLength: 0.035 });
    const showArrows = (set, o, u = 1, bright = 1) => set.forEach((g) => { const { a, b, m } = g.userData; const bx = g.userData.dx || 0; g.setFromTo([a[0] + bx, a[1], a[2]], [b[0] + bx, b[1], b[2]], Math.max(0.02, u)); g.visible = o > 0.01 && u > 0.02; m.opacity = o; m.color.copy(col(C.air)).multiplyScalar(2.0 * bright); });

    // ------------------------------------------------------------------ annotations
    // equal push: a green line on each face of the middle pane
    const eqMat = mat.glow();
    const eqLines = [XM - TM / 2 - 0.008, XM + TM / 2 + 0.008].map((x) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.012, 2 * AP - 0.1, 0.006), eqMat); m.position.set(x, 0, 0.012); m.renderOrder = 13; rig.add(m); return m; });
    // the crack: jagged red lines with a white core on the outer pane, and a red bar across its cut face
    const crackPaths = [];
    {
      const jag = (pts, seed) => pts.map(([y, z], i) => [y + (i && i < pts.length - 1 ? (rand(seed + i) - 0.5) * 0.06 : 0), z + (i && i < pts.length - 1 ? (rand(seed + i * 3) - 0.5) * 0.05 : 0)]);
      const main = jag([[0.25, -0.005], [0.17, -0.08], [0.1, -0.13], [0.0, -0.2], [-0.12, -0.24], [-0.26, -0.33], [-0.38, -0.36]], 41);
      const br1 = jag([[0.1, -0.13], [0.2, -0.22], [0.28, -0.3], [0.36, -0.33]], 53);
      const br2 = jag([[-0.12, -0.24], [-0.16, -0.12], [-0.22, -0.05]], 67);
      const br3 = jag([[0.25, -0.005], [0.38, -0.04], [0.5, -0.02]], 79);
      for (const pts of [main, br1, br2, br3]) crackPaths.push(new THREE.CatmullRomCurve3(pts.map(([y, z]) => V3(XO - TO / 2 - 0.006, y, z)), false, 'catmullrom', 0.1));
    }
    const crackMat = mat.glow(), crackCore = mat.glow();
    const cracks = crackPaths.map((c) => {
      const o = new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.011, 8, false), crackMat); o.renderOrder = 15; rig.add(o);
      const k = new THREE.Mesh(new THREE.TubeGeometry(c, 60, 0.004, 6, false), crackCore); k.renderOrder = 16; rig.add(k);
      return [o, k];
    });
    const crackBar = new THREE.Mesh(new THREE.BoxGeometry(TO + 0.07, 0.04, 0.008), crackMat); crackBar.position.set(XO, 0.25, 0.012); crackBar.renderOrder = 15; rig.add(crackBar);
    const crackBarCore = new THREE.Mesh(new THREE.BoxGeometry(TO + 0.05, 0.013, 0.008), crackCore); crackBarCore.position.set(XO, 0.25, 0.016); crackBarCore.renderOrder = 16; rig.add(crackBarCore);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['THREE PANES,'], ['ONE ', ['HOLE', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: tDamage + 0.45, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Middle pane', color: C.cold, anchor: () => V3(XM, 0.3, -0.12), at: [270, 520], from: tMiddle, to: T.problem - 0.15 });
    overlay.label({ text: 'Cabin air', color: C.air, anchor: () => V3(-1.05, 0.45, 0.1), at: [280, 470], from: tAir, to: T.fill - 0.15 });
    overlay.label({ text: 'Breather hole', anchor: () => V3(XM - TM / 2, YH - 0.03, 0.0), at: [400, 1100], from: tFillHole, to: T.equal - 0.15 });
    overlay.label({ text: 'Outer pane', color: C.hot, anchor: () => V3(XO + TO / 2, -0.25, -0.1), at: [640, 1110], from: tOuterW, to: T.payoff - 0.15 });

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [-0.2, -0.05, 0], width: 3.2, az: -52, el: 6 };
    const shots = [
      [0, OPEN_SHOT],
      [tDamage + 0.4, { center: [-0.18, -0.3, 0], width: 2.4, az: -46, el: 5 }, 'inOut'],
      [T.part - 0.1, { center: [-0.18, -0.3, 0], width: 2.35, az: -45, el: 5 }, 'linear'],
      [tPanes + 0.3, { center: [-0.22, 0.0, 0], width: 2.75, az: -22, el: 6 }, 'inOut'],
      [tPartHole + 0.1, { center: [-0.18, -0.2, 0], width: 2.4, az: -20, el: 6 }, 'inOut'],
      [T.problem - 0.2, { center: [-0.16, -0.16, 0], width: 2.3, az: -18, el: 6 }, 'linear'],
      ...whipOut(T.problem, { center: [-0.16, -0.16, 0], width: 2.3, az: -17, el: 6 }, -40),
      ...whipIn(T.problem, { center: [-0.5, 0.05, 0], width: 3.3, az: -40, el: 8 }, 45),
      [tPushes, { center: [-0.4, 0.02, 0], width: 3.05, az: -32, el: 7 }, 'inOut'],
      [T.fill - 0.2, { center: [-0.36, 0.0, 0], width: 2.95, az: -29, el: 7 }, 'linear'],
      ...whipOut(T.fill, { center: [-0.36, 0.0, 0], width: 2.95, az: -28, el: 7 }, 40),
      ...whipIn(T.fill, { center: [-0.12, -0.56, 0], width: 1.0, az: -26, el: 6 }, -45),
      [tFillCabin + 0.2, { center: [-0.1, -0.54, 0], width: 1.0, az: -18, el: 6 }, 'inOut'],
      [tFillPane, { center: [-0.06, -0.28, 0], width: 1.55, az: -16, el: 6 }, 'inOut'],
      [T.equal - 0.2, { center: [-0.06, -0.26, 0], width: 1.6, az: -14, el: 6 }, 'linear'],
      ...whipOut(T.equal, { center: [-0.06, -0.26, 0], width: 1.6, az: -13, el: 6 }, 40),
      ...whipIn(T.equal, { center: [-0.1, 0.1, 0], width: 1.15, az: -24, el: 5 }, -45),
      [tBoth, { center: [-0.08, 0.08, 0], width: 1.05, az: -12, el: 5 }, 'inOut'],
      [T.outer - 0.2, { center: [-0.08, 0.08, 0], width: 1.05, az: -9, el: 5 }, 'linear'],
      ...whipOut(T.outer, { center: [-0.08, 0.08, 0], width: 1.05, az: -8, el: 5 }, 40),
      ...whipIn(T.outer, { center: [0.05, 0.08, 0], width: 1.3, az: 10, el: 6 }, -45),
      [tLoad, { center: [0.06, 0.06, 0], width: 1.22, az: 4, el: 5 }, 'inOut'],
      [T.payoff - 0.2, { center: [0.06, 0.06, 0], width: 1.2, az: 2, el: 5 }, 'linear'],
      ...whipOut(T.payoff, { center: [0.06, 0.06, 0], width: 1.2, az: 1, el: 5 }, -40),
      ...whipIn(T.payoff, { center: [-0.1, 0.02, 0], width: 1.9, az: -30, el: 6 }, 45),
      [T.twist - 0.2, { center: [-0.08, 0.02, 0], width: 1.75, az: -20, el: 6 }, 'inOut'],
      ...whipOut(T.twist, { center: [-0.08, 0.02, 0], width: 1.75, az: -19, el: 6 }, 40),
      ...whipIn(T.twist, { center: [0.0, 0.08, 0], width: 1.75, az: -30, el: 6 }, -45),
      [tCracks + 0.6, { center: [0.05, 0.1, 0], width: 1.8, az: -24, el: 6 }, 'inOut'],
      [tTwLoad, { center: [-0.05, 0.05, 0], width: 1.75, az: -18, el: 6 }, 'inOut'],
      [T.loop - 0.2, { center: [-0.05, 0.04, 0], width: 1.85, az: -18, el: 6 }, 'linear'],
      ...whipOut(T.loop, { center: [-0.05, 0.04, 0], width: 1.85, az: -17, el: 6 }, -40, 0.16),
      ...whipIn(T.loop, { center: [-0.2, -0.04, 0], width: 3.0, az: -44, el: 6 }, 45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ the story's state
    const outerBulge = (t) => 0.065 * ramp(t, tWhole - 0.1, tLoad + 0.35, 'inOut') * (1 - ramp(t, tCracks, tCracks + 0.25, 'outQuad'));
    const middleBulge = (t) => 0.04 * ramp(t, tTwTakes - 0.05, tTwLoad + 0.3, 'inOut') * (1 - ramp(t, T.loop + 0.3, T.loop + 1.0, 'inOut'));

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.4), YELLOW = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.0), TEAL = col(C.air).multiplyScalar(1.6);

    function update(t) {
      stage.floor.position.y = -WY - 0.2;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tHard + 0.1, 0.03) + shake(t, tLoad + 0.15, 0.02, 0.3) + shake(t, tCracks + 0.05, 0.035);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [-1.0, 7.5, 7]);

      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });
      paneFronts.forEach((m, i) => { m.opacity = [0.16, 0.22, 0.2][i] * (0.35 + 0.65 * solid); });

      // panes: bulge, glow
      const ob = outerBulge(t), mb = middleBulge(t);
      bendGeo(outer.g, ob); outer.strips.forEach((g) => bendStrip(g, ob));
      bendGeo(middle.g, mb); middle.strips.forEach((g) => bendStrip(g, mb));
      bendGeo(inner.g, 0); inner.strips.forEach((g) => bendStrip(g, 0));
      // "three panes": each lights up in turn (yellow), then the middle one in its own blue
      const tick = (k) => pulse(t, lerp(tThree, tPanes + 0.05, k / 2) + 0.12, 0.45);
      inner.cutM.emissive.copy(col(C.accent)); inner.cutM.emissiveIntensity = 0.55 * tick(0);
      const midGlow = 0.6 * window01(t, tMiddle, T.problem - 0.1, 0.2, 0.3) + 0.45 * pulse(t, tWaits + 0.2, 0.5) + 0.7 * pulse(t, tSpare + 0.15, 0.5)
        + 0.55 * ((t >= T.twist && t < T.loop + 0.6) ? ramp(t, tTwTakes - 0.05, tTwTakes + 0.25) * (1 - ramp(t, T.loop, T.loop + 0.5)) : 0)
        + 0.25 * (t >= T.payoff && t < T.twist ? ramp(t, tWaits, tWaits + 0.3) : 0);
      const midTick = 0.55 * tick(1);
      middle.cutM.emissive.copy(col(midTick > midGlow ? C.accent : C.cold)); middle.cutM.emissiveIntensity = Math.max(midTick, midGlow);
      const outGlow = 0.65 * ((t >= T.outer && t < tCracks + 0.4) ? ramp(t, tOuterW, tOuterW + 0.25) * (1 - ramp(t, T.payoff + 0.2, T.payoff + 0.6)) : 0) + 0.35 * pulse(t, tLoad + 0.15, 0.5);
      const outTick = 0.55 * tick(2);
      outer.cutM.emissive.copy(col(outTick > outGlow ? C.accent : C.hot)); outer.cutM.emissiveIntensity = Math.max(outTick, outGlow);
      outer.back.opacity = 0.2 + 0.12 * Math.min(1, outGlow);
      middle.back.opacity = 0.22 + 0.12 * Math.min(1, midGlow);

      // the hole ring
      const hr = 0.95 * Math.max(window01(t, tHookHole, tPurpose + 0.4, 0.15, 0.3), (t >= T.part && t < T.problem) ? window01(t, tPartHole, T.problem - 0.1, 0.15, 0.3) : 0,
        (t >= T.fill && t < T.equal) ? window01(t, tFillHole, tFillPane - 0.2, 0.15, 0.4) : 0);
      holeRing.visible = hr > 0.01; holeRingSide.visible = hr > 0.01;
      const hp = 1 + 0.5 * (pulse(t, tHookHole + 0.15, 0.4) + pulse(t, tPartHole + 0.15, 0.4) + pulse(t, tFillHole + 0.15, 0.4));
      ringMat.color.copy(YELLOW).multiplyScalar(hp / 1.0); ringMat.opacity = hr;
      // ring faces the camera side it is seen from: the round one from the cabin, the flat one in the section view
      const camSide = Math.abs(Math.sin(s.az * Math.PI / 180));
      holeRing.material.opacity = hr; holeRing.visible = hr > 0.01 && camSide > 0.45; holeRingSide.visible = hr > 0.01 && camSide <= 0.45;

      // cabin air
      const airB = 0.55 + 0.45 * ramp(t, tAir - 0.05, tAir + 0.3) * (t < T.fill + 0.5 ? 1 : 1 - 0.3 * ramp(t, T.fill, T.fill + 0.5));
      for (let i = 0; i < NA_; i++) { const [x, y, z] = baseA[i], j = jit(i, t, 0.035); setDot(dA, i, x + j[0], y + j[1], z + j[2], 1); }
      for (let i = 0; i < NB; i++) { const [x, y, z] = baseB[i], j = jit(i + 200, t, 0.03); setDot(dB, i, x + j[0], y + j[1], z + j[2], 1); }
      dA.instanceMatrix.needsUpdate = true; dB.instanceMatrix.needsUpdate = true;
      dA.material.color.copy(TEAL).multiplyScalar(airB); dB.material.color.copy(TEAL).multiplyScalar(airB);
      // the gap: empty, fills through the hole, empties through the crack
      let anyG = false;
      for (let i = 0; i < NG; i++) {
        const [bx, by, bz] = baseG[i];
        const te = tEnter(i), tx = tEscape(i);
        let sc = 0;
        if (t >= te && t < T.loop + 0.4) {
          const j = jit(i + 400, t, 0.02);
          if (t < te + ENTER_D) { enterPath((t - te) / ENTER_D, bx, by, bz); sc = 1; }
          else if (t < tx || t < tCracks) { pv.set(bx + j[0] * 0.5, by + j[1], bz + j[2]); sc = 1; }
          else if (t < tx + ESC_D) { const ox = 0.6 + rand(i * 37 + 1) * 0.7, oy = 0.25 + (rand(i * 41 + 2) - 0.5) * 0.9, oz = -0.3 + (rand(i * 43 + 3) - 0.5) * 0.6; escapePath((t - tx) / ESC_D, bx, by, bz, ox, oy, oz); sc = 1 - ramp(t, tx + ESC_D * 0.6, tx + ESC_D); }
        }
        if (sc > 0) anyG = true;
        setDot(dG, i, pv.x, pv.y, pv.z, sc);
      }
      dG.instanceMatrix.needsUpdate = true; dG.visible = anyG;
      dG.material.color.copy(TEAL).multiplyScalar(1 + 0.4 * pulse(t, tGap + 0.2, 0.5));
      for (let i = 0; i < NOUT; i++) { const [x, y, z] = baseO[i], j = jit(i + 600, t, 0.05); setDot(dO, i, x + j[0], y + j[1], z + j[2], 0.8); }
      dO.instanceMatrix.needsUpdate = true; dO.material.color.copy(TEAL).multiplyScalar(0.55);
      // trickle through the hole after the crack
      const tk = (t >= T.twist && t < T.loop + 0.4) ? ramp(t, tCracks + 0.5, tCracks + 0.9) * (1 - ramp(t, T.loop - 0.1, T.loop + 0.3)) : 0;
      trickle.update(t, { speed: 0.35, amount: ramp(t, tCracks + 0.5, tFresh + 0.4, 'linear') }); trickle.material.opacity = 0.85 * tk; if (tk < 0.01) trickle.visible = false;
      // the gap glows when named
      const gg = (t >= T.fill && t < T.equal) ? 0.22 * pulse(t, tGap + 0.25, 0.7) : 0;
      gapGlow.visible = gg > 0.005; gapGlowMat.color.copy(TEAL); gapGlowMat.opacity = gg;

      // arrows
      const bp = (t >= T.problem && t < T.fill) ? ramp(t, tPushes, tPushes + 0.35) * (1 - ramp(t, T.fill - 0.35, T.fill - 0.1)) : 0;
      showArrows(bigPush, 0.95 * bp, ramp(t, tPushes, tPushes + 0.45, 'outCubic'), 1 + 0.4 * pulse(t, tHard + 0.1, 0.4));
      const eqL = (t >= T.equal && t < T.outer) ? ramp(t, tSame - 0.05, tSame + 0.25) * (1 - ramp(t, T.outer - 0.35, T.outer - 0.1)) : 0;
      const eqR = (t >= T.equal && t < T.outer) ? ramp(t, tSame + 0.2, tSame + 0.45) * (1 - ramp(t, T.outer - 0.35, T.outer - 0.1)) : 0;
      showArrows(midL, 0.95 * eqL, ramp(t, tSame - 0.05, tSame + 0.35, 'outCubic'));
      showArrows(midR, 0.95 * eqR, ramp(t, tSame + 0.2, tSame + 0.6, 'outCubic'));
      const eqG = (t >= T.equal && t < T.outer) ? ramp(t, tBoth, tBoth + 0.25) * (1 - ramp(t, T.outer - 0.35, T.outer - 0.1)) : 0;
      eqLines.forEach((m) => { m.visible = eqG > 0.01; m.position.x = m.position.x; }); eqMat.color.copy(GREEN); eqMat.opacity = 0.9 * eqG;
      const oa = (t >= T.outer && t < T.twist) ? ramp(t, tTakes - 0.05, tTakes + 0.25) * (1 - ramp(t, T.payoff + 0.3, T.payoff + 0.7)) : 0;
      outR.forEach((g) => { g.userData.dx = 0; });
      showArrows(outR, 0.95 * oa, ramp(t, tTakes - 0.05, tTakes + 0.4, 'outCubic'), 1 + 0.3 * pulse(t, tLoad + 0.1, 0.4));
      outside.forEach((g) => { g.userData.dx = ob; });
      showArrows(outside, 0.55 * oa, ramp(t, tTakes + 0.15, tTakes + 0.5, 'outCubic'), 0.7);
      const ml = (t >= T.twist && t < T.loop + 0.4) ? ramp(t, tTwTakes - 0.1, tTwTakes + 0.2) * (1 - ramp(t, T.loop - 0.1, T.loop + 0.25)) : 0;
      const mlSet = midL;
      if (ml > 0.01) showArrows(mlSet, 0.95 * ml, ramp(t, tTwTakes - 0.1, tTwTakes + 0.3, 'outCubic'), 1 + 0.3 * pulse(t, tTwLoad + 0.1, 0.4));

      // the crack
      const ck = (t >= T.twist && t < T.loop + 0.8) ? ramp(t, tCracks - 0.02, tCracks + 0.08) * (1 - ramp(t, T.loop + 0.1, T.loop + 0.7)) : 0;
      const grow = ramp(t, tCracks - 0.02, tCracks + 0.35, 'outCubic');
      cracks.forEach(([o, k], i) => {
        const g = i === 0 ? grow : ramp(t, tCracks + 0.08 + i * 0.05, tCracks + 0.4 + i * 0.05, 'outCubic');
        for (const m of [o, k]) { m.visible = ck > 0.01 && g > 0.02; const n = m.geometry.index.count; m.geometry.setDrawRange(0, Math.max(3, Math.floor(n * g / 3) * 3)); }
      });
      crackMat.color.copy(RED).multiplyScalar(1 + 0.5 * pulse(t, tCracks + 0.1, 0.4)); crackMat.opacity = 0.95 * ck;
      crackCore.color.setScalar(1.6); crackCore.opacity = 0.9 * ck;
      crackBar.visible = ck > 0.01; crackBarCore.visible = ck > 0.01;

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -21, { dur: 2.2 });                        // the hiss of air at height
    SND(tHookHole + 0.12, 'tick', -12, { pitch: 1.2 });
    SND(cue('hook.end') + 0.03, 'pop', -13);
    SND(T.part + 0.1, 'slide', -17, { dur: 0.7 });
    for (let k = 0; k < 3; k++) SND(lerp(tThree, tPanes + 0.05, k / 2) + 0.12, 'tick', -11, { pitch: 1.0 + 0.15 * k });
    SND(tPartHole + 0.15, 'tick', -12, { pitch: 1.35 });
    SND(tMiddle, 'pop', -12);
    cutWhoosh(T.problem);
    SND(tHeight, 'whoosh', -18, { dur: 0.9, reverse: true });
    SND(tAir, 'pop', -13, { pitch: 0.95 });
    SND(tPushes + 0.05, 'slide', -15, { dur: 0.5 });
    SND(cue('problem.end') + 0.02, 'thunk', -8);
    cutWhoosh(T.fill);
    SND(tFillHole + 0.1, 'pop', -12, { pitch: 1.1 });
    SND(tFillCabin + 0.05, 'whoosh', -16, { dur: tFillPane - tFillCabin, reverse: true });
    SND(tGap + 0.2, 'tick', -12, { pitch: 1.15 });
    cutWhoosh(T.equal);
    SND(tSame + 0.05, 'click', -12, { pitch: 1.0 });
    SND(tSame + 0.3, 'click', -12, { pitch: 1.05 });
    SND(cue('equal.end') + 0.02, 'ding', -12, { pitch: 1.1 });
    cutWhoosh(T.outer);
    SND(tOuterW, 'pop', -12, { pitch: 0.9 });
    SND(tTakes + 0.05, 'slide', -15, { dur: 0.6 });
    SND(tLoad + 0.25, 'clunk', -10);
    cutWhoosh(T.payoff);
    SND(tWaits + 0.15, 'tick', -13, { pitch: 1.1 });
    SND(cue('payoff.end') + 0.02, 'ding', -9);
    cutWhoosh(T.twist);
    SND(tCracks + 0.05, 'buzz', -13);
    SND(tCracks + 0.12, 'whoosh', -13, { dur: 1.0 });
    SND(tTwTakes + 0.05, 'slide', -15, { dur: 0.5 });
    SND(cue('twist.end') + 0.02, 'clunk', -9);
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'whoosh', -19, { dur: T.end - T.loop - 0.15 });

    return { update, sounds };
  },
};
