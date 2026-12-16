// Episode 021 — why a road sign glows for the driver: corner-cube prisms send light straight back.
// Two "sets" share the stage and are joined by whip-pans:
//   road  — a car with its headlights on and a road sign on a post ahead of it. The sign's face is a
//           field of tiny corner-cube prisms under a clear top film (the glass move). Light pulses run
//           from the headlights to the sign and straight back. How bright the sign looks is computed
//           from where the camera stands: bright when the camera is behind the headlights, dull from the side.
//   prism — one prism, very large: the inside corner of a box (three walls at right angles). A light ray
//           is traced through it exactly: each wall flips one direction, so after three it leaves parallel
//           to the way it came in. With only one wall (a tilted mirror) the same ray goes off to the side.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, corner: cue('corner') - 0.08, problem: cue('problem') - 0.08, bounce: cue('bounce') - 0.08,
      turn: cue('turn') - 0.08, payoff: cue('payoff') - 0.08, eyes: cue('eyes') - 0.08, side: cue('side') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    // hook: the headlights blink off on "no light" (the sign goes dark), back on at "it"
    const tOff = cue('hook:no') - 0.05, tOn = cue('hook:it') - 0.05;
    // part: push in to the face; a sweep across the cells on "thousands"; blue on "prisms"
    const tThousands = cue('part:thousands') - 0.05, tTiny = cue('part:tiny') - 0.05, tPrisms = cue('part:prisms') - 0.05;
    // corner: the walls pulse on "shaped", the corner point on "inside corner", the box outline on "box"
    const tShaped = cue('corner:shaped') - 0.05, tInside = cue('corner:inside') - 0.05, tBox = cue('corner:box') - 0.08;
    // problem: two walls fade away ("tilted mirror"); the ray bounces off the one wall and away
    const tTilted = cue('problem:tilted') - 0.05, tMirror = cue('problem:mirror') - 0.05;
    const tPFire = cue('problem:just') - 0.05, tPHit = cue('problem:headlights') + 0.05, tPSide = cue('problem:side') + 0.05;
    // bounce: the walls come back on "corner"; hits on "wall", "next", "third"
    const tWallsBack = cue('bounce:corner') - 0.1;
    const tFire = cue('bounce:light') - 0.25, tHit1 = cue('bounce:wall') + 0.02, tHit2 = cue('bounce:next') + 0.02, tHit3 = cue('bounce:third') + 0.04;
    // turn: three hit rings on "three bounces"; in/out arrows on "turn"; out ray green on "around"
    const tThree = cue('turn:three') - 0.02, tTurn = cue('turn:turn') - 0.05, tAround = cue('turn:around') - 0.02;
    // payoff (road set): a light packet flies back to the car; green rings on "car"
    const tStraight = cue('payoff:straight') - 0.05, tCar = cue('payoff:car') + 0.12;
    // eyes / side / loop
    const tEyes = cue('eyes:eyes') - 0.05, tHeads = cue('eyes:headlights') - 0.05, tBlazes = cue('eyes:blazes') - 0.05;
    const tSidewalk = cue('side:sidewalk') - 0.1, tDull = cue('side:dull') - 0.05;
    const tLights = cue('loop:lights') - 0.05;

    const setAt = (t) => (t < T.corner ? 'road' : t < T.payoff ? 'prism' : 'road');

    // ================================================================== ROAD SET
    const road = new THREE.Group(); scene.add(road);
    // --- the car (faces -z), simple and neutral
    const CAR = { body: mat.plastic('#5d6880', 0.42), roof: mat.plastic('#4c566c', 0.45), glass: mat.ghost(C.ghost, 0.1, 0.55), tyre: mat.rubber() };
    { const b = P.box(1.36, 0.44, 2.5, CAR.body, 0.12); b.position.set(0, 0.5, 0); road.add(b); }
    { const b = P.box(1.3, 0.12, 0.9, CAR.body, 0.05); b.position.set(0, 0.74, -0.78); road.add(b); }          // bonnet lip
    { const g = P.box(1.18, 0.4, 1.22, CAR.glass, 0.1); g.position.set(0, 0.93, 0.2); g.castShadow = false; road.add(g); }
    { const r = P.box(1.16, 0.07, 0.98, CAR.roof, 0.03); r.position.set(0, 1.15, 0.26); road.add(r); }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const w = P.mesh(new THREE.CylinderGeometry(0.27, 0.27, 0.2, 40), CAR.tyre); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.64, 0.27, sz * 0.8); road.add(w);
    }
    const HEAD = [V3(-0.45, 0.55, -1.27), V3(0.45, 0.55, -1.27)];
    const headMat = new THREE.MeshBasicMaterial({ color: col('#fff1c9').multiplyScalar(1.6), toneMapped: false });
    HEAD.forEach((h) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.04), headMat); m.position.copy(h); road.add(m); });
    const EYE = V3(-0.3, 1.0, 0.05);                       // the driver's eye point (no person drawn: a marker only)

    // --- the sign on its post, turned to face the car
    const SC = V3(0.95, 1.6, -5.1);
    const SIGN_RY = Math.atan2(-SC.x, -SC.z) ;            // normal points back toward the car
    const sign = new THREE.Group(); sign.position.copy(SC); sign.rotation.y = SIGN_RY; road.add(sign);
    const SW = 1.76, SH = 1.2;
    { const post = P.mesh(new THREE.CylinderGeometry(0.05, 0.05, SC.y - 0.2, 24), mat.steel()); post.position.set(0, -(SC.y - 0.2) / 2 - 0.1 + 0.0, -0.1); sign.add(post); }
    { const back = P.box(SW + 0.1, SH + 0.1, 0.05, mat.darkSteel(), 0.03); back.position.z = -0.04; sign.add(back); }
    // the prisms: a field of corner cubes, each the inside corner of a small box, open toward the car.
    const DIAG = V3(1, 1, 1).normalize();
    const qCell = new THREE.Quaternion().setFromUnitVectors(DIAG, V3(0, 0, 1));
    function cornerGeometry(s) {
      // three unit squares in the planes x=0, y=0, z=0 (inside faces of a cube corner), scaled by s
      const quads = [
        [[0, 0, 0], [0, 1, 0], [0, 1, 1], [0, 0, 1], [1, 0, 0]],
        [[0, 0, 0], [0, 0, 1], [1, 0, 1], [1, 0, 0], [0, 1, 0]],
        [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1]],
      ];
      const pos = [], nor = [];
      for (const [a, b, c, d, n] of quads) for (const p of [a, b, c, a, c, d]) { pos.push(p[0] * s, p[1] * s, p[2] * s); nor.push(...n); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return g;
    }
    const CELL = 0.085;
    const cellGeo = cornerGeometry(CELL); cellGeo.applyQuaternion(qCell);
    const cellPts = [];
    const HR = CELL * Math.sqrt(2 / 3);                   // hexagon radius of one cell, seen face-on
    for (let a = -30; a <= 30; a++) for (let b = -30; b <= 30; b++) {
      const p = V3(a, b, -a - b).multiplyScalar(CELL).applyQuaternion(qCell);
      if (Math.abs(p.x) < SW / 2 - HR && Math.abs(p.y) < SH / 2 - HR * 0.9) cellPts.push(p);
    }
    const prismMat = mat.plastic('#cfe4f6', 0.35, { side: THREE.DoubleSide });
    prismMat.emissive = col('#fff6e0'); prismMat.emissiveIntensity = 0;
    const cells = new THREE.InstancedMesh(cellGeo, prismMat, cellPts.length); cells.castShadow = false; cells.receiveShadow = true;
    { const d = new THREE.Object3D(); cellPts.forEach((p, i) => { d.position.copy(p); d.updateMatrix(); cells.setMatrixAt(i, d.matrix); cells.setColorAt(i, col('#ffffff')); }); }
    sign.add(cells);
    // rim of the sign
    const rimMat = mat.plastic('#2a3040', 0.5);
    for (const [w, h, x, y] of [[SW + 0.1, 0.07, 0, SH / 2 + 0.015], [SW + 0.1, 0.07, 0, -SH / 2 - 0.015], [0.07, SH + 0.1, SW / 2 + 0.015, 0], [0.07, SH + 0.1, -SW / 2 - 0.015, 0]]) {
      const r = P.box(w, h, 0.16, rimMat, 0.02); r.position.set(x, y, 0.04); sign.add(r);
    }
    // the retro-reflected glow (how bright the face looks from the camera); unlit, drawn just above the cells
    const glowMat = new THREE.MeshBasicMaterial({ color: col('#fff4d6').multiplyScalar(1.25), transparent: true, opacity: 0, depthWrite: false, toneMapped: false });
    const glowQuad = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), glowMat); glowQuad.position.z = 0.115; glowQuad.renderOrder = 4; sign.add(glowQuad);
    // the top film: white and nearly solid at frame 0, clear by 0.6 s (the glass move), plus a faint glass skin
    const filmMat = mat.plastic('#eef2f7', 0.4, { transparent: true });
    const film = P.box(SW, SH, 0.012, filmMat, 0.004); film.position.z = 0.125; film.castShadow = false; film.renderOrder = 5; sign.add(film);
    { const g = P.box(SW, SH, 0.012, mat.ghost(C.ghost, 0.04, 0.4), 0.004); g.position.z = 0.127; g.castShadow = false; g.renderOrder = 6; sign.add(g); }
    // the symbol: a dark chevron printed on the film
    const chev = [[-0.32, 0.42], [-0.1, 0.42], [0.26, 0.0], [-0.1, -0.42], [-0.32, -0.42], [0.04, 0.0]];
    { const m = P.extrude(chev, 0.012, mat.plastic('#1c2232', 0.6), { bevel: 0.004 }); m.position.z = 0.138; m.castShadow = false; m.renderOrder = 7; sign.add(m); }

    // --- the light: pulses from each headlight to the sign and straight back
    sign.updateMatrixWorld(true);
    const onSign = (x, y) => sign.localToWorld(V3(x, y, 0.12));
    const TGT = [onSign(-0.42, -0.1), onSign(0.38, 0.12)];
    const lineCurve = (a, b) => new THREE.LineCurve3(a.clone(), b.clone());
    const UPV = V3(0, 0.06, 0);
    const outFlows = HEAD.map((h, i) => { const f = P.flow(lineCurve(h, TGT[i]), { count: 9, size: 0.045, color: C.hot, intensity: 2.0 }); f.renderOrder = 9; road.add(f); return f; });
    const backFlows = HEAD.map((h, i) => { const f = P.flow(lineCurve(TGT[i].clone().add(UPV), h.clone().add(UPV)), { count: 9, size: 0.045, color: C.hot, intensity: 2.0 }); f.renderOrder = 9; road.add(f); return f; });
    // faint beams (annotation) under the pulses
    const beamMats = [];
    const beams = HEAD.map((h, i) => {
      const m = new THREE.MeshBasicMaterial({ color: col(C.hot).multiplyScalar(1.4), transparent: true, opacity: 0.2, depthWrite: false, toneMapped: false }); beamMats.push(m);
      const L = h.distanceTo(TGT[i]);
      const b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, L, 8), m);
      b.position.copy(h).lerp(TGT[i], 0.5); b.quaternion.setFromUnitVectors(V3(0, 1, 0), TGT[i].clone().sub(h).normalize()); b.renderOrder = 8; road.add(b);
      return b;
    });
    // the hero packet for the payoff, green rings at the headlights, the eye marker
    const packetMat = new THREE.MeshBasicMaterial({ color: col(C.hot).multiplyScalar(2.3), transparent: true, toneMapped: false });
    const packets = HEAD.map(() => { const s = new THREE.Mesh(new THREE.SphereGeometry(0.085, 20, 14), packetMat); s.renderOrder = 10; road.add(s); return s; });
    const ringMats = HEAD.map(() => mat.glow());
    const rings = HEAD.map((h, i) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 10, 48), ringMats[i]); r.position.copy(h).add(V3(0, 0, -0.03)); r.renderOrder = 12; road.add(r); return r; });
    const eyeMat = mat.glow();
    const eyeDot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), eyeMat); eyeDot.position.copy(EYE); eyeDot.renderOrder = 12; road.add(eyeDot);
    const eyeRingMat = mat.glow();
    const eyeRing = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.018, 10, 48), eyeRingMat); eyeRing.position.copy(EYE); eyeRing.renderOrder = 12; road.add(eyeRing);

    // ================================================================== PRISM SET
    // One corner cube, in its own units: walls on the planes x=0, y=0 (the floor), z=0, size S.
    const prism = new THREE.Group(); prism.rotation.y = -Math.PI / 4; scene.add(prism);   // open corner faces the camera (+z)
    const S = 2.0, TH = 0.06;
    const wallMats = [0, 1, 2].map(() => { const m = mat.signal(C.cold, 0.08); m.color = col('#7fc3f2'); m.transparent = true; return m; });
    const walls = [
      P.box(TH, S, S, wallMats[0], 0.02), P.box(S, TH, S, wallMats[1], 0.02), P.box(S, S, TH, wallMats[2], 0.02),
    ];
    walls[0].position.set(-TH / 2, S / 2, S / 2); walls[1].position.set(S / 2, -TH / 2, S / 2); walls[2].position.set(S / 2, S / 2, -TH / 2);
    walls.forEach((w) => prism.add(w));
    // the box the corner belongs to (shown on "box")
    const boxMat = mat.ghost(C.ghost, 0.0, 0.0);
    const boxG = P.box(S, S, S, boxMat, 0.02); boxG.position.set(S / 2, S / 2, S / 2); boxG.castShadow = false; boxG.renderOrder = 3; prism.add(boxG);
    const edgeMat = mat.glow();
    const boxEdges = new THREE.Group(); prism.add(boxEdges);
    for (const [ax, a, b] of [['x', 0, S], ['x', S, 0], ['x', S, S], ['y', 0, S], ['y', S, 0], ['y', S, S], ['z', 0, S], ['z', S, 0], ['z', S, S]]) {
      const e = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, S, 8), edgeMat); e.renderOrder = 4;
      if (ax === 'x') { e.rotation.z = Math.PI / 2; e.position.set(S / 2, a, b); }
      if (ax === 'y') { e.position.set(a, S / 2, b); }
      if (ax === 'z') { e.rotation.x = Math.PI / 2; e.position.set(a, b, S / 2); }
      boxEdges.add(e);
    }
    const cornerMat = mat.glow();
    const cornerDot = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), cornerMat); cornerDot.renderOrder = 12; prism.add(cornerDot);

    // the ray, traced exactly: d = incoming direction; each wall flips one component
    const D = V3(-0.55, -0.45, -0.7).normalize();
    const H1 = V3(0.5, 1.1, 0);                                         // first hit: the back wall (z = 0)
    const d1 = V3(D.x, D.y, -D.z);
    const H2 = H1.clone().addScaledVector(d1, -H1.x / d1.x);            // second: the side wall (x = 0)
    const d2 = V3(-d1.x, d1.y, d1.z);
    const H3 = H2.clone().addScaledVector(d2, -H2.y / d2.y);            // third: the floor (y = 0)
    const d3 = V3(d2.x, -d2.y, d2.z);                                    // = -D: straight back
    const START = H1.clone().addScaledVector(D, -3.2);
    const OUT = H3.clone().addScaledVector(d3, 3.4);
    const MISS = H1.clone().addScaledVector(d1, 3.0);                   // one wall only: away to the side
    const pathIn = [START, H1, H2, H3, OUT];
    const pathMiss = [START, H1, MISS];
    const cum = (pts) => pts.reduce((a, p, i) => (i ? [...a, a[i - 1] + p.distanceTo(pts[i - 1])] : [0]), []);
    const cumIn = cum(pathIn), cumMiss = cum(pathMiss);
    const rayCore = col(C.hot).multiplyScalar(2.1), rayGreen = col(C.go).multiplyScalar(1.9);
    function makeRay(nSeg) {
      const segs = [];
      for (let i = 0; i < nSeg; i++) {
        const cm = mat.glow(), hm = mat.glow();
        const core = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1, 12), cm); core.renderOrder = 11;
        const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 16), hm); halo.renderOrder = 10;
        prism.add(core, halo); segs.push({ core, halo, cm, hm });
      }
      const headM = mat.glow();
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.075, 18, 12), headM); head.renderOrder = 12; prism.add(head);
      return { segs, head, headM };
    }
    const rayA = makeRay(4), rayB = makeRay(2);
    const Y = V3(0, 1, 0);
    function drawRay(ray, pts, cs, dist, alpha, colorAt) {
      ray.segs.forEach((s, i) => {
        const a = pts[i], b = pts[i + 1];
        const L = Math.min(Math.max(dist - cs[i], 0), cs[i + 1] - cs[i]);
        const vis = L > 1e-3 && alpha > 0.01;
        for (const [m, mm, k] of [[s.core, s.cm, 1], [s.halo, s.hm, 0.28]]) {
          m.visible = vis; if (!vis) continue;
          const dir = b.clone().sub(a).normalize();
          m.position.copy(a).addScaledVector(dir, L / 2); m.quaternion.setFromUnitVectors(Y, dir); m.scale.set(1, L, 1);
          mm.color.copy(colorAt(i)); mm.opacity = alpha * k;
        }
      });
      // head: the front of the light
      let hp = null, hi = 0;
      for (let i = 0; i < pts.length - 1; i++) if (dist >= cs[i] && dist <= cs[i + 1]) { hp = pts[i].clone().lerp(pts[i + 1], (dist - cs[i]) / (cs[i + 1] - cs[i])); hi = i; }
      ray.head.visible = !!hp && alpha > 0.01 && dist < cs[cs.length - 1] - 0.02;
      if (hp) { ray.head.position.copy(hp); ray.headM.color.copy(colorAt(hi)); ray.headM.opacity = alpha; }
    }
    // hit rings (turn line) and the red stop marker (problem line)
    const hitRings = [H1, H2, H3].map((h, i) => {
      const m = mat.glow(); const r = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.022, 10, 48), m);
      r.position.copy(h); r.quaternion.setFromUnitVectors(V3(0, 0, 1), [V3(0, 0, 1), V3(1, 0, 0), V3(0, 1, 0)][i]); r.renderOrder = 13; prism.add(r);
      return { r, m };
    });
    const stopMat = mat.glow(), stopCore = mat.glow();
    const stopBar = new THREE.Group(); prism.add(stopBar); stopBar.position.copy(MISS);
    { const a = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.03), stopMat); a.rotation.z = Math.PI / 4; a.renderOrder = 14; stopBar.add(a);
      const b = a.clone(); b.rotation.z = -Math.PI / 4; stopBar.add(b);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.03, 0.035), stopCore); c.rotation.z = Math.PI / 4; c.renderOrder = 15; stopBar.add(c);
      const e = c.clone(); e.rotation.z = -Math.PI / 4; stopBar.add(e); }
    // in / out direction arrows (turn line)
    const inArrMat = mat.emissive(C.hot, 2.0), outArrMat = mat.emissive(C.go, 1.9);
    const inArr = P.arrow(inArrMat, { shaft: 0.04, head: 0.12, headLength: 0.26 }); inArr.renderOrder = 13; prism.add(inArr);
    const outArr = P.arrow(outArrMat, { shaft: 0.04, head: 0.12, headLength: 0.26 }); outArr.renderOrder = 13; prism.add(outArr);
    const IN_A = START.clone().addScaledVector(D, -0.2), IN_B = START.clone().addScaledVector(D, 1.3);
    const OUT_A = OUT.clone().addScaledVector(d3, -1.5), OUT_B = OUT.clone().addScaledVector(d3, 0.1);
    prism.updateMatrixWorld(true);
    const pw = (v) => prism.localToWorld(v.clone());

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY ONLY FOR'], [['DRIVERS?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:inside') + 0.15, size: 108, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 108 });
    overlay.label({ text: 'Prisms', color: C.cold, anchor: () => sign.localToWorld(V3(-0.5, 0.33, 0.1)), at: [300, 430], from: tPrisms, to: T.corner - 0.15 });
    overlay.label({ text: 'Mirror', anchor: () => pw(V3(1.45, 1.55, 0.02)), at: [800, 430], from: tMirror, to: tWallsBack - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.5, 0.95, -2.7], width: 4.2, az: -6, el: 12 };
    const FACE = { center: [SC.x - 0.05, SC.y, SC.z], width: 1.5, az: -34, el: 10 };
    const PR = (az, el, w, c = [0.0, 0.85, 0.95]) => ({ center: c, width: w, az, el });
    const SIDE_P = { center: [0.3, 0.95, -2.3], width: 6.3, az: -66, el: 20 };
    const EYES = { center: [0.55, 1.3, -3.4], width: 3.4, az: -7, el: 11 };
    const WALK = { center: [0.7, 1.25, -3.6], width: 3.4, az: 52, el: 8 };
    const shots = [
      [0, OPEN],
      [tOn, { center: [0.55, 1.0, -2.9], width: 3.95, az: -7, el: 12 }, 'inOut'],
      [T.part + 0.1, { center: [0.6, 1.05, -3.0], width: 3.8, az: -10, el: 12 }, 'linear'],
      [(T.part + tThousands) / 2 + 0.1, { center: [0.85, 1.45, -4.3], width: 2.6, az: -16, el: 24 }, 'inOut'],
      [tThousands + 0.3, { ...FACE, width: 1.9, az: -26, el: 12 }, 'inOut'],
      [tPrisms + 0.3, FACE, 'inOut'],
      ...whipOut(T.corner, { ...FACE, width: 1.45, az: -36 }, -40),
      ...whipIn(T.corner, PR(14, 30, 4.4), 45),
      [tInside, PR(8, 28, 4.0), 'inOut'],
      [tBox + 0.4, PR(2, 30, 4.5), 'inOut'],
      [T.problem + 0.1, PR(0, 30, 4.6), 'linear'],
      [tPHit, PR(-6, 26, 5.2, [0.0, 0.9, 1.3]), 'inOut'],
      [tPSide + 0.15, PR(-8, 26, 5.4, [0.0, 0.9, 1.4]), 'inOut'],
      [tWallsBack + 0.2, PR(-4, 30, 4.8), 'inOut'],
      [tHit1, PR(4, 28, 4.6), 'inOut'],
      [tHit3 + 0.3, PR(10, 30, 4.8), 'inOut'],
      [tTurn, PR(62, 18, 6.0, [0.3, 1.0, 1.2]), 'inOut'],
      [Math.min(tAround + 0.4, T.payoff - 0.25), PR(74, 14, 6.2, [0.3, 1.0, 1.3]), 'inOut'],
      ...whipOut(T.payoff, PR(76, 14, 6.2, [0.3, 1.0, 1.3]), 40),
      ...whipIn(T.payoff, SIDE_P, -45),
      [tCar + 0.1, { ...SIDE_P, az: -60, width: 6.0 }, 'inOut'],
      [T.eyes + 0.2, { ...SIDE_P, az: -55, width: 5.9 }, 'linear'],
      [tHeads, EYES, 'inOut'],
      [tBlazes + 0.6, { ...EYES, width: 3.15, az: -6 }, 'inOut'],
      [T.side + 0.05, { ...EYES, width: 3.2, az: -5 }, 'linear'],
      [tDull, WALK, 'inOut'],
      [T.loop, { ...WALK, az: 46 }, 'linear'],
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // how bright the sign looks from where the camera is: light comes back only toward the car
    const signN = V3(Math.sin(SIGN_RY), 0, Math.cos(SIGN_RY));
    const azOf = (v) => Math.atan2(v.x, v.z);
    const toCar = V3(0, 0.8, -0.6).sub(SC);
    const AZ_CAR = azOf(toCar);
    const headOn = (t) => (t < 2.9 ? 1 - ramp(t, tOff, tOff + 0.12, 'linear') * (1 - ramp(t, tOn, tOn + 0.15, 'linear')) : 1);
    void signN;

    // ------------------------------------------------------------------ per-frame
    const YEL = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(1.9), RED = col(C.stop).multiplyScalar(1.9);
    const tmpC = new THREE.Color();
    function update(t) {
      const set = setAt(t);
      road.visible = set === 'road'; prism.visible = set === 'prism';
      stage.floor.position.y = set === 'road' ? 0 : -0.35;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tPSide, 0.03, 0.35) + shake(t, tCar, 0.03, 0.35);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (set === 'road') {
        stage.aimKey([0.4, 0.8, -2.5], 4.6, [3.5, 7.5, 5]);
        // the glass move on the sign's top film
        const solid = t < 3 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.5, T.end, 'inOut');
        setOpacity(filmMat, solid); film.visible = solid > 0.004;
        // headlights: on, except the blink in the hook
        const on = headOn(t);
        headMat.color.copy(col('#fff1c9')).multiplyScalar(0.25 + 1.35 * on);
        // brightness seen from the camera
        const camAz = azOf(camera.position.clone().sub(SC));
        let dAz = Math.abs(camAz - AZ_CAR); if (dAz > Math.PI) dAz = 2 * Math.PI - dAz;
        const seen = Math.exp(-Math.pow((dAz * 180 / Math.PI) / 16, 2));
        const blaze = 1 + 0.35 * pulse(t, tBlazes + 0.25, 0.7) + 0.3 * pulse(t, tLights + 0.2, 0.6);
        const bright = clamp(seen * on * blaze, 0, 1.3);
        glowMat.opacity = 0.62 * bright;
        prismMat.emissiveIntensity = 0.55 * bright;
        // the prisms: a sweep across the cells on "thousands", blue on "prisms"
        const sweepU = ramp(t, tThousands, tTiny + 0.3, 'linear');
        const blue = window01(t, tPrisms - 0.05, T.corner - 0.1, 0.25, 0.2);
        const n = cellPts.length;
        for (let i = 0; i < n; i++) {
          const p = cellPts[i];
          const u = (p.x / SW + 0.5) * 0.7 + (0.5 - p.y / SH) * 0.3;
          const w = t > tThousands && t < tPrisms + 0.2 ? pulse(sweepU, u, 0.12) : 0;
          tmpC.set('#ffffff').lerp(col(C.cold), 0.75 * blue + 0.5 * w);
          if (w > 0) tmpC.lerp(col('#ffffff'), 0).multiplyScalar(1 + 0.6 * w);
          cells.setColorAt(i, tmpC);
        }
        cells.instanceColor.needsUpdate = true;
        // pulses out and back (always running while the headlights are on)
        const away = t >= T.part && t < T.corner ? ramp(t, T.part + 0.05, T.part + 0.55, 'linear') : 0;   // pulses step aside for the close-up
        const amt = on > 0.5 && away < 0.5 ? 1 : 0;
        outFlows.forEach((f, i) => f.update(t, { speed: 0.42, amount: amt, phase: i * 0.37 }));
        backFlows.forEach((f, i) => f.update(t, { speed: 0.42, amount: amt, phase: i * 0.37 + 0.5 }));
        beamMats.forEach((m) => { m.opacity = 0.22 * on * (1 - away); });
        beams.forEach((b) => { b.visible = on * (1 - away) > 0.05; });
        // payoff: the hero packets fly straight back to the headlights; green rings on "car"
        const pk = t >= T.payoff && t < tCar + 0.1 ? ramp(t, tStraight, tCar, 'inOut') : -1;
        packets.forEach((p, i) => {
          p.visible = pk >= 0 && pk < 1;
          if (p.visible) p.position.copy(TGT[i]).add(UPV).lerp(HEAD[i].clone().add(UPV), pk);
        });
        packetMat.opacity = 1;
        const gr = t >= T.payoff && t < T.side ? pulse(t, tCar + 0.12, 0.75) + 0.5 * pulse(t, tHeads + 0.25, 0.6) : 0;
        rings.forEach((r, i) => { ringMats[i].color.copy(t < T.eyes ? GREEN : YEL); ringMats[i].opacity = gr; r.visible = gr > 0.02; r.scale.setScalar(1 + 0.4 * (1 - gr)); });
        // the driver's eye point (eyes line)
        const ey = t >= T.eyes && t < T.side + 0.3 ? window01(t, tEyes, T.side + 0.3, 0.2, 0.3) : 0;
        eyeMat.color.copy(YEL); eyeMat.opacity = ey; eyeDot.visible = ey > 0.02;
        const er = pulse(t, tEyes + 0.25, 0.55);
        eyeRingMat.color.copy(YEL); eyeRingMat.opacity = er; eyeRing.visible = er > 0.02; eyeRing.scale.setScalar(1 + 0.8 * (1 - er));
        eyeRing.lookAt(camera.position);
        rings.forEach((r) => r.lookAt(camera.position));
      } else {
        stage.aimKey([0.6, 0.6, 0.6], 3.4, [3.0, 7.5, 6.5]);
        // walls: pulse on "shaped"; two of them fade for the "tilted mirror" and come back on "corner"
        const gone = t >= T.problem && t < T.bounce ? ramp(t, tTilted, tTilted + 0.45) : (t >= T.bounce ? 1 - ramp(t, tWallsBack, tWallsBack + 0.4, 'outBack') : 0);
        [0, 1].forEach((k) => { setOpacity(wallMats[k], 1 - 0.88 * clamp(gone)); walls[k].castShadow = gone < 0.5; });
        const seeThrough = t >= T.turn ? ramp(t, tThree, tTurn, 'inOut') : 0;
        setOpacity(wallMats[2], 1 - 0.7 * seeThrough); walls[2].castShadow = seeThrough < 0.5;
        const hitGlow = (k) => [tHit1, tHit2, tHit3].map((h, j) => (j === k && t >= T.bounce ? pulse(t, h + 0.08, 0.5) : 0))[k];
        wallMats.forEach((m, k) => {
          const shaped = pulse(t, tShaped + 0.15 + k * 0.12, 0.45);
          const mirror = k === 2 ? window01(t, tMirror - 0.05, tWallsBack, 0.25, 0.25) * 0.35 + (t < T.bounce ? pulse(t, tPHit + 0.05, 0.5) : 0) : 0;
          const hit = hitGlow(k);
          const y = Math.max(mirror, hit);
          m.emissive.copy(col(C.cold)).lerp(col(C.accent), clamp(y * 1.5));
          m.emissiveIntensity = 0.08 + 0.5 * shaped + 0.8 * y;
        });
        // the corner point and the box it belongs to
        const cd = pulse(t, tInside + 0.25, 0.6);
        cornerMat.color.copy(YEL); cornerMat.opacity = cd; cornerDot.visible = cd > 0.02; cornerDot.scale.setScalar(1 + 0.5 * cd);
        const bx = t < T.problem ? window01(t, tBox, T.problem + 0.1, 0.3, 0.45) : 0;
        boxMat.uniforms.uOpacity.value = 0.05 * bx; boxMat.uniforms.uRim.value = 0.3 * bx; boxG.visible = bx > 0.01;
        edgeMat.color.copy(col(C.ghost)).multiplyScalar(1.3); edgeMat.opacity = 0.8 * bx; boxEdges.visible = bx > 0.01;
        // problem: the ray off one wall, away to the side
        const missOn = t >= T.problem && t < T.bounce ? 1 - ramp(t, tWallsBack - 0.25, tWallsBack + 0.15, 'linear') : 0;
        const dMiss = kf(t, [[tPFire, 0], [tPHit, cumMiss[1], 'linear'], [tPSide, cumMiss[2], 'outQuad']]);
        drawRay(rayB, pathMiss, cumMiss, missOn > 0 ? dMiss : 0, missOn, (i) => (i === 1 && t > tPSide ? rayCore.clone().lerp(RED, ramp(t, tPSide, tPSide + 0.2)) : rayCore));
        const st = missOn * ramp(t, tPSide - 0.02, tPSide + 0.12, 'outBack');
        stopMat.color.copy(RED); stopMat.opacity = st; stopCore.color.copy(col('#ffffff').multiplyScalar(1.2)); stopCore.opacity = st;
        stopBar.quaternion.copy(camera.quaternion).premultiply(prism.quaternion.clone().invert());
        // bounce: the full path through the corner
        const vOut = 4.0;
        const dIn = t >= T.bounce ? kf(t, [[tFire, 0], [tHit1, cumIn[1], 'linear'], [tHit2, cumIn[2], 'linear'], [tHit3, cumIn[3], 'linear'], [tHit3 + (cumIn[4] - cumIn[3]) / vOut, cumIn[4], 'linear']]) : 0;
        const green = ramp(t, tAround, tAround + 0.3);
        drawRay(rayA, pathIn, cumIn, dIn, t >= T.bounce ? 1 : 0, (i) => (i === 3 ? rayCore.clone().lerp(rayGreen, green) : rayCore));
        // turn: rings on the three hits, then the in/out arrows
        hitRings.forEach(({ r, m }, i) => {
          const a = t >= T.turn ? pulse(t, tThree + 0.12 + i * 0.2, 0.42) : 0;
          m.color.copy(YEL); m.opacity = a; r.visible = a > 0.02; r.scale.setScalar(1 + 0.5 * (1 - a));
        });
        const arr = t >= T.turn ? ramp(t, tTurn, tTurn + 0.4, 'outCubic') : 0;
        inArr.setFromTo(IN_A, IN_B, arr); outArr.setFromTo(OUT_A, OUT_B, t >= T.turn ? ramp(t, tTurn + 0.25, tTurn + 0.65, 'outCubic') : 0);
        outArrMat.color.copy(col(C.hot)).multiplyScalar(2.0).lerp(GREEN, green);
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tOff, 'click', -12, { pitch: 1.2 });
    SND(tOn, 'click', -12, { pitch: 1.4 });
    SND(tOn + 0.12, 'shimmer', -15);
    SND(tThousands - 0.05, 'slide', -17, { dur: 1.2 });
    for (let i = 0; i < 7; i++) SND(lerp(tThousands, tTiny + 0.2, i / 6), 'tick', -17 + i * 0.3, { pitch: 1.0 + i * 0.08, pan: -0.5 + i * 0.16 });
    SND(tPrisms + 0.1, 'pop', -12, { pitch: 1.05 });
    cutWhoosh(T.corner);
    [0, 1, 2].forEach((k) => SND(tShaped + 0.15 + k * 0.12, 'tick', -14, { pitch: 1.1 + k * 0.15 }));
    SND(tInside + 0.25, 'pop', -13, { pitch: 1.3 });
    SND(tBox + 0.05, 'shimmer', -16);
    SND(tTilted + 0.1, 'slide', -16, { dur: 0.45 });
    SND(tMirror + 0.05, 'pop', -12);
    SND(tPFire, 'whoosh', -15, { dur: 0.5 });
    SND(tPHit, 'tick', -12, { pitch: 1.2 });
    SND(tPSide + 0.05, 'buzz', -13, { pitch: 1.0 });
    SND(tWallsBack + 0.1, 'clunk', -14, { pitch: 1.2 });
    SND(tFire, 'whoosh', -15, { dur: 0.45 });
    [tHit1, tHit2, tHit3].forEach((h, i) => SND(h, 'tick', -11, { pitch: 1.2 + i * 0.25 }));
    SND(tHit3 + (cumIn[4] - cumIn[3]) / 4.0 * 0.4, 'whoosh', -17, { dur: 0.4 });
    [0, 1, 2].forEach((i) => SND(tThree + 0.12 + i * 0.2, 'tick', -14, { pitch: 1.5 + i * 0.2 }));
    SND(tTurn + 0.05, 'slide', -15, { dur: 0.5 });
    SND(tAround + 0.15, 'click', -12, { pitch: 1.3 });
    cutWhoosh(T.payoff);
    SND(tStraight, 'whoosh', -15, { dur: 0.7 });
    SND(tCar + 0.08, 'ding', -11, { pitch: 1.3 });
    SND(tEyes + 0.25, 'pop', -14, { pitch: 1.2 });
    SND(tHeads + 0.25, 'tick', -13, { pitch: 1.3 });
    SND(tBlazes + 0.2, 'shimmer', -12);
    SND(tDull + 0.15, 'thunk', -14, { pitch: 0.8 });
    SND(tLights + 0.15, 'shimmer', -15);
    return { update, sounds };
  },
};
