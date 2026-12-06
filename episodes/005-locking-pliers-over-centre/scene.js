// Episode 005 — locking pliers: the over-centre link.
// One pair of locking pliers lying in the XY plane, seen from several angles joined by whip-pans.
// The upper handle and the lower handle are channels; their near side plates turn to glass so the link
// inside is visible.
// The mechanism is a four-bar linkage, computed, never faked:
//   A  lower-jaw pivot (fixed in the upper body)
//   B  lower-handle pivot (on the lower jaw)
//   C  link pivot (on the lower handle)
//   D  link's back end, seated on the adjusting screw (fixed in the upper body)
// The only input is u, the link's swing in degrees (0 = B, C and D in one straight line; positive = past
// straight, towards the stop). C follows from u, B from the two circles, the jaw and the handle from B and C.
// The jaw closes most at u = 0 and eases off by a hair past it, as the real tool does.
// Everything is a pure function of time; cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ linkage (1 unit ≈ 55 mm)
    const A = [-0.7, 0.0], B0 = [-0.85, -0.55], D = [1.6, 0.3], LBC = 1.0;
    const sub = (p, q) => [p[0] - q[0], p[1] - q[1]];
    const add = (p, q) => [p[0] + q[0], p[1] + q[1]];
    const mul = (p, s) => [p[0] * s, p[1] * s];
    const len = (p) => Math.hypot(p[0], p[1]);
    const rot = (p, a) => [p[0] * Math.cos(a) - p[1] * Math.sin(a), p[0] * Math.sin(a) + p[1] * Math.cos(a)];
    const ang = (p) => Math.atan2(p[1], p[0]);
    const eBD = mul(sub(D, B0), 1 / len(sub(D, B0)));
    const C0 = add(B0, mul(eBD, LBC));
    const LCD = len(sub(D, C0)), LAB = len(sub(B0, A));
    const PHI0 = ang(sub(C0, D)), JA0 = ang(sub(B0, A)), HA0 = ang(sub(C0, B0));
    const U_STOP = 3, U_OPEN = -16, U_START = -8;

    /** Pose of every moving part for a link swing u (degrees). */
    function pose(u) {
      const phi = PHI0 - u * DEG;
      const Cp = add(D, [LCD * Math.cos(phi), LCD * Math.sin(phi)]);
      const d = sub(Cp, A), dl = len(d);
      const a = (LAB * LAB - LBC * LBC + dl * dl) / (2 * dl);
      const h = Math.sqrt(Math.max(0, LAB * LAB - a * a));
      const px = A[0] + (a * d[0]) / dl, py = A[1] + (a * d[1]) / dl;
      const Bp = [px + (h * d[1]) / dl, py - (h * d[0]) / dl];         // the lower branch: B stays below A
      return { C: Cp, B: Bp, link: phi - PHI0, jaw: ang(sub(Bp, A)) - JA0, handle: ang(sub(Cp, Bp)) - HA0 };
    }
    // reference-frame <-> world for the handle (origin B0 in the reference pose)
    const handleToWorld = (q, ps) => add(ps.B, rot(sub(q, B0), ps.handle));
    const worldToHandle = (w, ps) => add(B0, rot(sub(w, ps.B), -ps.handle));
    const linkToWorld = (q, ps) => add(D, rot(sub(q, D), ps.link));
    const jawToWorld = (q, ps) => add(A, rot(sub(q, A), ps.jaw));

    // the stop: a pin in the lower handle that the link meets one hair past straight
    const LINK_HW = 0.065, STOP_R = 0.045;
    const eCD = mul(sub(D, C0), 1 / LCD), nCD = [-eCD[1], eCD[0]];
    const pStop = pose(U_STOP), pNear = pose(U_STOP - 0.5);
    const linkPtH = (s, ps) => worldToHandle(linkToWorld(add(C0, mul(eCD, s)), ps), ps);
    const relDir = sub(linkPtH(0.25, pStop), linkPtH(0.25, pNear));      // where the link moves, seen from the handle
    const nLinkH = rot(nCD, pStop.link - pStop.handle);                  // link normal in the handle frame at the stop
    const SIDE = Math.sign(relDir[0] * nLinkH[0] + relDir[1] * nLinkH[1]) || 1;
    const sideN = mul(nLinkH, SIDE);
    const STOP_H = add(linkPtH(0.42, pStop), mul(sideN, LINK_HW + STOP_R)); // handle frame (reference coords)
    // the release lever: pivots in the lower handle; its nose touches the link on the stop side
    const NOSE_H = add(linkPtH(0.78, pStop), mul(sideN, LINK_HW + 0.03));
    const TAIL_H = [2.25, -0.43];
    const PIV_H = add(NOSE_H, mul(sub(TAIL_H, NOSE_H), 0.24));
    const perp = (v) => [-v[1], v[0]];
    const noseArm = sub(NOSE_H, PIV_H);
    const PSI_SIGN = Math.sign(-(perp(noseArm)[0] * sideN[0] + perp(noseArm)[1] * sideN[1])) || 1;
    const relMove = len(sub(linkPtH(0.78, pose(-2)), linkPtH(0.78, pStop)));
    const PSI_MAX = relMove / len(noseArm);                                // radians: the nose follows the link to just past straight

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, press: cue('press') - 0.08, swing: cue('swing') - 0.08,
      snap: cue('snap') - 0.05, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.06, end: duration,
    };
    const tLock = cue('hook:go') + 0.1;                         // hook: the squeeze snaps over at once
    const tLetGo = cue('hook:go') + 0.05;
    const tKeep = cue('hook:keep') - 0.02;
    const tReveal = [cue('part:top'), cue('part:handle') + 0.35];
    const tBar = cue('part:bar') - 0.05;
    const tLinkW = cue('part:link') - 0.08;
    const tGrip = [cue('problem:grip') + 0.05, cue('problem:bolt') + 0.3];
    const tPush = cue('problem:pushes') - 0.08;
    const tPry = [cue('problem:pry') - 0.02, cue('problem:open') + 0.25];
    const tBack = cue('press:back') - 0.05;
    const tScrew = cue('press:screw') - 0.08;
    const tFront = cue('press:front') - 0.05;
    const tRides = [cue('press:rides') - 0.05, cue('press:handle') + 0.3];
    const tSqueeze = [cue('swing:squeeze') + 0.05, cue('swing:line') + 0.2];
    const tLine = [cue('swing:straight') - 0.15, cue('swing:line') + 0.15];
    const tLinkS = cue('swing:link') - 0.05;
    const tSnap = cue('snap:snap') + 0.08;
    const tHair = cue('snap:hair') - 0.05;
    const tStop = cue('snap:stop') - 0.08;
    const tLetGo2 = cue('snap:onto') - 0.1;
    const tBoltPush = cue('payoff:push') - 0.1;
    const tLocks = cue('payoff:locks') - 0.05;
    const tHarder = cue('payoff:harder') + 0.05;
    const tLever = cue('twist:lever') - 0.08;
    const tNudge = [cue('twist:nudges') + 0.02, cue('twist:link') + 0.1];
    const tOver = cue('twist:over') - 0.05;
    const tSpring = [cue('twist:line') + 0.05, cue('twist:line') + 0.5];

    // the link swing u(t), and the release lever angle (0..1)
    const U = [
      [0, U_START], [tLock, U_STOP, 'inQuad'],
      [T.problem - 0.001, U_STOP], [T.problem, U_OPEN],
      [tGrip[0], U_OPEN], [tGrip[1], -3, 'outCubic'],
      [tPry[0], -3], [tPry[1], -12, 'outCubic'],
      [tRides[0], -12], [(tRides[0] + tRides[1]) / 2, -15, 'inOut'], [tRides[1], -13, 'inOut'],
      [tSqueeze[0], -13], [tSqueeze[1], -1.6, 'inOut'],
      [tSnap - 0.03, -1.4, 'linear'], [tSnap + 0.1, U_STOP, 'inQuad'],
      [tNudge[0], U_STOP], [tNudge[1], -2, 'inOut'],
      [tSpring[0], -2.4, 'linear'], [tSpring[1], U_OPEN, 'outCubic'],
      [T.loop, U_OPEN], [T.end, U_START, 'inOut'],
    ];
    const uAt = (t) => kf(t, U);
    const leverAt = (t) => Math.min(ramp(t, tNudge[0] - 0.05, tNudge[1], 'inOut'), 1 - ramp(t, tSpring[1] + 0.1, T.loop - 0.1, 'inOut'));

    const setOf = (t) => (t < T.part ? 'side' : t < T.problem ? 'part' : 'side');

    // ------------------------------------------------------------------ outlines (reference pose, XY)
    const arc = (cx, cy, r, a0, a1, n = 14) => Array.from({ length: n + 1 }, (_, i) => { const a = (a0 + ((a1 - a0) * i) / n) * DEG; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; });
    const teeth = (x0, x1, y, depth, n) => { const pts = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); pts.push([x, y]); if (i < n) pts.push([x + (x1 - x0) / n / 2, y + depth]); } return pts; };
    // upper body: the fixed jaw's nose (solid) and the handle channel (two side plates)
    const NOSE_X = -1.02;
    const upperNose = [
      ...teeth(-2.0, -1.08, 0.07, 0.03, 13),
      [-1.0, 0.07], [-1.0, 0.33], [-1.2, 0.31], [-1.6, 0.27], [-1.86, 0.25], [-1.97, 0.21], [-2.0, 0.16],
    ];
    const upperPlate = [
      [-1.1, 0.05], [-1.02, -0.02], [-0.95, -0.14], [-0.85, -0.22], [-0.66, -0.26], [-0.4, -0.3], [0.38, -0.31],
      [0.9, -0.17], [1.4, -0.03], [2.86, 0.12], [2.92, 0.18], [2.92, 0.45], [2.84, 0.52], [0.2, 0.52], [-0.4, 0.48],
      [-0.8, 0.42], [-1.1, 0.34],
    ];
    // lower jaw: nose (full thickness) and arm (thin plate from the nose round A down to B)
    const lowerNose = [
      [-2.0, -0.2], ...teeth(-2.0, -1.08, -0.17, -0.03, 13).reverse().map(([x, y]) => [x, y]).reverse(),
      [-1.0, -0.17], [-0.98, -0.3], [-1.3, -0.4], [-1.65, -0.38], [-1.92, -0.32],
    ];
    const lowerArm = [
      [-1.12, -0.2], [-1.0, -0.15], [-0.86, -0.06], ...arc(A[0], A[1], 0.15, 170, 10, 12), [-0.57, -0.14],
      [-0.66, -0.42], ...arc(B0[0], B0[1], 0.13, 20, -170, 14), [-1.1, -0.48], [-1.3, -0.4],
    ];
    // lower handle (reference pose = locked)
    const lowerHandle = [
      ...arc(B0[0], B0[1], 0.12, 100, 260, 10), [-0.55, -0.64], [0.2, -0.62], [1.0, -0.55], [2.0, -0.44], [2.78, -0.36],
      [2.84, -0.3], [2.82, -0.18], [2.74, -0.12], [1.7, -0.2], [0.75, -0.3], [0.42, -0.24],
      ...arc(C0[0], C0[1], 0.12, -10, 140, 10), [-0.3, -0.33], [-0.75, -0.44],
    ];
    // link (reference pose): a bar from C0 to D with round ends
    const lAng = ang(eCD) / DEG;
    const linkOut = [...arc(C0[0], C0[1], LINK_HW, lAng + 90, lAng + 270, 12), ...arc(D[0], D[1], LINK_HW, lAng - 90, lAng + 90, 12)];
    // release lever (handle frame): a thin bar from the nose to the tail, with a tab hanging out of the handle
    const lv = mul(sub(TAIL_H, NOSE_H), 1 / len(sub(TAIL_H, NOSE_H))), ln = perp(lv);
    const LV_HW = 0.035;
    const leverOut = [
      add(NOSE_H, mul(ln, LV_HW)), add(TAIL_H, mul(ln, LV_HW)), add(TAIL_H, add(mul(ln, -0.12), mul(lv, 0.02))),
      add(TAIL_H, add(mul(ln, -0.14), mul(lv, -0.12))), add(TAIL_H, add(mul(ln, -LV_HW), mul(lv, -0.2))),
      add(NOSE_H, mul(ln, -LV_HW)), add(NOSE_H, add(mul(ln, -LV_HW * 0.5), mul(lv, -0.03))),
    ];

    // outline -> slab between z0 and z1
    function slab(outline, z0, z1, material, bevel = 0.01) {
      const sh = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
      const depth = Math.max(0.002, z1 - z0 - 2 * bevel);
      const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 16 });
      g.translate(0, 0, z0 + bevel);
      return P.mesh(P.smoothExtrusion(g), material);
    }
    const pinZ = (x, y, r, z0, z1, material) => { const m = P.mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 32), material); m.rotation.x = Math.PI / 2; m.position.set(x, y, (z0 + z1) / 2); return m; };
    const noShadow = (o) => { o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; }); return o; };
    /** A group that turns `angle` about `pivotNow`, holding geometry built in the reference pose about `pivotRef`. */
    const pivotGroup = (pivotRef) => { const g = new THREE.Group(); const inner = new THREE.Group(); inner.position.set(-pivotRef[0], -pivotRef[1], 0); g.add(inner); g.inner = inner; scene.add(g); return g; };

    // ------------------------------------------------------------------ materials
    const BODY = '#b4bcc8', HANDLE = '#a9b1be';
    const M = {
      body: mat.metal(BODY, 0.3),
      bodyFront: mat.metal(BODY, 0.3, { transparent: true }),
      handle: mat.metal(HANDLE, 0.34),
      handleFront: mat.metal(HANDLE, 0.34, { transparent: true }),
      glass: mat.ghost(C.ghost, 0.035, 0.45),
      jaw: mat.metal('#9aa3b0', 0.38),
      pin: mat.metal('#d3d8e0', 0.22),
      screw: mat.metal('#c2c8d1', 0.3),
      bolt: mat.brass(),
      link: mat.signal(C.cold, 0.15),
      lever: mat.signal(C.hot, 0.12),
      stop: mat.metal('#d3d8e0', 0.22),
    };
    for (const m of [M.screw, M.stop, M.pin]) { m.emissive = col(C.accent); m.emissiveIntensity = 0; }
    M.pinC = M.pin.clone(); M.pinC.emissive = col(C.accent); M.pinC.emissiveIntensity = 0;

    // ================================================================== THE PLIERS
    const ZP = [0.09, 0.13];     // upper body side plates (|z|)
    const ZH = [0.04, 0.08];     // lower handle side plates (|z|)
    // upper body (fixed)
    const body = new THREE.Group(); scene.add(body);
    body.add(slab(upperNose, -0.13, 0.13, M.body, 0.012));
    body.add(slab(upperPlate, -ZP[1], -ZP[0], M.body));
    const bodyFront = slab(upperPlate, ZP[0], ZP[1], M.bodyFront); body.add(bodyFront);
    const bodyGlass = noShadow(new THREE.Mesh(bodyFront.geometry, M.glass)); body.add(bodyGlass);
    body.add(slab([[0.2, 0.47], [2.84, 0.47], [2.84, 0.52], [0.2, 0.52]], -ZP[0], ZP[0], M.body, 0.005));   // the channel's roof
    body.add(pinZ(A[0], A[1], 0.06, -0.15, 0.15, M.pin));
    // adjusting screw: threaded shaft from the link's seat to the knurled knob
    const scr = new THREE.Group(); scr.position.set(D[0] + LINK_HW, D[1], 0); body.add(scr);
    const sAx = (r, x0, x1, m) => { const c = P.axisCylinder(r, x0, x1, m, { seg: 48 }); return c; };
    scr.add(sAx(0.06, 0, 1.5, M.screw));
    for (let x = 0.06; x < 1.45; x += 0.055) { const ring = P.mesh(new THREE.TorusGeometry(0.06, 0.012, 6, 32), M.screw); ring.rotation.y = Math.PI / 2; ring.position.x = x; scr.add(ring); }
    { const knob = P.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.34, 28), M.screw); knob.rotation.z = Math.PI / 2; knob.position.x = 1.55; scr.add(knob); }
    // the bolt the pliers grip: a hex head, flats top and bottom, with its shank going away from us
    const BOLT = [-1.5, -0.05];
    const bolt = new THREE.Group(); bolt.position.set(BOLT[0], BOLT[1], 0); scene.add(bolt);
    { const hex = P.mesh(new THREE.CylinderGeometry(0.1386, 0.1386, 0.2, 6), M.bolt); hex.rotation.x = Math.PI / 2; hex.rotation.y = Math.PI / 2; bolt.add(hex);
      hex.rotation.set(Math.PI / 2, 0, 0); hex.rotateY(Math.PI / 6);
      const shank = P.mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.9, 32), M.bolt); shank.rotation.x = Math.PI / 2; shank.position.z = -0.55; bolt.add(shank); }

    // lower jaw (turns about A)
    const jawG = pivotGroup(A); jawG.position.set(A[0], A[1], 0);
    jawG.inner.add(slab(lowerNose, -0.13, 0.13, M.jaw, 0.012));
    jawG.inner.add(slab(lowerArm, -0.035, 0.035, M.jaw, 0.006));
    jawG.inner.add(pinZ(B0[0], B0[1], 0.05, -0.1, 0.1, M.pin));
    // lower handle (moves with B, turns by the handle angle)
    const handG = pivotGroup(B0);
    handG.inner.add(slab(lowerHandle, -ZH[1], -ZH[0], M.handle));
    const handFront = slab(lowerHandle, ZH[0], ZH[1], M.handleFront); handG.inner.add(handFront);
    const handGlass = noShadow(new THREE.Mesh(handFront.geometry, M.glass)); handG.inner.add(handGlass);
    handG.inner.add(slab([[0.9, -0.6], [2.78, -0.4], [2.78, -0.35], [0.9, -0.55]], -ZH[0], ZH[0], M.handle, 0.004));   // web
    handG.inner.add(pinZ(C0[0], C0[1], 0.042, -0.1, 0.1, M.pinC));
    handG.inner.add(pinZ(STOP_H[0], STOP_H[1], STOP_R, -0.1, 0.1, M.stop));
    handG.inner.add(pinZ(PIV_H[0], PIV_H[1], 0.03, -0.1, 0.1, M.pin));
    // release lever (turns about its pin inside the handle)
    const levG = new THREE.Group(); levG.position.set(PIV_H[0], PIV_H[1], 0); handG.inner.add(levG);
    { const lvMesh = slab(leverOut, -0.025, 0.025, M.lever, 0.005); lvMesh.position.set(-PIV_H[0], -PIV_H[1], 0); levG.add(lvMesh); }
    // the link (turns about D)
    const linkG = pivotGroup(D); linkG.position.set(D[0], D[1], 0);
    linkG.inner.add(slab(linkOut, -0.03, 0.03, M.link, 0.006));

    stage.floor.position.y = -2.5;

    // ------------------------------------------------------------------ annotations
    const glow = () => mat.glow();
    const ACC = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.2), RED = col(C.stop).multiplyScalar(2.3);
    // the straight line B–D (a thin glowing bar re-placed every frame)
    const lineM = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1, 10), glow()); lineM.renderOrder = 12; scene.add(lineM);
    const placeBar = (m, a, b, z = 0.16) => {
      const A3 = V3(a[0], a[1], z), B3 = V3(b[0], b[1], z), dir = B3.clone().sub(A3);
      m.position.copy(A3).addScaledVector(dir, 0.5); m.scale.set(1, dir.length(), 1);
      m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir.normalize());
    };
    // rings: on C (the pivot that crosses the line) and on the stop
    const ringC = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.013, 10, 48), glow()); ringC.renderOrder = 13; scene.add(ringC);
    const ringStop = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.013, 10, 48), glow()); ringStop.renderOrder = 13; scene.add(ringStop);
    const ringD = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.013, 10, 48), glow()); ringD.renderOrder = 13; scene.add(ringD);
    // grip marks on the bolt's flats
    const gripTop = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.02), glow()); gripTop.position.set(BOLT[0], 0.07, 0.15); gripTop.renderOrder = 12; scene.add(gripTop);
    const gripBot = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.02), glow()); gripBot.position.set(BOLT[0], -0.17, 0.15); gripBot.renderOrder = 12; scene.add(gripBot);
    // arrows
    const mkArrow = (o = {}) => { const m = glow(); const a = P.arrow(m, { shaft: 0.03, head: 0.09, headLength: 0.18, ...o }); a.traverse((x) => { x.renderOrder = 14; }); a.m = m; scene.add(a); return a; };
    const sqTop = mkArrow(), sqBot = mkArrow();          // hands squeezing (yellow)
    const pushUp = mkArrow(), pushDn = mkArrow();        // the bolt pushing the jaws apart (red)
    const lockArrow = mkArrow({ shaft: 0.026, head: 0.075, headLength: 0.15 });   // the link driven into the stop (green)

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY THEY ', ["WON'T", 'accent']], ['LET GO']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:keep') - 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let PS = pose(U_START);       // the pose of the current frame (anchors read it)
    const onLink = (s) => () => { const w = linkToWorld(add(C0, mul(eCD, s)), PS); return V3(w[0], w[1], 0.03); };
    const onHandle = (q, z = 0.08) => () => { const w = handleToWorld(q, PS); return V3(w[0], w[1], z); };
    overlay.label({ text: 'Link', color: C.cold, anchor: onLink(0.62), at: [300, 560], from: tLinkW, to: T.problem - 0.1 });
    overlay.label({ text: 'Screw', anchor: [D[0] + 0.75, D[1] + 0.06, 0.06], at: [700, 395], from: tScrew, to: T.swing - 0.25 });
    overlay.label({ text: 'Stop', anchor: onHandle(STOP_H, 0.1), at: [300, 1060], from: tStop, to: T.twist - 0.25 });
    overlay.label({ text: 'Release lever', color: C.hot, anchor: onHandle(add(TAIL_H, [-0.35, 0.06]), 0.03), at: [560, 1110], from: tLever, to: T.loop - 0.2 });

    // ------------------------------------------------------------------ camera
    const WIDE0 = { center: [0.5, -0.35, 0], width: 5.5, az: -16, el: 18 };
    const PART_A = { center: [1.05, 0.12, 0], width: 3.0, az: 30, el: 16 };
    const JAW_A = { center: [-1.25, -0.15, 0], width: 2.9, az: -26, el: 10 };
    const PRESS_A = { center: [1.35, -0.35, 0], width: 3.0, az: 20, el: 10 };
    const SWING_A = { center: [0.5, -0.4, 0], width: 5.1, az: -14, el: 12 };
    const PAY_A = { center: [-0.3, -0.3, 0], width: 4.5, az: 22, el: 10 };
    const TWIST_A = { center: [0.75, -0.6, 0], width: 5.0, az: -30, el: 3 };
    const shots = [
      [0, WIDE0],
      [T.part - 0.25, { center: [0.45, -0.32, 0], width: 5.1, az: -8, el: 15 }, 'outCubic'],
      ...whipOut(T.part, { center: [0.45, -0.32, 0], width: 5.05, az: -6, el: 15 }, 40),
      ...whipIn(T.part, PART_A, -45),
      [tReveal[1] + 0.4, { center: [0.95, 0.1, 0], width: 2.85, az: 22, el: 14 }, 'inOut'],
      [T.problem - 0.2, { center: [0.8, 0.05, 0], width: 2.75, az: 16, el: 12 }, 'linear'],
      ...whipOut(T.problem, { center: [0.8, 0.05, 0], width: 2.7, az: 14, el: 12 }, -40),
      ...whipIn(T.problem, JAW_A, 45),
      [tPush, { center: [-1.3, -0.12, 0], width: 2.65, az: -18, el: 8 }, 'inOut'],
      [T.press - 0.2, { center: [-1.2, -0.12, 0], width: 2.75, az: -12, el: 8 }, 'linear'],
      ...whipOut(T.press, { center: [-1.2, -0.12, 0], width: 2.7, az: -10, el: 8 }, 40),
      ...whipIn(T.press, PRESS_A, -45),
      [tScrew + 0.1, { center: [1.55, -0.3, 0], width: 2.85, az: 13, el: 9 }, 'inOut'],
      [tFront - 0.3, { center: [1.5, -0.3, 0], width: 2.85, az: 11, el: 9 }, 'linear'],
      [tFront + 0.5, { center: [0.4, -0.45, 0], width: 2.9, az: 8, el: 9 }, 'inOut'],
      [T.swing - 0.2, { center: [0.35, -0.5, 0], width: 3.0, az: 4, el: 9 }, 'linear'],
      ...whipOut(T.swing, { center: [0.35, -0.5, 0], width: 2.95, az: 2, el: 9 }, -40),
      ...whipIn(T.swing, SWING_A, 45),
      [tLine[0], { center: [0.45, -0.32, 0], width: 4.6, az: -9, el: 10 }, 'inOut'],
      [tSnap - 0.25, { center: [0.42, -0.3, 0], width: 4.4, az: -7, el: 9 }, 'linear'],
      [tHair + 0.1, { center: [0.25, -0.18, 0], width: 2.6, az: -5, el: 6 }, 'inOut'],
      [T.payoff - 0.2, { center: [0.3, -0.16, 0], width: 2.45, az: -2, el: 6 }, 'linear'],
      ...whipOut(T.payoff, { center: [0.3, -0.16, 0], width: 2.4, az: 0, el: 6 }, 40),
      ...whipIn(T.payoff, PAY_A, -45),
      [tLocks, { center: [-0.2, -0.28, 0], width: 4.2, az: 15, el: 9 }, 'inOut'],
      [T.twist - 0.2, { center: [-0.15, -0.28, 0], width: 4.1, az: 12, el: 9 }, 'linear'],
      ...whipOut(T.twist, { center: [-0.15, -0.28, 0], width: 4.05, az: 10, el: 9 }, -40),
      ...whipIn(T.twist, TWIST_A, 45),
      [tNudge[0], { center: [0.7, -0.55, 0], width: 4.7, az: -24, el: 4 }, 'inOut'],
      [T.loop - 0.2, { center: [0.55, -0.75, 0], width: 5.4, az: -20, el: 5 }, 'linear'],
      ...whipOut(T.loop, { center: [0.55, -0.75, 0], width: 5.35, az: -18, el: 5 }, 40),
      ...whipIn(T.loop, { center: [0.5, -0.45, 0], width: 5.5, az: -4, el: 14 }, -45),
      [T.end, WIDE0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const setRing = (m, p, z, a, color, k = 1) => { m.visible = a > 0.01; m.position.set(p[0], p[1], z); m.material.opacity = a; m.material.color.copy(color).multiplyScalar(k); };

    function update(t) {
      const set = setOf(t);
      const u = uAt(t);
      const ps = pose(u); PS = ps;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tLock, 0.016, 0.28) + shake(t, tSnap + 0.1, 0.022, 0.32) + shake(t, tGrip[1], 0.01, 0.25) + shake(t, tSpring[0] + 0.15, 0.018, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([0.4, -0.4, 0], 3.6, [3.0, 8.0, 7.0]);

      // the glass move: near plates solid at frame 0, glass by 0.6 s; solid again at the part shot until
      // "inside the top handle"; solid again for the loop
      let solid = 0;
      if (t < 2) solid = 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut'));
      else if (set === 'part') solid = 1 - ramp(t, tReveal[0], tReveal[1], 'inOut');
      else if (t >= T.loop) solid = 0.94 * ramp(t, T.loop + 0.5, T.end, 'inOut');
      for (const m of [M.bodyFront, M.handleFront]) setOpacity(m, solid);
      bodyFront.visible = handFront.visible = solid > 0.004;

      // parts
      jawG.rotation.z = ps.jaw;
      handG.position.set(ps.B[0], ps.B[1], 0); handG.rotation.z = ps.handle;
      linkG.rotation.z = ps.link;
      levG.rotation.z = PSI_SIGN * PSI_MAX * leverAt(t);

      // glows
      M.link.emissiveIntensity = 0.15 + 0.9 * window01(t, tBar, T.problem, 0.2, 0.3) + 0.7 * pulse(t, tLinkW + 0.12, 0.4)
        + 0.5 * pulse(t, tLinkS + 0.1, 0.4) + 0.6 * pulse(t, cue('twist:link') + 0.05, 0.4);
      M.lever.emissiveIntensity = 0.12 + 0.9 * window01(t, tLever, tSpring[1] + 0.3, 0.15, 0.4);
      M.screw.emissiveIntensity = 0.8 * window01(t, tScrew, tScrew + 1.2, 0.12, 0.4) + 0.5 * pulse(t, tBack + 0.3, 0.4);
      M.stop.emissiveIntensity = 0.9 * window01(t, tStop, T.payoff, 0.12, 0.3) + 0.5 * window01(t, tHarder - 0.1, T.twist - 0.1, 0.12, 0.3);
      M.stop.emissive.copy(t >= T.payoff ? col(C.go) : col(C.accent));
      M.pinC.emissiveIntensity = 0.8 * window01(t, tFront, tFront + 1.6, 0.12, 0.4);

      // ring at D (where the link meets the screw)
      setRing(ringD, D, 0.16, window01(t, tBack, tBack + 1.0, 0.12, 0.4) * (t >= T.press && t < T.swing ? 1 : 0), ACC, 1 + 0.5 * pulse(t, tBack + 0.15, 0.4));
      // the straight line B–D and the pivot C riding across it
      const lineA = (t >= T.swing && t < T.twist ? window01(t, tLine[0], T.twist + 0.2, 0.2, 0.01) : 0)
        + (t >= T.twist && t < T.loop ? window01(t, tNudge[0] - 0.1, tSpring[1], 0.2, 0.3) : 0);
      const lineDraw = t < T.twist ? ramp(t, tLine[0], tLine[1], 'inOut') : 1;
      lineM.visible = lineA > 0.01;
      if (lineM.visible) {
        const end = add(ps.B, mul(sub(D, ps.B), lineDraw));
        placeBar(lineM, ps.B, end, 0.15);
        lineM.material.opacity = lineA;
        lineM.material.color.copy(ACC).multiplyScalar(1 + 0.8 * pulse(t, tSnap + 0.08, 0.35) + 0.6 * pulse(t, tHair + 0.2, 0.4) + 0.8 * pulse(t, tOver + 0.25, 0.35));
      }
      const cA = Math.max(window01(t, tFront, tFront + 1.6, 0.12, 0.4) * (t < T.swing ? 1 : 0),
        t >= T.swing && t < T.payoff ? window01(t, tLinkS, T.payoff, 0.15, 0.2) : 0,
        t >= T.twist && t < T.loop ? window01(t, tNudge[0], tSpring[1] + 0.2, 0.15, 0.3) : 0);
      setRing(ringC, ps.C, 0.11, cA, ACC, 1 + 0.9 * pulse(t, tSnap + 0.08, 0.35) + 0.7 * pulse(t, tHair + 0.25, 0.4));
      const sp = handleToWorld(STOP_H, ps);
      const sA = Math.max(window01(t, tStop, T.payoff, 0.12, 0.2), t >= T.payoff && t < T.twist ? window01(t, tHarder - 0.15, T.twist, 0.12, 0.1) : 0);
      setRing(ringStop, sp, 0.11, sA, t >= T.payoff ? GREEN : ACC, 1 + 0.7 * pulse(t, tStop + 0.15, 0.4) + 0.35 * pulse(t, tHarder + 0.1, 0.4));

      // grip marks: green while the jaws hold the bolt
      const gA = Math.max(window01(t, tKeep, T.part + 0.2, 0.12, 0.01), window01(t, tGrip[1] - 0.05, tPry[0] + 0.05, 0.1, 0.1),
        t >= T.payoff && t < T.twist ? window01(t, T.payoff + 0.2, T.twist, 0.15, 0.01) : 0);
      for (const g of [gripTop, gripBot]) { g.visible = gA > 0.01; g.material.opacity = gA; g.material.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, tKeep + 0.2, 0.4)); }

      // squeeze arrows (yellow): hands closing the handles
      const sqA = Math.max(t < T.part ? 1 - ramp(t, tLetGo, tLetGo + 0.3) : 0,
        t >= T.swing && t < T.payoff ? window01(t, tSqueeze[0] - 0.15, tSnap + 0.2, 0.15, 0.15) : 0,
        t >= T.loop ? ramp(t, T.loop + 0.6, T.end - 0.15) : 0);
      const topP = [2.35, 0.52], botP = handleToWorld([2.35, -0.42], ps);
      sqTop.setFromTo([topP[0], topP[1] + 0.62, 0.1], [topP[0], topP[1] + 0.06, 0.1], sqA); sqTop.m.opacity = sqA; sqTop.m.color.copy(ACC);
      sqBot.setFromTo([botP[0], botP[1] - 0.62, 0.1], [botP[0], botP[1] - 0.06, 0.1], sqA); sqBot.m.opacity = sqA; sqBot.m.color.copy(ACC);
      sqTop.visible = sqBot.visible = sqA > 0.01;

      // the bolt pushing the jaws apart (red)
      const pA = Math.max(t >= T.problem && t < T.press ? window01(t, tPush, tPry[1] + 0.2, 0.15, 0.25) : 0,
        t >= T.payoff && t < T.twist ? window01(t, tBoltPush, T.twist + 0.2, 0.15, 0.01) : 0);
      const lowJaw = jawToWorld([BOLT[0], -0.17], ps);
      pushUp.setFromTo([BOLT[0], 0.33, 0.16], [BOLT[0], 0.78, 0.16], pA); pushUp.m.opacity = pA; pushUp.m.color.copy(RED);
      pushDn.setFromTo([lowJaw[0], lowJaw[1] - 0.26, 0.16], [lowJaw[0], lowJaw[1] - 0.71, 0.16], pA); pushDn.m.opacity = pA; pushDn.m.color.copy(RED);
      pushUp.visible = pushDn.visible = pA > 0.01;
      // the push drives the link into its stop (green)
      const kA = t >= T.payoff && t < T.twist ? window01(t, tLocks, T.twist + 0.2, 0.15, 0.01) : 0;
      if (kA > 0.01) {
        const sw = rot(sideN, ps.handle);                     // world direction from the link towards the stop
        const at = linkToWorld(add(C0, mul(eCD, 0.55)), ps);
        const from = add(at, mul(sw, -0.5)), to = add(at, mul(sw, -0.08));
        lockArrow.setFromTo([from[0], from[1], 0.16], [to[0], to[1], 0.16], kA);
        lockArrow.m.color.copy(GREEN).multiplyScalar(0.85 + 0.25 * pulse(t, tHarder + 0.1, 0.4));
      }
      lockArrow.m.opacity = kA; lockArrow.visible = kA > 0.01;
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    /** First moment after t0 where the link swing passes `level` (the over-centre snap). */
    const crossing = (t0, t1, level) => { for (let t = t0; t < t1; t += 1 / 240) if ((uAt(t) - level) * (uAt(t + 1 / 240) - level) <= 0) return t; return t0; };
    // hook
    S(0.0, 'shimmer', -8);
    S(0.0, 'slide', -13, { dur: tLock });
    S(crossing(0, tLock + 0.05, 0), 'click', -6, { pitch: 1.2 });
    S(tLock + 0.02, 'thunk', -9);
    S(tKeep + 0.1, 'tick', -12, { pitch: 1.1 });
    // part
    cutWhoosh(T.part);
    S(tReveal[0], 'shimmer', -14);
    S(tBar + 0.05, 'pop', -13, { pitch: 0.9 });
    S(tLinkW, 'pop', -12);
    // problem
    cutWhoosh(T.problem);
    S(tGrip[0], 'slide', -12, { dur: tGrip[1] - tGrip[0] });
    S(tGrip[1] - 0.05, 'click', -8, { pitch: 0.9 });
    S(tPush, 'pop', -13, { pitch: 0.8 });
    S(tPry[0], 'slide', -12, { dur: tPry[1] - tPry[0] });
    S(cue('problem.end') + 0.03, 'buzz', -13);
    // press
    cutWhoosh(T.press);
    S(tBack + 0.12, 'tick', -12);
    S(tScrew, 'pop', -12);
    S(tFront + 0.1, 'tick', -12, { pitch: 1.2 });
    S(tRides[0], 'slide', -15, { dur: tRides[1] - tRides[0] });
    // swing + snap
    cutWhoosh(T.swing);
    S(tSqueeze[0], 'slide', -11, { dur: tSqueeze[1] - tSqueeze[0] });
    S(tLine[0] + 0.05, 'tick', -13, { pitch: 1.3 });
    S(crossing(tSnap - 0.2, tSnap + 0.2, 0), 'click', -5, { pitch: 1.2 });
    S(tSnap + 0.11, 'thunk', -8);
    S(tHair + 0.2, 'tick', -12, { pitch: 1.5 });
    S(tStop, 'pop', -12);
    // payoff
    cutWhoosh(T.payoff);
    S(tBoltPush + 0.05, 'turn', -14, { dur: 0.5 });
    S(tLocks + 0.1, 'thunk', -10);
    S(cue('payoff.end') + 0.03, 'ding', -10);
    // twist
    cutWhoosh(T.twist);
    S(tLever, 'pop', -12, { pitch: 1.1 });
    S(tNudge[0], 'slide', -13, { dur: tNudge[1] - tNudge[0] });
    S(crossing(tNudge[0], tSpring[0], 0), 'click', -7, { pitch: 1.1 });
    S(tSpring[0] + 0.05, 'clunk', -9);
    S(tSpring[0] + 0.02, 'whoosh', -14, { dur: 0.5 });
    // loop
    cutWhoosh(T.loop);
    S(T.loop + 0.6, 'slide', -14, { dur: T.end - T.loop - 0.6 });

    return { update, sounds };
  },
};
