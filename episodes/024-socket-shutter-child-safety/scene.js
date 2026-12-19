// Episode 024 — the holes in a tamper-resistant wall socket are blocked by a spring-loaded plastic shutter. It only
// slides aside when BOTH prongs press its two slopes at the same moment; one object in one hole tips it, and it jams.
// One object, seen from two places and joined by whip-pans:
//   section — the socket sliced through both holes (back half solid with matte cut faces, front half glass); the
//             face is the plane x = 0 facing -x, the holes run along +x, one above the other (y = +-HY).
//   face    — the same socket seen from the front, solid: two slots with the blue shutter showing in them.
// The shutter's slide is COMPUTED from the prongs' depth (its slopes are 45 degrees, so it moves aside exactly as far
// as the prong tips advance along them); the fork's case tips it about its bottom front corner until its top corner
// meets the stop. Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, shut: cue('shut') - 0.08, slope: cue('slope') - 0.08, push: cue('push') - 0.08,
      slide: cue('slide') - 0.08, payoff: cue('payoff') - 0.08, fork: cue('fork') - 0.08, jam: cue('jam') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tHoles = cue('hook:holes') - 0.05, tSocket = cue('hook:socket') - 0.05, tUnlock = cue('hook:unlock') - 0.05, tPlugH = cue('hook:plug') - 0.05;
    const tBehind = cue('part:behind') - 0.05, tShutter = cue('part:shutter') - 0.05, tBlocks = cue('part:blocks') - 0.05, tBoth = cue('part:both') - 0.05;
    const tPushed = cue('shut:pushed') - 0.05, tNothing = cue('shut:nothing') - 0.05, tPower = cue('shut:power') - 0.05;
    const tUnder = cue('slope:under') - 0.05, tSlopeW = cue('slope:slope') - 0.05;
    const tPlugP = cue('push:plug') - 0.05, tProngs = cue('push:prongs') - 0.05, tOnce = cue('push:once') - 0.05;
    const tShove = cue('slide:shove') - 0.05, tAside = cue('slide:aside') - 0.05, tOpen = cue('slide:open') - 0.05;
    const tReach = cue('payoff:reach') - 0.05, tPowerP = cue('payoff:power') - 0.05;
    const tForkW = cue('fork:fork') - 0.05, tHole = cue('fork:hole') - 0.05, tOnly = cue('fork:only') - 0.05, tPushedF = cue('fork:pushed') - 0.05;
    const tTips = cue('jam:tips') - 0.05, tJams = cue('jam:jams') - 0.05;
    const tPushL = cue('loop:push') - 0.05;

    // which view is on stage, and what is in the holes
    const setAt = (t) => (t >= T.part && t < T.shut ? 'face' : 'section');
    const actorAt = (t) => (t < T.part ? 'plug' : t < T.push ? 'none' : t < T.fork ? 'plug' : t < T.loop ? 'fork' : 'plug');

    // ------------------------------------------------------------------ geometry (scene units)
    const HY = 0.5;                                     // the two holes, one above the other
    const SLOT = 0.085, ZS = 0.3;                       // slot half-width (y) and half-height (z)
    const FX = 0.22;                                    // faceplate thickness (front face at x = 0)
    const BX = 1.5, BY = 1.45, BZ = 0.85, WT = 0.14;    // the box behind the face
    const FY = 1.6, FZ = 1.0;                           // the faceplate's size
    const SX0 = 0.24, SX1 = 0.46, SY = 0.9;             // the shutter (local, closed): x from SX0 to SX1, y +-SY
    const D = 0.22;                                     // how far it slides aside (45-degree slopes: = depth)
    const WIN = HY - D;                                 // its windows' centres (local): +WIN and -HY - D
    const TOOTH = [0.52, 0.96, 0.66, BY - WT];          // the stop: x0, y0, x1, y1
    const TILT = 3.5 * Math.PI / 180, JAM_S = 0.065;    // the fork's case: the tip angle and the little slide
    const BLADE = 0.1, TINE = 0.05;
    const TIP_TOUCH = SX0 + (HY + SLOT - (HY + BLADE / 2)); // a blade's upper edge meets its slope here (x = 0.275)
    const TIP_IN = 1.02;                                // fully plugged in
    const FORK_TOUCH = SX0 + (HY + SLOT - (HY + TINE / 2));

    // ------------------------------------------------------------------ what moves: plug depth, shutter slide, tilt
    const slideFor = (tip) => clamp(tip - TIP_TOUCH, 0, D);
    function plugTip(t) {
      if (t < T.part) return lerp(0.15, TIP_IN, ramp(t, 0, tUnlock + 0.25, 'inOut'));
      if (t >= T.loop) return lerp(-1.25, 0.15, ramp(t, T.loop + 0.1, T.end, 'outCubic'));
      // the push: in to the slopes on "at once", aside on "shove ... open", home on "reach"
      if (t < T.slide) return lerp(-1.6, TIP_TOUCH, ramp(t, tPlugP - 0.1, tOnce + 0.05, 'inOut'));
      if (t < T.payoff) return lerp(TIP_TOUCH, TIP_TOUCH + D + 0.03, ramp(t, tShove, tOpen + 0.1, 'inOut'));
      return lerp(TIP_TOUCH + D + 0.03, TIP_IN, ramp(t, T.payoff + 0.05, tReach + 0.2, 'inOut'));
    }
    const jamAt = (t) => (actorAt(t) === 'fork' ? 0.18 * ramp(t, tPushedF, tPushedF + 0.3, 'outCubic') + 0.82 * ramp(t, tTips, tJams + 0.05, 'inQuad') : 0);
    function forkTip(t) {
      const j = jamAt(t);
      return lerp(-1.5, FORK_TOUCH, ramp(t, T.fork + 0.05, tHole + 0.1, 'inOut')) + 0.15 * j;
    }
    function shutterState(t) {
      const a = actorAt(t);
      if (a === 'plug') return { s: slideFor(plugTip(t)), th: 0 };
      if (a === 'fork') { const j = jamAt(t); return { s: JAM_S * j, th: TILT * j }; }
      // empty: the spring holds it shut; a little settle on "pushed"
      return { s: t >= T.shut ? 0.03 * pulse(t, tPushed + 0.05, 0.35) : 0, th: 0 };
    }

    // ------------------------------------------------------------------ materials
    const HOUSE = '#bfc5ce', HOUSE_CUT = '#e1e4e9';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9), WHITE = col('#ffffff').multiplyScalar(1.3);
    const M = {
      house: mat.plastic(HOUSE, 0.6, { side: THREE.DoubleSide, clearcoat: 0.05 }),
      houseFront: mat.plastic(HOUSE, 0.6, { transparent: true, side: THREE.DoubleSide, clearcoat: 0.05 }),
      houseCut: mat.cut(HOUSE_CUT),
      shutter: mat.plastic(C.cold, 0.45),
      brass: mat.brass(), blade: mat.brass(), steel: mat.steel(), spring: mat.steel(),
      plugBody: mat.plastic('#2b313b', 0.55, { clearcoat: 0.2 }), cable: mat.plastic('#262b34', 0.6),
    };
    M.shutter.emissive = col(C.cold); M.shutter.emissiveIntensity = 0;
    M.brass.emissive = col(C.accent); M.brass.emissiveIntensity = 0;
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ================================================================== THE SOCKET (sectioned housing)
    // boxes [x0, y0, x1, y1, z0] spanning z from z0 to 0 (the back half); the front half is the same, mirrored
    const houseBoxes = [
      // faceplate: full height behind the slots' ends, and the three pieces between and around the slots
      [0, -FY, FX, FY, -FZ, -ZS],
      [0, -FY, FX, -HY - SLOT, -ZS, 0], [0, -HY + SLOT, FX, HY - SLOT, -ZS, 0], [0, HY + SLOT, FX, FY, -ZS, 0],
      // the box: top, bottom and back walls, the inner back skin, the stop
      [FX, BY - WT, BX, BY, -BZ, 0], [FX, -BY, BX, -BY + WT, -BZ, 0], [BX - WT, -BY, BX, BY, -BZ, 0],
      [FX, -BY, BX, BY, -BZ, -BZ + 0.08],
      [TOOTH[0], TOOTH[1], TOOTH[2], TOOTH[3], -BZ, 0],
    ];
    const mkHouse = (m) => {
      const g = new THREE.Group();
      for (const [x0, y0, x1, y1, z0, z1 = 0] of houseBoxes) {
        const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, 0.004); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); g.add(b);
      }
      return g;
    };
    const section = new THREE.Group(); scene.add(section);
    const houseBack = mkHouse(M.house); section.add(houseBack);
    const cutRects = [
      [0, -FY, FX, -HY - SLOT], [0, -HY + SLOT, FX, HY - SLOT], [0, HY + SLOT, FX, FY],
      [FX, BY - WT, BX, BY], [FX, -BY, BX, -BY + WT], [BX - WT, -BY + WT, BX, BY - WT], TOOTH,
    ];
    const houseCut = P.cutFace(cutRects, M.houseCut, 0.002); section.add(houseCut);
    const houseFront = mkHouse(M.houseFront); houseFront.scale.z = -1; section.add(houseFront);
    const houseGhost = noShadow(mkHouse(ghost)); houseGhost.scale.z = -1; section.add(houseGhost);

    // the contacts: two brass leaves per hole that grip the prong, on a bar with a terminal screw
    const contacts = new THREE.Group(); section.add(contacts);
    for (const h of [HY, -HY]) {
      for (const sgn of [1, -1]) {
        const leaf = P.box(0.5, 0.035, 0.42, M.brass, 0.012); leaf.position.set(0.88, h + sgn * (BLADE / 2 + 0.0175), 0); contacts.add(leaf);
        const lip = P.box(0.12, 0.035, 0.42, M.brass, 0.012); lip.position.set(0.6, h + sgn * (BLADE / 2 + 0.045), 0); lip.rotation.z = -sgn * 0.45; contacts.add(lip);
      }
      const bar = P.box(0.12, 0.26, 0.42, M.brass, 0.02); bar.position.set(1.18, h, 0); contacts.add(bar);
      const screw = P.axisCylinder(0.07, 1.24, BX - WT, M.steel); screw.position.y = h; contacts.add(screw);
    }

    // the shutter: three blocks joined by a rail at the back; its two slopes sit under the two holes.
    // shutterRoot sits at its bottom front corner (the pivot of the tip); shutterBody holds the local shape.
    const shutterRoot = new THREE.Group(); section.add(shutterRoot);
    const shutterBody = new THREE.Group(); shutterBody.position.set(-SX0, SY, 0); shutterRoot.add(shutterBody);
    const pieces = [
      [[SX0, SY], [SX0, HY + SLOT], [SX1, WIN + SLOT], [SX1, SY]],                         // top: slope of the top hole
      [[SX0, WIN - SLOT], [SX0, -HY + SLOT], [SX1, -HY - D + SLOT], [SX1, WIN - SLOT]],    // middle: slope of the bottom hole
      [[SX0, -HY - D - SLOT], [SX0, -SY], [SX1, -SY], [SX1, -HY - D - SLOT]],             // bottom
    ];
    for (const pts of pieces) { const m = P.extrude(pts, 2 * ZS, M.shutter, { bevel: 0, center: true }); shutterBody.add(m); }
    { const r = P.box(SX1 - SX0, 2 * SY, 0.06, M.shutter, 0.01); r.position.set((SX0 + SX1) / 2, 0, -ZS - 0.03); shutterBody.add(r); }
    // the slopes, glowing (annotation)
    const slopeMats = [mat.glow(), mat.glow()];
    const slopeLines = [[HY + SLOT, WIN + SLOT], [-HY + SLOT, -HY - D + SLOT]].map(([ya, yb], i) => {
      const L = Math.hypot(SX1 - SX0, ya - yb);
      const m = new THREE.Mesh(new THREE.BoxGeometry(L, 0.026, 0.01), slopeMats[i]);
      m.position.set((SX0 + SX1) / 2, (ya + yb) / 2, ZS + 0.012); m.rotation.z = -Math.atan2(ya - yb, SX1 - SX0); m.renderOrder = 13;
      shutterBody.add(m); return m;
    });
    const shutterPt = (x, y) => { shutterRoot.updateMatrixWorld(true); return shutterBody.localToWorld(V3(x, y, 0)); };

    // the spring above the shutter, pushing it shut
    const spring = P.spring({ radius: 0.065, wire: 0.022, turns: 5, length: 0.41, material: M.spring }); section.add(spring);

    // annotations: the clear path through each hole (green), "blocked" bars (red with a white core), arrows
    const pathMat = mat.glow();
    const paths = [HY, -HY].map((h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.024, 0.01), pathMat); m.position.set(0.25, h, ZS + 0.05); m.renderOrder = 12; section.add(m); return m; });
    const mkBlock = (w, h) => {
      const g = new THREE.Group(); const a = mat.glow(), b = mat.glow();
      const m1 = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.01), a); m1.renderOrder = 14; g.add(m1);
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, h * 0.75, 0.012), b); m2.renderOrder = 15; g.add(m2);
      g.userData.set = (o) => { a.color.copy(RED); a.opacity = o; b.color.copy(WHITE); b.opacity = o; g.visible = o > 0.01; };
      section.add(g); return g;
    };
    const holeBlocks = [HY, -HY].map((h) => { const g = mkBlock(0.06, 0.3); g.position.set(FX + 0.01, h, ZS + 0.06); return g; });
    const stopBlock = mkBlock(0.3, 0.06);
    const arrowMat = mat.glow();
    const pushArrows = [0, 1].map(() => { const a = P.arrow(arrowMat, { shaft: 0.028, head: 0.08, headLength: 0.16 }); a.traverse((m) => { m.renderOrder = 13; }); section.add(a); return a; });
    const slideMat = mat.glow();
    const slideArrow = P.arrow(slideMat, { shaft: 0.032, head: 0.09, headLength: 0.18 }); slideArrow.traverse((m) => { m.renderOrder = 13; }); section.add(slideArrow);

    // ================================================================== THE PLUG and THE FORK
    const plug = new THREE.Group(); scene.add(plug);
    for (const h of [HY, -HY]) { const b = P.box(1.05, BLADE, 0.4, M.blade, 0.015); b.position.set(-0.525, h, 0); plug.add(b); }
    { const body = P.box(0.72, 1.7, 1.05, M.plugBody, 0.12); body.position.set(-1.05 - 0.36, 0, 0); plug.add(body);
      const cable = P.axisCylinder(0.13, -3.4, -1.75, M.cable); plug.add(cable); }
    const fork = new THREE.Group(); scene.add(fork);
    for (const z of [-0.18, -0.06, 0.06, 0.18]) { const tn = P.box(0.8, TINE, 0.065, M.steel, 0.012); tn.position.set(-0.4, 0, z); fork.add(tn); }
    { const br = P.box(0.24, 0.06, 0.5, M.steel, 0.03); br.position.set(-0.9, 0, 0); fork.add(br);
      const nk = P.box(0.5, 0.065, 0.24, M.steel, 0.03); nk.position.set(-1.25, 0, 0); fork.add(nk);
      const hd = P.box(1.5, 0.08, 0.3, M.steel, 0.04); hd.position.set(-2.2, -0.04, 0); hd.rotation.z = 0.06; fork.add(hd); }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['FORKS GET'], ['LOCKED ', ['OUT', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:unlock') + 0.45, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Shutter', color: C.cold, anchor: () => V3(0.0, HY, 0.0), at: [560, 460], from: tShutter + 0.05, to: T.shut - 0.1 });
    overlay.label({ text: 'Spring', anchor: () => { const p = spring.position.clone(); p.y += 0.2; return p; }, at: [600, 430], from: tPushed + 0.05, to: T.slope - 0.12 });
    overlay.label({ text: 'Slope', anchor: () => shutterPt((SX0 + SX1) / 2, HY + SLOT - 0.11), at: [180, 470], from: tSlopeW + 0.05, to: T.push - 0.1 });
    overlay.label({ text: 'Fork', anchor: () => V3(forkTip(tHole) - 1.0, HY, 0.0), at: [250, 1080], from: tForkW + 0.1, to: tOnly - 0.05 });
    overlay.label({ text: 'Stop', anchor: () => V3((TOOTH[0] + TOOTH[2]) / 2, TOOTH[1] + 0.12, 0.05), at: [700, 450], from: tJams + 0.05, to: T.loop - 0.12 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [-0.05, 0.0, 0], width: 3.9, az: -28, el: 14 };
    const FACE = { center: [0, 0.0, 0], width: 3.9, az: -70, el: 10 };
    const S1 = { center: [0.6, 0.05, 0], width: 3.4, az: -8, el: 10 };
    const F1 = { center: [-0.1, 0.2, 0], width: 3.8, az: -24, el: 30 };
    const shots = [
      [0, OPEN],
      [tUnlock, { center: [0.05, 0.0, 0], width: 3.7, az: -20, el: 12 }, 'inOut'],
      [T.part - 0.22, { center: [0.08, 0.0, 0], width: 3.65, az: -18, el: 12 }, 'inOut'],
      ...whipOut(T.part, { center: [0.08, 0.0, 0], width: 3.65, az: -18, el: 12 }, -40),
      ...whipIn(T.part, FACE, 45),
      [tShutter, { center: [0, 0.1, 0], width: 3.3, az: -78, el: 8 }, 'inOut'],
      [T.shut - 0.22, { center: [0, 0.05, 0], width: 3.1, az: -83, el: 6 }, 'inOut'],
      ...whipOut(T.shut, { center: [0, 0.05, 0], width: 3.1, az: -83, el: 6 }, 40),
      ...whipIn(T.shut, S1, -45),
      [tNothing, { center: [0.6, 0.05, 0], width: 3.3, az: -2, el: 10 }, 'inOut'],
      [tPower + 0.2, { center: [0.72, 0.0, 0], width: 3.2, az: 4, el: 10 }, 'inOut'],
      [T.slope + 0.35, { center: [0.4, 0.0, 0], width: 2.95, az: 8, el: 9 }, 'inOut'],
      [T.push - 0.1, { center: [0.38, 0.0, 0], width: 2.9, az: 10, el: 9 }, 'inOut'],
      [tPlugP + 0.6, { center: [-0.2, 0.0, 0], width: 3.7, az: -10, el: 11 }, 'inOut'],
      [tOnce + 0.2, { center: [0.05, 0.0, 0], width: 3.35, az: -4, el: 10 }, 'inOut'],
      [tOpen + 0.1, { center: [0.2, 0.0, 0], width: 3.3, az: 6, el: 12 }, 'inOut'],
      [tReach + 0.2, { center: [0.42, 0.0, 0], width: 3.05, az: 12, el: 12 }, 'inOut'],
      [T.fork - 0.22, { center: [0.42, 0.0, 0], width: 3.0, az: 14, el: 12 }, 'inOut'],
      ...whipOut(T.fork, { center: [0.42, 0.0, 0], width: 3.0, az: 14, el: 12 }, 40),
      ...whipIn(T.fork, F1, -45),
      [tHole + 0.2, { center: [0.1, 0.3, 0], width: 3.3, az: -14, el: 26 }, 'inOut'],
      [tTips, { center: [0.36, 0.4, 0], width: 2.95, az: -6, el: 20 }, 'inOut'],
      [tJams + 0.3, { center: [0.42, 0.45, 0], width: 2.8, az: -2, el: 16 }, 'inOut'],
      [T.loop - 0.22, { center: [0.42, 0.45, 0], width: 2.75, az: 0, el: 15 }, 'linear'],
      ...whipOut(T.loop, { center: [0.42, 0.45, 0], width: 2.75, az: 0, el: 15 }, -40),
      ...whipIn(T.loop, { center: [0.0, 0.0, 0], width: 3.8, az: -40, el: 14 }, 45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t), actor = actorAt(t);
      stage.floor.position.y = -1.75;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh0 = shotAt(t, shots, { drift });
      const sh = shake(t, tReach + 0.25, 0.025, 0.3) + shake(t, tJams + 0.05, 0.035, 0.38) + shake(t, tUnlock + 0.25, 0.02, 0.3);
      sh0.center = [sh0.center[0] + sh, sh0.center[1] + sh * 0.4, sh0.center[2]];
      applyShot(camera, sh0);
      if (set === 'face') stage.aimKey([0, 0, 0], 2.8, [-6.5, 5.5, 3.5]); else stage.aimKey([0.2, 0, 0], 2.8, [3.0, 7.5, 6.5]);

      // the glass move (and the face view, which is seen from outside, solid)
      let solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut') : 0;
      if (set === 'face') solid = 1;
      setOpacity(M.houseFront, solid); houseFront.visible = solid > 0.01;
      houseGhost.visible = set !== 'face';

      // the shutter
      const ss = shutterState(t);
      shutterRoot.position.set(SX0, -SY + ss.s, 0); shutterRoot.rotation.z = -ss.th;
      const top = shutterPt(0.33, SY);
      spring.position.set(top.x, top.y, 0); spring.setLength(BY - WT - top.y);
      // blue glow on "shutter" (seen through the slots), and while it slides aside
      M.shutter.emissiveIntensity = 0.55 * window01(t, tShutter, T.shut, 0.15, 0.3) + 0.25 * window01(t, tShove, tOpen + 0.4, 0.15, 0.3);

      // plug and fork
      plug.visible = actor === 'plug'; fork.visible = actor === 'fork';
      if (actor === 'plug') plug.position.set(plugTip(t), 0, 0);
      if (actor === 'fork') fork.position.set(forkTip(t), HY, 0);

      // slopes: yellow on "slope", flash on "at once"; the fork's one slope yellow, then red when it jams
      let s0 = 0, s1 = 0, c0 = YEL, c1 = YEL;
      if (t >= T.slope && t < T.push) { s0 = s1 = window01(t, tSlopeW - 0.05, T.push, 0.15, 0.2) * (0.75 + 0.25 * pulse(t, tSlopeW + 0.2, 0.6)) + 0.6 * pulse(t, tUnder + 0.2, 0.5); }
      else if (t >= T.push && t < T.slide) { s0 = s1 = pulse(t, tOnce + 0.1, 0.7) + 0.4 * window01(t, tOnce, T.slide, 0.1, 0.2); }
      else if (actor === 'fork') { s0 = window01(t, tOnly - 0.05, T.loop, 0.15, 0.2); c0 = t >= tJams ? RED : YEL; }
      slopeMats[0].color.copy(c0); slopeMats[0].opacity = Math.min(1, s0); slopeLines[0].visible = s0 > 0.01;
      slopeMats[1].color.copy(c1); slopeMats[1].opacity = Math.min(1, s1); slopeLines[1].visible = s1 > 0.01;

      // the clear path through both holes: green on "unlock" (hook) and on "open"
      let pOp = 0;
      if (t < T.part) pOp = window01(t, tUnlock, T.part - 0.05, 0.15, 0.2);
      else if (t >= T.slide && t < T.fork) pOp = window01(t, tOpen - 0.05, T.fork - 0.05, 0.15, 0.2);
      pathMat.color.copy(GREEN); pathMat.opacity = pOp * (0.8 + 0.2 * pulse(t, tOpen + 0.15, 0.6)); paths.forEach((m) => { m.visible = pOp > 0.01 && set === 'section'; });

      // "nothing can reach": the holes blocked; the fork jammed at the stop
      const hb = t >= T.shut && t < T.slope ? window01(t, tNothing, T.slope - 0.05, 0.15, 0.2) : 0;
      holeBlocks.forEach((g, i) => { g.userData.set(hb); g.scale.setScalar(0.6 + 0.4 * ramp(t, tNothing + 0.05 * i, tNothing + 0.2 + 0.05 * i, 'outBack')); });
      const sb = actor === 'fork' ? window01(t, tJams, T.loop, 0.1, 0.2) : 0;
      stopBlock.userData.set(sb); stopBlock.position.set((TOOTH[0] + TOOTH[2]) / 2, TOOTH[1], ZS + 0.08);
      stopBlock.scale.setScalar(0.6 + 0.4 * ramp(t, tJams, tJams + 0.2, 'outBack'));

      // contacts glow: yellow on "power" (out of reach), green on "power" (reached)
      let cg = 0; let cc = col(C.accent);
      if (t >= T.shut && t < T.slope) cg = 0.5 * window01(t, tPower, T.slope, 0.15, 0.25);
      else if (t >= T.payoff && t < T.fork) { cg = 0.6 * window01(t, tReach + 0.1, T.fork, 0.15, 0.2) * (0.8 + 0.2 * pulse(t, tPowerP + 0.15, 0.6)); cc = col(C.go); }
      M.brass.emissive.copy(cc); M.brass.emissiveIntensity = cg;

      // arrows: the prongs push (both at once; the fork alone), and the shutter is shoved aside
      let aOp = 0;
      if (t >= T.push && t < T.slide) aOp = window01(t, tOnce - 0.15, T.slide + 0.3, 0.15, 0.2);
      else if (t >= T.slide && t < T.payoff) aOp = 1 - ramp(t, T.slide, T.slide + 0.3);
      else if (actor === 'fork') aOp = window01(t, tPushedF - 0.1, tJams + 0.3, 0.15, 0.25);
      arrowMat.color.copy(YEL); arrowMat.opacity = aOp;
      const ap = actor === 'fork' ? forkTip(t) : plugTip(t);
      pushArrows.forEach((a, i) => {
        const h = i === 0 ? HY : -HY;
        const show = aOp > 0.01 && (actor === 'plug' || i === 0) && set === 'section';
        const x1 = Math.min(ap, 0) - 0.12, x0 = x1 - 0.45 - 0.06 * pulse(t, tOnce + 0.05, 0.5);
        a.setFromTo([x0, h + 0.17, ZS + 0.25], [x1, h + 0.17, ZS + 0.25], show ? 1 : 0);
      });
      const slOp = t >= T.slide && t < T.payoff ? window01(t, tShove - 0.05, tOpen + 0.2, 0.15, 0.25) : 0;
      slideMat.color.copy(YEL); slideMat.opacity = slOp;
      { const p = shutterPt((SX0 + SX1) / 2, -0.15); slideArrow.setFromTo([p.x + 0.32, p.y - 0.3, ZS + 0.3], [p.x + 0.32, p.y + 0.3, ZS + 0.3], slOp > 0.01 ? 1 : 0); }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    // the moments the prongs meet the slopes and the shutter reaches "open", found from the motion functions
    const firstWhen = (t0, t1, f) => { for (let t = t0; t < t1; t += 1 / 120) if (f(t)) return t; return null; };
    const meetHook = firstWhen(0, T.part, (t) => plugTip(t) >= TIP_TOUCH + 0.005);
    const openHook = firstWhen(0, T.part, (t) => slideFor(plugTip(t)) >= D - 0.002);
    const homeHook = firstWhen(0, T.part, (t) => plugTip(t) >= TIP_IN - 0.01);
    const meetPush = firstWhen(T.push, T.slide, (t) => plugTip(t) >= TIP_TOUCH - 0.002);
    const openSlide = firstWhen(T.slide, T.payoff, (t) => slideFor(plugTip(t)) >= D - 0.002);
    const homePay = firstWhen(T.payoff, T.fork, (t) => plugTip(t) >= TIP_IN - 0.01);
    const meetFork = firstWhen(T.fork, T.jam, (t) => forkTip(t) >= FORK_TOUCH - 0.002);
    const meetLoop = firstWhen(T.loop, T.end, (t) => plugTip(t) >= -0.02);
    SND(0.0, 'shimmer', -8);
    SND(0.02, 'slide', -15, { dur: 1.4 });
    if (meetHook !== null) SND(meetHook, 'click', -15, { pitch: 1.1 });
    if (openHook !== null) SND(openHook, 'slide', -15, { dur: 0.35 });
    if (homeHook !== null) SND(homeHook + 0.02, 'clunk', -13, { pitch: 1.0 });
    SND(tSocket + 0.15, 'tick', -15, { pitch: 1.2 });
    cutWhoosh(T.part);
    SND(tShutter + 0.15, 'pop', -12, { pitch: 1.0 });
    SND(tBoth + 0.15, 'tick', -14, { pitch: 1.3 });
    cutWhoosh(T.shut);
    SND(tPushed + 0.05, 'click', -14, { pitch: 0.9 });
    SND(tPushed + 0.15, 'pop', -14, { pitch: 1.1 });
    SND(tNothing + 0.1, 'buzz', -17, { pitch: 1.0 });
    SND(tPower + 0.2, 'tick', -14, { pitch: 1.4 });
    SND(T.slope + 0.15, 'whoosh', -17, { dur: 0.4 });
    SND(tSlopeW + 0.15, 'pop', -12, { pitch: 1.2 });
    SND(tPlugP - 0.05, 'slide', -14, { dur: 0.9 });
    if (meetPush !== null) { SND(meetPush, 'click', -13, { pitch: 1.0 }); SND(meetPush + 0.03, 'click', -14, { pitch: 1.15 }); }
    SND(tShove - 0.02, 'slide', -13, { dur: 0.8 });
    if (openSlide !== null) SND(openSlide + 0.02, 'tick', -13, { pitch: 1.5 });
    SND(tOpen + 0.3, 'ding', -13, { pitch: 1.1 });
    SND(T.payoff + 0.05, 'slide', -15, { dur: 0.5 });
    if (homePay !== null) SND(homePay + 0.02, 'clunk', -11, { pitch: 1.0 });
    SND(tPowerP + 0.3, 'ding', -12, { pitch: 1.3 });
    cutWhoosh(T.fork);
    SND(T.fork + 0.05, 'slide', -15, { dur: 0.7 });
    if (meetFork !== null) SND(meetFork, 'click', -13, { pitch: 1.4 });
    SND(tPushedF + 0.05, 'tick', -14, { pitch: 1.2 });
    SND(tTips + 0.05, 'turn', -15, { dur: 0.6 });
    SND(tJams + 0.05, 'thunk', -11, { pitch: 0.9 });
    SND(tJams + 0.15, 'buzz', -14, { pitch: 1.0 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'slide', -15, { dur: 1.3 });
    SND(tPushL + 0.1, 'tick', -16, { pitch: 1.1 });
    if (meetLoop !== null) SND(meetLoop, 'tick', -17, { pitch: 1.0 });
    SND(T.end - 0.5, 'shimmer', -15);
    sounds.sort((a, b) => a.t - b.t);
    return { update, sounds };
  },
};
