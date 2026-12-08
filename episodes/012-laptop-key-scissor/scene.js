// Episode 012 — the scissor mechanism under a laptop key.
// One model, two "sets" cut between with a whip-pan:
//   keys — a patch of keyboard seen from above the front edge: the hero key (cap turning to glass) with its
//          neighbours; used for the hook, the part, the rubber dome and the loop
//   side — the hero key alone, seen straight from the side, so the two frames read as an X
// One mechanical state drives everything: the cap's travel d(t). The frames are not keyed by hand: for any
// cap height their ends, angle and hinge position are solved from the frame length (each frame pivots at
// one end and slides at the other), so both frames always share one angle and the cap stays level.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, kf, window01, ease } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ geometry (key units)
    const B0 = 0.025;                 // top of the membrane (the floor the mechanism stands on)
    const CAP = 1.7, CAPT = 0.16;     // keycap width/depth and thickness
    const H0 = 0.52, H1 = 0.2;        // cap underside above the membrane: at rest / fully pressed
    const D = H0 - H1;                // travel
    const L = 1.25;                   // frame length between its end rods
    const XP = -0.6;                  // x of the pivoting ends (cap pivot of frame A, base pivot of frame B)
    const ZA = 0.62, ZB = 0.5;        // half-width of the outer frame (A) and the inner frame (B)
    const CORNER = [-0.62, 0.62];     // where the finger presses (front-left corner of the cap)
    /** The frames for a cap height h: rod heights, sliding x, angle, hinge point. */
    function frameGeo(h) {
      const yb = B0 + 0.05, v = h - 0.1, yt = yb + v;
      const s = Math.sqrt(L * L - v * v), xs = XP + s;
      return { yb, yt, xs, th: Math.asin(v / L), xc: (XP + xs) / 2, yc: (yb + yt) / 2 };
    }

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      problem: cue('problem') - 0.08, frames: cue('frames') - 0.08, dome: cue('dome') - 0.08,
      release: cue('release') - 0.08, loop: cue('loop') - 0.08, end: duration,
    };
    const tHookDown = cue('hook:flat') + 0.12;
    const tTogether = cue('payoff:together') + 0.12;
    const tDomeDown = cue('dome:collapses') + 0.35;
    const tJam = cue('problem:jam') + 0.12;
    const dKeys = [
      [0, 0], [cue('hook:goes') - 0.05, 0], [tHookDown, D, 'inQuad'],
      [cue('hook.end') + 0.1, D], [cue('part') + 0.25, 0, 'outCubic'],
      [cue('part:like') - 0.05, 0], [cue('part:scissors') + 0.2, 0.7 * D, 'inOutSine'], [cue('part.end') + 0.15, 0.7 * D], [cue('part.end') + 0.5, 0, 'inOutSine'],
      [cue('hinge:push') + 0.05, 0], [cue('hinge:angle') + 0.2, 0.3 * D, 'inOutSine'], [tTogether, D, 'inQuad'],
      [cue('payoff.end') + 0.05, D], [cue('dome:rubber'), 0, 'outCubic'],
      [cue('dome:collapses') - 0.05, 0], [tDomeDown, D, 'inQuad'],
      [cue('release:go') + 0.02, D], [cue('release:up') + 0.15, 0, 'outCubic'],
      [T.end, 0],
    ];
    const dAt = (t) => kf(t, dKeys);
    // without the frames (the "what if" of the problem line): the cap tips about the dome
    const PHI = 0.36;                  // radians
    const phiAt = (t) => kf(t, [[0, 0], [cue('problem:would') - 0.05, 0], [cue('problem:tip') + 0.15, PHI * 0.7, 'inOutSine'], [tJam, PHI, 'inQuad'],
      [cue('problem.end') + 0.1, PHI], [T.frames + 0.25, 0, 'inOut'], [T.end, 0]]);
    const framesAlphaAt = (t) => 1 - window01(t, cue('problem:without') - 0.05, T.frames + 0.3, 0.3, 0.35);
    // bottom-outs, found by scanning the same function that moves the cap
    const bottoms = [];
    { let down = false;
      for (let i = 0; i * 0.002 <= T.end; i++) {
        const t = i * 0.002, d = dAt(t);
        if (!down && d > D - 0.004) { down = true; bottoms.push(t); }
        else if (down && d < D - 0.03) down = false;
      } }

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    const zRod = (r, z0, z1, material) => { const m = P.cylinder(r, z1 - z0, material, { segments: 20 }); m.rotation.x = Math.PI / 2; m.position.z = (z0 + z1) / 2; return m; };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ((a[2] || 0) + (b[2] || 0)) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; return g; };

    /** Dome profile (open, for LatheGeometry) for a dome height hd above the membrane. */
    const R0 = 0.3, RT = 0.13, HEAD = 0.09, S_SKIRT = 0.5;
    function domePts(hd) {
      const hs = Math.max(0.02, hd - HEAD);
      const ax = R0, ay = B0, bx = RT + 0.012, by = B0 + hs;
      const dx = bx - ax, dy = by - ay, c = Math.hypot(dx, dy);
      const bulge = Math.sqrt(Math.max(0, (3 * c * (S_SKIRT - c)) / 8));
      const nx = -dy / c, ny = dx / c;                 // outward (away from the axis) — flip if it points in
      const sgn = nx < 0 ? -1 : 1;
      const cx = (ax + bx) / 2 + 2 * bulge * nx * sgn, cy = (ay + by) / 2 + 2 * bulge * ny * sgn;
      const pts = [new THREE.Vector2(R0 + 0.035, B0 + 0.004)];
      for (let i = 0; i <= 16; i++) { const u = i / 16, v = 1 - u; pts.push(new THREE.Vector2(v * v * ax + 2 * v * u * cx + u * u * bx, v * v * ay + 2 * v * u * cy + u * u * by)); }
      pts.push(new THREE.Vector2(RT, B0 + hs + 0.01), new THREE.Vector2(RT, B0 + hd - 0.02), new THREE.Vector2(RT - 0.02, B0 + hd), new THREE.Vector2(0, B0 + hd));
      return pts;
    }

    // ------------------------------------------------------------------ materials
    const CAPCOL = '#2b303b';
    const baseMat = mat.darkSteel();
    const membraneMat = mat.plastic('#3a4458', 0.55);

    /** One key: cap (solid + optional glass), two scissor frames with hinge pins, clips, rubber dome. */
    function makeKey(x, z, hero) {
      const k = { root: new THREE.Group() };
      k.root.position.set(x, 0, z); scene.add(k.root);
      // base clips (fixed)
      const clipM = mat.darkSteel();
      [-1, 1].forEach((sz) => {
        k.root.add(boxAt(XP - 0.07, B0, sz * ZB + sz * 0.045 - 0.025, XP + 0.07, B0 + 0.11, sz * ZB + sz * 0.045 + 0.025, clipM, 0.01));   // pivot hook for B
        k.root.add(boxAt(0.42, B0, sz * ZA + sz * 0.05 - 0.02, 0.78, B0 + 0.03, sz * ZA + sz * 0.05 + 0.02, clipM, 0.006));                 // slide rail for A
        k.root.add(boxAt(0.42, B0 + 0.085, sz * ZA + sz * 0.05 - 0.02, 0.78, B0 + 0.11, sz * ZA + sz * 0.05 + 0.02, clipM, 0.006));         // its lip
        k.root.add(boxAt(0.42, B0, sz * ZA + sz * 0.05 - 0.02, 0.46, B0 + 0.11, sz * ZA + sz * 0.05 + 0.02, clipM, 0.006));
      });
      // cap group: origin at the centre of the cap's underside
      k.cap = new THREE.Group(); k.root.add(k.cap);
      k.capMat = mat.plastic(CAPCOL, 0.5, { transparent: true });
      k.solid = P.box(CAP, CAPT, CAP, k.capMat, 0.08); k.solid.position.y = CAPT / 2; k.cap.add(k.solid);
      if (hero) {
        k.ghost = P.box(CAP, CAPT, CAP, mat.ghost(C.ghost, 0.045, 0.55), 0.08); k.ghost.position.y = CAPT / 2; noShadow(k.ghost); k.cap.add(k.ghost);
      }
      const capClip = mat.plastic('#3a404d', 0.5);
      [-1, 1].forEach((sz) => {
        k.cap.add(boxAt(XP - 0.07, -0.1, sz * ZA + sz * 0.05 - 0.02, XP + 0.07, 0.0, sz * ZA + sz * 0.05 + 0.02, capClip, 0.008));          // pivot clip for A
        k.cap.add(boxAt(0.42, -0.1, sz * ZB + sz * 0.045 - 0.02, 0.78, -0.075, sz * ZB + sz * 0.045 + 0.02, capClip, 0.006));              // slide rail for B
        k.cap.add(boxAt(0.42, -0.03, sz * ZB + sz * 0.045 - 0.02, 0.78, 0.0, sz * ZB + sz * 0.045 + 0.02, capClip, 0.006));
      });
      // the frames: each a rigid loop (two side bars + a rod at each end), centred on its own middle
      const mkFrame = (zf, material) => {
        const g = new THREE.Group();
        [-1, 1].forEach((sz) => g.add(boxAt(-L / 2 - 0.04, -0.028, sz * zf - 0.026, L / 2 + 0.04, 0.028, sz * zf + 0.026, material, 0.014)));
        [-1, 1].forEach((sx) => { const r = zRod(0.03, -zf - 0.03, zf + 0.03, material); r.position.x = sx * L / 2; g.add(r); });
        k.root.add(g); return g;
      };
      k.matA = hero ? mat.signal(C.cold, 0.14) : mat.plastic('#596273', 0.5);
      k.matB = hero ? mat.signal(C.hot, 0.14) : mat.plastic('#4c5463', 0.5);
      k.A = mkFrame(ZA, k.matA); k.B = mkFrame(ZB, k.matB);
      k.pins = new THREE.Group(); k.root.add(k.pins);
      k.pinMat = mat.steel();
      [-1, 1].forEach((sz) => k.pins.add(zRod(0.04, sz > 0 ? ZB - 0.03 : -ZA - 0.03, sz > 0 ? ZA + 0.03 : -ZB + 0.03, k.pinMat)));
      // rubber dome + contact pad
      k.domeMat = hero ? mat.signal(C.air, 0.03) : mat.rubber('#2a2f3a');
      k.domeMat.side = THREE.DoubleSide; k.domeMat.roughness = 0.7;
      k.dome = P.mesh(new THREE.LatheGeometry(domePts(H0), 48), k.domeMat); k.root.add(k.dome);
      k.domeH = H0;
      const pad = new THREE.Mesh(new THREE.CircleGeometry(0.13, 40), mat.metal(C.copper, 0.4)); pad.rotation.x = -Math.PI / 2; pad.position.y = B0 + 0.002; k.root.add(pad);
      k.set = (h, phi = 0, drop = 0, fa = 1) => {
        k.cap.position.set(0, B0 + h - drop, 0); k.cap.rotation.z = phi;
        const f = frameGeo(h);
        k.A.position.set(f.xc, f.yc, 0); k.A.rotation.z = -f.th;
        k.B.position.set(f.xc, f.yc, 0); k.B.rotation.z = f.th;
        k.pins.position.set(f.xc, f.yc, 0);
        [k.A, k.B, k.pins].forEach((g) => (g.visible = fa > 0.01));
        setOpacity(k.matA, fa); setOpacity(k.matB, fa); setOpacity(k.pinMat, fa);
        const hd = h - drop;
        if (Math.abs(hd - k.domeH) > 1e-5) { k.dome.geometry.dispose(); k.dome.geometry = new THREE.LatheGeometry(domePts(hd), 48); k.domeH = hd; }
        return f;
      };
      k.set(H0);
      return k;
    }

    // =================================================================== the keyboard patch
    const base = boxAt(-3.0, -0.07, -3.0, 3.0, 0.0, 1.08, baseMat, 0.02); scene.add(base);
    const membrane = boxAt(-2.95, 0.0, -2.95, 2.95, B0, 1.03, membraneMat, 0.006); scene.add(membrane);
    const PITCH = 1.95;
    const others = [[-PITCH, 0], [PITCH, 0], [-PITCH, -PITCH], [0, -PITCH], [PITCH, -PITCH]].map(([x, z]) => makeKey(x, z, false));
    const K = makeKey(0, 0, true);
    // the membrane trace from the hero's contact pad to the edge, and the signal beads on it
    const traceCurve = new THREE.CatmullRomCurve3([[0, B0 + 0.006, 0.12], [0, B0 + 0.006, 0.72], [0.25, B0 + 0.006, 0.93], [1.2, B0 + 0.006, 0.97], [2.8, B0 + 0.006, 0.97]].map((p) => new THREE.Vector3(...p)));
    scene.add(P.mesh(new THREE.TubeGeometry(traceCurve, 80, 0.012, 8, false), mat.metal(C.copper, 0.4)));
    const flowBeads = P.flow(traceCurve, { count: 18, size: 0.026, color: C.go, intensity: 2.3 }); flowBeads.renderOrder = 12; scene.add(flowBeads);

    // annotations
    const pressMat = mat.emissive(C.accent, 2.0); pressMat.transparent = true;
    const press = P.arrow(pressMat, { shaft: 0.03, head: 0.08, headLength: 0.16 }); press.renderOrder = 12; scene.add(press);
    const flatMat = glowMat(C.accent, 2.0), flatBar = glowBar(flatMat, 0.016); scene.add(flatBar);
    const levelMat = glowMat(C.go, 1.8), levelBar = glowBar(levelMat, 0.016); scene.add(levelBar);
    const lineAMat = glowMat(C.cold, 2.2), lineA = glowBar(lineAMat, 0.016); scene.add(lineA);
    const lineBMat = glowMat(C.hot, 2.0), lineB = glowBar(lineBMat, 0.016); scene.add(lineB);
    const dotMat = glowMat(C.accent, 2.2);
    const dots = [0, 1, 2, 3].map(() => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.04, 16, 12), dotMat); m.renderOrder = 12; scene.add(m); return m; });
    const hingeRingMat = glowMat(C.accent, 2.1);
    const hingeRing = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.012, 10, 48), hingeRingMat); hingeRing.renderOrder = 12; scene.add(hingeRing);
    const arcMat = glowMat(C.accent, 2.0);
    const arcs = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), arcMat); m.renderOrder = 11; scene.add(m); return m; });
    let arcTh = -1;
    const jamMat = glowMat(C.stop, 2.2);
    const jamRing = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.016, 10, 48), jamMat); jamRing.renderOrder = 12; scene.add(jamRing);
    const jamCoreMat = glowMat('#ffffff', 1.4);
    const jamCore = new THREE.Mesh(new THREE.SphereGeometry(0.025, 12, 8), jamCoreMat); jamCore.renderOrder = 12; scene.add(jamCore);
    const sideMat = mat.emissive(C.go, 2.2); sideMat.transparent = true;
    const sideArrows = [0, 1].map(() => { const a = P.arrow(sideMat, { shaft: 0.025, head: 0.065, headLength: 0.13 }); a.renderOrder = 12; scene.add(a); return a; });
    const upMat = mat.emissive(C.air, 2.0); upMat.transparent = true;
    const upArrow = P.arrow(upMat, { shaft: 0.025, head: 0.065, headLength: 0.13 }); upArrow.renderOrder = 12; scene.add(upArrow);
    const domeRingMat = glowMat(C.go, 2.3);
    const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.4, 0.013, 10, 64), domeRingMat); domeRing.rotation.x = Math.PI / 2; domeRing.position.y = B0 + 0.01; domeRing.renderOrder = 10; scene.add(domeRing);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT KEEPS'], ['IT ', ['LEVEL?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });
    const capPt = (x, y, z) => () => K.cap.localToWorld(new THREE.Vector3(x, y, z));
    overlay.label({ text: 'Keycap', anchor: capPt(0.45, CAPT, 0.45), at: [780, 470], from: cue('part:cap') - 0.1, to: cue('part:like') - 0.1 });
    overlay.label({ text: 'Frames', anchor: () => new THREE.Vector3(K.A.position.x + 0.25, K.A.position.y - 0.08, ZA), at: [300, 1100], from: cue('part:frames') - 0.1, to: T.problem - 0.12 });
    overlay.label({ text: 'Hinge', anchor: () => new THREE.Vector3(K.pins.position.x, K.pins.position.y, ZA + 0.03), at: [300, 1090], from: cue('hinge:hinge') - 0.1, to: cue('payoff') - 0.1 });
    overlay.label({ text: 'Rubber dome', color: C.air, anchor: () => new THREE.Vector3(0.3, B0 + 0.12, 0.2), at: [700, 1120], from: cue('dome:rubber') - 0.1, to: T.release - 0.12 });

    // ------------------------------------------------------------------ camera
    const K0 = { center: [0, 0.28, -0.2], width: 3.8, az: -30, el: 30 };
    const S0 = { center: [0, 0.4, 0], width: 2.75, az: 0, el: 5 };
    const shots = [
      [0, K0],
      [cue('hook:flat'), { center: [0, 0.3, -0.1], width: 3.55, az: -26, el: 29 }, 'linear'],
      [cue('part:frames') + 0.1, { center: [0, 0.34, 0.15], width: 2.95, az: -24, el: 22 }, 'inOut'],
      [cue('part.end'), { center: [0, 0.36, 0.15], width: 2.85, az: -12, el: 17 }, 'inOut'],
      ...whipOut(T.problem, { center: [0, 0.36, 0.15], width: 2.8, az: -10, el: 16 }, 40),
      ...whipIn(T.problem, S0, -45),
      [cue('problem.end'), { center: [-0.1, 0.38, 0], width: 2.7, az: 7, el: 6 }, 'inOut'],
      [cue('frames:runs'), { center: [0, 0.36, 0], width: 2.6, az: 10, el: 8 }, 'inOut'],
      [cue('frames.end'), { center: [0, 0.35, 0], width: 2.55, az: 4, el: 7 }, 'linear'],
      [cue('hinge:hinge'), { center: [-0.05, 0.28, 0], width: 2.3, az: -3, el: 5 }, 'inOut'],
      [cue('hinge:same'), { center: [0, 0.26, 0], width: 2.4, az: -6, el: 5 }, 'linear'],
      [cue('payoff'), { center: [0, 0.3, 0], width: 2.75, az: -8, el: 6 }, 'inOut'],
      ...whipOut(T.dome, { center: [0, 0.3, 0], width: 2.75, az: -10, el: 6 }, -40),
      ...whipIn(T.dome, { center: [0, 0.22, 0.15], width: 2.6, az: -22, el: 46 }, 45),
      [cue('dome.end'), { center: [0.05, 0.2, 0.15], width: 2.45, az: -36, el: 44 }, 'linear'],
      ...whipOut(T.release, { center: [0.05, 0.2, 0.15], width: 2.45, az: -38, el: 44 }, 40),
      ...whipIn(T.release, { center: [0, 0.4, 0], width: 2.75, az: -4, el: 6 }, -45),
      [cue('release.end'), { center: [0, 0.38, 0], width: 2.65, az: 8, el: 7 }, 'linear'],
      ...whipOut(T.loop, { center: [0, 0.38, 0], width: 2.65, az: 9, el: 7 }, -40),
      ...whipIn(T.loop, { center: [0, 0.3, -0.1], width: 3.5, az: -20, el: 26 }, 45),
      [T.end, K0, 'inOut'],
    ];
    assertShotOrder(shots);
    const inKeys = (t) => t < T.problem || (t >= T.dome && t < T.release) || t >= T.loop;

    // ------------------------------------------------------------------ the finger's press arrow
    /** Where the arrow presses (cap-local point) and how far above it its tip is, and its opacity. */
    function pressAt(t) {
      const corner = [CORNER[0], CAPT, CORNER[1]], centre = [0, CAPT, 0];
      // hook: comes down onto the corner; lifts off as the key rises
      if (t < cue('part') + 0.4) return { p: corner, gap: 0.45 * (1 - ramp(t, 0, cue('hook:corner') + 0.1, 'outCubic')) + 0.4 * ramp(t, cue('hook.end') + 0.1, cue('part') + 0.4, 'inOut'), a: 1 - ramp(t, cue('hook.end') + 0.15, cue('part') + 0.4) };
      if (t < cue('part.end') + 0.7) return { p: corner, gap: 0.3 * (1 - ramp(t, cue('part:like') - 0.45, cue('part:like') - 0.05, 'outCubic')) + 0.3 * ramp(t, cue('part.end') + 0.15, cue('part.end') + 0.6), a: window01(t, cue('part:like') - 0.45, cue('part.end') + 0.6, 0.2, 0.3) };
      if (t < T.frames + 0.5) return { p: corner, gap: 0.3 * (1 - ramp(t, cue('problem:corner') - 0.3, cue('problem:would') - 0.05, 'outCubic')) + 0.3 * ramp(t, cue('problem.end') + 0.1, T.frames + 0.4), a: window01(t, cue('problem:corner') - 0.3, T.frames + 0.4, 0.2, 0.3) };
      if (t < cue('payoff.end') + 0.6) return { p: corner, gap: 0.3 * (1 - ramp(t, cue('hinge:push') - 0.35, cue('hinge:push') + 0.05, 'outCubic')) + 0.3 * ramp(t, cue('payoff.end') + 0.05, cue('payoff.end') + 0.5), a: window01(t, cue('hinge:push') - 0.35, cue('payoff.end') + 0.5, 0.2, 0.3) };
      if (t < T.loop) return { p: centre, gap: 0.3 * (1 - ramp(t, cue('dome:collapses') - 0.45, cue('dome:collapses') - 0.05, 'outCubic')) + 0.35 * ramp(t, cue('release:go') + 0.02, cue('release:go') + 0.45, 'outCubic'), a: window01(t, cue('dome:collapses') - 0.45, cue('release:go') + 0.55, 0.2, 0.3) };
      // loop: comes in again toward the corner, to frame 0's position
      return { p: corner, gap: 0.45 + 0.4 * (1 - ramp(t, T.end - 0.8, T.end, 'outCubic')), a: ramp(t, T.end - 0.8, T.end - 0.2) };
    }

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), ACC = col(C.accent).multiplyScalar(2.1);
    const vtmp = new THREE.Vector3();

    function update(t) {
      const keysOn = inKeys(t);
      others.forEach((k) => (k.root.visible = keysOn));
      const d = dAt(t), h = H0 - d;
      const phi = phiAt(t), drop = 0.2 * (phi / PHI);
      const fa = framesAlphaAt(t);
      const f = K.set(h, phi, drop, fa);
      K.cap.updateMatrixWorld(true);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const bump = bottoms.reduce((m, b) => m + shake(t, b, 0.012, 0.25), 0);
      const sh = shake(t, tJam, 0.03) + bump;
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = -0.075;
      if (keysOn) stage.aimKey([0, 0.2, -0.8], 3.6, [3.0, 7.5, 6]);
      else stage.aimKey([0, 0.3, 0], 2.2, [3.0, 7.5, 7]);

      // the glass move: hero cap solid at the ends, glass in between
      const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
      setOpacity(K.capMat, solid); K.solid.visible = solid > 0.004; K.capMat.depthWrite = false;

      // glows on the parts
      K.matA.emissiveIntensity = 0.14 + 0.9 * pulse(t, cue('part:frames') + 0.15, 0.55) + 0.6 * window01(t, cue('frames:one') - 0.1, cue('frames.end') + 0.2, 0.2, 0.3);
      K.matB.emissiveIntensity = 0.14 + 0.9 * pulse(t, cue('part:frames') + 0.15, 0.55) + 0.6 * window01(t, cue('frames:one') - 0.1, cue('frames.end') + 0.2, 0.2, 0.3);
      K.domeMat.emissiveIntensity = 0.03 + 0.6 * pulse(t, cue('dome:rubber') + 0.2, 0.6) + 0.5 * window01(t, cue('dome:collapses'), cue('dome.end'), 0.2, 0.3) + 0.6 * pulse(t, cue('release:lifts') + 0.1, 0.5);

      // the press arrow
      { const pa = pressAt(t);
        const tip = K.cap.localToWorld(vtmp.set(...pa.p)).clone();
        press.setFromTo([tip.x, tip.y + pa.gap + 0.55, tip.z], [tip.x, tip.y + pa.gap + 0.01, tip.z], 1);
        pressMat.opacity = pa.a; press.visible = pa.a > 0.01; }

      // hook: a yellow line along the cap's front edge as it lands flat
      { const capB = B0 + h - drop;
        const a = window01(t, cue('hook:flat') - 0.05, cue('part') + 0.1, 0.15, 0.3);
        placeBar(flatBar, [-0.9, capB + 0.005, CAP / 2 + 0.03], [0.9, capB + 0.005, CAP / 2 + 0.03]);
        flatMat.opacity = a; flatBar.visible = a > 0.01;
        flatMat.color.copy(ACC).multiplyScalar(1 + 0.5 * pulse(t, tHookDown + 0.1, 0.4));
        // payoff and release: green level line under the cap
        const la = Math.max(window01(t, cue('payoff:level') - 0.1, T.dome, 0.15, 0.05), window01(t, cue('release:still') - 0.1, T.loop, 0.15, 0.05));
        placeBar(levelBar, [-0.98, capB + 0.003, CAP / 2 + 0.03], [0.98, capB + 0.003, CAP / 2 + 0.03]);
        levelMat.opacity = la; levelBar.visible = la > 0.01;
        levelMat.color.copy(col(C.go).multiplyScalar(1.8)).multiplyScalar(1 + 0.3 * pulse(t, cue('payoff:level') + 0.2, 0.4) + 0.3 * pulse(t, cue('release:flat') + 0.2, 0.4));
        // payoff: both sides sink together — a green arrow beside each side, riding the cap down
        const sa = window01(t, cue('payoff:both') - 0.1, T.dome, 0.15, 0.05);
        const capTop = capB + CAPT;
        [-1, 1].forEach((sx, i) => sideArrows[i].setFromTo([sx * 1.0, capTop + 0.42, CAP / 2 - 0.1], [sx * 1.0, capTop + 0.02, CAP / 2 - 0.1], ramp(t, cue('payoff:both') - 0.1, cue('payoff:both') + 0.25, 'outCubic')));
        sideMat.opacity = sa; sideArrows.forEach((x) => (x.visible = x.visible && sa > 0.01));
        // release: the dome pushes the cap back up
        const ua = window01(t, cue('release:lifts') - 0.15, cue('release:still'), 0.15, 0.3);
        upArrow.setFromTo([0.55, capB - 0.42, CAP / 2 + 0.05], [0.55, capB - 0.05, CAP / 2 + 0.05], ramp(t, cue('release:lifts') - 0.15, cue('release:lifts') + 0.2, 'outCubic'));
        upMat.opacity = ua; upArrow.visible = upArrow.visible && ua > 0.01; }

      // frames line: a glowing line along each frame, from its end on the cap to its end on the base
      { const u = ramp(t, cue('frames:one') - 0.05, cue('frames:base') + 0.1, 'inOut');
        const a = window01(t, cue('frames:one') - 0.1, cue('hinge:hinge') - 0.1, 0.15, 0.3);
        const za = ZA + 0.04, zb = ZB + 0.04;
        placeBar(lineA, [XP, f.yt, za], [lerp(XP, f.xs, u), lerp(f.yt, f.yb, u), za]);
        placeBar(lineB, [f.xs, f.yt, zb], [lerp(f.xs, XP, u), lerp(f.yt, f.yb, u), zb]);
        lineAMat.opacity = a * (u > 0.01 ? 1 : 0); lineBMat.opacity = lineAMat.opacity;
        lineA.visible = lineB.visible = lineAMat.opacity > 0.01;
        const capDot = window01(t, cue('frames:cap') - 0.05, cue('hinge:hinge') - 0.1, 0.15, 0.3);
        const baseDot = window01(t, cue('frames:base') - 0.05, cue('hinge:hinge') - 0.1, 0.15, 0.3);
        dots[0].position.set(XP, f.yt, za); dots[1].position.set(f.xs, f.yt, zb);
        dots[2].position.set(f.xs, f.yb, za); dots[3].position.set(XP, f.yb, zb);
        dots[0].visible = dots[1].visible = capDot > 0.01; dots[2].visible = dots[3].visible = baseDot > 0.01;
        dotMat.opacity = Math.max(capDot, baseDot);
        dots[0].scale.setScalar(Math.max(0.01, capDot)); dots[1].scale.setScalar(Math.max(0.01, capDot));
        dots[2].scale.setScalar(Math.max(0.01, baseDot)); dots[3].scale.setScalar(Math.max(0.01, baseDot)); }

      // hinge: ring on the shared pin (part line "hinged", hinge line)
      { const a = Math.max(window01(t, cue('part:hinged') - 0.1, cue('part:scissors'), 0.15, 0.3), window01(t, cue('hinge:hinge') - 0.1, cue('payoff') - 0.1, 0.15, 0.3));
        hingeRing.position.set(f.xc, f.yc, ZA + 0.06);
        hingeRingMat.opacity = a * fa; hingeRing.visible = hingeRingMat.opacity > 0.01;
        hingeRingMat.color.copy(ACC).multiplyScalar(1 + 0.6 * pulse(t, cue('part:hinged') + 0.15, 0.4) + 0.6 * pulse(t, cue('hinge:hinge') + 0.15, 0.4)); }

      // same angle: an arc at the bottom end of each frame, sized by the one shared angle
      { const a = window01(t, cue('hinge:same') - 0.1, cue('payoff:level') - 0.1, 0.15, 0.3);
        if (Math.abs(f.th - arcTh) > 1e-5) {
          arcs[0].geometry.dispose(); arcs[0].geometry = new THREE.CircleGeometry(0.55, 24, 0, f.th);
          arcs[1].geometry.dispose(); arcs[1].geometry = new THREE.CircleGeometry(0.55, 24, Math.PI - f.th, f.th);
          arcTh = f.th;
        }
        arcs[0].position.set(XP, f.yb, ZA + 0.08); arcs[1].position.set(f.xs, f.yb, ZA + 0.08);
        arcMat.opacity = 0.6 * a; arcs.forEach((m) => (m.visible = a > 0.01));
        arcMat.color.copy(ACC).multiplyScalar(1 + 0.5 * pulse(t, cue('hinge:angle') + 0.15, 0.4)); }

      // problem: the tipped cap's low edge jams on the membrane
      { const a = window01(t, tJam - 0.02, T.frames + 0.1, 0.08, 0.25);
        const p = K.cap.localToWorld(vtmp.set(-CAP / 2, 0, CAP / 2 + 0.03));
        jamRing.position.copy(p); jamCore.position.copy(p);
        jamMat.opacity = a; jamCoreMat.opacity = a; jamRing.visible = jamCore.visible = a > 0.01;
        jamMat.color.copy(col(C.stop).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, tJam + 0.1, 0.4)))); }

      // dome: the contact closes (green ring round the dome, signal beads along the trace)
      { const closed = window01(t, tDomeDown - 0.02, cue('release:go') + 0.1, 0.06, 0.1) * (keysOn ? 1 : 0);
        domeRingMat.opacity = closed; domeRing.visible = closed > 0.01;
        domeRingMat.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, cue('dome:closes') + 0.2, 0.4));
        const fl = ramp(t, cue('dome:closes') - 0.1, cue('dome:circuit') + 0.3) * (1 - ramp(t, T.release - 0.2, T.release)) * (keysOn ? 1 : 0);
        flowBeads.update(t, { speed: 0.6, amount: fl }); }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    bottoms.forEach((b) => { S(b, 'click', -6, { pitch: 0.95 }); S(b + 0.012, 'tick', -13, { pitch: 1.2 }); });
    S(cue('part.end') + 0.05, 'tick', -14, { pitch: 1.1 });
    S(cue('part:cap') - 0.1, 'pop', -12);
    S(cue('part:frames') - 0.1, 'pop', -12);
    S(cue('part:hinged') + 0.1, 'tick', -13, { pitch: 1.3 });
    S(cue('part:like') + 0.05, 'slide', -17, { dur: 0.6 });
    cutWhoosh(T.problem);
    S(cue('problem:would'), 'slide', -16, { dur: tJam - cue('problem:would') });
    S(tJam, 'thunk', -6);
    S(tJam + 0.05, 'buzz', -12, { dur: 0.3 });
    S(T.frames - 0.1, 'slide', -17, { dur: 0.4 });
    S(cue('frames:one'), 'slide', -18, { dur: cue('frames:base') - cue('frames:one') });
    S(cue('frames:cap') + 0.15, 'tick', -13, { pitch: 1.0 });
    S(cue('frames:base') + 0.2, 'tick', -13, { pitch: 1.2 });
    S(cue('hinge:hinge') - 0.1, 'pop', -12);
    S(cue('hinge:push') + 0.1, 'slide', -18, { dur: tTogether - cue('hinge:push') - 0.2 });
    S(cue('hinge:same') + 0.05, 'tick', -13, { pitch: 1.1 });
    S(cue('hinge:angle') + 0.15, 'tick', -13, { pitch: 1.3 });
    S(cue('payoff:level') + 0.35, 'ding', -11, { pitch: 1.0 });
    cutWhoosh(T.dome);
    S(cue('dome:rubber') - 0.1, 'pop', -12);
    S(cue('dome:closes') + 0.3, 'ding', -12, { pitch: 1.19 });
    cutWhoosh(T.release);
    S(cue('release:go') + 0.1, 'slide', -17, { dur: 0.35 });
    S(cue('release:up') + 0.15, 'tick', -12, { pitch: 1.25 });
    S(cue('release:flat') + 0.3, 'ding', -14, { pitch: 1.33 });
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
