// Episode 011 — the phone camera's floating lens (the autofocus voice-coil motor).
// One model of a phone camera module, sliced front to back (plane z = 0): a square steel can on a circuit board,
// the image sensor at the bottom, and inside it the lens tube (blue) hung between two thin spider springs (one at
// its top, one at its foot), a coil of wire (orange) wound round the tube, and four magnets round the coil. A camera
// ring and cover glass sit on top. Current in the coil, inside the magnets' field, pushes coil and lens up; the
// springs pull back, so the lens stops where the two balance: more current, longer slide. Light rays (white) through
// the lens show focus: the spot on the sensor is a red blur ring until the lens sits at the right height, then a
// green dot. With the power off only the springs hold the lens, so a shake rattles it between its stops.
// Two views joined by whip-pans: from the front through the glass front half (A), and from above (B).
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, ease } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), coil: cue('coil'), push: cue('push'), spring: cue('spring'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tFloats = cue('hook:floats');
    const tSpringsH = cue('hook:springs');
    const tLens = cue('part:lens');
    const tTube = cue('part:tube');
    const tSprings = cue('part:springs');
    const tSensor = cue('part:sensor');
    const tNear = cue('problem:near');
    const tAway = cue('problem:away');
    const tCoil = cue('coil:coil');
    const tWraps = cue('coil:wraps');
    const tRing = cue('coil:ring');
    const tMagnets = cue('coil:magnets');
    const tCurrent = cue('push:current');
    const tCoilP = cue('push:coil');
    const tPushW = cue('push:push');
    const tUp = cue('push:up');
    const tLensP = cue('push:lens');
    const tAll = cue('push:all');
    const tSpringsS = cue('spring:springs');
    const tBack = cue('spring:back');
    const tMore = cue('spring:more');
    const tLonger = cue('spring:longer');
    const tSlide = cue('spring:slide');
    const tTiny = cue('payoff:tiny');
    const tFocus = cue('payoff:focus');
    const tOff = cue('twist:off') + 0.05;
    const tSpringsT = cue('twist:springs');
    const tShake = cue('twist:shake');
    const tRattles = cue('twist:rattles');
    const tRattleL = cue('loop:rattle');

    // ------------------------------------------------------------------ dimensions
    const HW = 1.2, WALL = 0.05;                          // housing half-width, wall thickness
    const Y0 = -1.0, YTOP = 0.68;                          // housing foot (on the board) / top
    const PLATE = { y0: 0.62, hole: 0.5 };                 // top plate (the upper stop) with its aperture
    const BASE = { y0: -0.92, y1: -0.84, hole: 0.4 };      // base plate (the lower stop)
    const YS = -0.96;                                      // sensor surface
    const BAR = { r: 0.5, ri: 0.42, h: 1.1 };              // lens tube; its foot rests on the base plate
    const COIL = { r0: 0.5, r1: 0.6, y0: 0.25, y1: 0.75 }; // coil, relative to the tube's foot
    const MAG = { r0: 0.66, r1: 0.88, w: 0.5, y0: -0.5, y1: 0.1 };
    const SPR = { rin: 0.56, rout: 0.98, top: 1.07, foot: 0.02 };  // spring heights relative to the tube's foot
    const LENS_Y = 0.95;                                   // the lens's optical plane, relative to the tube's foot
    const FOCUS = 0.2;                                     // the slide that brings the near subject into focus
    const MAXD = 0.3;                                      // the slide at full current
    const V_IMG = BASE.y1 + LENS_Y + FOCUS - YS;            // image distance for the near subject
    const footY = (d) => BASE.y1 + d;

    // ------------------------------------------------------------------ states (pure functions of t)
    // current in the coil, 0..1 (1.6 = "more current")
    const current = (t) => {
      if (t < T.part) return 1 - ramp(t, T.part - 0.5, T.part, 'inOut');
      if (t < T.push) return 0;
      if (t < T.spring) return ramp(t, tCurrent - 0.1, tCurrent + 0.3, 'inOut');
      if (t < T.payoff) return 1 + 0.6 * ramp(t, tMore - 0.05, tLonger, 'inOut');
      if (t < T.twist) return 1.6 - 0.6 * ramp(t, T.payoff - 0.1, tTiny, 'inOut');
      if (t < T.loop) return 1 - ramp(t, tOff - 0.1, tOff + 0.12, 'inOut');
      return ramp(t, T.end - 0.4, T.end, 'inOut');
    };
    // the rattle: bounces off the lower stop, shrinking to nothing just before the loop closes
    const W_R = 2 * Math.PI * 3.4;
    const rattleAmp = (t) => 0.1 * ramp(t, tShake - 0.05, tShake + 0.15, 'outQuad') * (1 - ramp(t, tRattleL + 0.2, T.end - 0.45, 'inOut'));
    const rattle = (t) => (t < tShake ? 0 : rattleAmp(t) * Math.abs(Math.sin(W_R * (t - tShake))));
    // the lens tube's slide above its rest on the base plate
    const slide = (t) => {
      if (t < T.part) {
        const hunt = 0.5 * (1 - Math.cos((2 * Math.PI * t) / 1.45));
        return (0.11 * hunt + 0.04 * pulse(t, tFloats + 0.15, 0.5)) * (1 - ramp(t, T.part - 0.7, T.part - 0.05, 'inOut'));
      }
      if (t < T.push) return 0;
      if (t < T.spring) return FOCUS * ramp(t, tPushW - 0.05, tAll + 0.1, 'inOut');
      if (t < T.payoff) return FOCUS - 0.035 * pulse(t, tBack + 0.05, 0.5) + (MAXD - FOCUS) * ramp(t, tMore, tSlide + 0.1, 'inOut');
      if (t < T.twist) return MAXD - (MAXD - FOCUS) * ramp(t, T.payoff - 0.1, tTiny + 0.05, 'inOut');
      if (t < tShake) return FOCUS * (1 - ease.bounce(clamp((t - tOff + 0.02) / 0.4)));
      return rattle(t);
    };
    // the shake of the whole phone (camera), with the rattle
    const phoneShake = (t) => (t < tShake ? 0 : 0.045 * ramp(t, tShake - 0.05, tShake + 0.15, 'outQuad') * (1 - ramp(t, tRattleL + 0.2, T.end - 0.45, 'inOut')) * Math.sin(W_R * 0.5 * (t - tShake) * 2 + 0.6));

    // ------------------------------------------------------------------ materials
    const CAN = '#b9c0ca', CAN_CUT = '#e0e4ea';
    const planes = sectionPlanes();
    const fronts = [];         // solid skins of the front half: fade in the glass move
    const tops = [];           // the top plate, camera ring and cover glass: faint in the view from above
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([x, y]) => new THREE.Vector2(x, y));
    const cutFace = (polys, color) => {
      const m = P.mesh(new THREE.ShapeGeometry(polys.map((p) => new THREE.Shape(v2(p)))), mat.cut(color), { cast: false });
      return m;
    };
    // a static part sliced at z = 0: solid back half, a solid front skin that fades, the glass front half
    const sliced = (geo, makeMat, { top = false, ghostO = 0.035, solidFront = false } = {}) => {
      const g = new THREE.Group();
      const back = withClip(makeMat(), planes.back);
      const front = withClip(makeMat({ transparent: true }), planes.front);
      const gh = withClip(mat.ghost(C.ghost, ghostO, 0.5), planes.front);
      g.add(P.mesh(geo, back), P.mesh(geo, front), noShadow(P.mesh(geo, gh)));
      if (!solidFront) fronts.push(front);
      if (top) tops.push(back);
      g.userData = { back, front, ghost: gh };
      return g;
    };
    const canMat = (extra = {}) => mat.metal(CAN, 0.3, extra);
    const magMat = (extra = {}) => { const m = mat.metal('#5a616d', 0.38, extra); m.emissive = col(C.accent); m.emissiveIntensity = 0; return m; };
    const plateGeo = (hw, holeR, y0, y1) => {
      const s = new THREE.Shape(v2([[-hw, -hw], [hw, -hw], [hw, hw], [-hw, hw]]));
      const h = new THREE.Path(); h.absarc(0, 0, holeR, 0, Math.PI * 2, true); s.holes.push(h);
      const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: false, curveSegments: 72 });
      g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
      return g;
    };
    const boxGeo = (x0, x1, y0, y1, z0, z1) => { const g = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return g; };

    stage.floor.position.y = Y0 - 0.105;

    // ================================================================== BOARD + SENSOR
    {
      const pcb = P.box(3.0, 0.1, 3.0, mat.plastic('#2a2f38', 0.6), 0.03); pcb.position.y = Y0 - 0.05; scene.add(pcb);
      const sens = P.box(1.3, 0.04, 1.0, mat.metal('#272b36', 0.2), 0.01); sens.position.y = YS - 0.02; scene.add(sens);
      const die = P.box(1.0, 0.006, 0.76, mat.metal('#3a3550', 0.12), 0.002); die.position.y = YS + 0.002; scene.add(die);
    }
    const sensorGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 0.76), mat.glow());
    sensorGlow.rotation.x = -Math.PI / 2; sensorGlow.position.y = YS + 0.006; sensorGlow.renderOrder = 7; scene.add(sensorGlow);

    // ================================================================== THE CAN (sliced)
    {
      // side walls (x = ±), back wall, front wall
      for (const s of [-1, 1]) scene.add(sliced(boxGeo(s > 0 ? HW - WALL : -HW, s > 0 ? HW : -HW + WALL, Y0, YTOP, -HW, HW), canMat));
      scene.add(sliced(boxGeo(-HW, HW, Y0, YTOP, -HW, -HW + WALL), canMat));
      scene.add(sliced(boxGeo(-HW, HW, Y0, YTOP, HW - WALL, HW), canMat));
      scene.add(sliced(plateGeo(HW, PLATE.hole, PLATE.y0, YTOP), canMat, { top: true }));
      scene.add(sliced(plateGeo(HW - WALL, BASE.hole, BASE.y0, BASE.y1), canMat));
      const f = cutFace([
        [[HW - WALL, Y0], [HW, Y0], [HW, YTOP], [HW - WALL, YTOP]], [[-HW, Y0], [-HW + WALL, Y0], [-HW + WALL, YTOP], [-HW, YTOP]],
        [[BASE.hole, BASE.y0], [HW - WALL, BASE.y0], [HW - WALL, BASE.y1], [BASE.hole, BASE.y1]], [[-HW + WALL, BASE.y0], [-BASE.hole, BASE.y0], [-BASE.hole, BASE.y1], [-HW + WALL, BASE.y1]],
      ], CAN_CUT);
      scene.add(f);
      const plateCut = cutFace([
        [[PLATE.hole, PLATE.y0], [HW - WALL, PLATE.y0], [HW - WALL, YTOP], [PLATE.hole, YTOP]], [[-HW + WALL, PLATE.y0], [-PLATE.hole, PLATE.y0], [-PLATE.hole, YTOP], [-HW + WALL, YTOP]],
      ], CAN_CUT);
      plateCut.position.z = 0.0005; plateCut.material.transparent = true; scene.add(plateCut); tops.push(plateCut.material);
    }
    // camera ring + cover glass on top (the bump you see on the back of the phone)
    const coverMat = mat.glass('#cfe6ff', 0.2);
    const RING = { r0: 0.56, r1: 0.74, y0: YTOP, y1: YTOP + 0.13 };
    {
      const pts = [[RING.r0, RING.y0], [RING.r1, RING.y0], [RING.r1, RING.y1 - 0.02], [RING.r1 - 0.03, RING.y1], [RING.r0, RING.y1]];
      const g = new THREE.LatheGeometry(v2([...pts, pts[0]]), 96);
      scene.add(sliced(g, (e = {}) => mat.metal('#3d434d', 0.3, e), { top: true }));
      const rc = cutFace([[[RING.r0, RING.y0], [RING.r1, RING.y0], [RING.r1, RING.y1 - 0.02], [RING.r1 - 0.03, RING.y1], [RING.r0, RING.y1]], [[-RING.r1, RING.y0], [-RING.r0, RING.y0], [-RING.r0, RING.y1], [-RING.r1 + 0.03, RING.y1], [-RING.r1, RING.y1 - 0.02]]], '#8e959f');
      rc.material.transparent = true; scene.add(rc); tops.push(rc.material);
      const cover = P.cylinder(RING.r0 + 0.005, 0.03, coverMat, { segments: 72 }); cover.position.y = RING.y1 - 0.04; noShadow(cover); scene.add(cover);
    }

    // ================================================================== MAGNETS (four, round the coil)
    const magnets = [];
    {
      const mk = (geo, sliceIt) => {
        const g = sliceIt ? sliced(geo, magMat, { solidFront: true }) : P.mesh(geo, magMat());
        scene.add(g); magnets.push(g);
        return g;
      };
      // left and right (cut by the section) — in order round the ring: +x, -z, -x, +z
      mk(boxGeo(MAG.r0, MAG.r1, MAG.y0, MAG.y1, -MAG.w, MAG.w), true);
      mk(boxGeo(-MAG.w, MAG.w, MAG.y0, MAG.y1, -MAG.r1, -MAG.r0), false);
      mk(boxGeo(-MAG.r1, -MAG.r0, MAG.y0, MAG.y1, -MAG.w, MAG.w), true);
      mk(boxGeo(-MAG.w, MAG.w, MAG.y0, MAG.y1, MAG.r0, MAG.r1), true);
      scene.add(cutFace([[[MAG.r0, MAG.y0], [MAG.r1, MAG.y0], [MAG.r1, MAG.y1], [MAG.r0, MAG.y1]], [[-MAG.r1, MAG.y0], [-MAG.r0, MAG.y0], [-MAG.r0, MAG.y1], [-MAG.r1, MAG.y1]]], '#a9afb9'));
    }
    const magMats = magnets.map((g) => (g.isMesh ? [g.material] : [g.userData.back, g.userData.front]));
    const magFronts = [0, 2, 3].map((i) => magnets[i].userData.front);   // front halves: glass in view A, solid from above

    // ================================================================== THE LENS TUBE + COIL (moves; whole)
    const lensG = new THREE.Group(); scene.add(lensG);
    const M = {
      tube: mat.signal(C.cold, 0.12),
      coil: mat.signal(C.hot, 0.12),
      spring: mat.metal('#d9dee6', 0.25),
    };
    M.spring.emissive = col(C.accent); M.spring.emissiveIntensity = 0;
    {
      const pts = [[BAR.ri, 0], [BAR.r, 0], [BAR.r, BAR.h], [BAR.ri + 0.02, BAR.h], [BAR.ri - 0.04, BAR.h - 0.05], [BAR.ri - 0.04, BAR.h - 0.12], [BAR.ri, BAR.h - 0.15]];
      lensG.add(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), 96), M.tube));
      // lens elements: a front dome and two inner discs, glass
      const dome = new THREE.Mesh(new THREE.SphereGeometry(0.62, 48, 16, 0, Math.PI * 2, 0, 0.66), mat.glass('#d8ecff', 0.32));
      dome.position.y = BAR.h - 0.1 - 0.62 * Math.cos(0.66) + 0.02; noShadow(dome); lensG.add(dome);
      for (const y of [0.78, 0.55]) { const d = P.cylinder(BAR.ri - 0.005, 0.05, mat.glass('#d8ecff', 0.25), { segments: 64 }); d.position.y = y; noShadow(d); lensG.add(d); }
      // the coil: turns of wire, two layers
      const n = 10, pitch = (COIL.y1 - COIL.y0) / n;
      for (let i = 0; i < n; i++) {
        for (const [r, off] of [[0.525, 0], [0.575, 0.5]]) {
          const w = new THREE.Mesh(new THREE.TorusGeometry(r, pitch * 0.55, 10, 72), M.coil);
          w.rotation.x = Math.PI / 2; w.position.y = COIL.y0 + pitch * (i + 0.5 + off * (i < n - 1 ? 1 : 0)); w.castShadow = true; lensG.add(w);
        }
      }
      // spring hubs (the springs' inner rings) at the top and the foot of the tube
      for (const y of [SPR.top, SPR.foot]) {
        const ring = new THREE.Mesh(new THREE.RingGeometry(BAR.r - 0.005, SPR.rin + 0.02, 72), M.spring);
        ring.rotation.x = -Math.PI / 2; ring.position.y = y; ring.material.side = THREE.DoubleSide; lensG.add(ring);
        const ring2 = new THREE.Mesh(new THREE.TorusGeometry(SPR.rin + 0.02, 0.012, 8, 72), M.spring); ring2.rotation.x = Math.PI / 2; ring2.position.y = y; lensG.add(ring2);
      }
    }
    // spring outer rings (fixed to the can) and the arms between (bent as the tube slides)
    for (const y of [SPR.top, SPR.foot]) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(SPR.rout + 0.04, 0.014, 8, 96), M.spring); o.rotation.x = Math.PI / 2; o.position.y = BASE.y1 + y; scene.add(o);
      const o2 = new THREE.Mesh(new THREE.RingGeometry(SPR.rout, SPR.rout + 0.08, 96), M.spring); o2.rotation.x = -Math.PI / 2; o2.position.y = BASE.y1 + y; o2.material.side = THREE.DoubleSide; scene.add(o2);
    }
    const arms = [];
    for (const which of ['top', 'foot']) for (let k = 0; k < 4; k++) {
      const m = new THREE.Mesh(new THREE.BufferGeometry(), M.spring); m.castShadow = true; scene.add(m);
      arms.push({ m, which, a0: (45 + 90 * k) * DEG });
    }
    const armCurve = (a0, yIn, yOut) => {
      const pts = [];
      for (let i = 0; i <= 16; i++) {
        const s = i / 16, r = lerp(SPR.rin + 0.02, SPR.rout + 0.01, s), a = a0 + 80 * DEG * s;
        const e = s * s * (3 - 2 * s);
        pts.push(V3(Math.cos(a) * r, lerp(yIn, yOut, e), -Math.sin(a) * r));
      }
      return new THREE.CatmullRomCurve3(pts);
    };

    // ================================================================== CURRENT, LIGHT, ANNOTATIONS
    const circle = (r, y, n = 64) => new THREE.CatmullRomCurve3(Array.from({ length: n }, (_, i) => V3(Math.cos((i / n) * Math.PI * 2) * r, y, -Math.sin((i / n) * Math.PI * 2) * r)), true);
    const currentFlows = [0.38, 0.62].map((f) => { const fl = P.flow(circle(0.615, COIL.y0 + f * (COIL.y1 - COIL.y0)), { count: 26, size: 0.022, color: C.accent, intensity: 2.2 }); lensG.add(fl); return fl; });
    // light rays: five rays in the section plane, bent by the lens toward one image point
    const RAYX = [-0.38, -0.19, 0, 0.19, 0.38];
    const rayMat = mat.glow();
    const segGeo = new THREE.CylinderGeometry(0.009, 0.009, 1, 8); segGeo.translate(0, 0.5, 0);
    const rays = RAYX.map(() => { const a = new THREE.Mesh(segGeo, rayMat), b = new THREE.Mesh(segGeo, rayMat); a.renderOrder = 8; b.renderOrder = 8; scene.add(a, b); return [a, b]; });
    const placeSeg = (m, A, B) => {
      const d = B.clone().sub(A), L = d.length();
      m.position.copy(A); m.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); m.scale.set(1, Math.max(L, 1e-4), 1);
    };
    // focus spot on the sensor: a ring (blur) that closes to a dot (sharp)
    const spotRing = new THREE.Mesh(new THREE.RingGeometry(0.72, 1.0, 64), mat.glow()); spotRing.rotation.x = -Math.PI / 2; spotRing.renderOrder = 10; scene.add(spotRing);
    const spotCore = new THREE.Mesh(new THREE.RingGeometry(0.0, 0.4, 64), mat.glow()); spotCore.rotation.x = -Math.PI / 2; spotCore.renderOrder = 11; scene.add(spotCore);
    const dot = new THREE.Mesh(new THREE.CircleGeometry(0.04, 40), mat.glow()); dot.rotation.x = -Math.PI / 2; dot.renderOrder = 12; scene.add(dot);
    // arrows (unlit, on top)
    const arrow = (color, opts) => { const m = mat.glow(); m.color.copy(col(color)).multiplyScalar(2.0); const a = P.arrow(m, opts); a.traverse((o) => { o.renderOrder = 13; }); scene.add(a); a.m = m; return a; };
    const awayArrow = arrow(C.accent, { shaft: 0.016, head: 0.05, headLength: 0.1 });
    const pushArrows = [-1, 1].map(() => arrow(C.accent, { shaft: 0.016, head: 0.05, headLength: 0.1 }));
    const pullArrows = [-1, 1].map(() => arrow(C.accent, { shaft: 0.014, head: 0.045, headLength: 0.09 }));
    const slideArrow = arrow(C.cold, { shaft: 0.016, head: 0.05, headLength: 0.09 });
    const restLine = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.008, 0.008), mat.glow()); restLine.renderOrder = 12; scene.add(restLine);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY DOES YOUR'], ['PHONE ', ['RATTLE', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const tubeTop = () => footY(slide(T.part + 0.5));
    overlay.label({ text: 'Lens', color: C.cold, anchor: () => V3(-0.5, tubeTop() + 0.85, 0.02), at: [230, 520], from: tLens, to: tSensor - 0.1 });
    overlay.label({ text: 'Springs', color: C.accent, anchor: () => V3(0.95, BASE.y1 + SPR.top, 0.3), at: [810, 470], from: tSprings, to: T.problem - 0.1 });
    overlay.label({ text: 'Sensor', color: C.accent, anchor: () => V3(-0.42, YS, 0.25), at: [240, 1130], from: tSensor - 0.05, to: T.problem - 0.1 });
    overlay.label({ text: 'Coil', color: C.hot, anchor: () => V3(0.4, BASE.y1 + COIL.y1, -0.41), at: [820, 470], from: tCoil, to: T.push - 0.1 });
    overlay.label({ text: 'Magnets', color: C.accent, anchor: () => V3(-0.77, MAG.y1, -0.2), at: [250, 1120], from: tMagnets - 0.05, to: T.push - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0, -0.05, 0], width: 4.4, az: -26, el: 24 };
    const A_HOOK = { center: [0, -0.1, 0], width: 4.0, az: -10, el: 18 };
    const A_PART = { center: [0, -0.15, 0], width: 3.6, az: 14, el: 14 };
    const A_SENS = { center: [0, -0.45, 0], width: 2.7, az: 6, el: 12 };
    const B_TOP = { center: [0, -0.2, 0], width: 3.9, az: 18, el: 64 };
    const B_MAG = { center: [0, -0.2, 0], width: 3.6, az: -8, el: 58 };
    const A_PUSH = { center: [0, -0.15, 0], width: 3.5, az: -14, el: 12 };
    const A_SPR = { center: [0, -0.1, 0], width: 3.4, az: -24, el: 16 };
    const A_FOC = { center: [0, -0.5, 0], width: 2.6, az: -8, el: 20 };
    const A_TW = { center: [0, -0.1, 0], width: 3.9, az: 20, el: 16 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.2, A_HOOK, 'inOut'],
      ...whipOut(T.part, A_HOOK, 40),
      ...whipIn(T.part, A_PART, -45),
      [tSensor - 0.2, { ...A_PART, az: 8, width: 3.5 }, 'inOut'],
      [tNear + 0.1, A_SENS, 'inOut'],
      [T.coil - 0.2, { ...A_SENS, az: 2, width: 2.9, center: [0, -0.35, 0] }, 'inOut'],
      ...whipOut(T.coil, { ...A_SENS, az: 2, width: 2.9, center: [0, -0.35, 0] }, -40),
      ...whipIn(T.coil, B_TOP, 45),
      [tRing - 0.1, { ...B_TOP, az: 6, width: 3.7 }, 'inOut'],
      [T.push - 0.2, B_MAG, 'inOut'],
      ...whipOut(T.push, B_MAG, 40),
      ...whipIn(T.push, A_PUSH, -45),
      [tUp + 0.2, { ...A_PUSH, az: -8, width: 3.3 }, 'inOut'],
      [T.spring - 0.2, { ...A_PUSH, az: -6, width: 3.25 }, 'linear'],
      ...whipOut(T.spring, { ...A_PUSH, az: -6, width: 3.25 }, -40),
      ...whipIn(T.spring, A_SPR, 45),
      [tSlide + 0.1, { ...A_SPR, az: -16, width: 3.3 }, 'inOut'],
      [tTiny, A_FOC, 'inOut'],
      [T.twist - 0.2, { ...A_FOC, az: -4, width: 2.55 }, 'linear'],
      ...whipOut(T.twist, { ...A_FOC, az: -4, width: 2.55 }, 40),
      ...whipIn(T.twist, A_TW, -45),
      [tShake, { ...A_TW, az: 12, width: 3.8 }, 'inOut'],
      [T.loop - 0.16, { ...A_TW, az: 6, width: 3.85 }, 'linear'],
      ...whipOut(T.loop, { ...A_TW, az: 6, width: 3.85 }, 40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -32, width: 4.9 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);
    const inB = (t) => t >= T.coil && t < T.push;

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), GREEN = col(C.go).multiplyScalar(2.2), YEL = col(C.accent).multiplyScalar(2.0);
    const WHITE = col('#fff4dc').multiplyScalar(1.7), BLUE = col(C.cold).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };

    function update(t) {
      const B = inB(t);
      // camera (the phone's shake rides on it)
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tOff + 0.3, 0.018, 0.3);
      const ps = phoneShake(t);
      sh.center = [sh.center[0] + k + ps, sh.center[1] + k * 0.4 + ps * 0.5, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.0, sh.width * 0.9), [3.0, 7.5, 6.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      for (const m of fronts) { setOpacity(m, frontA); m.depthWrite = false; }
      // from above: the top plate, camera ring and cover fade away; the front magnet is shown solid
      const topA = B ? 1 - window01(t, T.coil, T.push, 0.25, 0.25) : 1;
      for (const m of tops) { setOpacity(m, topA); m.depthWrite = topA > 0.99; }
      coverMat.opacity = 0.2 * topA;
      for (const m of magFronts) { setOpacity(m, B ? Math.max(frontA, window01(t, T.coil, T.push, 0.25, 0.25)) : frontA); m.depthWrite = false; }

      // lens tube, springs
      const d = slide(t);
      const foot = footY(d);
      lensG.position.y = foot;
      for (const a of arms) {
        const yIn = foot + (a.which === 'top' ? SPR.top : SPR.foot), yOut = BASE.y1 + (a.which === 'top' ? SPR.top : SPR.foot);
        a.m.geometry.dispose();
        a.m.geometry = new THREE.TubeGeometry(armCurve(a.a0, yIn, yOut), 40, 0.016, 6, false);
      }

      // current round the coil
      const I = current(t);
      currentFlows.forEach((f, i) => f.update(t, { speed: 0.55 + 0.35 * Math.max(0, I - 1), amount: clamp(I) , phase: i * 0.5 }));
      currentFlows.forEach((f) => { f.material.color.copy(col(C.accent)).multiplyScalar(2.2 * (1 + 0.5 * Math.max(0, I - 1))); });
      M.coil.emissiveIntensity = 0.12 + 0.25 * clamp(I) * (t >= T.push ? 1 : 0.5) + 0.7 * pulse(t, tCoil + 0.12, 0.5) + 0.5 * pulse(t, tCoilP + 0.1, 0.45) + 0.3 * Math.max(0, I - 1);
      M.tube.emissiveIntensity = 0.12 + 0.7 * pulse(t, tLens + 0.12, 0.5) + 0.3 * pulse(t, tTube + 0.1, 0.4) + 0.5 * pulse(t, tLensP + 0.1, 0.45);
      M.spring.emissiveIntensity = 0.9 * pulse(t, tSpringsH + 0.12, 0.45) + 0.9 * (t >= T.part && t < T.problem ? window01(t, tSprings - 0.05, T.problem - 0.1, 0.12, 0.3) : 0)
        + 0.9 * (t >= T.spring && t < T.payoff ? window01(t, tSpringsS - 0.05, tMore + 0.1, 0.12, 0.3) : 0) + 0.9 * (t >= T.twist && t < tShake ? window01(t, tSpringsT - 0.05, tShake + 0.2, 0.12, 0.3) : 0);
      // magnets light up one after another on "ring of magnets"
      magMats.forEach((ms, i) => { const e = 0.55 * (t >= T.coil && t < T.push ? window01(t, tRing + i * 0.1, T.push - 0.1, 0.12, 0.3) : 0) + 0.4 * pulse(t, tPushW + 0.1, 0.45); ms.forEach((m) => { m.emissiveIntensity = e; }); });
      sensorGlow.material.color.copy(YEL); show(sensorGlow, 0.35 * (t >= T.part && t < T.problem ? window01(t, tSensor - 0.05, T.problem, 0.12, 0.3) : 0));

      // light rays and the focus spot (computed with a thin lens: image a fixed distance under the lens)
      const yL = foot + LENS_Y, yImg = yL - V_IMG;
      const rayA = B ? 0 : t < T.part ? 0.75 : t < T.problem ? 0.5 : t < T.spring ? 0.85 : t < T.payoff ? 0.85 - 0.6 * ramp(t, T.spring + 0.1, tSpringsS + 0.3, 'inOut') : t < T.twist ? 0.25 + 0.6 * ramp(t, T.payoff - 0.1, tTiny, 'inOut') : t < T.loop ? 0.85 - 0.35 * ramp(t, tOff, tOff + 0.3) : 0.5 + 0.25 * ramp(t, T.end - 0.5, T.end);
      rayMat.color.copy(WHITE); rayMat.opacity = rayA;
      const s = (yL - YS) / (yL - yImg);
      RAYX.forEach((x, i) => {
        const [a, b] = rays[i];
        const top = V3(x * 1.03, 1.0, 0.01), L = V3(x, yL, 0.01), hit = V3(x * (1 - s), YS + 0.003, 0.01);
        placeSeg(a, top, L); placeSeg(b, L, hit);
        a.visible = b.visible = rayA > 0.01;
      });
      const spread = Math.abs(0.38 * (1 - s));
      const spotOn = B ? 0 : (t >= T.problem && t < T.twist ? window01(t, tNear - 0.05, T.twist - 0.05, 0.15, 0.25) * (t >= T.spring && t < T.payoff ? 1 - window01(t, T.spring + 0.1, T.payoff, 0.3, 0.3) : 1) : 0);
      const sharp = 1 - clamp((spread - 0.008) / 0.02);
      const ringR = Math.max(1.6 * spread, 0.05);
      spotRing.scale.setScalar(ringR); spotRing.position.set(0, YS + 0.008, 0);
      spotCore.scale.setScalar(ringR); spotCore.position.set(0, YS + 0.009, 0);
      show(spotRing, 0.9 * spotOn * (1 - sharp)); spotRing.material.color.copy(RED);
      show(spotCore, 0.5 * spotOn * (1 - sharp)); spotCore.material.color.copy(RED).multiplyScalar(0.6);
      show(dot, spotOn * sharp); dot.position.set(0, YS + 0.01, 0);
      dot.scale.setScalar(1 + 0.6 * pulse(t, tFocus + 0.15, 0.5) + 0.4 * pulse(t, tAll + 0.2, 0.45));
      dot.material.color.copy(GREEN).multiplyScalar(1 + 0.4 * pulse(t, tFocus + 0.15, 0.5));

      // "must move away from the sensor": a yellow arrow up from the tube's top and the rest line
      const aw = t >= T.problem && t < T.coil ? window01(t, tAway - 0.1, T.coil - 0.05, 0.15, 0.2) : 0;
      const topY = foot + BAR.h;
      awayArrow.setFromTo([0.62, topY - 0.1, 0.05], [0.62, topY + 0.3, 0.05], aw > 0.01 ? ramp(t, tAway - 0.1, tAway + 0.3, 'outCubic') : 0); awayArrow.m.opacity = aw;
      // "the magnets push it up": arrows on the coil
      const pa = t >= T.push && t < T.spring ? window01(t, tPushW - 0.15, tAll + 0.4, 0.15, 0.3) : (t >= T.spring && t < T.payoff ? window01(t, tMore - 0.1, tSlide + 0.3, 0.15, 0.3) : 0);
      pushArrows.forEach((a, i) => {
        const x = [-0.63, 0.63][i], y = foot + COIL.y0 + 0.05;
        a.setFromTo([x, y, 0.06], [x, y + 0.42 * (t >= T.spring ? 1.25 : 1), 0.06], pa > 0.01 ? ramp(t, (t < T.spring ? tPushW : tMore) - 0.1, (t < T.spring ? tPushW : tMore) + 0.25, 'outCubic') : 0);
        a.m.opacity = pa;
      });
      // "the springs pull back": arrows down at the top spring
      const pl = t >= T.spring && t < T.payoff ? window01(t, tSpringsS - 0.1, tMore + 0.2, 0.15, 0.25) : 0;
      pullArrows.forEach((a, i) => {
        const x = [-0.8, 0.8][i], y = BASE.y1 + SPR.top + d + 0.38;
        a.setFromTo([x, y, 0.3], [x, y - 0.3, 0.3], pl > 0.01 ? ramp(t, tSpringsS - 0.1, tSpringsS + 0.25, 'outCubic') : 0);
        a.m.opacity = pl;
      });
      // "a longer slide": the rest height and a blue arrow up to the tube's top
      const sl = t >= T.spring && t < T.twist ? window01(t, tMore - 0.1, tTiny + 0.2, 0.15, 0.3) : 0;
      const restY = BASE.y1 + BAR.h;
      slideArrow.setFromTo([0.0, restY, 0.0], [0.0, Math.max(restY + 0.001, topY + 0.02), 0.0], sl > 0.01 ? 1 : 0); slideArrow.m.opacity = sl;
      slideArrow.m.color.copy(BLUE).multiplyScalar(1 + 0.4 * pulse(t, tLonger + 0.1, 0.4));
      restLine.position.set(0, restY, 0.0); show(restLine, Math.max(0.8 * sl, 0.7 * aw)); restLine.material.color.copy(sl > aw ? BLUE : YEL);

      void B;
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // the hunting lens in the hook: a soft slide for each rise
    for (let t0 = 0; t0 < T.part - 0.7; t0 += 1.45) SND(t0 + 0.05, 'slide', -20, { dur: 0.6 });
    SND(tFloats + 0.1, 'tick', -15, { pitch: 1.3 });
    SND(tSpringsH + 0.1, 'tick', -15, { pitch: 1.5 });
    cutWhoosh(T.part);
    SND(tLens + 0.05, 'pop', -12);
    SND(tSprings + 0.05, 'pop', -12, { pitch: 1.1 });
    SND(tSensor + 0.05, 'pop', -12, { pitch: 0.9 });
    SND(tNear + 0.1, 'tick', -14, { pitch: 0.9 });
    SND(tAway, 'slide', -16, { dur: 0.4 });
    cutWhoosh(T.coil);
    SND(tCoil + 0.05, 'pop', -11);
    [0, 1, 2, 3].forEach((i) => SND(tRing + i * 0.1 + 0.03, 'tick', -15, { pitch: 1.1 + 0.12 * i }));
    SND(tMagnets + 0.05, 'pop', -12, { pitch: 1.1 });
    cutWhoosh(T.push);
    SND(tCurrent, 'slide', -19, { dur: 0.4 });
    SND(tPushW - 0.05, 'slide', -14, { dur: tAll + 0.15 - tPushW });
    SND(tAll + 0.15, 'click', -10, { pitch: 1.1 });
    SND(tAll + 0.3, 'ding', -14);
    cutWhoosh(T.spring);
    SND(tBack + 0.05, 'tick', -14, { pitch: 0.95 });
    SND(tMore, 'slide', -15, { dur: tSlide + 0.1 - tMore });
    SND(tSlide + 0.15, 'click', -12, { pitch: 1.2 });
    SND(T.payoff - 0.05, 'slide', -18, { dur: tTiny + 0.1 - T.payoff });
    SND(tFocus + 0.32, 'ding', -11);
    cutWhoosh(T.twist);
    // the drop to the lower stop when the power goes, and every bounce of the rattle (found from the same function)
    { let prev = slide(tOff - 0.05), falling = true, n = 0; for (let t = tOff - 0.05; t < T.end - 0.4; t += 1 / 240) { const y = slide(t); if (falling && y > prev + 1e-6 && prev < 0.02) { if (t < tShake) { SND(t, n ? 'tick' : 'clunk', n ? -16 : -12, n ? { pitch: 1.3 } : {}); n++; } else SND(t, 'tick', -12 - 6 * (1 - rattleAmp(t) / 0.1), { pitch: 1.6 }); falling = false; } if (!falling && y < prev - 1e-6) falling = true; prev = y; } }
    cutWhoosh(T.loop);
    SND(T.end - 0.4, 'slide', -19, { dur: 0.4 });

    return { update, sounds };
  },
};
