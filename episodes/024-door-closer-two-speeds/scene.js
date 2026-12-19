// Episode 024 — the box above a heavy door (a door closer) has no motor: opening the door squeezes a spring, and the
// spring can only push the door shut by shoving oil through a tiny hole, so the door swings slowly. Near the end the
// piston covers that hole and the oil takes a second, looser one, so the door speeds up and clicks shut.
// Two "sets" share the stage and are joined by whip-pans:
//   door   — a door in its frame, the closer on the frame head (its front half glass), the two-link arm to the door.
//   closer — the same closer, very large, cut open down the middle: the bore, the rack piston turned by the pinion
//            (the arm's shaft), the spring, the oil, the two holes and the passage that takes the oil round the piston.
// One function drives everything: the door angle th(t). The piston position follows from it, the spring length and
// the pinion angle follow from the piston, and the oil beads move by how far the piston has moved (shared between the
// two holes by how much of the first hole the piston has covered), so the flow can never drift from the motion.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, invLerp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, oil: cue('oil') - 0.08, slow: cue('slow') - 0.08,
      sw: cue('switch') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const w = (c) => cue(c) - 0.05;
    const tBox = w('hook:box'), tFingers = w('hook:fingers');
    const tMotor = w('part:motor'), tOpening = w('part:opening'), tSqueezes = w('part:squeezes'), tStrong = w('part:strong'), tSpring = w('part:spring');
    const tLet = w('problem:let'), tGo = w('problem:go'), tSlam = w('problem:slam'), tTrap = w('problem:trap');
    const tPush = w('oil:push'), tSpringO = w('oil:spring'), tShove = w('oil:shove'), tOilW = w('oil:oil'), tTiny = w('oil:tiny');
    const tTrickle = w('slow:trickle'), tSwings = w('slow:swings'), tSlowly = w('slow:slowly');
    const tEnd = w('switch:end'), tCovered = w('switch:covered'), tSecond = w('switch:second');
    const tLooser = w('payoff:looser'), TS4 = cue('payoff:the') - 0.12, tSpeeds = w('payoff:speeds'), tClicks = w('payoff:clicks'), tShut = w('payoff:shut');
    const tTooSlow = w('twist:slow'), tNever = w('twist:never'), tLock = w('twist:lock');
    const tEvery = w('loop:every'), tShutsL = w('loop:shuts');

    // sets: door | closer (oil, switch, "It's looser") | door
    const setAt = (t) => (t < T.oil ? 'door' : t < T.slow ? 'closer' : t < T.sw ? 'door' : t < TS4 ? 'closer' : 'door');

    // ------------------------------------------------------------------ the closer's geometry (model units)
    const BORE_L = -1.6, BORE_R = 1.95, BORE_R0 = 0.3;           // the bore (the cylinder the piston slides in)
    const PIST_HALF = 0.95, C_SHUT = -0.45, TRAVEL = 0.9;         // rack piston: half length, centre when shut, travel
    const XS = -1.2, WS = 0.035;                                  // first hole (tiny): centre x, width
    const XL = -1.5, WL = 0.09;                                   // second hole (looser): centre x, width
    const XR = 1.85, WR = 0.1;                                    // the passage back up into the spring side
    const CH_Y0 = -0.52, CH_Y1 = -0.42;                           // the passage under the bore
    const RP = 0.152;                                             // pinion pitch radius
    const cOf = (th) => C_SHUT + (TRAVEL * th) / 90;              // piston centre from the door angle
    // how much of the first hole is still open (1 open .. 0 covered) as the piston's left face slides over it
    const cA = XS + WS / 2 + PIST_HALF, cB = XS - WS / 2 + PIST_HALF;
    const fOpen = (c) => clamp((c - cB) / (cA - cB));
    const thA = ((cA - C_SHUT) / TRAVEL) * 90, thB = ((cB - C_SHUT) / TRAVEL) * 90;   // the door angles where it starts / ends
    // oil pushed out through each hole, from fully open (c = C_SHUT + TRAVEL) down to c
    const CMAX = C_SHUT + TRAVEL;
    const volS = (c) => (c >= cA ? CMAX - c : c >= cB ? CMAX - cA + ((cA - cB) ** 2 - (c - cB) ** 2) / (2 * (cA - cB)) : CMAX - cA + (cA - cB) / 2);
    const volL = (c) => CMAX - c - volS(c);

    // ------------------------------------------------------------------ the door angle (degrees, 0 = shut)
    const TH0 = 75;                                               // frame 0: the door is swinging shut
    const tRel = tGo + 0.1;                                       // "let go": the real door starts its slow swing
    const tA = tCovered - 0.15;                                   // the piston reaches the first hole on "covered"
    const tB = tSpeeds - 0.05;                                    // ... and has covered it when the door speeds up
    const tC = tClicks + 0.12;                                    // the door clicks shut
    const vSweep = (90 - thA) / (tA - tRel);                      // degrees per second during the long slow swing
    const thOpen0 = Math.max(30, TH0 - vSweep * (tOpening - 0.3));
    const sweepV = (90 - thA) / ((tA - tRel) - 0.25);            // the sweep reaches thA exactly at tA (0.25 s lost to the ease-in)
    function thDoor(t) {
      if (t < tOpening) return Math.max(30, TH0 - vSweep * (t < 0.6 ? (t * t) / 1.2 : t - 0.3));
      if (t < tStrong + 0.25) return lerp(thOpen0, 90, ramp(t, tOpening, tStrong + 0.25, 'inOut'));
      if (t < tRel) return 90;
      if (t < tA) { const u = t - tRel; return 90 - sweepV * (u < 0.5 ? (u * u) / 1.0 : u - 0.25); }
      if (t < tB) return lerp(thA, thB, (t - tA) / (tB - tA));
      if (t < tC) return lerp(thB, 0, ramp(t, tB, tC, 'inQuad'));
      if (t < T.loop + 0.2) return 0;
      return lerp(0, TH0, ramp(t, T.loop + 0.2, T.end, 'inOut'));
    }
    const closing = (t) => thDoor(t + 0.03) < thDoor(t - 0.03) - 1e-4;
    // the ghost doors: "would slam" (problem) and "too slow at the end" (twist)
    const ghostSlam = (t) => (t < tSlam - 0.1 ? 90 : lerp(90, 0, ramp(t, tSlam - 0.1, tSlam + 0.22, 'inQuad')));
    const ghostCreep = (t) => lerp(24, 7, ramp(t, T.twist + 0.1, tNever + 0.1, 'outCubic'));

    // ================================================================== THE CLOSER (built twice: in the door set, and big)
    const BODY = '#3b4250', CUTC = '#9aa3b2';
    function makeCloser(parent, { solidFront }) {
      const S = { root: new THREE.Group() }; parent.add(S.root);
      const body = mat.metal(BODY, 0.4), cutM = mat.cut(CUTC), inner = mat.metal('#2a2f39', 0.5, { side: THREE.DoubleSide });
      // back half: the cut face (with the cavities) extruded backwards; front cap = the cut face
      const X0 = -1.8, X1 = 2.1, Y0 = -0.62, Y1 = 0.42, D = 0.45;
      const outline = P.roundRect(X0, Y0, X1, Y1, 0.08);
      const hole = [[BORE_L, BORE_R0], [BORE_R, BORE_R0], [BORE_R, -BORE_R0], [XR + WR / 2, -BORE_R0], [XR + WR / 2, CH_Y0], [XL - WL / 2, CH_Y0], [XL - WL / 2, -BORE_R0], [BORE_L, -BORE_R0]];
      const back = P.extrude(outline, D, [cutM, body], { holes: [hole.slice().reverse()], bevel: 0, center: false });
      back.position.z = -D; S.root.add(back);
      // the two islands of wall between the bore and the passage (around the holes)
      const island = (x0, x1) => { const m = P.extrude([[x0, CH_Y1], [x1, CH_Y1], [x1, -BORE_R0], [x0, -BORE_R0]], D, [cutM, body], { bevel: 0, center: false }); m.position.z = -D; S.root.add(m); };
      island(XL + WL / 2, XS - WS / 2); island(XS + WS / 2, XR - WR / 2);
      // inner walls: the bore and the passage are round, so their back halves are half-cylinders
      const halfX = (r, x0, x1, y) => { const g = new THREE.CylinderGeometry(r, r, x1 - x0, 64, 1, true, Math.PI / 2, Math.PI); const m = P.mesh(g, inner); m.rotation.z = Math.PI / 2; m.position.set((x0 + x1) / 2, y, 0); return m; };
      S.root.add(halfX(BORE_R0, BORE_L, BORE_R, 0));
      S.root.add(halfX((CH_Y1 - CH_Y0) / 2, XL - WL / 2, XR + WR / 2, (CH_Y0 + CH_Y1) / 2));
      const halfY = (r, x, y0, y1) => { const g = new THREE.CylinderGeometry(r, r, y1 - y0, 32, 1, true, Math.PI / 2, Math.PI); const m = P.mesh(g, inner); m.position.set(x, (y0 + y1) / 2, 0); return m; };
      S.root.add(halfY(WS / 2, XS, CH_Y1 - 0.01, -BORE_R0 + 0.01), halfY(WL / 2, XL, CH_Y1 - 0.01, -BORE_R0 + 0.01), halfY(WR / 2, XR, CH_Y1 - 0.01, -BORE_R0 + 0.01));
      // end caps and the pinion hub (outside, below)
      for (const x of [X0 + 0.02, X1 - 0.02]) { const cap = P.mesh(new THREE.BoxGeometry(0.05, Y1 - Y0 - 0.12, 2 * D - 0.12), mat.metal('#4a5263', 0.35)); cap.position.set(x, (Y0 + Y1) / 2, 0); S.root.add(cap); }
      { const hub = P.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.09, 48), mat.metal('#4a5263', 0.35)); hub.position.set(0, Y0 - 0.04, 0); S.root.add(hub); }
      // front half: glass (and a solid skin for the glass move)
      const frontGeo = P.extrude(outline, D, body, { bevel: 0, center: false }).geometry;
      S.ghost = mat.ghost(C.ghost, 0.04, 0.5);
      S.root.add(noShadow(P.mesh(frontGeo, S.ghost)));
      S.front = solidFront ? mat.metal(BODY, 0.4, { transparent: true }) : null;
      if (S.front) S.root.add(P.mesh(frontGeo, S.front));

      // the oil: both chambers (back half, flat face at the cut), the passage and the holes
      S.oilMat = mat.liquid(C.hot, 0.5); S.oilMat.depthWrite = false;
      const oilBox = () => { const m = P.mesh(new THREE.BoxGeometry(1, 2 * BORE_R0 - 0.012, BORE_R0 - 0.01), S.oilMat, { cast: false }); m.position.z = -(BORE_R0 - 0.01) / 2; S.root.add(m); return m; };
      S.oilL = oilBox(); S.oilR = oilBox();
      const oilStatic = (x0, x1, y0, y1) => { const m = P.mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.04), S.oilMat, { cast: false }); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, -0.025); S.root.add(m); };
      oilStatic(XL - WL / 2, XR + WR / 2, CH_Y0 + 0.008, CH_Y1 - 0.008);
      oilStatic(XS - WS / 2 + 0.004, XS + WS / 2 - 0.004, CH_Y1 - 0.01, -BORE_R0);
      oilStatic(XL - WL / 2 + 0.004, XL + WL / 2 - 0.004, CH_Y1 - 0.01, -BORE_R0);
      oilStatic(XR - WR / 2 + 0.004, XR + WR / 2 - 0.004, CH_Y1 - 0.01, -BORE_R0);

      // the rack piston (whole, moves along x): two lands joined by a top rack bar and a bottom bar
      S.pist = new THREE.Group(); S.root.add(S.pist);
      const pm = mat.metal('#aab3c2', 0.3);
      S.pist.add(P.axisCylinder(0.288, -PIST_HALF, -0.7, pm), P.axisCylinder(0.288, 0.7, PIST_HALF, pm));
      { const top = P.box(1.42, 0.07, 0.22, pm, 0.02); top.position.y = 0.235; S.pist.add(top);
        const bot = P.box(1.42, 0.07, 0.22, pm, 0.02); bot.position.y = -0.235; S.pist.add(bot);
        const p = RP * (Math.PI / 6);                              // 12-tooth pinion: pitch along the rack
        for (let k = -8; k <= 8; k++) { const th_ = P.box(0.036, 0.075, 0.2, pm, 0.008); th_.position.set(k * p, 0.165, 0); S.pist.add(th_); } }
      S.leftFace = new THREE.Object3D(); S.leftFace.position.set(-PIST_HALF, 0.12, 0.2); S.pist.add(S.leftFace);
      // the pinion (the arm's shaft; drawn turned toward you)
      S.pinion = P.mesh(P.smoothExtrusion(new THREE.ExtrudeGeometry(new THREE.Shape(P.gearPts({ teeth: 12, rOuter: 0.182, rRoot: 0.128, toothFrac: 0.5 }).map(([x, y]) => new THREE.Vector2(x, y))), { depth: 0.24, bevelEnabled: false, curveSegments: 8 })), [mat.brass(), mat.brass()]);
      S.pinion.geometry.translate(0, 0, -0.12); S.root.add(S.pinion);
      { const hubP = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 24), mat.darkSteel()); hubP.rotation.x = Math.PI / 2; S.pinion.add(hubP); }
      // the spring (whole): from the bore's right end back to the piston's right face
      S.springMat = mat.signal(C.cold, 0.12);
      S.spring = P.spring({ radius: 0.215, wire: 0.032, turns: 8, length: 1.4, material: S.springMat });
      S.springG = new THREE.Group(); S.springG.position.set(BORE_R - 0.02, 0, 0); S.springG.rotation.z = Math.PI / 2; S.springG.add(S.spring); S.root.add(S.springG);
      S.springAnchor = new THREE.Object3D(); S.root.add(S.springAnchor);

      // oil beads along the two paths (first hole / second hole), and their glowing traces
      const pathS = [[XS - 0.16, -0.08], [XS - 0.04, -0.2], [XS, -0.32], [XS, -0.46], [XS + 0.3, -0.47], [0.4, -0.47], [XR - 0.25, -0.47], [XR, -0.44], [XR, -0.3], [XR - 0.12, -0.12]];
      const pathL = [[XL - 0.04, -0.05], [XL, -0.22], [XL, -0.4], [XL + 0.08, -0.47], [XS, -0.47], [0.4, -0.47], [XR - 0.25, -0.47], [XR, -0.44], [XR, -0.3], [XR - 0.12, -0.12]];
      S.curves = [pathS, pathL].map((pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => V3(x, y, 0.02)), false, 'catmullrom', 0.25));
      S.lens = S.curves.map((c) => c.getLength());
      S.NB = 34;
      S.beadMat = new THREE.MeshBasicMaterial({ color: glowCol(C.hot, 2.0), toneMapped: false, transparent: true, depthTest: false });
      S.beads = S.curves.map(() => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), S.beadMat, S.NB); m.frustumCulled = false; m.renderOrder = 11; S.root.add(m); return m; });
      S.traceMats = [mat.glow(), mat.glow()];
      S.traces = S.curves.map((cv, k) => { const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 200, 0.012, 8, false), S.traceMats[k]); m.renderOrder = 10; S.root.add(m); return m; });
      // hole markers: a yellow ring at the tiny hole, a green ring at the second, a red "covered" bar
      const ring = (x, r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 48), mat.glow()); m.position.set(x, -0.3, 0.03); m.renderOrder = 13; S.root.add(m); return m; };
      S.ringS = ring(XS, 0.06); S.ringL = ring(XL, 0.085);
      S.blockMat = mat.glow(); S.blockCore = mat.glow();
      S.block = new THREE.Group(); S.root.add(S.block); S.block.position.set(XS, -0.36, 0.04);
      { const b = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.045, 0.02), S.blockMat); b.renderOrder = 13; S.block.add(b);
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.016, 0.021), S.blockCore); c.position.z = 0.005; c.renderOrder = 14; S.block.add(c); }
      S.anchorS = new THREE.Object3D(); S.anchorS.position.set(XS, -0.36, 0.05); S.root.add(S.anchorS);
      S.anchorL = new THREE.Object3D(); S.anchorL.position.set(XL, -0.36, 0.05); S.root.add(S.anchorL);
      S.anchorOil = new THREE.Object3D(); S.anchorOil.position.set(1.0, 0.15, 0.02); S.root.add(S.anchorOil);
      // the spring's push (an arrow on the piston, pointing to the shut side)
      S.pushMat = mat.emissive(C.cold, 2.0);
      S.push = P.arrow(S.pushMat, { shaft: 0.03, head: 0.09, headLength: 0.18 }); S.root.add(S.push);

      const d = new THREE.Object3D(), p = V3(0, 0, 0);
      S.pose = (t, c, o = {}) => {
        const { beadsS = 0, beadsL = 0, traceS = 0, traceL = 0, traceSRed = 0, ringS = 0, ringL = 0, block = 0, springGlow = 0, oilGlow = 0, push = 0, beadScale = 1 } = o;
        S.pist.position.x = c;
        S.pinion.rotation.z = -(c - C_SHUT) / RP;
        const lf = c - PIST_HALF, rf = c + PIST_HALF;
        S.oilL.scale.x = Math.max(1e-3, lf - BORE_L - 0.005); S.oilL.position.x = (BORE_L + lf) / 2;
        S.oilR.scale.x = Math.max(1e-3, BORE_R - rf - 0.005); S.oilR.position.x = (BORE_R + rf) / 2;
        S.spring.setLength(BORE_R - 0.02 - rf);
        S.springAnchor.position.set((rf + BORE_R) / 2, 0.2, 0.15);
        S.springMat.emissiveIntensity = 0.12 + 0.55 * springGlow;
        S.oilMat.emissiveIntensity = 0.12 + 0.5 * oilGlow;
        // beads: offset along each path = how much oil has left through that hole
        const offs = [volS(c), volL(c)].map((v) => v * 9.0);
        const amts = [beadsS, beadsL];
        S.beads.forEach((inst, k) => {
          for (let i = 0; i < S.NB; i++) {
            const u = (((i / S.NB + offs[k] / S.lens[k]) % 1) + 1) % 1;
            if (amts[k] > 0.01) { S.curves[k].getPointAt(u, p); d.position.copy(p); d.scale.setScalar(Math.max(1e-4, Math.min(u / 0.05, (1 - u) / 0.05, 1) * amts[k] * beadScale)); }
            else d.scale.setScalar(1e-4);
            d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
          }
          inst.instanceMatrix.needsUpdate = true; inst.visible = amts[k] > 0.01;
        });
        S.beadMat.color.copy(glowCol(C.hot, 2.0));
        // traces: draw the path progressively
        [traceS, traceL].forEach((tr, k) => { const m = S.traces[k]; const total = m.geometry.index.count, per = 6 * 8; m.geometry.setDrawRange(0, Math.floor(clamp(tr) * total / per) * per); m.visible = tr > 0.005; });
        S.traceMats[0].color.copy(col(C.accent).lerp(col(C.stop), clamp(traceSRed)).multiplyScalar(1.8)); S.traceMats[0].opacity = 0.9 * clamp(traceS) * (1 - 0.6 * clamp(traceSRed));
        S.traceMats[1].color.copy(glowCol(C.go, 1.8)); S.traceMats[1].opacity = 0.9 * clamp(traceL);
        S.ringS.material.color.copy(glowCol(C.accent, 2.0)); S.ringS.material.opacity = ringS; S.ringS.visible = ringS > 0.01; S.ringS.scale.setScalar(1 + 0.3 * (1 - ringS));
        S.ringL.material.color.copy(glowCol(C.go, 2.0)); S.ringL.material.opacity = Math.min(1, ringL); S.ringL.visible = ringL > 0.01; S.ringL.scale.setScalar(Math.max(0.6, ringL > 1 ? ringL : 1 + 0.3 * (1 - ringL)));
        S.blockMat.color.copy(glowCol(C.stop, 2.0)); S.blockMat.opacity = block; S.blockCore.color.set('#ffffff'); S.blockCore.opacity = block;
        S.block.visible = block > 0.01; S.block.scale.setScalar(0.6 + 0.4 * clamp(block * 1.5));
        S.push.setFromTo([rf + 0.35, 0.0, 0.33], [rf - 0.05, 0.0, 0.33], push); S.pushMat.color.copy(glowCol(C.cold, 2.0)); S.push.visible = push > 0.02;
      };
      return S;
    }

    // ================================================================== DOOR SET
    const doorSet = new THREE.Group(); scene.add(doorSet);
    const HX = -0.75, DW = 1.5, DH = 2.9, DT = 0.09, DY0 = -1.45;      // hinge x, door width / height / thickness, door bottom
    const frameM = mat.metal('#3a404c', 0.45), doorPaint = mat.plastic('#5b6a82', 0.5, { transparent: true }), handleM = mat.steel();
    // the frame: two jambs and the head
    for (const x of [HX - 0.07, HX + DW + 0.07]) { const j = P.box(0.14, DH + 0.2, 0.2, frameM, 0.02); j.position.set(x, DY0 + (DH + 0.2) / 2, 0); doorSet.add(j); }
    { const h = P.box(DW + 0.28, 0.22, 0.2, frameM, 0.02); h.position.set(HX + DW / 2, DY0 + DH + 0.1 + 0.01, 0); doorSet.add(h); }
    // the strike (where the latch goes) on the right jamb
    const strikeM = mat.signal(C.go, 0.0);
    { const s = P.box(0.03, 0.22, 0.12, mat.metal('#8d96a5', 0.3), 0.01); s.position.set(HX + DW + 0.005, 0, 0); doorSet.add(s); }
    // the door (rotates about the hinge, opening away from the camera)
    const doorG = new THREE.Group(); doorG.position.set(HX, 0, 0); doorSet.add(doorG);
    { const slab = P.box(DW - 0.02, DH, DT, doorPaint, 0.02); slab.position.set(DW / 2, DY0 + DH / 2, 0); doorG.add(slab);
      const bar = P.box(0.05, 0.6, 0.05, handleM, 0.02); bar.position.set(DW - 0.18, 0.0, DT / 2 + 0.07); doorG.add(bar);
      for (const y of [-0.25, 0.25]) { const st = P.box(0.04, 0.04, 0.08, handleM, 0.01); st.position.set(DW - 0.18, y, DT / 2 + 0.03); doorG.add(st); } }
    const latch = P.box(0.07, 0.1, 0.05, mat.brass(), 0.01); latch.position.set(DW - 0.005, 0, 0); doorG.add(latch);
    const latchAnchor = new THREE.Object3D(); latchAnchor.position.set(DW, 0, 0); doorG.add(latchAnchor);
    // the ghost doors (red): the slam that would happen, and the slow finish that stalls short
    const ghostMat = mat.ghost(C.stop, 0.1, 0.7);
    const ghostG = new THREE.Group(); ghostG.position.set(HX, 0, 0); doorSet.add(ghostG);
    { const g = P.mesh(new THREE.BoxGeometry(DW - 0.02, DH, DT), ghostMat); g.position.set(DW / 2, DY0 + DH / 2, 0); ghostG.add(noShadow(g)); }
    const ghostLatch = new THREE.Object3D(); ghostLatch.position.set(DW, 0, 0); ghostG.add(ghostLatch);
    // the closer on the frame head (the camera's side), at a fifth of the big one's size
    const CS = 0.2, CX = HX + 0.45, CY = DY0 + DH + 0.11, CZ = 0.1 + 0.45 * CS + 0.005;
    const closerHolder = new THREE.Group(); closerHolder.position.set(CX, CY, CZ); closerHolder.scale.setScalar(CS); doorSet.add(closerHolder);
    const closerA = makeCloser(closerHolder, { solidFront: true });
    // the arm: the pinion's shaft comes out of the bottom; main arm + forearm to a shoe on the door
    const ARM_Y = CY - 0.62 * CS - 0.1, PIV = V3(CX, ARM_Y, CZ), LA = 0.7, LB = 0.74, SHOE_D = 1.05;
    const armM = mat.metal('#59606e', 0.35);
    { const sh = P.mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.12, 16), mat.darkSteel()); sh.position.set(CX, ARM_Y + 0.05, CZ); doorSet.add(sh); }
    const armA = new THREE.Group(), armB = new THREE.Group(); doorSet.add(armA, armB);
    { const a = P.box(LA, 0.035, 0.06, armM, 0.015); a.position.x = LA / 2; armA.add(a); const b = P.box(LB, 0.03, 0.045, armM, 0.012); b.position.x = LB / 2; armB.add(b);
      const el = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.07, 16), mat.darkSteel()); el.position.x = LA; armA.add(el); }
    const shoe = P.box(0.12, 0.06, 0.05, armM, 0.01); doorSet.add(shoe);
    const shoeLocal = V3(SHOE_D, ARM_Y, DT / 2 + 0.03);
    function poseArm(thd) {
      const a = thd * DEG;
      const sx = HX + shoeLocal.x * Math.cos(a) + shoeLocal.z * Math.sin(a), sz = -shoeLocal.x * Math.sin(a) + shoeLocal.z * Math.cos(a);
      shoe.position.set(sx, ARM_Y, sz); shoe.rotation.y = a;
      // elbow: circles round the pivot (LA) and the shoe (LB); take the solution toward the room (+z side)
      const dx = sx - PIV.x, dz = sz - PIV.z, dd = Math.hypot(dx, dz);
      const aa = (LA * LA - LB * LB + dd * dd) / (2 * dd), hh = Math.sqrt(Math.max(0, LA * LA - aa * aa));
      const mx = PIV.x + (aa * dx) / dd, mz = PIV.z + (aa * dz) / dd;
      const ex = mx - (hh * dz) / dd * -1, ez = mz - (hh * -dx) / dd * -1;
      const e2x = mx + (hh * dz) / dd * -1, e2z = mz + (hh * -dx) / dd * -1;
      const [Ex, Ez] = ez >= e2z ? [ex, ez] : [e2x, e2z];
      armA.position.set(PIV.x, ARM_Y - 0.035, PIV.z); armA.rotation.y = -Math.atan2(Ez - PIV.z, Ex - PIV.x);
      armB.position.set(Ex, ARM_Y + 0.0, Ez); armB.rotation.y = -Math.atan2(sz - Ez, sx - Ex);
    }
    // the swing's path on the floor (green while the door is slow), and the latch markers
    const trailMat = mat.glow();
    const trailR = DW - 0.06;
    const trailG = new THREE.Group(); trailG.position.set(HX, DY0 + 0.01, 0); doorSet.add(trailG);
    const trail = new THREE.Mesh(new THREE.TorusGeometry(trailR, 0.016, 8, 90, Math.PI / 2), trailMat);
    trail.rotation.x = -Math.PI / 2; trail.renderOrder = 12; trailG.add(trail);
    const latchRingMat = mat.glow();
    const latchRing = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.014, 8, 48), latchRingMat); latchRing.renderOrder = 13; doorSet.add(latchRing);
    const slamMat = mat.glow();
    const slamBar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.0, 0.02), slamMat); slamBar.renderOrder = 13; slamBar.position.set(HX + DW + 0.0, 0.0, 0.16); doorSet.add(slamBar);

    // ================================================================== CLOSER SET (the same closer, big)
    const closerSet = new THREE.Group(); scene.add(closerSet);
    const closerB = makeCloser(closerSet, { solidFront: false });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['IT GUARDS'], ['YOUR ', ['FINGERS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: tFingers + 0.45, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Spring', color: C.cold, anchor: closerA.springAnchor, at: [800, 470], from: tSpring, to: T.problem - 0.1 });
    overlay.label({ text: 'Oil', color: C.hot, anchor: closerB.anchorOil, at: [820, 470], from: tOilW, to: T.slow - 0.1 });
    overlay.label({ text: 'Tiny hole', color: C.accent, anchor: closerB.anchorS, at: [330, 1100], from: tTiny, to: T.slow - 0.1 });
    overlay.label({ text: 'Second hole', color: C.go, anchor: closerB.anchorL, at: [360, 1110], from: tSecond, to: TS4 - 0.1 });

    // ------------------------------------------------------------------ camera
    const D_OPEN = { center: [0.0, 0.75, -0.45], width: 3.3, az: 30, el: 26 };
    const DC = [CX + 0.05, CY - 0.05, CZ];                           // the closer in the door set
    const BW = { center: [0.15, -0.05, 0], width: 4.5 };             // the big closer, whole
    const B = (az, el, wd, c) => ({ center: c, width: wd, az, el });
    const shots = [
      [0, D_OPEN],
      [tBox + 0.2, { center: [-0.05, 0.95, -0.35], width: 3.0, az: 22, el: 24 }, 'inOut'],
      [T.part + 0.2, { center: DC, width: 1.45, az: 12, el: 10 }, 'inOut'],
      [tOpening, { center: DC, width: 1.4, az: 8, el: 10 }, 'linear'],
      [tSpring + 0.3, { center: [DC[0] + 0.05, DC[1] - 0.05, DC[2]], width: 1.3, az: 4, el: 9 }, 'inOut'],
      [T.problem + 0.1, { center: [0.0, 0.55, -0.55], width: 3.5, az: 26, el: 30 }, 'inOut'],
      [tTrap, { center: [0.0, 0.55, -0.55], width: 3.45, az: 32, el: 30 }, 'linear'],
      [T.oil - 0.22, { center: [0.0, 0.55, -0.55], width: 3.45, az: 33, el: 30 }, 'linear'],
      ...whipOut(T.oil, { center: [0.0, 0.55, -0.55], width: 3.45, az: 34, el: 30 }, 40),
      ...whipIn(T.oil, B(-18, 9, BW.width, BW.center), -45),
      [tSpringO, B(-10, 8, 4.4, BW.center), 'inOut'],
      [tOilW + 0.3, B(-4, 7, 4.2, [0.1, -0.1, 0]), 'inOut'],
      [tTiny, B(-6, 6, 2.6, [-0.95, -0.2, 0]), 'inOut'],
      [T.slow - 0.22, B(-10, 6, 2.5, [-0.95, -0.2, 0]), 'linear'],
      ...whipOut(T.slow, B(-11, 6, 2.5, [-0.95, -0.2, 0]), -40),
      ...whipIn(T.slow, { center: [0.0, 0.2, -0.6], width: 3.7, az: -20, el: 34 }, 45),
      [tSlowly + 0.3, { center: [0.0, 0.2, -0.6], width: 3.6, az: -10, el: 36 }, 'inOut'],
      [T.sw - 0.22, { center: [0.0, 0.2, -0.6], width: 3.55, az: -8, el: 36 }, 'linear'],
      ...whipOut(T.sw, { center: [0.0, 0.2, -0.6], width: 3.55, az: -7, el: 36 }, 40),
      ...whipIn(T.sw, B(-14, 8, 3.2, [-0.6, -0.15, 0]), -45),
      [tCovered - 0.2, B(-8, 7, 2.0, [-1.05, -0.2, 0]), 'inOut'],
      [tSecond + 0.2, B(-2, 6, 1.9, [-1.25, -0.25, 0]), 'inOut'],
      [TS4 - 0.22, B(4, 6, 1.85, [-1.3, -0.25, 0]), 'linear'],
      ...whipOut(TS4, B(5, 6, 1.85, [-1.3, -0.25, 0]), 40),
      ...whipIn(TS4, { center: [0.3, 0.2, -0.3], width: 3.0, az: 36, el: 32 }, -45),
      [tShut + 0.3, { center: [0.4, 0.15, -0.2], width: 2.7, az: 30, el: 30 }, 'inOut'],
      [T.twist - 0.22, { center: [0.4, 0.15, -0.2], width: 2.65, az: 29, el: 30 }, 'linear'],
      ...whipOut(T.twist, { center: [0.4, 0.15, -0.2], width: 2.65, az: 28, el: 30 }, -40),
      ...whipIn(T.twist, { center: [0.45, 0.1, -0.3], width: 2.9, az: 44, el: 36 }, 45),
      [tLock + 0.2, { center: [0.55, 0.05, -0.25], width: 2.5, az: 36, el: 34 }, 'inOut'],
      [T.loop - 0.22, { center: [0.55, 0.05, -0.25], width: 2.48, az: 35, el: 34 }, 'linear'],
      ...whipOut(T.loop, { center: [0.55, 0.05, -0.25], width: 2.48, az: 34, el: 34 }, -40),
      ...whipIn(T.loop, { center: [0.2, 0.55, -0.4], width: 3.1, az: 34, el: 28 }, 45),
      [T.end, D_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t);
      doorSet.visible = set === 'door'; closerSet.visible = set === 'closer';
      stage.floor.position.y = set === 'door' ? DY0 - 0.02 : -1.15;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSlam + 0.22, 0.035, 0.35) + shake(t, tC, 0.03, 0.35) + shake(t, tCovered + 0.1, 0.012, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      const thd = thDoor(t), c = cOf(thd), cl = closing(t), f = fOpen(c);
      const beadsS = cl ? f : 0, beadsL = cl ? 1 - f : 0;
      if (set === 'door') {
        stage.aimKey([0, 0.4, -0.3], 3.2, [4.0, 7.5, 6.0]);
        doorG.rotation.y = thd * DEG;
        poseArm(thd);
        // the glass move (the closer's front skin)
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut') : 0;
        setOpacity(closerA.front, solid);
        closerA.pose(t, c, {
          beadsS, beadsL, beadScale: 1.6,
          springGlow: t < T.problem ? window01(t, tSqueezes, T.problem, 0.2, 0.3) * (0.6 + 0.4 * pulse(t, tSpring + 0.2, 0.5)) : 0,
        });
        // the ghost doors
        let ghost = 0, gth = 90;
        if (t >= T.problem && t < T.oil) { ghost = window01(t, tLet, tTrap + 0.6, 0.25, 0.4); gth = ghostSlam(t); }
        if (t >= T.twist && t < T.loop) { ghost = 1; gth = ghostCreep(t); }
        ghostG.visible = ghost > 0.01; ghostG.rotation.y = gth * DEG;
        ghostMat.uniforms.uOpacity.value = (t >= T.twist ? 0.15 : 0.1) * ghost; ghostMat.uniforms.uRim.value = 0.7 * ghost;
        // the real door fades back while the twist's ghost shows the stalled finish
        // the twist is its own shot (whip-pans in and out): the real door is swapped for the red one that stalls short
        const twistShot = t >= T.twist && t < T.loop;
        doorG.visible = !twistShot;
        if (twistShot) poseArm(ghostCreep(t));
        // red flash where the slammed door would hit; red ring at the stalled latch; green ring when it clicks shut
        const slam = t >= tSlam && t < T.oil ? window01(t, tSlam + 0.2, tTrap + 0.5, 0.05, 0.3) : 0;
        slamMat.color.copy(glowCol(C.stop, 2.1)); slamMat.opacity = slam; slamBar.visible = slam > 0.01;
        const clickG = t >= TS4 && t < T.twist ? window01(t, tC - 0.02, T.twist, 0.06, 0.3) : 0;
        const stall = t >= T.twist ? window01(t, tNever, T.loop + 0.1, 0.12, 0.25) * (0.75 + 0.25 * Math.abs(Math.sin((t - tNever) * 6))) : 0;
        const ringOn = Math.max(clickG, stall);
        latchRing.visible = ringOn > 0.01;
        latchRingMat.color.copy(glowCol(stall > clickG ? C.stop : C.go, 2.0)); latchRingMat.opacity = ringOn;
        const la = (stall > clickG ? ghostCreep(t) : 0) * DEG;
        latchRing.position.set(HX + (DW + 0.02) * Math.cos(la), 0, -(DW + 0.02) * Math.sin(la) + 0.05);
        latchRing.scale.setScalar(1 + 0.25 * (1 - ringOn));
        // the swing's path: green arc from the open position to where the door is now (the slow swing)
        const tr = t >= T.slow && t < T.sw ? window01(t, T.slow, T.sw, 0.3, 0.2) : 0;
        trail.visible = tr > 0.01; trailMat.color.copy(glowCol(C.go, 1.8)); trailMat.opacity = 0.85 * tr;
        trail.geometry.dispose();
        trail.geometry = new THREE.TorusGeometry(trailR, 0.016, 8, 90, Math.max(0.01, (90 - thd) * DEG));
        trailG.rotation.y = thd * DEG;
      } else {
        stage.aimKey([0, 0, 0], 2.6, [3.5, 7.5, 6.0]);
        const covered = t >= T.sw ? window01(t, tCovered, TS4 + 0.1, 0.12, 0.2) : 0;
        closerB.pose(t, c, {
          beadsS, beadsL,
          traceS: t < T.slow ? ramp(t, tTiny - 0.05, tTiny + 0.7, 'inOut') : (t >= T.sw ? 1 - ramp(t, tCovered + 0.3, tSecond, 'inOut') : 0),
          traceSRed: t >= T.sw ? ramp(t, tCovered, tCovered + 0.3, 'linear') : 0,
          traceL: t >= T.sw ? ramp(t, tSecond - 0.05, tSecond + 0.6, 'inOut') : 0,
          ringS: t < T.slow ? window01(t, tTiny - 0.05, T.slow, 0.15, 0.2) * (0.7 + 0.3 * pulse(t, tTiny + 0.2, 0.5)) : 0,
          ringL: t >= T.sw ? window01(t, tSecond - 0.05, TS4 + 0.1, 0.15, 0.1) * (1 + 0.45 * ramp(t, tLooser, tLooser + 0.4, 'outCubic')) : 0,
          block: covered,
          springGlow: t < T.slow ? window01(t, tSpringO - 0.05, tShove + 0.6, 0.15, 0.3) : 0,
          oilGlow: t < T.slow ? window01(t, tOilW - 0.05, tTiny + 0.3, 0.15, 0.3) : 0,
          push: t < T.slow ? window01(t, tSpringO, T.slow, 0.25, 0.2) : 0,
        });
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tBox + 0.15, 'tick', -15, { pitch: 1.0 });
    SND(tMotor + 0.1, 'tick', -15, { pitch: 1.2 });
    SND(tOpening + 0.05, 'slide', -15, { dur: 0.9 });
    SND(tSqueezes + 0.15, 'turn', -15, { dur: 0.6 });
    SND(tSpring + 0.1, 'pop', -12, { pitch: 1.0 });
    SND(tLet + 0.1, 'click', -15, { pitch: 1.0 });
    SND(tSlam - 0.1, 'whoosh', -14, { dur: 0.35 });
    SND(tSlam + 0.22, 'thunk', -11, { pitch: 0.85 });
    SND(tTrap + 0.15, 'buzz', -15, { pitch: 1.0 });
    cutWhoosh(T.oil);
    SND(tSpringO + 0.1, 'tick', -15, { pitch: 1.1 });
    SND(tShove + 0.1, 'slide', -16, { dur: 0.8 });
    SND(tOilW + 0.1, 'pop', -12, { pitch: 1.05 });
    SND(tTiny + 0.1, 'pop', -12, { pitch: 1.3 });
    cutWhoosh(T.slow);
    SND(tTrickle + 0.1, 'slide', -17, { dur: 1.2 });
    SND(tSlowly + 0.3, 'tick', -14, { pitch: 1.3 });
    cutWhoosh(T.sw);
    SND(tEnd + 0.1, 'tick', -15, { pitch: 1.2 });
    SND(tCovered + 0.12, 'thunk', -13, { pitch: 1.2 });
    SND(tSecond + 0.1, 'pop', -12, { pitch: 1.15 });
    SND(tLooser + 0.1, 'ding', -14, { pitch: 1.0 });
    cutWhoosh(TS4);
    SND(tSpeeds + 0.05, 'whoosh', -15, { dur: 0.5 });
    SND(tC, 'clunk', -11, { pitch: 1.1 });
    SND(tC + 0.12, 'click', -12, { pitch: 1.3 });
    cutWhoosh(T.twist);
    SND(tTooSlow + 0.1, 'slide', -17, { dur: 1.0 });
    SND(tNever + 0.15, 'buzz', -14, { pitch: 1.0 });
    cutWhoosh(T.loop);
    SND(tEvery + 0.1, 'slide', -16, { dur: 1.0 });
    SND(tShutsL + 0.1, 'tick', -15, { pitch: 1.1 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
