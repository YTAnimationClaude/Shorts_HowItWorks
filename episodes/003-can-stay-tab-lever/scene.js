// Episode 003 — the stay-on tab of a drink can.
// One can, three views, joined by whip-pans:
//   side — the can top sliced through the tab's long axis (back half solid with cut faces, front half
//          glass): the tab rocking on its rivet, the nose pressing the panel, the panel swinging in.
//   top  — the whole lid from above (lid solid, can body glass): the score line, the hinge, the rivet.
//   old  — the same lid with an old ring-pull, which tears its panel right off.
// The tab angle is the only input; the panel angle is computed from where the tab's nose is, and the
// tear along the score follows the panel. Everything is a pure function of time; cues come from
// build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, invLerp, ease, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ dimensions (1 unit ≈ 20 mm)
    const R_LID = 1.255, LID_T = 0.03;      // centre panel of the lid ("end"), top surface at y = 0
    const XH = 0.07, PL = 0.92;              // panel hinge line (just in front of the rivet), panel length
    const W0 = 0.17, WM = 0.36, SM = 0.56;   // panel half-width at the hinge, at its widest, where it is widest
    const YP = 0.02, TAB_T = 0.035;          // tab underside height (its pivot on the rivet), tab thickness
    const NOSE = 0.345;                      // nose tip, measured from the rivet
    const RING_X = -0.86;                    // ring end of the tab
    const OPEN = 70;                         // tab angle once the can is open (deg)
    const PHI_MAX = 82;                      // the panel hangs almost straight down
    const PRE = 5;                           // the panel barely gives before the score cracks (deg)
    const R_BODY = 1.65, Y_BOTTOM = -6.2;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      tab: cue('tab') - 0.08, vent: cue('vent') - 0.08, push: cue('push') - 0.05, hinge: cue('hinge') - 0.08,
      twist: cue('twist') - 0.08, stays: cue('twist:this') - 0.12, loop: cue('loop') - 0.05, end: duration,
    };
    // hook: lift, crack, push in — a fast first pass
    const hCrack = cue('hook:open') + 0.12;
    const hPush = [cue('hook:you#2') - 0.05, cue('hook.end') - 0.05];
    // tab line
    const tRock = cue('tab:lever') + 0.3;
    const tRivet = cue('tab:rivet') - 0.05;
    const tPressed = cue('tab:pressed') + 0.1;
    // score line
    const tDraw = [cue('score:around') - 0.05, cue('score:opening') + 0.45];
    const tScore = cue('score:score') - 0.05;
    const tThin = cue('score:paper') - 0.05;
    // vent line
    const tLift = [cue('vent:lift') - 0.05, cue('vent:ring') + 0.35];
    const tPivot = cue('vent:pivots') - 0.05;
    const tNose = [cue('vent:nose') - 0.1, cue('vent:cracks') + 0.1];
    const tCrack = cue('vent:cracks') + 0.14;                       // just after "cracks"
    const tHiss = cue('vent:hiss') - 0.1;
    // push line
    const tPush = [cue('push:keep') + 0.1, cue('push:can') + 0.15];
    const tPanel = cue('push:panel') - 0.05;
    const tHome = tPush[1];                                         // the panel reaches the bottom of its swing
    // hinge line
    const tHingeW = cue('hinge:hinge') - 0.05;
    const tNothing = cue('hinge:nothing') - 0.05;
    const tTug = cue('hinge:off') + 0.05;
    // twist
    const tRip = [cue('twist:ripped') - 0.12, cue('twist:off') + 0.12];
    const tFly = cue('twist:completely') + 0.05;
    const tLitter = cue('twist:litter') + 0.05;
    const tStays = cue('twist:stays') - 0.05;
    const tTug2 = cue('twist:on') + 0.05;

    const setOf = (t) => (t < T.tab ? 'side' : t < T.vent ? 'top' : t < T.hinge ? 'side' : t < T.twist ? 'top' : t < T.stays ? 'old' : t < T.loop ? 'top' : 'side');

    // ------------------------------------------------------------------ the mechanism, computed
    // tab angle θ (deg, ring end up) and crack (0..1: the score has broken at the vent)
    const hookTheta = (tau) => {
      if (tau < -0.6) return 0;
      if (tau < 0) return 3 * ease.inOut((tau + 0.6) / 0.6);
      if (tau < hPush[0]) return lerp(3, 9, ease.outQuad(invLerp(0, hCrack, tau)));
      return lerp(9, OPEN, ease.inOut(invLerp(hPush[0], hPush[1], tau)));
    };
    function mech(t) {
      if (t < T.tab) return { th: hookTheta(t), crack: ramp(t, hCrack, hCrack + 0.12, 'linear') };
      if (t < T.vent) return { th: 7 * pulse(t, tRock, 0.5), crack: 0 };
      if (t < T.push) {
        const th = t < tNose[0] ? 6 * ramp(t, tLift[0], tLift[1], 'outCubic') : lerp(6, 9, ramp(t, tNose[0], tNose[1]));
        return { th, crack: ramp(t, tCrack, tCrack + 0.12, 'linear') };
      }
      if (t < T.hinge) return { th: lerp(9, OPEN, ramp(t, tPush[0], tPush[1], 'inOut')), crack: 1 };
      if (t < T.loop) {
        const tug = t < T.twist ? pulse(t, tTug, 0.36) : pulse(t, tTug2, 0.36);
        return { th: OPEN + 4 * tug, crack: 1 };
      }
      return { th: hookTheta(t - T.end), crack: 0 };
    }
    const noseAt = (th) => [NOSE * Math.cos(th * DEG), YP - NOSE * Math.sin(th * DEG)];
    /** Panel angle (deg, far end down): the panel rests on the tab's nose; before the crack it can hardly move. */
    function panelPhi(th, crack) {
      const [xn, yn] = noseAt(th);
      let phi = yn >= 0 ? 0 : xn - XH <= 0.01 ? PHI_MAX : Math.atan2(-yn, xn - XH) / DEG;
      return Math.min(phi, PHI_MAX, lerp(PRE, PHI_MAX, crack));
    }
    /** How far the tear has run round the score (0..1). The vent is the first tenth; the rest follows the panel. */
    const tearOf = (phi, crack) => (crack <= 0 ? 0 : 0.1 * crack + 0.9 * clamp((phi - 6) / 48));

    // ------------------------------------------------------------------ outlines (plan view: [x, z])
    const halfW = (s) => W0 + (WM - W0) * Math.sin((Math.PI / 2) * clamp(s / SM));
    const panelOutline = (() => {               // hinge at s = 0, far end at s = PL
      const pts = [], RF = PL - SM;
      for (let i = 0; i <= 24; i++) { const s = (i / 24) * SM; pts.push([s, -halfW(s)]); }
      for (let i = 1; i < 40; i++) { const a = -Math.PI / 2 + (i / 40) * Math.PI; pts.push([SM + RF * Math.cos(a), RF * Math.sin(a)]); }
      for (let i = 24; i >= 0; i--) { const s = (i / 24) * SM; pts.push([s, halfW(s)]); }
      return pts;
    })();
    const circle = (r, n = 128) => Array.from({ length: n }, (_, i) => [Math.cos((i / n) * Math.PI * 2) * r, Math.sin((i / n) * Math.PI * 2) * r]);
    // plan outline -> slab lying in XZ, top at y = 0, bottom at y = -thick
    function planGeo(outline, thick, { holes = [], bevel = 0 } = {}) {
      const sh = new THREE.Shape(outline.map(([x, z]) => new THREE.Vector2(x, -z)));
      for (const h of holes) sh.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
      const depth = thick - 2 * bevel;
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
      g.translate(0, 0, -(depth + bevel));
      g.rotateX(-Math.PI / 2);
      return P.smoothExtrusion(g);
    }
    // score path on the lid, from the hinge's +z end, round the far end, to its -z end
    const scorePts = panelOutline.slice().reverse().map(([s, z]) => V3(XH + s, 0.004, z));
    const scoreCurve = new THREE.CatmullRomCurve3(scorePts, false, 'centripetal');
    const ringPts = [...panelOutline.map(([s, z]) => V3(XH + s, 0.006, z))];
    const ringCurve = new THREE.CatmullRomCurve3(ringPts, true, 'centripetal');

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const LID = '#bfc6d1', LID_OLD = '#9aa2b0', BODY = '#a3acb9', CUT = '#dfe3ea', BODY_CUT = '#cdd2da';
    const M = {
      lid: withClip(mat.metal(LID, 0.5), clipBack),
      lidFront: withClip(mat.metal(LID, 0.5, { transparent: true }), clipFront),
      lidGlass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      body: mat.metal(BODY, 0.34),
      bodyFront: mat.metal(BODY, 0.34, { transparent: true }),
      bodyGlass: mat.ghost(C.ghost, 0.03, 0.4),
      rim: mat.metal(LID, 0.3),
      rimFront: mat.metal(LID, 0.3, { transparent: true }),
      rimGlass: mat.ghost(C.ghost, 0.035, 0.42),
      cut: mat.cut(CUT),
      bodyCut: mat.cut(BODY_CUT),
      tab: mat.signal(C.cold, 0.15),
      panel: mat.signal(C.hot, 0.12),
      rivet: mat.metal(LID, 0.28),
      button: mat.metal(LID, 0.3),
      old: mat.metal('#c9ced8', 0.55),
    };
    for (const m of [M.rivet, M.button]) { m.emissive = col(C.accent); m.emissiveIntensity = 0; }
    const noShadow = (o) => { o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; }); return o; };

    // ================================================================== THE CAN
    const can = new THREE.Group(); scene.add(can);
    // lid: centre panel with the opening cut out (the panel itself is its own, moving part)
    const lidGeo = planGeo(circle(R_LID), LID_T, { holes: [panelOutline.map(([s, z]) => [XH + s, z])] });
    const lidBack = P.mesh(lidGeo, M.lid);
    const lidFront = P.mesh(lidGeo, M.lidFront);
    const lidGlass = noShadow(new THREE.Mesh(lidGeo, M.lidGlass));
    const lidCut = P.cutFace([[-R_LID, -LID_T, XH, 0], [XH + PL, -LID_T, R_LID, 0]], M.cut, 0);
    can.add(lidBack, lidFront, lidGlass, lidCut);
    // rim: countersink, chuck wall and the double seam, as one solid ring
    const rimProfile = [[1.25, -0.004], [1.25, -0.035], [1.285, -0.1], [1.33, -0.1], [1.42, -0.03], [1.478, 0.03], [1.478, 0.285], [1.455, 0.315], [1.4, 0.315], [1.37, 0.28], [1.3, -0.06], [1.285, -0.066], [1.268, -0.004]];
    const rimBack = P.latheCut(rimProfile, M.rim, M.cut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 96 });
    const halfLathe = (profile, m) => {
      const pts = [...profile, profile[0]].map(([r, y]) => new THREE.Vector2(r, y));
      return new THREE.Mesh(new THREE.LatheGeometry(pts, 96, -Math.PI / 2, Math.PI), m);
    };
    const rimFront = halfLathe(rimProfile, M.rimFront); rimFront.material.side = THREE.DoubleSide; rimFront.castShadow = true;
    const rimGlass = noShadow(halfLathe(rimProfile, M.rimGlass));
    can.add(rimBack, rimFront, rimGlass);
    // body: neck and wall, thin
    const bodyProfile = [[1.42, -0.03], [1.65, -0.72], [R_BODY, Y_BOTTOM], [R_BODY - 0.03, Y_BOTTOM], [R_BODY - 0.03, -0.73], [1.4, -0.06]];
    const bodyBack = P.latheCut(bodyProfile, M.body, M.bodyCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 96 });
    const bodyFront = halfLathe(bodyProfile, M.bodyFront); bodyFront.material.side = THREE.DoubleSide;
    const bodyGlass = noShadow(halfLathe(bodyProfile, M.bodyGlass));
    can.add(bodyBack, bodyFront, bodyGlass);
    // the rivet's button, drawn up out of the lid
    const button = P.mesh(new THREE.CylinderGeometry(0.062, 0.07, YP + 0.006, 40), M.button); button.position.y = (YP - 0.006) / 2 + 0.003;
    can.add(button);

    // the tab: a lever, pivoting at the rivet
    const tabG = new THREE.Group(); tabG.position.set(0, YP, 0); can.add(tabG);
    {
      const out = [];
      for (let i = 0; i <= 20; i++) { const a = -Math.PI / 2 + (i / 20) * Math.PI; out.push([0.2 + 0.145 * Math.cos(a), 0.145 * Math.sin(a)]); }
      out.push([0.0, 0.25]);
      const r = 0.12, x0 = RING_X, x1 = -0.62;
      for (let i = 0; i <= 8; i++) { const a = Math.PI / 2 + (i / 8) * Math.PI / 2; out.push([x0 + r + r * Math.cos(a), 0.25 - r + r * Math.sin(a)]); }
      for (let i = 0; i <= 8; i++) { const a = Math.PI + (i / 8) * Math.PI / 2; out.push([x0 + r + r * Math.cos(a), -0.25 + r + r * Math.sin(a)]); }
      out.push([0.0, -0.25]);
      void x1;
      const hole = P.roundRect(-0.74, -0.15, -0.33, 0.15, 0.1, 6);
      const g = planGeo(out, TAB_T, { holes: [hole], bevel: 0.006 });
      g.translate(0, TAB_T, 0);
      tabG.add(P.mesh(g, M.tab));
      const head = P.mesh(new THREE.SphereGeometry(0.075, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), M.rivet);
      head.scale.y = 0.45; head.position.y = TAB_T; tabG.add(head);
    }
    // the panel: hinged at XH, swings down into the can
    const panG = new THREE.Group(); panG.position.set(XH, 0, 0); can.add(panG);
    panG.add(P.mesh(planGeo(panelOutline, LID_T * 0.95), M.panel));

    // the old ring-pull (twist): ring + strip riveted to its own panel; hinged for the rip at the far end
    const oldG = new THREE.Group(); oldG.position.set(XH + PL, 0, 0); can.add(oldG);
    {
      const pan = P.mesh(planGeo(panelOutline, LID_T * 0.95), M.old); pan.position.x = -PL; oldG.add(pan);
      const strip = P.mesh(planGeo(P.roundRect(-0.25, -0.12, 0.36, 0.12, 0.08, 4), 0.028), M.old); strip.position.set(-PL, 0.03, 0); oldG.add(strip);
      const ring = P.mesh(new THREE.TorusGeometry(0.2, 0.035, 14, 64), M.old); ring.rotation.x = Math.PI / 2; ring.position.set(-PL - 0.43, 0.02, 0); oldG.add(ring);
      const rv = P.mesh(new THREE.SphereGeometry(0.05, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), M.old); rv.scale.y = 0.5; rv.position.set(-PL + 0.22, 0.058, 0); oldG.add(rv);
    }

    // ------------------------------------------------------------------ annotations
    const glow = () => mat.glow();
    // score: torn part and intact part (rebuilt each frame from the same curve)
    const torn = new THREE.Mesh(new THREE.BufferGeometry(), glow()); torn.renderOrder = 10; can.add(torn);
    const intact = new THREE.Mesh(new THREE.BufferGeometry(), glow()); intact.renderOrder = 10; can.add(intact);
    for (const m of [torn, intact]) m.material.depthTest = true;
    torn.frustumCulled = intact.frustumCulled = false;
    const partTube = (mesh, u0, u1, r) => {
      mesh.geometry.dispose();
      if (u1 - u0 < 0.004) { mesh.geometry = new THREE.BufferGeometry(); mesh.visible = false; return; }
      const n = Math.max(4, Math.round((u1 - u0) * 140));
      const pts = Array.from({ length: n + 1 }, (_, i) => scoreCurve.getPointAt(lerp(u0, u1, i / n)));
      mesh.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), n * 2, r, 8, false);
      mesh.visible = true;
    };
    // hinge line and the rivet ring
    const hingeLine = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, W0 * 2, 10), glow());
    hingeLine.rotation.x = Math.PI / 2; hingeLine.position.set(XH, 0.006, 0); hingeLine.renderOrder = 11; hingeLine.material.depthTest = true; can.add(hingeLine);
    const rivetRing = new THREE.Mesh(new THREE.TorusGeometry(0.115, 0.013, 10, 64), glow());
    rivetRing.rotation.x = Math.PI / 2; rivetRing.position.set(0, 0.006, 0); rivetRing.renderOrder = 11; can.add(rivetRing);
    // old opening outline (red with a white core when the panel is gone)
    const oldRing = new THREE.Mesh(new THREE.TubeGeometry(ringCurve, 240, 0.024, 8, true), glow()); oldRing.renderOrder = 10; can.add(oldRing);
    const oldCore = new THREE.Mesh(new THREE.TubeGeometry(ringCurve, 240, 0.01, 8, true), glow()); oldCore.renderOrder = 11; oldCore.position.y = 0.004; can.add(oldCore);
    // lever arrows: ring end up, nose down
    const upMat = glow(), dnMat = glow();
    upMat.color.copy(col(C.accent).multiplyScalar(2.0)); dnMat.color.copy(col(C.accent).multiplyScalar(2.0));
    const upArrow = P.arrow(upMat, { shaft: 0.03, head: 0.09, headLength: 0.18 }); can.add(upArrow);
    const dnArrow = P.arrow(dnMat, { shaft: 0.03, head: 0.09, headLength: 0.18 }); can.add(dnArrow);
    upArrow.traverse((o) => { o.renderOrder = 12; }); dnArrow.traverse((o) => { o.renderOrder = 12; });
    // the hiss: gas escaping through the vent
    const vent = scoreCurve.getPointAt(0.04);
    // a small fan of three jets, so it reads as a puff rather than a single stream
    const hiss = [[-0.16, 0.26, 0], [0.04, 0.34, 0.33], [-0.3, 0.12, 0.67]].map(([dx, dz, ph]) => {
      const c = new THREE.CatmullRomCurve3([
        V3(vent.x + 0.03, -0.1, vent.z), V3(vent.x, 0.03, vent.z + 0.03),
        V3(vent.x + dx * 0.35, 0.28, vent.z + 0.05 + dz * 0.4), V3(vent.x + dx, 0.6, vent.z + 0.08 + dz),
      ]);
      const f = P.flow(c, { count: 9, size: 0.024, color: C.air, intensity: 1.9 }); can.add(f); f.userData.phase = ph;
      return f;
    });

    stage.floor.position.y = Y_BOTTOM - 0.3;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY THE TAB'], [['STAYS', 'accent'], ' ON']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:in') + 0.32, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const onTab = (x, z) => () => tabG.localToWorld(V3(x, TAB_T, z));
    overlay.label({ text: 'Tab', color: C.cold, anchor: onTab(-0.78, 0.2), at: [230, 560], from: cue('tab:tab') - 0.08, to: tRivet - 0.1 });
    overlay.label({ text: 'Rivet', anchor: [0, 0.06, 0.02], at: [240, 560], from: tRivet, to: tDraw[0] });
    overlay.label({ text: 'Score', anchor: () => scoreCurve.getPointAt(0.62), at: [820, 1080], from: tScore, to: T.vent - 0.25 });
    overlay.label({ text: 'Panel', color: C.hot, anchor: () => panG.localToWorld(V3(0.62, 0, 0.22)), at: [830, 1100], from: tPanel, to: T.hinge - 0.25 });
    overlay.label({ text: 'Hinge', anchor: [XH, 0.006, -0.08], at: [250, 1080], from: tHingeW, to: T.twist - 0.25 });

    // ------------------------------------------------------------------ camera
    const SIDE0 = { center: [-0.05, -0.1, 0], width: 2.9, az: -24, el: 22 };
    const TOP_A = { center: [-0.05, -0.05, 0], width: 3.3, az: -28, el: 50 };
    const OPEN_A = { center: [0.35, -0.25, 0], width: 2.9, az: 55, el: 48 };
    const shots = [
      [0, SIDE0],
      [1.35, { center: [0.08, -0.16, 0], width: 2.6, az: -14, el: 19 }, 'outCubic'],
      ...whipOut(T.tab, { center: [0.1, -0.18, 0], width: 2.55, az: -10, el: 19 }, -40),
      ...whipIn(T.tab, TOP_A, 45),
      [tRivet - 0.3, { center: [-0.25, 0, 0], width: 2.9, az: -22, el: 48 }, 'inOut'],
      [T.vent - 4.2 > tRivet ? tRivet + 0.9 : tRivet + 0.6, { center: [-0.2, 0, 0], width: 2.75, az: -18, el: 47 }, 'linear'],
      [tDraw[1], { center: [0.35, -0.02, 0], width: 3.0, az: -10, el: 56 }, 'inOut'],
      [tThin - 0.3, { center: [0.45, -0.02, 0], width: 2.8, az: -6, el: 56 }, 'linear'],
      [tThin + 0.4, { center: [0.7, -0.01, 0], width: 2.2, az: 2, el: 52 }, 'inOut'],
      ...whipOut(T.vent, { center: [0.7, -0.01, 0], width: 2.15, az: 4, el: 52 }, 40),
      ...whipIn(T.vent, { center: [-0.15, -0.05, 0], width: 2.7, az: -22, el: 21 }, -45),
      [tPivot, { center: [-0.12, -0.05, 0], width: 2.55, az: -18, el: 21 }, 'linear'],
      [tNose[0] + 0.3, { center: [0.2, -0.06, 0], width: 1.9, az: -12, el: 20 }, 'inOut'],
      [T.push, { center: [0.22, -0.06, 0], width: 1.85, az: -8, el: 21 }, 'linear'],
      [tPanel + 0.2, { center: [0.3, -0.3, 0], width: 2.6, az: -26, el: 32 }, 'inOut'],
      ...whipOut(T.hinge, { center: [0.3, -0.31, 0], width: 2.65, az: -30, el: 33 }, -40),
      ...whipIn(T.hinge, OPEN_A, 45),
      [T.twist - 0.2, { center: [0.33, -0.25, 0], width: 2.65, az: 46, el: 46 }, 'linear'],
      ...whipOut(T.twist, { center: [0.33, -0.25, 0], width: 2.6, az: 44, el: 46 }, -40),
      ...whipIn(T.twist, { center: [0.1, 0.05, 0], width: 3.2, az: -26, el: 48 }, 45),
      [tLitter, { center: [0.25, 0.0, 0], width: 3.0, az: -18, el: 54 }, 'inOut'],
      ...whipOut(T.stays, { center: [0.25, 0.0, 0], width: 2.95, az: -16, el: 54 }, 40),
      ...whipIn(T.stays, OPEN_A, -45),
      [T.loop - 0.2, { center: [0.33, -0.25, 0], width: 2.7, az: 47, el: 47 }, 'linear'],
      ...whipOut(T.loop, { center: [0.33, -0.25, 0], width: 2.65, az: 45, el: 47 }, 40),
      ...whipIn(T.loop, { center: [0.05, -0.12, 0], width: 2.7, az: -12, el: 20 }, -45),
      [T.end, SIDE0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4), NEUTRAL = col('#fff1c9').multiplyScalar(1.15);
    const ACC = col(C.accent).multiplyScalar(2.0);
    const tmp = new THREE.Color();

    function update(t) {
      const set = setOf(t);
      const side = set === 'side', old = set === 'old';
      const { th, crack } = mech(t);
      const phi = panelPhi(th, crack);
      const tear = tearOf(phi, crack);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, hCrack, 0.012, 0.25) + shake(t, tCrack, 0.016, 0.3) + shake(t, tHome, 0.02, 0.3) + shake(t, hPush[1], 0.014, 0.25) + shake(t, tFly - 0.1, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([0.1, -0.4, 0], 2.6, side ? [3.2, 7.5, 7] : [-3.0, 8.5, 5.5]);

      // the glass move (side view): solid near half at frame 0, glass by 0.6 s, solid again for the loop
      const solid = side ? (t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut') : 0) : 1;
      setOpacity(M.lidFront, solid); setOpacity(M.rimFront, solid); setOpacity(M.bodyFront, side ? solid : 0);
      M.lidFront.depthWrite = M.rimFront.depthWrite = solid > 0.98;
      M.bodyFront.depthWrite = false;
      lidFront.visible = rimFront.visible = solid > 0.004; bodyFront.visible = side && solid > 0.004;
      lidGlass.visible = rimGlass.visible = side;
      bodyGlass.visible = true;
      lidCut.visible = side;
      // lid colour: the old can is a duller, older aluminium
      const lc = old ? LID_OLD : LID;
      for (const m of [M.lid, M.lidFront, M.rim, M.rimFront]) m.color.set(lc);

      // the stay-tab and its panel
      tabG.visible = panG.visible = button.visible = !old;
      tabG.rotation.z = -th * DEG;
      panG.rotation.z = -phi * DEG;
      // glows
      const tabGlow = 0.15 + 0.85 * pulse(t, cue('tab:lever') + 0.12, 0.45) + 0.6 * pulse(t, cue('tab:tab') + 0.1, 0.4)
        + 0.7 * window01(t, tLift[0], tLift[1] + 0.3, 0.15, 0.3) + 0.4 * window01(t, tPush[0], tPush[0] + 1.2, 0.15, 0.4);
      M.tab.emissiveIntensity = tabGlow;
      M.panel.emissiveIntensity = 0.12 + 0.8 * pulse(t, tPanel + 0.15, 0.45);
      const rivetGlow = 1.2 * window01(t, tRivet, tRivet + 1.4, 0.15, 0.5) + 0.9 * pulse(t, tPressed, 0.45) + 1.1 * window01(t, tPivot, tPivot + 1.3, 0.12, 0.5);
      M.rivet.emissiveIntensity = M.button.emissiveIntensity = rivetGlow * 0.9;

      // rivet ring: yellow when named / pivoting, green when it holds
      const ringY = Math.max(window01(t, tRivet, tRivet + 1.6, 0.15, 0.4), window01(t, tPivot, tPivot + 1.4, 0.12, 0.4));
      const ringG = Math.max(window01(t, tNothing, T.twist - 0.05, 0.15, 0.2), window01(t, tStays, T.loop - 0.05, 0.15, 0.2));
      rivetRing.visible = !old && (ringY > 0.01 || ringG > 0.01);
      rivetRing.material.color.copy(ringG > 0.01 ? GREEN : ACC).multiplyScalar(1 + 0.6 * pulse(t, tNothing + 0.2, 0.4) + 0.6 * pulse(t, tStays + 0.2, 0.4));
      rivetRing.material.opacity = Math.max(ringY, ringG);
      rivetRing.scale.setScalar(1 + 0.25 * pulse(t, tPressed, 0.4));

      // hinge line
      const hingeA = Math.max(window01(t, tHingeW, T.twist - 0.05, 0.15, 0.2), ringG);
      hingeLine.visible = !old && hingeA > 0.01;
      hingeLine.material.color.copy(t >= tNothing && (t < T.twist || t >= tStays) ? GREEN : ACC).multiplyScalar(1 + 0.6 * pulse(t, tHingeW + 0.2, 0.4) + 0.6 * pulse(t, tNothing + 0.2, 0.4));
      hingeLine.material.opacity = hingeA;

      // score line
      let alpha = 0, draw = 1, r = 0.013, dim = 1;
      if (t < T.tab) alpha = ramp(t, 0.25, 0.6);
      else if (t < T.vent) { draw = ramp(t, tDraw[0], tDraw[1], 'inOut'); alpha = draw > 0 ? 1 : 0; r = lerp(0.013, 0.0075, ramp(t, tThin, tThin + 0.35)); }
      else if (t < T.hinge) alpha = 1;
      else if (t < T.loop && !old) { alpha = 1; dim = 0.35; }
      const thinFlash = 1 + 0.9 * pulse(t, tThin + 0.25, 0.4) + 0.6 * pulse(t, tScore + 0.15, 0.4);
      if (alpha > 0.01 && !old) {
        const tr = Math.min(tear, draw);
        partTube(torn, 0, tr, r * 1.15);
        partTube(intact, tr, draw, r);
        torn.material.color.copy(dim < 1 ? tmp.copy(NEUTRAL).multiplyScalar(dim) : GREEN).multiplyScalar(1 + 0.8 * pulse(t, (t < T.tab ? hCrack : tCrack) + 0.06, 0.3));
        intact.material.color.copy(NEUTRAL).multiplyScalar(thinFlash);
        torn.material.opacity = intact.material.opacity = alpha;
      } else { torn.visible = intact.visible = false; }

      // old ring-pull: peel about the far end, then off it flies
      oldG.visible = old;
      const oa = old ? window01(t, tLitter - 0.05, T.stays + 0.3, 0.2, 0.01) : 0;
      oldRing.visible = oldCore.visible = oa > 0.01;
      oldRing.material.color.copy(RED).multiplyScalar(1 + 0.4 * pulse(t, tLitter + 0.15, 0.4)); oldRing.material.opacity = oa;
      oldCore.material.color.setScalar(1.6); oldCore.material.opacity = oa;
      if (old) {
        const peel = ramp(t, tRip[0], tRip[1], 'inOut');
        const f = Math.max(0, t - tFly);
        oldG.position.set(XH + PL + 0.9 * f, 2.4 * f - 1.6 * f * f, 0.5 * f);
        oldG.rotation.set(1.8 * f, 0.9 * f, -(105 * peel) * DEG - 2.6 * f);
      }

      // lever arrows
      const ring = tabG.localToWorld(V3(RING_X + 0.06, TAB_T, 0));
      const upA = Math.max(window01(t, tLift[0], tLift[1] + 0.25, 0.12, 0.25), window01(t, tPush[0] - 0.1, tPush[0] + 1.3, 0.12, 0.3)) * (side ? 1 : 0);
      upArrow.setFromTo([ring.x - 0.02, ring.y + 0.1, 0.3], [ring.x - 0.02, ring.y + 0.62, 0.3], ramp(upA, 0, 1));
      upMat.opacity = upA;
      const [xn, yn] = noseAt(th);
      const dnA = Math.max(window01(t, tNose[0], tCrack + 0.3, 0.12, 0.25), window01(t, cue('push:shoves') - 0.1, tPanel + 0.4, 0.12, 0.25)) * (side ? 1 : 0);
      dnArrow.setFromTo([xn + 0.05, yn + 0.62, 0.3], [xn + 0.05, yn + 0.12, 0.3], ramp(dnA, 0, 1));
      dnMat.opacity = dnA;
      dnArrow.visible = dnA > 0.01; upArrow.visible = upA > 0.01;

      // hiss
      const amt = t < T.tab ? window01(t, hCrack, hCrack + 0.9, 0.08, 0.4) : side && t < T.push + 0.3 ? window01(t, tCrack, cue('vent.end') + 0.35, 0.08, 0.45) : 0;
      for (const f of hiss) f.update(t, { speed: 0.9, amount: amt, phase: f.userData.phase });
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    // hook
    S(0.0, 'shimmer', -8);
    S(0.0, 'slide', -13, { dur: 0.9 });
    S(hCrack, 'click', -7, { pitch: 1.3 });
    S(hCrack + 0.02, 'whoosh', -15, { dur: 0.8 });
    S(hPush[0], 'slide', -11, { dur: hPush[1] - hPush[0] });
    S(hPush[1], 'clunk', -9);
    // tab + score
    cutWhoosh(T.tab);
    S(cue('tab:tab') - 0.08, 'pop', -12);
    S(tRock + 0.02, 'click', -11, { pitch: 0.9 });
    S(tRivet, 'pop', -12, { pitch: 1.1 });
    S(tPressed, 'tick', -12);
    S(tDraw[0], 'slide', -15, { dur: tDraw[1] - tDraw[0] });
    S(tScore, 'pop', -12, { pitch: 0.9 });
    S(tThin + 0.25, 'tick', -11, { pitch: 1.4 });
    // vent
    cutWhoosh(T.vent);
    S(tLift[0], 'slide', -13, { dur: tLift[1] - tLift[0] });
    S(tPivot + 0.05, 'tick', -12, { pitch: 1.2 });
    S(tCrack, 'click', -6, { pitch: 1.3 });
    S(tCrack + 0.03, 'whoosh', -13, { dur: 1.6 });
    // push: the tear runs round the score (ticks every tenth of the way), the panel swings home
    S(tPush[0], 'slide', -11, { dur: tPush[1] - tPush[0] });
    {
      let last = 0.1;
      for (let t = tPush[0]; t < tPush[1]; t += 1 / 120) {
        const { th, crack } = mech(t), tr = tearOf(panelPhi(th, crack), crack);
        if (tr >= last + 0.1 && tr < 0.995) { S(t, 'tick', -15, { pitch: 0.8 + tr * 0.5 }); last += 0.1; }
      }
    }
    S(tPanel - 0.03, 'pop', -12, { pitch: 0.85 });
    S(tHome, 'clunk', -8);
    // hinge
    cutWhoosh(T.hinge);
    S(tHingeW, 'pop', -12);
    S(tTug + 0.1, 'thunk', -10);
    S(cue('hinge.end') + 0.02, 'ding', -10);
    // twist
    cutWhoosh(T.twist);
    S(tRip[0], 'slide', -10, { dur: tRip[1] - tRip[0] });
    S(tFly, 'whoosh', -12, { dur: 0.6 });
    S(cue('twist:litter') + 0.42, 'buzz', -13);
    cutWhoosh(T.stays);
    S(tTug2 + 0.1, 'thunk', -10);
    S(cue('twist.end') + 0.02, 'ding', -10, { pitch: 1.19 });
    // loop
    cutWhoosh(T.loop);
    S(T.loop + 0.6, 'whoosh', -14, { dur: 1.0 });

    return { update, sounds };
  },
};
