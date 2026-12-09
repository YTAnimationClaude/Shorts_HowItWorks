// Episode 013 — the fire extinguisher's dip tube (why it only sprays powder when held upright).
// One set, joined by whip-pans between its regions:
//   a stored-pressure powder extinguisher sliced lengthwise: the red body (back half solid with cut faces,
//   front half glass), the powder in the lower part, the gas squeezed in above it, the dip tube from the valve
//   down to near the bottom, the valve head (poppet under its seat, stem up to the squeeze lever, carry handle),
//   the hose and nozzle. The whole extinguisher turns over (rotation about the viewing axis, which keeps the
//   section plane z = 0 in place) and the powder slides to the other end.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, kf, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, sealed: cue('sealed') - 0.08, tube: cue('tube') - 0.08, open: cue('open') - 0.08,
      push: cue('push') - 0.08, payoff: cue('payoff') - 0.08, flip: cue('flip') - 0.08, gas: cue('gas') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tUp = cue('hook:upside') - 0.02;                      // hook: it turns over
    const tUpEnd = tUp + 0.6;
    const tHiss = cue('hook:hisses') - 0.05;
    const tPowder = cue('part:powder') - 0.05;
    const tGasW = cue('part:gas') - 0.05;
    const tPushing = cue('part:pushing') - 0.05;
    const tHandle = cue('sealed:handle') - 0.05;
    const tSealed = cue('sealed:sealed') - 0.05;
    const tNothing = cue('sealed:nothing') - 0.05;
    const tTubeW = cue('tube:tube') - 0.05;
    const tReach = [cue('tube:reaches') - 0.05, cue('tube:powder') + 0.1];
    const tTubePowder = cue('tube:powder') - 0.05;
    const tSqueeze = cue('open:squeeze') - 0.02;
    const tOpens = cue('open:opens') - 0.02;
    const tPresses = cue('push:presses') - 0.05;
    const tUpTube = cue('push:up') - 0.05;
    const tBlasts = cue('payoff:blasts') - 0.04;
    const tFlip = [cue('flip:flip') - 0.02, cue('flip:over') + 0.35];
    const tFalls = cue('flip:falls') - 0.12;
    const tTubesEnd = cue("flip:tube's") - 0.05;
    const tNow = cue('gas:now') - 0.02;
    const tGas2 = cue('gas:gas') - 0.05;
    const tComes = cue('gas:comes') - 0.05;
    const tUpright = cue('loop:upright') - 0.05;

    // ------------------------------------------------------------------ dimensions (scene units, upright)
    const R = 0.55, RI = 0.51, YB = -1.35, YBI = -1.31, YW = 0.75, YN = 1.05, YNI = 1.03, YNT = 1.15;
    const RN = 0.17, RNI = 0.13;
    const rOut = (y) => (y <= YW ? R : RN + (R - RN) * Math.cos((Math.PI / 2) * clamp((y - YW) / (YN - YW))));
    const rIn = (y) => {
      if (y < YBI + 0.1) { const d = clamp(YBI + 0.1 - y, 0, 0.1); return 0.41 + Math.sqrt(Math.max(0, 0.01 - d * d)); }
      if (y <= YW) return RI;
      if (y >= YNI) return RNI;
      return RNI + (RI - RNI) * Math.cos((Math.PI / 2) * (y - YW) / (YNI - YW));
    };
    const RT = 0.042, RTI = 0.03, YT0 = -1.24, YT1 = 1.18;      // dip tube radii, mouth, top
    const HX0 = -0.24, HX1 = 0.28, HY0 = 1.15, HY1 = 1.55, HZ = 0.17; // valve head block
    const PIV = [-0.2, 1.61], LEV_T = 0.05, LEV_L = 1.0;        // squeeze lever
    const PHI0 = 0.06, PHI1 = -0.215;                           // lever angle released / squeezed
    const STEM_L = 0.307;                                       // stem from poppet top to lever
    const L0 = 0.22;                                            // powder level, upright
    const PIVOT_Y = 0.15;                                       // the extinguisher turns about (0, PIVOT_Y)
    const NOZ0 = V3(0.8, -0.2, 0), NOZD = V3(0.34, -1, 0).normalize(), NOZL = 0.26;
    const TIP = NOZ0.clone().addScaledVector(NOZD, NOZL);

    // ------------------------------------------------------------------ the story's state
    // squeeze (0 released .. 1 lever down, valve open)
    const squeeze = (t) => {
      if (t < T.part) return 1;
      if (t < T.open) return 0;
      if (t < T.flip) return ramp(t, tSqueeze + 0.05, tSqueeze + 0.3, 'inOut');
      if (t < T.gas) return 0;
      if (t < T.loop) return ramp(t, tNow, tNow + 0.25, 'inOut');
      return 1;
    };
    // turned over (0 upright .. 1 upside down)
    const flipU = (t) => {
      if (t < T.part) return ramp(t, tUp, tUpEnd, 'inOut');
      if (t < T.flip) return 0;
      if (t < T.loop) return ramp(t, tFlip[0], tFlip[1], 'inOut');
      return 0;
    };
    // powder settled at the head end (0 at the bottom .. 1 at the head end), body coordinates
    const tFallTw = Math.max(tFlip[1] - 0.15, tFalls);
    const settle = (t) => {
      if (t < T.part) return ramp(t, tUp + 0.3, tUpEnd + 0.25, 'inQuad');
      if (t < T.flip) return 0;
      if (t < T.loop) return ramp(t, tFallTw, tFallTw + 0.42, 'inQuad');
      return 0;
    };
    // powder stream: how far along the path (0..1) and how strong
    const powderReach = (t) => {
      if (t < T.open) return 1;
      if (t < T.flip) return kf(t, [[tOpens + 0.1, 0], [tUpTube + 0.45, 0.5, 'inOut'], [tBlasts + 0.05, 1, 'inQuad']]);
      return 1;
    };
    const powderOn = (t) => {
      if (t < T.part) return 1 - ramp(t, tUp + 0.2, tUp + 0.42);
      if (t < T.open) return 0;
      if (t < T.flip) return t > tOpens + 0.1 ? 1 : 0;
      if (t < T.loop) return 0;
      return 1;
    };
    // gas stream (upside down)
    const gasReach = (t) => {
      if (t < T.part) return ramp(t, tUp + 0.45, tHiss + 0.1, 'linear');
      if (t >= T.gas && t < T.loop) return ramp(t, tNow + 0.2, tComes + 0.05, 'linear');
      return 0;
    };
    const gasOn = (t) => {
      if (t < T.part) return ramp(t, tUp + 0.4, tUp + 0.55) * (1 - ramp(t, T.part - 0.12, T.part));
      if (t >= T.gas && t < T.loop) return ramp(t, tNow + 0.15, tNow + 0.3);
      return 0;
    };
    const sprayPowder = (t) => powderOn(t) * ramp(powderReach(t), 0.93, 1.0, 'linear');
    const sprayGas = (t) => gasOn(t) * ramp(gasReach(t), 0.9, 1.0, 'linear');

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const BODY = '#a5262d', BODY_CUT = '#cf8a8d';
    const HEAD = '#3b414c', HEAD_CUT = '#7a8291';
    const M = {
      body: withClip(mat.metal(BODY, 0.38), clipBack),
      bodyFront: withClip(mat.metal(BODY, 0.38, { transparent: true }), clipFront),
      head: withClip(mat.metal(HEAD, 0.42), clipBack),
      headFront: withClip(mat.metal(HEAD, 0.42, { transparent: true }), clipFront),
      hose: withClip(new THREE.MeshStandardMaterial({ color: col('#1d2028'), metalness: 0, roughness: 0.8, side: THREE.DoubleSide }), clipBack),
      hoseFront: withClip(new THREE.MeshStandardMaterial({ color: col('#1d2028'), metalness: 0, roughness: 0.8, transparent: true }), clipFront),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      bodyCut: mat.cut(BODY_CUT), headCut: mat.cut(HEAD_CUT),
      slot: mat.cut('#1f232b'),
    };
    M.body.side = THREE.DoubleSide;
    const fronts = [M.bodyFront, M.headFront, M.hoseFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    const rig = new THREE.Group(); rig.position.y = PIVOT_Y; scene.add(rig);
    const ex = new THREE.Group(); ex.position.y = -PIVOT_Y; rig.add(ex);

    // vertical solid of revolution, sectioned: back half with cut faces, front solid skin and glass
    const vLathe = (parent, profile, back, cutM, front, seg = 96) => {
      const g = P.latheCut(profile, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: seg });
      parent.add(g);
      const pts = profile.map(([r, yy]) => new THREE.Vector2(r, yy)); pts.push(pts[0].clone());
      for (const m of [front, M.glass]) {
        const h = P.mesh(new THREE.LatheGeometry(pts, seg, -Math.PI / 2, Math.PI), m);
        if (m === M.glass) noShadow(h); parent.add(h);
      }
    };

    // ================================================================== BODY
    {
      const prof = [[0, YB], [0.43, YB]];
      for (let i = 1; i <= 8; i++) { const a = -Math.PI / 2 + (i / 8) * (Math.PI / 2); prof.push([0.43 + 0.12 * Math.cos(a), YB + 0.12 + 0.12 * Math.sin(a)]); }
      for (let i = 0; i <= 14; i++) { const y = YW + (YN - YW) * i / 14; prof.push([rOut(y), y]); }
      prof.push([RN, YNT], [RNI, YNT]);
      for (let i = 0; i <= 14; i++) { const y = YNI - (YNI - YW) * i / 14; prof.push([rIn(y), y]); }
      for (let i = 0; i <= 8; i++) { const a = (i / 8) * (-Math.PI / 2); prof.push([0.41 + 0.1 * Math.cos(a), YBI + 0.1 + 0.1 * Math.sin(a)]); }
      prof.push([0, YBI]);
      vLathe(ex, prof, M.body, M.bodyCut, M.bodyFront);
    }

    // ================================================================== VALVE HEAD
    const headG = new THREE.Group(); ex.add(headG);
    {
      const mk = (m) => { const b = P.box(HX1 - HX0, HY1 - HY0, HZ * 2, m, 0.035); b.position.set((HX0 + HX1) / 2, (HY0 + HY1) / 2, 0); return b; };
      headG.add(mk(M.head)); headG.add(mk(M.headFront)); headG.add(noShadow(mk(M.glass)));
      headG.add(P.cutFace([
        [HX0, HY0, -0.1, HY1],
        [0.1, HY0, HX1, 1.33], [0.1, 1.40, HX1, HY1],
        [-0.1, HY0, -RT, 1.18], [RT, HY0, 0.1, 1.18],
        [-0.1, 1.29, -0.035, 1.32], [0.035, 1.29, 0.1, 1.32],
        [-0.1, 1.40, -0.016, HY1], [0.016, 1.40, 0.1, HY1],
      ], M.headCut, 0.001));
      headG.add(P.cutFace([[-0.1, 1.18, 0.1, 1.40], [0.1, 1.33, HX1, 1.40], [-0.016, 1.40, 0.016, HY1]], M.slot, -0.06));
      // the outlet port where the hose screws on
      const port = P.axisCylinder(0.07, HX1 - 0.01, HX1 + 0.08, M.head); port.position.y = 1.365; headG.add(port);
    }
    // the squeeze lever (pivot at the back of the head) and the fixed carry handle under it
    const leverMat = mat.signal('#c9ced6', 0.0); leverMat.metalness = 0.75; leverMat.roughness = 0.32; leverMat.emissive = col(C.accent);
    const lever = new THREE.Group(); lever.position.set(PIV[0], PIV[1], 0); ex.add(lever);
    { const bar = P.box(LEV_L, LEV_T, 0.13, leverMat, 0.02); bar.position.x = LEV_L / 2 - 0.05; lever.add(bar);
      const knuckle = P.mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.16, 24), mat.darkSteel()); knuckle.rotation.x = Math.PI / 2; lever.add(knuckle); }
    {
      const handle = P.box(0.62, 0.045, 0.13, mat.metal('#aeb4bd', 0.35), 0.02);
      handle.position.set(0.52, 1.395, 0); handle.rotation.z = -0.16; ex.add(handle);
    }
    // poppet (under its seat) and stem
    const popMat = mat.signal('#c9ced6', 0.0); popMat.metalness = 0.7; popMat.roughness = 0.3; popMat.emissive = col(C.accent);
    const valveG = new THREE.Group(); ex.add(valveG);
    { const d = P.mesh(new THREE.CylinderGeometry(0.068, 0.068, 0.028, 40), popMat); d.position.y = -0.014 - 0.004; valveG.add(d);
      const r = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.006, 40), mat.rubber('#1f2329')); r.position.y = -0.003; valveG.add(r);
      const s = P.mesh(new THREE.CylinderGeometry(0.014, 0.014, STEM_L, 16), mat.metal('#c9ced6', 0.3)); s.position.y = STEM_L / 2; valveG.add(s); }
    const leverAng = (t) => lerp(PHI0, PHI1, squeeze(t));
    const stemTop = (t) => { const a = leverAng(t); return PIV[1] + (0 - PIV[0]) * Math.tan(a) - (LEV_T / 2) / Math.cos(a); };

    // ================================================================== DIP TUBE (whole, glass-like blue so the stream inside shows)
    const tubeMat = mat.signal(C.cold, 0.05); tubeMat.transparent = true; tubeMat.opacity = 0.3; tubeMat.depthWrite = false; tubeMat.side = THREE.DoubleSide;
    const tubeBackMat = withClip(mat.signal(C.cold, 0.05), clipBack); tubeBackMat.side = THREE.DoubleSide;
    {
      const prof = [[RTI, YT0], [RT, YT0], [RT, YT1], [RTI, YT1]];
      const g = P.latheCut(prof, tubeBackMat, mat.cut('#8fd0ff'), { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 40 });
      ex.add(g);
      const pts = prof.map(([r, y]) => new THREE.Vector2(r, y)); pts.push(pts[0].clone());
      const front = noShadow(P.mesh(new THREE.LatheGeometry(pts, 40, -Math.PI / 2, Math.PI), tubeMat)); front.renderOrder = 7; ex.add(front);
    }
    // glow that runs down the tube (tube line)
    const tubeGlowMat = mat.emissive(C.cold, 1.7); tubeGlowMat.transparent = true;
    const tubeGlowGeo = new THREE.CylinderGeometry(RT + 0.012, RT + 0.012, YT1 - YT0, 20, 60, true);
    tubeGlowGeo.translate(0, -(YT1 - YT0) / 2, 0);
    const tubeGlow = new THREE.Mesh(tubeGlowGeo, tubeGlowMat); tubeGlow.position.y = YT1; tubeGlow.renderOrder = 8; ex.add(tubeGlow);

    // ================================================================== HOSE + NOZZLE
    const hosePts = [[HX1 + 0.06, 1.365, 0], [0.4, 1.355, 0], [0.55, 1.23, 0], [0.7, 0.98, 0], [0.77, 0.55, 0], [0.78, 0.05, 0], [NOZ0.x, NOZ0.y, 0]];
    for (const m of [M.hose, M.hoseFront, M.glass]) { const h = P.tube(hosePts, 0.055, m, { tension: 0.45, segments: 140 }); if (m === M.glass) noShadow(h); ex.add(h); }
    {
      const mk = (m) => { const c = P.mesh(new THREE.CylinderGeometry(0.035, 0.062, NOZL, 32, 1, true), m); c.position.copy(NOZ0).addScaledVector(NOZD, NOZL / 2); c.quaternion.setFromUnitVectors(V3(0, 1, 0), NOZD.clone().negate()); return c; };
      const nb = withClip(mat.plastic('#22262e', 0.5), clipBack); nb.side = THREE.DoubleSide;
      ex.add(mk(nb)); ex.add(mk(M.hoseFront)); ex.add(noShadow(mk(M.glass)));
    }

    // ================================================================== POWDER and GAS volumes (rebuilt from their extent)
    const powderMat = withClip(mat.signal('#e98a3c', 0.08), clipBack); powderMat.roughness = 0.9; powderMat.clearcoat = 0; powderMat.side = THREE.DoubleSide;
    const powderCut = mat.cut('#ffbe85'); powderCut.emissive = col(C.hot); powderCut.emissiveIntensity = 0.0;
    const powderMesh = P.mesh(new THREE.BufferGeometry(), powderMat); ex.add(powderMesh);
    const powderFace = P.mesh(new THREE.BufferGeometry(), powderCut, { cast: false }); powderFace.position.z = 0.002; ex.add(powderFace);
    const gasMat = withClip(mat.liquid(C.air, 0.14), clipBack); gasMat.depthWrite = false; gasMat.side = THREE.DoubleSide; gasMat.emissiveIntensity = 0.25;
    const gasMeshes = [0, 1].map(() => { const m = P.mesh(new THREE.BufferGeometry(), gasMat, { cast: false, receive: false }); m.renderOrder = 2; ex.add(m); return m; });
    const slabLathe = (a, b, shrink) => {
      const pts = [new THREE.Vector2(0, a), new THREE.Vector2(Math.max(0.01, rIn(a) - shrink - 0.015), a)];
      const n = 28;
      for (let i = 0; i <= n; i++) { const y = a + (b - a) * i / n; pts.push(new THREE.Vector2(Math.max(0.02, rIn(y) - shrink), y)); }
      pts.push(new THREE.Vector2(Math.max(0.01, rIn(b) - shrink - 0.015), b), new THREE.Vector2(0, b));
      return new THREE.LatheGeometry(pts, 64, Math.PI / 2, Math.PI);
    };
    const sidePoly = (y0, y1, sgn, inner) => {
      const pts = []; const n = 20;
      for (let i = 0; i <= n; i++) { const y = y0 + (y1 - y0) * i / n; pts.push(new THREE.Vector2(sgn * (rIn(y) - 0.008), y)); }
      pts.push(new THREE.Vector2(sgn * inner, y1), new THREE.Vector2(sgn * inner, y0));
      return new THREE.Shape(pts);
    };
    let powderKey = '';
    const setPowder = (a, b) => {
      const key = `${a.toFixed(4)}:${b.toFixed(4)}`;
      if (key === powderKey) return; powderKey = key;
      powderMesh.geometry.dispose(); powderMesh.geometry = slabLathe(a, b, 0.008);
      const shapes = [];
      const ta = Math.max(a, YT0), tb = Math.min(b, YT1 + 0.2);
      if (tb <= ta) { shapes.push(sidePoly(a, b, 1, 0), sidePoly(a, b, -1, 0)); }
      else {
        shapes.push(sidePoly(ta, tb, 1, RT + 0.002), sidePoly(ta, tb, -1, RT + 0.002));
        if (a < ta - 0.002) shapes.push(sidePoly(a, ta, 1, 0), sidePoly(a, ta, -1, 0));
      }
      powderFace.geometry.dispose(); powderFace.geometry = new THREE.ShapeGeometry(shapes, 4);
    };
    let gasKey = '';
    const setGas = (segs) => {
      const key = segs.map((s) => s.map((v) => v.toFixed(4)).join(',')).join('|');
      if (key === gasKey) return; gasKey = key;
      gasMeshes.forEach((m, i) => {
        m.geometry.dispose();
        if (segs[i]) { m.geometry = slabLathe(segs[i][0], segs[i][1], 0.012); m.visible = true; }
        else { m.geometry = new THREE.BufferGeometry(); m.visible = false; }
      });
    };
    const YGT = 1.12;                                            // top of the gas space (inside the neck)
    const slab = (t) => { const s = settle(t); return [lerp(YBI, -0.42, s), lerp(L0, 1.1, s)]; };
    const gasSegs = (a, b) => { const out = []; if (a > YBI + 0.03) out.push([YBI, a - 0.015]); if (b < YGT - 0.03) out.push([b + 0.015, YGT]); return out; };

    // gas particles: jiggling inside the gas space
    const NG = 44;
    const gasDotMat = mat.emissive(C.air, 1.5); gasDotMat.transparent = true;
    const gasDots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.02, 10, 8), gasDotMat, NG); gasDots.frustumCulled = false; gasDots.renderOrder = 5; ex.add(gasDots);
    const dObj = new THREE.Object3D();

    // ------------------------------------------------------------------ flows (body coordinates; they turn with it)
    const streamPts = [V3(0, YT0 - 0.04, 0.012), V3(0, YT0 + 0.3, 0.012), V3(0, 0.2, 0.012), V3(0, YT1 - 0.04, 0.012), V3(0.03, 1.2, 0.012), V3(0.07, 1.235, 0.012),
      V3(0.04, 1.28, 0.012), V3(0.03, 1.31, 0.012), V3(0.06, 1.355, 0.012), V3(0.2, 1.365, 0.012), V3(HX1 + 0.08, 1.365, 0.012),
      ...hosePts.slice(1).map(([x, y]) => V3(x, y, 0.012)), TIP.clone().setZ(0.012)];
    const streamCurve = new THREE.CatmullRomCurve3(streamPts, false, 'catmullrom', 0.3);
    const mkFlow = (curve, color, count, size, inten) => { const f = P.flow(curve, { count, size, color, intensity: inten }); f.material.transparent = true; f.material.depthTest = false; f.renderOrder = 9; ex.add(f); return f; };
    const powderFlow = mkFlow(streamCurve, C.hot, 70, 0.022, 1.9);
    const gasFlow = mkFlow(streamCurve, C.air, 60, 0.02, 2.0);
    const intakePath = (s) => new THREE.CatmullRomCurve3([V3(0.3 * s, YT0 + 0.12, 0.012), V3(0.16 * s, YT0 - 0.02, 0.012), V3(0.03 * s, YT0 - 0.05, 0.012), V3(0, YT0 + 0.02, 0.012)], false, 'catmullrom', 0.4);
    const pIntake = [1, -1].map((s) => mkFlow(intakePath(s), C.hot, 10, 0.02, 1.8));
    const gIntake = [1, -1].map((s) => mkFlow(intakePath(s), C.air, 10, 0.018, 1.9));
    // spray from the nozzle: particles fan out along the nozzle's direction
    const NS = 80;
    const mkSpray = (color, inten) => { const m = mat.emissive(color, inten); m.transparent = true; const s = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 8), m, NS); s.frustumCulled = false; s.renderOrder = 10; ex.add(s); return s; };
    const powderSpray = mkSpray(C.hot, 1.7), gasSpray = mkSpray(C.air, 1.8);
    const NPERP = V3(-NOZD.y, NOZD.x, 0);
    const setSpray = (s, t, on, len, spread, speed) => {
      s.visible = on > 0.01; s.material.opacity = on;
      if (!s.visible) return;
      for (let k = 0; k < NS; k++) {
        const u = (((k / NS + t * speed + rand(k) * 0.37) % 1) + 1) % 1;
        const d = u * len;
        const lat = (rand(k + 300) - 0.5) * 2 * spread * (0.15 + u);
        dObj.position.copy(TIP).addScaledVector(NOZD, d).addScaledVector(NPERP, lat);
        dObj.position.z = 0.02 + (rand(k + 700) - 0.5) * 0.3 * u;
        const fade = Math.min(1, u / 0.06) * (1 - u) ** 0.7;
        dObj.scale.setScalar(Math.max(0.0001, (0.7 + 1.6 * u) * fade));
        dObj.updateMatrix(); s.setMatrixAt(k, dObj.matrix);
      }
      s.instanceMatrix.needsUpdate = true;
    };

    // ------------------------------------------------------------------ annotations
    const RED = col(C.stop).multiplyScalar(2.4), GREEN = col(C.go).multiplyScalar(2.3), YELLOW = col(C.accent).multiplyScalar(2.0);
    const seatMark = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.04, 0.01), mat.glow()); seatMark.renderOrder = 11; seatMark.position.set(0, 1.29, 0.2); ex.add(seatMark);
    const seatCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.014, 0.01), mat.glow()); seatCore.renderOrder = 12; seatCore.position.set(0, 1.29, 0.205); ex.add(seatCore);
    seatCore.material.color.setScalar(1.6);
    const ringMat = mat.glow();
    const mouthRing = new THREE.Mesh(new THREE.RingGeometry(0.1, 0.13, 48), ringMat); mouthRing.position.set(0, YT0, 0.06); mouthRing.renderOrder = 13; ex.add(mouthRing);
    const pressMat = mat.emissive(C.air, 2.0); pressMat.transparent = true; pressMat.depthTest = false;
    const pressArrows = [-0.34, -0.17, 0.17, 0.34].map((x) => { const a = P.arrow(pressMat, { shaft: 0.018, head: 0.05, headLength: 0.08 }); a.userData.x = x; a.renderOrder = 13; ex.add(a); return a; });
    const sqMat = mat.emissive(C.accent, 2.0); sqMat.transparent = true;
    const sqArrow = P.arrow(sqMat, { shaft: 0.022, head: 0.06, headLength: 0.1 }); sqArrow.renderOrder = 12; ex.add(sqArrow);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["THERE'S NO"], [['PUMP', 'accent'], ' INSIDE']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:it') + 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Powder', color: C.hot, anchor: () => V3(-0.3, -0.75, 0.02), at: [190, 1090], from: tPowder, to: T.sealed - 0.1 });
    overlay.label({ text: 'Gas', color: C.air, anchor: () => V3(0.28, 0.55, 0.02), at: [820, 470], from: tGasW, to: T.sealed - 0.1 });
    overlay.label({ text: 'Valve', anchor: () => V3(-0.07, 1.29, 0.05), at: [230, 520], from: tSealed, to: T.tube - 0.1 });
    overlay.label({ text: 'Dip tube', color: C.cold, anchor: () => V3(0.04, clamp(camY - 0.15, YT0 + 0.15, YT1 - 0.2), 0.03), at: [760, 560], from: tTubeW, to: T.open - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [0.2, 0.12, 0], width: 4.1, az: -14, el: 8 };
    const shots = [
      [0, OPEN_SHOT],
      [tUp, { center: [0.15, 0.12, 0], width: 3.95, az: -9, el: 8 }, 'outCubic'],
      [T.part - 0.2, { center: [0.1, 0.12, 0], width: 3.85, az: -6, el: 8 }, 'inOut'],
      ...whipOut(T.part, { center: [0.1, 0.12, 0], width: 3.85, az: -5, el: 8 }, 40),
      ...whipIn(T.part, { center: [0.0, -0.2, 0], width: 3.4, az: -18, el: 7 }, -45),
      [tGasW + 0.2, { center: [0.02, -0.12, 0], width: 3.3, az: -10, el: 7 }, 'inOut'],
      [T.sealed - 0.2, { center: [0.02, -0.05, 0], width: 3.25, az: -7, el: 7 }, 'inOut'],
      ...whipOut(T.sealed, { center: [0.02, -0.05, 0], width: 3.25, az: -6, el: 7 }, 40),
      ...whipIn(T.sealed, { center: [0.12, 1.36, 0], width: 1.35, az: -16, el: 6 }, -45),
      [tSealed + 0.2, { center: [0.08, 1.33, 0], width: 1.2, az: -9, el: 5 }, 'inOut'],
      [T.tube - 0.2, { center: [0.08, 1.33, 0], width: 1.18, az: -6, el: 5 }, 'linear'],
      ...whipOut(T.tube, { center: [0.08, 1.33, 0], width: 1.18, az: -5, el: 5 }, 40),
      ...whipIn(T.tube, { center: [0.0, 0.95, 0], width: 1.9, az: -16, el: 6 }, -45),
      [tReach[0], { center: [0.0, 0.85, 0], width: 1.9, az: -10, el: 6 }, 'inOut'],
      [tReach[1], { center: [0.0, -0.85, 0], width: 1.9, az: -8, el: 6 }, 'inOut'],
      [T.open - 0.2, { center: [0.0, -0.9, 0], width: 1.85, az: -6, el: 6 }, 'linear'],
      ...whipOut(T.open, { center: [0.0, -0.9, 0], width: 1.85, az: -5, el: 6 }, 40),
      ...whipIn(T.open, { center: [0.15, 1.4, 0], width: 1.5, az: -16, el: 6 }, -45),
      [tOpens + 0.1, { center: [0.12, 1.36, 0], width: 1.35, az: -9, el: 5 }, 'inOut'],
      [T.push + 0.1, { center: [0.05, 0.4, 0], width: 3.0, az: -10, el: 7 }, 'inOut'],
      [tUpTube, { center: [0.05, 0.2, 0], width: 3.2, az: -8, el: 7 }, 'inOut'],
      [T.payoff, { center: [0.3, 0.0, 0], width: 3.7, az: -10, el: 7 }, 'inOut'],
      [T.flip - 0.2, { center: [0.3, -0.02, 0], width: 3.75, az: -7, el: 7 }, 'linear'],
      ...whipOut(T.flip, { center: [0.3, -0.02, 0], width: 3.75, az: -6, el: 7 }, 40),
      ...whipIn(T.flip, { center: [0.05, 0.12, 0], width: 3.9, az: -16, el: 8 }, -45),
      [tFlip[1], { center: [0.0, 0.2, 0], width: 3.6, az: -10, el: 8 }, 'inOut'],
      [tTubesEnd + 0.1, { center: [0.0, 1.0, 0], width: 2.3, az: -8, el: 7 }, 'inOut'],
      [T.gas + 0.1, { center: [0.0, 0.95, 0], width: 2.3, az: -7, el: 7 }, 'linear'],
      [tComes, { center: [-0.25, 0.3, 0], width: 3.7, az: -9, el: 8 }, 'inOut'],
      [T.loop - 0.2, { center: [-0.25, 0.3, 0], width: 3.75, az: -7, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [-0.25, 0.3, 0], width: 3.75, az: -6, el: 8 }, 40, 0.16),
      ...whipIn(T.loop, { center: [0.18, 0.12, 0], width: 4.0, az: -11, el: 8 }, -45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    let camY = 0.55;
    function update(t) {
      stage.floor.position.y = -1.85;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tPushing + 0.35, 0.02, 0.3) + shake(t, tBlasts + 0.1, 0.04) + shake(t, tFallTw + 0.42, 0.04) + shake(t, tUp + 0.85, 0.025);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      camY = s.center[1];
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      // the glass move: solid front skins dissolve in the hook, come back for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.end - 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

      // turning over
      rig.rotation.z = Math.PI * flipU(t);

      // lever, stem, poppet
      const a = leverAng(t);
      lever.rotation.z = a;
      const top = stemTop(t);
      valveG.position.set(0, top - STEM_L, 0);
      leverMat.emissiveIntensity = 0.9 * pulse(t, tHandle + 0.15, 0.5) + 0.8 * pulse(t, tSqueeze + 0.15, 0.45) + 0.5 * pulse(t, tNow + 0.12, 0.4);
      popMat.emissiveIntensity = 0.7 * pulse(t, tSealed + 0.15, 0.45) + 0.7 * pulse(t, tOpens + 0.12, 0.45);

      // powder and gas
      const [pa, pb] = slab(t);
      setPowder(pa, pb);
      setGas(gasSegs(pa, pb));
      const glowP = 0.5 * pulse(t, tPowder + 0.2, 0.55) + 0.35 * pulse(t, tBlasts + 0.1, 0.5);
      powderMat.emissiveIntensity = 0.08 + glowP * 0.4; powderCut.emissiveIntensity = glowP * 0.35;
      const gasGlow = pulse(t, tGasW + 0.2, 0.6) + 0.6 * pulse(t, tPresses + 0.15, 0.5) + 0.7 * pulse(t, tGas2 + 0.15, 0.5);
      gasMat.opacity = 0.14 + 0.12 * gasGlow;
      // gas dots fill the gas space
      const segs = gasSegs(pa, pb); const total = segs.reduce((acc, [y0, y1]) => acc + (y1 - y0), 0);
      const press = (t >= T.part && t < T.sealed) ? ramp(t, tPushing, tPushing + 0.3) : (t >= T.push && t < T.payoff) ? ramp(t, tPresses, tPresses + 0.3) : 0;
      for (let i = 0; i < NG; i++) {
        let f = rand(i * 3 + 1) * total, y = YGT;
        for (const [y0, y1] of segs) { if (f <= y1 - y0) { y = y0 + f; break; } f -= y1 - y0; }
        y += 0.025 * Math.sin(t * (2.1 + rand(i) * 1.4) + i * 1.7);
        const lim = Math.max(0.02, rIn(clamp(y, YBI, YGT)) - 0.07);
        const x = (rand(i * 3 + 2) * 2 - 1) * lim + 0.025 * Math.sin(t * (1.7 + rand(i + 50)) + i);
        dObj.position.set(x, y - 0.03 * press * Math.abs(Math.sin(t * 6 + i)), -0.04 - rand(i * 3 + 3) * 0.25);
        dObj.scale.setScalar(total > 0.02 ? 1 : 0.0001); dObj.updateMatrix(); gasDots.setMatrixAt(i, dObj.matrix);
      }
      gasDots.instanceMatrix.needsUpdate = true;
      gasDotMat.color.copy(col(C.air)).multiplyScalar(1.3 + 0.9 * gasGlow);

      // streams
      const po = powderOn(t), pr = powderReach(t);
      powderFlow.update(t, { speed: 0.3, amount: pr }); powderFlow.material.opacity = po; powderFlow.visible = powderFlow.visible && po > 0.01;
      pIntake.forEach((f, i) => { f.update(t, { speed: 0.9, phase: i * 0.05 }); f.material.opacity = po; f.visible = po > 0.01 && pr > 0.02; });
      const go = gasOn(t), gr = gasReach(t);
      gasFlow.update(t, { speed: 0.34, amount: gr }); gasFlow.material.opacity = go; gasFlow.visible = gasFlow.visible && go > 0.01;
      gIntake.forEach((f, i) => { f.update(t, { speed: 0.9, phase: i * 0.05 }); f.material.opacity = go; f.visible = go > 0.01; });
      setSpray(powderSpray, t, sprayPowder(t), 0.95, 0.3, 1.1);
      setSpray(gasSpray, t, sprayGas(t) * 0.85, 0.8, 0.38, 1.4);

      // dip tube glow runs down (tube line)
      const run = ramp(t, tReach[0], tReach[1] - 0.1, 'inOut');
      const tgOn = (t >= T.tube && t < T.open) ? ramp(t, tTubeW - 0.05, tTubeW + 0.15) : (t >= T.push && t < T.payoff) ? 0.6 * window01(t, tUpTube, T.payoff, 0.15, 0.3) : 0;
      tubeGlow.visible = tgOn > 0.01;
      tubeGlow.scale.y = (t >= T.tube && t < T.open) ? Math.max(0.03, run) : 1;
      tubeGlowMat.opacity = 0.55 * tgOn;
      tubeMat.emissiveIntensity = 0.05 + 0.5 * tgOn;

      // seat marker: red while sealed, green once open
      let sm = 0, sc = RED, core = true;
      if (t >= T.sealed && t < T.tube) sm = ramp(t, tSealed, tSealed + 0.12);
      else if (t >= T.open && t < T.push + 0.6) { sm = 1 - ramp(t, T.push + 0.2, T.push + 0.6); const g = ramp(t, tOpens, tOpens + 0.12); sc = g > 0.5 ? GREEN : RED; core = g <= 0.5; }
      seatMark.visible = sm > 0.01; seatCore.visible = sm > 0.01 && core;
      seatMark.material.color.copy(sc).multiplyScalar(1 + 0.6 * pulse(t, tNothing + 0.1, 0.45) + 0.5 * pulse(t, tOpens + 0.1, 0.4));
      seatMark.material.opacity = 0.92 * sm; seatCore.material.opacity = 0.95 * sm;

      // ring at the tube's mouth: when the tube reaches the powder, and when it ends up in the gas
      let rr = 0;
      if (t >= T.tube && t < T.open) rr = ramp(t, tTubePowder, tTubePowder + 0.15);
      else if (t >= T.flip && t < T.loop) rr = ramp(t, tTubesEnd, tTubesEnd + 0.15);
      mouthRing.visible = rr > 0.01;
      ringMat.color.copy(YELLOW).multiplyScalar(1 + 0.6 * pulse(t, tTubePowder + 0.12, 0.4) + 0.6 * pulse(t, tTubesEnd + 0.12, 0.4));
      ringMat.opacity = 0.95 * rr;
      mouthRing.scale.setScalar(1 + 0.2 * pulse(t, tTubesEnd + 0.12, 0.4) + 0.2 * pulse(t, tTubePowder + 0.12, 0.4));

      // gas pressing down on the powder
      pressMat.opacity = press;
      pressArrows.forEach((ar, i) => {
        const u = 0.55 + 0.45 * ((t * 2.0 + i * 0.27) % 1);
        ar.setFromTo([ar.userData.x, pb + 0.36, 0.25], [ar.userData.x, pb + 0.04, 0.25], press > 0.01 ? u : 0);
      });

      // squeeze arrow on the lever end
      let sa = 0;
      if (t >= T.open && t < T.push) sa = window01(t, tSqueeze - 0.1, tOpens + 0.3, 0.1, 0.2);
      else if (t >= T.gas && t < T.loop) sa = window01(t, tNow - 0.1, tNow + 0.6, 0.1, 0.2);
      sqMat.opacity = sa; sqArrow.visible = sa > 0.01;
      if (sqArrow.visible) {
        const lx = PIV[0] + Math.cos(a) * (LEV_L - 0.15), ly = PIV[1] + Math.sin(a) * (LEV_L - 0.15);
        sqArrow.setFromTo([lx, ly + 0.36, 0.15], [lx, ly + 0.05, 0.15]);
      }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -17, { dur: tUp + 0.4 });                   // powder spraying under the hook
    SND(tUp, 'turn', -13, { dur: 0.6 });
    SND(tUp + 0.55, 'slide', -15, { dur: 0.35 });
    SND(tUp + 0.85, 'thunk', -12, { pitch: 0.8 });
    SND(tHiss - 0.1, 'whoosh', -13, { dur: T.part - tHiss });         // the hiss
    cutWhoosh(T.part);
    SND(tPowder + 0.05, 'pop', -12, { pitch: 0.95 });
    SND(tGasW + 0.05, 'pop', -12, { pitch: 1.15 });
    SND(tPushing + 0.35, 'thunk', -13, { pitch: 1.1 });
    cutWhoosh(T.sealed);
    SND(tHandle + 0.1, 'tick', -11, { pitch: 1.2 });
    SND(tSealed + 0.05, 'pop', -12);
    SND(tNothing + 0.25, 'buzz', -15);
    cutWhoosh(T.tube);
    SND(tTubeW + 0.05, 'pop', -12, { pitch: 1.05 });
    SND(tReach[0], 'slide', -14, { dur: tReach[1] - tReach[0] - 0.1 });
    SND(tTubePowder + 0.12, 'tick', -11, { pitch: 1.4 });
    cutWhoosh(T.open);
    SND(tSqueeze + 0.28, 'click', -9, { pitch: 1.1 });
    SND(tOpens + 0.12, 'tick', -10, { pitch: 1.6 });
    SND(tPresses + 0.1, 'whoosh', -16, { dur: 0.7 });
    SND(tOpens + 0.3, 'slide', -15, { dur: tBlasts - tOpens - 0.3 });
    SND(tBlasts + 0.05, 'whoosh', -8, { dur: 1.1 });
    SND(cue('payoff.end') + 0.05, 'ding', -13);
    cutWhoosh(T.flip);
    SND(tFlip[0], 'turn', -12, { dur: tFlip[1] - tFlip[0] });
    SND(tFallTw, 'slide', -13, { dur: 0.42 });
    SND(tFallTw + 0.42, 'thunk', -8, { pitch: 0.8 });
    SND(tTubesEnd + 0.12, 'tick', -11, { pitch: 1.3 });
    SND(tNow + 0.26, 'click', -10, { pitch: 1.1 });
    SND(tComes - 0.25, 'whoosh', -12, { dur: T.loop - tComes + 0.1 });   // only gas: the hiss
    SND(cue('gas.end') + 0.03, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'whoosh', -16, { dur: T.end - T.loop - 0.15 });

    return { update, sounds };
  },
};
