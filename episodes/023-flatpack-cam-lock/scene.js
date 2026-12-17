// Episode 023 — the round metal "screw heads" in flat-pack furniture are cams: a spiral wall inside reels a bolt in.
// One model, two views joined by whip-pans:
//   A (corner) — a wardrobe corner: the side panel (left) and a shelf butting into it, sliced down the middle
//                (back half solid with cut faces, front half glass). The cam sits in a hole bored in the shelf's
//                face; the bolt is screwed into the side panel and runs through a hole in the shelf's edge.
//   B (plan)   — looking down on the cam through its glass cap: the spiral wall, the bolt's head behind it,
//                the gap between the panels on the left.
// The physics is COMPUTED: the cam's inner wall is a spiral r = rho(alpha). The head can be no further out
// than the wall behind it, so the gap is gap = min(free gap, rho(pi + phi) - rho1) for cam angle phi. The
// same function moves the side panel, closes the gap and places the tick sounds.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const PI = Math.PI;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, bolt: cue('bolt') - 0.08, problem: cue('problem') - 0.08, spiral: cue('spiral') - 0.08,
      turn: cue('turn') - 0.08, reel: cue('reel') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tCam = cue('part:cam') - 0.05, tWinch = cue('part:winch') - 0.05, tHidden = cue('part:hidden') - 0.05, tBoard = cue('part:board') - 0.05;
    const tBoltW = cue('bolt:bolt') - 0.05, tPanel = cue('bolt:panel') - 0.05, tHeadB = cue('bolt:head') - 0.05, tInside = cue('bolt:inside') - 0.05;
    const tTurnP = cue('problem:turn') - 0.05, tNothing = cue('problem:nothing') - 0.05, tPulls = cue('problem:pulls') - 0.05, tTogether = cue('problem:together') - 0.05;
    const tLook = cue('spiral:look') - 0.05, tCamS = cue('spiral:cam') - 0.05, tWall = cue('spiral:wall') - 0.05, tSpiralW = cue('spiral:spiral') - 0.05;
    const tTurnW = cue('turn:turn') - 0.05, tSlidesT = cue('turn:slides') - 0.05, tBehind = cue('turn:behind') - 0.05, tHeadT = cue('turn:head') - 0.05;
    const tDegree = cue('reel:degree') - 0.05, tFurther = cue('reel:further') - 0.05, tFishing = cue('reel:fishing') - 0.05;
    const tHalf = cue('payoff:half') - 0.05, tGap = cue('payoff:gap') - 0.05, tSlams = cue('payoff:slams') - 0.05, tShut = cue('payoff:shut') + 0.05;
    const tBack = cue('twist:turn') - 0.05, tBoltX = cue('twist:bolt') - 0.05, tSlidesX = cue('twist:slides') - 0.05, tNext = cue('twist:next') - 0.05;
    const tBuild = cue('loop:build') - 0.05;

    const setAt = (t) => (t < T.bolt ? 'A' : t < T.payoff ? 'B' : t < T.twist ? 'A' : t < T.loop ? 'B' : 'A');

    // ------------------------------------------------------------------ dimensions (scene units; cam drawn about 2.5x)
    const TH = 0.8, HT = TH / 2;             // board thickness
    const SL = 2.5, DZ = 0.75;               // shelf length (x), depth (z, half)
    const SIDE_H = 1.45;                     // side panel half height
    const XC = 0.95;                         // cam centre (x) in the shelf
    const R = 0.36, RB = 0.368;              // cam radius, bore radius
    const Y_FLOOR0 = -0.2, Y_FLOOR1 = -0.13, Y_WIN0 = -0.055, Y_WIN1 = 0.055, Y_UP1 = 0.33, Y_CAP1 = 0.395, Y_BORE = -0.205;
    const EB = 0.09;                         // edge bore radius (in the shelf)
    const RHO0 = 0.31, RHO1 = 0.17, DELTA = 0.3, MOUTH = 0.55;   // the spiral: rho0 at its tip, rho1 at its end
    const HEAD_R = 0.1, HC = Math.sqrt(HEAD_R * HEAD_R - Y_WIN1 * Y_WIN1);   // head bears on the window edges
    const LB = XC - RHO1 + HC;               // head position on the bolt, from the side panel's face
    const NECK = 0.04;
    const G0 = RHO0 - RHO1, GOPEN = 0.34;    // gap when the head first meets the wall; gap when apart

    // the spiral wall, in the cam's own frame (alpha measured from +x toward -z, as seen from above)
    const rho = (a) => RHO0 - (RHO0 - RHO1) * clamp((a - PI - DELTA) / (PI - DELTA));

    // ------------------------------------------------------------------ the cam angle and the gap (computed)
    const PHI_PAY = 0.55 * PI;
    const phiOf = (t) => {
      if (t < tTurnW) return 0;
      if (t < T.twist) return kf(t, [[tTurnW, 0], [tBehind + 0.15, DELTA + 0.04, 'inOut'], [T.payoff, PHI_PAY, 'linear'], [tShut, PI, 'inQuad']]);
      if (t < T.loop) return PI * (1 - ramp(t, tBack + 0.05, tBoltX, 'inOut'));
      return 0;
    };
    const gMax = (phi) => (phi < DELTA ? Infinity : rho(PI + Math.min(phi, PI)) - RHO1);
    const hookG = (u) => G0 + (GOPEN - G0) * (1 - ramp(u, -0.35, 1.7, 'inOut'));
    const tOut0 = Math.max(tSlidesX, tBoltX + 0.05);
    const gFree = (t) => {
      if (t < T.payoff) return hookG(t) - 0.07 * pulse(t, tPulls + 0.3, 0.45);
      if (t < T.twist) return G0;
      if (t < T.loop) return GOPEN * ramp(t, tOut0, tOut0 + 0.9, 'inOut');
      return t > T.end - 0.35 ? hookG(t - T.end) : GOPEN;
    };
    const gapOf = (t) => Math.max(0, Math.min(gFree(t), gMax(phiOf(t))));
    const engaged = (t) => phiOf(t) >= DELTA && t < T.loop;

    // ------------------------------------------------------------------ materials
    const planes = sectionPlanes();
    const BOARD = '#ece7dd';
    const M = {
      board: withClip(mat.plastic(BOARD, 0.6, { side: THREE.DoubleSide }), planes.back),
      boardFront: withClip(mat.plastic(BOARD, 0.6, { transparent: true, side: THREE.DoubleSide }), planes.front),
      boardCut: mat.cut(),
      boreWall: withClip(mat.cut('#d8c7a6'), planes.back),
      cam: mat.signal(C.hot, 0),
      cap: mat.signal(C.hot, 0), slot: mat.plastic('#8a4410', 0.6),
      bolt: mat.signal(C.cold, 0),
    };
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9);

    // ------------------------------------------------------------------ helpers: a board as six faces (holes allowed)
    // faces: { top: holes in (x, z), left/right: holes in (z, y) } — returns a function that makes a group with a material
    function boardFaces(x0, x1, y0, y1, z0, z1, { topHoles = [], leftHoles = [], rightHoles = [] } = {}) {
      const geos = [];
      const rect = (a0, b0, a1, b1, holes) => {
        const s = new THREE.Shape([new THREE.Vector2(a0, b0), new THREE.Vector2(a1, b0), new THREE.Vector2(a1, b1), new THREE.Vector2(a0, b1)]);
        holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([a, b]) => new THREE.Vector2(a, b)))));
        return new THREE.ShapeGeometry(s, 32);
      };
      // top: shape (x, -z) -> rotate -pi/2 about x
      { const g = rect(x0, -z1, x1, -z0, topHoles.map((h) => h.map(([x, z]) => [x, -z]))); g.rotateX(-PI / 2); g.translate(0, y1, 0); geos.push(g); }
      { const g = rect(x0, z0, x1, z1, []); g.rotateX(PI / 2); g.translate(0, y0, 0); geos.push(g); }
      // left (x = x0, normal -x): shape (z, y) -> rotate -pi/2 about y maps (a, b, 0) -> (0, b, a)
      { const g = rect(z0, y0, z1, y1, leftHoles); g.rotateY(-PI / 2); g.translate(x0, 0, 0); geos.push(g); }
      { const g = rect(-z1, y0, -z0, y1, rightHoles.map((h) => h.map(([z, y]) => [-z, y]))); g.rotateY(PI / 2); g.translate(x1, 0, 0); geos.push(g); }
      { const g = rect(x0, y0, x1, y1, []); g.translate(0, 0, z1); geos.push(g); }
      { const g = rect(-x1, y0, -x0, y1, []); g.rotateY(PI); g.translate(0, 0, z0); geos.push(g); }
      return (material, shadow = true) => {
        const grp = new THREE.Group();
        geos.forEach((g) => { const m = P.mesh(g, material); if (!shadow) noShadow(m); grp.add(m); });
        return grp;
      };
    }
    const circ = (cx, cy, r, n = 64) => P.circlePts(cx, cy, r, n);
    const shapeGeo = (polys) => new THREE.ShapeGeometry(polys.map((p) => new THREE.Shape(p.map(([x, y]) => new THREE.Vector2(x, y)))));

    // ================================================================== THE SHELF (fixed)
    const shelf = new THREE.Group(); scene.add(shelf);
    const shelfFaces = boardFaces(0, SL, -HT, HT, -DZ, DZ, { topHoles: [circ(XC, 0, RB, 96)], leftHoles: [circ(0, 0, EB, 48)] });
    shelf.add(shelfFaces(M.board));
    shelf.add(shelfFaces(M.boardFront));
    shelf.add(shelfFaces(ghost, false));
    // the cut face (z = 0): the board minus the cam bore (open at the top) and the edge bore (open at the left)
    const shelfCut = P.mesh(shapeGeo([
      [[0, -HT], [SL, -HT], [SL, HT], [XC + RB, HT], [XC + RB, Y_BORE], [XC - RB, Y_BORE], [XC - RB, -EB], [0, -EB]],
      [[0, EB], [XC - RB, EB], [XC - RB, HT], [0, HT]],
    ]), M.boardCut, { cast: false });
    shelf.add(shelfCut);
    // the bores' walls (back half)
    { const bw = P.mesh(new THREE.CylinderGeometry(RB, RB, HT - Y_BORE, 96, 1, true), M.boreWall); bw.position.set(XC, (HT + Y_BORE) / 2, 0); shelf.add(bw);
      const bb = P.mesh(new THREE.CircleGeometry(RB, 96), M.boreWall); bb.rotation.x = -PI / 2; bb.position.set(XC, Y_BORE, 0); shelf.add(bb);
      const eb = P.axisCylinder(EB, 0, XC - RB + 0.02, M.boreWall, { open: true, seg: 48 }); shelf.add(eb); }
    // glow outline of the cam bore on the cut face ("hidden in the board")
    const boreLineMat = mat.glow();
    { const pts = [V3(XC - RB, HT, 0.004), V3(XC - RB, Y_BORE, 0.004), V3(XC + RB, Y_BORE, 0.004), V3(XC + RB, HT, 0.004)];
      const path = new THREE.CurvePath(); for (let i = 0; i < 3; i++) path.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
      const m = new THREE.Mesh(new THREE.TubeGeometry(path, 60, 0.014, 8, false), boreLineMat); m.renderOrder = 12; shelf.add(m); }

    // ================================================================== THE CAM (turns)
    const camG = new THREE.Group(); camG.position.set(XC, 0, 0); scene.add(camG);
    const camRot = new THREE.Group(); camG.add(camRot);
    const polar = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
    const cOutline = [];
    { const a0 = PI + DELTA, a1 = 3 * PI - MOUTH;
      for (let i = 0; i <= 120; i++) cOutline.push(polar(R, lerp(a0, a1, i / 120)));
      for (let i = 0; i <= 40; i++) cOutline.push(polar(RHO1, lerp(a1, 2 * PI, i / 40)));
      for (let i = 1; i < 80; i++) { const a = lerp(2 * PI, PI + DELTA, i / 80); cOutline.push(polar(rho(a), a)); }
      cOutline.push(polar(RHO0, PI + DELTA)); }
    const winOutline = [];
    { const a0 = 2 * PI + 0.32, a1 = 3 * PI - MOUTH;
      for (let i = 0; i <= 50; i++) winOutline.push(polar(R, lerp(a0, a1, i / 50)));
      for (let i = 0; i <= 50; i++) winOutline.push(polar(RHO1, lerp(a1, a0, i / 50))); }
    const BEV = 0.005;
    const layer = (outline, y0, y1, material) => {
      const m = P.extrude(outline, y1 - y0 - 2 * BEV, material, { bevel: BEV });
      m.geometry = P.smoothExtrusion(m.geometry);
      m.rotation.x = -PI / 2; m.position.y = (y0 + y1) / 2; camRot.add(m); return m;
    };
    layer(P.circlePts(0, 0, R - BEV, 120, false), Y_FLOOR0, Y_FLOOR1, M.cam);
    layer(cOutline, Y_FLOOR1, Y_WIN0, M.cam);
    layer(winOutline, Y_WIN0, Y_WIN1, M.cam);
    layer(cOutline, Y_WIN1, Y_UP1, M.cam);
    const cap = layer(P.circlePts(0, 0, R - BEV, 120, false), Y_UP1 + 0.002, Y_CAP1, M.cap);
    const capGhost = P.mesh(cap.geometry, mat.ghost(C.hot, 0.06, 0.6)); capGhost.rotation.copy(cap.rotation); capGhost.position.copy(cap.position); noShadow(capGhost); capGhost.renderOrder = 6; camRot.add(capGhost);
    const slots = [];
    for (const a of [0, PI / 2]) {
      const s = P.box(0.46, 0.014, 0.075, M.slot, 0.006); s.position.y = Y_CAP1 + 0.002; s.rotation.y = a + PI / 4; camRot.add(s); slots.push(s);
    }
    // the spiral, as a glowing line along the top of its wall (drawn on progressively)
    const spiralMat = mat.glow();
    const SP_SEG = 140, SP_RAD = 8;
    const spiralCurve = new THREE.CatmullRomCurve3(Array.from({ length: 60 }, (_, i) => { const a = lerp(PI + DELTA, 2 * PI, i / 59); return V3(rho(a) * Math.cos(a), Y_UP1 + 0.006, -rho(a) * Math.sin(a)); }));
    const spiralLine = new THREE.Mesh(new THREE.TubeGeometry(spiralCurve, SP_SEG, 0.016, SP_RAD, false), spiralMat); spiralLine.renderOrder = 12; camRot.add(spiralLine);
    // turn arrows (on top of the cam): forward (tighten, clockwise from above) and back
    function arcArrow(sign) {
      const g = new THREE.Group(); const m = mat.glow();
      const r = R + 0.1, a0 = sign > 0 ? 0.35 : -0.35, a1 = sign > 0 ? -1.75 : 1.75;   // angles from +x toward -z
      const pts = Array.from({ length: 30 }, (_, i) => { const a = lerp(a0, a1, i / 29); return V3(r * Math.cos(a), 0, -r * Math.sin(a)); });
      const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.022, 8, false), m); tube.renderOrder = 13; g.add(tube);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 20), m); head.renderOrder = 13;
      const p = pts[29], q = pts[28]; const dir = p.clone().sub(q).normalize();
      head.position.copy(p).addScaledVector(dir, 0.05); head.quaternion.setFromUnitVectors(V3(0, 1, 0), dir); g.add(head);
      g.position.y = Y_CAP1 + 0.04; g.mat = m; camG.add(g); return g;
    }
    const arrowFwd = arcArrow(+1), arrowBack = arcArrow(-1);

    // ================================================================== THE SIDE PANEL + BOLT (slides in x)
    const side = new THREE.Group(); scene.add(side);
    const sideFaces = boardFaces(-TH, 0, -SIDE_H, SIDE_H, -DZ, DZ, { rightHoles: [circ(0, 0, 0.078, 48)] });
    side.add(sideFaces(M.board));
    side.add(sideFaces(M.boardFront));
    side.add(sideFaces(ghost, false));
    side.add(P.mesh(shapeGeo([[[-TH, -SIDE_H], [0, -SIDE_H], [0, -0.078], [-0.5, -0.078], [-0.5, 0.078], [0, 0.078], [0, SIDE_H], [-TH, SIDE_H]]]), M.boardCut, { cast: false }));
    const bolt = new THREE.Group(); side.add(bolt);
    bolt.add(P.axisCylinder(0.066, -0.5, 0.0, M.bolt, { seg: 40 }));
    for (let x = -0.47; x < -0.01; x += 0.045) { const r = P.mesh(new THREE.TorusGeometry(0.068, 0.011, 8, 32), M.bolt); r.rotation.y = PI / 2; r.position.x = x; bolt.add(r); }
    bolt.add(P.axisCylinder(0.083, 0.0, 0.09, M.bolt, { seg: 40 }));
    bolt.add(P.axisCylinder(NECK, 0.09, LB - 0.05, M.bolt, { seg: 32 }));
    const head = P.sphere(HEAD_R, M.bolt, 40); head.position.x = LB; bolt.add(head);
    // head ring (top view) and the "further in" arrow
    const headRingMat = mat.glow();
    const headRing = new THREE.Mesh(new THREE.TorusGeometry(HEAD_R + 0.045, 0.016, 8, 48), headRingMat); headRing.rotation.x = PI / 2; headRing.position.set(LB, Y_CAP1 + 0.03, 0); headRing.renderOrder = 13; side.add(headRing);
    const inMat = mat.glow();
    const inArrow = P.arrow(inMat, { shaft: 0.02, head: 0.06, headLength: 0.14 }); inArrow.children.forEach((c) => { c.renderOrder = 14; }); scene.add(inArrow);

    // ================================================================== THE GAP (between the panels)
    const gapMat = new THREE.MeshBasicMaterial({ color: RED.clone().multiplyScalar(0.8), transparent: true, opacity: 0, depthWrite: false, toneMapped: false, side: THREE.DoubleSide });
    const gapTop = new THREE.Mesh(new THREE.PlaneGeometry(1, 2 * DZ), gapMat); gapTop.rotation.x = -PI / 2; gapTop.renderOrder = 10; scene.add(gapTop);
    const gapFront = new THREE.Mesh(new THREE.PlaneGeometry(1, TH), gapMat); gapFront.position.z = DZ + 0.002; gapFront.renderOrder = 10; scene.add(gapFront);
    const coreMat = mat.glow();
    const coreTop = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.01, 2 * DZ + 0.3), coreMat); coreTop.renderOrder = 13; scene.add(coreTop);
    const coreFront = new THREE.Mesh(new THREE.BoxGeometry(0.02, TH + 0.3, 0.01), coreMat); coreFront.renderOrder = 13; scene.add(coreFront);
    // contact point between the spiral and the head
    const dotMat = mat.glow();
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 16, 12), dotMat); dot.renderOrder = 15; scene.add(dot);

    // ------------------------------------------------------------------ overlay
    const hookLines = [["THEY'RE NOT"], [['SCREWS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:screws#2') + 0.6, size: 116, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 116 });
    overlay.label({ text: 'Cam', color: C.hot, anchor: () => V3(XC + 0.2, HT, 0.28), at: [800, 470], from: tCam, to: T.bolt - 0.1 });
    overlay.label({ text: 'Bolt', color: C.cold, anchor: () => V3(side.position.x + 0.3, NECK, 0.03), at: [250, 1060], from: tBoltW, to: T.spiral - 0.1 });
    overlay.label({ text: 'Spiral', anchor: () => { camRot.updateMatrixWorld(true); const a = 1.55 * PI; return camRot.localToWorld(V3(rho(a) * Math.cos(a), Y_UP1, -rho(a) * Math.sin(a))); }, at: [830, 460], from: tSpiralW, to: T.reel - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.45, -0.02, 0], width: 4.3, az: 24, el: 20 };
    const TOP = (cx, w, az, el, cz = 0.05) => ({ center: [cx, HT, cz], width: w, az, el });
    const shots = [
      [0, OPEN],
      [T.part, { center: [0.5, 0.0, 0], width: 3.9, az: 20, el: 22 }, 'inOut'],
      [tCam + 0.4, { center: [0.75, 0.12, 0], width: 2.7, az: 16, el: 30 }, 'inOut'],
      [tHidden + 0.1, { center: [0.85, 0.08, 0], width: 2.4, az: 8, el: 16 }, 'inOut'],
      [T.bolt - 0.25, { center: [0.85, 0.06, 0], width: 2.35, az: 6, el: 15 }, 'linear'],
      ...whipOut(T.bolt, { center: [0.85, 0.06, 0], width: 2.35, az: 4, el: 15 }, -40),
      ...whipIn(T.bolt, TOP(0.45, 2.6, 6, 70), 40),
      [tInside + 0.2, TOP(0.42, 2.45, 0, 73), 'inOut'],
      [T.problem + 0.2, TOP(0.4, 2.4, -2, 73), 'linear'],
      [tTogether + 0.4, TOP(0.38, 2.3, -7, 75), 'inOut'],
      [tCamS + 0.3, TOP(0.85, 1.5, -2, 79, 0.0), 'inOut'],
      [tSpiralW + 0.4, TOP(0.84, 1.45, 3, 80, 0.0), 'inOut'],
      [tSlidesT, TOP(0.82, 1.5, 4, 80, 0.0), 'linear'],
      [tHeadT + 0.3, TOP(0.75, 1.65, 0, 79, 0.0), 'inOut'],
      [tFishing, TOP(0.5, 2.35, -4, 75), 'inOut'],
      [T.payoff - 0.2, TOP(0.48, 2.4, -5, 75), 'linear'],
      ...whipOut(T.payoff, TOP(0.48, 2.4, -5, 75), 40),
      ...whipIn(T.payoff, { center: [0.25, 0.05, 0], width: 2.9, az: 26, el: 20 }, -40),
      [tShut + 0.3, { center: [0.2, 0.05, 0], width: 2.7, az: 20, el: 18 }, 'inOut'],
      [T.twist - 0.2, { center: [0.2, 0.05, 0], width: 2.65, az: 18, el: 18 }, 'linear'],
      ...whipOut(T.twist, { center: [0.2, 0.05, 0], width: 2.65, az: 16, el: 18 }, -40),
      ...whipIn(T.twist, TOP(0.55, 2.3, 4, 74), 40),
      [tOut0, TOP(0.5, 2.4, 0, 74), 'inOut'],
      [tNext, TOP(0.42, 2.8, -4, 70), 'inOut'],
      [T.loop - 0.2, TOP(0.42, 2.85, -5, 70), 'linear'],
      ...whipOut(T.loop, TOP(0.42, 2.85, -5, 70), 40),
      ...whipIn(T.loop, { center: [0.45, 0.0, 0], width: 4.0, az: 32, el: 22 }, -40),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const SPIRAL_IDX = SP_SEG * SP_RAD * 6;
    function update(t) {
      const set = setAt(t);
      const phi = phiOf(t), g = gapOf(t);
      stage.floor.position.y = -SIDE_H - 0.12;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tShut, 0.04, 0.35) + shake(t, tBehind + 0.2, 0.012, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([0.6, 0, 0], 2.6, set === 'A' ? [3.5, 7.5, 6] : [2.5, 8.5, 3.5]);

      // the glass move (set A only): the front half starts solid and dissolves; it comes back for the loop
      const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
      setOpacity(M.boardFront, solid);

      // moving parts
      camRot.rotation.y = -phi;
      side.position.x = -g;

      // cam: glows on its words; cap is glass in the plan view once we look inside
      const camGlow = pulse(t, tCam + 0.2, 0.7) + 0.6 * pulse(t, tInside + 0.15, 0.5) + pulse(t, tCamS + 0.2, 0.7) + 0.6 * pulse(t, tWall + 0.2, 0.6) + 0.5 * pulse(t, tHalf + 0.2, 0.6);
      M.cam.emissiveIntensity = 0.35 * clamp(camGlow); M.cap.emissiveIntensity = 0.35 * clamp(camGlow);
      // (a fade of a solid cap does not survive the render pipeline: the cap swaps to glass on "inside")
      const capSee = set === 'B' && (t >= T.payoff || t >= tInside + 0.12);
      cap.visible = !capSee; slots.forEach((q) => { q.visible = !capSee; }); capGhost.visible = capSee;

      // bolt: glows on its words
      const boltGlow = pulse(t, tBoltW + 0.2, 0.7) + 0.7 * pulse(t, tHeadB + 0.15, 0.5) + 0.7 * pulse(t, tHeadT + 0.15, 0.5) + 0.5 * pulse(t, tBoltX + 0.2, 0.6);
      M.bolt.emissiveIntensity = 0.35 * clamp(boltGlow);

      // the bore outline on the cut face (part line, "hidden in the board")
      const bore = t < T.bolt ? window01(t, tHidden, T.bolt - 0.05, 0.2, 0.25) : 0;
      boreLineMat.color.copy(YEL); boreLineMat.opacity = bore * (0.7 + 0.3 * pulse(t, tBoard + 0.15, 0.5));

      // spiral line: draws on with "spiral", stays while it works
      const draw = ramp(t, tSpiralW - 0.1, tSpiralW + 0.55, 'inOut');
      const spOn = set === 'B' ? (t < T.payoff ? draw : window01(t, T.twist, tOut0 + 0.3, 0.05, 0.3)) : 0;
      spiralLine.geometry.setDrawRange(0, t < T.payoff ? Math.floor(draw * SP_SEG) * SP_RAD * 6 : SPIRAL_IDX);
      spiralMat.color.copy(YEL); spiralMat.opacity = spOn * (0.75 + 0.25 * pulse(t, tSlidesT + 0.2, 0.6));
      spiralLine.visible = spOn > 0.01;

      // turn arrows
      const fwd = t < T.payoff ? 0.45 * pulse(t, tWinch + 0.2, 0.7) + 0.35 * pulse(t, tTurnP + 0.2, 0.6) + window01(t, tTurnW - 0.1, tFurther + 0.3, 0.2, 0.3)
        : t < T.twist ? window01(t, tHalf - 0.1, tShut + 0.1, 0.15, 0.25) : 0;
      arrowFwd.mat.color.copy(YEL); arrowFwd.mat.opacity = clamp(fwd); arrowFwd.visible = fwd > 0.01; arrowFwd.rotation.y = -phi;
      const back = t >= T.twist && t < T.loop ? window01(t, tBack - 0.05, tBoltX + 0.25, 0.15, 0.25) : 0;
      arrowBack.mat.color.copy(YEL); arrowBack.mat.opacity = back; arrowBack.visible = back > 0.01; arrowBack.rotation.y = -phi + PI;

      // head ring (plan view)
      const ring = set === 'B' ? Math.max(pulse(t, tHeadB + 0.2, 0.6) * ramp(t, tInside - 0.3, tInside), pulse(t, tHeadT + 0.2, 0.6)) : 0;
      headRingMat.color.copy(glowCol(C.cold, 2.0)); headRingMat.opacity = ring; headRing.visible = ring > 0.01;
      headRing.scale.setScalar(1 + 0.3 * (1 - ring));

      // contact point (plan view, while the spiral holds the head)
      const dOn = set === 'B' && engaged(t) ? ramp(phi, DELTA, DELTA + 0.08) : 0;
      const dPhi = Math.min(phi, PI);
      dot.position.set(XC - rho(PI + dPhi), Y_UP1 + 0.02, 0);
      dotMat.color.copy(YEL); dotMat.opacity = dOn * (0.8 + 0.2 * pulse(t, tBehind + 0.2, 0.5)); dot.visible = dOn > 0.01;
      dot.scale.setScalar(1 + 0.5 * pulse(t, tBehind + 0.2, 0.5));

      // "further in": an arrow along the bolt, into the cam
      const inA = set === 'B' && t < T.payoff ? window01(t, tFurther - 0.1, T.payoff - 0.1, 0.2, 0.3) : 0;
      const hx = -g + LB;
      inMat.color.copy(YEL); inMat.opacity = inA;
      inArrow.setFromTo([hx - 0.55, HT + 0.08, 0.22], [hx - 0.05, HT + 0.08, 0.22], inA > 0.01 ? 1 : 0);

      // the gap: red while it is open and nothing pulls, green once it is shut
      const open = g > 0.004;
      const redOn = t < T.payoff ? window01(t, tNothing, T.payoff + 0.6, 0.15, 0.1) : (t < T.twist ? (open ? 1 : 0) : 0);
      gapMat.color.copy(RED).multiplyScalar(0.8); gapMat.opacity = open ? 0.55 * redOn * (0.75 + 0.25 * pulse(t, tTogether + 0.2, 0.6)) : 0;
      gapTop.visible = gapFront.visible = gapMat.opacity > 0.01;
      gapTop.scale.x = Math.max(g, 0.001); gapTop.position.set(-g / 2, HT + 0.004, 0);
      gapFront.scale.x = Math.max(g, 0.001); gapFront.position.x = -g / 2;
      const greenOn = t >= T.payoff && t < T.twist ? ramp(t, tShut - 0.1, tShut + 0.1) * (1 - ramp(t, T.twist - 0.3, T.twist - 0.05)) : 0;
      const coreOn = Math.max(open ? redOn : 0, greenOn);
      coreMat.color.copy(greenOn > 0.5 ? GREEN : glowCol('#ffffff', 1.3)); coreMat.opacity = coreOn * (greenOn > 0.5 ? 0.85 + 0.15 * pulse(t, tShut + 0.2, 0.6) : 0.9);
      coreTop.visible = coreFront.visible = coreOn > 0.01;
      coreTop.position.set(-g / 2, HT + 0.008, 0); coreFront.position.set(-g / 2, 0, DZ + 0.006);
      const cs = 1 + 0.25 * pulse(t, tShut + 0.15, 0.5) * greenOn; coreTop.scale.set(cs * (greenOn > 0.5 ? 2 : 1), 1, 1); coreFront.scale.set(cs * (greenOn > 0.5 ? 2 : 1), 1, 1);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'slide', -16, { dur: 1.2 });
    SND(1.45, 'click', -15, { pitch: 0.9 });
    SND(tCam + 0.15, 'pop', -12, { pitch: 1.1 });
    SND(tWinch + 0.15, 'turn', -16, { dur: 0.45 });
    SND(tHidden + 0.1, 'tick', -14, { pitch: 1.0 });
    cutWhoosh(T.bolt);
    SND(tBoltW + 0.15, 'pop', -12, { pitch: 0.95 });
    SND(tHeadB + 0.15, 'tick', -13, { pitch: 1.2 });
    SND(tInside + 0.2, 'shimmer', -16);
    SND(tNothing + 0.35, 'buzz', -15, { pitch: 1.0 });
    SND(tPulls + 0.25, 'slide', -17, { dur: 0.5 });
    SND(tCamS + 0.15, 'pop', -13, { pitch: 1.15 });
    SND(tSpiralW + 0.15, 'shimmer', -15);
    SND(tTurnW + 0.05, 'turn', -15, { dur: 0.6 });
    SND(tBehind + 0.25, 'click', -12, { pitch: 1.25 });
    // a tick every eighth of a turn while the cam tightens ("every degree")
    { let last = 0; for (let t = tTurnW; t < tShut - 0.2; t += 1 / 120) { const k = Math.floor(phiOf(t) / (PI / 8)); if (k > last) { last = k; SND(t, 'tick', -16, { pitch: 0.95 + 0.06 * k }); } } }
    SND(tFurther + 0.1, 'slide', -16, { dur: 0.6 });
    cutWhoosh(T.payoff);
    SND(tHalf + 0.1, 'turn', -15, { dur: 0.7 });
    SND(tShut + 0.02, 'thunk', -11, { pitch: 0.95 });
    SND(tShut + 0.3, 'clunk', -14, { pitch: 1.1 });
    cutWhoosh(T.twist);
    SND(tBack + 0.1, 'turn', -15, { dur: 0.7 });
    SND(tOut0 + 0.05, 'slide', -14, { dur: 0.8 });
    SND(tNext + 0.2, 'tick', -15, { pitch: 1.3 });
    cutWhoosh(T.loop);
    SND(T.end - 0.5, 'shimmer', -15);
    SND(T.end - 0.3, 'slide', -17, { dur: 0.4 });
    return { update, sounds };
  },
};
