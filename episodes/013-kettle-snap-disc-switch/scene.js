// Episode 013 — the kettle's steam switch: a two-metal (bimetal) snap disc.
// Two "sets" share the stage and are cut between with whip-pans:
//   kettle  — the whole kettle, sliced through the handle line (plane z = 0): the body's back half solid steel, the
//             front half glass; water (blue), the heating element, bubbles; the lid, the handle (glass) with the steam
//             tube inside, the control at the foot of the handle with the disc and the switch.
//   control — close-up of the control, sliced lengthwise (back half solid, front half glass): the steam tube from
//             above, the disc (two layers) on its seat, the push rod under it, the rocker switch with its contacts.
// One mechanical state drives the control: the disc's dome height hc(t). The rod rides the disc's underside; the
// rocker turns only when the rod has crossed its small gap, so the switch flips at the snap and not before.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand, ease } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    const crease = (g) => toCreasedNormals(g, Math.PI / 4);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), steam: cue('steam'), bend: cue('bend'), snap: cue('snap'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const W1 = cue('part:small') - 0.08;    // kettle -> control
    const W2 = T.problem - 0.08;            // control -> kettle
    const W3 = T.bend - 0.08;               // kettle -> control
    const W4 = T.payoff - 0.08;             // control -> kettle
    const W5 = T.twist - 0.08;              // kettle -> kettle (a new boil, lid open)
    const W6 = T.loop - 0.08;               // kettle -> kettle (back to the opening view)
    const inC = (t) => (t >= W1 && t < W2) || (t >= W3 && t < W4);

    const tBoilH = cue('hook:boiling');
    const tMetal = cue('part:metal'), tTwo = cue('part:two'), tStuck = cue('part:stuck');
    const tHeats = cue('problem:heats'), tCool = cue('problem:stays'), tSwitch = cue('problem:switch');
    const tBoil = cue('steam:boil'), tTube = cue('steam:tube'), tCarries = cue('steam:carries'), tDiscS = cue('steam:disc');
    const tStretch = cue('bend:stretches'), tHotDisc = cue('bend:hot'), tWants = cue('bend:wants'), tBendW = cue('bend:bend');
    const tOnce = cue('snap:once'), tPops = cue('snap:pops'), tJar = cue('snap:jar');
    const tClick = cue('payoff:click'), tOff = cue('payoff:off');
    const tLid = cue('twist:lid'), tSteamT = cue('twist:steam'), tEsc = cue('twist:escapes'), tKeep = cue('twist:keep');
    const tSnap = tPops + 0.06;

    // ------------------------------------------------------------------ control dimensions (control units)
    const DX = -0.2;                         // disc centre x (the disc sits at y = 0 at its rim)
    const R = 0.6, H = 0.12, TH = 0.03;      // disc radius, dome height (centre above the rim), layer thickness
    const ROD_L = 0.42, ROD_R = 0.05, GAP = 0.05;
    const yR0 = H - TH - ROD_L - GAP;        // rocker top under the rod, switch on
    const PV = [0.6, yR0 - 0.05];            // rocker pivot
    const LRK = PV[0] - DX;                  // lever arm from the pivot to the rod
    const CON_X = 1.1;                       // contacts

    // ------------------------------------------------------------------ states (pure functions of t)
    // dome height: + = bulging up (cool), - = popped inside out (hot)
    const hcAt = (t) => {
      if (t < W3) return H;
      const strain = 0.12 * ramp(t, tWants - 0.2, tBendW + 0.3, 'inOut') + 0.05 * ramp(t, tOnce - 0.2, tSnap, 'inQuad');
      const pre = H * (1 - strain);
      if (t < tSnap) return pre;
      return lerp(pre, -H, ease.bounce(clamp((t - tSnap) / 0.11)));
    };
    const sepAt = (t) => (t >= W1 && t < W2 ? 0.2 * Math.min(ramp(t, tTwo - 0.05, tTwo + 0.3, 'outCubic'), 1 - ramp(t, tStuck - 0.05, tStuck + 0.15, 'inQuad')) : 0);
    const tempC = (t) => (t < W3 ? 0 : ramp(t, W3 + 0.25, tHotDisc + 0.3, 'inOut'));
    const rockerAng = (t) => Math.asin(clamp((H - hcAt(t) - GAP) / LRK, 0, 0.5));
    const steamC = (t) => (t >= W3 && t < W4 ? 1 : 0);

    // kettle: boil level (bubbles), element glow, steam inside, steam in the tube, steam escaping, lid, switch
    const boilAt = (t) => {
      if (t < T.part) return 0.35 + 0.45 * ramp(t, tBoilH - 0.6, tBoilH + 0.3);
      if (t < W2) return 0.8;
      if (t < T.steam) return 0.25 + 0.35 * ramp(t, tHeats - 0.1, T.steam);
      if (t < W4) return 0.6 + 0.4 * ramp(t, tBoil - 0.2, tBoil + 0.4);
      if (t < W5) return 1 - ramp(t, tClick + 0.1, tOff + 0.7, 'inOut');
      if (t < W6) return 1;
      return 1 - 0.65 * ramp(t, T.loop, T.end - 0.3, 'inOut');
    };
    const elemAt = (t) => (t >= W4 && t < W5 ? 1 - ramp(t, tClick, tOff + 0.3, 'inOut') : 1);
    const steamIn = (t) => {
      if (t >= T.steam && t < W4) return ramp(t, tBoil - 0.1, tBoil + 0.5);
      if (t >= W4 && t < W5) return 1 - ramp(t, tClick + 0.3, tOff + 0.9);
      return 0;
    };
    const steamTube = (t) => {
      if (t >= T.steam && t < W4) return ramp(t, tCarries - 0.1, tDiscS + 0.1, 'linear');
      if (t >= W4 && t < W5) return 1 - ramp(t, tClick + 0.3, tOff + 0.9);
      return 0;
    };
    const steamEsc = (t) => {
      if (t >= W5 && t < W6) return ramp(t, tSteamT - 0.2, tEsc + 0.3, 'linear');
      if (t >= W6) return 1 - ramp(t, T.loop, T.loop + 0.9, 'linear');
      return 0;
    };
    const lidAng = (t) => {
      if (t >= W5 && t < W6) return 72 * DEG * ramp(t, tLid - 0.15, tLid + 0.45, 'inOut');
      if (t >= W6) return 72 * DEG * (1 - ramp(t, T.loop + 0.2, T.loop + 1.0, 'inOut'));
      return 0;
    };
    const lidShut = (T.loop + 1.0);
    const knobOff = (t) => (t >= W4 && t < W5 ? 1 : 0);
    // the disc's temperature in the kettle set (0 cool, 1 hot)
    const tempK = (t) => {
      if (t >= T.steam && t < W4) return ramp(t, tDiscS - 0.05, tDiscS + 0.4);
      if (t >= W4 && t < W5) return 1;
      return 0;
    };

    // =================================================================== KETTLE SET (kettle units; base at y = -1.12)
    const ket = new THREE.Group(); scene.add(ket);
    const K = {};
    const planes = sectionPlanes();
    const ghost = () => mat.ghost(C.ghost, 0.04, 0.45);
    const fronts = [];
    const YB = -1.0, YT = 0.95, WT = 0.03, WATER_Y = 0.45;
    const rOut = (y) => lerp(0.8, 0.68, (y - YB) / (YT - YB));
    const BODY = '#c3c9d2';
    {
      // body: back half solid steel (clipped), front half a solid skin that fades in the glass move + glass
      const prof = [[0, YB], [rOut(YB) - 0.06, YB], [rOut(YB), YB + 0.06], [rOut(YT), YT], [rOut(YT) - WT, YT], [rOut(YB + 0.06) - WT, YB + 0.06], [rOut(YB) - 0.06, YB + WT], [0, YB + WT]];
      const lathe = (m, phiStart) => P.mesh(crease(new THREE.LatheGeometry(v2([...prof, prof[0]]), 128, phiStart, Math.PI)), m);
      K.bodyBack = mat.metal(BODY, 0.3); K.bodyBack.side = THREE.DoubleSide;
      ket.add(lathe(K.bodyBack, Math.PI / 2));
      K.bodyFront = mat.metal(BODY, 0.3, { transparent: true }); fronts.push(K.bodyFront);
      ket.add(lathe(K.bodyFront, -Math.PI / 2));
      ket.add(noShadow(lathe(ghost(), -Math.PI / 2)));
      // cut faces of the wall (both sides and the floor)
      const side = (s) => [[s * (rOut(YB) - 0.06), YB], [s * rOut(YB), YB + 0.06], [s * rOut(YT), YT], [s * (rOut(YT) - WT), YT], [s * (rOut(YB + 0.06) - WT), YB + 0.06], [s * (rOut(YB) - 0.06), YB + WT]];
      const shapes = [side(1), side(-1), [[-(rOut(YB) - 0.06), YB], [rOut(YB) - 0.06, YB], [rOut(YB) - 0.06, YB + WT], [-(rOut(YB) - 0.06), YB + WT]]].map((p) => new THREE.Shape(v2(p)));
      const cf = P.mesh(new THREE.ShapeGeometry(shapes), mat.cut('#e4e8ee'), { cast: false }); cf.position.z = 0.001; ket.add(cf);
      // spout (+x)
      const spoutPts = [[0.6, 0.62, 0], [0.8, 0.74, 0], [0.95, 0.9, 0], [1.02, 1.0, 0]];
      const sp = P.tube(spoutPts, 0.075, mat.metal(BODY, 0.3, { transparent: true }), { segments: 40 }); fronts.push(sp.material); ket.add(sp);
      const spg = P.tube(spoutPts, 0.075, ghost(), { segments: 40 }); ket.add(noShadow(spg));
      // base (the power stand): stays solid
      const base = P.cylinder(0.92, 0.12, mat.plastic('#1d2129', 0.55)); base.position.y = -1.06; ket.add(base);
      const ring = P.cylinder(0.86, 0.02, mat.plastic('#3a404c', 0.5)); ring.position.y = -0.995; ket.add(ring);
      // water (the whole volume, see-through)
      const ri = (y) => rOut(y) - WT - 0.006;
      K.water = mat.liquid(C.cold, 0.42); K.water.depthWrite = false;
      const wp = [[0, YB + WT + 0.002], [ri(YB + 0.07) - 0.05, YB + WT + 0.002], [ri(YB + 0.07), YB + 0.07], [ri(WATER_Y), WATER_Y], [0, WATER_Y]];
      const water = P.mesh(new THREE.LatheGeometry(v2([...wp, wp[0]]), 96), K.water, { cast: false }); water.renderOrder = 4; ket.add(water);
      // heating element: a coil on the floor (glows hot while the power is on)
      K.elem = mat.metal(C.darkSteel, 0.45, { emissive: col(C.hot), emissiveIntensity: 0.0 });
      const el = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.04, 16, 96), K.elem); el.rotation.x = Math.PI / 2; el.position.y = -0.88; ket.add(el);
      const el2 = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 16, 72), K.elem); el2.rotation.x = Math.PI / 2; el2.position.y = -0.9; ket.add(el2);
      K.elemGlowMat = mat.glow(); K.elemGlowMat.depthTest = true; K.elemGlowMat.depthWrite = false; K.elemGlowMat.opacity = 0;
      const eg = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.05, 12, 96), K.elemGlowMat); eg.rotation.x = Math.PI / 2; eg.position.y = -0.88; eg.renderOrder = 8; ket.add(eg);
      // bubbles (instanced; positions are pure functions of t)
      K.NB = 56;
      K.bubbles = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 14, 10), mat.glass('#eef7ff', 0.55), K.NB);
      K.bubbles.frustumCulled = false; K.bubbles.renderOrder = 6; ket.add(K.bubbles);
      // lid: hinged on the handle side
      K.lid = new THREE.Group(); K.lid.position.set(-0.6, YT + 0.01, 0); ket.add(K.lid);
      const LR = 0.69;
      const lidP = [[0, 0.17], [0.12, 0.165], [0.4, 0.12], [0.6, 0.05], [LR, 0.0], [LR, -0.02], [LR - 0.03, -0.02], [0.55, 0.035], [0.35, 0.09], [0, 0.14]];
      const lidG = crease(new THREE.LatheGeometry(v2([...lidP, lidP[0]]), 96));
      K.lidSolid = mat.metal(BODY, 0.3, { transparent: true }); fronts.push(K.lidSolid);
      const l1 = P.mesh(lidG, K.lidSolid); l1.position.x = 0.6; K.lid.add(l1);
      const l2 = new THREE.Mesh(lidG, ghost()); l2.position.x = 0.6; K.lid.add(noShadow(l2));
      const knobL = P.cylinder(0.1, 0.07, mat.plastic('#262b35', 0.5)); knobL.position.set(0.6, 0.2, 0); K.lid.add(knobL);
      // handle (glass, so the steam tube inside it shows) — outline follows the body's taper
      const ho = [[-0.69, 0.92], [-1.27, 0.92], [-1.38, 0.89], [-1.44, 0.81], [-1.46, 0.7], [-1.46, -0.62], [-1.43, -0.73], [-1.35, -0.79], [-1.25, -0.8], [-0.79, -0.8]];
      const hh = [[-1.24, 0.7], [-1.24, -0.56], [-0.89, -0.56], [-0.84, 0.7]];
      K.handleSolid = mat.plastic('#262b35', 0.5, { transparent: true }); fronts.push(K.handleSolid);
      const hs = P.extrude(ho, 0.22, K.handleSolid, { holes: [hh], bevel: 0.02 }); ket.add(hs);
      ket.add(noShadow(P.extrude(ho, 0.22, ghost(), { holes: [hh], bevel: 0.02 })));
      // the control at the foot of the handle: a small box (glass after the glass move), the disc inside, the switch
      K.boxSolid = mat.plastic('#2b303b', 0.5, { transparent: true }); fronts.push(K.boxSolid);
      const bx = P.box(0.6, 0.2, 0.3, K.boxSolid, 0.04); bx.position.set(-1.13, -0.9, 0); ket.add(bx);
      const bxg = P.box(0.6, 0.2, 0.3, ghost(), 0.04); bxg.position.copy(bx.position); ket.add(noShadow(bxg));
      K.discMat = mat.signal(C.cold, 0.35);
      K.disc = P.cylinder(0.09, 0.025, K.discMat); K.disc.position.set(-1.12, -0.93, 0); ket.add(K.disc);
      K.knob = new THREE.Group(); K.knob.position.set(-1.42, -0.88, 0); ket.add(K.knob);
      K.knobMat = mat.plastic('#d5d9e0', 0.45); K.knobMat.emissive = col(C.accent); K.knobMat.emissiveIntensity = 0;
      const kb = P.box(0.22, 0.07, 0.16, K.knobMat, 0.03); kb.position.set(-0.09, 0, 0); K.knob.add(kb);
      // the steam tube: from just under the lid, through the handle, down to the disc
      const tubePts = [[-0.5, 0.84, 0], [-0.7, 0.86, 0], [-1.05, 0.86, 0], [-1.33, 0.76, 0], [-1.35, 0.4, 0], [-1.35, -0.45, 0], [-1.3, -0.68, 0], [-1.16, -0.78, 0], [-1.12, -0.86, 0]];
      const tb = P.tube(tubePts, 0.045, mat.glass('#d8ecff', 0.32), { segments: 160 }); tb.renderOrder = 3; ket.add(noShadow(tb));
      K.tubeCurve = tb.userData.curve;
      K.tubeGlowMat = mat.glow(); K.tubeGlowMat.depthWrite = false; K.tubeGlowMat.opacity = 0;
      K.tubeGlow = new THREE.Mesh(new THREE.TubeGeometry(K.tubeCurve, 160, 0.05, 12, false), K.tubeGlowMat); K.tubeGlow.renderOrder = 9; ket.add(K.tubeGlow);
      // steam: rising under the lid, along the tube, and out of the open top
      const AIRC = C.air;
      const mk = (pts, o = {}) => { const f = P.flow(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), { count: o.count || 12, size: o.size || 0.024, color: AIRC, intensity: 2.0 }); f.renderOrder = 12; ket.add(f); return f; };
      K.rise = [
        mk([[0.3, WATER_Y + 0.02, 0.2], [0.15, 0.66, 0.1], [-0.2, 0.8, 0.03], [-0.5, 0.84, 0]]),
        mk([[0.05, WATER_Y + 0.02, -0.25], [-0.05, 0.64, -0.12], [-0.3, 0.79, -0.03], [-0.5, 0.84, 0]]),
        mk([[-0.3, WATER_Y + 0.02, 0.28], [-0.32, 0.63, 0.15], [-0.42, 0.79, 0.04], [-0.5, 0.84, 0]]),
        mk([[0.48, WATER_Y + 0.02, -0.05], [0.3, 0.7, 0.0], [0.0, 0.83, 0.0], [-0.5, 0.84, 0]]),
      ];
      K.tubeFlow = P.flow(K.tubeCurve, { count: 34, size: 0.026, color: AIRC, intensity: 2.2 }); K.tubeFlow.renderOrder = 12; ket.add(K.tubeFlow);
      K.esc = [
        mk([[0.1, WATER_Y + 0.02, 0.15], [0.12, 0.9, 0.1], [0.2, 1.3, 0.12], [0.32, 1.75, 0.15]], { count: 16, size: 0.03 }),
        mk([[0.35, WATER_Y + 0.02, -0.2], [0.3, 0.95, -0.1], [0.42, 1.35, -0.05], [0.55, 1.7, 0.0]], { count: 16, size: 0.03 }),
        mk([[-0.2, WATER_Y + 0.02, 0.1], [-0.12, 0.95, 0.05], [-0.02, 1.4, 0.1], [0.08, 1.8, 0.1]], { count: 16, size: 0.03 }),
        mk([[0.0, WATER_Y + 0.02, -0.3], [0.05, 0.92, -0.2], [0.18, 1.32, -0.2], [0.25, 1.72, -0.15]], { count: 14, size: 0.028 }),
      ];
      // annotation rings: at the control (yellow / blue / orange / red with a white core) and at the switch
      const ringAt = (r, tube, pos, flat = true) => { const m = mat.glow(); m.opacity = 0; const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64), m); if (flat) o.rotation.x = Math.PI / 2; o.position.set(...pos); o.renderOrder = 10; ket.add(o); return o; };
      K.ctlRing = ringAt(0.2, 0.012, [-1.12, -0.9, 0]);
      K.ctlCore = ringAt(0.2, 0.005, [-1.12, -0.9, 0]);
      K.knobRing = ringAt(0.17, 0.012, [-1.52, -0.88, 0.1], false);
    }

    // =================================================================== CONTROL SET (control units)
    const ctl = new THREE.Group(); scene.add(ctl);
    const S = {};
    {
      const HOUS = '#2b303b', HOUS_CUT = '#7a8396';
      const hm = mat.plastic(HOUS, 0.5);
      const boxAt = (x0, y0, z0, x1, y1, z1, m, r = 0.012) => { const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, r); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
      const X0 = -1.5, X1 = 1.62, Y0 = -0.95, Y1 = 0.75;
      ctl.add(boxAt(X0, Y0, -0.8, X1, Y1, -0.68, hm, 0.03));   // back wall
      const walls = [
        [X0, Y0, -1.38, Y1],                                 // left wall
        [X0, 0.63, DX - 0.16, Y1], [DX + 0.16, 0.63, X1, Y1],   // top (with the tube's hole)
        [X0, Y0, X1, -0.85],                                 // floor
        [1.5, -0.85, X1, yR0 - 0.25], [1.5, yR0 + 0.5, X1, 0.63], // right wall (slot for the switch)
        [-1.38, -0.17, DX - 0.075, -0.11], [DX + 0.075, -0.17, 0.32, -0.11],  // shelf (hole for the rod)
        [-1.38, -0.17, -1.2, 0.63],                          // inner post
      ];
      walls.forEach(([x0, y0, x1, y1]) => ctl.add(boxAt(x0, y0, -0.8, x1, y1, 0, hm, 0.01)));
      ctl.add(P.cutFace(walls, mat.cut(HOUS_CUT), 0.002));
      const glass = boxAt(X0, Y0, 0, X1, Y1, 0.8, mat.ghost(C.ghost, 0.03, 0.4), 0.04); ctl.add(noShadow(glass));
      // the disc's seat: a ring on the shelf (back half solid + cut face, front half glass)
      const seatP = [[0.5, -0.11], [0.66, -0.11], [0.66, -0.035], [0.5, -0.035]];
      const seatM = withClip(mat.plastic('#3a404c', 0.5), planes.back);
      const sb = P.mesh(new THREE.LatheGeometry(v2([...seatP, seatP[0]]), 96, Math.PI / 2, Math.PI), seatM); sb.position.x = DX; ctl.add(sb);
      const sg = new THREE.Mesh(new THREE.LatheGeometry(v2([...seatP, seatP[0]]), 96, -Math.PI / 2, Math.PI), mat.ghost(C.ghost, 0.05, 0.5)); sg.position.x = DX; ctl.add(noShadow(sg));
      ctl.add(P.cutFace([[DX - 0.66, -0.11, DX - 0.5, -0.035], [DX + 0.5, -0.11, DX + 0.66, -0.035]], mat.cut('#a6aebb'), 0.003));
      // steam tube from above (glass)
      const tubeG = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 48, 1, true), mat.ghost(C.ghost, 0.06, 0.55)); tubeG.position.set(DX, 1.25, 0); ctl.add(noShadow(tubeG));
      const tubeB = withClip(mat.metal('#9aa2ae', 0.35), planes.back); tubeB.side = THREE.DoubleSide;
      const tubeS = P.mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.6, 48, 1, true), tubeB); tubeS.position.copy(tubeG.position); ctl.add(tubeS);
      // the disc: two layers, rebuilt each frame from the dome height (vertex y = dome(r) + layer offset)
      S.layers = [];
      const mkLayer = (o0, o1, color) => {
        const N = 18, pr = [];
        for (let i = 0; i <= N; i++) { const r = (R * i) / N; pr.push([r, H * (1 - (r / R) ** 2) + o1]); }
        for (let i = N; i >= 0; i--) { const r = (R * i) / N; pr.push([r, H * (1 - (r / R) ** 2) + o0]); }
        const g = new THREE.LatheGeometry(v2(pr), 96);
        const pos = g.attributes.position, n = pos.count;
        const rr = new Float32Array(n), off = new Float32Array(n);
        for (let i = 0; i < n; i++) { const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i); const r = Math.hypot(x, z); rr[i] = r; off[i] = y - H * (1 - (r / R) ** 2); }
        const m = mat.metal(color, 0.3, { emissive: col(C.cold), emissiveIntensity: 0.2 }); m.side = THREE.DoubleSide;
        const mesh = P.mesh(g, m);
        mesh.position.x = DX; ctl.add(mesh);
        const L = { mesh, m, g, rr, off };
        L.set = (hc, lift) => {
          for (let i = 0; i < n; i++) pos.setY(i, hc * (1 - (rr[i] / R) ** 2) + off[i] + lift);
          pos.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere();
        };
        S.layers.push(L);
        return L;
      };
      S.top = mkLayer(0.002, TH, '#b9c1cc');     // low-stretch metal (steel-grey)
      S.bot = mkLayer(-TH, -0.002, '#d4a24c');   // high-stretch metal (brass)
      // push rod (rides the disc's underside) and its guide
      S.rodMat = mat.steel(); S.rodMat.emissive = col(C.accent); S.rodMat.emissiveIntensity = 0;
      S.rod = P.pin(ROD_R, ROD_L, S.rodMat); S.rod.position.x = DX; ctl.add(S.rod);
      // the rocker switch: one lever on a pivot, the knob outside the housing, a contact under it
      S.rock = new THREE.Group(); S.rock.position.set(PV[0], PV[1], 0); ctl.add(S.rock);
      S.rockMat = mat.plastic('#d5d9e0', 0.45); S.rockMat.emissive = col(C.accent); S.rockMat.emissiveIntensity = 0;
      S.rock.add(boxAt(DX - 0.12 - PV[0], -0.05, -0.16, 1.55 - PV[0], 0.05, 0.16, S.rockMat, 0.02));
      S.rock.add(boxAt(1.55 - PV[0], -0.08, -0.2, 2.02 - PV[0], 0.13, 0.2, S.rockMat, 0.05));
      const piv = P.cylinder(0.05, 0.44, mat.steel()); piv.rotation.x = Math.PI / 2; S.rock.add(piv);
      const mc = P.cylinder(0.07, 0.05, mat.metal('#e3e6ea', 0.25)); mc.position.set(CON_X - PV[0], -0.075, 0); S.rock.add(mc);
      // pivot bracket (fixed) and the fixed contact on its copper terminal
      ctl.add(boxAt(PV[0] - 0.06, -0.85, -0.3, PV[0] + 0.06, PV[1] - 0.03, -0.22, mat.metal(C.darkSteel, 0.4)));
      ctl.add(boxAt(CON_X - 0.06, -0.85, -0.08, CON_X + 0.06, yR0 - 0.2, 0.08, mat.metal(C.copper, 0.35)));
      const fc = P.cylinder(0.07, 0.05, mat.metal('#e3e6ea', 0.25)); fc.position.set(CON_X, yR0 - 0.175, 0); ctl.add(fc);
      ctl.add(boxAt(CON_X - 0.06, -1.25, -0.04, CON_X + 0.06, -0.85, 0.04, mat.metal(C.copper, 0.35)));
      // annotations
      const glowRing = (r, tube, flat) => { const m = mat.glow(); m.opacity = 0; const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 72), m); if (flat) o.rotation.x = Math.PI / 2; o.renderOrder = 10; ctl.add(o); return o; };
      S.conRing = glowRing(0.16, 0.012, false); S.conRing.position.set(CON_X, yR0 - 0.15, 0.12);
      S.spark = glowRing(0.09, 0.02, false); S.spark.position.set(CON_X, yR0 - 0.1, 0.12);
      S.rimRing = glowRing(R + 0.07, 0.014, true); S.rimRing.position.set(DX, 0.0, 0);
      const arrowMat = (c, k = 2.0) => { const m = mat.emissive(c, k); m.transparent = true; m.opacity = 0; return m; };
      S.longMat = arrowMat(C.hot, 2.2); S.shortMat = arrowMat(C.hot, 1.6); S.downMat = arrowMat(C.hot, 2.0);
      S.longA = [P.arrow(S.longMat, { shaft: 0.026, head: 0.065, headLength: 0.13 }), P.arrow(S.longMat, { shaft: 0.026, head: 0.065, headLength: 0.13 })];
      S.shortA = [P.arrow(S.shortMat, { shaft: 0.02, head: 0.05, headLength: 0.1 }), P.arrow(S.shortMat, { shaft: 0.02, head: 0.05, headLength: 0.1 })];
      S.down = P.arrow(S.downMat, { shaft: 0.03, head: 0.075, headLength: 0.15 });
      [...S.longA, ...S.shortA, S.down].forEach((a) => { a.renderOrder = 12; ctl.add(a); });
      // steam: down the tube, then spreading over the disc
      const mk = (pts, o = {}) => { const f = P.flow(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), { count: o.count || 10, size: o.size || 0.03, color: C.air, intensity: 2.1 }); f.renderOrder = 12; ctl.add(f); return f; };
      S.tubeFlow = mk([[DX, 2.0, 0], [DX + 0.03, 1.3, 0.02], [DX - 0.02, 0.8, -0.02], [DX, 0.42, 0]], { count: 18, size: 0.034 });
      S.spread = [0, 1, 2, 3, 4, 5].map((k) => {
        const a = (k / 6) * Math.PI * 2 + 0.4, c = Math.cos(a), s = Math.sin(a);
        return mk([[DX + 0.02 * c, 0.42, 0.02 * s], [DX + 0.18 * c, 0.3, 0.18 * s], [DX + 0.4 * c, 0.2, 0.4 * s], [DX + 0.58 * c, 0.1, 0.58 * s]], { count: 7, size: 0.026 });
      });
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT FLIPS'], ['THE ', ['SWITCH?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });
    overlay.label({ text: 'Metal disc', color: C.cold, anchor: () => V3(DX - 0.42, 0.06, 0.4), at: [250, 1080], from: tMetal - 0.1, to: W2 - 0.12 });
    overlay.label({ text: 'Two metals', color: C.accent, anchor: () => V3(DX + 0.52, 0.03 + sepAt(cue('part:stuck') - 0.4) * 0.5, 0.25), at: [800, 470], from: tTwo - 0.1, to: W2 - 0.12 });
    overlay.label({ text: 'Switch', color: C.accent, anchor: () => K.knob.localToWorld(V3(-0.17, 0.02, 0.06)), at: [300, 1070], from: tSwitch - 0.1, to: T.steam - 0.15 });
    overlay.label({ text: 'Steam tube', color: C.air, anchor: () => V3(-1.35, 0.25, 0.04), at: [260, 640], from: tTube - 0.1, to: tDiscS - 0.2 });

    // ------------------------------------------------------------------ camera
    const M0 = { center: [-0.28, 0.02, 0], width: 3.45, az: -24, el: 12 };
    const shots = [
      [0, M0],
      [T.part - 0.1, { center: [-0.3, 0.04, 0], width: 3.3, az: -14, el: 13 }, 'linear'],
      [W1 - 0.2, { center: [-1.0, -0.78, 0], width: 1.5, az: -34, el: 17 }, 'inOut'],
      ...whipOut(W1, { center: [-1.04, -0.8, 0], width: 1.42, az: -30, el: 17 }, 40),
      ...whipIn(W1, { center: [DX + 0.05, 0.02, 0], width: 2.7, az: -16, el: 13 }, -45),
      [tTwo - 0.1, { center: [DX + 0.08, 0.04, 0], width: 2.3, az: -8, el: 11 }, 'inOut'],
      [W2 - 0.2, { center: [DX + 0.1, 0.04, 0], width: 2.2, az: 0, el: 11 }, 'linear'],
      ...whipOut(W2, { center: [DX + 0.1, 0.04, 0], width: 2.15, az: 4, el: 11 }, 40),
      ...whipIn(W2, { center: [-0.32, -0.12, 0], width: 3.2, az: -34, el: 15 }, -45),
      [tCool - 0.2, { center: [-0.45, -0.3, 0], width: 2.85, az: -28, el: 15 }, 'inOut'],
      [T.steam - 0.1, { center: [-0.55, -0.4, 0], width: 2.6, az: -22, el: 15 }, 'linear'],
      [tTube - 0.1, { center: [-0.5, 0.42, 0], width: 2.55, az: -26, el: 17 }, 'inOut'],
      [tDiscS - 0.05, { center: [-0.95, -0.45, 0], width: 2.2, az: -32, el: 14 }, 'inOut'],
      ...whipOut(W3, { center: [-1.0, -0.55, 0], width: 2.05, az: -34, el: 14 }, -40),
      ...whipIn(W3, { center: [0.28, 0.08, 0], width: 3.95, az: 14, el: 11 }, 45),
      [tWants, { center: [0.25, 0.05, 0], width: 3.8, az: 6, el: 10 }, 'inOut'],
      [tOnce, { center: [0.28, -0.05, 0], width: 3.85, az: 0, el: 10 }, 'inOut'],
      [W4 - 0.2, { center: [0.3, -0.08, 0], width: 3.75, az: -8, el: 11 }, 'linear'],
      ...whipOut(W4, { center: [0.3, -0.08, 0], width: 3.7, az: -10, el: 11 }, -40),
      ...whipIn(W4, { center: [-0.8, -0.45, 0], width: 2.3, az: -36, el: 16 }, 45),
      [W5 - 0.2, { center: [-0.72, -0.4, 0], width: 2.4, az: -30, el: 16 }, 'linear'],
      ...whipOut(W5, { center: [-0.72, -0.4, 0], width: 2.45, az: -28, el: 16 }, 40),
      ...whipIn(W5, { center: [-0.12, 0.32, 0], width: 3.5, az: -12, el: 15 }, -45),
      [tKeep - 0.2, { center: [-0.2, 0.25, 0], width: 3.4, az: -18, el: 14 }, 'inOut'],
      [W6 - 0.2, { center: [-0.22, 0.24, 0], width: 3.35, az: -20, el: 14 }, 'linear'],
      ...whipOut(W6, { center: [-0.22, 0.24, 0], width: 3.35, az: -22, el: 14 }, -40),
      ...whipIn(W6, { center: [-0.25, 0.1, 0], width: 3.4, az: -36, el: 13 }, 45),
      [T.end, M0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const COLD = col(C.cold), HOT = col(C.hot), ACC = col(C.accent), RED = col(C.stop), GREEN = col(C.go), WHITE = col('#ffffff'), AIR = col(C.air);
    const tmpC = new THREE.Color();
    const show = (o, a) => { o.material.opacity = a; o.visible = a > 0.01; };
    const dObj = new THREE.Object3D();

    function update(t) {
      const cOn = inC(t);
      ket.visible = !cOn; ctl.visible = cOn;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSnap, 0.035);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (!cOn) {
        stage.floor.visible = true; stage.floor.position.y = -1.12;
        stage.aimKey([-0.3, 0.0, 0], 2.4, [3.0, 7.5, 6.5]);
        // the glass move
        const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
        for (const m of fronts) setOpacity(m, solid);
        // element and water
        const e = elemAt(t);
        K.elem.emissiveIntensity = 0.95 * e;
        K.elemGlowMat.color.copy(HOT).multiplyScalar(1.6 * e);
        K.elemGlowMat.opacity = 0.55 * e * (1 + 0.3 * pulse(t, tHeats + 0.15, 0.5)); K.elemGlowMat.visible = e > 0.02;
        // bubbles
        const b = boilAt(t);
        for (let i = 0; i < K.NB; i++) {
          const a = rand(i * 7 + 1) * Math.PI * 2, rr = 0.12 + 0.42 * rand(i * 7 + 2);
          const p = 0.85 + 0.75 * rand(i * 7 + 3), ph = rand(i * 7 + 4), th = rand(i * 7 + 5);
          const u = (((t / p + ph) % 1) + 1) % 1;
          const y = -0.84 + u * (WATER_Y - 0.03 + 0.84);
          const vis = clamp((b - th) / 0.08);
          const edge = Math.min(u / 0.06, (1 - u) / 0.04, 1);
          const size = (0.016 + 0.024 * rand(i * 7 + 6)) * (0.6 + 0.9 * u) * vis * edge;
          dObj.position.set(rr * Math.cos(a) + 0.02 * Math.sin(t * 9 + i), y, rr * Math.sin(a));
          dObj.scale.setScalar(Math.max(1e-4, size));
          dObj.updateMatrix(); K.bubbles.setMatrixAt(i, dObj.matrix);
        }
        K.bubbles.instanceMatrix.needsUpdate = true;
        // lid
        K.lid.rotation.z = lidAng(t);
        // steam
        const si = steamIn(t);
        K.rise.forEach((f, i) => f.update(t, { speed: 0.45 + 0.05 * i, amount: si, phase: i * 0.31 }));
        K.tubeFlow.update(t, { speed: 0.28, amount: steamTube(t) });
        const se = steamEsc(t);
        K.esc.forEach((f, i) => f.update(t, { speed: 0.5 + 0.06 * i, amount: se, phase: i * 0.27 }));
        // tube glow: on "tube" and while the steam runs down it
        const tga = (t >= T.steam && t < W4 ? 0.4 * window01(t, tTube - 0.1, tDiscS + 0.3, 0.15, 0.3) : 0);
        K.tubeGlowMat.color.copy(AIR).multiplyScalar(1.3 * (1 + 0.5 * pulse(t, tTube + 0.15, 0.4)));
        show(K.tubeGlow, tga);
        // the disc (small) and the switch
        const tk = tempK(t);
        tmpC.copy(COLD).lerp(HOT, tk);
        K.discMat.color.copy(tmpC); K.discMat.emissive.copy(tmpC); K.discMat.emissiveIntensity = 0.35 + 0.5 * pulse(t, tDiscS + 0.2, 0.5);
        const knobUp = knobOff(t);
        K.knob.rotation.z = knobUp ? -14 * DEG : 16 * DEG;
        K.knobMat.emissiveIntensity = 0.5 * (t >= T.problem && t < T.steam ? window01(t, tSwitch - 0.1, T.steam - 0.1, 0.12, 0.25) : 0) + 0.6 * knobUp * (pulse(t, tClick + 0.1, 0.45) + pulse(t, tOff + 0.05, 0.45));
        // control ring: yellow (push in), blue ("stays cool"), orange (steam arrives), blue then red (lid open)
        let ca = 0, cc = ACC, core = 0;
        if (t >= T.part && t < W1) ca = window01(t, T.part + 0.15, W1, 0.2, 0.05);
        else if (t >= W2 && t < T.steam) { ca = window01(t, tCool - 0.1, T.steam - 0.1, 0.15, 0.25); cc = COLD; }
        else if (t >= T.steam && t < W3) { ca = window01(t, tDiscS - 0.05, W3 + 0.1, 0.12, 0.05); cc = HOT; }
        else if (t >= W5 && t < W6) {
          const blue = window01(t, tEsc - 0.1, tKeep - 0.05, 0.15, 0.05), red = window01(t, tKeep - 0.05, W6 + 0.1, 0.08, 0.05);
          if (red > 0.01) { ca = red; cc = RED; core = red; } else { ca = blue; cc = COLD; }
        }
        K.ctlRing.material.color.copy(cc).multiplyScalar(2.1 * (1 + 0.5 * pulse(t, tCool + 0.1, 0.4) + 0.6 * pulse(t, tDiscS + 0.15, 0.4) + 0.6 * pulse(t, tKeep + 0.1, 0.4)));
        const big = t >= W5 && t < W6 ? 1.5 : 1; K.ctlRing.scale.setScalar(big); K.ctlCore.scale.setScalar(big);
        show(K.ctlRing, 0.9 * ca);
        K.ctlCore.material.color.copy(WHITE); show(K.ctlCore, 0.85 * core);
        // switch ring: on "switch" (yellow) and when it has flipped off (yellow flash)
        const ka = Math.max(t >= T.problem && t < T.steam ? window01(t, tSwitch - 0.1, T.steam - 0.15, 0.12, 0.25) : 0, t >= W4 && t < W5 ? window01(t, W4 + 0.15, W5, 0.12, 0.1) : 0);
        K.knobRing.position.set(K.knob.position.x - 0.1, K.knob.position.y + (knobUp ? 0.03 : -0.02), 0.1);
        K.knobRing.material.color.copy(ACC).multiplyScalar(2.0 * (1 + 0.6 * pulse(t, tClick + 0.1, 0.4) + 0.5 * pulse(t, tSwitch + 0.1, 0.4)));
        show(K.knobRing, 0.9 * ka);
      } else {
        stage.floor.visible = true; stage.floor.position.y = -1.0;
        stage.aimKey([0.1, -0.05, 0], 2.6, [3.2, 7.5, 7]);
        const hc = hcAt(t), sep = sepAt(t), u = tempC(t);
        S.top.set(hc, sep); S.bot.set(hc, 0);
        tmpC.copy(COLD).lerp(HOT, u);
        const snapFlash = pulse(t, tSnap + 0.08, 0.45);
        const tension = 0.35 * ramp(t, tWants - 0.2, tSnap, 'inOut') * (t < tSnap ? 1 : 0) * (0.75 + 0.25 * Math.sin(t * 22));
        S.layers.forEach((L) => {
          L.m.emissive.copy(tmpC).lerp(ACC, snapFlash * 0.6);
          L.m.emissiveIntensity = 0.22 + 0.25 * u + 0.45 * pulse(t, tMetal + 0.12, 0.5) + tension + 0.6 * snapFlash;
        });
        S.top.m.emissiveIntensity += 0.4 * pulse(t, tTwo + 0.15, 0.5);
        S.bot.m.emissiveIntensity += 0.4 * pulse(t, tTwo + 0.35, 0.5) + 0.35 * window01(t, tStretch - 0.05, tHotDisc, 0.2, 0.3);
        // rod and rocker
        S.rod.position.y = hc - TH - ROD_L / 2;
        const ang = rockerAng(t);
        S.rock.rotation.z = ang;
        S.rodMat.emissiveIntensity = 0.5 * pulse(t, tSnap + 0.1, 0.5);
        S.rockMat.emissiveIntensity = 0.55 * pulse(t, tSnap + 0.12, 0.5);
        // contacts: green while closed (power on), a yellow spark as they part
        const closed = ang < 0.5 * DEG;
        const ga = t >= W3 ? window01(t, W3 + 0.3, W4, 0.3, 0.05) * (closed ? 1 : 0) : 0;
        S.conRing.material.color.copy(GREEN).multiplyScalar(2.1); show(S.conRing, 0.85 * ga);
        S.spark.material.color.copy(ACC).multiplyScalar(2.4); show(S.spark, 0.9 * pulse(t, tSnap + 0.08, 0.35));
        // the steam
        const sc = steamC(t);
        S.tubeFlow.update(t, { speed: 0.55, amount: sc * ramp(t, W3, W3 + 0.7, 'linear') });
        S.spread.forEach((f, i) => f.update(t, { speed: 0.7, amount: sc * ramp(t, W3 + 0.35, W3 + 0.9, 'linear'), phase: i * 0.17 }));
        // stretch arrows: long on the lower layer, short on the upper
        const sa = t >= W3 ? window01(t, tStretch - 0.1, tWants - 0.05, 0.15, 0.25) : 0;
        const g = ramp(t, tStretch - 0.05, tStretch + 0.45, 'outCubic');
        const yb = -0.06, ytp = 0.1, z = 0.66;
        S.longA.forEach((a, i) => { const sg = i ? 1 : -1; a.setFromTo([DX + sg * 0.42, yb, z], [DX + sg * 0.98, yb, z], g); });
        S.shortA.forEach((a, i) => { const sg = i ? 1 : -1; a.setFromTo([DX + sg * 0.42, ytp, z], [DX + sg * 0.62, ytp, z], g); });
        S.longMat.opacity = sa; S.shortMat.opacity = sa;
        S.longA.forEach((a) => { a.visible = a.visible && sa > 0.01; }); S.shortA.forEach((a) => { a.visible = a.visible && sa > 0.01; });
        // "wants to bend": a push down on the dome's middle
        const da = t >= W3 ? window01(t, tWants - 0.1, tSnap + 0.25, 0.15, 0.2) : 0;
        S.down.setFromTo([DX + 0.35, 0.62, 0.45], [DX + 0.35, 0.3 + 0.05 * Math.sin(t * 20) * (t < tSnap ? 1 : 0), 0.45], ramp(t, tWants - 0.1, tWants + 0.3, 'outCubic'));
        S.downMat.opacity = da; S.down.visible = S.down.visible && da > 0.01;
        // "like a jar lid": a yellow ring round the rim
        const ra = t >= W3 ? window01(t, tJar - 0.1, W4, 0.15, 0.05) : 0;
        S.rimRing.position.y = 0.0;
        S.rimRing.material.color.copy(ACC).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, tJar + 0.1, 0.4))); show(S.rimRing, 0.85 * ra);
      }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    for (let i = 0; i < 6; i++) SND(0.7 + i * 0.32 + 0.1 * rand(300 + i), 'tick', -22, { pitch: 1.6 + 0.25 * rand(310 + i) });
    SND(T.part + 0.1, 'whoosh', -17, { dur: 0.6 });
    [W1, W2, W3, W4, W5, W6].forEach(cutWhoosh);
    SND(tMetal - 0.1, 'pop', -12);
    SND(tTwo - 0.1, 'pop', -12);
    SND(tTwo, 'slide', -18, { dur: 0.3 });
    SND(tStuck + 0.15, 'click', -9, { pitch: 1.1 });
    SND(tCool + 0.25, 'tick', -13, { pitch: 0.9 });
    SND(tSwitch - 0.1, 'pop', -12);
    for (let i = 0; i < 5; i++) SND(tBoil + 0.05 + i * 0.16, 'tick', -20, { pitch: 1.5 + 0.1 * i });
    SND(tTube - 0.1, 'pop', -12);
    SND(tCarries, 'slide', -17, { dur: Math.max(0.4, tDiscS - tCarries) });
    SND(tDiscS + 0.25, 'tick', -12, { pitch: 1.2 });
    SND(W3 + 0.2, 'slide', -19, { dur: 0.8 });
    for (let i = 0; i < 6; i++) SND(tWants + i * 0.14, 'tick', -17, { pitch: 0.9 + i * 0.08 });
    SND(tSnap, 'click', -4, { pitch: 0.9 });
    SND(tSnap + 0.01, 'thunk', -10, { pitch: 1.2 });
    SND(tSnap + 0.05, 'clunk', -12, { pitch: 1.3 });
    SND(tJar + 0.2, 'tick', -13, { pitch: 1.1 });
    SND(cue('payoff.end') + 0.08, 'ding', -11, { pitch: 1.12 });
    SND(tLid - 0.1, 'turn', -15, { dur: 0.6 });
    SND(tEsc, 'whoosh', -16, { dur: 0.9 });
    SND(cue('twist.end') + 0.05, 'buzz', -13);
    SND(lidShut - 0.02, 'thunk', -14, { pitch: 1.4 });
    SND(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
