// Episode 013 — the snap action inside a wall light switch.
// Two views of one switch, cut between with whip-pans:
//   wall    — the switch seen from the room: faceplate and back box turning to glass, the rocker, the mechanism
//   section — the switch sliced through its middle (back half solid with cut faces, front half glass): the rocker
//             with its spring-loaded plunger, the metal bar rocking on its pivot, the two contacts
// One mechanical state drives both views: the rocker angle th(t). Everything else is computed from it:
//   the plunger tip rides on the bar's raised middle, so the spring is shortest when the rocker is in the middle
//   (found by intersecting the plunger's line with the bar's real profile every frame);
//   the bar tips to the side the plunger tip is on, so it flips the moment the rocker passes the middle;
//   the clicks in the sound track come from scanning the same function.
// The housing is built from boxes split at z = 0 (solid behind, glass in front), so no clipping planes are needed.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, kf, window01, ease, wobble } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ mechanism geometry (x out of the wall, y up)
    const R = [0.06, 0];                      // rocker pivot
    const F = [-1.1, 0];                      // the bar's pivot (knife edge on the common terminal)
    const TM = 13 * DEG;                      // rocker end angle (+ = ON: top pressed in)
    const PH = 9 * DEG;                       // bar end angle (+ = OFF: top end back, bottom contact open)
    const BAR_L = 0.85, BAR_T = 0.07, BUMP = 0.13, BUMP_W = 0.42, R_TIP = 0.08;
    const CY = -0.72;                         // contact height along the bar
    const face = (s) => BAR_T + BUMP * Math.max(0, 1 - (s / BUMP_W) ** 2);
    /** Plunger tip centre for rocker angle th and bar angle ph: intersect the plunger line with the bar profile. */
    function tipAt(th, ph) {
      const ux = -Math.cos(th), uy = -Math.sin(th), c = Math.cos(-ph), s = Math.sin(-ph);
      const g = (L) => {
        const qx = R[0] + L * ux - F[0], qy = R[1] + L * uy - F[1];
        const lx = qx * c - qy * s, ly = qx * s + qy * c;
        return lx - face(ly) - R_TIP;
      };
      let a = 0.4, b = 1.6;
      for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (g(m) > 0) a = m; else b = m; }
      const L = (a + b) / 2;
      return { L, x: R[0] + L * ux, y: R[1] + L * uy };
    }

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = { inside: cue('inside') - 0.08, click: cue('click') - 0.08, twist: cue('twist') - 0.08, end: duration };
    const tH = cue('hook:finger') + 0.28;                 // hook: the switch finishes the flip by itself
    const tP0 = cue('press:push') - 0.05, tP1 = cue('press.end') + 0.05;
    const tB = cue('back:back') + 0.12;
    const tM = cue('middle:middle') + 0.12;
    const tS = cue('snap:shoves') + 0.04;                // the spring takes over
    const tW0 = cue('twist:try') + 0.1, tW1 = cue('twist:halfway') + 0.15;
    const tFall = cue('twist:falls') + 0.08;
    const thKeys = [
      [0, TM], [0.3, TM], [tH, 0.003, 'inOutSine'], [tH + 0.13, -TM, 'bounce'],
      [tP0, -TM], [tP1, -0.34 * TM, 'inOutSine'], [cue('back:fights') - 0.05, -0.22 * TM, 'inOutSine'], [tB, -0.5 * TM, 'outCubic'],
      [cue('middle') + 0.1, -0.5 * TM], [tM, -0.02 * TM, 'inOutSine'], [tS, 0.002, 'linear'], [tS + 0.13, TM, 'bounce'],
      [tW0, TM], [tW1, 0.12 * TM, 'inOutSine'], [tFall, 0.1 * TM, 'linear'], [tFall + 0.16, TM, 'bounce'],
      [T.end, TM],
    ];
    const jitter = (t) => (t > tW1 && t < tFall ? 0.035 * TM * Math.sin((t - tW1) * 23) * ramp(t, tW1, tW1 + 0.2) : 0);
    const thAt = (t) => kf(t, thKeys) + jitter(t);
    // the bar flips whenever the rocker passes the middle: found by scanning the same function
    const flips = [];
    { let on = thAt(0) > 0;
      for (let i = 0; i * 0.002 <= T.end; i++) {
        const t = i * 0.002, th = thAt(t);
        if (on && th < 0) { on = false; flips.push({ t, on }); } else if (!on && th > 0) { on = true; flips.push({ t, on }); }
      } }
    const SNAP = 0.08;
    function phAt(t) {
      let ph = thAt(0) > 0 ? -PH : PH;
      for (const f of flips) {
        if (f.t > t) break;
        const from = f.on ? PH : -PH, to = f.on ? -PH : PH;
        ph = lerp(from, to, ease.bounce(clamp((t - f.t) / SNAP)));
      }
      return ph;
    }
    const isOn = (t) => { let s = thAt(0) > 0; for (const f of flips) { if (f.t > t) break; s = f.on; } return s; };
    const lastFlip = (t) => { let x = -10; for (const f of flips) { if (f.t > t) break; x = f.t; } return x; };
    // the finger: where the arrow's tip sits (rocker angle it presses at), which half, how far off
    const fingerAt = (t) => {
      if (t < T.inside) return { f: Math.max(thAt(t), t > tH - 0.02 ? 0.003 : -1), half: -1 };
      if (t < T.twist) return { f: Math.min(thAt(t), t > tS - 0.02 ? 0.002 : 1), half: 1 };
      return { f: thAt(t), half: -1 };
    };

    // ------------------------------------------------------------------ helpers and materials
    const noShadow = (o) => { o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; }); return o; };
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    const PLATE = '#e4e7ec', PLATE_CUT = '#f3f4f7', BOX = '#3a404c', BOX_CUT = '#808899';
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const emis = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };

    // housing boxes: [x0, y0, z0, x1, y1, z1, kind]
    const HB = [
      [0, 0.62, -0.8, 0.08, 1.3, 0.8, 'plate'], [0, -1.3, -0.8, 0.08, -0.62, 0.8, 'plate'],
      [0, -0.62, 0.44, 0.08, 0.62, 0.8, 'plate'], [0, -0.62, -0.8, 0.08, 0.62, -0.44, 'plate'],
      [-1.45, 0.87, -0.6, 0, 0.95, 0.6, 'box'], [-1.45, -0.95, -0.6, 0, -0.87, 0.6, 'box'],
      [-1.45, -0.87, -0.6, -1.37, 0.87, 0.6, 'box'],
      [-1.37, -0.87, 0.52, 0, 0.87, 0.6, 'box'], [-1.37, -0.87, -0.6, 0, 0.87, -0.52, 'box'],
    ];

    // =================================================================== WALL VIEW HOUSING (whole, solid -> glass)
    const wallH = new THREE.Group(); scene.add(wallH);
    const W = { solids: [] };
    {
      W.plateMat = mat.plastic(PLATE, 0.42, { transparent: true });
      W.boxMat = mat.plastic(BOX, 0.5, { transparent: true });
      const ghost = mat.ghost(C.ghost, 0.035, 0.45);
      for (const [x0, y0, z0, x1, y1, z1, k] of HB) {
        const s = boxAt(x0, y0, z0, x1, y1, z1, k === 'plate' ? W.plateMat : W.boxMat, 0.02); wallH.add(s); W.solids.push(s);
        wallH.add(noShadow(boxAt(x0, y0, z0, x1, y1, z1, ghost, 0.02)));
      }
    }

    // =================================================================== SECTION VIEW HOUSING (split at z = 0)
    const secH = new THREE.Group(); scene.add(secH);
    {
      const ghost = mat.ghost(C.ghost, 0.03, 0.4);
      const solid = { plate: mat.plastic(PLATE, 0.42), box: mat.plastic(BOX, 0.5) };
      const cut = { plate: mat.cut(PLATE_CUT), box: mat.cut(BOX_CUT) };
      for (const [x0, y0, z0, x1, y1, z1, k] of HB) {
        if (z0 < 0) secH.add(boxAt(x0, y0, z0, x1, y1, Math.min(z1, 0), solid[k], 0.006));
        if (z1 > 0) secH.add(noShadow(boxAt(x0, y0, Math.max(z0, 0), x1, y1, z1, ghost, 0.006)));
        if (z0 < 0 && z1 > 0) secH.add(P.cutFace([[x0, y0, x1, y1]], cut[k], 0.001));
      }
    }

    // =================================================================== THE MECHANISM (shared by both views)
    const M = {};
    {
      const brass = mat.brass(), st = mat.steel();
      // the common terminal: knife edge the bar rocks on, through the back wall to a wire
      scene.add(P.extrude([[-1.37, -0.14], [-1.37, 0.14], [F[0] - 0.004, 0.0]], 0.3, brass, { bevel: 0.006 }));
      // the fixed contact on its terminal strip
      scene.add(boxAt(-1.37, -0.88, -0.18, -1.35, -0.52, 0.18, brass, 0.004));
      const fc = P.axisCylinder(0.07, -1.352, -1.281, st); fc.position.y = -0.7; scene.add(fc);
      // OFF stop for the bar's top end (insulating)
      scene.add(boxAt(-1.37, 0.7, -0.2, -1.24, 0.86, 0.2, mat.plastic('#262b34', 0.6), 0.01));
      // wires out of the back
      const wire = mat.copper();
      scene.add(P.axisCylinder(0.045, -1.9, -1.45, wire)); const w2 = P.axisCylinder(0.045, -1.9, -1.45, wire); w2.position.y = -0.7; scene.add(w2);
      // rocker pivot pin
      const pin = P.cylinder(0.035, 0.9, st); pin.rotation.x = Math.PI / 2; pin.position.set(R[0], R[1], 0); scene.add(pin);

      // the bar: back face through its pivot, raised in the middle where the plunger rides
      M.barMat = mat.signal(C.cold, 0.12);
      M.bar = new THREE.Group(); M.bar.position.set(F[0], F[1], 0); scene.add(M.bar);
      const prof = [[0, -BAR_L], [0, BAR_L]];
      for (let i = 0; i <= 40; i++) { const s = BAR_L - (2 * BAR_L * i) / 40; prof.push([face(s), s]); }
      const barMesh = P.extrude(prof, 0.5, M.barMat, { bevel: 0.008 });
      barMesh.geometry = P.smoothExtrusion(barMesh.geometry);
      M.bar.add(barMesh);
      const mc = P.axisCylinder(0.07, -0.07, 0.005, st); mc.position.y = CY; M.bar.add(mc);          // moving contact

      // the rocker: paddle, pivot web, glass tube with the spring and the plunger
      M.rocker = new THREE.Group(); M.rocker.position.set(R[0], R[1], 0); scene.add(M.rocker);
      const paddle = P.extrude([[0.08, -0.6], [0.23, -0.6], [0.3, 0], [0.23, 0.6], [0.08, 0.6], [0.08, 0.12], [-0.12, 0.12], [-0.12, -0.12], [0.08, -0.12]], 0.8, mat.plastic('#f2f3f6', 0.38), { bevel: 0.015 });
      M.rocker.add(paddle);
      M.rocker.add(noShadow(P.axisCylinder(0.1, -0.72, -0.1, mat.glass('#cfe6ff', 0.2), { open: true })));
      M.springMat = mat.signal(C.hot, 0.14);
      M.spring = P.spring({ radius: 0.072, wire: 0.017, turns: 7, length: 0.5, material: M.springMat });
      M.spring.rotation.z = Math.PI / 2; M.rocker.add(M.spring);
      M.rod = P.cylinder(0.05, 1, st); M.rod.rotation.z = Math.PI / 2; M.rocker.add(M.rod);
      M.collar = P.cylinder(0.085, 0.03, st); M.collar.rotation.z = Math.PI / 2; M.rocker.add(M.collar);
      M.tip = P.sphere(R_TIP, st); M.rocker.add(M.tip);

      // annotations
      M.fingerMat = emis(C.accent);
      M.finger = P.arrow(M.fingerMat, { shaft: 0.03, head: 0.08, headLength: 0.16 }); M.finger.renderOrder = 12; scene.add(M.finger);
      M.backMat = emis(C.stop);
      M.back = P.arrow(M.backMat, { shaft: 0.028, head: 0.075, headLength: 0.15 }); M.back.renderOrder = 12; scene.add(M.back);
      M.shoveMat = emis(C.hot);
      M.shove = P.arrow(M.shoveMat, { shaft: 0.028, head: 0.075, headLength: 0.15 }); M.shove.renderOrder = 12; scene.add(M.shove);
      M.tipMat = emis(C.cold);
      M.tipA = P.arrow(M.tipMat, { shaft: 0.022, head: 0.06, headLength: 0.12 }); M.tipA.renderOrder = 12; scene.add(M.tipA);
      M.tipB = P.arrow(M.tipMat, { shaft: 0.022, head: 0.06, headLength: 0.12 }); M.tipB.renderOrder = 12; scene.add(M.tipB);
      const ring = (r, m, at) => { const g = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 10, 64), m); g.position.set(...at); g.renderOrder = 10; scene.add(g); return g; };
      M.cRingMat = glowMat(C.accent, 2.1); M.cRing = ring(0.2, M.cRingMat, [-1.17, -0.71, 0.12]);
      M.burnMat = glowMat(C.stop, 2.2); M.burn = ring(0.12, M.burnMat, [-1.3, -0.7, 0.1]);
      M.burnBar = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.035, 0.01), M.burnMat); M.burnBar.position.set(-1.3, -0.7, 0.11); M.burnBar.rotation.z = Math.PI / 4; M.burnBar.renderOrder = 11; scene.add(M.burnBar);
      M.onMat = glowMat(C.go, 2.3); M.onRing = ring(0.2, M.onMat, [-1.2, -0.7, 0.12]);
      // the spark that a slow contact would make: two zigzags that flicker
      M.sparkMat = glowMat(C.hot, 2.3);
      const zig = (seed) => {
        const pts = [];
        for (let i = 0; i <= 6; i++) { const u = i / 6; pts.push(new THREE.Vector3(lerp(-1.275, -1.07, u), -0.71 + (i % 6 ? (anim.rand(seed * 10 + i) - 0.5) * 0.09 : 0), 0.0)); }
        const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0), 40, 0.011, 6, false), M.sparkMat);
        m.renderOrder = 11; scene.add(m); return m;
      };
      M.zA = zig(1); M.zB = zig(2);
      M.tinyMat = glowMat(C.accent, 2.3);
      M.tiny = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), M.tinyMat); M.tiny.position.set(-1.28, -0.7, 0.08); M.tiny.renderOrder = 12; scene.add(M.tiny);
      // the middle: a line through both pivots, and a dot where the plunger tip is
      M.midMat = glowMat(C.accent, 2.0);
      M.mid = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 10), M.midMat); M.mid.renderOrder = 11; scene.add(M.mid);
      M.mid.rotation.z = Math.PI / 2; M.mid.scale.y = 1.85; M.mid.position.set(-0.45, 0, 0.3);
      M.dotMat = glowMat(C.accent, 2.2);
      M.dot = new THREE.Mesh(new THREE.SphereGeometry(0.032, 16, 12), M.dotMat); M.dot.renderOrder = 12; scene.add(M.dot);
      // current through the closed switch
      const path = new THREE.CatmullRomCurve3([[-1.9, -0.7, 0.27], [-1.4, -0.7, 0.27], [-1.27, -0.69, 0.27], [-1.17, -0.6, 0.27], [-1.08, -0.1, 0.27], [-1.2, 0.0, 0.27], [-1.45, 0.0, 0.27], [-1.9, 0.0, 0.27]].map((p) => new THREE.Vector3(...p)), false, 'catmullrom', 0.2);
      M.flow = P.flow(path, { count: 16, size: 0.024, color: C.go, intensity: 2.3 }); M.flow.renderOrder = 12; scene.add(M.flow);
    }
    const paddlePt = (th, half) => {           // a point on the paddle's front face, world
      const lx = 0.3 - 0.07 * (0.4 / 0.6), ly = 0.4 * half, c = Math.cos(th), s = Math.sin(th);
      return [R[0] + lx * c - ly * s, R[1] + lx * s + ly * c, 0];
    };
    function setMech(t) {
      const th = thAt(t), ph = phAt(t);
      M.rocker.rotation.z = th; M.bar.rotation.z = ph;
      const { L } = tipAt(th, ph);
      M.tip.position.set(-L, 0, 0);
      const rod0 = L - 0.42, rod1 = L - 0.05;
      M.rod.position.set(-(rod0 + rod1) / 2, 0, 0); M.rod.scale.y = rod1 - rod0;
      M.collar.position.set(-rod0, 0, 0);
      M.spring.position.set(-0.16, 0, 0); M.spring.setLength(rod0 - 0.16 - 0.015);
      M.rocker.updateMatrixWorld(true); M.bar.updateMatrixWorld(true);
      return { th, ph, L };
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT ', ['FINISHES', 'accent']], ['THE FLIP?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });
    overlay.label({ text: 'Spring', color: C.hot, anchor: () => M.spring.localToWorld(new THREE.Vector3(0.05, 0.2, 0.07)), at: [720, 440], from: cue('inside:spring') - 0.1, to: cue('spark') - 0.15 });
    overlay.label({ text: 'Metal bar', color: C.cold, anchor: () => M.bar.localToWorld(new THREE.Vector3(0.1, 0.55, 0.25)), at: [250, 430], from: cue('inside:metal') - 0.1, to: cue('spark') - 0.15 });
    overlay.label({ text: 'Contacts', color: C.accent, anchor: () => new THREE.Vector3(-1.17, -0.82, 0.12), at: [300, 1110], from: cue('spark:contacts') - 0.1, to: cue('press') - 0.15 });
    overlay.label({ text: 'Middle', color: C.accent, anchor: () => new THREE.Vector3(-0.5, 0, 0.3), at: [330, 470], from: cue('middle:middle') - 0.1, to: cue('snap:way') });

    // ------------------------------------------------------------------ camera
    const W0 = { center: [-0.45, 0, 0], width: 3.5, az: 58, el: 12 };
    const shots = [
      [0, W0],
      [cue('hook:finger'), { center: [-0.4, -0.05, 0], width: 3.2, az: 50, el: 11 }, 'inOut'],
      ...whipOut(T.inside, { center: [-0.4, -0.05, 0], width: 3.1, az: 46, el: 11 }, -40),
      ...whipIn(T.inside, { center: [-0.62, 0, 0], width: 3.4, az: 18, el: 8 }, 45),
      [cue('inside:metal'), { center: [-0.72, 0, 0], width: 3.1, az: 10, el: 7 }, 'inOut'],
      [cue('inside.end'), { center: [-0.75, -0.05, 0], width: 3.0, az: 6, el: 7 }, 'linear'],
      [cue('spark:contacts') + 0.1, { center: [-1.17, -0.55, 0], width: 1.9, az: 16, el: 9 }, 'inOut'],
      [cue('spark.end'), { center: [-1.15, -0.52, 0], width: 1.8, az: 24, el: 9 }, 'linear'],
      [cue('press') + 0.7, { center: [-0.6, 0, 0], width: 3.4, az: 10, el: 8 }, 'inOut'],
      [cue('back:fights'), { center: [-0.55, 0.03, 0], width: 3.2, az: 0, el: 8 }, 'linear'],
      [cue('middle') + 0.2, { center: [-0.55, 0, 0], width: 3.0, az: -4, el: 6 }, 'inOut'],
      [tS, { center: [-0.55, 0, 0], width: 2.95, az: -6, el: 6 }, 'linear'],
      [cue('snap:flip'), { center: [-0.5, 0, 0], width: 3.3, az: -14, el: 8 }, 'inOut'],
      [T.click + 0.1, { center: [-0.52, -0.05, 0], width: 3.25, az: -16, el: 8 }, 'linear'],
      [cue('click:instant'), { center: [-1.15, -0.5, 0], width: 2.0, az: 14, el: 9 }, 'inOut'],
      ...whipOut(T.twist, { center: [-1.13, -0.48, 0], width: 2.05, az: 22, el: 9 }, 40),
      ...whipIn(T.twist, { center: [-0.4, -0.05, 0], width: 3.1, az: 64, el: 10 }, -45),
      [tFall, { center: [-0.42, -0.02, 0], width: 3.2, az: 58, el: 11 }, 'linear'],
      [cue('loop'), { center: [-0.42, 0, 0], width: 3.3, az: 54, el: 12 }, 'linear'],
      [T.end, W0, 'inOut'],
    ];
    assertShotOrder(shots);
    const inSection = (t) => t >= T.inside && t < T.twist;

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3);
    const flipTimes = flips.map((f) => f.t);
    function update(t) {
      const sec = inSection(t);
      wallH.visible = !sec; secH.visible = sec;
      const { th, ph } = setMech(t);

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tS, 0.035) + 0.6 * shake(t, tH, 0.025) + 0.6 * shake(t, tFall, 0.025);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = -1.36;
      stage.aimKey([-0.6, 0, 0], 2.6, sec ? [3.0, 7.5, 7] : [6.5, 7.5, 3.5]);

      if (!sec) {
        // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
        const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
        setOpacity(W.plateMat, solid); setOpacity(W.boxMat, solid);
        W.plateMat.depthWrite = W.boxMat.depthWrite = false;
        W.solids.forEach((m) => { m.visible = solid > 0.004; });
      }

      // glows on the coded parts
      const squeeze = clamp((tipAt(-TM, PH).L - tipAt(th, ph).L) / (tipAt(-TM, PH).L - tipAt(0.0, PH).L));
      const tension = (t > tP0 - 0.3 && t < tS + 0.3 ? 1 : 0) * 0.6 * squeeze * (1 - ramp(t, tS, tS + 0.3));
      M.springMat.emissiveIntensity = 0.14 + 0.9 * pulse(t, cue('inside:spring') + 0.12, 0.5) + 0.7 * pulse(t, cue('press:squeezed') + 0.12, 0.5) + tension + 0.9 * pulse(t, tS + 0.1, 0.5) + 0.6 * pulse(t, cue('snap:finishes') + 0.1, 0.5);
      M.barMat.emissiveIntensity = 0.12 + 0.9 * pulse(t, cue('inside:metal') + 0.12, 0.5) + 0.5 * pulse(t, cue('inside:tip') + 0.1, 0.45) + 0.5 * pulse(t, cue('inside:way') + 0.1, 0.45);

      // the finger
      {
        const { f, half } = fingerAt(t);
        let a = 0, gap = 0;
        if (t < T.inside) {
          a = window01(t, -1, cue('hook.end') + 0.1, 0.01, 0.35);
          gap = 0.14 * (1 - ramp(t, 0.0, 0.3, 'inOut'));
        } else if (t < T.twist) {
          a = window01(t, cue('press') + 0.05, cue('snap:you') + 0.45, 0.25, 0.3);
          gap = 0.16 * (1 - ramp(t, cue('press') + 0.05, tP0, 'inOut')) + 0.3 * ramp(t, cue('snap:for') - 0.05, cue('snap:you') + 0.3, 'outCubic');
        } else if (t < cue('loop')) {
          a = window01(t, T.twist + 0.05, cue('twist:side') + 0.3, 0.2, 0.3);
          gap = 0.16 * (1 - ramp(t, T.twist + 0.05, tW0, 'inOut'));
        } else {
          a = ramp(t, cue('loop:every'), cue('loop:every') + 0.4);
          gap = lerp(0.3, 0.14, ramp(t, cue('loop:every'), T.end, 'inOut'));
        }
        const p = paddlePt(f, half);
        const dir = new THREE.Vector3(0.8, 0.32 * half, 0.3).normalize();
        const tipP = new THREE.Vector3(...p).addScaledVector(dir, 0.02 + gap);
        M.finger.setFromTo(tipP.clone().addScaledVector(dir, 0.6), tipP, 1);
        M.fingerMat.opacity = a; M.finger.visible = a > 0.01;
      }

      // the spring pushes the rocker back (before the middle) and then the other way (after it)
      {
        const top = paddlePt(th, 1);
        const ba = window01(t, cue('back:fights') - 0.05, cue('middle') + 0.15, 0.2, 0.25) * (sec ? 1 : 0);
        M.back.setFromTo([top[0] + 0.06, top[1] + 0.12, 0.3], [top[0] + 0.52, top[1] + 0.12, 0.3], ramp(t, cue('back:fights') - 0.05, cue('back:fights') + 0.3, 'outCubic'));
        M.backMat.opacity = ba; M.back.visible = ba > 0.01;
        const sa = window01(t, cue('snap:other') - 0.1, cue('snap:flip') + 0.3, 0.2, 0.3) * (sec ? 1 : 0);
        M.shove.setFromTo([top[0] + 0.5, top[1] + 0.12, 0.3], [top[0] + 0.04, top[1] + 0.12, 0.3], ramp(t, cue('snap:other') - 0.1, cue('snap:other') + 0.25, 'outCubic'));
        M.shoveMat.opacity = sa; M.shove.visible = sa > 0.01;
      }

      // the bar can tip either way: arrows at its two ends, swapping on "either way"
      {
        const ta = window01(t, cue('inside:tip') - 0.1, cue('inside.end') + 0.2, 0.15, 0.25) * (sec ? 1 : 0);
        const sw = t < cue('inside:either') + 0.05 ? 1 : -1;
        const topEnd = M.bar.localToWorld(new THREE.Vector3(0.0, 0.72, 0.3)), botEnd = M.bar.localToWorld(new THREE.Vector3(0.0, -0.45, 0.3));
        const g = sw > 0 ? ramp(t, cue('inside:tip') - 0.1, cue('inside:tip') + 0.2, 'outCubic') : ramp(t, cue('inside:either') + 0.05, cue('inside:either') + 0.3, 'outCubic');
        M.tipA.setFromTo([topEnd.x + 0.1 + 0.15 * sw, topEnd.y, 0.3], [topEnd.x + 0.1 - 0.15 * sw, topEnd.y, 0.3], g);
        M.tipB.setFromTo([botEnd.x + 0.1 - 0.15 * sw, botEnd.y, 0.3], [botEnd.x + 0.1 + 0.15 * sw, botEnd.y, 0.3], g);
        M.tipMat.opacity = ta; M.tipA.visible = M.tipB.visible = ta > 0.01 && g > 0.01;
      }

      // contacts: yellow on "contacts", a spark and a burn mark for the slow case, green once they meet
      {
        const ca = window01(t, cue('spark:contacts') - 0.1, cue('spark:spark'), 0.15, 0.25) * (sec ? 1 : 0);
        M.cRingMat.color.copy(col(C.accent).multiplyScalar(2.1 * (1 + 0.6 * pulse(t, cue('spark:contacts') + 0.15, 0.4))));
        M.cRingMat.opacity = ca; M.cRing.visible = ca > 0.01;
        const sk = window01(t, cue('spark:spark') - 0.05, cue('spark.end') + 0.15, 0.08, 0.2) * (sec ? 1 : 0);
        const flick = Math.floor(t * 24) % 2;
        M.sparkMat.opacity = sk * (0.7 + 0.3 * Math.abs(Math.sin(t * 61)));
        M.zA.visible = sk > 0.01 && flick === 0; M.zB.visible = sk > 0.01 && flick === 1;
        const bk = window01(t, cue('spark:burn') - 0.05, cue('press') + 0.05, 0.15, 0.25) * (sec ? 1 : 0);
        M.burnMat.opacity = bk; M.burn.visible = M.burnBar.visible = bk > 0.01;
        const on = t > tS && isOn(t) ? clamp((t - lastFlip(t)) / 0.06) : 0;
        const oa = on * (sec ? 1 : 0);
        M.onMat.color.copy(GREEN).multiplyScalar(1 + 0.7 * pulse(t, tS + 0.2, 0.45) + 0.7 * pulse(t, cue('click:meet') + 0.15, 0.45));
        M.onMat.opacity = oa; M.onRing.visible = oa > 0.01;
        const ty = (pulse(t, cue('click:instant') + 0.12, 0.22) + pulse(t, cue('click:tiny') + 0.1, 0.22)) * (sec ? 1 : 0);
        M.tinyMat.opacity = ty; M.tiny.visible = ty > 0.01;
        const fa = (sec && t > T.click - 0.2) ? ramp(t, cue('click:meet') - 0.15, cue('click:instant')) : 0;
        M.flow.update(t, { speed: 0.6, amount: fa });
      }

      // the middle: a line through both pivots; a dot rides with the plunger tip
      {
        const ma = Math.max(0.35 * window01(t, cue('back:middle') - 0.1, cue('middle') + 0.1, 0.2, 0.05), window01(t, cue('middle') + 0.05, cue('snap:flip'), 0.2, 0.35)) * (sec ? 1 : 0);
        M.midMat.color.copy(col(C.accent).multiplyScalar(2.0 * (1 + 0.7 * pulse(t, cue('middle:middle') + 0.12, 0.4) + 0.8 * pulse(t, tS + 0.05, 0.4))));
        M.midMat.opacity = ma; M.mid.visible = ma > 0.01;
        const tp = tipAt(th, ph);
        M.dot.position.set(tp.x, tp.y, 0.3);
        M.dotMat.opacity = ma; M.dot.visible = ma > 0.01;
      }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    flipTimes.forEach((ft) => { S(ft, 'click', -4, { pitch: 0.9 }); S(ft + 0.012, 'tick', -11, { pitch: 1.25 }); });
    S(0.32, 'slide', -19, { dur: tH - 0.4 });
    cutWhoosh(T.inside);
    S(cue('inside:spring') - 0.1, 'pop', -12);
    S(cue('inside:metal') - 0.1, 'pop', -12);
    S(cue('inside:tip') + 0.1, 'tick', -14, { pitch: 1.0 });
    S(cue('inside:either') + 0.15, 'tick', -14, { pitch: 1.12 });
    S(cue('spark:contacts') - 0.1, 'pop', -12);
    S(cue('spark:spark') + 0.02, 'buzz', -17, { pitch: 1.4 });
    S(cue('press') + 0.7, 'slide', -18, { dur: tP1 - cue('press') - 0.7 });
    for (let i = 0; i < 6; i++) S(cue('press:shorter') + i * 0.13, 'tick', -16, { pitch: 0.9 + i * 0.07 });
    S(cue('back:fights') + 0.05, 'buzz', -16, { pitch: 0.8 });
    S(tB - 0.05, 'thunk', -15, { pitch: 1.2 });
    S(cue('middle:middle') - 0.1, 'pop', -12);
    S(tS + 0.02, 'clunk', -9);
    S(cue('snap:finishes') + 0.05, 'tick', -14, { pitch: 1.3 });
    S(cue('click:meet') + 0.3, 'ding', -11, { pitch: 1.19 });
    S(cue('click:tiny') + 0.15, 'tick', -15, { pitch: 1.5 });
    cutWhoosh(T.twist);
    S(tW0, 'slide', -18, { dur: tW1 - tW0 });
    S(tFall + 0.15, 'thunk', -13);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
