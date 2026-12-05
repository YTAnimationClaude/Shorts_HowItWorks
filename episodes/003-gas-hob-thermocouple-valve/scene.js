// Episode 003 — the gas hob's flame-failure valve (thermocouple + electromagnet).
// Two "sets" share the stage and are joined by whip-pans:
//   hob — a gas hob sliced lengthwise through its tap: knob, spindle, valve disc on its seat, the closing
//         spring, the armature and the electromagnet; the outlet pipe up to the burner and its flame; the
//         thermocouple beside the flame and its lead back to the magnet.
//   tip — the thermocouple's tip in the flame, sliced: an outer sheath and an inner wire of a different
//         metal, welded together at the tip.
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
      valve: cue('valve') - 0.08, push: cue('push') - 0.08, thermo: cue('thermo') - 0.08, amp: cue('amp') - 0.08,
      hold: cue('hold') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tMag = cue('amp:powers') - 0.1;                              // whip back from the tip to the magnet
    // valve line
    const tGasValve = cue('valve:gas') - 0.08;
    const tShut = cue('valve:shut') + 0.05;
    const tSpring = cue('valve:spring') - 0.08;
    // push line: the knob goes in, the valve opens, gas runs to the burner, the spark lights it
    const tPress = [cue('push:pressing') + 0.05, cue('push:open') + 0.05];
    const tOpen = cue('push:open') + 0.05;
    const tGas = cue('push:gas') - 0.1;
    const tSpark = cue('push:burner') - 0.05;
    const tLight = cue('push:burner') + 0.2;
    // thermocouple line
    const tThermo = cue('thermo:thermocouple') - 0.08;
    const tMetalA = cue('thermo:different') - 0.05, tMetalB = cue('thermo:metals') + 0.1;
    const tJoined = cue('thermo:tip') - 0.02;
    // current line
    const tHeat = cue('amp:heat') - 0.05;
    const tCurrent = cue('amp:current') - 0.1;
    const tMagnetOn = cue('amp:electromagnet') + 0.05;
    // hold line: the magnet holds, the knob is let go
    const tHolds = cue('hold:holds') - 0.05;
    const tRelease = cue('hold:by') - 0.05;
    const tLetGo = cue('hold:go') + 0.05;
    // twist: flame out, tip cools, magnet lets go, spring snaps the valve shut
    const tOut = cue('twist:blows') - 0.05;
    const tCool = [cue('twist:tip') - 0.1, cue('twist:magnet') + 0.05];
    const tDrop = cue('twist:lets') + 0.05;                            // the magnet loses its grip
    const tSnap = cue('twist:snaps') + 0.08;                           // spring slams the valve shut
    const tOff = cue('twist:off') + 0.05;
    // loop: pressed again, gas, spark, flame -> frame 0
    const tPressL = [T.loop + 0.15, T.loop + 0.5];
    const tSparkL = T.end - 0.62, tLightL = T.end - 0.42;

    // ------------------------------------------------------------------ the story's state
    const OPEN_X = 0.12;                                   // valve travel
    // knob pushed in (0 = out, 1 = in)
    const knobIn = (t) => {
      if (t < T.valve) return 1;
      if (t < T.push) return 0;
      if (t < T.twist) return ramp(t, tPress[0], tPress[1], 'inOut') * (1 - ramp(t, tRelease, tRelease + 0.22, 'outBack'));
      if (t < T.loop) return 0;
      return ramp(t, tPressL[0], tPressL[1], 'inOut');
    };
    // valve open (0 shut .. 1 open): pushed open by the knob, then held by the magnet
    const valveOpen = (t) => {
      if (t < T.valve) return 1;
      if (t < T.push) return 0;
      if (t < tRelease) return knobIn(t);
      if (t < T.twist) return 1;
      if (t < T.loop) return 1 - ramp(t, tSnap - 0.09, tSnap, 'inQuad');
      return knobIn(t);
    };
    // flame (0 out .. 1 full)
    const flame = (t) => {
      if (t < T.valve) return 1;
      if (t < T.push) return 0;
      if (t < T.twist) return ramp(t, tLight - 0.12, tLight + 0.25, 'outCubic');
      if (t < T.loop) return 1 - ramp(t, tOut, tOut + 0.45, 'inQuad');
      return ramp(t, tLightL - 0.1, tLightL + 0.25, 'outCubic');
    };
    // flame lean (the gust that blows it out)
    const gust = (t) => (t >= T.twist && t < T.loop ? ramp(t, tOut - 0.15, tOut + 0.3, 'inOut') : 0);
    // thermocouple temperature (0 cold .. 1 hot)
    const temp = (t) => {
      if (t < T.valve) return 0.35 * ramp(t, 0.2, T.valve, 'linear');
      if (t < T.push) return 0;
      if (t < T.twist) return 0.55 * ramp(t, tLight, T.thermo + 0.6, 'linear') + 0.45 * ramp(t, tHeat, tCurrent, 'inOut');
      if (t < T.loop) return 1 - ramp(t, tCool[0], tCool[1], 'inOut');
      return 0;
    };
    // current in the thermocouple circuit (0..1): runs while the tip is hot
    const current = (t) => {
      if (t < T.amp || t >= T.loop) return 0;
      if (t < T.twist) return ramp(t, tCurrent, tCurrent + 0.35);
      return 1 - ramp(t, tCool[0] + 0.3, tDrop, 'inOut');
    };
    // the magnet is energised and holding the armature
    const magnet = (t) => {
      if (t < T.amp || t >= T.loop) return 0;
      if (t < T.twist) return ramp(t, tMagnetOn - 0.1, tMagnetOn + 0.2);
      return 1 - ramp(t, tDrop - 0.15, tDrop + 0.05);
    };
    // gas flowing
    const gasOn = (t) => {
      if (t < T.valve) return 1;
      if (t < T.push) return 0;
      if (t < T.twist) return ramp(t, tGas - 0.25, tGas + 0.15);
      if (t < T.loop) return 1 - ramp(t, tSnap - 0.05, tSnap + 0.2);
      return ramp(t, tPressL[1] - 0.15, tPressL[1] + 0.1);
    };
    // how far the gas has got along its path since it started (0..1), for the fill-in of the stream
    const gasReach = (t) => {
      if (t < T.valve) return 1;
      if (t < T.push) return 0;
      if (t < T.loop) return ramp(t, tGas - 0.25, tLight - 0.05, 'linear');
      return ramp(t, tPressL[1] - 0.15, tLightL - 0.05, 'linear');
    };

    // ------------------------------------------------------------------ dimensions (hob set, scene units)
    const TY = -0.8;                      // tap axis height
    const RO = 0.28, RI = 0.2;            // tap body outer / bore radius
    const XBODY0 = -1.22, XSEAT0 = -0.36, XSEAT1 = -0.28, XPART0 = 0.56, XPART1 = 0.64, XMAG1 = 1.18;
    const RHOLE = 0.1;                    // seat hole
    const RM = 0.25, RMI = 0.2;           // magnet unit outer / inner
    const DISC_T = 0.06, RDISC = 0.17;
    const ARM_X0 = 0.78, ARM_T = 0.05;    // armature left face when shut
    const POLE_X = ARM_X0 + ARM_T + OPEN_X;   // pole face of the electromagnet
    const XK1 = -1.4, KNOB_L = 0.3, RKNOB = 0.32;   // knob inner face (when out), length, radius
    const PUSH = OPEN_X;                  // the knob's travel
    const FASCIA = [-1.36, -1.3];         // front panel of the stove (x range)
    const PLATE_Y = [0.38, 0.46];         // hob top
    const BX = 0.1;                       // burner axis x (and outlet pipe)
    const RB_CAP = 0.36;
    const TCX = 0.6;                      // thermocouple probe x
    const TC_TOP = 0.78;
    const XIN = -0.75;                    // inlet pipe x

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const BODY = '#8d8a80', BODY_CUT = '#b5b1a5';          // die-cast tap body
    const MAGB = '#5c6474', MAGB_CUT = '#7d8799';          // magnet unit
    const PLATE = '#22262e', PLATE_CUT = '#4a505c';        // hob top
    const FASC = '#3a404c', FASC_CUT = '#5f6674';
    const M = {
      body: withClip(mat.metal(BODY, 0.42), clipBack),
      bodyFront: withClip(mat.metal(BODY, 0.42, { transparent: true }), clipFront),
      mag: withClip(mat.metal(MAGB, 0.38), clipBack),
      magFront: withClip(mat.metal(MAGB, 0.38, { transparent: true }), clipFront),
      plate: withClip(mat.metal(PLATE, 0.3), clipBack),
      plateFront: withClip(mat.metal(PLATE, 0.3, { transparent: true }), clipFront),
      fascia: withClip(mat.metal(FASC, 0.4), clipBack),
      fasciaFront: withClip(mat.metal(FASC, 0.4, { transparent: true }), clipFront),
      pipe: withClip(new THREE.MeshStandardMaterial({ color: col('#b88a4a'), metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide }), clipBack),
      pipeFront: withClip(new THREE.MeshStandardMaterial({ color: col('#b88a4a'), metalness: 0.9, roughness: 0.35, side: THREE.DoubleSide, transparent: true }), clipFront),
      burner: withClip(mat.metal('#6d727c', 0.4), clipBack),
      burnerFront: withClip(mat.metal('#6d727c', 0.4, { transparent: true }), clipFront),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col('#4a4740'), metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      magInner: withClip(new THREE.MeshStandardMaterial({ color: col('#363c48'), metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      bodyCut: mat.cut(BODY_CUT), magCut: mat.cut(MAGB_CUT), plateCut: mat.cut(PLATE_CUT), fasciaCut: mat.cut(FASC_CUT),
      pipeCut: mat.cut('#d9b27a'), burnerCut: mat.cut('#9aa0aa'),
    };
    const fronts = [M.bodyFront, M.magFront, M.plateFront, M.fasciaFront, M.pipeFront, M.burnerFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ================================================================== HOB SET
    const hob = new THREE.Group(); scene.add(hob);
    const xCyl = P.axisCylinder;
    // a part made three times: solid back half, solid front skin (fades in the glass move), glass front
    const triple = (make, back, front) => {
      hob.add(make(back));
      hob.add(make(front));
      hob.add(noShadow(make(M.glass)));
    };
    // ---- tap body (axis along x at y = TY)
    const tapG = new THREE.Group(); tapG.position.y = TY; hob.add(tapG);
    const tapTriple = (make, back, front) => { tapG.add(make(back)); tapG.add(make(front)); tapG.add(noShadow(make(M.glass))); };
    tapTriple((m) => xCyl(RO, XBODY0, XPART1, m), M.body, M.bodyFront);
    tapTriple((m) => xCyl(RM, XPART1 - 0.02, XMAG1, m), M.mag, M.magFront);
    // bore walls
    tapG.add(xCyl(RI, XBODY0 + 0.1, XSEAT0, M.inner, { open: true }));
    tapG.add(xCyl(RI, XSEAT1, XPART0, M.inner, { open: true }));
    tapG.add(xCyl(RMI, XPART1, XMAG1 - 0.06, M.magInner, { open: true }));
    // walls with holes (seat, front wall, partition, magnet end), drawn as annuli along x
    const annulus = (x0, x1, rIn, rOut, m) => {
      const g = P.extrude(P.circlePts(0, 0, rOut, 64, false), x1 - x0, m, { holes: [P.circlePts(0, 0, rIn, 48)], bevel: 0 });
      g.rotation.y = Math.PI / 2; g.position.x = (x0 + x1) / 2; return g;
    };
    tapG.add(annulus(XSEAT0, XSEAT1, RHOLE, RI + 0.005, M.inner));
    tapG.add(annulus(XBODY0, XBODY0 + 0.1, 0.045, RI + 0.005, M.inner));
    tapG.add(annulus(XPART0, XPART1, 0.045, RI + 0.005, M.inner));
    tapG.add(annulus(XMAG1 - 0.06, XMAG1, 0.04, RMI + 0.005, M.magInner));
    // cut faces of the body (z = 0)
    tapG.add(P.cutFace([
      [XBODY0, -RO, XPART1, -RI], [XBODY0, RI, XPART1, RO],
      [XBODY0, -RI, XBODY0 + 0.1, -0.045], [XBODY0, 0.045, XBODY0 + 0.1, RI],
      [XSEAT0, -RI, XSEAT1, -RHOLE], [XSEAT0, RHOLE, XSEAT1, RI],
      [XPART0, -RI, XPART1, -0.045], [XPART0, 0.045, XPART1, RI],
    ], M.bodyCut, 0.001));
    tapG.add(P.cutFace([
      [XPART1, -RM, XMAG1, -RMI], [XPART1, RMI, XMAG1, RM],
      [XMAG1 - 0.06, -RMI, XMAG1, -0.04], [XMAG1 - 0.06, 0.04, XMAG1, RMI],
    ], M.magCut, 0.001));
    // inlet and outlet bosses on the body
    // ---- pipes (vertical, sectioned): inlet from below, outlet up to the burner
    const vPipe = (x, y0, y1, r, m, open = true) => { const c = P.mesh(new THREE.CylinderGeometry(r, r, y1 - y0, 48, 1, open), m); c.position.set(x, (y0 + y1) / 2, 0); return c; };
    const PIPE_RO = 0.09, PIPE_RI = 0.068;
    const pipes = [[XIN, -1.5, TY - RO + 0.03], [BX, TY + RO - 0.03, PLATE_Y[1] + 0.02]];
    for (const [x, y0, y1] of pipes) {
      triple((m) => vPipe(x, y0, y1, PIPE_RO, m), M.pipe, M.pipeFront);
      hob.add(P.cutFace([[x - PIPE_RO, y0, x - PIPE_RI, y1], [x + PIPE_RI, y0, x + PIPE_RO, y1]], M.pipeCut, 0.002));
    }
    // a union nut where the inlet pipe leaves the frame
    triple((m) => vPipe(XIN, -1.56, -1.44, 0.13, m, false), M.pipe, M.pipeFront);
    hob.add(P.cutFace([[XIN - 0.13, -1.56, XIN + 0.13, -1.44]], M.pipeCut, 0.003));
    // ---- the stove's front panel and its hob top
    const slab = (x0, x1, y0, y1, z0, z1, m) => { const b = P.mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
    triple((m) => slab(FASCIA[0], FASCIA[1], -1.45, PLATE_Y[1], -0.8, 0.8, m), M.fascia, M.fasciaFront);
    hob.add(P.cutFace([[FASCIA[0], -1.45, FASCIA[1], TY - 0.05], [FASCIA[0], TY + 0.05, FASCIA[1], PLATE_Y[1]]], M.fasciaCut, 0.002));
    triple((m) => slab(FASCIA[1], 1.42, PLATE_Y[0], PLATE_Y[1], -0.8, 0.8, m), M.plate, M.plateFront);
    hob.add(P.cutFace([[FASCIA[1], PLATE_Y[0], BX - PIPE_RO, PLATE_Y[1]], [BX + PIPE_RO, PLATE_Y[0], TCX - 0.04, PLATE_Y[1]], [TCX + 0.04, PLATE_Y[0], 1.42, PLATE_Y[1]]], M.plateCut, 0.002));
    // ---- burner: a hollow cup with a cap; gas leaves through ports round the rim
    const burnerProfile = [[0.07, 0.46], [0.3, 0.46], [0.3, 0.6], [0.34, 0.6], [0.34, 0.585], [RB_CAP, 0.585], [RB_CAP, 0.68], [0, 0.68], [0, 0.645], [0.26, 0.645], [0.26, 0.5], [0.07, 0.5]];
    {
      const pts = burnerProfile.map(([r, y]) => new THREE.Vector2(r, y));
      const lathe = (m, p0, pl) => { const g = P.mesh(new THREE.LatheGeometry([...pts, pts[0]], 96, p0, pl), m); g.position.x = BX; return g; };
      hob.add(lathe(M.burner, Math.PI / 2, Math.PI));
      hob.add(lathe(M.burnerFront, -Math.PI / 2, Math.PI));
      hob.add(noShadow(lathe(M.glass, -Math.PI / 2, Math.PI)));
      M.burner.side = THREE.DoubleSide; M.burnerFront.side = THREE.DoubleSide;
      const shape = new THREE.Shape(pts);
      for (const s of [1, -1]) { const cap = P.mesh(new THREE.ShapeGeometry(shape), M.burnerCut, { cast: false }); cap.scale.x = s; cap.position.set(BX, 0, 0.002); hob.add(cap); }
    }
    // ---- spark electrode on the far side of the burner
    const ELX = BX - 0.47;
    {
      const e = P.mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.3, 24), mat.plastic('#e7e2d6', 0.5)); e.position.set(ELX, PLATE_Y[1] + 0.15, 0); hob.add(e);
      const tipE = P.mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 12), mat.metal('#c9ced6', 0.3)); tipE.position.set(ELX + 0.03, PLATE_Y[1] + 0.33, 0); tipE.rotation.z = -0.9; hob.add(tipE);
    }
    const sparkMat = mat.glow();
    const spark = new THREE.Mesh(new THREE.SphereGeometry(0.05, 16, 12), sparkMat); spark.position.set(ELX + 0.09, PLATE_Y[1] + 0.37, 0.02); spark.renderOrder = 12; hob.add(spark);
    // ---- flame: tongues round the burner rim (pure function of t: flicker from sines)
    const NF = 18;
    const flameOuter = mat.emissive(C.hot, 1.5); flameOuter.transparent = true; flameOuter.depthWrite = false;
    const flameInner = mat.emissive('#ffd08a', 1.25); flameInner.transparent = true; flameInner.depthWrite = false;
    // a flame tongue: a teardrop of revolution, base at the origin, tip at +y
    const coneGeo = (r, h) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector2(r * Math.pow(u, 0.35) * Math.pow(1 - u, 1.1) / 0.449, u * h)); }
      return new THREE.LatheGeometry(pts, 24);
    };
    const gOuter = coneGeo(0.05, 0.26), gInner = coneGeo(0.026, 0.15);
    const tongues = [];
    for (let i = 0; i < NF; i++) {
      const a = (i / NF) * Math.PI * 2 + 0.17;
      const holder = new THREE.Group(); holder.position.set(BX + Math.cos(a) * (RB_CAP + 0.005), 0.63, Math.sin(a) * (RB_CAP + 0.005)); holder.rotation.y = -a; hob.add(holder);
      const lean = new THREE.Group(); holder.add(lean);
      const o = new THREE.Mesh(gOuter, flameOuter); o.renderOrder = 8; lean.add(o);
      const n = new THREE.Mesh(gInner, flameInner); n.renderOrder = 9; lean.add(n);
      tongues.push({ a, holder, lean, seed: i * 1.7 + 0.3 });
    }
    // ---- thermocouple probe beside the flame (its tip in the tongue on the right)
    const tcMat = mat.metal('#c3c9d2', 0.3);
    const tcTipMat = mat.signal(C.hot, 0.0); tcTipMat.color = col('#c3c9d2');
    {
      const rod = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, TC_TOP - PLATE_Y[0] + 0.02, 24), tcMat); rod.position.set(TCX, (TC_TOP + PLATE_Y[0]) / 2 - 0.06, 0); hob.add(rod);
      const clip = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.06, 24), mat.darkSteel()); clip.position.set(TCX, PLATE_Y[1] + 0.03, 0); hob.add(clip);
    }
    const tcTip = P.mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.12, 24), tcTipMat); tcTip.position.set(TCX, TC_TOP - 0.06, 0); hob.add(tcTip);
    const tcDome = P.mesh(new THREE.SphereGeometry(0.036, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), tcTipMat); tcDome.position.set(TCX, TC_TOP, 0); hob.add(tcDome);
    // ---- the lead: from under the probe round to the magnet unit's end
    const leadPts = [[TCX, PLATE_Y[0] - 0.02, -0.05], [TCX, 0.12, -0.05], [0.9, -0.12, -0.05], [1.24, -0.42, -0.05], [1.3, -0.72, -0.05], [XMAG1 + 0.02, TY, -0.05]];
    const lead = P.tube(leadPts, 0.026, mat.copper(), { tension: 0.4, segments: 160 }); hob.add(lead);
    // current path for the beads: tip -> down the probe -> lead -> coil
    const curPath = new THREE.CatmullRomCurve3([V3(TCX, TC_TOP, 0.05), V3(TCX, PLATE_Y[1], 0.05), ...leadPts.slice(1).map(([x, y]) => V3(x, y, 0.04)), V3(1.06, TY, 0.04)], false, 'catmullrom', 0.4);
    const curFlow = P.flow(curPath, { count: 22, size: 0.026, color: C.accent, intensity: 2.2 }); curFlow.renderOrder = 12; hob.add(curFlow);
    curFlow.material.transparent = true; curFlow.material.depthTest = false;

    // ---- moving parts of the tap (whole, in front of the cut)
    const valveMat = mat.signal(C.cold, 0.15);
    const disc = new THREE.Group(); tapG.add(disc);
    disc.add(xCyl(RDISC, 0.012, DISC_T, valveMat));
    disc.add(xCyl(RDISC - 0.012, 0, 0.014, mat.rubber('#1f2329')));               // rubber face on the seat
    const stem = xCyl(0.03, DISC_T - 0.01, ARM_X0 - XSEAT1 + 0.01, mat.metal('#c9ced6', 0.3)); disc.add(stem);
    const armature = xCyl(0.15, ARM_X0 - XSEAT1, ARM_X0 - XSEAT1 + ARM_T, valveMat); disc.add(armature);
    // the closing spring: from the disc's back to the partition
    const springMat = mat.signal('#c9ced6', 0.0); springMat.metalness = 0.6; springMat.roughness = 0.35;
    const spring = P.spring({ radius: 0.11, wire: 0.017, turns: 8, length: 0.7, material: springMat });
    const springG = new THREE.Group(); springG.rotation.z = -Math.PI / 2; tapG.add(springG); springG.add(spring);
    // electromagnet: iron core and cup, copper coil
    {
      const core = xCyl(0.065, POLE_X, XMAG1 - 0.06, mat.metal('#4d535e', 0.45)); tapG.add(core);
      const cup = P.extrude(P.circlePts(0, 0, 0.185, 64, false), XMAG1 - 0.06 - POLE_X, mat.metal('#4d535e', 0.45), { holes: [P.circlePts(0, 0, 0.16, 48)], bevel: 0 });
      cup.rotation.y = Math.PI / 2; cup.position.x = (POLE_X + XMAG1 - 0.06) / 2; tapG.add(cup);
    }
    const coilMat = mat.signal(C.copper, 0.0); coilMat.emissive = col(C.accent); coilMat.metalness = 0.55; coilMat.roughness = 0.4;
    const coilG = new THREE.Group(); tapG.add(coilG);
    for (let i = 0; i < 7; i++) { const r = P.mesh(new THREE.TorusGeometry(0.115, 0.04, 12, 40), coilMat); r.rotation.y = Math.PI / 2; r.position.x = POLE_X + 0.04 + i * 0.022; coilG.add(r); }
    // knob and spindle (the knob is outside the stove)
    const knob = new THREE.Group(); tapG.add(knob);
    {
      const km = mat.plastic('#2b3039', 0.5);
      knob.add(xCyl(RKNOB, XK1 - KNOB_L, XK1 - 0.04, km));
      knob.add(xCyl(RKNOB - 0.05, XK1 - KNOB_L - 0.03, XK1 - KNOB_L, km));
      const grip = P.box(0.22, RKNOB * 2 + 0.06, 0.12, km, 0.04); grip.position.x = XK1 - KNOB_L - 0.12; knob.add(grip);
      const mark = P.box(0.012, 0.18, 0.04, mat.plastic('#e7e2d6'), 0.005); mark.position.set(XK1 - KNOB_L - 0.235, RKNOB - 0.06, 0); knob.add(mark);
      knob.add(xCyl(0.04, XK1 - 0.05, XSEAT1 - 0.002, mat.metal('#c9ced6', 0.3)));  // spindle, tip on the disc
    }
    // push arrow on the knob (annotation), seat marker, magnet contact marker
    const pushMat = mat.emissive(C.accent, 2.0); pushMat.transparent = true;
    const pushArrow = P.arrow(pushMat, { shaft: 0.04, head: 0.11, headLength: 0.2 }); pushArrow.renderOrder = 12; hob.add(pushArrow);
    const seatMark = new THREE.Mesh(new THREE.BoxGeometry(0.06, RHOLE * 2 + 0.16, 0.01), mat.glow()); seatMark.renderOrder = 11; seatMark.position.set((XSEAT0 + XSEAT1) / 2, TY, 0.3); hob.add(seatMark);
    const seatCore = new THREE.Mesh(new THREE.BoxGeometry(0.022, RHOLE * 2 + 0.12, 0.01), mat.glow()); seatCore.renderOrder = 12; seatCore.position.set((XSEAT0 + XSEAT1) / 2, TY, 0.305); hob.add(seatCore);
    seatCore.material.color.setScalar(1.6);
    const holdMark = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.34, 0.01), mat.glow()); holdMark.renderOrder = 11; holdMark.position.set(POLE_X - 0.005, TY, 0.2); hob.add(holdMark);
    // gas: one stream from the inlet through the seat to the outlet, then up into the burner and out at the rim
    const gasPath = (side) => new THREE.CatmullRomCurve3([
      V3(XIN, -1.45, 0.02), V3(XIN, TY - 0.22, 0.02), V3(XIN + 0.15, TY - 0.05, 0.02), V3(XSEAT0 - 0.05, TY + (side > 0 ? 0.05 : -0.05), 0.02),
      V3(XSEAT1 + 0.02, TY + (side > 0 ? 0.06 : -0.06), 0.02), V3(-0.12, TY + (side > 0 ? 0.185 : -0.185), 0.02), V3(BX - 0.03, TY + 0.12, 0.02),
      V3(BX, TY + 0.4, 0.02), V3(BX, 0.4, 0.02), V3(BX, 0.56, 0.02), V3(BX + side * 0.2, 0.62, 0.02), V3(BX + side * (RB_CAP + 0.04), 0.625, 0.02),
    ], false, 'catmullrom', 0.35);
    const gasFlows = [1, -1].map((s) => { const f = P.flow(gasPath(s), { count: 30, size: 0.03, color: C.air, intensity: 1.9 }); f.renderOrder = 9; f.material.transparent = true; hob.add(f); return f; });

    // ================================================================== TIP SET (the thermocouple tip, sliced)
    const tip = new THREE.Group(); scene.add(tip);
    const TIPY = 0.35;                    // centre of the tip's dome
    const sheathCol = '#aeb6c4', wireCol = C.copper;
    const lathePts = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    const dome = (r, y0, n, from, to) => { const out = []; for (let i = 0; i <= n; i++) { const a = lerp(from, to, i / n); out.push([Math.cos(a) * r, y0 + Math.sin(a) * r]); } return out; };
    // sheath: tube + dome (two pieces so the tip can glow on its own)
    const sheathLow = [[0.22, -2.3], [0.3, -2.3], [0.3, 0.05], [0.22, 0.05]];
    const sheathTop = [[0.22, 0.05], [0.3, 0.05], [0.3, TIPY], ...dome(0.3, TIPY, 16, 0.0, Math.PI / 2).slice(1), [0, TIPY + 0.22], ...dome(0.22, TIPY, 16, Math.PI / 2, 0).slice(1)];
    const wire = [[0, -2.3], [0.085, -2.3], [0.085, TIPY - 0.02], [0.13, TIPY + 0.1], [0.11, TIPY + 0.17], [0.05, TIPY + 0.21], [0, TIPY + 0.215]];
    const insul = [[0.085, -2.3], [0.22, -2.3], [0.22, TIPY - 0.12], [0.085, TIPY - 0.12]];
    const sheathMat = mat.metal(sheathCol, 0.3), sheathTipMat = mat.signal(sheathCol, 0.0);
    sheathTipMat.metalness = 0.8; sheathTipMat.roughness = 0.32; sheathTipMat.emissive = col(C.hot);
    const wireMat = mat.signal(wireCol, 0.0); wireMat.metalness = 0.8; wireMat.roughness = 0.3; wireMat.emissive = col(C.accent);
    const sheathCut = mat.cut('#d3d8e0'); sheathCut.emissive = col(C.accent); sheathCut.emissiveIntensity = 0;
    const sheathTipCut = mat.cut('#d3d8e0'); sheathTipCut.emissive = col(C.hot); sheathTipCut.emissiveIntensity = 0;
    const wireCut = mat.cut('#e9b48a'); wireCut.emissive = col(C.accent); wireCut.emissiveIntensity = 0;
    const tipGlass = mat.ghost(C.ghost, 0.03, 0.35);
    const addLathe = (pts, m, cutM, glass = true) => {
      tip.add(P.latheCut(pts, m, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 72 }));
      if (glass) { const g = P.mesh(new THREE.LatheGeometry(lathePts([...pts, pts[0]]), 72, -Math.PI / 2, Math.PI), tipGlass); noShadow(g); tip.add(g); }
    };
    addLathe(sheathLow, sheathMat, sheathCut);
    addLathe(sheathTop, sheathTipMat, sheathTipCut);
    addLathe(wire, wireMat, wireCut, false);
    addLathe(insul, mat.plastic('#6f6a60', 0.7), mat.cut('#8b867b'), false);
    // the weld (junction) marker
    const jMat = mat.glow();
    const junction = new THREE.Mesh(new THREE.RingGeometry(0.07, 0.1, 40), jMat); junction.position.set(0, TIPY + 0.19, 0.02); junction.renderOrder = 12; tip.add(junction);
    // big flame tongues licking the tip from the burner side
    const bigTongues = [];
    const tipFlameO = mat.emissive(C.hot, 1.3); tipFlameO.transparent = true; tipFlameO.depthWrite = false;
    const tipFlameM = mat.emissive('#ffa040', 1.3); tipFlameM.transparent = true; tipFlameM.depthWrite = false;
    const tipFlameI = mat.emissive('#ffd890', 1.15); tipFlameI.transparent = true; tipFlameI.depthWrite = false;
    const bigO = coneGeo(0.2, 1.45), bigM = coneGeo(0.13, 1.15), bigI = coneGeo(0.07, 0.8);
    [[-0.62, -0.95, -0.32, 0.45], [-0.78, -0.85, -0.05, 0.55], [-0.5, -1.05, 0.3, 0.36], [-0.95, -0.7, -0.2, 0.68]].forEach(([x, y, z, lean], i) => {
      const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.z = -lean; tip.add(g);
      [[bigO, tipFlameO, 8], [bigM, tipFlameM, 9], [bigI, tipFlameI, 10]].forEach(([geo, m, ro]) => { const o = new THREE.Mesh(geo, m); o.renderOrder = ro; g.add(o); });
      bigTongues.push({ g, lean, seed: i * 2.3 + 0.7 });
    });
    // current beads: down the inner wire, back up the sheath
    const downPath = new THREE.CatmullRomCurve3([V3(0, TIPY + 0.18, 0.02), V3(0, -2.2, 0.02)]);
    const upPath = new THREE.CatmullRomCurve3([V3(0.26, -2.2, 0.02), V3(0.26, TIPY, 0.02), V3(0.18, TIPY + 0.18, 0.02)]);
    const tipFlows = [downPath, upPath].map((c) => { const f = P.flow(c, { count: 14, size: 0.035, color: C.accent, intensity: 2.2 }); f.renderOrder = 12; f.material.transparent = true; f.material.depthTest = false; tip.add(f); return f; });

    // ------------------------------------------------------------------ which set is on screen
    const setAt = (t) => (t < T.thermo ? 'hob' : t < tMag ? 'tip' : 'hob');

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY YOU ', ['HOLD', 'accent']], ['THE KNOB']];
    overlay.card({ lines: hookLines, from: 0, to: cue("hook:it's") + 0.15, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const discCentre = () => V3(XSEAT1 + valveOpen(lastT) * OPEN_X + 0.03, TY + 0.13, 0.12);
    overlay.label({ text: 'Gas valve', color: C.cold, anchor: discCentre, at: [250, 1110], from: tGasValve, to: T.push - 0.15 });
    overlay.label({ text: 'Spring', anchor: () => V3(0.25, TY + 0.11, 0.1), at: [790, 600], from: tSpring, to: T.push - 0.15 });
    overlay.label({ text: 'Thermocouple', color: C.hot, anchor: () => V3(0.22, -0.5, 0.25), at: [560, 1110], from: tThermo, to: T.amp - 0.1 });
    overlay.label({ text: 'Electromagnet', anchor: () => V3(POLE_X + 0.08, TY + 0.15, 0.17), at: [560, 1120], from: cue('amp:electromagnet') - 0.08, to: T.hold + 1.0 });
    let lastT = 0;

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [-0.5, -0.35, 0], width: 4.0, az: -20, el: 10 };
    const shots = [
      [0, OPEN],
      [1.6, { center: [-0.4, -0.3, 0], width: 3.75, az: -12, el: 9 }, 'outCubic'],
      [cue('hook:fire') + 0.1, { center: [0.15, -0.05, 0], width: 3.2, az: -6, el: 10 }, 'inOut'],
      ...whipOut(T.valve, { center: [0.18, -0.03, 0], width: 3.15, az: -4, el: 10 }, 40),
      ...whipIn(T.valve, { center: [-0.62, -0.82, 0], width: 2.75, az: -16, el: 6 }, -45),
      [tSpring + 0.2, { center: [-0.5, -0.8, 0], width: 2.6, az: -7, el: 5 }, 'inOut'],
      [T.push - 0.1, { center: [-0.55, -0.8, 0], width: 2.6, az: -5, el: 5 }, 'linear'],
      [tPress[0] + 0.1, { center: [-0.8, -0.78, 0], width: 3.0, az: -9, el: 6 }, 'inOut'],
      [tGas + 0.1, { center: [-0.6, -0.62, 0], width: 3.1, az: -12, el: 7 }, 'linear'],
      [Math.min(tLight + 0.1, T.thermo - 0.3), { center: [-0.05, -0.12, 0], width: 3.35, az: -14, el: 9 }, 'inOut'],
      ...whipOut(T.thermo, { center: [-0.03, -0.1, 0], width: 3.3, az: -9, el: 9 }, 40),
      ...whipIn(T.thermo, { center: [-0.05, -0.15, 0], width: 2.7, az: -18, el: 6 }, -45),
      [tMetalB, { center: [0, -0.05, 0], width: 2.35, az: -9, el: 5 }, 'inOut'],
      [tJoined + 0.25, { center: [0, 0.3, 0], width: 1.95, az: -4, el: 6 }, 'inOut'],
      [T.amp + 0.2, { center: [0, 0.28, 0], width: 1.98, az: 0, el: 6 }, 'linear'],
      [tCurrent + 0.3, { center: [0, -0.25, 0], width: 2.6, az: 8, el: 4 }, 'inOut'],
      [tMag - 0.2, { center: [0, -0.28, 0], width: 2.65, az: 10, el: 4 }, 'linear'],
      ...whipOut(tMag, { center: [0, -0.28, 0], width: 2.65, az: 10, el: 4 }, 40),
      ...whipIn(tMag, { center: [0.75, -0.45, 0], width: 2.75, az: -22, el: 8 }, -45),
      [cue('amp.end'), { center: [0.75, -0.5, 0], width: 2.6, az: -14, el: 6 }, 'inOut'],
      [T.hold + 0.2, { center: [0.7, -0.52, 0], width: 2.62, az: -11, el: 6 }, 'linear'],
      [tRelease + 0.1, { center: [-0.4, -0.68, 0], width: 3.55, az: -14, el: 7 }, 'inOut'],
      [tLetGo + 0.2, { center: [-0.38, -0.66, 0], width: 3.6, az: -10, el: 7 }, 'linear'],
      ...whipOut(T.twist, { center: [-0.38, -0.66, 0], width: 3.6, az: -9, el: 7 }, 40),
      ...whipIn(T.twist, { center: [0.2, -0.05, 0], width: 3.2, az: -18, el: 10 }, -45),
      [tCool[1], { center: [0.3, -0.12, 0], width: 3.05, az: -10, el: 9 }, 'inOut'],
      [tDrop + 0.1, { center: [0.15, -0.45, 0], width: 3.3, az: -8, el: 8 }, 'inOut'],
      [tSnap + 0.05, { center: [-0.1, -0.68, 0], width: 3.1, az: -6, el: 7 }, 'inOut'],
      [T.loop - 0.2, { center: [-0.15, -0.6, 0], width: 3.2, az: -4, el: 7 }, 'linear'],
      ...whipOut(T.loop, { center: [-0.15, -0.6, 0], width: 3.25, az: -3, el: 7 }, 40, 0.16),
      ...whipIn(T.loop, { center: [-0.48, -0.33, 0], width: 3.85, az: -14, el: 9 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4), YELLOW = col(C.accent).multiplyScalar(2.0);
    const flick = (t, s) => 1 + 0.1 * Math.sin(t * 23 + s * 3.1) + 0.06 * Math.sin(t * 37 + s * 1.3) + 0.05 * Math.sin(t * 11 + s);

    function update(t) {
      lastT = t;
      const set = setAt(t);
      hob.visible = set === 'hob'; tip.visible = set === 'tip';
      stage.floor.position.y = set === 'hob' ? -1.62 : -2.4;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSnap, 0.045) + shake(t, tOpen - 0.05, 0.012, 0.25) + shake(t, tPressL[1], 0.01, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.2, [3.4, 7.5, 7]);

      if (set === 'hob') {
        // the glass move: solid front skins dissolve in the hook, come back for the loop
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

        // knob, valve, spring
        const k = knobIn(t), v = valveOpen(t);
        knob.position.x = k * PUSH;
        disc.position.x = XSEAT1 + v * OPEN_X;
        const sx0 = XSEAT1 + v * OPEN_X + DISC_T;
        springG.position.x = sx0; spring.setLength(XPART0 - sx0);
        springMat.emissive = col(C.accent);
        springMat.emissiveIntensity = 0.9 * pulse(t, tSpring + 0.15, 0.5) + 0.7 * pulse(t, tSnap + 0.02, 0.4);
        valveMat.emissiveIntensity = 0.15 + 0.8 * pulse(t, tGasValve + 0.2, 0.5) + 0.5 * pulse(t, tHolds + 0.15, 0.45);

        // push arrow: on while the knob is being held in
        let pa = 0;
        if (t < T.valve) pa = 1;
        else if (t >= T.push && t < T.twist) pa = ramp(t, tPress[0] - 0.25, tPress[0]) * (1 - ramp(t, tRelease - 0.05, tRelease + 0.15));
        else if (t >= T.loop) pa = ramp(t, tPressL[0] - 0.2, tPressL[0]);
        pushMat.opacity = pa; pushArrow.visible = pa > 0.01;
        if (pushArrow.visible) {
          const xf = XK1 - KNOB_L - 0.26 + k * PUSH;
          const bob = 0.03 * pulse(t, 1.2, 0.5) + 0.03 * pulse(t, cue('hook:hold') + 0.1, 0.4);
          pushMat.color.copy(YELLOW).multiplyScalar(0.85 + 0.25 * pulse(t, cue('hook:hold') + 0.1, 0.4));
          pushArrow.setFromTo([xf - 0.3 - bob, TY, 0.0], [xf + 0.06, TY, 0.0]);
        }

        // seat marker: red bar while shut and blocked (valve line, twist); green flash as it opens
        let sm = 0, sc = RED, core = false;
        if (t >= T.valve && t < T.push) { sm = ramp(t, tShut - 0.05, tShut + 0.15); core = true; }
        else if (t >= T.push && t < T.thermo) { sm = (t < tOpen ? 1 : 1 - ramp(t, tOpen + 0.5, tOpen + 0.9)); sc = t < tOpen ? RED : GREEN; core = t < tOpen; }
        else if (t >= T.twist && t < T.loop) { sm = ramp(t, tSnap - 0.02, tSnap + 0.08); core = true; }
        seatMark.visible = sm > 0.01; seatCore.visible = sm > 0.01 && core;
        seatMark.material.color.copy(sc).multiplyScalar(1 + 0.5 * pulse(t, tOpen + 0.05, 0.4) + 0.6 * pulse(t, tSnap + 0.05, 0.45) + 0.5 * pulse(t, tShut + 0.1, 0.4));
        seatMark.material.opacity = 0.9 * sm; seatCore.material.opacity = 0.95 * sm;

        // magnet: coil glows while energised; contact marker green while it holds
        const mg = magnet(t);
        coilMat.emissiveIntensity = 0.85 * mg * (1 + 0.4 * pulse(t, tMagnetOn + 0.1, 0.5));
        const hm = (t >= T.hold && t < T.twist) ? ramp(t, tHolds, tHolds + 0.2) : (t >= T.twist && t < T.loop ? 1 - ramp(t, tDrop - 0.1, tDrop + 0.05) : 0);
        holdMark.visible = hm > 0.01;
        holdMark.material.color.copy(GREEN).multiplyScalar(1 + 0.7 * pulse(t, tLetGo, 0.5) + 0.4 * pulse(t, tHolds + 0.15, 0.4));
        holdMark.material.opacity = 0.9 * hm;

        // gas
        const go = gasOn(t), reach = gasReach(t);
        gasFlows.forEach((f, i) => { f.update(t, { speed: 0.42, amount: reach, phase: i * 0.5 / 30 }); f.material.opacity = go; f.visible = f.visible && go > 0.01; });

        // spark (push line and loop)
        const sp = (t >= T.push && t < T.thermo) ? window01(t, tSpark, tLight + 0.05, 0.03, 0.08) : (t >= T.loop ? window01(t, tSparkL, tLightL + 0.05, 0.03, 0.08) : 0);
        const sf = sp * (0.55 + 0.45 * Math.abs(Math.sin(t * 61)));
        spark.visible = sf > 0.02; sparkMat.color.copy(col('#fff4d6')).multiplyScalar(2.2); sparkMat.opacity = sf; spark.scale.setScalar(0.7 + 0.6 * sf);

        // flame: tongues light round the ring from the spark side, lean and die in the gust
        const fl = flame(t), g = gust(t);
        const lighting = (t >= T.push && t < T.thermo) ? tLight : (t >= T.loop ? tLightL : -99);
        tongues.forEach((q) => {
          const along = Math.abs(Math.atan2(Math.sin(q.a - Math.PI), Math.cos(q.a - Math.PI))) / Math.PI;  // 0 at the spark side
          let f = fl;
          if (lighting > 0) f = ramp(t, lighting - 0.12 + along * 0.2, lighting + 0.1 + along * 0.2, 'outCubic');
          const h = f * flick(t, q.seed);
          q.holder.visible = h > 0.02;
          q.lean.scale.set(Math.max(0.3, f), Math.max(0.001, h), Math.max(0.3, f));
          // outward lean, plus the gust pushing every tongue toward -x before it goes out
          q.lean.rotation.z = -(0.55 + 0.05 * Math.sin(t * 9 + q.seed)) ;
          q.holder.rotation.y = -q.a;
          q.lean.rotation.x = 0;
          if (g > 0) { q.holder.rotation.y = lerp(-q.a, -Math.PI, g * 0.6); q.lean.rotation.z -= g * 0.5; }
        });
        flameOuter.opacity = 0.9; flameInner.opacity = 0.85;

        // thermocouple tip heat
        const tp = temp(t);
        tcTipMat.emissive = col(C.hot); tcTipMat.emissiveIntensity = 1.6 * tp;
        tcTipMat.color.copy(col('#c3c9d2')).lerp(col('#ffb070'), tp * 0.7);

        // current beads along the lead
        const cu = current(t);
        curFlow.update(t, { speed: 0.33, amount: (t >= T.twist ? 1 : ramp(t, tCurrent, tMagnetOn, 'linear')) });
        curFlow.material.opacity = cu; curFlow.visible = curFlow.visible && cu > 0.01;
      } else {
        // TIP: two metals highlighted, joined at the tip, heat, current
        const tp = temp(t);
        sheathTipMat.emissiveIntensity = 1.4 * tp; sheathTipCut.emissiveIntensity = 0.9 * tp;
        const hA = pulse(t, tMetalA + 0.15, 0.45), hB = pulse(t, tMetalB + 0.05, 0.45);
        wireMat.emissiveIntensity = 0.6 * hA; wireCut.emissiveIntensity = 0.7 * hA;
        sheathCut.emissiveIntensity = 0.6 * hB;
        const jj = t >= tJoined - 0.05 ? ramp(t, tJoined - 0.05, tJoined + 0.15) : 0;
        junction.visible = jj > 0.01;
        jMat.color.copy(YELLOW).multiplyScalar(1 + 0.6 * pulse(t, tJoined + 0.15, 0.45));
        jMat.opacity = 0.95 * jj * (1 - 0.6 * ramp(t, tCurrent, tCurrent + 0.4));
        bigTongues.forEach((q) => {
          const f = flick(t, q.seed);
          q.g.scale.set(1 + 0.05 * Math.sin(t * 13 + q.seed), f, 1);
          q.g.rotation.z = -q.lean - 0.04 * Math.sin(t * 7 + q.seed);
        });
        tipFlameO.opacity = 0.13; tipFlameM.opacity = 0.2; tipFlameI.opacity = 0.34;
        const cu = current(t);
        tipFlows.forEach((f, i) => { f.update(t, { speed: 0.3, amount: ramp(t, tCurrent - 0.05, tCurrent + 0.6, 'linear'), phase: i * 0.03 }); f.material.opacity = cu; f.visible = f.visible && cu > 0.01; });
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -17, { dur: 1.6 });                         // the gas hiss under the hook
    SND(cue('hook:hold') + 0.1, 'tick', -12, { pitch: 0.9 });
    SND(cue('hook:fire') + 0.25, 'tick', -11, { pitch: 1.25 });
    cutWhoosh(T.valve);
    SND(tGasValve, 'pop', -12);
    SND(tShut + 0.05, 'thunk', -12);
    SND(tSpring, 'pop', -12, { pitch: 0.85 });
    SND(tPress[0], 'slide', -12, { dur: tPress[1] - tPress[0] });
    SND(tOpen, 'click', -8);
    SND(tGas, 'whoosh', -15, { dur: tLight - tGas + 0.2 });
    [0, 0.09, 0.19].forEach((d) => SND(tSpark + d, 'tick', -10, { pitch: 1.6 + d }));
    SND(tLight + 0.05, 'whoosh', -12, { dur: 0.6, reverse: true });
    cutWhoosh(T.thermo);
    SND(tThermo, 'pop', -12, { pitch: 1.05 });
    SND(tMetalA + 0.1, 'tick', -12, { pitch: 1.0 });
    SND(tMetalB + 0.05, 'tick', -12, { pitch: 1.2 });
    SND(tJoined + 0.12, 'click', -9);
    SND(tCurrent + 0.05, 'tick', -12, { pitch: 1.4 });
    cutWhoosh(tMag);
    SND(cue('amp:electromagnet') - 0.08, 'pop', -12, { pitch: 0.9 });
    SND(tMagnetOn + 0.15, 'clunk', -12);
    SND(tRelease + 0.05, 'slide', -13, { dur: 0.25, reverse: true });
    SND(tRelease + 0.22, 'click', -9, { pitch: 1.2 });
    SND(tLetGo + 0.05, 'ding', -10);
    cutWhoosh(T.twist);
    SND(tOut - 0.1, 'whoosh', -10, { dur: 0.7 });
    SND(tCool[1] - 0.1, 'tick', -13, { pitch: 0.8 });
    SND(tDrop, 'click', -9, { pitch: 0.8 });
    SND(tSnap - 0.02, 'thunk', -6); SND(tSnap, 'clunk', -10);
    SND(tOff + 0.08, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(tPressL[0], 'slide', -13, { dur: tPressL[1] - tPressL[0] });
    SND(tPressL[1], 'click', -10);
    [0, 0.09].forEach((d) => SND(tSparkL + d, 'tick', -11, { pitch: 1.6 + d }));
    SND(tLightL, 'whoosh', -13, { dur: 0.42, reverse: true });

    return { update, sounds };
  },
};
