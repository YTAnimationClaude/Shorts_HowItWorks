// Episode 005 — the elevator landing door lock (interlock) and the car door's blade (vane).
// One model, seen from the hallway side through glass landing doors:
//   the shaft — identical floors every FH units (landing door on a hanger, hook latch, keeper, two rollers);
//   the car  — rides up the shaft with its door motor on the roof and a blade on its door's hanger.
// The camera rides with the car (hook, loop), stands at floor 0 (latch, lift, open) and between floors (twist);
// the views are joined by whip-pans. Floor 0's latch is computed from the blade's push: slack, then the
// roller swings the lever (the hook lifts out of its keeper), then the landing door is dragged along.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, invLerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      latch: cue('latch') - 0.08, motor: cue('motor') - 0.08, vane: cue('vane') - 0.08, lift: cue('lift') - 0.08,
      open: cue('open') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tLanding = cue('latch:landing') - 0.08;
    const tShaft = cue('latch:shaft') - 0.1;
    const tHook = cue('latch:hook') - 0.08;
    const tNudge = cue('motor:lift') - 0.05;                 // something on the floor tries the door: the hook stops it
    const tCrane = [cue('motor:the#2') - 0.3, cue('motor:motor') + 0.05];
    const tMotor = cue('motor:door') - 0.08;
    const tD = cue('motor:car');                              // the car starts to slow down
    const tLevel = cue('vane:rollers') + 0.15;                // ... and stands level at floor 0
    const tBlade = cue('vane:blade') - 0.08;
    const tRollers = cue('vane:rollers') - 0.08;
    const tStarts = cue('lift:starts') - 0.05;                // the car door starts to move
    const tShove = cue('lift:shoves') + 0.02;                 // the blade reaches the roller
    const tLifted = cue('lift:hook') + 0.1;                   // lever fully swung: hook out of the keeper
    const tSlide = [cue('open:both') - 0.05, cue('open:together') + 0.25];
    const tMeets = cue('twist:meets') - 0.1;
    const tLocked = cue('twist:locked') + 0.05;

    // ------------------------------------------------------------------ dimensions
    const FH = 3.6;                         // floor to floor
    const DH = 2.3;                         // door opening height (opening x -0.65..0.65)
    const PIV = [0.10, 2.45], LR = 0.24;    // hook lever pivot (floor coords), pivot to roller
    const R_ROLL = 0.055, ROLL_Y = PIV[1] + LR, R2X = 0.33;
    const BLADE_X = 0.215, BLADE_W = 0.05, BLADE_LEN = 0.7;
    const GAP = (BLADE_X - BLADE_W / 2) - (PIV[0] + R_ROLL);    // slack between blade and roller
    const SMAX = 0.07;                      // roller travel that swings the hook clear
    const OPEN = 1.3;                       // door travel when fully open
    const FLOORS = [-7, -6, -5, -4, -3, -2, -1, 0, 1];

    // ------------------------------------------------------------------ car position (floor 0 level = 0)
    // cruise up at v, slow down from tD to stand level at tLevel; twist: parked between floors; loop: pulls
    // away again and is back at frame 0's position (mod one floor) and speed at the last frame.
    const Dd = tLevel - tD, Y_TW = -FH / 2, DL = T.end - T.loop;
    const kLoop = Math.round((1.25 * (Dd / 2 + tD + DL / 2) + Y_TW) / FH);
    const v = (kLoop * FH - Y_TW) / (Dd / 2 + tD + DL / 2);
    function carY(t) {
      if (t >= T.loop) return Y_TW + v * (t - T.loop) * (t - T.loop) / (2 * DL);
      if (t >= T.twist) return Y_TW;
      if (t >= tLevel) return 0;
      if (t >= tD) return -v * (tLevel - t) * (tLevel - t) / (2 * Dd);
      return -v * Dd / 2 - v * (tD - t);
    }

    // ------------------------------------------------------------------ floor 0: car door, push, lever, landing door
    // car door travel (negative = toward the open side, left)
    function carDoor(t) {
      if (t >= T.twist) {                                     // twist: the car door tries, between floors
        if (t >= T.loop) return 0;
        return -0.42 * ramp(t, tMeets - 0.35, tMeets + 0.55, 'inOut') * (1 - ramp(t, cue('twist:so') + 0.15, T.loop - 0.12, 'inOut'));
      }
      if (t < tStarts) return 0;
      if (t < tShove) return -GAP * ramp(t, tStarts, tShove, 'inOut');
      if (t < tSlide[0]) return -GAP - SMAX * ramp(t, tShove + 0.05, tLifted, 'inOut');
      return -GAP - SMAX - (OPEN - GAP - SMAX) * ramp(t, tSlide[0], tSlide[1], 'inOut');
    }
    const nudge = (t) => -0.025 * (ramp(t, tNudge, tNudge + 0.18, 'inCubic') - ramp(t, tNudge + 0.5, tNudge + 0.9, 'inOut'));
    function floor0(t) {
      if (t >= T.twist) return { th: 0, dl: 0 };
      const dc = carDoor(t);
      const push = Math.max(0, -dc - GAP);
      const s = Math.min(push, SMAX);
      return { th: Math.asin(s / LR), dl: t < T.vane ? nudge(t) : -(push - s) };
    }

    // ------------------------------------------------------------------ materials
    const M = {
      doorSolid: mat.metal('#a2abb9', 0.34, { transparent: true }),
      doorGhost: mat.ghost(C.ghost, 0.06, 0.5),
      hanger: mat.metal('#6f7887', 0.4),
      frame: mat.darkSteel(),
      track: mat.metal('#b4bcc8', 0.3),
      slab: mat.cut('#4a5262'),
      slabTop: mat.metal('#3a4150', 0.6),
      roller: mat.metal('#d9dde3', 0.25),
      axle: mat.metal('#c9ced6', 0.3),
      lever: mat.signal(C.hot, 0.15),
      keeper: mat.metal('#7d8696', 0.38),
      blade: mat.signal(C.cold, 0.18),
      carSkin: mat.metal('#8f98a8', 0.36),
      carIn: mat.metal('#59606e', 0.5),
      carDoor: mat.metal('#9ea7b5', 0.34),
      rope: mat.metal('#c3c9d2', 0.42),
      rail: mat.metal('#b4bcc8', 0.3),
      motor: mat.plastic('#2b3240', 0.5),
      motorCap: mat.signal(C.accent, 0.0),
    };
    M.doorSolid.depthWrite = false;
    const add = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.015) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const cylZ = (parent, r, x, y, z0, z1, m) => {
      const c = P.mesh(new THREE.CylinderGeometry(r, r, z1 - z0, 32), m); c.rotation.x = Math.PI / 2; c.position.set(x, y, (z0 + z1) / 2); parent.add(c); return c;
    };

    // ================================================================== THE SHAFT (one landing per floor)
    const shaft = new THREE.Group(); scene.add(shaft);
    const glowMarks = [];
    const floors = {};
    for (const k of FLOORS) {
      const f = new THREE.Group(); f.position.y = k * FH; shaft.add(f);
      // hallway floor slab (sliced: matte cut face toward the camera) and the entrance struts
      add(f, -2.8, 1.6, -0.24, 0, 0.16, 0.62, M.slab, 0.01);
      add(f, -2.42, -2.28, -0.02, 3.42, 0.1, 0.32, M.frame, 0.02);
      add(f, 0.88, 1.02, -0.02, 3.42, 0.1, 0.32, M.frame, 0.02);
      // header plate and the door track it carries
      add(f, -2.42, 1.02, 3.12, 3.42, 0.2, 0.26, M.frame, 0.02);
      add(f, -2.3, 0.95, 2.84, 2.9, 0.15, 0.19, M.track, 0.01);
      for (const x of [-2.2, 0.82]) add(f, x - 0.03, x + 0.03, 2.9, 3.13, 0.15, 0.19, M.frame, 0.008);
      // sill under the landing door
      add(f, -2.1, 0.75, -0.02, 0.03, 0.17, 0.34, M.track, 0.008);
      // keeper (fixed): left tooth, base, right tooth, and its bracket to the strut
      add(f, 0.40, 0.45, 2.33, 2.40, 0.12, 0.19, M.keeper, 0.006);
      add(f, 0.40, 0.62, 2.20, 2.33, 0.12, 0.19, M.keeper, 0.01);
      add(f, 0.53, 0.62, 2.33, 2.40, 0.12, 0.19, M.keeper, 0.006);
      add(f, 0.60, 0.92, 2.22, 2.30, 0.13, 0.18, M.frame, 0.01);
      // the landing door: panel + hanger plate (solid skin dissolves to glass), wheels, fixed roller, lever
      const door = new THREE.Group(); f.add(door);
      const skin = new THREE.Group(); door.add(skin);
      add(skin, -0.7, 0.7, 0.01, 2.37, 0.245, 0.295, M.doorSolid, 0.01);
      const ghost = new THREE.Group(); door.add(ghost);
      add(ghost, -0.7, 0.7, 0.01, 2.37, 0.245, 0.295, M.doorGhost, 0.01);
      add(ghost, -0.7, 0.7, 2.36, 3.0, 0.2, 0.23, M.doorGhost, 0.01);
      ghost.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
      add(door, -0.7, 0.7, 2.36, 2.42, 0.2, 0.245, M.hanger, 0.008);          // hanger rail along the door top
      for (const x of [-0.45, 0.45]) {
        cylZ(door, 0.06, x, 2.96, 0.15, 0.19, M.roller);
        cylZ(door, 0.018, x, 2.96, 0.15, 0.22, M.axle);
      }
      cylZ(door, R_ROLL, R2X, ROLL_Y, 0.06, 0.14, M.roller);                     // fixed (closing) roller
      cylZ(door, 0.016, R2X, ROLL_Y, 0.06, 0.22, M.axle);
      cylZ(door, 0.02, PIV[0], PIV[1], 0.14, 0.22, M.axle);                      // lever pivot pin
      const lever = new THREE.Group(); lever.position.set(PIV[0], PIV[1], 0); door.add(lever);
      add(lever, -0.025, 0.025, -0.03, LR, 0.15, 0.18, M.lever, 0.01);           // arm up to the roller
      add(lever, -0.03, 0.42, -0.03, 0.03, 0.15, 0.18, M.lever, 0.01);           // hook arm
      add(lever, 0.375, 0.42, -0.11, 0.0, 0.15, 0.18, M.lever, 0.008);           // hook nose
      cylZ(lever, R_ROLL, 0, LR, 0.06, 0.14, M.roller);                          // moving (unlocking) roller
      cylZ(lever, 0.016, 0, LR, 0.06, 0.16, M.axle);
      // lock marker on the keeper: a thick bar (red locked / green free) with a white core
      const mk = new THREE.Group(); mk.position.set(0.49, 2.405, 0.3); f.add(mk);
      const mOuter = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.045, 0.01), mat.glow()); mOuter.renderOrder = 10; mk.add(mOuter);
      const mCore = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.014, 0.01), mat.glow()); mCore.renderOrder = 11; mCore.position.z = 0.005; mk.add(mCore);
      floors[k] = { f, door, lever, mk, mOuter, mCore };
      glowMarks.push(floors[k]);
    }

    // rails beside the car (fixed), with brackets twice a floor
    for (const x of [-2.62, 1.42]) {
      const r = P.mesh(new THREE.BoxGeometry(0.12, FH * 11, 0.3), M.rail); r.position.set(x, -FH * 3, -1.0); shaft.add(r);
      for (let j = -16; j <= 4; j++) add(shaft, x - 0.2, x + 0.2, j * FH / 2 - 0.08, j * FH / 2 + 0.08, -1.25, -0.75, M.frame, 0.02);
    }

    // ================================================================== THE CAR
    const car = new THREE.Group(); scene.add(car);
    // body: back, sides, roof, floor; front wall with the door opening
    add(car, -2.15, 1.05, -0.06, 0.0, -1.9, -0.1, M.carSkin, 0.01);
    add(car, -2.15, 1.05, 2.6, 2.66, -1.9, -0.1, M.carSkin, 0.01);
    add(car, -2.15, -2.09, 0, 2.6, -1.9, -0.1, M.carSkin, 0.01);
    add(car, 0.99, 1.05, 0, 2.6, -1.9, -0.1, M.carSkin, 0.01);
    add(car, -2.15, 1.05, 0, 2.6, -1.9, -1.84, M.carIn, 0.01);
    add(car, -2.15, -0.65, 0, 2.6, -0.16, -0.1, M.carSkin, 0.01);
    add(car, 0.65, 1.05, 0, 2.6, -0.16, -0.1, M.carSkin, 0.01);
    add(car, -0.65, 0.65, 2.3, 2.6, -0.16, -0.1, M.carSkin, 0.01);
    add(car, -2.1, 0.75, -0.04, 0.02, -0.1, 0.03, M.track, 0.008);               // car sill
    { const hr = P.tube([[-1.6, 0.95, -1.78], [-0.55, 0.95, -1.78], [0.5, 0.95, -1.78]], 0.025, mat.metal('#d9dde3', 0.25)); car.add(hr); }
    // frame: crosshead, stiles, guide shoes at the rails
    add(car, -2.62, 1.42, 2.95, 3.15, -1.15, -0.85, M.frame, 0.02);
    for (const x of [-2.4, 1.2]) add(car, x - 0.06, x + 0.06, -0.2, 3.0, -1.12, -0.88, M.frame, 0.02);
    for (const x of [-2.62, 1.42]) for (const y of [-0.15, 3.05]) add(car, x - 0.14, x + 0.14, y - 0.1, y + 0.1, -1.2, -0.8, M.frame, 0.02);
    // hoist ropes up from the crosshead
    for (const x of [-0.75, -0.6, -0.45, -0.3]) { const r = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 40, 14), M.rope); r.position.set(x, 3.15 + 20, -1.0); car.add(r); }
    // door operator on the roof: beam, motor, pulleys, belt
    add(car, -2.1, 1.0, 2.66, 2.9, -0.5, -0.18, M.frame, 0.02);
    const motor = new THREE.Group(); motor.position.set(0.55, 3.08, -0.34); car.add(motor);
    { const m = P.mesh(new THREE.CylinderGeometry(0.15, 0.15, 0.42, 36), M.motor); m.rotation.z = Math.PI / 2; motor.add(m);
      const cap = P.mesh(new THREE.CylinderGeometry(0.155, 0.155, 0.06, 36), M.motorCap); cap.rotation.z = Math.PI / 2; cap.position.x = 0.21; motor.add(cap);
      const base = P.box(0.46, 0.08, 0.3, M.frame, 0.02); base.position.y = -0.15; motor.add(base); }
    for (const x of [-1.95, 0.25]) cylZ(car, 0.08, x, 2.82, -0.17, -0.11, M.axle);
    add(car, -1.95, 0.25, 2.885, 2.905, -0.155, -0.125, M.rope, 0.004);
    add(car, -1.95, 0.25, 2.735, 2.755, -0.155, -0.125, M.rope, 0.004);
    // the car door (moves): panel, hanger, the blade on its bracket, the clamp to the belt
    const cdoor = new THREE.Group(); car.add(cdoor);
    add(cdoor, -0.68, 0.68, 0.03, 2.32, -0.08, -0.04, M.carDoor, 0.01);
    add(cdoor, -0.68, 0.68, 2.32, 2.75, -0.075, -0.045, M.hanger, 0.01);
    add(cdoor, -0.5, -0.42, 2.72, 2.9, -0.15, -0.06, M.frame, 0.008);
    add(cdoor, BLADE_X - 0.015, BLADE_X + 0.015, 2.47, 2.58, -0.045, 0.065, M.frame, 0.006);
    const blade = add(cdoor, BLADE_X - BLADE_W / 2, BLADE_X + BLADE_W / 2, ROLL_Y - BLADE_LEN / 2, ROLL_Y + BLADE_LEN / 2, 0.06, 0.14, M.blade, 0.012);
    // annotations on the car door: "opening" arrow; blade glow line
    const arrowMat = mat.emissive(C.accent, 2.0); arrowMat.transparent = true;
    const doorArrow = P.arrow(arrowMat, { shaft: 0.022, head: 0.07, headLength: 0.14 }); doorArrow.renderOrder = 12; car.add(doorArrow);
    const pushMat = mat.emissive(C.accent, 2.0); pushMat.transparent = true;
    const pushArrow = P.arrow(pushMat, { shaft: 0.022, head: 0.07, headLength: 0.14 }); pushArrow.renderOrder = 12; scene.add(pushArrow);
    const bladeGlowMat = mat.glow();
    const bladeGlow = new THREE.Mesh(new THREE.BoxGeometry(BLADE_W + 0.03, BLADE_LEN + 0.03, 0.01), bladeGlowMat); bladeGlow.renderOrder = 9; cdoor.add(bladeGlow);
    const motorRingMat = mat.glow();
    const motorRing = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.018, 10, 48), motorRingMat); motorRing.rotation.y = Math.PI / 2; motorRing.renderOrder = 10; car.add(motorRing);

    stage.floor.visible = false;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['SO ', ['WHO', 'accent'], ' OPENS'], ['THEM?']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:no') - 0.05, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const F0 = floors[0];
    let lastT = 0;
    const carPt = (x, y, z) => () => V3(x + (y > 2.3 && x > -0.7 && x < 0.7 && z > -0.1 ? carDoor(lastT) : 0), y + carY(lastT), z);
    overlay.label({ text: 'Landing door', anchor: () => V3(-0.25 + floor0(lastT).dl, 1.25, 0.3), at: [330, 1090], from: tLanding, to: tShaft });
    overlay.label({ text: 'Hook latch', color: C.hot, anchor: () => F0.lever.localToWorld(V3(0.24, 0.0, 0.18)), at: [760, 560], from: tHook, to: tCrane[0] + 0.1 });
    overlay.label({ text: 'Door motor', anchor: () => V3(0.55, 3.25 + carY(lastT), -0.34), at: [300, 500], from: tMotor, to: tBlade - 0.25 });
    overlay.label({ text: 'Blade', color: C.cold, anchor: () => V3(BLADE_X + carDoor(lastT), ROLL_Y - 0.31 + carY(lastT), 0.14), at: [260, 1120], from: tBlade, to: T.open - 0.1 });
    overlay.label({ text: 'Rollers', anchor: () => V3(R2X + 0.04, ROLL_Y + 0.04, 0.14), at: [790, 520], from: tRollers, to: tStarts + 0.2 });
    void carPt;

    // ------------------------------------------------------------------ camera
    // `ride` = the camera rides with the car (shot centre y is then relative to the car floor)
    const RIDE0 = { center: [-0.1, 2.35, 0], width: 3.4, az: -22, el: 7 };
    const CLOSE = { center: [0.24, 2.56, 0], width: 1.3, az: -12, el: 6 };
    const TW = { center: [-0.3, 0.85, 0], width: 5.1, az: -16, el: 3 };
    const shots = [
      [0, RIDE0],
      [1.7, { center: [0.05, 2.45, 0], width: 3.0, az: -14, el: 8 }, 'outCubic'],
      ...whipOut(T.latch, { center: [0.08, 2.48, 0], width: 2.95, az: -10, el: 8 }, 40),
      ...whipIn(T.latch, { center: [-0.45, 1.45, 0], width: 4.1, az: -20, el: 6 }, -45),
      [tShaft - 0.3, { center: [-0.3, 1.6, 0], width: 3.7, az: -14, el: 7 }, 'linear'],
      [tHook - 0.1, { center: [0.22, 2.48, 0], width: 1.75, az: -22, el: 9 }, 'inOut'],
      [T.motor, { center: [0.28, 2.47, 0], width: 1.5, az: -10, el: 6 }, 'inOut'],
      [tCrane[0], { center: [0.3, 2.45, 0], width: 1.45, az: -4, el: 5 }, 'linear'],
      [tCrane[1], { center: [-0.3, 2.75, 0], width: 3.3, az: -26, el: 14 }, 'inOut'],
      [tBlade - 0.2, { center: [-0.05, 2.65, 0], width: 2.7, az: -20, el: 10 }, 'inOut'],
      [cue('vane:slides'), { center: [0.18, 2.6, 0], width: 1.7, az: -16, el: 7 }, 'inOut'],
      [tLevel, { ...CLOSE }, 'inOut'],
      [T.lift, { ...CLOSE, az: -8 }, 'linear'],
      [tShove, { center: [0.22, 2.55, 0], width: 1.2, az: -4, el: 5 }, 'inOut'],
      [tLifted, { center: [0.24, 2.55, 0], width: 1.15, az: 4, el: 6 }, 'linear'],
      [cue('open:both'), { center: [-0.15, 2.1, 0], width: 2.6, az: -6, el: 7 }, 'inOut'],
      [tSlide[1], { center: [-0.55, 1.6, 0], width: 4.3, az: -16, el: 7 }, 'inOut'],
      ...whipOut(T.twist, { center: [-0.55, 1.6, 0], width: 4.35, az: -17, el: 7 }, -40),
      ...whipIn(T.twist, TW, 45),
      [tMeets, { ...TW, center: [-0.2, 0.85, 0], width: 4.9, az: -10 }, 'inOut'],
      [T.loop - 0.2, { ...TW, center: [-0.15, 0.85, 0], width: 4.8, az: -5, el: 3 }, 'linear'],
      ...whipOut(T.loop, { ...TW, center: [-0.15, 0.85, 0], width: 4.85, az: -4, el: 3 }, 40, 0.16),
      ...whipIn(T.loop, { center: [-0.2, 2.2, 0], width: 3.8, az: -16, el: 7 }, -45),
      [T.end, RIDE0, 'inOut'],
    ];
    assertShotOrder(shots);
    const rideW = (t) => {
      if (t < T.latch) return 1;
      if (t < tCrane[0]) return 0;
      if (t < T.twist) return ramp(t, tCrane[0], tCrane[1], 'inOut');
      if (t < T.loop) return 0;
      return 1;
    };

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.2), RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6);
    const COLD = col(C.cold).multiplyScalar(2.0), YEL = col(C.accent).multiplyScalar(2.0);

    function update(t) {
      lastT = t;
      const cy = carY(t);
      car.position.y = cy;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tNudge + 0.18, 0.012, 0.25) + shake(t, tLevel - 0.05, 0.01, 0.3) + shake(t, tSlide[1] - 0.1, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + rideW(t) * cy + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], Math.max(2.2, s.width * 0.8), [3.4, 7.5, 7]);

      // the glass move: landing doors nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      setOpacity(M.doorSolid, solid); M.doorSolid.depthWrite = false;

      // floor 0's landing door and latch
      const f0 = floor0(t);
      F0.door.position.x = f0.dl;
      F0.lever.rotation.z = f0.th;

      // car door
      const dc = carDoor(t);
      cdoor.position.x = dc;

      // lock markers: floor 0 from "hook latch" to the lift; floors 0 and -1 in the twist
      const free = t >= tLifted - 0.45 && t < T.twist;
      for (const fl of glowMarks) {
        let a = 0;
        const k = Math.round(fl.f.position.y / FH);
        if (k === 0 && t >= tHook && t < T.open + 0.6) a = ramp(t, tHook, tHook + 0.2) * (t < T.motor + 0.2 || t >= T.lift - 0.2 ? 1 : 1);
        if (k === 0 && t >= T.open + 0.6) a = 1 - ramp(t, T.open + 0.6, T.open + 1.0);
        if ((k === 0 || k === -1) && t >= T.twist) a = ramp(t, cue('twist:every') - 0.1, cue('twist:every') + 0.15) * (1 - ramp(t, T.loop - 0.2, T.loop));
        fl.mk.visible = a > 0.01;
        if (!fl.mk.visible) continue;
        fl.mk.position.x = 0.49 + (k === 0 ? f0.dl * (free ? 1 : 0) : 0);
        fl.mk.scale.setScalar(t >= T.twist ? 1.7 : 1);
        const c = k === 0 && free ? GREEN : RED;
        const boost = 1 + 0.7 * pulse(t, tHook + 0.15, 0.4) + 0.9 * pulse(t, tNudge + 0.2, 0.35) + 0.8 * pulse(t, cue('twist:locked') + 0.05, 0.45) + 0.6 * pulse(t, tLifted - 0.4, 0.4);
        fl.mOuter.material.color.copy(c).multiplyScalar(boost); fl.mOuter.material.opacity = 0.9 * a;
        fl.mCore.material.color.copy(WHITE); fl.mCore.material.opacity = 0.85 * a;
      }

      // lever glow on "hook latch", and while it swings
      M.lever.emissiveIntensity = 0.15 + 0.9 * pulse(t, tHook + 0.2, 0.45) + 0.5 * pulse(t, cue('motor:hook') + 0.1, 0.4) + 0.7 * pulse(t, cue('lift:lifts') + 0.1, 0.45);
      // blade glow: on "blade", while it slides between the rollers, on "shoves", and in the twist
      const bg = Math.max(
        window01(t, tBlade, tLevel + 0.3, 0.2, 0.4),
        window01(t, tShove - 0.1, tLifted + 0.2, 0.15, 0.3),
        window01(t, tMeets - 0.2, cue('twist:so'), 0.2, 0.3));
      bladeGlow.visible = bg > 0.01;
      if (bladeGlow.visible) { bladeGlow.position.set(BLADE_X, ROLL_Y, 0.15); bladeGlowMat.color.copy(COLD).multiplyScalar(0.8 + 0.6 * pulse(t, tBlade + 0.15, 0.4) + 0.5 * pulse(t, tShove + 0.1, 0.35)); bladeGlowMat.opacity = 0.55 * bg; }
      M.blade.emissiveIntensity = 0.18 + 0.8 * pulse(t, tBlade + 0.15, 0.45) + 0.6 * pulse(t, tShove + 0.1, 0.4);
      // door motor: yellow ring on its cap while it is named and while it runs
      const mr = window01(t, tMotor, tBlade - 0.2, 0.15, 0.3);
      motorRing.visible = mr > 0.01; motorRing.position.set(0.55 + 0.215, 3.08, -0.34);
      motorRingMat.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tMotor + 0.15, 0.45)); motorRingMat.opacity = 0.85 * mr;
      M.motorCap.emissiveIntensity = 0.8 * mr + 0.35 * window01(t, tStarts - 0.1, tSlide[1], 0.15, 0.3);
      // "the car door starts to open" arrow on the car door
      const da = window01(t, tStarts - 0.1, tShove + 0.3, 0.15, 0.3);
      arrowMat.opacity = da; doorArrow.visible = da > 0.01;
      if (doorArrow.visible) doorArrow.setFromTo([0.62 + dc, 2.16, 0.0], [0.22 + dc, 2.16, 0.0], ramp(t, tStarts - 0.1, tStarts + 0.4, 'outCubic'));
      // "nothing on that floor can lift the hook": a push on the landing door, stopped by the hook
      const pa = window01(t, tNudge - 0.35, tNudge + 0.95, 0.15, 0.3);
      pushMat.opacity = pa; pushArrow.visible = pa > 0.01;
      if (pushArrow.visible) pushArrow.setFromTo([0.62 + f0.dl, 2.2, 0.33], [0.3 + f0.dl, 2.2, 0.33], ramp(t, tNudge - 0.35, tNudge + 0.05, 'outCubic'));

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'slide', -15, { dur: T.latch - 0.2 });
    // a soft tick each time the blade passes a landing's rollers (car moving, camera riding)
    const passes = (t0, t1) => {
      for (let t = t0; t < t1; t += 1 / 120) {
        const a = carY(t) / FH, b = carY(t + 1 / 120) / FH;
        if (Math.floor(a) !== Math.floor(b)) SND(t, 'tick', -15, { pitch: 1.1 });
      }
    };
    passes(0, T.latch - 0.05);
    passes(T.loop, T.end - 0.05);
    cutWhoosh(T.latch);
    SND(tLanding, 'pop', -12);
    SND(tHook, 'pop', -11, { pitch: 1.1 });
    SND(tHook + 0.2, 'click', -10, { pitch: 0.9 });
    SND(tNudge + 0.18, 'thunk', -9); SND(tNudge + 0.25, 'buzz', -16);
    SND(tCrane[0] + 0.05, 'whoosh', -13, { dur: 0.6, reverse: true });
    SND(tMotor, 'pop', -12);
    SND(tMotor + 0.1, 'turn', -14, { dur: 1.0 });
    SND(tD, 'slide', -14, { dur: tLevel - tD });
    SND(tBlade, 'pop', -11, { pitch: 0.95 });
    SND(tRollers, 'pop', -12, { pitch: 1.15 });
    SND(tLevel, 'clunk', -10);
    SND(tStarts, 'turn', -13, { dur: tShove - tStarts });
    SND(tShove, 'click', -7, { pitch: 0.85 });
    SND(tShove + 0.1, 'slide', -14, { dur: tLifted - tShove - 0.2 });
    SND(cue('lift:lifts') + 0.05, 'click', -8, { pitch: 1.2 });
    SND(tLifted + 0.12, 'ding', -10);
    SND(tSlide[0], 'slide', -10, { dur: tSlide[1] - tSlide[0] });
    SND(tSlide[1] - 0.1, 'thunk', -9);
    cutWhoosh(T.twist);
    SND(tMeets - 0.35, 'slide', -13, { dur: 0.9 });
    SND(cue('twist:no') + 0.05, 'tick', -12, { pitch: 0.8 });
    SND(cue('twist:locked') + 0.05, 'buzz', -12);
    SND(cue('twist:so') + 0.15, 'slide', -15, { dur: 0.8 });
    cutWhoosh(T.loop);
    SND(T.end - 0.35, 'slide', -14, { dur: 0.4 });

    return { update, sounds };
  },
};
