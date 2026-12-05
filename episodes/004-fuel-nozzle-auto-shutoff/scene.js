// Episode 004 — the fuel nozzle's automatic shut-off (venturi suction, sensing hole, diaphragm latch).
// One set, joined by whip-pans between its regions:
//   the nozzle sliced lengthwise: hose, body with the main valve (poppet on its seat, closing spring, stem down
//   to the trigger lever), the venturi throat, the vacuum chamber under the body closed by a rubber diaphragm,
//   the ball latch that holds the lever's pivot (plunger, balls, collar hung from the diaphragm), the spout with
//   the air tube running from a small hole near its tip back to the chamber; the spout sits in a filler neck
//   where the fuel level rises.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      tube: cue('tube') - 0.08, throat: cue('throat') - 0.08, open: cue('open') - 0.08, cover: cue('cover') - 0.08,
      lift: cue('lift') - 0.08, snap: cue('snap') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tFeels = cue('hook:feels');
    const tHole = cue('tube:hole') - 0.05;
    const tTube = cue('tube:air') - 0.08;
    const tTubeRun = [cue('tube:runs') - 0.05, cue('tube:handle') + 0.15];
    const tThroat = cue('throat:narrow') - 0.05;
    const tSucks = cue('throat:sucks') - 0.05;
    const tOpen = cue('open:open') - 0.05;
    const tStreams = cue('open:streams') - 0.05;
    const tWeak = cue('open:weak');
    const tRise = [cue('cover:fuel') - 0.1, cue('cover:hole') + 0.2];
    const tCut = cue('cover:cut') - 0.03;
    const tSuction = cue('lift:suction') - 0.05;
    const tPulls = cue('lift:pulls') - 0.05;
    const tDiaphragm = cue('lift:diaphragm') - 0.08;
    const tTrips = cue('lift:trips') - 0.05;
    const tLatch = cue('lift:latch') - 0.08;
    const tSpring = cue('snap:spring') - 0.05;
    const tSnap = cue('snap:snaps') + 0.02;                     // plunger drops, lever tips, valve slams
    const tShut = cue('snap:shut') + 0.02;
    const tSplash = cue('twist:splashes') - 0.12;
    const tCov2 = cue('twist:hole') + 0.02;
    const tClick = cue('twist:clicks') + 0.03;
    const tEarly = cue('twist:early');
    const tReset = [T.loop + 0.1, T.loop + 0.5];

    // ------------------------------------------------------------------ dimensions (scene units)
    const TY = 0.25, RO = 0.3, RI = 0.24;                       // body axis, outer / bore radius
    const XB0 = -0.6, XB1 = 1.42;                               // body front / back
    const XV = 0.9, RH = 0.085, OPEN = 0.065;                   // main valve axis, seat hole, travel
    const XP = 0.25;                                            // vacuum chamber + latch axis (vertical)
    const YD = -0.258;                                          // diaphragm rim
    const LIFT = 0.07;                                          // diaphragm / collar travel
    const YB = -0.44;                                           // ball height
    const DROP = 0.19;                                          // plunger drop when tripped
    const YLV = -0.74, XE = 1.35;                               // lever pin height (latched), trigger end x
    const LEV_T = 0.07;                                         // lever thickness
    const STEM_BOT_OPEN = YLV + LEV_T / 2;                      // stem bottom with the valve fully open
    const POP_Y0 = TY + 0.02;                                   // poppet bottom when shut
    const STEM_L = POP_Y0 + OPEN - STEM_BOT_OPEN;
    const TH = (35 * Math.PI) / 180, LS = 1.75, ROS = 0.12, RIS = 0.095;   // spout angle, length, radii
    const S0 = [XB0 - 0.03, TY];
    const D = [-Math.cos(TH), -Math.sin(TH)], N = [Math.sin(TH), -Math.cos(TH)];   // along the spout, its underside
    const XH = LS - 0.17;                                       // hole position along the spout
    const sp = (s, o, z = 0) => V3(S0[0] + s * D[0] + o * N[0], S0[1] + s * D[1] + o * N[1], z);
    const HOLE = sp(XH, ROS - 0.005);
    const TIP = sp(LS, 0);
    const XN = -1.8, RNI = 0.36, RNO = 0.42, YN0 = -1.85, YN1 = -0.52;   // filler neck

    // ------------------------------------------------------------------ the story's state
    // diaphragm pull (0 flat .. 1 fully lifted, collar up)
    const pull = (t) => {
      if (t < T.cover) return 0;
      if (t < T.twist) return 0.12 * ramp(t, tCut - 0.2, T.lift, 'inOut') + 0.88 * ramp(t, tPulls, tLatch + 0.05, 'inOut');
      if (t < T.loop) return ramp(t, tCov2 + 0.03, tClick - 0.12, 'inOut');
      return 1 - ramp(t, tReset[0] + 0.15, tReset[1], 'inOut');
    };
    // balls moved out of the plunger's groove (0 locked .. 1 out)
    const balls = (t) => {
      if (t < T.cover) return 0;
      if (t < T.twist) return ramp(t, tLatch, tSpring + 0.1, 'inOut');
      if (t < T.loop) return ramp(t, tClick - 0.14, tClick - 0.03, 'inOut');
      return 1 - ramp(t, tReset[0] + 0.1, tReset[1] - 0.05, 'inOut');
    };
    // plunger (the lever's pivot) dropped (0 .. 1)
    const drop = (t) => {
      if (t < T.cover) return 0;
      if (t < T.twist) return ramp(t, tSnap - 0.06, tSnap + 0.05, 'inQuad');
      if (t < T.loop) return ramp(t, tClick - 0.05, tClick + 0.06, 'inQuad');
      return 1 - ramp(t, tReset[0], tReset[1] - 0.1, 'inOut');
    };
    const pinY = (t) => YLV - DROP * drop(t);
    // lever top at x (the lever runs from the plunger pin to the trigger end, which the hand holds at YLV)
    const leverTopAt = (t, x) => { const yP = pinY(t); return yP + (YLV - yP) * (x - XP) / (XE - XP) + LEV_T / 2; };
    // main valve opening (0 shut .. 1 open): the spring keeps the poppet on the lever-driven stem
    const valve = (t) => clamp((leverTopAt(t, XV) - (STEM_BOT_OPEN - OPEN)) / OPEN);
    // fuel flowing (0..1) and how far the stream has got after a restart
    const fuelOn = (t) => clamp(valve(t) * 1.3 - 0.15);
    const fuelReach = (t) => (t >= T.loop ? ramp(t, tReset[1] - 0.25, tReset[1] + 0.45, 'linear') : 1);
    // fuel level in the neck
    const LV0 = -1.15, LVPRE = -1.0, LVTOP = -0.62, LVTW = -1.32;
    const level = (t) => {
      if (t < T.cover) return lerp(LV0, LVPRE, t / T.cover);
      if (t < T.twist) return lerp(LVPRE, LVTOP, ramp(t, tRise[0], tRise[1], 'inOut')) + 0.03 * ramp(t, tRise[1], tSnap, 'linear');
      if (t < T.loop) return LVTW + 0.04 * ramp(t, T.twist, tClick, 'linear');
      return lerp(LVTW + 0.04, LV0, ramp(t, tReset[1] - 0.1, T.end, 'linear'));
    };
    // the moment the rising fuel closes the hole (found from the level function)
    let tCovered = tRise[1];
    for (let x = tRise[0]; x <= tRise[1]; x += 0.01) { if (level(x) >= HOLE.y + 0.03) { tCovered = x; break; } }
    // the hole is open to air
    const holeOpen = (t) => {
      if (t < T.cover) return 1;
      if (t < T.twist) return 1 - ramp(t, tCovered - 0.08, tCovered + 0.06);
      if (t < T.loop) return 1 - ramp(t, tCov2 - 0.08, tCov2 + 0.04);
      return 1;
    };
    // air drawn in: needs fuel flowing and the hole open
    const airOn = (t) => Math.min(fuelOn(t), holeOpen(t));

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const BODY = '#9a968c', BODY_CUT = '#bdb9ae';
    const SPOUT = '#a9adb5', SPOUT_CUT = '#cdd1d8';
    const NECK = '#3d4350', NECK_CUT = '#626a79';
    const M = {
      body: withClip(mat.metal(BODY, 0.4), clipBack),
      bodyFront: withClip(mat.metal(BODY, 0.4, { transparent: true }), clipFront),
      spout: withClip(mat.metal(SPOUT, 0.3), clipBack),
      spoutFront: withClip(mat.metal(SPOUT, 0.3, { transparent: true }), clipFront),
      neck: withClip(mat.metal(NECK, 0.45), clipBack),
      neckFront: withClip(mat.metal(NECK, 0.45, { transparent: true }), clipFront),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col('#57534b'), metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      spoutInner: withClip(new THREE.MeshStandardMaterial({ color: col('#6c7079'), metalness: 0.6, roughness: 0.55, side: THREE.DoubleSide }), clipBack),
      neckInner: withClip(new THREE.MeshStandardMaterial({ color: col('#2c313b'), metalness: 0.5, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      bodyCut: mat.cut(BODY_CUT), spoutCut: mat.cut(SPOUT_CUT), neckCut: mat.cut(NECK_CUT),
      slot: mat.cut('#2a2e36'),
    };
    const fronts = [M.bodyFront, M.spoutFront, M.neckFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    const rig = new THREE.Group(); scene.add(rig);
    const xCyl = P.axisCylinder;
    // a part made three times: solid back half, solid front skin (fades in the glass move), glass front
    const triple = (parent, make, back, front) => { parent.add(make(back)); parent.add(make(front)); parent.add(noShadow(make(M.glass))); };
    const annulusX = (x0, x1, rIn, rOut, m) => {
      const g = P.extrude(P.circlePts(0, 0, rOut, 64, false), x1 - x0, m, { holes: [P.circlePts(0, 0, rIn, 48)], bevel: 0 });
      g.rotation.y = Math.PI / 2; g.position.x = (x0 + x1) / 2; return g;
    };
    // vertical solid of revolution, sectioned: back half with cut faces, front solid skin and glass
    const vLathe = (parent, profile, x, y, back, cutM, front) => {
      const g = P.latheCut(profile, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 72 });
      g.position.set(x, y, 0); parent.add(g);
      const pts = profile.map(([r, yy]) => new THREE.Vector2(r, yy)); pts.push(pts[0].clone());
      for (const m of [front, M.glass]) {
        const h = P.mesh(new THREE.LatheGeometry(pts, 72, -Math.PI / 2, Math.PI), m); h.position.set(x, y, 0);
        if (m === M.glass) noShadow(h); parent.add(h);
      }
    };

    // ================================================================== BODY (axis along x at y = TY)
    const bodyG = new THREE.Group(); bodyG.position.y = TY; rig.add(bodyG);
    triple(bodyG, (m) => xCyl(RO, XB0, XB1, m, { open: true }), M.body, M.bodyFront);
    bodyG.add(xCyl(RI, XB0 + 0.05, XB1 - 0.05, M.inner, { open: true }));
    bodyG.add(annulusX(XB0, XB0 + 0.05, RIS, RO, M.inner));
    bodyG.add(annulusX(XB1 - 0.05, XB1, 0.17, RO, M.inner));
    // the valve's seat plate (horizontal, hole at XV) and the two walls that make the fuel climb through it
    {
      const plate = P.extrude([[0.64, -RI], [1.16, -RI], [1.16, RI], [0.64, RI]], 0.04, M.inner, { holes: [P.circlePts(XV, 0, RH, 48)], bevel: 0 });
      plate.rotation.x = -Math.PI / 2; bodyG.add(plate);
      const semi = (lower) => { const pts = []; for (let i = 0; i <= 32; i++) { const a = Math.PI * i / 32; pts.push([Math.cos(a) * RI, (lower ? -1 : 1) * Math.sin(a) * RI]); } return pts; };
      const wallL = P.extrude(semi(true), 0.04, M.inner, { bevel: 0 }); wallL.rotation.y = Math.PI / 2; wallL.position.x = 0.66; bodyG.add(wallL);
      const wallR = P.extrude(semi(false), 0.04, M.inner, { bevel: 0 }); wallR.rotation.y = Math.PI / 2; wallR.position.x = 1.14; bodyG.add(wallR);
    }
    // the venturi throat: a ring that narrows the bore
    const throatMat = mat.signal(BODY, 0.0); throatMat.metalness = 0.7; throatMat.roughness = 0.4; throatMat.emissive = col(C.accent);
    const throatCut = mat.cut(BODY_CUT); throatCut.emissive = col(C.accent); throatCut.emissiveIntensity = 0;
    {
      const g = P.latheCut([[RI + 0.002, 0.06], [0.13, 0.2], [0.13, 0.3], [RI + 0.002, 0.46]], throatMat, throatCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 72 });
      const hold = new THREE.Group(); hold.rotation.z = -Math.PI / 2; hold.add(g); bodyG.add(hold);
    }
    // cut faces of the body (z = 0), with gaps for the stem and the venturi channel
    bodyG.add(P.cutFace([
      [XB0, RI, XB1, RO],
      [XB0, -RO, XP - 0.022, -RI], [XP + 0.022, -RO, XV - 0.03, -RI], [XV + 0.03, -RO, XB1, -RI],
      [XB0, -RI, XB0 + 0.05, -RIS], [XB0, RIS, XB0 + 0.05, RI],
      [XB1 - 0.05, -RI, XB1, -0.17], [XB1 - 0.05, 0.17, XB1, RI],
      [0.64, -0.02, XV - RH, 0.02], [XV + RH, -0.02, 1.16, 0.02],
      [0.64, -RI, 0.68, -0.02], [1.12, 0.02, 1.16, RI],
    ], M.bodyCut, 0.001));
    bodyG.add(P.cutFace([[XP - 0.022, -RO, XP + 0.022, -0.13]], M.slot, 0.004));    // venturi channel to the chamber
    // swivel and hose at the back
    triple(rig, (m) => { const c = xCyl(0.25, XB1 - 0.02, XB1 + 0.16, m); c.position.y = TY; return c; }, M.body, M.bodyFront);
    rig.add(P.cutFace([[XB1 - 0.02, TY - 0.25, XB1 + 0.16, TY + 0.25]], M.bodyCut, 0.002));
    rig.add(P.tube([[XB1 + 0.1, TY, 0], [1.95, TY + 0.03, 0], [2.45, TY + 0.2, 0], [2.95, TY + 0.5, 0], [3.4, TY + 0.85, 0]], 0.2, mat.rubber('#1c2027'), { tension: 0.4, segments: 80 }));

    // ================================================================== SPOUT (local x along the spout, +y its underside)
    const spG = new THREE.Group(); spG.position.set(S0[0], S0[1], 0); spG.rotation.z = Math.PI + TH; rig.add(spG);
    triple(spG, (m) => xCyl(ROS, 0, LS, m, { open: true }), M.spout, M.spoutFront);
    spG.add(xCyl(RIS, 0, LS, M.spoutInner, { open: true }));
    spG.add(annulusX(LS - 0.012, LS, RIS, ROS, M.spoutInner));
    triple(spG, (m) => xCyl(0.16, -0.02, 0.16, m), M.body, M.bodyFront);          // collar where it joins the body
    spG.add(P.cutFace([[0.16, -ROS, LS, -RIS], [0.16, RIS, XH - 0.022, ROS], [XH + 0.022, RIS, LS, ROS], [-0.02, -0.16, 0.16, -RIS], [-0.02, RIS, 0.16, 0.16]], M.spoutCut, 0.001));
    // the air tube: from the hole, along the spout's underside, back into the body and down into the chamber
    const tubeMat = mat.signal(C.air, 0.0); tubeMat.color = col('#b9c3cc'); tubeMat.metalness = 0.5; tubeMat.roughness = 0.35;
    const tubePts = [sp(XH, 0.104, 0.02), sp(XH - 0.06, 0.075, 0.02), sp(XH - 0.4, 0.075, 0.02), sp(0.6, 0.075, 0.02), sp(0.12, 0.075, 0.02),
      V3(-0.42, TY - 0.2, 0.02), V3(-0.15, TY - 0.205, 0.02), V3(-0.02, TY - 0.26, 0.02), V3(0.04, -0.1, 0.02), V3(0.1, -0.15, 0.02)];
    const airTube = P.tube(tubePts.map((v) => v.toArray()), 0.02, tubeMat, { tension: 0.35, segments: 200 }); rig.add(airTube);
    const tubeCurve = airTube.userData.curve;

    // ================================================================== VACUUM CHAMBER, DIAPHRAGM, LATCH (vertical axis at XP)
    vLathe(rig, [[0.21, 0.0], [0.255, 0.0], [0.255, -0.29], [0.17, -0.29], [0.17, -0.268], [0.21, -0.268]], XP, 0, M.body, M.bodyCut, M.bodyFront);
    vLathe(rig, [[0.17, -0.29], [0.21, -0.29], [0.21, -0.66], [0.085, -0.66], [0.085, -0.62], [0.17, -0.62]], XP, 0, M.body, M.bodyCut, M.bodyFront);
    // the fixed guide (two rings with the ball holes between them)
    const guideMat = mat.metal('#5a606b', 0.4), guideCut = mat.cut('#858c98');
    for (const [y0, y1] of [[-0.62, YB - 0.032], [YB + 0.032, -0.34]]) {
      const g = P.latheCut([[0.05, y0], [0.085, y0], [0.085, y1], [0.05, y1]], guideMat, guideCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 48 });
      g.position.x = XP; rig.add(g);
    }
    // diaphragm: a rubber disc that bulges up when the chamber's suction pulls it
    const diaMat = mat.signal(C.hot, 0.1); diaMat.side = THREE.DoubleSide; diaMat.roughness = 0.7;
    const diaPts = []; for (let i = 0; i <= 20; i++) { const r = 0.215 * i / 20; diaPts.push(new THREE.Vector2(r, 1 - (r / 0.215) ** 2)); }
    const diaphragm = P.mesh(new THREE.LatheGeometry(diaPts, 64), diaMat); diaphragm.position.set(XP, YD, 0); rig.add(diaphragm);
    const diaRim = P.mesh(new THREE.TorusGeometry(0.205, 0.012, 10, 64), diaMat); diaRim.rotation.x = Math.PI / 2; diaRim.position.set(XP, YD, 0); rig.add(diaRim);
    // collar (hung from the diaphragm): sliced so the balls inside show
    const collarMat = mat.metal('#c9ced6', 0.3), collarCut = mat.cut('#e1e4ea');
    const collar = P.latheCut([[0.125, YB - 0.10], [0.15, YB - 0.10], [0.15, -0.28], [0.03, -0.28], [0.03, -0.30], [0.1, -0.30], [0.1, YB + 0.04], [0.088, YB + 0.04], [0.088, YB - 0.04], [0.125, YB - 0.04]],
      collarMat, collarCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 64 });
    const collarG = new THREE.Group(); collarG.position.x = XP; collarG.add(collar); rig.add(collarG);
    const collarRod = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 16), collarMat); collarRod.position.y = -0.272; collarG.add(collarRod);
    // plunger: the lever's pivot, with a groove the balls sit in
    const plungerProf = [[0, -0.36], [0.048, -0.36], [0.048, YB + 0.03], [0.024, YB + 0.012], [0.024, YB - 0.012], [0.048, YB - 0.03], [0.048, YLV], [0, YLV]].map(([r, y]) => new THREE.Vector2(r, y));
    const plunger = new THREE.Group(); rig.add(plunger);
    plunger.add(P.mesh(new THREE.LatheGeometry(plungerProf, 40), mat.metal('#d3d7de', 0.28)));
    const pinEye = P.mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.16, 32), mat.darkSteel()); pinEye.rotation.x = Math.PI / 2; pinEye.position.y = YLV; plunger.add(pinEye);
    plunger.position.x = XP;
    const ballMat = mat.signal('#d7dbe2', 0.0); ballMat.metalness = 0.8; ballMat.roughness = 0.25; ballMat.emissive = col(C.accent);
    const ballL = P.sphere(0.03, ballMat, 24), ballR = P.sphere(0.03, ballMat, 24); rig.add(ballL, ballR);

    // ================================================================== MAIN VALVE + LEVER
    const valveG = new THREE.Group(); rig.add(valveG);
    const popMat = mat.signal('#c9ced6', 0.0); popMat.metalness = 0.7; popMat.roughness = 0.3; popMat.emissive = col(C.accent);
    { const d = P.mesh(new THREE.CylinderGeometry(0.125, 0.125, 0.045, 48), popMat); d.position.y = 0.0225 + 0.008; valveG.add(d);
      const r = P.mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.008, 48), mat.rubber('#1f2329')); r.position.y = 0.004; valveG.add(r);
      const s = P.mesh(new THREE.CylinderGeometry(0.024, 0.024, STEM_L, 20), mat.metal('#c9ced6', 0.3)); s.position.y = -STEM_L / 2; valveG.add(s); }
    valveG.position.x = XV;
    const springMat = mat.signal('#c9ced6', 0.0); springMat.metalness = 0.6; springMat.roughness = 0.35; springMat.emissive = col(C.accent);
    const vSpring = P.spring({ radius: 0.075, wire: 0.013, turns: 5, length: 0.15, material: springMat }); rig.add(vSpring);
    // the trigger lever (from the plunger pin to the trigger end the hand holds)
    const leverMat = mat.metal('#3b414c', 0.45);
    const lever = new THREE.Group(); rig.add(lever);
    const leverBar = P.box(1, LEV_T, 0.13, leverMat, 0.02); lever.add(leverBar);
    const grip = P.box(0.32, 0.1, 0.16, mat.plastic('#22262e', 0.6), 0.04); lever.add(grip);
    // the guard round the lever
    rig.add(P.tube([[XB1 - 0.02, TY - 0.28, 0], [1.62, -0.42, 0], [1.58, -0.88, 0], [1.2, -1.04, 0], [0.4, -1.06, 0], [-0.25, -0.92, 0], [-0.48, -0.55, 0], [-0.5, TY - 0.26, 0]], 0.04, mat.darkSteel(), { tension: 0.5, segments: 160 }));

    // ================================================================== FILLER NECK + FUEL
    vLathe(rig, [[RNI, YN0], [RNO, YN0], [RNO, YN1 - 0.05], [RNO + 0.08, YN1 + 0.04], [RNO + 0.05, YN1 + 0.06], [RNI, YN1 - 0.02]], XN, 0, M.neck, M.neckCut, M.neckFront);
    const liqMat = withClip(mat.liquid(C.cold, 0.55), clipBack); liqMat.side = THREE.DoubleSide; liqMat.depthWrite = false;
    const liqGeo = new THREE.CylinderGeometry(RNI - 0.004, RNI - 0.004, 1, 64, 1, false); liqGeo.translate(0, 0.5, 0);
    const liquid = P.mesh(liqGeo, liqMat, { cast: false }); liquid.position.set(XN, YN0 + 0.02, 0); liquid.renderOrder = 3; rig.add(liquid);
    const surfMat = mat.emissive(C.cold, 1.3); surfMat.transparent = true;
    const surface = new THREE.Mesh(new THREE.RingGeometry(0.0, RNI - 0.01, 64, 1, Math.PI, Math.PI), surfMat);
    surface.rotation.x = -Math.PI / 2; surface.renderOrder = 4; rig.add(surface);
    // splash droplets (twist) and the blob that lands on the hole
    const dropMat = mat.liquid(C.cold, 0.92); dropMat.emissiveIntensity = 0.35;
    const drops = [];
    for (let i = 0; i < 7; i++) { const s = P.sphere(0.022 + 0.008 * (i % 3), dropMat, 16); s.renderOrder = 6; rig.add(s); drops.push({ s, k: i }); }
    const blob = P.sphere(0.065, dropMat, 24); blob.scale.set(1.2, 0.8, 1); blob.renderOrder = 6; rig.add(blob);

    // ------------------------------------------------------------------ flows
    const flowMat = (f) => { f.material.transparent = true; return f; };
    const fuelPath = (s) => new THREE.CatmullRomCurve3([
      V3(XB1 + 0.1, TY - 0.08, 0.03), V3(1.28, TY - 0.12, 0.03), V3(XV + s * 0.05 + 0.08, TY - 0.13, 0.03), V3(XV + s * 0.055, TY - 0.03, 0.03),
      V3(XV + s * 0.055, TY + 0.07, 0.03), V3(XV - 0.18, TY + 0.15 + 0.03 * s, 0.03), V3(0.52, TY + 0.05 * s, 0.03), V3(XP, TY + 0.06 * s, 0.03),
      V3(-0.05, TY + 0.08 * s, 0.03), V3(-0.45, TY + 0.04 * s, 0.03), sp(0.15, -0.035 * s, 0.03), sp(LS * 0.55, -0.035 * s, 0.03), sp(LS - 0.02, -0.03 * s, 0.03),
      sp(LS + 0.14, -0.02 * s, 0.03), V3(TIP.x - 0.1 + 0.03 * s, TIP.y - 0.3, 0.03), V3(TIP.x + 0.02 * s, -1.55, 0.03),
    ], false, 'catmullrom', 0.35);
    const fuelFlows = [1, -1].map((s) => { const f = flowMat(P.flow(fuelPath(s), { count: 48, size: 0.026, color: C.cold, intensity: 2.0 })); f.renderOrder = 9; rig.add(f); return f; });
    const airPath = new THREE.CatmullRomCurve3([
      sp(XH, 0.3, 0.02), sp(XH, 0.17, 0.02), ...tubePts.map((v) => v.clone()), V3(XP - 0.06, -0.17, 0.02), V3(XP, -0.1, 0.02), V3(XP, TY - 0.1, 0.03),
      V3(XP - 0.12, TY - 0.06, 0.03), V3(-0.1, TY - 0.05, 0.03), V3(-0.4, TY - 0.03, 0.03),
    ], false, 'catmullrom', 0.3);
    const airFlow = flowMat(P.flow(airPath, { count: 34, size: 0.022, color: C.air, intensity: 2.1 })); airFlow.renderOrder = 10; airFlow.material.depthTest = false; rig.add(airFlow);

    // ------------------------------------------------------------------ annotations
    const ringMat = mat.glow();
    const holeRing = new THREE.Mesh(new THREE.RingGeometry(0.045, 0.068, 40), ringMat); holeRing.position.set(HOLE.x, HOLE.y, 0.03); holeRing.renderOrder = 13; rig.add(holeRing);
    const ringCore = mat.glow();
    const holeBar = new THREE.Mesh(new THREE.RingGeometry(0.0, 0.03, 32), ringCore); holeBar.position.set(HOLE.x, HOLE.y, 0.035); holeBar.renderOrder = 14; rig.add(holeBar);
    const seatMark = new THREE.Mesh(new THREE.BoxGeometry(RH * 2 + 0.16, 0.05, 0.01), mat.glow()); seatMark.renderOrder = 11; seatMark.position.set(XV, POP_Y0 - 0.005, 0.2); rig.add(seatMark);
    const seatCore = new THREE.Mesh(new THREE.BoxGeometry(RH * 2 + 0.12, 0.018, 0.01), mat.glow()); seatCore.renderOrder = 12; seatCore.position.set(XV, POP_Y0 - 0.005, 0.205); rig.add(seatCore);
    seatCore.material.color.setScalar(1.6);
    const arrowMat = mat.emissive(C.accent, 2.0); arrowMat.transparent = true;
    const squeeze = P.arrow(arrowMat, { shaft: 0.035, head: 0.1, headLength: 0.18 }); squeeze.renderOrder = 12; rig.add(squeeze);
    const pullMat = mat.emissive(C.accent, 2.0); pullMat.transparent = true; pullMat.depthTest = false;
    const pullArrows = [-0.1, 0.1].map((dx) => { const a = P.arrow(pullMat, { shaft: 0.016, head: 0.045, headLength: 0.07 }); a.renderOrder = 13; a.userData.dx = dx; rig.add(a); return a; });
    // tube highlight: a teal glow that runs along the air tube from the hole to the handle
    const tubeGlowMat = mat.emissive(C.air, 1.8); tubeGlowMat.transparent = true;
    const tubeGlow = new THREE.Mesh(new THREE.TubeGeometry(tubeCurve, 200, 0.026, 12, false), tubeGlowMat); tubeGlow.renderOrder = 8; rig.add(tubeGlow);
    const tubeIdx = tubeGlow.geometry.index.count;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['NO WIRES,'], ['NO ', ['CHIPS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:it') + 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Air tube', color: C.air, anchor: () => sp(0.75, 0.075, 0.03), at: [700, 1100], from: tTube, to: T.throat - 0.15 });
    overlay.label({ text: 'Venturi', anchor: () => V3(XP + 0.05, TY + 0.14, 0.05), at: [560, 440], from: tThroat, to: T.open - 0.1 });
    overlay.label({ text: 'Diaphragm', color: C.hot, anchor: () => V3(XP - 0.12, YD + 0.06 * pull(lastT) + 0.01, 0.12), at: [270, 560], from: tDiaphragm, to: T.snap - 0.1 });
    overlay.label({ text: 'Latch', anchor: () => V3(XP + 0.07, YB, 0.05), at: [800, 1090], from: tLatch, to: T.snap - 0.1 });
    let lastT = 0;

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [-0.3, -0.5, 0], width: 4.3, az: -16, el: 8 };
    const shots = [
      [0, OPEN_SHOT],
      [1.6, { center: [-0.4, -0.5, 0], width: 4.0, az: -10, el: 8 }, 'outCubic'],
      [tFeels + 0.2, { center: [-1.0, -0.58, 0], width: 3.3, az: -8, el: 7 }, 'inOut'],
      ...whipOut(T.tube, { center: [-1.05, -0.58, 0], width: 3.25, az: -6, el: 7 }, 40),
      ...whipIn(T.tube, { center: [-1.72, -0.7, 0], width: 1.6, az: -18, el: 6 }, -45),
      [tHole + 0.35, { center: [-1.78, -0.72, 0], width: 1.4, az: -10, el: 5 }, 'inOut'],
      [tTubeRun[0], { center: [-1.74, -0.7, 0], width: 1.42, az: -8, el: 5 }, 'linear'],
      [tTubeRun[1], { center: [-0.8, -0.22, 0], width: 2.6, az: -10, el: 6 }, 'inOut'],
      ...whipOut(T.throat, { center: [-0.75, -0.2, 0], width: 2.65, az: -8, el: 6 }, 40),
      ...whipIn(T.throat, { center: [0.4, 0.12, 0], width: 1.75, az: -16, el: 8 }, -45),
      [tThroat + 0.3, { center: [0.32, 0.14, 0], width: 1.6, az: -8, el: 6 }, 'inOut'],
      [tSucks, { center: [0.3, 0.12, 0], width: 1.62, az: -6, el: 6 }, 'linear'],
      [cue('throat.end'), { center: [0.15, -0.08, 0], width: 2.3, az: -6, el: 6 }, 'inOut'],
      [tOpen + 0.2, { center: [-0.8, -0.32, 0], width: 3.3, az: -12, el: 7 }, 'inOut'],
      [T.cover - 0.2, { center: [-0.72, -0.32, 0], width: 3.2, az: -8, el: 7 }, 'linear'],
      ...whipOut(T.cover, { center: [-0.72, -0.32, 0], width: 3.18, az: -7, el: 7 }, 40),
      ...whipIn(T.cover, { center: [-1.72, -0.86, 0], width: 1.75, az: -16, el: 5 }, -45),
      [cue('cover:hole') + 0.2, { center: [-1.8, -0.8, 0], width: 1.5, az: -8, el: 5 }, 'inOut'],
      [T.lift - 0.2, { center: [-1.8, -0.79, 0], width: 1.48, az: -6, el: 5 }, 'linear'],
      ...whipOut(T.lift, { center: [-1.8, -0.79, 0], width: 1.48, az: -5, el: 5 }, 40),
      ...whipIn(T.lift, { center: [0.27, -0.34, 0], width: 1.9, az: -18, el: 6 }, -45),
      [tDiaphragm + 0.1, { center: [0.25, -0.38, 0], width: 1.72, az: -10, el: 6 }, 'inOut'],
      [tLatch + 0.1, { center: [0.26, -0.43, 0], width: 1.68, az: -6, el: 5 }, 'inOut'],
      [T.snap + 0.05, { center: [0.27, -0.43, 0], width: 1.69, az: -5, el: 5 }, 'linear'],
      [tSnap - 0.08, { center: [0.62, -0.3, 0], width: 2.6, az: -10, el: 7 }, 'inOut'],
      [T.twist - 0.25, { center: [0.64, -0.28, 0], width: 2.55, az: -6, el: 7 }, 'linear'],
      ...whipOut(T.twist, { center: [0.64, -0.28, 0], width: 2.55, az: -5, el: 7 }, 40),
      ...whipIn(T.twist, { center: [-1.62, -0.85, 0], width: 2.0, az: -16, el: 6 }, -45),
      [tCov2 + 0.05, { center: [-1.7, -0.82, 0], width: 1.85, az: -10, el: 6 }, 'inOut'],
      [tClick - 0.08, { center: [-0.55, -0.48, 0], width: 3.8, az: -10, el: 7 }, 'inOut'],
      [T.loop - 0.2, { center: [-0.5, -0.48, 0], width: 3.85, az: -8, el: 7 }, 'linear'],
      ...whipOut(T.loop, { center: [-0.5, -0.48, 0], width: 3.9, az: -7, el: 7 }, 40, 0.16),
      ...whipIn(T.loop, { center: [-0.4, -0.5, 0], width: 4.2, az: -13, el: 8 }, -45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4), YELLOW = col(C.accent).multiplyScalar(2.0);

    function update(t) {
      lastT = t;
      stage.floor.position.y = -1.95;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSnap, 0.045) + shake(t, tClick, 0.035) + shake(t, tReset[1], 0.01, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.2, [3.4, 7.5, 7]);

      // the glass move: solid front skins dissolve in the hook, come back for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

      // latch: diaphragm, collar, balls, plunger
      const pl = pull(t), bo = balls(t), dr = drop(t);
      const weak = (t >= T.open && t < T.cover) ? 0.08 * (0.5 + 0.5 * Math.sin(t * 9)) * ramp(t, tStreams, tWeak) : 0;
      const h = LIFT * pl + 0.012 * weak;
      diaphragm.scale.y = 0.004 + h; diaphragm.position.y = YD;
      diaMat.emissiveIntensity = 0.1 + 0.9 * pulse(t, tDiaphragm + 0.15, 0.5) + 0.4 * pulse(t, tPulls + 0.3, 0.6);
      collarG.position.y = h;
      const bx = lerp(0.054, 0.095, bo);
      ballL.position.set(XP - bx, YB, 0); ballR.position.set(XP + bx, YB, 0);
      ballMat.emissiveIntensity = 1.0 * pulse(t, tLatch + 0.15, 0.55) + 0.5 * pulse(t, tTrips + 0.1, 0.4);
      plunger.position.y = -DROP * dr;

      // lever: from the plunger pin to the trigger end
      const yP = pinY(t);
      const ang = Math.atan2(YLV - yP, XE - XP), len = Math.hypot(XE - XP, YLV - yP);
      lever.position.set((XP + XE) / 2, (yP + YLV) / 2, 0); lever.rotation.z = ang;
      leverBar.scale.x = len + 0.06;
      grip.position.set(len / 2 - 0.1, -0.04, 0);

      // valve + spring
      const v = valve(t);
      const popY = POP_Y0 + v * OPEN;
      valveG.position.y = popY;
      const sy0 = popY + 0.053;
      vSpring.position.set(XV, sy0, 0); vSpring.setLength(TY + RI - sy0);
      springMat.emissiveIntensity = 1.0 * pulse(t, tSpring + 0.12, 0.5) + 0.6 * pulse(t, tSnap + 0.03, 0.35);
      popMat.emissiveIntensity = 0.6 * pulse(t, tSnap + 0.05, 0.4) + 0.4 * pulse(t, tClick + 0.05, 0.35);

      // throat glow (venturi line)
      const tg = pulse(t, tThroat + 0.25, 0.6) + 0.4 * pulse(t, tSucks + 0.2, 0.5);
      throatMat.emissiveIntensity = 0.5 * tg; throatCut.emissiveIntensity = 0.45 * tg;

      // air tube glow runs from the hole to the handle (tube line)
      const run = ramp(t, tTubeRun[0], tTubeRun[1], 'inOut');
      const tgOn = (t >= T.tube && t < T.open) ? ramp(t, tTube - 0.1, tTube + 0.15) * (1 - ramp(t, T.throat + 0.4, T.throat + 0.8)) : 0;
      tubeGlow.visible = tgOn > 0.01;
      tubeGlow.geometry.setDrawRange(0, Math.max(3, Math.floor(tubeIdx * Math.max(0.06, run) / 3) * 3));
      tubeGlowMat.opacity = 0.75 * tgOn;

      // fuel and air
      const fo = fuelOn(t) * fuelReach(t);
      fuelFlows.forEach((f, i) => {
        f.update(t, { speed: 0.33, amount: fuelReach(t), phase: i * 0.5 / 48 });
        f.material.opacity = fuelOn(t); f.visible = f.visible && fo > 0.01;
      });
      const ao = airOn(t);
      airFlow.update(t, { speed: 0.26, amount: 1 });
      airFlow.material.opacity = ao; airFlow.visible = airFlow.visible && ao > 0.01;

      // fuel level in the neck
      const lv = level(t);
      liquid.scale.y = Math.max(0.01, lv - (YN0 + 0.02));
      surface.position.set(XN, lv, 0); surface.rotation.z = 0.0;
      surfMat.opacity = 0.35;

      // hole marker: yellow when named, green while open (air in), red when covered
      let hr = 0, hc = YELLOW, core = false;
      if (t >= T.tube && t < T.throat) hr = ramp(t, tHole - 0.05, tHole + 0.15) * (1 - ramp(t, tTubeRun[0] + 0.6, tTubeRun[0] + 1.0));
      else if (t >= T.open && t < T.cover) { hr = ramp(t, tOpen - 0.05, tOpen + 0.15); hc = GREEN; }
      else if (t >= T.cover && t < T.lift) { hr = 1; hc = t < tCovered ? GREEN : RED; core = t >= tCovered; }
      else if (t >= T.twist && t < T.loop) { hr = ramp(t, tCov2 - 0.1, tCov2 + 0.05); hc = RED; core = true; }
      else if (t < T.tube) hr = window01(t, tFeels - 0.05, T.tube - 0.1, 0.12, 0.15);
      holeRing.visible = hr > 0.01; holeBar.visible = hr > 0.01 && core;
      ringMat.color.copy(hc).multiplyScalar(1 + 0.6 * pulse(t, tHole + 0.1, 0.4) + 0.6 * pulse(t, tCut + 0.1, 0.45) + 0.5 * pulse(t, tOpen + 0.1, 0.4) + 0.4 * pulse(t, tFeels + 0.1, 0.4));
      ringMat.opacity = 0.95 * hr;
      ringCore.color.copy(RED).multiplyScalar(1.1); ringCore.opacity = 0.85 * hr;
      const hs = 1 + 0.25 * pulse(t, tCut + 0.1, 0.4) + 0.25 * pulse(t, tHole + 0.1, 0.4);
      holeRing.scale.setScalar(hs);

      // seat marker: red bar once the valve has slammed shut
      let sm = 0;
      if (t >= T.snap && t < T.twist) sm = ramp(t, tSnap, tSnap + 0.1);
      else if (t >= T.twist && t < T.loop) sm = ramp(t, tClick, tClick + 0.1);
      seatMark.visible = sm > 0.01; seatCore.visible = sm > 0.01;
      seatMark.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tShut + 0.05, 0.45) + 0.5 * pulse(t, tSnap + 0.05, 0.4) + 0.5 * pulse(t, tEarly + 0.05, 0.4));
      seatMark.material.opacity = 0.9 * sm; seatCore.material.opacity = 0.95 * sm;

      // squeeze arrow on the trigger: hook and loop
      let sa = 0;
      if (t < T.tube) sa = 1 - ramp(t, T.tube - 0.5, T.tube - 0.1);
      else if (t >= T.loop) sa = ramp(t, T.loop + 0.05, T.loop + 0.3);
      arrowMat.opacity = sa; squeeze.visible = sa > 0.01;
      if (squeeze.visible) {
        const bob = 0.03 * pulse(t, 1.0, 0.5) + 0.03 * pulse(t, tReset[0] + 0.2, 0.4);
        squeeze.setFromTo([XE - 0.05, YLV - 0.5 - bob, 0.12], [XE - 0.05, YLV - 0.07, 0.12]);
      }

      // suction arrows in the chamber: pulling the diaphragm up
      let pa = 0;
      if (t >= T.lift && t < T.snap) pa = ramp(t, tSuction, tSuction + 0.2) * (1 - ramp(t, tLatch + 0.2, tLatch + 0.45));
      else if (t >= T.twist && t < T.loop) pa = window01(t, tCov2, tClick, 0.08, 0.1);
      pullMat.opacity = pa;
      pullArrows.forEach((a, i) => {
        const u = 0.6 + 0.4 * ((t * 2.2 + i * 0.5) % 1);
        a.setFromTo([XP + a.userData.dx, YD - 0.04 + h, 0.2], [XP + a.userData.dx, YD + 0.13 + h, 0.2], pa > 0.01 ? u : 0);
      });

      // splash (twist): droplets fly from the surface to the hole, a blob lands on it
      const splash = t >= T.twist && t < T.loop;
      drops.forEach((d) => {
        const t0 = tSplash + 0.04 * d.k, t1 = tCov2 + 0.02 * (d.k % 3);
        const u = splash ? clamp((t - t0) / (t1 - t0)) : 0;
        const on = splash && t > t0 && t < t1 + 0.18;
        d.s.visible = on;
        if (on) {
          const sx = XN + 0.12 + 0.03 * (d.k - 3), sy = LVTW + 0.04;
          const ex = HOLE.x + 0.025 * (d.k - 3) + 0.03, ey = HOLE.y - 0.02 + 0.02 * (d.k % 2);
          const k = Math.min(1, u);
          d.s.position.set(lerp(sx, ex, k), lerp(sy, ey, k) + 0.22 * Math.sin(Math.PI * k) - 0.15 * ramp(t, t1, t1 + 0.18, 'inQuad'), 0.03 + 0.01 * (d.k % 3));
        }
      });
      const bl = splash ? ramp(t, tCov2 - 0.08, tCov2 + 0.05) * (1 - ramp(t, tClick + 0.35, tClick + 0.7)) : 0;
      blob.visible = bl > 0.01; blob.scale.set(1.2 * bl, 0.8 * bl, 1 * bl);
      blob.position.set(HOLE.x + 0.025, HOLE.y - 0.03 - 0.12 * ramp(t, tClick + 0.35, tClick + 0.7, 'inQuad'), 0.03);
      dropMat.opacity = 0.92;

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -18, { dur: 1.8 });                       // the fuel rush under the hook
    SND(tFeels + 0.12, 'tick', -11, { pitch: 1.2 });
    cutWhoosh(T.tube);
    SND(tHole + 0.05, 'pop', -12, { pitch: 1.15 });
    SND(tTube, 'pop', -12, { pitch: 0.95 });
    SND(tTubeRun[0], 'slide', -15, { dur: tTubeRun[1] - tTubeRun[0] });
    cutWhoosh(T.throat);
    SND(tThroat, 'pop', -12);
    SND(tThroat + 0.1, 'whoosh', -15, { dur: 0.9 });
    [0, 0.12, 0.24].forEach((d, i) => SND(tSucks + 0.1 + d, 'tick', -12, { pitch: 1.3 + 0.12 * i }));
    SND(tOpen + 0.08, 'tick', -11, { pitch: 1.5 });
    SND(tStreams + 0.05, 'whoosh', -16, { dur: 0.7 });
    SND(tRise[0] + 0.1, 'slide', -14, { dur: tRise[1] - tRise[0] - 0.1 });
    SND(tCovered + 0.03, 'click', -10, { pitch: 0.9 });
    SND(tCut + 0.2, 'buzz', -15);
    cutWhoosh(T.lift);
    SND(tPulls + 0.1, 'slide', -14, { dur: tLatch - tPulls });
    SND(tDiaphragm, 'pop', -12, { pitch: 0.9 });
    SND(tLatch, 'pop', -12, { pitch: 1.1 });
    SND(tLatch + 0.4, 'click', -9, { pitch: 1.3 });
    SND(tSpring + 0.05, 'tick', -12, { pitch: 1.0 });
    SND(tSnap - 0.02, 'thunk', -6); SND(tSnap, 'clunk', -10);
    SND(tShut + 0.1, 'buzz', -16);
    cutWhoosh(T.twist);
    SND(tSplash, 'whoosh', -12, { dur: 0.5, reverse: true });
    SND(tCov2, 'click', -11, { pitch: 0.9 });
    SND(tClick - 0.02, 'thunk', -7); SND(tClick, 'clunk', -11);
    SND(tEarly + 0.15, 'buzz', -16);
    cutWhoosh(T.loop);
    SND(tReset[0], 'slide', -14, { dur: tReset[1] - tReset[0], reverse: true });
    SND(tReset[1], 'click', -10);
    SND(tReset[1] + 0.1, 'whoosh', -16, { dur: T.end - tReset[1] - 0.1 });

    return { update, sounds };
  },
};
