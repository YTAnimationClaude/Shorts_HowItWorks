// Episode 025 — the lawn mower's blade brake (operator presence control, "dead man's bar").
// One model of a walk-behind rotary mower: a round deck on four wheels, a vertical-shaft engine on top, the blade
// under the deck on the lower end of the crankshaft and the flywheel on its upper end, under the shroud. The bar on
// the handle (teal) pulls a cable (blue) to a brake arm beside the flywheel. Squeezed: the cable holds the brake
// pad (orange) off the flywheel's rim. Released: a spring slams the pad onto the rim and the arm grounds the
// ignition; the shaft, the flywheel and the blade spin down together.
// Every position is a pure function of time: one shaft angle drives the blade and the flywheel, one bar state
// drives the cable, and the brake arm follows the bar.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.05, problem: cue('problem') - 0.05, squeeze: cue('squeeze') - 0.05, hold: cue('hold') - 0.05,
      release: cue('release') - 0.05, payoff: cue('payoff') - 0.05, twist: cue('twist') - 0.05, loop: cue('loop') - 0.05, end: duration,
    };
    const tWatch = cue('hook:watching');
    const tHands0 = cue('hook:hands');
    const tBlade = cue('part:blade');
    const tFifty = cue('part:fifty');
    const tLet1 = cue('problem:let');
    const tBlade1 = cue('problem:blade');
    const tStop1 = cue('problem:stop');
    const tFast = cue('problem:fast');
    const tSqueeze = cue('squeeze:squeeze');
    const tBar = cue('squeeze:bar') - 0.05;
    const tPulls = cue('squeeze:pulls');
    const tCable = cue('squeeze:cable') - 0.05;
    const tPad = cue('hold:brake') - 0.05;
    const tOff = cue('hold:off');
    const tWheel = cue('hold:wheel') - 0.05;
    const tShaft = cue('hold:shaft');
    const tLet = cue('release:let') + 0.02;
    const tSpring = cue('release:spring') - 0.05;
    const tSlams = cue('release:slams');
    const tBrake = tSlams + 0.08;
    const tDies = cue('release:dies') + 0.05;
    const tStops = cue('payoff:stops');
    const tHalt = tStops + 0.18;
    const tThree = cue('payoff:three');
    const tHands = cue('twist:hands');
    const tOnly = cue('twist:only');
    const tRunning = cue('twist:running');

    // ------------------------------------------------------------------ dimensions (1 unit = 1 m)
    const RD = 0.5, YD0 = 0.12, YD1 = 0.3;  // deck radius, skirt bottom, deck top
    const YB = 0.165, RB = 0.44;            // blade height and half length
    const YF = 0.6, RF = 0.16;              // flywheel centre height and radius
    const ZH = 0.24;                        // the handle tubes' half spread
    const HG = V3(-1.12, 0.96, 0);          // the bar's hinge axis (along z)

    // ------------------------------------------------------------------ the shaft: one angle for blade and flywheel
    const W0 = Math.PI * 2 * 2.2;           // drawn speed (the real one, ~50 turns a second, would strobe)
    const tSpin = tRunning - 0.05, ACC = 0.9;
    function thRaw(t) {
      let th = W0 * Math.min(t, tBrake);
      if (t > tBrake) { const Dd = tHalt - tBrake, u = Math.min(t, tHalt) - tBrake; th += W0 * (u - u * u / (2 * Dd)); }
      if (t > tSpin) { const u = Math.min(t, tSpin + ACC) - tSpin; th += W0 * u * u / (2 * ACC); if (t > tSpin + ACC) th += W0 * (t - tSpin - ACC); }
      return th;
    }
    const PER = Math.PI;                    // the blade is symmetric under a half turn (the flywheel has 12 fins)
    const rEnd = ((thRaw(T.end) % PER) + PER) % PER;
    const dLoop = rEnd > PER / 2 ? PER - rEnd : -rEnd;
    const thAt = (t) => thRaw(t) + dLoop * ramp(t, T.loop + 0.1, T.end, 'inOut');
    const omega = (t) => (thAt(t + 0.01) - thAt(t - 0.01)) / 0.02;
    const running = (t) => t < tBrake || t > tSpin;

    // the bar: 0 = squeezed against the grip, 1 = let go (swung forward)
    const barOut = (t) => ramp(t, tLet, tLet + 0.2, 'outBack') * (1 - ramp(t, tHands - 0.12, tHands + 0.22, 'inOut'));
    // the brake: 0 = held off, 1 = on the rim
    const brakeOn = (t) => ramp(t, tBrake - 0.09, tBrake, 'inQuad') * (1 - ramp(t, tHands - 0.05, tHands + 0.3, 'inOut'));
    const A_OFF = 0.13;                     // the arm's swing (rad) between on and off

    // ------------------------------------------------------------------ materials
    const M = {
      deckSolid: mat.metal('#6d7684', 0.4, { transparent: true }),
      deckGhost: mat.ghost(C.ghost, 0.05, 0.5),
      deckIn: mat.metal('#4a515d', 0.5),
      shroudSolid: mat.metal('#7c8594', 0.38, { transparent: true }),
      shroudGhost: mat.ghost(C.ghost, 0.05, 0.5),
      block: mat.darkSteel(),
      fins: mat.metal('#5b6370', 0.45),
      fly: mat.metal('#b9c0cb', 0.3, { emissive: col(C.accent), emissiveIntensity: 0 }),
      shaft: mat.metal('#d3d8df', 0.25),
      blade: mat.metal('#c7ccd4', 0.26, { emissive: col(C.accent), emissiveIntensity: 0 }),
      tyre: mat.rubber('#1d2129'),
      hub: mat.metal('#8b93a1', 0.4),
      handle: mat.metal('#2b303a', 0.5),
      grip: mat.rubber('#2a2e36'),
      bar: mat.signal(C.air, 0.06),
      cable: mat.signal(C.cold, 0.05),
      wire: mat.metal('#dfe3e8', 0.25, { emissive: col(C.cold), emissiveIntensity: 0 }),
      arm: mat.metal('#9aa2ae', 0.35),
      pad: mat.signal(C.hot, 0.05),
      spring: mat.metal(C.steel, 0.28, { emissive: col(C.accent), emissiveIntensity: 0 }),
      post: mat.metal('#8b93a1', 0.4),
      copper: mat.copper(),
    };
    M.deckSolid.depthWrite = false;
    M.shroudSolid.depthWrite = false;
    const add = (parent, o, x = 0, y = 0, z = 0) => { o.position.set(x, y, z); parent.add(o); return o; };
    const box = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.006) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const vcyl = (parent, r, y0, y1, m, x = 0, z = 0, seg = 64) => add(parent, P.cylinder(r, y1 - y0, m, { segments: seg }), x, (y0 + y1) / 2, z);

    stage.floor.visible = true;
    stage.floor.position.y = 0.0;

    // ================================================================== THE MOWER
    const fixed = new THREE.Group(); scene.add(fixed);
    // deck: inner shell (solid, darker) + outer skin that dissolves to glass
    {
      const prof = [[RD - 0.004, YD0], [RD, YD0], [RD, YD1 - 0.04], [RD - 0.03, YD1 - 0.005], [RD - 0.08, YD1], [0.0, YD1 + 0.012]]
        .map(([r, y]) => new THREE.Vector2(r, y));
      const skin = (m) => { const o = P.mesh(new THREE.LatheGeometry(prof, 96), m); fixed.add(o); return o; };
      skin(M.deckSolid);
      skin(M.deckGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
      // a ring of darker steel at the rim so the deck reads even as glass
      const rim = P.mesh(new THREE.TorusGeometry(RD, 0.008, 8, 96), M.deckIn); rim.rotation.x = Math.PI / 2; rim.position.y = YD0; fixed.add(rim);
      // rear chute guard
      box(fixed, -RD - 0.02, -RD + 0.06, YD0 + 0.01, YD1 - 0.03, -0.16, 0.16, M.deckIn, 0.01);
    }
    // wheels
    for (const [x, z] of [[0.36, 0.47], [0.36, -0.47], [-0.36, 0.47], [-0.36, -0.47]]) {
      const tyre = P.mesh(new THREE.TorusGeometry(0.078, 0.03, 16, 48), M.tyre); tyre.position.set(x, 0.108, z); fixed.add(tyre);
      const hub = P.cylinder(0.06, 0.04, M.hub, { segments: 32 }); hub.rotation.x = Math.PI / 2; hub.position.set(x, 0.108, z); fixed.add(hub);
      const axle = P.cylinder(0.012, 0.12, M.handle, { segments: 16 }); axle.rotation.x = Math.PI / 2; axle.position.set(x, 0.108, z - Math.sign(z) * 0.06); fixed.add(axle);
    }
    // engine: crankcase, cylinder with fins (far side), mounting plate
    box(fixed, -0.19, 0.19, YD1, YD1 + 0.03, -0.19, 0.19, M.block, 0.01);
    box(fixed, -0.16, 0.16, YD1 + 0.03, 0.52, -0.15, 0.15, M.block, 0.02);
    {
      const cyl = P.cylinder(0.075, 0.2, M.block, { segments: 40 }); cyl.rotation.x = Math.PI / 2; cyl.position.set(0.0, 0.42, -0.24); fixed.add(cyl);
      for (let i = 0; i < 6; i++) { const f = P.cylinder(0.105, 0.008, M.fins, { segments: 40 }); f.rotation.x = Math.PI / 2; f.position.set(0.0, 0.42, -0.17 - i * 0.03); fixed.add(f); }
      const plug = P.cylinder(0.018, 0.06, M.hub, { segments: 16 }); plug.rotation.x = Math.PI / 2; plug.position.set(0.0, 0.42, -0.37); fixed.add(plug);
    }
    box(fixed, -0.2, 0.2, 0.52, 0.535, -0.2, 0.2, M.block, 0.01);     // the deck plate the flywheel sits over
    // shroud over the flywheel: dissolves to glass with the deck
    {
      const prof = [[0.0, 0.70], [0.33, 0.70], [0.36, 0.685], [0.37, 0.64], [0.37, 0.535]].map(([r, y]) => new THREE.Vector2(r, y));
      const sh = (m) => { const o = P.mesh(new THREE.LatheGeometry(prof, 96), m); o.scale.set(1, 1, 1); fixed.add(o); return o; };
      sh(M.shroudSolid);
      sh(M.shroudGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    }

    // the rotating assembly: crankshaft + blade + flywheel
    const rotor = new THREE.Group(); scene.add(rotor);
    vcyl(rotor, 0.016, YB - 0.02, YF + 0.05, M.shaft, 0, 0, 24);
    // blade: flat bar with lifted wing tips (two-ended, symmetric under a half turn)
    {
      box(rotor, -RB + 0.06, RB - 0.06, YB - 0.005, YB + 0.005, -0.03, 0.03, M.blade, 0.003);
      for (const s of [1, -1]) {
        const tip = P.box(0.07, 0.01, 0.06, M.blade, 0.003); tip.position.set(s * (RB - 0.03), YB + 0.006, 0); tip.rotation.z = 0; rotor.add(tip);
        const wing = P.box(0.08, 0.006, 0.025, M.blade, 0.002); wing.position.set(s * (RB - 0.035), YB + 0.016, -s * 0.03); wing.rotation.x = s * 0.6; rotor.add(wing);
      }
      vcyl(rotor, 0.04, YB - 0.012, YB + 0.012, M.hub, 0, 0, 32);
    }
    // flywheel: disc with 12 cooling fins on top and a centre nut
    vcyl(rotor, RF, YF - 0.022, YF + 0.018, M.fly, 0, 0, 72);
    vcyl(rotor, 0.05, YF + 0.018, YF + 0.04, M.fly, 0, 0, 36);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const f = P.box(0.085, 0.03, 0.008, M.fly, 0.002);
      f.position.set(Math.cos(a) * 0.105, YF + 0.033, Math.sin(a) * 0.105); f.rotation.y = -a; rotor.add(f);
    }
    vcyl(rotor, 0.022, YF + 0.04, YF + 0.06, M.hub, 0, 0, 6);

    // ================================================================== THE BRAKE (top view: x back/forward, z sideways)
    // The arm pivots on a vertical pin behind the flywheel. Local frame: the arm runs along +z from the pin;
    // the pad faces +x (the rim). Turning the arm by -A_OFF swings the pad off the rim.
    const PIV = V3(-RF - 0.052, YF, -0.13);
    const armG = new THREE.Group(); armG.position.copy(PIV); scene.add(armG);
    box(armG, -0.012, 0.012, -0.01, 0.01, -0.05, 0.36, M.arm, 0.004);                 // the lever
    box(armG, 0.012, 0.03, -0.022, 0.022, 0.09, 0.17, M.arm, 0.003);                  // pad backing
    box(armG, 0.03, 0.052, -0.02, 0.02, 0.09, 0.17, M.pad, 0.004);                     // the pad
    box(armG, -0.03, -0.012, -0.012, 0.012, -0.05, -0.03, M.arm, 0.003);              // ground tab
    vcyl(fixed, 0.012, YF - 0.065, YF + 0.025, M.post, PIV.x, PIV.z, 20);              // pivot pin
    vcyl(fixed, 0.02, 0.535, YF - 0.06, M.post, PIV.x, PIV.z, 20);
    const ARM_END = 0.35;                                                              // where the cable and spring hook on
    const armEnd = (t) => { const a = -A_OFF * (1 - brakeOn(t)); return V3(PIV.x + ARM_END * Math.sin(a), YF, PIV.z + ARM_END * Math.cos(a)); };
    // the spring: from the arm end to a post ahead of it, pulling the pad onto the rim
    const POST = V3(-0.03, YF, PIV.z + ARM_END);
    vcyl(fixed, 0.014, 0.535, YF + 0.02, M.post, POST.x, POST.z, 20);
    const spring = P.spring({ radius: 0.014, wire: 0.0035, turns: 10, length: 0.15, material: M.spring }); scene.add(spring);
    // the ignition ground strip (copper leaf) the tab touches when the brake is on
    const GND = V3(PIV.x - 0.04, YF, PIV.z - 0.04);
    box(fixed, GND.x - 0.01, GND.x + 0.004, YF - 0.02, YF + 0.02, GND.z - 0.03, GND.z + 0.03, M.copper, 0.003);
    vcyl(fixed, 0.008, 0.535, YF - 0.02, M.post, GND.x - 0.006, GND.z, 12);
    // cable stop bracket behind the arm end
    const STOP = V3(PIV.x - 0.14, YF, PIV.z + ARM_END + 0.01);
    box(fixed, STOP.x - 0.02, STOP.x + 0.01, 0.535, YF + 0.025, STOP.z - 0.025, STOP.z + 0.025, M.post, 0.004);

    // ================================================================== THE HANDLE AND THE BAR
    {
      const pts = [[-0.42, 0.33, -ZH], [-0.6, 0.5, -ZH], [-1.05, 0.92, -ZH], [-1.17, 1.02, -0.17], [-1.19, 1.04, 0], [-1.17, 1.02, 0.17], [-1.05, 0.92, ZH], [-0.6, 0.5, ZH], [-0.42, 0.33, ZH]];
      fixed.add(P.tube(pts, 0.016, M.handle, { segments: 240, tension: 0.2 }));
      const grip = P.cylinder(0.026, 0.26, M.grip, { segments: 32 }); grip.rotation.x = Math.PI / 2; grip.position.set(-1.19, 1.04, 0); fixed.add(grip);
      for (const z of [ZH, -ZH]) box(fixed, -0.46, -0.38, YD1 - 0.02, 0.36, z - 0.015, z + 0.015, M.handle, 0.006);
    }
    // the bar: a U of tube hinged on the handle sides; in its own frame the hinge axis is z
    const barG = new THREE.Group(); barG.position.copy(HG); scene.add(barG);
    const BX = -0.085, BY = 0.115;          // the bar's cross-piece, relative to the hinge (squeezed: just under the grip)
    {
      const zb = ZH + 0.03;
      barG.add(P.tube([[0, 0, -zb], [BX * 0.5, BY * 0.55, -zb], [BX, BY, -zb + 0.04], [BX, BY + 0.004, 0], [BX, BY, zb - 0.04], [BX * 0.5, BY * 0.55, zb], [0, 0, zb]], 0.012, M.bar, { segments: 200, tension: 0.3 }));
      for (const z of [zb, -zb]) { const k = P.cylinder(0.02, 0.03, M.bar, { segments: 20 }); k.rotation.x = Math.PI / 2; k.position.z = z; barG.add(k); }
      box(barG, -0.008, 0.008, -0.07, 0.0, zb - 0.008, zb + 0.008, M.bar, 0.003);  // the cable lever below the hinge
    }
    const BAR_SWING = 1.25;                 // rad, squeezed -> let go
    const barAngle = (t) => -BAR_SWING * barOut(t);
    // world point of a point given in the bar's frame
    const barWorld = (lx, ly, lz, t) => { const a = barAngle(t); return V3(HG.x + lx * Math.cos(a) - ly * Math.sin(a), HG.y + lx * Math.sin(a) + ly * Math.cos(a), lz); };
    // a ghost of the bar at "let go" (problem line: what letting go would do)
    const ghostBar = new THREE.Group(); ghostBar.position.copy(HG); ghostBar.rotation.z = -BAR_SWING; scene.add(ghostBar);
    const ghostMat = mat.glow();
    {
      const zb = ZH + 0.03;
      const g = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0, -zb], [BX * 0.5, BY * 0.55, -zb], [BX, BY, -zb + 0.04], [BX, BY + 0.004, 0], [BX, BY, zb - 0.04], [BX * 0.5, BY * 0.55, zb], [0, 0, zb]].map((p) => V3(...p)), false, 'catmullrom', 0.3), 120, 0.009, 8, false), ghostMat);
      g.renderOrder = 10; ghostBar.add(g);
    }

    // ================================================================== THE CABLE (housing from the handle to the engine)
    const ZC = ZH + 0.035;
    const cablePts = [
      [STOP.x - 0.02, YF, STOP.z], [STOP.x - 0.1, YF - 0.01, STOP.z + 0.03], [-0.42, 0.52, ZC], [-0.5, 0.46, ZC], [-0.62, 0.55, ZC],
      [-0.86, 0.75, ZC], [-1.03, 0.89, ZC], [HG.x + 0.03, HG.y - 0.045, ZC],
    ];
    const cable = P.tube(cablePts, 0.008, M.cable, { segments: 260, tension: 0.4 }); fixed.add(cable);
    const flowBeads = P.flow(cable.userData.curve, { count: 30, size: 0.011, color: C.cold, intensity: 2.2 }); scene.add(flowBeads);
    flowBeads.traverse((o) => { o.renderOrder = 12; });
    // the inner wire, exposed from the stop to the arm end (stretches with the arm)
    const wire = P.mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 12), M.wire); scene.add(wire);
    // the inner wire at the handle, from the housing end to the bar's lever
    const wire2 = P.mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 12), M.wire); scene.add(wire2);
    const placeBetween = (o, a, b) => {
      const d = b.clone().sub(a), L = Math.max(1e-4, d.length());
      o.position.copy(a).add(b).multiplyScalar(0.5);
      o.scale.set(1, L, 1);
      o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize());
    };

    // ================================================================== ANNOTATIONS
    const glowRing = (parent, r, tube, seg = 72) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, seg), m); o.renderOrder = 10; parent.add(o); return o; };
    const flat = (o) => { o.rotation.x = Math.PI / 2; return o; };
    const blurDisc = flat(glowRing(scene, RB - 0.02, 0.004, 96)); blurDisc.position.y = YB + 0.01;
    const fiftyRing = flat(glowRing(scene, RB + 0.02, 0.008, 96)); fiftyRing.position.y = YB + 0.01;
    const stopDeck = flat(glowRing(scene, RD + 0.03, 0.013, 96)), stopDeckCore = flat(glowRing(scene, RD + 0.03, 0.004, 96)); stopDeck.position.y = stopDeckCore.position.y = YD0 + 0.02; stopDeckCore.renderOrder = 11;
    const flyRing = flat(glowRing(scene, RF + 0.012, 0.006)); flyRing.position.y = YF;
    const runRing = flat(glowRing(scene, RB + 0.03, 0.009, 96)); runRing.position.y = YB + 0.01;
    const gripGlow = (() => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.3, 24, 1, true), m); o.rotation.x = Math.PI / 2; o.position.set(-1.19, 1.04, 0); o.renderOrder = 10; scene.add(o); return o; })();
    // the gap between pad and rim ("off"): a short green bar in the gap
    const glowBox = (w, h, d) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.renderOrder = 10; scene.add(o); return o; };
    const gapBar = glowBox(0.006, 0.05, 0.07);
    // contact marker at the rim when the brake slams (red with a white core), and at the ground strip
    const hitRing = glowRing(scene, 0.04, 0.008, 40), hitCore = glowRing(scene, 0.04, 0.0028, 40); hitCore.renderOrder = 11;
    const gndRing = glowRing(scene, 0.03, 0.006, 40), gndCore = glowRing(scene, 0.03, 0.002, 40); gndCore.renderOrder = 11;
    for (const o of [hitRing, hitCore, gndRing, gndCore]) o.rotation.y = Math.PI / 2;
    // the blade's stop bar (red, white core) across the blade when it halts
    const stopBar = glowBox(2 * RB + 0.06, 0.012, 0.05), stopCore = glowBox(2 * RB + 0.03, 0.013, 0.012); stopCore.renderOrder = 11;
    // the shaft x-ray line
    const shaftGlow = (() => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, YF - YB, 12), m); o.position.y = (YF + YB) / 2; o.renderOrder = 10; scene.add(o); return o; })();
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mLet = arrowMat(C.stop), mSq = arrowMat(C.accent), mSq2 = arrowMat(C.accent), mSpr = arrowMat(C.accent);
    const aLet = P.arrow(mLet, { shaft: 0.007, head: 0.022, headLength: 0.05 }); scene.add(aLet);
    const aSq = P.arrow(mSq, { shaft: 0.007, head: 0.022, headLength: 0.05 }); scene.add(aSq);
    const aSq2 = P.arrow(mSq2, { shaft: 0.007, head: 0.022, headLength: 0.05 }); scene.add(aSq2);
    const aSpr = P.arrow(mSpr, { shaft: 0.006, head: 0.018, headLength: 0.04 }); scene.add(aSpr);
    for (const a of [aLet, aSq, aSq2, aSpr]) a.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT IF YOU'], [['LET GO', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: tWatch - 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    overlay.label({ text: 'Bar', color: C.air, anchor: () => barWorld(BX, BY, 0.02, lastT), at: [300, 430], from: tBar, to: T.hold - 0.15 });
    overlay.label({ text: 'Cable', color: C.cold, anchor: () => V3(-0.74, 0.65, ZC), at: [720, 820], from: tCable, to: T.hold + 0.25 });
    overlay.label({ text: 'Brake pad', color: C.hot, anchor: () => { const a = -A_OFF * (1 - brakeOn(lastT)); return V3(PIV.x + 0.13 * Math.sin(a) + 0.04, YF + 0.02, PIV.z + 0.13 * Math.cos(a)); }, at: [330, 520], from: tPad, to: T.release - 0.1 });
    overlay.label({ text: 'Flywheel', color: C.accent, anchor: () => V3(0.1, YF + 0.04, -0.08), at: [760, 470], from: tWheel, to: T.release - 0.1 });
    overlay.label({ text: 'Spring', color: C.accent, anchor: () => { const e = armEnd(lastT); return V3((e.x + POST.x) / 2, YF + 0.015, POST.z); }, at: [250, 480], from: tSpring, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.38, 0.55, 0.0], width: 2.0, az: 52, el: 20 };
    const A_HOOK = { center: [-0.45, 0.6, 0.0], width: 1.88, az: 48, el: 19 };
    const DECK = { center: [0.0, 0.22, 0.0], width: 1.5, az: 28, el: 14 };
    const HANDLE = { center: [-1.06, 0.95, 0.12], width: 0.95, az: 38, el: 18 };
    const WIDE = { center: [-0.35, 0.5, 0.0], width: 2.3, az: 40, el: 24 };
    const BARCL = { center: [-1.1, 0.97, 0.12], width: 0.82, az: 26, el: 20 };
    const ALONG = { center: [-0.6, 0.62, 0.15], width: 1.35, az: 45, el: 24 };
    const ENG = { center: [-0.12, 0.6, 0.06], width: 0.78, az: 35, el: 42 };
    const ENG_OUT = { center: [-0.05, 0.42, 0.04], width: 1.05, az: 30, el: 24 };
    const MID = { center: [-1.04, 0.95, 0.12], width: 0.95, az: 12, el: 14 };
    const ENG2 = { center: [-0.12, 0.6, 0.08], width: 0.8, az: 55, el: 40 };
    const BLADE = { center: [0.0, 0.2, 0.0], width: 1.35, az: 20, el: 30 };
    const TW = { center: [-0.45, 0.58, 0.0], width: 1.95, az: 60, el: 22 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.2, A_HOOK, 'inOut'],
      ...whipOut(T.part, A_HOOK, -40),
      ...whipIn(T.part, DECK, 45),
      [T.problem - 0.2, { ...DECK, width: 1.35, az: 14 }, 'linear'],
      ...whipOut(T.problem, { ...DECK, width: 1.35, az: 14 }, -40),
      ...whipIn(T.problem, HANDLE, 45),
      [tLet1 + 0.7, { ...HANDLE, width: 0.92, az: 34 }, 'linear'],
      [tBlade1 + 0.15, WIDE, 'inOut'],
      [T.squeeze - 0.2, { ...WIDE, az: 44 }, 'linear'],
      ...whipOut(T.squeeze, { ...WIDE, az: 44 }, 40),
      ...whipIn(T.squeeze, BARCL, -45),
      [tPulls - 0.05, { ...BARCL, az: 34 }, 'linear'],
      [T.hold - 0.1, ALONG, 'inOut'],
      [T.hold + 0.5, ENG, 'inOut'],
      [tWheel - 0.1, { ...ENG, az: 30 }, 'linear'],
      [tShaft + 0.2, ENG_OUT, 'inOut'],
      [T.release - 0.2, { ...ENG_OUT, az: 26 }, 'linear'],
      ...whipOut(T.release, { ...ENG_OUT, az: 26 }, 40),
      ...whipIn(T.release, MID, -45),
      [tLet + 0.35, { ...MID, az: 16 }, 'linear'],
      [tSpring + 0.05, ENG2, 'inOut'],
      [tDies + 0.3, { ...ENG2, az: 48, width: 0.84 }, 'linear'],
      ...whipOut(T.payoff, { ...ENG2, az: 47, width: 0.84 }, -40),
      ...whipIn(T.payoff, BLADE, 45),
      [T.twist - 0.2, { ...BLADE, az: 12, width: 1.3 }, 'linear'],
      ...whipOut(T.twist, { ...BLADE, az: 12, width: 1.3 }, 40),
      ...whipIn(T.twist, TW, -45),
      [tOnly - 0.15, { center: [-0.78, 0.74, 0.08], width: 1.4, az: 50, el: 20 }, 'inOut'],
      [tRunning - 0.12, { ...TW, width: 1.85, az: 58 }, 'inOut'],
      [T.loop - 0.2, { ...TW, az: 56 }, 'linear'],
      ...whipOut(T.loop, { ...TW, az: 56 }, -40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: 50, width: 1.97 }, 45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6);
    const YEL = col(C.accent).multiplyScalar(2.0), GRN = col(C.go).multiplyScalar(2.0), BLU = col(C.cold).multiplyScalar(1.8);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };

    function update(t) {
      lastT = t;
      const th = thAt(t), w = omega(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tBrake, 0.012, 0.3) + shake(t, tHalt, 0.012, 0.3) + shake(t, tLet + 0.15, 0.006, 0.25);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(1.4, sh.width * 0.9), [3.0, 7.5, 6]);

      // the glass move: deck and shroud nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      setOpacity(M.deckSolid, solid); M.deckSolid.depthWrite = false;
      setOpacity(M.shroudSolid, solid); M.shroudSolid.depthWrite = false;

      // shaft, blade, flywheel
      rotor.rotation.y = -th;
      const fast = clamp(w / W0, 0, 1);
      show(blurDisc, 0.35 * fast * fast);
      blurDisc.material.color.copy(col('#cfd6e0')).multiplyScalar(1.1);

      // the bar and the cable
      barG.rotation.z = barAngle(t);
      const a = -A_OFF * (1 - brakeOn(t));
      armG.rotation.y = a;
      const e = armEnd(t);
      spring.position.copy(e); spring.rotation.set(0, 0, -Math.PI / 2); spring.setLength(Math.max(0.02, POST.x - e.x));
      placeBetween(wire, V3(STOP.x, YF, STOP.z), e);
      const lev = barWorld(0, -0.065, ZH + 0.03, t);
      placeBetween(wire2, V3(HG.x + 0.03, HG.y - 0.045, ZC), V3(lev.x, lev.y, ZC));

      // cable pull: beads toward the handle while squeezing; toward the engine when let go
      const pullIn = Math.max(window01(t, tPulls - 0.25, T.hold + 0.6, 0.2, 0.3), window01(t, tHands - 0.1, tOnly + 0.3, 0.15, 0.3));
      const slack = window01(t, tLet - 0.02, tSlams + 0.2, 0.08, 0.2);
      flowBeads.update(t, { speed: slack > 0.01 ? -0.9 : 0.6, amount: Math.max(pullIn, slack) });
      M.cable.emissiveIntensity = 0.05 + 0.8 * pulse(t, tCable + 0.15, 0.5) + 0.3 * window01(t, tCable, T.hold + 0.8, 0.2, 0.3) + 0.4 * pulse(t, cue('hold:cable') + 0.1, 0.45) + 0.5 * pulse(t, tLet + 0.1, 0.4) + 0.7 * pulse(t, tOnly + 0.1, 0.5);
      M.wire.emissiveIntensity = 0.6 * window01(t, cue('hold:cable') - 0.1, tOff + 0.4, 0.15, 0.3);

      // part colours
      M.bar.emissiveIntensity = 0.06 + 0.6 * pulse(t, tWatch + 0.1, 0.5) + 0.8 * pulse(t, tBar + 0.15, 0.5) + 0.3 * window01(t, tBar, T.hold, 0.2, 0.3) + 0.5 * pulse(t, tLet + 0.1, 0.4) + 0.6 * pulse(t, tHands + 0.1, 0.45);
      M.pad.emissiveIntensity = 0.05 + 0.8 * pulse(t, tPad + 0.15, 0.5) + 0.3 * window01(t, tPad, T.release, 0.2, 0.3) + 0.9 * pulse(t, tBrake + 0.03, 0.45) + 0.3 * window01(t, tBrake, T.payoff, 0.1, 0.2);
      M.spring.emissiveIntensity = 0.55 * window01(t, tSpring - 0.1, tDies, 0.12, 0.3) + 0.5 * pulse(t, tSpring + 0.1, 0.4);
      M.blade.emissiveIntensity = 0.7 * pulse(t, tBlade + 0.15, 0.55) + 0.25 * window01(t, tBlade, T.problem, 0.2, 0.3);
      M.fly.emissiveIntensity = 0.45 * pulse(t, tWheel + 0.15, 0.5);

      // "watching your hands": the grip glows yellow (two crossed rings round the grip)
      const gw = Math.max(window01(t, tWatch - 0.1, T.part, 0.15, 0.3), window01(t, tHands - 0.1, tOnly + 0.2, 0.15, 0.3));
      show(gripGlow, 0.55 * gw); gripGlow.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tWatch + 0.1, 0.45) + 0.6 * pulse(t, tHands + 0.1, 0.45));

      // "fifty times a second": a yellow ring round the blade's sweep
      show(fiftyRing, 0.9 * window01(t, tFifty - 0.1, T.problem, 0.12, 0.25));
      fiftyRing.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tFifty + 0.1, 0.45));

      // "let go": a red ghost of the bar swung out, and a red arrow (what would happen)
      const lg = window01(t, tLet1 - 0.08, tBlade1, 0.12, 0.3);
      const lg2 = window01(t, tLet - 0.05, tSpring, 0.08, 0.2);
      ghostBar.visible = lg > 0.01; ghostMat.opacity = 0.8 * lg; ghostMat.color.copy(RED);
      const la = Math.max(lg, lg2);
      mLet.opacity = la; aLet.visible = la > 0.01;
      if (aLet.visible) { const t0 = lg2 > 0.01 ? tLet - 0.05 : tLet1 - 0.08; const p0 = V3(HG.x - 0.04, HG.y + BY + 0.06, ZH + 0.09), p1 = V3(HG.x + 0.14, HG.y + 0.15, ZH + 0.09); aLet.setFromTo(p0, p1, ramp(t, t0, t0 + 0.35, 'outCubic')); }
      // "has to stop, and fast": a red ring round the deck
      const sd = window01(t, tStop1 - 0.1, T.squeeze, 0.12, 0.2);
      show(stopDeck, 0.9 * sd); show(stopDeckCore, 0.85 * sd);
      stopDeck.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tStop1 + 0.05, 0.4) + 0.8 * pulse(t, tFast + 0.05, 0.4)); stopDeckCore.material.color.copy(WHITE);

      // "squeeze": a yellow arrow pulling the bar onto the grip
      const sq = window01(t, tSqueeze - 0.1, tCable + 0.3, 0.12, 0.25);
      mSq.opacity = sq; aSq.visible = sq > 0.01;
      if (aSq.visible) { const p0 = V3(HG.x + 0.12, HG.y + BY + 0.06, ZH + 0.08), p1 = V3(HG.x - 0.06, HG.y + BY + 0.05, ZH + 0.08); aSq.setFromTo(p0, p1, ramp(t, tSqueeze - 0.1, tSqueeze + 0.3, 'outCubic')); }
      // "holds a brake pad off": the arm end pulled back (yellow arrow) and a green gap at the rim
      const ho = window01(t, cue('hold:holds') - 0.1, T.release, 0.12, 0.15);
      mSq2.opacity = ho; aSq2.visible = ho > 0.01;
      if (aSq2.visible) { const p0 = V3(e.x - 0.005, YF + 0.03, e.z), p1 = V3(e.x - 0.1, YF + 0.03, e.z); aSq2.setFromTo(p0, p1, ramp(t, cue('hold:holds') - 0.1, cue('hold:holds') + 0.3, 'outCubic')); }
      const padCentre = (() => { const z = 0.13, x = 0.052; return V3(PIV.x + x * Math.cos(a) + z * Math.sin(a), YF, PIV.z - x * Math.sin(a) + z * Math.cos(a)); })();
      const rimX = -Math.sqrt(Math.max(0, RF * RF - padCentre.z * padCentre.z));
      const gp = window01(t, tOff - 0.1, T.release + 0.2, 0.12, 0.2) * (1 - brakeOn(t));
      show(gapBar, 0.9 * gp); gapBar.position.set((padCentre.x + rimX) / 2, YF, padCentre.z); gapBar.scale.x = Math.max(0.3, (rimX - padCentre.x) / 0.006);
      gapBar.material.color.copy(GRN).multiplyScalar(1 + 0.6 * pulse(t, tOff + 0.1, 0.4));
      // "a wheel": the flywheel rim glows; "the blade's shaft": the shaft lights down to the blade
      show(flyRing, 0.85 * window01(t, tWheel - 0.05, T.release, 0.12, 0.2));
      flyRing.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tWheel + 0.1, 0.4));
      show(shaftGlow, 0.85 * window01(t, tShaft - 0.15, T.release, 0.15, 0.2));
      shaftGlow.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tShaft + 0.1, 0.4));

      // "a spring slams the brake on": arrow along the spring, red/white ring at the contact
      const sp = window01(t, tSpring - 0.05, tSlams + 0.4, 0.1, 0.2);
      mSpr.opacity = sp; aSpr.visible = sp > 0.01;
      if (aSpr.visible) aSpr.setFromTo(V3(e.x - 0.02, YF + 0.045, e.z), V3(e.x + 0.09, YF + 0.045, e.z), ramp(t, tSpring - 0.05, tSpring + 0.3, 'outCubic'));
      const hc = window01(t, tBrake - 0.03, T.payoff, 0.06, 0.15);
      show(hitRing, 0.9 * hc); show(hitCore, 0.85 * hc);
      hitRing.position.set(rimX - 0.004, YF, padCentre.z); hitCore.position.copy(hitRing.position);
      hitRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tBrake + 0.02, 0.4)); hitCore.material.color.copy(WHITE);
      // "the engine dies": the tab grounds on the copper strip
      const gd = window01(t, tDies - 0.1, T.payoff, 0.1, 0.12);
      show(gndRing, 0.9 * gd); show(gndCore, 0.85 * gd);
      gndRing.position.set(GND.x - 0.002, YF, GND.z); gndCore.position.copy(gndRing.position);
      gndRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tDies + 0.05, 0.4)); gndCore.material.color.copy(WHITE);

      // "the blade stops": red bar with white core across the halted blade
      const sb = window01(t, tHalt - 0.05, T.twist, 0.08, 0.1);
      show(stopBar, 0.9 * sb); show(stopCore, 0.85 * sb);
      for (const o of [stopBar, stopCore]) { o.position.set(0, YB + 0.03, 0); o.rotation.y = -th; }
      stopBar.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tHalt, 0.4)); stopCore.material.color.copy(WHITE);

      // "keeping it running": a green ring round the blade as it spins up again
      show(runRing, 0.85 * window01(t, tRunning - 0.1, T.loop + 0.1, 0.12, 0.25));
      runRing.material.color.copy(GRN).multiplyScalar(1 + 0.6 * pulse(t, tRunning + 0.1, 0.45));

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // the engine's hum: soft 'turn' events while the shaft runs, one per drawn half turn
    for (let t = 0; t < T.end - 0.05; t += 1 / 120) {
      const a0 = Math.floor(thAt(t) / Math.PI), a1 = Math.floor(thAt(t + 1 / 120) / Math.PI);
      if (a0 !== a1 && t < tHalt) SND(t, 'tick', running(t) ? -24 : -20, { pitch: running(t) ? 0.8 : 0.7 });
    }
    SND(tWatch + 0.1, 'pop', -14, { pitch: 1.2 });
    cutWhoosh(T.part);
    SND(tBlade, 'pop', -12);
    SND(tFifty + 0.05, 'shimmer', -16);
    cutWhoosh(T.problem);
    SND(tLet1 + 0.05, 'slide', -15, { dur: 0.35 });
    SND(tStop1 + 0.2, 'buzz', -14);
    cutWhoosh(T.squeeze);
    SND(tSqueeze + 0.05, 'slide', -15, { dur: 0.35, reverse: true });
    SND(tBar, 'pop', -11, { pitch: 1.05 });
    SND(tCable, 'pop', -12, { pitch: 0.95 });
    SND(tPulls + 0.05, 'slide', -15, { dur: 0.5 });
    SND(tPad, 'pop', -11);
    SND(tOff + 0.1, 'tick', -12, { pitch: 1.3 });
    SND(tWheel, 'pop', -12, { pitch: 1.15 });
    SND(tShaft + 0.05, 'shimmer', -16);
    cutWhoosh(T.release);
    SND(tLet + 0.05, 'click', -9, { pitch: 0.9 });
    SND(tLet + 0.1, 'slide', -15, { dur: 0.4 });
    SND(tSpring, 'pop', -12, { pitch: 1.1 });
    SND(tBrake, 'clunk', -8);
    SND(tBrake + 0.05, 'turn', -13, { dur: Math.max(0.3, tHalt - tBrake - 0.1) });
    SND(tDies, 'buzz', -14);
    cutWhoosh(T.payoff);
    SND(tHalt, 'thunk', -9);
    SND(tThree + 0.1, 'tick', -13, { pitch: 1.2 });
    cutWhoosh(T.twist);
    SND(tHands, 'click', -9, { pitch: 1.1 });
    SND(tRunning + 0.1, 'ding', -13);
    SND(tSpin, 'turn', -15, { dur: 0.8 });
    cutWhoosh(T.loop);

    return { update, sounds };
  },
};
