// Episode 005 — the snap-action switch under a mouse button.
// Two "sets" share the stage and are cut between with a whip-pan:
//   mouse  — the whole mouse, shell turning to glass: the left button, its nub, the switch under it, the board
//   switch — close-up of the microswitch, sliced lengthwise (back half solid, front half glass): plunger, the
//            leaf (two flat arms), the curved strip in its middle, the top and bottom contacts
// One mechanical state drives both sets: the plunger depth d(t). Whether the leaf is up or down is not
// keyed by hand: it is computed from the geometry (an over-centre toggle), so the snap happens where the
// plunger point P crosses the line from the strip's fulcrum F to the leaf end E, and the release snap
// happens higher up than the press snap, as in a real switch.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, kf, window01, ease } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ mechanism (switch units)
    const A = [-1.3, 0.05];                 // the leaf's fixed end (riveted to the common terminal)
    const PX = -0.3, PY0 = 0.05;            // where the plunger presses the leaf
    const F = [0.1, -0.05];                 // the curved strip's fulcrum (a notch in the support post)
    const E_TOP = 0.13, E_BOT = -0.15;      // leaf end (centre line) resting on the top / bottom contact
    const L2 = Math.hypot(1.35, E_TOP - PY0);
    const D_MAX = 0.24;                     // full plunger travel
    const S_STRIP = 1.04;                   // the strip's own length: longer than the gap, so it is squeezed and bows
    const RIV = 0.0575;                     // moving contact: half height
    const ex = (py, ey) => Math.sqrt(L2 * L2 - (ey - py) ** 2);
    /** > 0: the squeezed strip turns the leaf end up; < 0: down (torque about P of a push along F->E). */
    const side = (d, ey) => { const py = PY0 - d; return ex(py, ey) * (py - F[1]) - (ey - py) * (PX - F[0]); };
    const bis = (f, a, b) => { for (let i = 0; i < 60; i++) { const m = (a + b) / 2; if (f(a) * f(m) <= 0) b = m; else a = m; } return (a + b) / 2; };
    const D1 = bis((d) => side(d, E_TOP), 0, D_MAX);   // press: snaps down here
    const D2 = bis((d) => side(d, E_BOT), 0, D_MAX);   // release: snaps back up here (higher)

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      inside: cue('switch:inside') - 0.08, click: cue('click') - 0.08, release: cue('release') - 0.08,
      loop: cue('loop') - 0.08, end: duration,
    };
    const tH1 = cue('hook:once') + 0.1, tH2 = cue('hook:twice') + 0.12;
    const tS = cue('snap:snaps') + 0.1, tR = cue('release:up') + 0.06, tF = cue('slow:flash') + 0.1;
    const tL = cue('loop:every') + 0.3;
    const tPress0 = cue('press:the#2') - 0.08, tPress1 = cue('press.end') + 0.1;
    const tSlow0 = cue('slow:press') + 0.05;
    const dKeys = [
      [0, 0], [tH1, D1, 'inQuad'], [tH1 + 0.14, D_MAX, 'outCubic'],
      [tH2 - 0.3, D_MAX], [tH2, D2, 'inOutSine'], [tH2 + 0.16, 0, 'outCubic'],
      [tPress0, 0], [tPress1, D1 - 0.03, 'inOutSine'], [tS, D1, 'linear'], [tS + 0.14, D_MAX, 'outCubic'],
      [cue('release:go') - 0.02, D_MAX], [tR, D2, 'inOutSine'], [tR + 0.2, 0, 'outCubic'],
      [tSlow0, 0], [tF, D1, 'linear'], [tF + 0.14, D_MAX, 'outCubic'],
      [tL - 0.3, D_MAX], [tL, D2, 'inOutSine'], [tL + 0.18, 0, 'outCubic'],
      [T.end, 0],
    ];
    const dAt = (t) => kf(t, dKeys);
    // the snaps, found by scanning the same function that moves the plunger
    const flips = [];
    { let down = false;
      for (let i = 0; i * 0.002 <= T.end; i++) {
        const t = i * 0.002, d = dAt(t);
        if (!down && side(d, E_TOP) < 0) { down = true; flips.push({ t, down }); }
        else if (down && side(d, E_BOT) > 0) { down = false; flips.push({ t, down }); }
      } }
    const SNAP = 0.1;
    function leafEndY(t) {
      let y = E_TOP;
      for (const f of flips) {
        if (f.t > t) break;
        const from = f.down ? E_TOP : E_BOT, to = f.down ? E_BOT : E_TOP;
        y = lerp(from, to, ease.bounce(clamp((t - f.t) / SNAP)));
      }
      return y;
    }
    const isDown = (t) => { let s = false; for (const f of flips) { if (f.t > t) break; s = f.down; } return s; };
    /** Leaf geometry at time t: plunger point P, leaf end E. */
    function leafAt(t) {
      const py = PY0 - dAt(t), ey = leafEndY(t);
      return { P: [PX, py], E: [PX + ex(py, ey), ey] };
    }

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    /** A thin strip swept along a 2D path in the XY plane (n points), width w along Z centred on zc. */
    function makeRibbon(n, zc, w, th, material) {
      const pos = new Float32Array(n * 4 * 3);
      const idx = [];
      for (let i = 0; i < n - 1; i++) {
        const a = i * 4, b = (i + 1) * 4;
        for (let k = 0; k < 4; k++) { const k2 = (k + 1) % 4; idx.push(a + k, b + k, b + k2, a + k, b + k2, a + k2); }
      }
      const l = (n - 1) * 4;
      idx.push(0, 2, 1, 0, 3, 2, l, l + 1, l + 2, l, l + 2, l + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setIndex(idx);
      material.side = THREE.DoubleSide;
      const m = P.mesh(g, material);
      m.setPath = (pts) => {
        for (let i = 0; i < n; i++) {
          const p = pts[i], q = pts[Math.min(i + 1, n - 1)], o = pts[Math.max(i - 1, 0)];
          let tx = q[0] - o[0], ty = q[1] - o[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
          const nx = (-ty * th) / 2, ny = (tx * th) / 2;
          pos.set([p[0] + nx, p[1] + ny, zc + w / 2, p[0] + nx, p[1] + ny, zc - w / 2, p[0] - nx, p[1] - ny, zc - w / 2, p[0] - nx, p[1] - ny, zc + w / 2], i * 12);
        }
        g.attributes.position.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
      };
      return m;
    }
    const N1 = 28, N2 = 14, NARM = 1 + N1 + N2;
    function armPath(Pp, Ep) {
      const ux = Ep[0] - Pp[0], uy = Ep[1] - Pp[1], L = Math.hypot(ux, uy);
      const c1 = [A[0] + 0.4, A[1]], c2 = [Pp[0] - (0.4 * ux) / L, Pp[1] - (0.4 * uy) / L];
      const pts = [[A[0] - 0.12, A[1]]];
      for (let i = 0; i < N1; i++) {
        const u = i / (N1 - 1), v = 1 - u;
        pts.push([v * v * v * A[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * Pp[0], v * v * v * A[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * Pp[1]]);
      }
      for (let i = 1; i <= N2; i++) { const u = i / N2; pts.push([lerp(Pp[0], Ep[0], u), lerp(Pp[1], Ep[1], u)]); }
      return pts;
    }
    const NS = 30;
    function stripPath(Ep) {
      const fx = F[0] - 0.02, fy = F[1];
      const dx = Ep[0] - fx, dy = Ep[1] - fy, c = Math.hypot(dx, dy);
      const h = Math.sqrt(Math.max(0, (3 * c * (S_STRIP - c)) / 8));
      const nx = dy / c, ny = -dx / c;                      // the normal on the lower side
      const cx = (fx + Ep[0]) / 2 + 2 * h * nx, cy = (fy + Ep[1]) / 2 + 2 * h * ny;
      const pts = [];
      for (let i = 0; i < NS; i++) { const u = i / (NS - 1), v = 1 - u; pts.push([v * v * fx + 2 * v * u * cx + u * u * Ep[0], v * v * fy + 2 * v * u * cy + u * u * Ep[1]]); }
      return pts;
    }

    // ------------------------------------------------------------------ materials
    const HOUSING = '#2b303b', HOUSING_CUT = '#7a8396', TERM = C.copper;
    const housingMat = () => mat.plastic(HOUSING, 0.5);
    const plungerMat = () => mat.signal(C.hot, 0.16);

    // =================================================================== SWITCH SET (switch units)
    const sw = new THREE.Group(); scene.add(sw);
    const SW = {};
    {
      const hm = housingMat();
      sw.add(boxAt(-1.65, -0.75, -0.6, 1.65, 0.6, -0.48, hm, 0.05));                  // back wall
      const walls = [[-1.65, 0.45, -0.47, 0.6], [-0.13, 0.45, 1.65, 0.6], [-1.65, -0.75, 1.65, -0.6], [-1.65, -0.6, -1.5, 0.45], [1.5, -0.6, 1.65, 0.45]];
      walls.forEach(([x0, y0, x1, y1]) => sw.add(boxAt(x0, y0, -0.6, x1, y1, 0, hm, 0.01)));
      sw.add(P.cutFace(walls, mat.cut(HOUSING_CUT), 0.002));
      const glass = boxAt(-1.65, -0.75, 0, 1.65, 0.6, 0.6, mat.ghost(C.ghost, 0.03, 0.4), 0.05); noShadow(glass); sw.add(glass);
      // terminals and contacts
      const tm = mat.metal(TERM, 0.35), st = mat.steel();
      sw.add(boxAt(-1.38, -1.08, -0.2, -1.25, A[1] - 0.0125, 0.2, tm));                  // common terminal
      sw.add(boxAt(0.04, -0.6, -0.06, 0.16, F[1] - 0.02, 0.06, tm));                    // the strip's support post
      sw.add(boxAt(1.0, -1.08, -0.12, 1.1, -0.25, 0.12, tm));                          // bottom contact's terminal
      SW.noRivet = P.cylinder(0.075, -0.2075 + 0.25, st); SW.noRivet.position.set(1.05, (-0.25 - 0.2075) / 2, 0); sw.add(SW.noRivet);
      sw.add(boxAt(1.33, -1.08, -0.12, 1.43, 0.34, 0.12, tm));                            // top contact's terminal
      sw.add(boxAt(0.92, 0.27, -0.12, 1.43, 0.34, 0.12, tm));
      SW.ncRivet = P.cylinder(0.075, 0.26 - (E_TOP + RIV), st); SW.ncRivet.position.set(1.05, (0.26 + E_TOP + RIV) / 2, 0); sw.add(SW.ncRivet);
      // the leaf: two flat arms, a cross bar and contact at the free end, the curved strip between the arms
      SW.leafMat = mat.signal(C.cold, 0.15);
      SW.arms = [makeRibbon(NARM, 0.14, 0.1, 0.026, SW.leafMat), makeRibbon(NARM, -0.14, 0.1, 0.026, SW.leafMat)];
      SW.arms.forEach((m) => sw.add(m));
      sw.add(boxAt(A[0] - 0.12, A[1] - 0.013, -0.19, A[0] + 0.1, A[1] + 0.013, 0.19, SW.leafMat, 0.006));
      SW.bar = P.box(0.16, 0.026, 0.38, SW.leafMat, 0.006); sw.add(SW.bar);
      SW.rivet = P.cylinder(0.068, 2 * RIV, mat.steel()); sw.add(SW.rivet);
      SW.stripMat = mat.signal(C.air, 0.15);
      SW.strip = makeRibbon(NS, 0, 0.1, 0.022, SW.stripMat); sw.add(SW.strip);
      // plunger (rests on the leaf at P)
      SW.plMat = plungerMat();
      SW.plunger = new THREE.Group(); sw.add(SW.plunger);
      SW.plunger.add(boxAt(-0.25, 0, -0.2, 0.25, 0.1, 0.2, SW.plMat, 0.02));
      SW.plunger.add(boxAt(-0.15, 0.06, -0.15, 0.15, 0.79, 0.15, SW.plMat, 0.04));
      // annotations
      const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
      SW.pressMat = mat.emissive(C.accent, 2.0); SW.pressMat.transparent = true;
      SW.press = P.arrow(SW.pressMat, { shaft: 0.035, head: 0.09, headLength: 0.18 }); SW.press.renderOrder = 12; sw.add(SW.press);
      SW.pushMat = mat.emissive(C.air, 2.0); SW.pushMat.transparent = true;
      SW.pushA = P.arrow(SW.pushMat, { shaft: 0.022, head: 0.055, headLength: 0.11 }); SW.pushA.renderOrder = 12; sw.add(SW.pushA);
      SW.pushB = P.arrow(SW.pushMat, { shaft: 0.022, head: 0.055, headLength: 0.11 }); SW.pushB.renderOrder = 12; sw.add(SW.pushB);
      SW.upMat = mat.emissive(C.air, 2.0); SW.upMat.transparent = true;
      SW.up = P.arrow(SW.upMat, { shaft: 0.026, head: 0.065, headLength: 0.13 }); SW.up.renderOrder = 12; sw.add(SW.up);
      const ring = (r, m) => { const g = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 10, 64), m); g.rotation.x = Math.PI / 2; g.renderOrder = 10; sw.add(g); return g; };
      SW.ncRingMat = glowMat(C.accent, 2.1); SW.ncRing = ring(0.13, SW.ncRingMat); SW.ncRing.position.set(1.05, E_TOP + RIV + 0.01, 0);
      SW.noRingMat = glowMat(C.go, 2.3); SW.noRing = ring(0.13, SW.noRingMat); SW.noRing.position.set(1.05, E_BOT - RIV - 0.01, 0);
      // the tipping line: from the leaf end through the strip's fulcrum, on past the plunger point
      SW.lineMat = glowMat(C.accent, 2.0);
      SW.line = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 1, 10), SW.lineMat); SW.line.renderOrder = 11; sw.add(SW.line);
      SW.dotMat = glowMat(C.accent, 2.2);
      SW.lineAnchor = new THREE.Vector3(PX - 0.32, 0.1, 0);
      SW.dot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), SW.dotMat); SW.dot.renderOrder = 12; sw.add(SW.dot);
    }
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], (b[2] || 0) - (a[2] || 0));
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, ((a[2] || 0) + (b[2] || 0)) / 2);
      mesh.scale.set(1, dir.length(), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }

    // =================================================================== MOUSE SET (mouse units; base at y = 0)
    const ms = new THREE.Group(); scene.add(ms);
    const MS = {};
    const SM = 0.16;                                    // switch units -> mouse units
    const SW_POS = [-0.85 - PX * SM, 0.165 + 0.75 * SM, 0.36];
    const HINGE = [-0.2, 0.79, 0];
    const NUB_X = -0.85;
    const tiltAt = (d) => (d * SM) / (HINGE[0] - NUB_X);
    {
      const domeGeo = new THREE.SphereGeometry(1, 96, 48, 0, Math.PI * 2, 0, Math.PI / 2);
      domeGeo.scale(1.3, 0.9, 0.8);
      MS.solidMat = mat.plastic('#353b48', 0.42, { transparent: true });
      MS.solid = P.mesh(domeGeo, MS.solidMat); ms.add(MS.solid);
      const body = new THREE.Mesh(domeGeo, mat.ghost(C.ghost, 0.035, 0.45)); noShadow(body);
      body.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0.2), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0.03)];
      body.material.clipIntersection = true; ms.add(body);
      MS.btn = new THREE.Group(); MS.btn.position.set(...HINGE); ms.add(MS.btn);
      const btn = new THREE.Mesh(domeGeo, mat.ghost(C.ghost, 0.05, 0.55)); noShadow(btn);
      btn.material.clippingPlanes = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), -0.21), new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.04)];
      btn.position.set(-HINGE[0], -HINGE[1], -HINGE[2]); MS.btn.add(btn);
      const nub = P.cylinder(0.045, 0.12, mat.plastic('#9aa3b2', 0.5)); nub.position.set(NUB_X - HINGE[0], 0.421 + 0.06 - HINGE[1], 0.36); MS.btn.add(nub);
      // base, board, wheel, chip
      const base = new THREE.Mesh(new THREE.CircleGeometry(1, 96), mat.plastic('#1c2029', 0.6)); base.rotation.x = -Math.PI / 2; base.scale.set(1.28, 0.78, 1); base.position.y = 0.01; base.receiveShadow = true; ms.add(base);
      ms.add(boxAt(-1.0, 0.115, -0.58, 0.95, 0.165, 0.58, mat.plastic('#243048', 0.55), 0.03));
      const wheel = P.cylinder(0.2, 0.12, mat.rubber()); wheel.rotation.x = Math.PI / 2; wheel.position.set(-0.72, 0.44, 0); ms.add(wheel);
      ms.add(boxAt(0.15, 0.165, -0.15, 0.45, 0.215, 0.15, mat.plastic('#14171d', 0.4), 0.01));
      const traceCurve = new THREE.CatmullRomCurve3([[-0.84, 0.172, 0.36], [-0.5, 0.172, 0.36], [-0.2, 0.172, 0.2], [0.05, 0.172, 0.05], [0.15, 0.19, 0.0]].map((p) => new THREE.Vector3(...p)));
      ms.add(P.mesh(new THREE.TubeGeometry(traceCurve, 60, 0.012, 8, false), mat.metal(C.copper, 0.4)));
      MS.flow = P.flow(traceCurve, { count: 16, size: 0.022, color: C.go, intensity: 2.3 }); MS.flow.renderOrder = 12; ms.add(MS.flow);
      MS.chipRingMat = mat.glow(); MS.chipRingMat.color.copy(col(C.go).multiplyScalar(2.2)); MS.chipRingMat.opacity = 0;
      MS.chipRing = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.012, 10, 64), MS.chipRingMat); MS.chipRing.rotation.x = Math.PI / 2; MS.chipRing.position.set(0.3, 0.2, 0); MS.chipRing.renderOrder = 10; ms.add(MS.chipRing);
      // the two switches (same part, small)
      const makeSmall = (withPlunger) => {
        const g = new THREE.Group(); g.position.set(...SW_POS); g.scale.setScalar(SM);
        g.add(boxAt(-1.65, -0.75, -0.6, 1.65, 0.6, 0.6, housingMat(), 0.08));
        const tm = mat.metal(TERM, 0.35);
        [-1.31, 1.05, 1.37].forEach((x) => g.add(boxAt(x - 0.08, -1.2, -0.12, x + 0.08, -0.74, 0.12, tm)));
        const pl = new THREE.Group(); pl.add(boxAt(-0.15, 0.4, -0.15, 0.15, 0.85, 0.15, plungerMat(), 0.04)); g.add(pl);
        ms.add(g);
        return { g, pl };
      };
      MS.left = makeSmall(); MS.right = makeSmall(); MS.right.g.position.z = -0.36;
      MS.ringMat = mat.glow(); MS.ringMat.opacity = 0;
      MS.ring = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.012, 10, 64), MS.ringMat); MS.ring.rotation.x = Math.PI / 2; MS.ring.scale.set(1, 0.62, 1);
      MS.ring.position.set(SW_POS[0], 0.3, 0.36); MS.ring.renderOrder = 10; ms.add(MS.ring);
      MS.thumbMat = mat.emissive(C.accent, 2.0); MS.thumbMat.transparent = true;
      MS.thumb = P.arrow(MS.thumbMat, { shaft: 0.03, head: 0.08, headLength: 0.16 }); MS.thumb.renderOrder = 12; ms.add(MS.thumb);
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT MAKES'], ['THE ', ['SNAP?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });
    overlay.label({ text: 'Switch', color: C.accent, anchor: () => new THREE.Vector3(SW_POS[0] + 0.12, SW_POS[1] + 0.06, SW_POS[2] + 0.1), at: [300, 1060], from: cue('switch:switch') - 0.1, to: T.inside - 0.12 });
    overlay.label({ text: 'Leaf', color: C.cold, anchor: () => { const { P: Pp } = leafAt(cue('switch:leaf')); return new THREE.Vector3(-0.8, (A[1] + Pp[1]) / 2 + 0.015, 0.14); }, at: [250, 1070], from: cue('switch:leaf') - 0.1, to: cue('curve:holding') });
    overlay.label({ text: 'Curved strip', color: C.air, anchor: () => new THREE.Vector3(0.55, -0.15, 0.0), at: [620, 1090], from: cue('curve:curved') - 0.1, to: cue('press') - 0.2 });
    overlay.label({ text: 'Plunger', color: C.hot, anchor: () => SW.plunger.localToWorld(new THREE.Vector3(0.15, 0.6, 0.15)), at: [720, 420], from: cue('press:plunger') - 0.1, to: cue('snap') - 0.1 });
    overlay.label({ text: 'Tipping point', color: C.accent, anchor: () => SW.lineAnchor.clone(), at: [270, 420], from: cue('snap:tipping') - 0.1, to: T.click - 0.12 });

    // ------------------------------------------------------------------ camera
    const M0 = { center: [-0.22, 0.36, 0], width: 3.0, az: -40, el: 28 };
    const SWW = { center: [0, -0.05, 0], width: 4.0, az: 8, el: 9 };
    const shots = [
      [0, M0],
      [cue('switch') - 0.2, { center: [-0.28, 0.34, 0.05], width: 2.85, az: -35, el: 28 }, 'linear'],
      [cue('switch:switch') + 0.1, { center: [-0.72, 0.3, 0.3], width: 1.85, az: -28, el: 30 }, 'inOut'],
      ...whipOut(T.inside, { center: [-0.74, 0.3, 0.32], width: 1.75, az: -24, el: 30 }, 40),
      ...whipIn(T.inside, SWW, -45),
      [cue('switch:leaf') + 0.4, { center: [-0.1, -0.05, 0], width: 3.75, az: 14, el: 9 }, 'inOut'],
      [cue('curve:curved') + 0.2, { center: [0.35, -0.08, 0], width: 3.3, az: 22, el: 11 }, 'inOut'],
      [cue('curve:contact'), { center: [0.4, -0.02, 0], width: 3.2, az: 28, el: 10 }, 'linear'],
      [cue('press') + 0.6, { center: [-0.05, 0.12, 0], width: 3.8, az: 6, el: 9 }, 'inOut'],
      [cue('press.end'), { center: [0, 0.08, 0], width: 3.7, az: -2, el: 9 }, 'linear'],
      [cue('snap:tipping'), { center: [0.05, 0.0, 0], width: 3.4, az: -10, el: 8 }, 'inOut'],
      ...whipOut(T.click, { center: [0.08, 0.0, 0], width: 3.3, az: -14, el: 8 }, -40),
      ...whipIn(T.click, { center: [-0.45, 0.28, 0.2], width: 2.4, az: -50, el: 36 }, 45),
      ...whipOut(T.release, { center: [-0.4, 0.28, 0.18], width: 2.3, az: -45, el: 36 }, 40),
      ...whipIn(T.release, { center: [0.1, 0.0, 0], width: 3.4, az: 18, el: 9 }, -45),
      [cue('release.end'), { center: [0.15, 0.0, 0], width: 3.2, az: 26, el: 10 }, 'linear'],
      [cue('slow') + 0.7, { center: [-0.05, 0.06, 0], width: 3.6, az: -12, el: 10 }, 'inOut'],
      [cue('slow:flash'), { center: [0, 0.03, 0], width: 3.4, az: -16, el: 9 }, 'linear'],
      ...whipOut(T.loop, { center: [0, 0.03, 0], width: 3.35, az: -18, el: 9 }, -40),
      ...whipIn(T.loop, { center: [-0.25, 0.35, 0], width: 3.3, az: -30, el: 27 }, 45),
      [T.end, M0, 'inOut'],
    ];
    assertShotOrder(shots);
    const inMouse = (t) => t < T.inside || (t >= T.click && t < T.release) || t >= T.loop;

    // ------------------------------------------------------------------ per-frame
    const ACC = col(C.accent).multiplyScalar(2.1), GREEN = col(C.go).multiplyScalar(2.3);
    const downFlips = flips.filter((f) => f.down).map((f) => f.t), upFlips = flips.filter((f) => !f.down).map((f) => f.t);
    const flash = (t, list, w = 0.45) => list.reduce((m, x) => Math.max(m, pulse(t, x + w * 0.4, w)), 0);

    function update(t) {
      const mouseOn = inMouse(t);
      ms.visible = mouseOn; sw.visible = !mouseOn;
      const d = dAt(t);

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tS, 0.03) + shake(t, tF, 0.03) + 0.5 * shake(t, tR, 0.02);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (mouseOn) {
        stage.floor.visible = true; stage.floor.position.y = 0;
        stage.aimKey([-0.2, 0.3, 0], 1.9, [3.0, 7.5, 6]);
        // the glass move
        const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
        setOpacity(MS.solidMat, solid); MS.solid.visible = solid > 0.004; MS.solidMat.depthWrite = false;
        MS.btn.rotation.z = tiltAt(d);
        MS.left.pl.position.y = -d;
        // the switch ring: yellow on "switch" and on each click, green while the circuit is shown closing
        const clickFlash = flash(t, [...downFlips, ...upFlips], 0.5);
        const held = window01(t, cue('switch:switch') - 0.1, T.inside, 0.15, 0.1);
        const green = window01(t, T.click + 0.05, T.release + 0.05, 0.12, 0.1);
        let ra = Math.max(held, clickFlash * 0.95);
        if (green > 0.01) { MS.ringMat.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, cue('click') + 0.15, 0.4)); ra = Math.max(ra, green); }
        else MS.ringMat.color.copy(ACC).multiplyScalar(1 + 0.5 * clickFlash);
        MS.ringMat.opacity = ra; MS.ring.visible = ra > 0.01;
        // the circuit closes: green beads run from the switch to the chip
        const fa = ramp(t, cue('click:circuit') - 0.15, cue('click:closes') + 0.25) * (1 - ramp(t, T.release - 0.2, T.release));
        MS.flow.update(t, { speed: 0.7, amount: fa });
        const ca = window01(t, cue('click:closes') + 0.15, T.release + 0.05, 0.15, 0.1);
        MS.chipRingMat.opacity = ca; MS.chipRing.visible = ca > 0.01;
        MS.chipRingMat.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, cue('click:closes') + 0.3, 0.4));
        // the finger's press on the button
        let ta = Math.max(window01(t, -1, tH2 + 0.4, 0.01, 0.3), window01(t, T.click - 0.1, T.release + 0.1, 0.01, 0.1), window01(t, T.loop - 0.1, tL + 0.35, 0.01, 0.3));
        let gap = 0.03 + 0.25 * ramp(t, tH2 - 0.05, tH2 + 0.4, 'outCubic') * (t < tH2 + 1 ? 1 : 0) + 0.25 * ramp(t, tL - 0.05, tL + 0.4, 'outCubic') * (t > T.loop ? 1 : 0);
        { const w = ramp(t, T.end - 0.6, T.end - 0.2); if (w > ta) { ta = w; gap = lerp(0.3, 0.03, ramp(t, T.end - 0.6, T.end, 'inOut')); } }
        const tipY = 0.55 - (HINGE[0] - NUB_X) * tiltAt(d);
        MS.thumb.setFromTo([NUB_X, tipY + gap + 0.5, 0.36], [NUB_X, tipY + gap, 0.36], 1);
        MS.thumbMat.opacity = ta; MS.thumb.visible = ta > 0.01;
      } else {
        stage.floor.visible = true; stage.floor.position.y = -1.12;
        stage.aimKey([0, -0.1, 0], 2.4, [3.2, 7.5, 7]);
        const { P: Pp, E: Ep } = leafAt(t);
        const arm = armPath(Pp, Ep);
        SW.arms.forEach((m) => m.setPath(arm));
        SW.strip.setPath(stripPath(Ep));
        const ang = Math.atan2(Ep[1] - Pp[1], Ep[0] - Pp[0]);
        SW.bar.position.set(Ep[0] + 0.02, Ep[1], 0); SW.bar.rotation.z = ang;
        SW.rivet.position.set(Ep[0], Ep[1], 0); SW.rivet.rotation.z = ang;
        SW.plunger.position.set(PX, Pp[1] + 0.013, 0);
        // glows
        const tension = 0.55 * ramp(t, cue('press:slowly'), tS, 'inOut') * (1 - ramp(t, tS, tS + 0.3)) + 0.4 * ramp(t, tSlow0 + 1.2, tF, 'inOut') * (1 - ramp(t, tF, tF + 0.3));
        SW.leafMat.emissiveIntensity = 0.15 + 0.9 * pulse(t, cue('switch:leaf') + 0.12, 0.5) + 0.6 * pulse(t, cue('curve:leaf') + 0.12, 0.45) + 0.7 * pulse(t, cue('press:leaf') + 0.1, 0.45) + tension + 0.7 * pulse(t, cue('snap:leaf') + 0.12, 0.45);
        SW.stripMat.emissiveIntensity = 0.15 + 1.0 * pulse(t, cue('curve:curved') + 0.15, 0.55) + 0.5 * window01(t, cue('curve:squeezed') - 0.05, cue('curve:holding'), 0.2, 0.3);
        SW.plMat.emissiveIntensity = 0.16 + 0.8 * pulse(t, cue('press:plunger') + 0.12, 0.5);
        // the finger's press on the plunger
        const plTop = Pp[1] + 0.013 + 0.79;
        const pa = Math.max(window01(t, cue('press') + 0.05, cue('release:go') + 0.3, 0.25, 0.3), window01(t, cue('slow') + 0.1, T.loop + 0.1, 0.25, 0.1));
        const lift = 0.35 * ramp(t, cue('release:go') - 0.05, cue('release:go') + 0.35, 'outCubic') * (t < cue('slow') ? 1 : 0);
        const hover = 0.12 * (1 - ramp(t, cue('press:the#2') - 0.4, tPress0, 'inOut')) * (t < cue('release') ? 1 : 0) + 0.12 * (1 - ramp(t, cue('slow') + 0.1, tSlow0, 'inOut')) * (t > cue('slow') - 0.1 ? 1 : 0);
        SW.press.setFromTo([PX, plTop + 0.03 + lift + hover + 0.6, 0], [PX, plTop + 0.03 + lift + hover, 0], 1);
        SW.pressMat.opacity = pa; SW.press.visible = pa > 0.01;
        // the squeezed strip pushes outward at both ends, and holds the leaf end up
        const sq = window01(t, cue('curve:squeezed') - 0.05, cue('curve:holding') + 0.1, 0.2, 0.25);
        const fx = F[0] - 0.02, ux = Ep[0] - fx, uy = Ep[1] - F[1], uL = Math.hypot(ux, uy);
        const nx = ux / uL, ny = uy / uL, mx = (fx + Ep[0]) / 2, my = (F[1] + Ep[1]) / 2, z = 0.22;
        SW.pushA.setFromTo([mx + nx * 0.12, my + ny * 0.12 - 0.17, z], [mx + nx * 0.42, my + ny * 0.42 - 0.17, z], ramp(t, cue('curve:squeezed') - 0.05, cue('curve:squeezed') + 0.3, 'outCubic'));
        SW.pushB.setFromTo([mx - nx * 0.12, my - ny * 0.12 - 0.17, z], [mx - nx * 0.42, my - ny * 0.42 - 0.17, z], ramp(t, cue('curve:squeezed') - 0.05, cue('curve:squeezed') + 0.3, 'outCubic'));
        const ua = window01(t, cue('curve:holding') - 0.05, cue('press') - 0.1, 0.2, 0.3);
        SW.up.setFromTo([Ep[0] - 0.2, Ep[1] - 0.36, 0.3], [Ep[0] - 0.2, Ep[1] - 0.04, 0.3], ramp(t, cue('curve:holding') - 0.05, cue('curve:holding') + 0.3, 'outCubic'));
        SW.pushMat.opacity = sq; SW.pushA.visible = SW.pushB.visible = sq > 0.01;
        SW.upMat.opacity = ua; SW.up.visible = ua > 0.01;
        // contacts: yellow ring on "top contact"; green ring while the leaf touches the bottom contact
        const nca = window01(t, cue('curve:top') - 0.1, cue('press') + 0.2, 0.15, 0.3);
        SW.ncRingMat.color.copy(ACC).multiplyScalar(1 + 0.6 * pulse(t, cue('curve:top') + 0.15, 0.4) + 0.6 * flash(t, upFlips, 0.4));
        SW.ncRingMat.opacity = Math.max(nca, 0.85 * flash(t, upFlips, 0.5)); SW.ncRing.visible = SW.ncRingMat.opacity > 0.01;
        const closed = isDown(t) ? clamp((t - flips.filter((f) => f.t <= t).slice(-1)[0].t) / 0.06) : 0;
        SW.noRingMat.color.copy(GREEN).multiplyScalar(1 + 0.7 * flash(t, downFlips, 0.45));
        SW.noRingMat.opacity = closed; SW.noRing.visible = closed > 0.01;
        // the tipping line (P, F and E in one line = the tipping point)
        const la = Math.max(window01(t, cue('snap:tipping') - 0.1, T.click + 0.05, 0.25, 0.05), window01(t, T.release, cue('release.end') + 0.2, 0.2, 0.3), window01(t, cue('slow:it') - 0.15, T.loop + 0.05, 0.25, 0.05));
        const k = (PX - 0.38 - Ep[0]) / (F[0] - Ep[0]);
        const far = [Ep[0] + k * (F[0] - Ep[0]), Ep[1] + k * (F[1] - Ep[1]), 0];
        placeBar(SW.line, [Ep[0] + 0.08 * (Ep[0] - F[0]) / uL, Ep[1] + 0.08 * (Ep[1] - F[1]) / uL, 0], far);
        SW.lineMat.opacity = la; SW.line.visible = la > 0.01;
        SW.lineMat.color.copy(ACC).multiplyScalar(1 + 0.6 * flash(t, flips.map((f) => f.t), 0.4));
        const kP = (PX - Ep[0]) / (F[0] - Ep[0]);
        SW.dot.position.set(PX, Ep[1] + kP * (F[1] - Ep[1]), 0.2);
        { const kA = (PX - 0.32 - Ep[0]) / (F[0] - Ep[0]); SW.lineAnchor.set(PX - 0.32, Ep[1] + kA * (F[1] - Ep[1]), 0); }
        SW.dotMat.opacity = la; SW.dot.visible = la > 0.01;
      }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    flips.forEach((f) => {
      if (f.down) { S(f.t, 'click', -5, { pitch: 1.0 }); S(f.t + 0.012, 'tick', -12, { pitch: 1.3 }); }
      else { S(f.t, 'click', -9, { pitch: 1.25 }); }
    });
    S(cue('switch:switch') - 0.1, 'pop', -12);
    S(cue('switch') + 0.1, 'whoosh', -16, { dur: 0.7 });
    cutWhoosh(T.inside);
    S(cue('switch:leaf') - 0.1, 'pop', -12);
    S(cue('curve:curved') - 0.1, 'pop', -12);
    S(cue('curve:squeezed') + 0.1, 'slide', -17, { dur: 0.4 });
    S(cue('curve:top') + 0.3, 'tick', -12, { pitch: 1.1 });
    S(cue('press:plunger') - 0.1, 'pop', -12);
    S(tPress0 + 0.05, 'slide', -18, { dur: tPress1 - tPress0 });
    for (let i = 0; i < 7; i++) S(cue('press:building') + i * 0.12, 'tick', -16, { pitch: 0.9 + i * 0.07 });
    S(cue('snap:tipping') - 0.1, 'pop', -12);
    cutWhoosh(T.click);
    S(cue('click:closes') + 0.3, 'ding', -11, { pitch: 1.19 });
    cutWhoosh(T.release);
    S(tSlow0 + 0.1, 'slide', -18, { dur: tF - tSlow0 - 0.2 });
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
