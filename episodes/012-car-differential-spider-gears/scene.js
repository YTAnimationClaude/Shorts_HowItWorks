// Episode 012 — the car differential: how one engine drives two wheels at different speeds.
// Two "sets" share the stage and are joined by whip-pans:
//   road — a rear axle (two wheels, half-shafts, the differential in a glass housing, the drive shaft
//          forward to a ghost gearbox) rolling along a road that runs straight, then bends left. The camera
//          rides with the axle. The housing is the glass shell of the glass move.
//   diff — the same differential, close up and sectioned: back half of the housing solid, front half glass;
//          ring gear and pinion, the carrier (cage) with its cross pin and two spider gears, two side gears.
// Inner (left-turn) wheel, shaft and side gear = blue (+x); outer = orange (-x); spider gears = teal.
// Kinematics are computed, not faked: each wheel's angle is its own distance rolled / tyre radius; the
// carrier (ring gear) turns at the average of the two; the spider gears' spin follows from the difference
// through the tooth ratio; the pinion follows the ring through its ratio. Teeth are phased so they mesh.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, invLerp, ease, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ dimensions (scene units)
    const RW = 1.2;          // tyre radius
    const H = 3.7;           // half track: wheel centres at x = ±H (+x = inner wheel in the left turn)
    const RC = 11;           // radius of the bend (centre line)
    const KT = H / RC;       // in the bend: inner wheel speed (1 - KT), outer (1 + KT), carrier 1
    // gear teeth: side gears 16, spider gears 10, ring gear 37, pinion 10
    const NS = 16, NP = 10, NR = 37, NPN = 10;
    const AS = Math.atan(NS / NP), AP = Math.PI / 2 - AS;        // side / spider pitch-cone angles
    const AR = Math.atan(NR / NPN), APN = Math.PI / 2 - AR;      // ring / pinion pitch-cone angles
    const XA = -0.4;                                              // ring-pinion cone apex on the axle axis

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      arc: cue('arc') - 0.08, lock: cue('lock') - 0.08, diff: cue('diff') - 0.08, ring: cue('ring') - 0.08,
      side: cue('side') - 0.08, straight: cue('straight') - 0.08, turn: cue('turn') - 0.08, payoff: cue('payoff') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tOuter = cue('hook:outer') - 0.05, tInnerOne = cue('hook:inner') - 0.05;
    const tLonger = cue('arc:longer') - 0.05, tEngine = cue('arc:engine') - 0.1, tBoth = cue('arc:both') - 0.05;
    const tSolid = cue('lock:solid') - 0.08, tSkid = cue('lock:skid') + 0.02;
    const tDrive = cue('diff:drive') - 0.05, tDiffWord = cue('diff:differential') - 0.05;
    const tRing = cue('ring:ring') - 0.08, tCage = cue('ring:cage') - 0.05, tSpiders = cue('ring:spider') - 0.08;
    const tSideGear = cue('side:side') - 0.08, tShaft = cue('side:shaft') - 0.05;
    const tDont = cue("straight:don't") - 0.05, tOne = cue('straight:one') - 0.05, tEvery = cue('straight:everything') - 0.05;
    const tSlows = cue('turn:slows') - 0.1, tSpidTurn = cue('turn:spiders') - 0.08, tRoll = cue('turn:roll') - 0.05;
    const tLoses = cue('payoff:loses') - 0.05, tGains = cue('payoff:gains') - 0.05;
    const tEnterTurn = T.turn + 0.15;    // the road set reaches the bend just as "In a turn" is said

    // ------------------------------------------------------------------ the road and the axle's travel
    // Centre line: straight along +z for s <= 0, then a left bend of radius RC. n = unit vector to the inside.
    const pathAt = (s) => {
      if (s <= 0) return { x: 0, z: s, th: 0, nx: 1, nz: 0 };
      const th = s / RC;
      return { x: RC - RC * Math.cos(th), z: RC * Math.sin(th), th, nx: Math.cos(th), nz: -Math.sin(th) };
    };
    // distance rolled by each wheel when the axle centre has gone s (inner +x, outer -x)
    const sIn = (s) => (s <= 0 ? s : s * (1 - KT));
    const sOut = (s) => (s <= 0 ? s : s * (1 + KT));
    const V = 2.3;                                  // road speed (units per second)
    const S_OPEN = -V * 2.6;                        // hook: reaches the bend 2.6 s in
    const sRoad = (t) => {
      if (t >= T.loop) return S_OPEN + V * (t - T.end);
      if (t >= T.straight) return V * (t - tEnterTurn);           // straight, then into the bend on "In a turn"
      return S_OPEN + V * t;                                      // hook, arc, lock: one continuous run
    };
    const inRoad = (t) => t < T.diff || (t >= T.straight && t < tSpidTurn) || t >= T.loop;

    // diff-set kinematics: carrier at a steady rate; from "In a turn" the inner side slows and the outer speeds up
    const WB = 1.9;
    const turnRate = (t) => ramp(t, tEnterTurn, tEnterTurn + 0.9, 'inOut');
    const turnInt = (t) => {                        // integral of turnRate from tEnterTurn to t
      if (t <= tEnterTurn) return 0;
      const n = 48, h = (t - tEnterTurn) / n;
      let a = 0;
      for (let i = 0; i < n; i++) a += turnRate(tEnterTurn + (i + 0.5) * h) * h;
      return a;
    };
    // angles: carrier c, inner wheel side i, outer wheel side o (radians, rotation about +x)
    function anglesAt(t, road) {
      if (road) {
        const s = sRoad(t);
        return { c: s / RW, i: sIn(s) / RW, o: sOut(s) / RW };
      }
      const c = WB * t, d = WB * KT * turnInt(t);
      return { c, i: c - d, o: c + d };
    }

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const GLOW = mat.glow;
    const GO = col(C.go).multiplyScalar(2.2), ACC = col(C.accent).multiplyScalar(2.0), HOTG = col(C.hot).multiplyScalar(2.1),
      COLDG = col(C.cold).multiplyScalar(2.1), AIRG = col(C.air).multiplyScalar(2.0), STOPG = col(C.stop).multiplyScalar(2.2),
      WHITE = col('#fff1c9').multiplyScalar(1.3);

    // ------------------------------------------------------------------ geometry helpers
    // Bevel gear: N teeth on a pitch cone of half-angle alpha with its apex at the origin, axis +z, teeth
    // from cone distance l0 to l1. `phase` turns the outline (radians). holeR: bore, as a fraction of pitch radius.
    function bevelGeo(N, alpha, l0, l1, { phase = 0, holeR = 0 } = {}) {
      const pts = P.gearPts({ teeth: N, rOuter: 1 + 2.0 / N, rRoot: 1 - 2.4 / N, toothFrac: 0.5 });
      const cp = Math.cos(phase), sp = Math.sin(phase);
      const shape = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x * cp - y * sp, x * sp + y * cp)));
      if (holeR > 0) {
        const hole = new THREE.Path();
        for (let k = 0; k <= 48; k++) { const a = (-k / 48) * Math.PI * 2; const p = [Math.cos(a) * holeR, Math.sin(a) * holeR]; k ? hole.lineTo(...p) : hole.moveTo(...p); }
        shape.holes.push(hole);
      }
      const z0 = l0 * Math.cos(alpha), z1 = l1 * Math.cos(alpha), ta = Math.tan(alpha);
      const geo = new THREE.ExtrudeGeometry(shape, { depth: z1 - z0, bevelEnabled: false, steps: 1, curveSegments: 6 });
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const z = pos.getZ(i) + z0, s = z * ta;
        pos.setXYZ(i, pos.getX(i) * s, pos.getY(i) * s, z);
      }
      geo.computeVertexNormals();
      return geo;
    }
    // Lathe around +z from (r, z) points.
    const latheZ = (pts, seg = 64) => { const g = new THREE.LatheGeometry(pts.map(([r, z]) => new THREE.Vector2(r, z)), seg); g.rotateX(Math.PI / 2); return g; };
    // Lathe around +x from (x, r) points.
    const latheX = (pts, seg = 96) => { const g = new THREE.LatheGeometry(pts.map(([x, r]) => new THREE.Vector2(r, x)), seg); g.rotateZ(-Math.PI / 2); return g; };
    // A glow bar from a to b (3D, in its parent's frame).
    const bar = (thick = 0.03, color = WHITE) => { const m = new THREE.Mesh(new THREE.BoxGeometry(1, thick, thick), GLOW()); m.material.color.copy(color); m.renderOrder = 12; return m; };
    const setBar3 = (m, a, b, alpha) => {
      const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length();
      m.visible = alpha > 0.01 && L > 0.004; m.material.opacity = alpha;
      m.position.copy(A).add(B).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(V3(1, 0, 0), d.normalize()); m.scale.set(Math.max(L, 1e-4), 1, 1);
    };
    // Radial marker: a short glow bar on a spinning part, sticking out from radius r0 to r1 at axial x.
    const marker = (x, r0, r1, thick = 0.05) => { const m = new THREE.Mesh(new THREE.BoxGeometry(thick * 0.8, r1 - r0, thick), GLOW()); m.position.set(x, (r0 + r1) / 2, 0); m.renderOrder = 13; m.material.opacity = 0; return m; };

    // ------------------------------------------------------------------ the axle assembly (built twice)
    // Returns handles. `section` = diff set: housing back half solid + front half glass; otherwise all glass.
    const HOUSING = [[-3.0, 0.27], [-1.05, 0.27], [-0.97, 0.62], [-0.9, 1.25], [-0.75, 1.5], [-0.4, 1.57], [0.0, 1.5], [0.4, 1.38], [0.75, 1.05], [0.97, 0.56], [1.05, 0.27], [3.0, 0.27]];
    function makeAxle({ section }) {
      const g = new THREE.Group();
      const A = { g };
      const sideMat = (c) => { const m = mat.signal(c, 0.14); return m; };
      A.matIn = sideMat(C.cold); A.matOut = sideMat(C.hot); A.matSpider = sideMat(C.air);
      A.ringMat = mat.brass(); A.ringMat.emissive = col(C.accent); A.ringMat.emissiveIntensity = 0;
      const steel = mat.steel(), dark = mat.darkSteel();

      // carrier (rotates at the carrier angle): flange, ghost barrel, cross pin, ring gear, spider gears
      const carrier = new THREE.Group(); g.add(carrier); A.carrier = carrier;
      carrier.add(P.mesh(latheX([[-0.66, 0.22], [-0.66, 0.96], [-0.6, 0.96], [-0.6, 0.8], [-0.56, 0.78]]), steel));
      carrier.add(P.mesh(latheX([[0.56, 0.78], [0.62, 0.62], [0.66, 0.34], [0.8, 0.3], [0.8, 0.22]]), steel));
      A.cageMat = mat.ghost(C.ghost, 0.03, 0.4);
      const barrel = new THREE.Mesh(latheX([[-0.58, 0.8], [-0.3, 0.86], [0.3, 0.86], [0.58, 0.79]]), A.cageMat); barrel.renderOrder = 4; carrier.add(barrel);
      const pin = P.mesh(new THREE.CylinderGeometry(0.075, 0.075, 1.78, 32), steel); carrier.add(pin);
      for (const sy of [1, -1]) { const b = P.mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.06, 24), steel); b.position.y = sy * 0.87; carrier.add(b); }
      // ring gear: axis -x, apex at XA, a tooth centred where it meets the pinion (+z)
      const ringGeo = bevelGeo(NR, AR, 1.0, 1.3, { phase: Math.PI / NR, holeR: 0.7 }); ringGeo.rotateY(-Math.PI / 2); ringGeo.translate(XA, 0, 0);
      const ring = P.mesh(ringGeo, A.ringMat); carrier.add(ring); A.ring = ring;
      carrier.add(P.mesh(latheX([[-0.84, 0.74], [-0.84, 1.02], [-0.72, 1.06], [-0.66, 0.74]]), A.ringMat));
      for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2, b = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.06, 12), dark); b.rotation.z = Math.PI / 2; b.position.set(-0.87, Math.cos(a) * 0.86, Math.sin(a) * 0.86); carrier.add(b); }
      // spider gears on the cross pin (axis ±y); a gap faces each side gear
      A.spiders = [1, -1].map((sy) => {
        const geo = bevelGeo(NP, AP, 0.42, 0.7, { holeR: 0.3 }); geo.rotateX(sy > 0 ? -Math.PI / 2 : Math.PI / 2);
        const back = latheZ([[0.13, 0.595], [0.33, 0.595], [0.33, 0.62], [0.13, 0.66]], 48); back.rotateX(sy > 0 ? -Math.PI / 2 : Math.PI / 2);
        const s = new THREE.Group(); s.add(P.mesh(geo, A.matSpider), P.mesh(back, A.matSpider));
        carrier.add(s); return s;
      });
      A.spiderMarks = A.spiders.map((s, k) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.3), GLOW()); m.position.set(0, (k ? -1 : 1) * 0.67, 0.17); m.renderOrder = 13; m.material.opacity = 0; s.add(m); return m; });
      A.carrierMark = marker(0.7, 0.36, 0.86); carrier.add(A.carrierMark);
      A.ringMark = marker(-0.9, 1.06, 1.36, 0.06); carrier.add(A.ringMark);

      // the two drive sides (rotate at their own wheel's angle): side gear, hub, half-shaft, wheel
      A.side = {};
      for (const [key, sx, m] of [['i', 1, A.matIn], ['o', -1, A.matOut]]) {
        const sg = new THREE.Group(); g.add(sg);
        const gear = bevelGeo(NS, AS, 0.42, 0.7, { phase: Math.PI / NS, holeR: 0.3 }); gear.rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2);
        sg.add(P.mesh(gear, m));
        sg.add(P.mesh(latheX([[0.37, 0.5], [0.42, 0.5], [0.46, 0.3], [0.58, 0.27], [0.58, 0.12]].map(([x, r]) => [sx * x, r])), m));
        sg.add(P.axisCylinder(0.115, Math.min(sx * 0.5, sx * (H - 0.2)), Math.max(sx * 0.5, sx * (H - 0.2)), m));
        // wheel: coloured rim, rubber tyre, lug nuts
        const w = new THREE.Group(); w.position.x = sx * H; sg.add(w);
        w.add(P.mesh(latheX([[-0.34, 0.72], [-0.34, 1.07], [-0.3, 1.17], [-0.22, 1.2], [0.22, 1.2], [0.3, 1.17], [0.34, 1.07], [0.34, 0.72]]), mat.rubber()));
        w.add(P.axisCylinder(0.74, -0.3, 0.3, m));
        const face = P.mesh(new THREE.CircleGeometry(0.7, 64), mat.darkSteel()); face.rotation.y = sx * Math.PI / 2; face.position.x = sx * 0.305; w.add(face);
        for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2, b = P.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 12), steel); b.rotation.z = Math.PI / 2; b.position.set(sx * 0.33, Math.cos(a) * 0.3, Math.sin(a) * 0.3); w.add(b); }
        const hubMark = marker(sx * 0.62, 0.12, 0.55, 0.07); sg.add(hubMark);
        const wheelMark = marker(sx * (H + 0.37), 0.3, 1.16, 0.12); sg.add(wheelMark);
        A.side[key] = { sg, gear, hubMark, wheelMark, m, sx };
      }

      // pinion (axis +z, at x = XA) and the drive shaft forward to the gearbox
      const pinion = new THREE.Group(); pinion.position.x = XA; g.add(pinion); A.pinion = pinion;
      A.pinionMat = mat.brass(); A.pinionMat.emissive = col(C.accent); A.pinionMat.emissiveIntensity = 0;
      pinion.add(P.mesh(bevelGeo(NPN, APN, 1.0, 1.3), A.pinionMat));
      pinion.add(P.mesh(latheZ([[0.0, 1.25], [0.16, 1.25], [0.16, 1.7], [0.13, 1.75], [0.13, 6.0], [0.0, 6.0]], 40), A.pinionMat));
      A.pinionMark = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.4), GLOW()); A.pinionMark.position.set(0, 0.24, 2.6); A.pinionMark.renderOrder = 13; A.pinionMark.material.opacity = 0; pinion.add(A.pinionMark);

      // housing (banjo + pinion snout)
      const housePts = HOUSING;
      const snout = (material) => { const s = P.mesh(latheZ([[0.3, 1.2], [0.44, 1.45], [0.44, 2.0], [0.26, 2.1]], 48), material); s.position.x = XA; return s; };
      if (section) {
        const solid = withClip(mat.darkSteel(), clipBack); solid.side = THREE.DoubleSide;
        g.add(P.mesh(latheX(housePts), solid));
        const glassM = withClip(mat.ghost(C.ghost, 0.03, 0.4), clipFront);
        const gl = new THREE.Mesh(latheX(housePts), glassM); gl.renderOrder = 6; g.add(gl);
        const sn = snout(mat.ghost(C.ghost, 0.03, 0.4)); sn.castShadow = false; sn.renderOrder = 6; g.add(sn);
        // cut face of the housing wall in the plane z = 0 (upper and lower)
        const cutM = mat.cut('#7d8696');
        for (const sy of [1, -1]) {
          const pts = housePts.map(([x, r]) => new THREE.Vector2(x, sy * r)).concat(housePts.slice().reverse().map(([x, r]) => new THREE.Vector2(x, sy * (r + 0.07))));
          g.add(P.mesh(new THREE.ShapeGeometry(new THREE.Shape(pts)), cutM, { cast: false }));
        }
        A.houseGlass = glassM;
      } else {
        A.houseSolid = mat.darkSteel({ transparent: true }); A.houseSolid.side = THREE.DoubleSide;
        A.houseGlass = mat.ghost(C.ghost, 0.035, 0.45);
        const hs = P.mesh(latheX(housePts), A.houseSolid); g.add(hs); A.houseSolidMesh = hs;
        const hg = new THREE.Mesh(latheX(housePts), A.houseGlass); hg.renderOrder = 6; g.add(hg);
        const ss = snout(A.houseSolid); g.add(ss);
        const sg2 = snout(A.houseGlass); sg2.castShadow = false; sg2.renderOrder = 6; g.add(sg2);
        A.snoutSolid = ss;
        // gearbox at the front end of the drive shaft (ghost)
        A.boxMat = mat.ghost(C.ghost, 0.04, 0.5);
        const box = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.2, 1.6), A.boxMat); box.position.set(XA, 0.15, 6.8); box.renderOrder = 6; g.add(box); A.box = box;
      }
      // flow of drive down the shaft into the pinion
      const flowCurve = new THREE.CatmullRomCurve3([V3(XA, 0, 6.0), V3(XA, 0, 3.0), V3(XA, 0, 1.6)]);
      A.flow = P.flow(flowCurve, { count: 14, size: 0.07, color: C.accent, intensity: 2.2 }); A.flow.renderOrder = 12; g.add(A.flow);
      return A;
    }
    // Pose the gears of an assembly from its angles.
    function poseAxle(A, ang) {
      A.carrier.rotation.x = ang.c;
      A.side.i.sg.rotation.x = ang.i;
      A.side.o.sg.rotation.x = ang.o;
      const psi = ang.i - ang.c;                     // inner side relative to the carrier
      A.spiders[0].rotation.y = -psi * (NS / NP);
      A.spiders[1].rotation.y = psi * (NS / NP);
      A.pinion.rotation.z = ang.c * (NR / NPN);
    }

    // =================================================================== ROAD SET
    const road = new THREE.Group(); scene.add(road);
    const RA = makeAxle({ section: false });
    const carPose = new THREE.Group(); road.add(carPose); carPose.add(RA.g);
    {
      // road surface (a dark band), edge lines and a dashed centre line, swept along the path
      const band = (off0, off1, y, s0, s1, material, step = 0.25) => {
        const pos = [], idx = [];
        let i = 0;
        for (let s = s0; s <= s1 + 1e-6; s += step, i++) {
          const q = pathAt(s);
          pos.push(q.x + q.nx * off0, y, q.z + q.nz * off0, q.x + q.nx * off1, y, q.z + q.nz * off1);
          if (i > 0) { const a = 2 * (i - 1); idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
        }
        const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
        const m = P.mesh(geo, material, { cast: false }); m.material.side = THREE.DoubleSide; return m;
      };
      const asphalt = mat.plastic('#141922', 0.9); asphalt.clearcoat = 0;
      road.add(band(-5.2, 5.2, -RW + 0.004, -60, 52, asphalt));
      const lineM = mat.plastic('#5d6675', 0.7);
      road.add(band(4.9, 5.05, -RW + 0.01, -60, 52, lineM), band(-5.05, -4.9, -RW + 0.01, -60, 52, lineM));
      for (let s = -60; s < 52; s += 2.4) road.add(band(-0.07, 0.07, -RW + 0.01, s, s + 1.2, lineM, 0.3));
    }
    // trails on the road: inner (blue) and outer (orange) wheel tracks, radial start/end lines, skid
    const ribbonGeo = (s0, s1, off, y, w) => {
      const pos = [], idx = [];
      const n = Math.max(2, Math.ceil(Math.abs(s1 - s0) / 0.1) + 1);
      for (let i = 0; i < n; i++) {
        const s = lerp(s0, s1, i / (n - 1)), q = pathAt(s);
        for (const k of [-1, 1]) pos.push(q.x + q.nx * (off + (k * w) / 2), y, q.z + q.nz * (off + (k * w) / 2));
        if (i > 0) { const a = 2 * (i - 1); idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); return geo;
    };
    const ribbon = (color) => { const m = new THREE.Mesh(new THREE.BufferGeometry(), GLOW()); m.material.color.copy(color); m.material.side = THREE.DoubleSide; m.renderOrder = 11; road.add(m); return m; };
    const setRibbon = (m, s0, s1, off, w, alpha) => {
      m.visible = alpha > 0.01 && s1 - s0 > 0.02;
      if (!m.visible) return;
      m.geometry.dispose(); m.geometry = ribbonGeo(s0, s1, off, -RW + 0.03, w); m.material.opacity = alpha;
    };
    const trailIn = ribbon(COLDG), trailOut = ribbon(HOTG), skid = ribbon(STOPG), skidCore = ribbon(WHITE);
    const radials = [0, 1].map(() => { const m = bar(0.05, WHITE); road.add(m); return m; });
    const setRadial = (m, s, alpha) => { const q = pathAt(s); setBar3(m, [q.x + q.nx * (H + 0.8), -RW + 0.03, q.z + q.nz * (H + 0.8)], [q.x - q.nx * (H + 0.8), -RW + 0.03, q.z - q.nz * (H + 0.8)], alpha); };
    // the "solid axle": a thick red bar with a white core straight through, wheel to wheel
    const lockBar = bar(0.2, STOPG), lockCore = bar(0.07, WHITE); RA.g.add(lockBar, lockCore);

    // =================================================================== DIFF SET (static, sectioned)
    const diff = new THREE.Group(); scene.add(diff);
    const DA = makeAxle({ section: true });
    diff.add(DA.g);
    // speed meters for the payoff: two bars, inner (blue, +x side) and outer (orange, -x side), and the carrier level
    const METER = { x: 2.1, y0: 0.45, h: 1.15, z: 0.3 };
    const meterBg = [1, -1].map((sx) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1, 0.06), mat.ghost(C.ghost, 0.08, 0.3)); m.renderOrder = 7; diff.add(m); m.userData.sx = sx; return m; });
    const meterIn = bar(0.26, COLDG), meterOut = bar(0.26, HOTG), meterLost = bar(0.26, COLDG), meterGain = bar(0.26, HOTG), meterLevel = bar(0.035, ACC);
    diff.add(meterIn, meterOut, meterLost, meterGain, meterLevel);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['ONE ENGINE,'], [['TWO', 'accent'], ' SPEEDS']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:in') + 0.2, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Differential', anchor: [0.1, 1.45, 0.6], at: [560, 430], from: tDiffWord, to: T.ring - 0.15 });
    overlay.label({ text: 'Ring gear', anchor: () => DA.ring.localToWorld(V3(-0.72, 0.5, 1.05)), at: [300, 1140], from: tRing, to: T.side - 0.2 });
    overlay.label({ text: 'Spider gears', color: C.air, anchor: [0.0, 0.66, 0.3], at: [720, 430], from: tSpiders, to: T.side - 0.2 });
    overlay.label({ text: 'Side gear', color: C.cold, anchor: [0.5, -0.45, 0.25], at: [760, 1150], from: tSideGear, to: T.straight - 0.25 });

    // ------------------------------------------------------------------ camera
    // Road-set shots are relative to the axle (centre [x across, y, z forward]) and its heading.
    const OPEN = { center: [0.3, 0.2, 1.4], width: 10.6, az: -28, el: 27 };
    const DI = { center: [0.0, 0.1, 0.2], width: 4.1, az: 26, el: 18 };
    const shots = [
      [0, OPEN],
      [2.2, { center: [0.2, 0.0, 1.0], width: 10.8, az: -16, el: 32 }, 'inOut'],
      [T.arc + 0.2, { center: [0.6, 0.0, 0.4], width: 11.6, az: -8, el: 40 }, 'linear'],
      [T.arc + 1.4, { center: [2.4, -1.0, -3.4], width: 19, az: 10, el: 68 }, 'inOut'],
      [T.lock - 0.1, { center: [2.4, -1.0, -3.6], width: 19.6, az: 12, el: 70 }, 'linear'],
      [T.lock + 1.0, { center: [1.5, -0.2, 0.2], width: 9.6, az: 62, el: 22 }, 'inOut'],
      ...whipOut(T.diff, { center: [1.6, -0.3, 0.2], width: 9.2, az: 68, el: 21 }, 40),
      ...whipIn(T.diff, { center: [0.0, 0.15, 0.3], width: 4.6, az: 30, el: 18 }, -45),
      [T.ring - 0.1, { center: [0.0, 0.1, 0.3], width: 4.4, az: 24, el: 18 }, 'linear'],
      [tCage + 0.2, DI, 'inOut'],
      [T.side - 0.2, { center: [0.05, 0.1, 0.1], width: 3.7, az: 38, el: 24 }, 'inOut'],
      [T.side + 1.0, { center: [0.2, 0.0, 0.0], width: 3.4, az: 48, el: 16 }, 'inOut'],
      ...whipOut(T.straight, { center: [0.2, 0.0, 0.0], width: 3.3, az: 52, el: 16 }, -40),
      ...whipIn(T.straight, { center: [0.0, 0.2, 0.3], width: 7.6, az: 16, el: 38 }, 45),
      [tOne, { center: [0.0, 0.2, 0.3], width: 7.2, az: 10, el: 40 }, 'linear'],
      [T.turn + 0.2, { center: [0.4, -0.2, 0.2], width: 8.6, az: -4, el: 52 }, 'inOut'],
      ...whipOut(tSpidTurn, { center: [0.5, -0.2, 0.0], width: 8.9, az: -10, el: 54 }, -40),
      ...whipIn(tSpidTurn, { center: [0.0, 0.25, 0.1], width: 3.3, az: 24, el: 30 }, 45),
      [T.payoff - 0.1, { center: [0.0, 0.2, 0.1], width: 3.5, az: 20, el: 28 }, 'linear'],
      [T.payoff + 0.8, { center: [0.0, 0.45, 0.2], width: 5.2, az: 8, el: 12 }, 'inOut'],
      ...whipOut(T.loop, { center: [0.0, 0.45, 0.2], width: 5.3, az: 5, el: 12 }, -40),
      ...whipIn(T.loop, { center: [0.3, 0.1, 1.2], width: 10.8, az: -14, el: 30 }, 45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    stage.floor.position.y = -RW - 0.01;

    // ------------------------------------------------------------------ per-frame
    const tmp = new THREE.Object3D();
    function update(t) {
      const onRoad = inRoad(t);
      road.visible = onRoad; diff.visible = !onRoad;
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      if (onRoad) {
        const q = pathAt(sRoad(t)), ch = Math.cos(q.th), sh = Math.sin(q.th);
        const [ox, oy, oz] = s.center;     // local: x across (inner +), z forward
        s.center = [q.x + ox * ch + oz * sh, oy, q.z - ox * sh + oz * ch];
        s.az += (q.th * 180) / Math.PI;
        const k = shake(t, tSkid, 0.12, 0.38);
        s.center[0] += k; s.center[1] += k * 0.4;
        stage.aimKey([q.x, 0, q.z], 7.5, [4 * ch + 6 * sh, 9, -4 * sh + 6 * ch]);
      } else {
        stage.aimKey([0, 0, 0], 3.4, [3.2, 7.5, 6]);
      }
      applyShot(camera, s);
      if (onRoad) updateRoad(t); else updateDiff(t);
    }

    // the marker line: one glow bar on each spinning part; green while they turn as one
    function setMarkers(A, t, road) {
      const show = road ? window01(t, tEvery - 0.1, tSpidTurn + 0.3, 0.2, 0.2) : window01(t, T.payoff - 3.2, T.loop + 0.2, 0.2, 0.2) * (t >= tSpidTurn ? 1 : 0);
      const green = t < tEnterTurn + 0.2;
      const boost = 0.7 + 0.25 * pulse(t, tOne + 0.1, 0.45);
      const marks = [[A.side.i.hubMark, COLDG], [A.side.o.hubMark, HOTG], [A.carrierMark, green ? GO : ACC], [A.side.i.wheelMark, COLDG], [A.side.o.wheelMark, HOTG]];
      for (const [m, c] of marks) { m.material.opacity = show; m.visible = show > 0.01; m.material.color.copy(green ? GO : c).multiplyScalar(green ? boost : 1); }
    }

    function updateRoad(t) {
      const sw = sRoad(t), q = pathAt(sw);
      carPose.position.set(q.x, 0, q.z); carPose.rotation.set(0, q.th, 0);
      poseAxle(RA, anglesAt(t, true));

      // the glass move: housing nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.5, T.end, 'inOut');
      setOpacity(RA.houseSolid, solid); RA.houseSolid.depthWrite = false;
      RA.houseSolidMesh.visible = RA.snoutSolid.visible = solid > 0.004;

      // wheels named in the hook; the outer side again on "longer arc"
      RA.matOut.emissiveIntensity = 0.14 + 0.55 * pulse(t, tOuter + 0.15, 0.5) + 0.45 * pulse(t, tLonger + 0.15, 0.5);
      RA.matIn.emissiveIntensity = 0.14 + 0.55 * pulse(t, tInnerOne + 0.15, 0.5) + 0.5 * pulse(t, tSlows + 0.15, 0.5);
      RA.matSpider.emissiveIntensity = 0.14 + 0.5 * pulse(t, tDont + 0.15, 0.5);
      // "one engine drives them both": the gearbox and shaft light, drive flows down the shaft
      const eng = t < T.lock + 0.3 ? window01(t, tEngine, T.lock + 0.3, 0.2, 0.4) : 0;
      RA.boxMat.uniforms.uColor.value.copy(col(C.ghost)).lerp(col(C.accent), eng);
      RA.boxMat.uniforms.uRim.value = 0.5 + 0.6 * eng;
      RA.pinionMat.emissiveIntensity = 0.5 * eng;
      RA.flow.update(t, { speed: 0.9, amount: eng });
      if (t > tBoth) { RA.matIn.emissiveIntensity += 0.35 * pulse(t, tBoth + 0.15, 0.5); RA.matOut.emissiveIntensity += 0.35 * pulse(t, tBoth + 0.15, 0.5); }

      // "a longer arc": each wheel lays its track from the start of the bend
      const inFirst = t < T.diff;
      const trA = inFirst ? window01(t, T.arc - 0.05, T.lock + 0.6, 0.25, 0.4) : 0;
      const sEnd = Math.max(0, sw);
      setRibbon(trailIn, 0, sEnd, H, 0.16, trA);
      setRibbon(trailOut, 0, sEnd, -H, 0.16, trA);
      trailOut.material.color.copy(HOTG).multiplyScalar(1 + 0.8 * pulse(t, tLonger + 0.2, 0.5));
      setRadial(radials[0], 0, trA);
      setRadial(radials[1], sEnd, trA * ramp(t, T.arc, T.arc + 0.3));

      // "lock them on one solid axle": red bar straight through; on "skid" the inner tyre skids
      const lockA = inFirst ? window01(t, tSolid, T.diff + 0.2, 0.15, 0.2) : 0;
      setBar3(lockBar, [H + 0.4, 0, 0], [-H - 0.4, 0, 0], lockA);
      setBar3(lockCore, [H + 0.45, 0, 0], [-H - 0.45, 0, 0], lockA);
      lockBar.material.color.copy(STOPG).multiplyScalar(1 + 0.6 * pulse(t, tSolid + 0.2, 0.4));
      const skA = inFirst && t > tSkid - 0.1 ? ramp(t, tSkid - 0.1, tSkid + 0.1) : 0;
      const sk0 = sRoad(tSkid - 0.1);
      setRibbon(skid, sk0, Math.max(sk0 + 0.03, sw - 0.1), H, 0.5, skA * 0.9);
      setRibbon(skidCore, sk0, Math.max(sk0 + 0.03, sw - 0.1), H, 0.12, skA);
      if (skA > 0) RA.matIn.emissiveIntensity += 0.5 * pulse(t, tSkid + 0.1, 0.4);

      setMarkers(RA, t, true);
      RA.carrierMark.visible = false;   // too small to read at road scale; the wheel and hub marks carry it
      RA.spiderMarks.forEach((m) => { m.visible = false; });
      RA.ringMark.visible = false; RA.pinionMark.visible = false;
    }

    function updateDiff(t) {
      const ang = anglesAt(t, false);
      poseAxle(DA, ang);
      // the drive comes in: flow down the shaft on "the drive goes through"
      const fl = t < T.ring + 0.5 ? window01(t, tDrive, T.ring + 0.5, 0.2, 0.4) : 0;
      DA.flow.update(t, { speed: 0.9, amount: fl });
      DA.pinionMat.emissiveIntensity = 0.45 * fl + 0.4 * pulse(t, tDiffWord + 0.2, 0.5);
      // ring gear, cage, spiders, side gears, shafts named in turn
      DA.ringMat.emissiveIntensity = 0.45 * window01(t, tRing, tCage + 0.1, 0.12, 0.35) + 0.3 * pulse(t, tRing + 0.15, 0.4);
      const cage = window01(t, tCage - 0.05, tSpiders + 0.25, 0.15, 0.35);
      DA.cageMat.uniforms.uColor.value.copy(col(C.ghost)).lerp(col(C.accent), cage);
      DA.cageMat.uniforms.uRim.value = 0.4 + 0.7 * cage; DA.cageMat.uniforms.uOpacity.value = 0.03 + 0.07 * cage;
      DA.matSpider.emissiveIntensity = 0.14 + 0.6 * pulse(t, tSpiders + 0.2, 0.5) + 0.6 * pulse(t, tRoll + 0.15, 0.5) + 0.25 * window01(t, tSpidTurn, T.payoff + 0.2, 0.2, 0.3);
      const sideGlow = 0.6 * pulse(t, tSideGear + 0.2, 0.5), shaftGlow = 0.5 * pulse(t, tShaft + 0.15, 0.5);
      DA.matIn.emissiveIntensity = 0.14 + sideGlow + shaftGlow + 0.5 * pulse(t, tLoses + 0.15, 0.5);
      DA.matOut.emissiveIntensity = 0.14 + sideGlow + shaftGlow + 0.5 * pulse(t, tGains + 0.15, 0.5);
      // spider spin marks while they roll
      const smA = t >= tSpidTurn ? window01(t, tSpidTurn, T.loop + 0.2, 0.15, 0.2) : 0;
      DA.spiderMarks.forEach((m) => { m.visible = smA > 0.01; m.material.opacity = smA; m.material.color.copy(AIRG).multiplyScalar(1 + 0.8 * pulse(t, tRoll + 0.15, 0.45)); });
      DA.ringMark.visible = false; DA.pinionMark.visible = false;
      setMarkers(DA, t, false);
      DA.side.i.wheelMark.visible = DA.side.o.wheelMark.visible = false;

      // meters (payoff): speed of each side against the carrier's level
      const mA = t >= T.payoff - 0.3 ? window01(t, T.payoff - 0.1, T.loop + 0.2, 0.25, 0.2) : 0;
      const r = turnRate(t), hIn = METER.h * (1 - KT * r), hOut = METER.h * (1 + KT * r), hC = METER.h;
      const lost = ramp(t, tLoses, tLoses + 0.35), gain = ramp(t, tGains, tGains + 0.35);
      for (const m of meterBg) { m.visible = mA > 0.01; m.position.set(m.userData.sx * METER.x, METER.y0 + 0.9, METER.z); m.scale.y = 1.8; m.material.uniforms.uOpacity.value = 0.08 * mA; m.material.uniforms.uRim.value = 0.3 * mA; }
      const y0 = METER.y0;
      setBar3(meterIn, [METER.x, y0, METER.z + 0.05], [METER.x, y0 + hIn, METER.z + 0.05], mA);
      setBar3(meterOut, [-METER.x, y0, METER.z + 0.05], [-METER.x, y0 + hC, METER.z + 0.05], mA);
      // "loses": the missing part of the inner bar flashes as an outline; "gains": the same height lights on top of the outer bar
      setBar3(meterLost, [METER.x, y0 + hIn, METER.z + 0.05], [METER.x, y0 + hC, METER.z + 0.05], mA * lost * 0.35 * (1 + pulse(t, tLoses + 0.2, 0.4)));
      setBar3(meterGain, [-METER.x, y0 + hC, METER.z + 0.08], [-METER.x, y0 + hOut, METER.z + 0.08], mA * (0.55 + 0.45 * gain));
      meterGain.material.color.copy(HOTG).multiplyScalar(1 + 0.9 * pulse(t, tGains + 0.2, 0.45));
      setBar3(meterLevel, [METER.x + 0.3, y0 + hC, METER.z + 0.1], [-METER.x - 0.3, y0 + hC, METER.z + 0.1], mA * 0.9);
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    S(0.0, 'turn', -15, { dur: 1.6 });
    S(tOuter + 0.1, 'tick', -12, { pitch: 1.15 });
    S(tInnerOne + 0.1, 'tick', -12, { pitch: 0.9 });
    S(T.arc + 0.2, 'whoosh', -15, { dur: 0.8 });
    S(tLonger + 0.15, 'tick', -11, { pitch: 1.25 });
    S(tEngine + 0.05, 'turn', -12, { dur: 0.8 });
    S(tBoth + 0.1, 'tick', -12, { pitch: 1.1 });
    S(tSolid + 0.05, 'thunk', -9);
    S(tSkid + 0.02, 'buzz', -11);
    S(tSkid + 0.05, 'slide', -13, { dur: 0.6 });
    cutWhoosh(T.diff);
    S(tDrive + 0.1, 'turn', -13, { dur: 0.9 });
    S(tDiffWord, 'pop', -11);
    S(tRing, 'pop', -11);
    S(tCage + 0.1, 'tick', -12);
    S(tSpiders, 'pop', -11);
    S(tSideGear, 'pop', -11);
    S(tShaft + 0.1, 'tick', -12, { pitch: 1.1 });
    cutWhoosh(T.straight);
    S(tDont + 0.15, 'click', -12);
    S(tOne + 0.1, 'ding', -11);
    S(tSlows + 0.1, 'slide', -14, { dur: 0.6, reverse: true });
    cutWhoosh(tSpidTurn);
    S(tRoll + 0.05, 'turn', -11, { dur: 0.8 });
    // spider teeth: a soft tick each time a spider tooth passes, while they roll in the diff set
    {
      let prev = null;
      for (let t = tSpidTurn + 0.05; t < T.loop - 0.05; t += 1 / 120) {
        const a = anglesAt(t, false), k = Math.floor(((a.c - a.i) * NS) / (2 * Math.PI));
        if (prev !== null && k !== prev) S(t, 'tick', -20, { pitch: 1.3 });
        prev = k;
      }
    }
    S(tLoses + 0.2, 'tick', -11, { pitch: 0.85 });
    S(tGains + 0.2, 'ding', -9, { pitch: 1.19 });
    cutWhoosh(T.loop);
    S(T.loop + 0.5, 'whoosh', -14, { dur: 1.0 });

    return { update, sounds };
  },
};
