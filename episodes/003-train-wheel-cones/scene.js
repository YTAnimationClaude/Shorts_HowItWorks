// Episode 003 — why train wheels are cones.
// Two "sets" share the stage and are joined by whip-pans:
//   track — one wheelset (two wheels pressed on one axle, a light frame round it) rolling down a straight
//           track into a left-hand curve. The camera rides with the wheelset. Its frame is the glass shell.
//   end   — the same wheelset seen end-on along the track and sliced through the axle: the cut faces show
//           the coned treads, the flanges and the rail heads, the classic wheel-rail cross-section.
// The outer (right) wheel is orange, the inner (left) wheel blue, in both sets.
// Geometry is computed, not faked: rolling radius = cone radius at the rail crown, the axle's lean and
// height follow from the two radii, the curve radius is the one this wheelset steers round exactly, and
// the flange touches the rail at the shift where the two profiles first meet.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, invLerp, ease, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ dimensions (scene units)
    const GH = 1.2;                 // half gauge: rail crown at x = ±GH
    const R0 = 0.72;                // rolling radius with the wheelset centred
    const GAMMA = 0.4;              // tread cone slope (drawn many times steeper than the real 1:20)
    const UT0 = -0.26, UT1 = 0.19;  // tread runs from the flange root (inside) to the outer chamfer; u > 0 = outward
    const RA = 0.1;                 // axle radius
    const XJ = 1.62;                // axle (journal) end
    const treadR = (u) => R0 - GAMMA * u;
    // Wheel cross-section (u, r): rim with coned tread and flange, web plate, hub. Closed outline.
    const PROFILE = [
      [-0.30, RA], [0.14, RA], [0.14, 0.25], [0.04, 0.25], [0.0, 0.29], [0.0, 0.46], [0.04, 0.50], [0.20, 0.50], [0.20, 0.62],
      [UT1, treadR(UT1)], [UT0, treadR(UT0)],
      [-0.285, 0.835], [-0.305, 0.87], [-0.32, 0.91], [-0.333, 0.94], [-0.35, 0.95], [-0.368, 0.94], [-0.38, 0.915],
      [-0.38, 0.54], [-0.34, 0.50], [-0.16, 0.50], [-0.12, 0.46], [-0.12, 0.29], [-0.16, 0.25], [-0.26, 0.25], [-0.30, 0.21],
    ];
    // Runs of the outline that are shaded as one smooth surface (the flange is curved; everything else is flat faces).
    const SMOOTH_RUNS = [[10, 17]];
    // Outer envelope of the wheel (largest radius at each u), tread + flange: the part that can touch the rail.
    const ENV = [[-0.38, 0.915], [-0.368, 0.94], [-0.35, 0.95], [-0.333, 0.94], [-0.32, 0.91], [-0.305, 0.87], [-0.285, 0.835], [UT0, treadR(UT0)], [UT1, treadR(UT1)], [0.2, 0.62]];
    const envR = (u) => {
      if (u <= ENV[0][0] || u >= ENV[ENV.length - 1][0]) return -1;
      for (let i = 0; i + 1 < ENV.length; i++) if (u <= ENV[i + 1][0]) return lerp(ENV[i][1], ENV[i + 1][1], invLerp(ENV[i][0], ENV[i + 1][0], u));
      return -1;
    };
    // Rail cross-section (e = offset from the rail's centre line, y), crowned head so the cone touches at the crown.
    const RAIL = [
      [-0.17, -0.37], [0.17, -0.37], [0.17, -0.345], [0.04, -0.30], [0.03, -0.14], [0.085, -0.115], [0.085, -0.065], [0.055, -0.03], [0.03, -0.012], [0, 0],
      [-0.03, -0.012], [-0.055, -0.03], [-0.085, -0.065], [-0.085, -0.115], [-0.03, -0.14], [-0.04, -0.30], [-0.17, -0.345],
    ];
    const HEAD = [[0, 0], [0.03, -0.012], [0.055, -0.03], [0.085, -0.065]];
    const railTop = (e) => {
      const a = Math.abs(e);
      if (a > 0.17) return -9;
      if (a > 0.085) return -0.3;
      for (let i = 0; i + 1 < HEAD.length; i++) if (a <= HEAD[i + 1][0]) return lerp(HEAD[i][1], HEAD[i + 1][1], invLerp(HEAD[i][0], HEAD[i + 1][0], a));
      return -0.065;
    };

    // ------------------------------------------------------------------ wheelset pose from its sideways shift d
    // Right wheel rolls at the cone radius over the right crown, left at the left one. The axle leans by the
    // difference and rises so both wheels stay on their rails.
    const rR = (d) => treadR(-d), rL = (d) => treadR(d);
    const leanOf = (d) => (rR(d) - rL(d)) / (2 * GH);
    const liftOf = (d) => R0 + leanOf(d) * d;
    // Flange clearance: smallest vertical gap between the right wheel's flange and the right rail head.
    function flangeGap(d) {
      const psi = leanOf(d), Y0 = liftOf(d), c = Math.cos(psi), s = Math.sin(psi);
      let g = Infinity;
      for (let u = -0.379; u < UT0; u += 0.001) {
        const r = envR(u), lx = GH + u;
        const x = d + lx * c + r * s, y = Y0 + lx * s - r * c;
        g = Math.min(g, y - railTop(x - GH));
      }
      return g;
    }
    let lo = 0, hi = 0.4;
    for (let k = 0; k < 40; k++) { const m = (lo + hi) / 2; if (flangeGap(m) > 0) lo = m; else hi = m; }
    const D_TOUCH = lo;                       // the shift at which the flange meets the rail
    const D1 = D_TOUCH - 0.045;               // the drift on the curve: a visible gap is left
    const RC = (GH * (rR(D1) + rL(D1))) / (rR(D1) - rL(D1));   // the curve this wheelset rolls round with no slip

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      axle: cue('axle') - 0.08, curve: cue('curve') - 0.08, cone: cue('cone') - 0.08, slide: cue('slide') - 0.08,
      circle: cue('circle') - 0.08, steer: cue('steer') - 0.08, flange: cue('flange') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tFollow = cue('hook:follows') - 0.05;
    const tWheels = cue('axle:wheels') - 0.05;
    const tAxle = cue('axle:axle') - 0.08;
    const tTogether = cue('axle:together') - 0.05;
    const tInner = cue('curve:curve') + 0.1;
    const tOuter = cue('curve:outer') - 0.05;
    const tFarther = cue('curve:farther') - 0.05;
    const tTreads = cue('cone:treads') - 0.05;
    const tCones = cue('cone:cones') - 0.05;
    const tMiddle = cue('cone:middle') - 0.25;
    const tDrift = [cue('slide:drifts') - 0.1, cue('slide:outward') + 0.35];
    const tWide = cue('slide:outer') - 0.05;
    const tWidePart = cue('slide:wide') - 0.05;
    const tNarrow = cue('slide:inner') - 0.05;
    const tNarrowPart = cue('slide:narrow') - 0.05;
    const tRoll = [cue('circle:wider') - 0.1, cue('circle:turn') + 0.25];  // exactly one wheel turn
    const tMore = cue('circle:more') - 0.05;
    const tGreen = cue('steer:steers') - 0.08;
    const tSteered = cue('steer.end') - 0.05;
    const tFlanges = cue('flange:flanges') - 0.05;
    const tTouch = cue('flange:sharp') + 0.05;
    const tBack = cue('flange.end') + 0.1;

    // ------------------------------------------------------------------ the track (set "track")
    // Centre line: straight along -Z for s <= 0, then a left curve of radius RC. n points to the right rail.
    const pathAt = (s) => {
      if (s <= 0) return { x: 0, z: -s, th: 0, nx: 1, nz: 0 };
      const th = s / RC;
      return { x: -RC + RC * Math.cos(th), z: -RC * Math.sin(th), th, nx: Math.cos(th), nz: -Math.sin(th) };
    };
    const S0 = -4.0, V0 = 1.3;                 // where the wheelset is at frame 0, and its speed
    const vTrack = (t) => (t < T.curve ? V0 : lerp(V0, 0.45, ease.inOut(invLerp(T.curve, T.curve + 1.0, t))));
    const sFirst = (t) => {                    // distance rolled in the first stretch (hook .. curve), integrated
      if (t <= T.curve) return S0 + V0 * t;
      const n = 60, h = (t - T.curve) / n;
      let s = S0 + V0 * T.curve;
      for (let i = 0; i < n; i++) s += vTrack(T.curve + (i + 0.5) * h) * h;
      return s;
    };
    const SC0 = 5.2;                           // where the one-turn roll starts
    const ONE_TURN = 2 * Math.PI * R0;          // centre-line distance of one wheel turn
    const VC = ONE_TURN / (tRoll[1] - tRoll[0]);
    const sTrack = (t) => {
      if (t < T.cone) return sFirst(t);
      if (t >= T.loop) return S0 + V0 * (t - T.end);
      return SC0 + VC * (t - tRoll[0]);        // circle and steer
    };
    const driftAt = (s) => D1 * ease.inOut(invLerp(0.0, 1.6, s));
    // camera follows a point on the track: the wheelset, except while the trails are drawn (held at the roll's middle)
    const sCam = (t) => {
      if (t >= T.circle && t < T.flange) return lerp(SC0 + ONE_TURN * 0.5, sTrack(t), ramp(t, T.steer - 0.15, T.steer + 1.1));
      return sTrack(t);
    };

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const RAIL_COL = '#8d96a6', RAIL_CUT = '#b9c0cc', SLEEPER = '#4b515d', FRAME = '#59616f';
    const outerMat = () => { const m = mat.signal(C.hot, 0.16); m.side = THREE.DoubleSide; return m; };
    const innerMat = () => { const m = mat.signal(C.cold, 0.16); m.side = THREE.DoubleSide; return m; };
    const M = {
      rail: mat.metal(RAIL_COL, 0.34),
      railCut: mat.cut(RAIL_CUT),
      sleeper: mat.plastic(SLEEPER, 0.75),
      axle: mat.metal('#c9ced6', 0.3),
      dark: mat.metal('#5a6170', 0.4),
      frameSolid: mat.metal(FRAME, 0.4, { transparent: true }),
      frameGlass: mat.ghost(C.ghost, 0.035, 0.42),
    };
    const glowMat = mat.glow;
    const GO = col(C.go).multiplyScalar(2.2), ACC = col(C.accent).multiplyScalar(2.0), HOTG = col(C.hot).multiplyScalar(2.1), COLDG = col(C.cold).multiplyScalar(2.1), WHITE = col('#fff1c9').multiplyScalar(1.3);

    // ------------------------------------------------------------------ helpers
    // Lathe the wheel outline around the axle (x axis). side = +1 right wheel, -1 left. Flat faces stay flat.
    function wheelMeshes(material, side) {
      const g = new THREE.Group();
      const n = PROFILE.length;
      const runs = [];
      for (let i = 0; i < n; i++) {
        const sm = SMOOTH_RUNS.find(([a, b]) => i >= a && i < b);
        if (sm) { if (i === sm[0]) runs.push(PROFILE.slice(sm[0], sm[1] + 1)); continue; }
        runs.push([PROFILE[i], PROFILE[(i + 1) % n]]);
      }
      for (const run of runs) {
        const geo = new THREE.LatheGeometry(run.map(([u, r]) => new THREE.Vector2(r, u)), 96);
        geo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);   // lathe axis Y -> +X (right) or -X (left)
        g.add(P.mesh(geo, material));
      }
      g.position.x = side * GH;
      return g;
    }
    // The wheel's cut face in the section plane z = 0 (upper and lower halves).
    function wheelCut(material, side) {
      const g = new THREE.Group();
      for (const sy of [1, -1]) {
        const shape = new THREE.Shape(PROFILE.map(([u, r]) => new THREE.Vector2(side * (GH + u), sy * r)));
        g.add(P.mesh(new THREE.ShapeGeometry(shape), material, { cast: false }));
      }
      return g;
    }
    // A glow bar from a to b (2D in a plane at depth z of its parent group).
    const bar = (thick = 0.022, color = WHITE) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, thick, thick * 0.4), glowMat()); m.material.color.copy(color); m.renderOrder = 12; return m; };
    const setBar = (m, ax, ay, bx, by, z = 0.02) => {
      const dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
      m.visible = L > 0.004 && m.material.opacity > 0.01;
      m.position.set((ax + bx) / 2, (ay + by) / 2, z); m.rotation.set(0, 0, Math.atan2(dy, dx)); m.scale.set(Math.max(L, 1e-4), 1, 1);
    };
    // Rolling circle: a glowing ring around the axle (unit torus, scaled to the radius).
    const ring = (color) => {
      const g = new THREE.Group();
      const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.026, 10, 120), glowMat()); m.material.color.copy(color); m.renderOrder = 12; m.rotation.y = Math.PI / 2;
      g.add(m); g.userData.m = m; return g;
    };
    const setRing = (g, x, r, alpha, color, boost = 1) => {
      g.visible = alpha > 0.01; g.position.set(x, 0, 0); g.scale.setScalar(r);
      g.userData.m.material.opacity = alpha; g.userData.m.material.color.copy(color).multiplyScalar(boost);
    };
    // Flat ribbon along the track centre line offset `off` (to the right), from s0 to s1, at height y.
    function ribbonGeo(s0, s1, off, y, w, head = 0) {
      const pos = [], idx = [];
      const n = Math.max(2, Math.ceil(Math.abs(s1 - s0) / 0.08) + 1);
      for (let i = 0; i < n; i++) {
        const s = lerp(s0, s1, i / (n - 1)), q = pathAt(s);
        const hw = head > 0 ? lerp(w / 2, 0.0, invLerp(s1 - head, s1, s)) * (s > s1 - head ? 2.6 : 1) : w / 2;
        for (const k of [-1, 1]) pos.push(q.x + q.nx * (off + k * hw), y, q.z + q.nz * (off + k * hw));
        if (i > 0) { const a = 2 * (i - 1); idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
    }
    const ribbon = (color) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), glowMat()); m.material.color.copy(color); m.material.side = THREE.DoubleSide; m.renderOrder = 11; return m; };
    const setRibbon = (m, s0, s1, off, y, w, alpha, head = 0) => {
      m.visible = alpha > 0.01 && s1 - s0 > 0.02;
      if (!m.visible) return;
      m.geometry.dispose(); m.geometry = ribbonGeo(s0, s1, off, y, w, head); m.material.opacity = alpha;
    };

    // =================================================================== TRACK SET
    const track = new THREE.Group(); scene.add(track);
    const B = { axleAnchor: V3(0, 0, 0) };
    {
      // rails: the rail profile swept along the centre line, one strip per profile edge (crisp edges)
      const samples = [];
      for (let s = -16; s < 0; s += 4) samples.push(s);
      for (let s = 0; s <= 24.001; s += 0.2) samples.push(s);
      const sweep = (off) => {
        const pos = [], idx = [];
        for (let e = 0; e < RAIL.length; e++) {
          const [e0, y0] = RAIL[e], [e1, y1] = RAIL[(e + 1) % RAIL.length];
          const base = pos.length / 3;
          samples.forEach((s, i) => {
            const q = pathAt(s);
            pos.push(q.x + q.nx * (off + e0), y0, q.z + q.nz * (off + e0), q.x + q.nx * (off + e1), y1, q.z + q.nz * (off + e1));
            if (i > 0) { const a = base + 2 * (i - 1); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
          });
        }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
        const m = P.mesh(g, M.rail); m.material.side = THREE.DoubleSide; return m;
      };
      M.rail.side = THREE.DoubleSide;
      track.add(sweep(GH), sweep(-GH));
      // sleepers
      const slGeo = new THREE.BoxGeometry(3.3, 0.13, 0.36);
      for (let s = -15.5; s <= 23.5; s += 0.9) {
        const q = pathAt(s), m = P.mesh(slGeo, M.sleeper); m.position.set(q.x, -0.435, q.z); m.rotation.y = q.th; track.add(m);
      }
      // rail joints (fishplates): the clickety-clack
      B.JOINT = 6.0;
      const fpGeo = new THREE.BoxGeometry(0.035, 0.11, 0.6);
      for (let k = -2; k <= 4; k++) {
        const q = pathAt(k * B.JOINT);
        for (const off of [GH - 0.06, GH + 0.06, -GH - 0.06, -GH + 0.06]) {
          const m = P.mesh(fpGeo, M.dark); m.position.set(q.x + q.nx * off, -0.2, q.z + q.nz * off); m.rotation.y = q.th; track.add(m);
        }
      }

      // the wheelset: pose group (lean + drift) > spinning wheels and axle; frame rides on the pose group
      const pose = new THREE.Group(); track.add(pose); B.pose = pose;
      const spin = new THREE.Group(); pose.add(spin); B.spin = spin;
      B.outer = outerMat(); B.inner = innerMat();
      spin.add(wheelMeshes(B.outer, 1), wheelMeshes(B.inner, -1));
      spin.add(P.axisCylinder(RA, -XJ, XJ, M.axle));
      // bolt heads on each hub and a turn marker (glowing spoke) on each wheel face
      const boltGeo = new THREE.CylinderGeometry(0.025, 0.025, 0.04, 12); boltGeo.rotateZ(Math.PI / 2);
      for (const side of [1, -1]) for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2, b = P.mesh(boltGeo, M.dark);
        b.position.set(side * (GH + 0.16), Math.cos(a) * 0.18, Math.sin(a) * 0.18); spin.add(b);
      }
      B.marks = [1, -1].map((side) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.36, 0.05), glowMat()); m.renderOrder = 12;
        m.position.set(side * (GH + 0.215), 0.44, 0); spin.add(m); return m;
      });
      // axle box + frame (the glass shell of the glass move)
      const frame = new THREE.Group(); pose.add(frame);
      const frameParts = (material) => {
        const g = new THREE.Group();
        for (const side of [1, -1]) {
          const box = P.mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.24, 40), material); box.rotation.z = Math.PI / 2; box.position.x = side * 1.53; g.add(box);
          const sf = P.box(0.13, 0.62, 3.1, material, 0.04); sf.position.set(side * 1.72, 0.12, 0); g.add(sf);
        }
        const bol = P.box(3.6, 0.16, 0.62, material, 0.04); bol.position.set(0, 0.52, 0); g.add(bol);
        return g;
      };
      B.frameSolid = frameParts(M.frameSolid); frame.add(B.frameSolid);
      B.frameGlass = frameParts(M.frameGlass); B.frameGlass.traverse((o) => { o.castShadow = false; o.receiveShadow = false; }); frame.add(B.frameGlass);
      // annotations in the wheelset's frame: axle line, rolling circles
      B.axleLine = bar(0.035, ACC); pose.add(B.axleLine);
      B.ringR = ring(HOTG); B.ringL = ring(COLDG); pose.add(B.ringR, B.ringL);
      // annotations on the track
      B.ahead = ribbon(ACC); B.ahead.material.depthTest = true; track.add(B.ahead);
      B.arcO = ribbon(HOTG); B.arcI = ribbon(COLDG); track.add(B.arcO, B.arcI);
      B.trailO = ribbon(HOTG); B.trailI = ribbon(COLDG); track.add(B.trailO, B.trailI);
      B.rad = [0, 1, 2].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, 0.03, 0.045), glowMat()); m.renderOrder = 11; track.add(m); return m; });
    }
    const setRadial = (m, s, alpha, color) => {
      const q = pathAt(s);
      m.visible = alpha > 0.01; m.material.opacity = alpha; m.material.color.copy(color);
      m.position.set(q.x, 0.02, q.z); m.rotation.set(0, q.th, 0); m.scale.set(2 * GH + 0.36, 1, 1);
    };
    // world pose of the wheelset at track position s
    const poseAt = (s) => {
      const q = pathAt(s), d = driftAt(s);
      return { x: q.x + q.nx * d, y: liftOf(d), z: q.z + q.nz * d, th: q.th, lean: leanOf(d), d };
    };
    const tmpO = new THREE.Object3D(); tmpO.rotation.order = 'YXZ';
    const trackPoint = (s, local) => {        // a point in the wheelset's frame -> world
      const w = poseAt(s);
      tmpO.position.set(w.x, w.y, w.z); tmpO.rotation.set(0, w.th, w.lean, 'YXZ'); tmpO.updateMatrixWorld(true);
      return tmpO.localToWorld(V3(...local));
    };

    // =================================================================== END SET (looking along the track, sliced at z = 0)
    const end = new THREE.Group(); scene.add(end);
    const A = {};
    {
      const railShape = (cx) => new THREE.Shape(RAIL.map(([e, y]) => new THREE.Vector2(cx + e, y)));
      for (const cx of [GH, -GH]) {
        const back = new THREE.ExtrudeGeometry(railShape(cx), { depth: 8, bevelEnabled: false }); back.translate(0, 0, -8);
        end.add(P.mesh(back, [M.railCut, mat.metal(RAIL_COL, 0.34)]));
        const front = new THREE.ExtrudeGeometry(railShape(cx), { depth: 2.4, bevelEnabled: false });
        const fm = new THREE.Mesh(front, mat.ghost(C.ghost, 0.03, 0.35)); fm.renderOrder = 5; end.add(fm);
      }
      for (let z = -0.45; z > -8; z -= 0.9) { const m = P.mesh(new THREE.BoxGeometry(3.3, 0.13, 0.36), M.sleeper); m.position.set(0, -0.435, z); end.add(m); }
      // the wheelset: pose group moves sideways and leans (rotation about z keeps the cut plane in place)
      const pose = new THREE.Group(); end.add(pose); A.pose = pose;
      A.outer = withClip(outerMat(), clipBack); A.inner = withClip(innerMat(), clipBack);
      pose.add(wheelMeshes(A.outer, 1), wheelMeshes(A.inner, -1));
      pose.add(P.axisCylinder(RA, -XJ, XJ, withClip(mat.metal('#c9ced6', 0.3), clipBack)));
      A.cutO = mat.cut('#ffc49a'); A.cutI = mat.cut('#a9dcff');
      A.cutO.emissive = col(C.accent); A.cutO.emissiveIntensity = 0;
      pose.add(wheelCut(A.cutO, 1), wheelCut(A.cutI, -1));
      pose.add(P.cutFace([[-XJ, -RA, XJ, RA]], mat.cut('#8f98a8'), 0));
      const glassO = withClip(mat.ghost('#ffcf9e', 0.03, 0.35), clipFront), glassI = withClip(mat.ghost('#a9dcff', 0.03, 0.35), clipFront);
      for (const [m, s] of [[glassO, 1], [glassI, -1]]) { const w = wheelMeshes(m, s); w.traverse((o) => { o.castShadow = false; o.renderOrder = 6; }); pose.add(w); }
      const ag = P.axisCylinder(RA, -XJ, XJ, withClip(mat.ghost(C.ghost, 0.03, 0.35), clipFront)); ag.castShadow = false; pose.add(ag);
      // annotations: generatrix lines of the two cones (top and bottom edge of each tread), ghost cones, rings, contact dots
      A.gen = [1, -1].flatMap((side) => [1, -1].map((sy) => ({ side, sy, m: bar(0.022, ACC) })));
      A.gen.forEach((g) => pose.add(g.m));
      A.cones = [1, -1].map((side) => {
        const h = R0 / GAMMA - UT0, rb = treadR(UT0);
        const geo = new THREE.ConeGeometry(rb, h, 72, 1, true); geo.rotateZ(side > 0 ? -Math.PI / 2 : Math.PI / 2);
        const m = new THREE.Mesh(geo, mat.ghost(C.accent, 0.0, 0.0)); m.renderOrder = 7;
        m.position.x = side * (GH + UT0 + h / 2); pose.add(m); return m;
      });
      A.ringR = ring(WHITE); A.ringL = ring(WHITE); pose.add(A.ringR, A.ringL);
      A.dots = [1, -1].map((side) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.035, 20, 12), glowMat()); m.position.set(side * GH, 0, 0.05); m.renderOrder = 13; end.add(m); return m; });
      // drift arrow and the flange-gap marker
      A.arrowMat = glowMat(); A.arrowMat.color.copy(ACC);
      A.arrow = P.arrow(A.arrowMat, { shaft: 0.03, head: 0.09, headLength: 0.2 }); A.arrow.rotation.z = -Math.PI / 2; A.arrow.traverse((o) => { o.renderOrder = 12; o.castShadow = false; }); end.add(A.arrow);
      A.gap = bar(0.03, GO); end.add(A.gap);
      A.hit = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12), glowMat()); A.hit.renderOrder = 13; end.add(A.hit);
    }
    // flange flank x (world) at the height of the rail's gauge corner, for the gap marker
    const Y_CORNER = -0.075;
    function flankX(d) {
      const psi = leanOf(d), Y0 = liftOf(d);
      let best = null;
      for (let u = -0.379; u < UT0; u += 0.001) {
        const r = envR(u), lx = GH + u, x = d + lx * Math.cos(psi) + r * Math.sin(psi), y = Y0 + lx * Math.sin(psi) - r * Math.cos(psi);
        if (y <= Y_CORNER && (best === null || x > best)) best = x;
      }
      return best ?? GH - 0.3;
    }
    const X_CORNER = GH - 0.085;

    stage.floor.position.y = -0.56;

    // end-set drift: centred for the cone line, drifts out in "slide", sits at D1 for the flange line,
    // pushed to touching on "sharp curves", back off at the end
    const driftEnd = (t) => {
      if (t < T.flange) return D1 * ramp(t, tDrift[0], tDrift[1], 'inOut');
      return D1 + (D_TOUCH - D1) * (ramp(t, tTouch - 0.22, tTouch, 'inCubic') - ramp(t, tBack, tBack + 0.45, 'inOut'));
    };

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['TRAIN WHEELS'], ["AREN'T ", ['FLAT', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:yet') + 0.25, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Axle', anchor: () => B.axleAnchor, at: [330, 1130], from: tAxle, to: T.curve - 0.25 });
    const sArc = [sFirst(T.curve) + 0.9, sFirst(T.curve) + 0.9 + 4.2];
    overlay.label({ text: 'Outer rail', color: C.hot, anchor: () => { const q = pathAt(sArc[1] - 0.8); return V3(q.x + q.nx * GH, 0, q.z + q.nz * GH); }, at: [800, 480], from: tOuter, to: T.cone - 0.3 });
    overlay.label({ text: 'Coned tread', anchor: () => { const d = driftEnd(T.cone + 1); return V3(d + GH + 0.05, -0.05, 0.02); }, at: [760, 1150], from: tTreads, to: tCones + 0.15 });
    overlay.label({ text: 'Flange', anchor: () => { const d = driftEnd(T.flange + 0.5); return V3(flankX(d) - 0.04, liftOf(d) - 0.93 + 0.04, 0.03); }, at: [330, 1160], from: tFlanges, to: T.loop - 0.25 });

    // ------------------------------------------------------------------ camera
    // Track-set shots are relative to the followed point on the track and to its heading.
    const OPEN = { center: [0.15, 0.5, 0.3], width: 5.4, az: -36, el: 19 };
    const shots = [
      [0, OPEN],
      [1.6, { center: [0, 0.45, 0], width: 4.7, az: -22, el: 15 }, 'outCubic'],
      [T.axle - 0.1, { center: [0, 0.4, 0], width: 4.5, az: -16, el: 14 }, 'linear'],
      [T.axle + 0.9, { center: [0, 0.35, 0], width: 4.4, az: -58, el: 17 }, 'inOut'],
      [T.curve - 0.1, { center: [0, 0.35, 0], width: 4.2, az: -52, el: 17 }, 'linear'],
      [T.curve + 1.0, { center: [-0.6, 0, -3.0], width: 9.0, az: -8, el: 64 }, 'inOut'],
      ...whipOut(T.cone, { center: [-0.6, 0, -3.0], width: 8.6, az: -4, el: 66 }, -40),
      ...whipIn(T.cone, { center: [0, 0.62, 0], width: 4.3, az: -14, el: 7 }, 45),
      [tCones - 0.1, { center: [0, 0.6, 0], width: 4.4, az: -12, el: 7 }, 'linear'],
      [tCones + 0.55, { center: [0, 0.3, 0], width: 7.6, az: -20, el: 12 }, 'inOut'],
      [tMiddle, { center: [0, 0.32, 0], width: 7.3, az: -22, el: 12 }, 'linear'],
      [T.slide + 0.35, { center: [0, 0.6, 0], width: 4.5, az: -30, el: 10 }, 'inOut'],
      [tWide - 0.1, { center: [0.15, 0.6, 0], width: 4.3, az: -27, el: 10 }, 'linear'],
      [tWide + 0.6, { center: [0.8, 0.55, 0], width: 3.0, az: -32, el: 9 }, 'inOut'],
      [tNarrow - 0.25, { center: [0.8, 0.55, 0], width: 2.9, az: -30, el: 9 }, 'linear'],
      [tNarrow + 0.45, { center: [-0.65, 0.55, 0], width: 3.0, az: -20, el: 9 }, 'inOut'],
      ...whipOut(T.circle, { center: [-0.65, 0.55, 0], width: 2.9, az: -18, el: 9 }, 40),
      ...whipIn(T.circle, { center: [0, 0, 0], width: 7.0, az: -6, el: 62 }, -45),
      [T.steer - 0.1, { center: [0, 0, 0], width: 6.7, az: -4, el: 60 }, 'linear'],
      [T.steer + 1.1, { center: [0, 0.3, 0.5], width: 6.4, az: -30, el: 30 }, 'inOut'],
      ...whipOut(T.flange, { center: [0, 0.3, 0.5], width: 6.2, az: -36, el: 28 }, -40),
      ...whipIn(T.flange, { center: [0.95, 0.4, 0], width: 2.8, az: -9, el: 4 }, 45),
      ...whipOut(T.loop, { center: [0.95, 0.38, 0], width: 2.65, az: -5, el: 4 }, 40),
      ...whipIn(T.loop, { center: [0.1, 0.45, 0.2], width: 5.0, az: -30, el: 17 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    const inTrack = (t) => t < T.cone || (t >= T.circle && t < T.flange) || t >= T.loop;

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const onTrack = inTrack(t);
      track.visible = onTrack; end.visible = !onTrack;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      if (onTrack) {
        const c = poseAt(sCam(t)), ch = Math.cos(c.th), sh = Math.sin(c.th);
        const [ox, oy, oz] = s.center;
        s.center = [c.x + ox * ch + oz * sh, oy, c.z - ox * sh + oz * ch];
        s.az += (c.th * 180) / Math.PI;
        stage.aimKey([c.x, 0.3, c.z], 4.2, [3.5 * ch + 6 * sh, 7.5, -3.5 * sh + 6 * ch]);
      } else {
        const k = shake(t, tTouch, 0.04, 0.34);
        s.center = [s.center[0] + k, s.center[1] + k * 0.4, s.center[2]];
        stage.aimKey([0, 0.4, 0], 3.2, [3.2, 7.5, 7]);
      }
      applyShot(camera, s);

      if (onTrack) updateTrack(t); else updateEnd(t);
    }

    function updateTrack(t) {
      const sw = sTrack(t), w = poseAt(sw);
      B.pose.position.set(w.x, w.y, w.z); B.pose.rotation.set(0, w.th, w.lean, 'YXZ');
      B.spin.rotation.x = -sw / R0;
      B.axleAnchor = trackPoint(sw, [-0.45, 0, 0]);
      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.5, T.end, 'inOut');
      setOpacity(M.frameSolid, solid); B.frameSolid.visible = solid > 0.004; M.frameSolid.depthWrite = false;

      // wheel glows: named on "wheels", synced on "together", rolling circles in "circle"
      let gO = 0.16, gI = 0.16;
      { const f = pulse(t, tWheels + 0.15, 0.5); gO += f; gI += f; }
      B.outer.emissiveIntensity = gO; B.inner.emissiveIntensity = gI;
      const markA = t < T.loop ? window01(t, tTogether - 0.05, T.curve + 0.6, 0.2, 0.3) + window01(t, tRoll[0] - 0.1, T.steer + 0.3, 0.2, 0.3) : 0;
      B.marks.forEach((m, i) => { m.material.opacity = markA; m.visible = markA > 0.01; m.material.color.copy(i === 0 ? HOTG : COLDG).multiplyScalar(1 + 0.6 * pulse(t, tTogether + 0.2, 0.4)); });

      // axle line: yellow when named, green when it steers itself
      const axA = window01(t, tAxle, T.curve - 0.1, 0.15, 0.3) + window01(t, tGreen, T.flange + 0.2, 0.15, 0.2);
      B.axleLine.material.opacity = Math.min(1, axA);
      B.axleLine.material.color.copy(t > T.steer - 0.2 ? GO : ACC).multiplyScalar(1 + 0.7 * pulse(t, tAxle + 0.15, 0.4) + 0.7 * pulse(t, tSteered + 0.05, 0.45));
      setBar(B.axleLine, -GH - 0.25, 0, GH + 0.25, 0, 0); B.axleLine.position.z = 0;

      // rolling circles on the wheels during the one-turn roll
      const ringA = window01(t, tRoll[0] - 0.15, T.steer + 0.4, 0.2, 0.3);
      setRing(B.ringR, GH - w.d, rR(w.d), ringA, HOTG, 1 + 0.6 * pulse(t, tMore + 0.1, 0.4));
      setRing(B.ringL, -GH - w.d, rL(w.d), ringA, COLDG);

      // "follows every curve": a yellow arrow along the track ahead; "steers itself": a green one
      const aheadA = window01(t, tFollow, T.axle + 0.5, 0.25, 0.35), steerA = window01(t, tGreen, T.flange + 0.2, 0.25, 0.25);
      if (aheadA > 0.01) { B.ahead.material.color.copy(ACC); setRibbon(B.ahead, sw + 1.4, sw + 1.4 + 4.5 * ramp(t, tFollow, tFollow + 0.6, 'outCubic'), 0, -0.34, 0.09, aheadA, 0.5); }
      else if (steerA > 0.01) { B.ahead.material.color.copy(GO); setRibbon(B.ahead, sw + 1.4, sw + 1.4 + 4.5 * ramp(t, tGreen, tGreen + 0.6, 'outCubic'), 0, -0.34, 0.09, steerA, 0.5); }
      else B.ahead.visible = false;

      // "the outer rail is longer": the same stretch of curve on each rail, between two radial lines
      const arcA = t < T.cone ? 1 : 0;
      const growI = ramp(t, tInner, tInner + 0.6, 'outCubic'), growO = ramp(t, tOuter, tOuter + 0.8, 'outCubic');
      setRibbon(B.arcI, sArc[0], lerp(sArc[0], sArc[1], growI), -GH, 0.012, 0.12, arcA * growI);
      setRibbon(B.arcO, sArc[0], lerp(sArc[0], sArc[1], growO), GH, 0.012, 0.12, arcA * growO);
      B.arcO.material.color.copy(HOTG).multiplyScalar(1 + 0.8 * pulse(t, tFarther + 0.15, 0.5) + 0.5 * pulse(t, tOuter + 0.5, 0.4));
      const radA = arcA * ramp(t, tInner - 0.2, tInner + 0.1);
      setRadial(B.rad[0], sArc[0], radA, WHITE); setRadial(B.rad[1], sArc[1], radA, WHITE);

      // "a wider circle covers more track with every turn": each wheel lays a trail over one turn
      const inRoll = t >= T.circle && t < T.flange;
      const sEnd = Math.min(sw, SC0 + ONE_TURN);
      const trailA = inRoll ? 1 - ramp(t, T.steer + 0.2, T.steer + 0.9) : 0;
      setRibbon(B.trailO, SC0, sEnd, GH, 0.014, 0.15, trailA);
      setRibbon(B.trailI, SC0, sEnd, -GH, 0.014, 0.15, trailA);
      B.trailO.material.color.copy(HOTG).multiplyScalar(1 + 0.8 * pulse(t, tMore + 0.15, 0.45));
      setRadial(B.rad[2], SC0, trailA * ramp(t, tRoll[0] - 0.2, tRoll[0]), WHITE);
      if (arcA === 0 && !inRoll) { B.rad[0].visible = B.rad[1].visible = false; }
    }

    function updateEnd(t) {
      const d = driftEnd(t);
      A.pose.position.set(d, liftOf(d), 0); A.pose.rotation.set(0, 0, leanOf(d));
      A.outer.emissiveIntensity = 0.16 + 0.4 * pulse(t, tWide + 0.2, 0.5);
      A.inner.emissiveIntensity = 0.16 + 0.4 * pulse(t, tNarrow + 0.2, 0.5);
      A.cutO.emissiveIntensity = t >= T.flange ? 0.35 * pulse(t, tFlanges + 0.2, 0.5) : 0;

      // generatrix lines: the tread edges light up on "treads", run out to the cone tips on "cones"
      const inCone = t < T.slide + 0.3;
      const genA = inCone ? window01(t, tTreads - 0.1, T.slide + 0.3, 0.2, 0.35) : 0;
      const reach = lerp(UT1, R0 / GAMMA, ramp(t, tCones, tCones + 0.7, 'inOut') * (1 - ramp(t, T.slide - 0.2, T.slide + 0.3, 'inOut')));
      for (const { side, sy, m } of A.gen) {
        m.material.opacity = genA;
        m.material.color.copy(ACC).multiplyScalar(1 + 0.7 * pulse(t, tTreads + 0.15, 0.4));
        setBar(m, side * (GH + UT0), -sy * treadR(UT0), side * (GH + reach), -sy * Math.max(0, treadR(reach)), 0.03);
      }
      const coneA = inCone ? 0.14 * ramp(t, tCones + 0.2, tCones + 0.8) * (1 - ramp(t, T.slide - 0.2, T.slide + 0.2)) : 0;
      for (const m of A.cones) { m.visible = coneA > 0.003; m.material.uniforms.uOpacity.value = coneA * 0.35; m.material.uniforms.uRim.value = coneA * 2.2; }

      // rolling circles: slide along the tread on "bigger toward the middle", then sit on the crowns;
      // in the drift the outer one grows (orange) and the inner one shrinks (blue)
      // u is measured outward from each wheel's nominal crown; ring positions are in the pose frame
      let ringA, uR = -d, uL = d;
      if (t < T.slide) { ringA = ramp(t, tMiddle - 0.1, tMiddle + 0.15); uR = uL = kfU(t); }
      else ringA = t < T.circle ? 1 : 0.7;
      const colR = t >= tWide ? HOTG : WHITE, colL = t >= tNarrow ? COLDG : WHITE;
      setRing(A.ringR, GH + uR, treadR(uR), ringA, colR, 1 + 0.9 * pulse(t, tWidePart + 0.15, 0.45));
      setRing(A.ringL, -(GH + uL), treadR(uL), ringA, colL, 1 + 0.9 * pulse(t, tNarrowPart + 0.15, 0.45));
      for (const [i, m] of A.dots.entries()) { m.visible = ringA > 0.01; m.material.opacity = ringA; m.material.color.copy(i === 0 ? colR : colL).multiplyScalar(1.2); }

      // drift arrow
      const arA = window01(t, tDrift[0] - 0.05, tDrift[1] + 0.35, 0.15, 0.3) * (t < T.circle ? 1 : 0);
      A.arrowMat.opacity = arA; A.arrow.visible = arA > 0.01;
      A.arrow.position.set(-0.2 + d, liftOf(d) + 1.2, 0.1); A.arrow.scale.set(1, 0.55 + 0.25 * ramp(t, tDrift[0], tDrift[1]), 1);

      // flange gap: green while there is room, a yellow flash where it touches
      const fx = flankX(d), gapW = X_CORNER - fx;
      A.gap.material.opacity = t >= T.flange ? ramp(t, tFlanges + 0.1, tFlanges + 0.4) * (gapW > 0.012 ? 1 : 0) : 0;
      setBar(A.gap, fx + 0.004, Y_CORNER, X_CORNER - 0.004, Y_CORNER, 0.06);
      const hitA = t >= T.flange ? pulse(t, tTouch + 0.08, 0.5) + 0.5 * window01(t, tTouch, tBack + 0.3, 0.05, 0.3) : 0;
      A.hit.visible = hitA > 0.01; A.hit.material.opacity = Math.min(1, hitA); A.hit.material.color.copy(ACC).multiplyScalar(1.4);
      A.hit.position.set(X_CORNER, Y_CORNER, 0.06); A.hit.scale.setScalar(1 + 0.8 * pulse(t, tTouch + 0.08, 0.4));
    }
    // ring sweep during "bigger toward the middle": outer edge (small) -> flange root (big) -> crown
    function kfU(t) {
      const a = tMiddle, b = a + 0.75, c = b + 0.5;
      if (t < a) return UT1 - 0.01;
      if (t < b) return lerp(UT1 - 0.01, UT0 + 0.01, ease.inOut(invLerp(a, b, t)));
      return lerp(UT0 + 0.01, 0, ease.inOut(invLerp(b, c, t)));
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    // rail joints: a click from each rail as the wheelset rolls over a joint (only while the track set is on screen)
    {
      const dt = 1 / 240;
      let prev = sTrack(0);
      for (let t = dt; t < T.end; t += dt) {
        const sNow = sTrack(t);
        if (inTrack(t) && inTrack(t - dt) && Math.floor(sNow / B.JOINT) !== Math.floor(prev / B.JOINT) && sNow > prev) {
          S(t, 'click', -15, { pan: 0.35, pitch: 0.8 }); S(t + 0.012, 'click', -16, { pan: -0.35, pitch: 0.76 });
        }
        prev = sNow;
      }
    }
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    S(0.0, 'turn', -15, { dur: 1.6 });
    S(tFollow + 0.05, 'whoosh', -15, { dur: 0.7 });
    S(tWheels + 0.1, 'tick', -12); S(tWheels + 0.2, 'tick', -12, { pitch: 1.12 });
    S(tAxle - 0.02, 'pop', -11);
    S(tTogether + 0.1, 'turn', -11, { dur: 0.6 });
    S(T.curve + 0.15, 'whoosh', -14, { dur: 0.8 });
    S(tInner + 0.05, 'tick', -12, { pitch: 0.9 });
    S(tOuter, 'pop', -11);
    S(tOuter + 0.75, 'tick', -11, { pitch: 1.25 });
    S(tFarther + 0.1, 'tick', -10, { pitch: 1.4 });
    cutWhoosh(T.cone);
    S(tTreads + 0.02, 'pop', -11);
    S(tCones + 0.05, 'whoosh', -15, { dur: 0.6 });
    S(tMiddle, 'slide', -14, { dur: 1.2 });
    S(tDrift[0] + 0.05, 'slide', -10, { dur: tDrift[1] - tDrift[0] });
    S(tDrift[1] - 0.05, 'click', -10);
    S(tWide + 0.15, 'tick', -11, { pitch: 1.2 });
    S(tNarrow + 0.15, 'tick', -11, { pitch: 0.85 });
    cutWhoosh(T.circle);
    for (let k = 1; k <= 4; k++) S(lerp(tRoll[0], tRoll[1], k / 4), 'tick', -13, { pitch: 1 + k * 0.1 });
    S(tRoll[1] + 0.02, 'ding', -11);
    S(tSteered + 0.05, 'ding', -9, { pitch: 1.19 });
    cutWhoosh(T.flange);
    S(tFlanges, 'pop', -11);
    S(tTouch, 'thunk', -8);
    S(tBack + 0.05, 'slide', -15, { dur: 0.4, reverse: true });
    cutWhoosh(T.loop);
    S(T.loop + 0.5, 'whoosh', -14, { dur: 1.0 });

    return { update, sounds };
  },
};
