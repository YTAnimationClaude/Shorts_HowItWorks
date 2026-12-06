// Episode 006 — the airliner plug door: cabin pressure pushes it outward into its frame.
// Two "sets" share the stage and are joined by whip-pans:
//   door    — the door in its opening, seen from the cabin: the fuselage skin, the frame (it turns to glass), the
//             frame stops (orange) on both jambs and the door stops (blue) on the door's edges, just inboard of them.
//             To open, the door moves in, lifts so its stops pass between the frame's, then swings out.
//   section — a slice through the door and frame at the height of one pair of stops, cabin above, outside below:
//             the air on each side, the push on the door, the stops jammed together, the "few cars".
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, stops: cue('stops') - 0.08, climb: cue('climb') - 0.08, push: cue('push') - 0.08,
      tons: cue('tons') - 0.08, open: cue('open') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tPull = cue('hook:pull') - 0.05;
    const tPlug = cue('part:plug') - 0.08;
    const tInside = cue('part:inside') - 0.05;
    const tCork = cue('part:cork') + 0.05;
    const tSteel = cue('stops:steel') - 0.05;
    const tEdges = cue('stops:edges') - 0.05;
    const tMatch = cue('stops:matching') - 0.05;
    const tFrame = cue('stops:frame') - 0.05;
    const tCabin = cue('climb:cabin') - 0.05;
    const tPress = cue('climb:pressurized') - 0.05;
    const tOutside = cue('climb:outside') - 0.05;
    const tThins = cue('climb:thins') - 0.05;
    const tPushes = cue('push:pushes') - 0.05;
    const tOutward = cue('push:outward') - 0.05;
    const tJam = cue('push:jamming') - 0.02;
    const tSeveral = cue('tons:several') - 0.05;
    const tWeight = cue('tons:weight') - 0.05;
    const tCars = [cue('tons:weight') + 0.05, cue('tons:few') - 0.02, cue('tons:cars') + 0.1];
    const tInward = cue('open:inward') - 0.1;
    const tOff = cue('open:off') - 0.05;
    const tSwing = cue('open:swing') - 0.05;
    const tArm = cue('payoff:arm') - 0.08;
    const tPullP = cue('payoff:pull') - 0.05;
    const tGround = cue('twist:ground') - 0.05;
    const tMatchP = cue('twist:pressures') - 0.05;
    const tOpens = cue('twist:opens') - 0.25;
    const tExit = cue('loop:exit') - 0.05;

    const setAt = (t) => (t < T.climb ? 'door' : t < T.open ? 'section' : 'door');

    // ------------------------------------------------------------------ geometry (door set, scene units)
    // wall in the XY plane; the cabin is +z (toward the camera), outside is -z.
    const SKIN_Z0 = -0.05;                              // outer skin face
    const DX = 0.58, DY0 = -1.2, DY1 = 1.24;            // door panel half-width, bottom, top
    const DZ0 = -0.05, DZ1 = 0.13;                      // door panel faces (outer flush with the skin)
    const HX = 0.74, HY0 = -1.22, HY1 = 1.4;            // the opening in the skin
    const STOP_Y = [-0.85, -0.3, 0.25, 0.8], STOP_H = 0.12;
    const LIFT = 0.15, INWARD = 0.1, OUT = -0.32, SWING = 1.45;
    const PIVOT_X = -0.72;

    // the door's pose along its opening path: p 0 closed .. 1 moved in .. 2 lifted .. 3 out .. 4 swung open
    const doorPose = (p) => ({
      dz: p <= 1 ? INWARD * p : p <= 2 ? INWARD : p <= 3 ? lerp(INWARD, OUT, p - 2) : OUT,
      dy: p <= 1 ? 0 : p <= 2 ? LIFT * (p - 1) : LIFT,
      th: p <= 3 ? 0 : SWING * (p - 3),
    });
    const E = (t, a, b, e = 'inOut') => ramp(t, a, b, e);
    // the real door: closed, except in the twist (on the ground it opens) and the loop (it closes again)
    const realP = (t) => {
      if (t < tOpens) return 0;
      if (t < T.loop + 0.15) {
        return E(t, tOpens, tOpens + 0.28) + E(t, tOpens + 0.3, tOpens + 0.52) + E(t, tOpens + 0.54, tOpens + 0.78) + E(t, tOpens + 0.8, tOpens + 1.2);
      }
      const b = T.loop + 0.15;
      return 4 - (E(t, b, b + 0.5) + E(t, b + 0.52, b + 0.78) + E(t, b + 0.8, b + 1.0) + E(t, b + 1.02, b + 1.24));
    };
    // the ghost door that shows the path while the voice explains it (the real one stays shut)
    const ghostP = (t) => E(t, tInward, tInward + 0.45) + E(t, tOff, tOff + 0.45) + E(t, tSwing - 0.15, tSwing + 0.25) + E(t, tSwing + 0.27, cue('open.end') + 0.25);
    const ghostA = (t) => (t < T.open + 0.2 ? 0 : ramp(t, T.open + 0.2, T.open + 0.5) * (1 - ramp(t, T.payoff + 0.05, T.payoff + 0.4)));
    // cabin pressure on the door (0 on the ground .. 1 at cruise)
    const pressure = (t) => {
      if (t < tMatchP) return 1;
      if (t < T.loop) return 1 - ramp(t, tMatchP, tMatchP + 0.5);
      return ramp(t, T.end - 0.7, T.end);
    };

    // ------------------------------------------------------------------ materials
    const SKIN = '#a9b1bd';
    const M = {
      skin: mat.metal(SKIN, 0.36),
      frame: mat.metal('#7d8593', 0.4, { transparent: true }),
      frameGlass: mat.ghost(C.ghost, 0.03, 0.45),
      lining: mat.plastic('#d9d5cb', 0.6, { transparent: true }),
      liningGlass: mat.ghost(C.ghost, 0.025, 0.4),
      doorSkin: mat.metal('#b6bdc8', 0.34),
      doorLining: mat.plastic('#e4e0d6', 0.55),
      dark: mat.plastic('#3b4250', 0.5),
      window: mat.glass('#9fc6ff', 0.35),
      seal: mat.rubber('#232833'),
    };
    const signalMat = (color, metal = 0) => { const m = mat.signal(color, 0.12); if (metal) { m.metalness = metal; m.roughness = 0.32; } return m; };
    const doorStopMat = signalMat(C.cold, 0.3);
    const frameStopMat = signalMat(C.hot, 0.3);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const boxAt = (x0, y0, z0, x1, y1, z1, m, r = 0.01) => { const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, r); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
    // a slab with a rectangular hole, in the XY plane, from z0 to z1
    const holedSlab = (o, h, z0, z1, m) => {
      const s = P.extrude(rect(...o), z1 - z0, m, { holes: [rect(h[0], h[1], h[2], h[3]).reverse()], bevel: 0, center: false });
      s.position.z = z0; return s;
    };
    const glowRing = (r, tube) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64), m); o.renderOrder = 14; return { o, m }; };

    // ================================================================== DOOR SET
    const doorSet = new THREE.Group(); scene.add(doorSet);
    // fuselage skin with the opening
    doorSet.add(holedSlab([-1.55, -1.8, 1.55, 1.95], [-HX, HY0, HX, HY1], SKIN_Z0, 0.0, M.skin));
    // the frame round the opening: jambs, header, sill (turn to glass with the lining)
    const frameParts = [
      [-0.92, HY0 - 0.14, -HX, HY1 + 0.16], [HX, HY0 - 0.14, 0.92, HY1 + 0.16],
      [-0.92, HY1, 0.92, HY1 + 0.16], [-0.92, HY0 - 0.14, 0.92, HY0],
    ];
    const frameSolid = new THREE.Group(), frameGhost = new THREE.Group();
    doorSet.add(frameSolid, frameGhost);
    for (const [x0, y0, x1, y1] of frameParts) {
      frameSolid.add(boxAt(x0, y0, SKIN_Z0, x1, y1, 0.24, M.frame, 0.008));
      frameGhost.add(noShadow(boxAt(x0, y0, SKIN_Z0, x1, y1, 0.24, M.frameGlass, 0.008)));
    }
    // the cabin lining round the door
    const lining = holedSlab([-1.55, -1.8, 1.55, 1.95], [-0.92, HY0 - 0.14, 0.92, HY1 + 0.16], 0.24, 0.3, M.lining);
    doorSet.add(lining);
    { const g = noShadow(holedSlab([-1.55, -1.8, 1.55, 1.95], [-0.92, HY0 - 0.14, 0.92, HY1 + 0.16], 0.24, 0.3, M.liningGlass)); doorSet.add(g); }
    // frame stops (orange) on both jambs, at the outboard side
    const frameStops = new THREE.Group(); doorSet.add(frameStops);
    for (const s of [-1, 1]) for (const y of STOP_Y) {
      const b = boxAt(0, y - STOP_H / 2, -0.04, 0.16, y + STOP_H / 2, 0.04, frameStopMat, 0.012);
      b.position.x = s * (HX - 0.07); frameStops.add(b);
    }

    // the door (built twice: the real one, and a ghost that shows the opening path)
    function makeDoor(ghost) {
      const pivot = new THREE.Group();
      const body = new THREE.Group(); body.position.x = -PIVOT_X; pivot.add(body);
      const gm = ghost ? mat.ghost(C.accent, 0.05, 0.75) : null;
      const m = (real) => (ghost ? gm : real);
      body.add(boxAt(-DX, DY0, DZ0, DX, DY1, DZ1, m(M.doorSkin), 0.03));
      if (!ghost) {
        body.add(boxAt(-DX + 0.08, DY0 + 0.1, DZ1 - 0.01, DX - 0.08, DY1 - 0.1, DZ1 + 0.02, M.doorLining, 0.02));
        const win = P.extrude(P.roundRect(-0.17, 0.35, 0.17, 0.78, 0.15), 0.02, M.window, { bevel: 0, center: false });
        win.position.z = DZ1 + 0.02; body.add(win);
        const winFrame = P.extrude(P.roundRect(-0.2, 0.32, 0.2, 0.81, 0.17), 0.015, M.dark, { holes: [P.roundRect(-0.17, 0.35, 0.17, 0.78, 0.15).reverse()], bevel: 0, center: false });
        winFrame.position.z = DZ1 + 0.02; body.add(winFrame);
        // the handle: a lever on a round boss
        const boss = P.cylinder(0.06, 0.04, M.dark); boss.rotation.x = Math.PI / 2; boss.position.set(0.12, -0.05, DZ1 + 0.04); body.add(boss);
        body.add(boxAt(0.1, -0.08, DZ1 + 0.05, 0.46, -0.02, DZ1 + 0.1, M.dark, 0.02));
        // the seal round the door's inner edge
        for (const [x0, y0, x1, y1] of [[-DX, DY1 - 0.03, DX, DY1], [-DX, DY0, DX, DY0 + 0.03]]) body.add(boxAt(x0, y0, DZ0 - 0.005, x1, y1, DZ0 + 0.03, M.seal, 0.005));
      }
      for (const s of [-1, 1]) for (const y of STOP_Y) {
        const b = boxAt(-0.07, y - STOP_H / 2, 0.04, 0.07, y + STOP_H / 2, 0.12, ghost ? gm : doorStopMat, 0.012);
        b.position.x = s * (DX + 0.05); body.add(b);
      }
      let rimMat = null;
      if (!ghost) {
        rimMat = mat.ghost(C.accent, 0, 0);
        const r = noShadow(boxAt(-DX - 0.015, DY0 - 0.015, DZ0 - 0.015, DX + 0.015, DY1 + 0.015, DZ1 + 0.03, rimMat, 0.03)); r.renderOrder = 11; body.add(r);
      } else noShadow(pivot);
      pivot.userData = { gm, rimMat };
      return pivot;
    }
    const door = makeDoor(false); doorSet.add(door);
    const ghostDoor = makeDoor(true); ghostDoor.traverse((o) => { o.renderOrder = 12; }); doorSet.add(ghostDoor);
    const placeDoor = (d, p) => { const q = doorPose(p); d.position.set(PIVOT_X, q.dy, q.dz); d.rotation.set(0, q.th, 0); };

    // annotations: the pull arrow on the handle, the pressure arrows on the door, the blocked ring at the handle,
    // the path arrow for the ghost
    const pullMat = mat.emissive(C.accent, 2.0); pullMat.transparent = true; pullMat.depthTest = false;
    const pullArrow = P.arrow(pullMat, { shaft: 0.026, head: 0.075, headLength: 0.15 }); pullArrow.renderOrder = 15; doorSet.add(pullArrow);
    const HANDLE = V3(0.36, -0.05, DZ1 + 0.1);
    const blockRing = glowRing(0.16, 0.02); blockRing.o.position.copy(HANDLE).add(V3(-0.06, 0, 0.04)); doorSet.add(blockRing.o);
    const airMat = mat.emissive(C.air, 2.0); airMat.transparent = true; airMat.depthTest = false;
    const pArrows = [];
    for (const x of [-0.3, 0.3]) for (const y of [-0.75, 0.0, 0.75]) {
      if (x > 0 && y === 0.0) continue;                // the handle is there
      const a = P.arrow(airMat, { shaft: 0.022, head: 0.065, headLength: 0.14 }); a.renderOrder = 13; doorSet.add(a);
      pArrows.push({ a, x, y });
    }
    const sealMat = mat.glow();
    const sealRing = new THREE.Group(); doorSet.add(sealRing);
    for (const [x0, y0, x1, y1] of [[-HX, HY0, HX, HY0 + 0.025], [-HX, DY1 + 0.01, HX, DY1 + 0.035], [-HX, HY0, -HX + 0.025, DY1 + 0.035], [HX - 0.025, HY0, HX, DY1 + 0.035]]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, 0.01), sealMat); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, 0.05); b.renderOrder = 14; sealRing.add(b);
    }

    // ================================================================== SECTION SET (cabin above, outside below)
    const sec = new THREE.Group(); scene.add(sec);
    const S = 2;                                       // section scale: x = 2 x door-set x, y = 2 x door-set z
    const SD = 0.75;                                   // depth of the solid back half (the door's height, cut)
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const SM = {
      skin: mat.metal(SKIN, 0.36), skinCut: mat.cut('#cfd5dd'),
      frame: mat.metal('#7d8593', 0.4), frameCut: mat.cut('#b3b9c3'),
      lining: mat.plastic('#d9d5cb', 0.6), liningCut: mat.cut('#efebe2'),
      door: mat.metal('#b6bdc8', 0.34), doorCut: mat.cut('#d6dbe2'),
      glass: mat.ghost(C.ghost, 0.03, 0.42),
    };
    const slab = (x0, y0, x1, y1, d, mSide, mCut) => { const m = P.extrude(rect(x0, y0, x1, y1), d, [mCut, mSide], { bevel: 0, center: false }); m.position.z = -d; return m; };
    const ghostSlab = (x0, y0, x1, y1, d) => { const g = noShadow(boxAt(x0, y0, 0, x1, y1, d, SM.glass, 0.005)); return g; };
    const sy = (z) => S * z;
    for (const s of [-1, 1]) {
      const mir = (a, b) => (s > 0 ? [a, b] : [-b, -a]);
      // skin, jamb, lining (fixed structure)
      for (const [xa, xb, y0, y1, ms, mc] of [
        [S * HX + 0.16, 3.4, sy(SKIN_Z0), 0, SM.skin, SM.skinCut],
        [S * HX, S * 0.92, sy(SKIN_Z0), sy(0.24), SM.frame, SM.frameCut],
        [S * 0.92, 3.4, sy(0.24), sy(0.3), SM.lining, SM.liningCut],
      ]) {
        const [x0, x1] = mir(xa, xb);
        sec.add(slab(x0, y0, x1, y1, SD, ms, mc));
        sec.add(ghostSlab(x0, y0, x1, y1, SD));
      }
      { const [x0, x1] = mir(S * HX, S * HX + 0.16); sec.add(slab(x0, sy(SKIN_Z0), x1, 0, SD, SM.skin, SM.skinCut)); sec.add(ghostSlab(x0, sy(SKIN_Z0), x1, 0, SD)); }
      // the frame stop (orange), whole
      { const [x0, x1] = mir(S * (HX - 0.07), S * (HX + 0.09)); sec.add(boxAt(x0, sy(-0.04), -S * STOP_H / 2, x1, sy(0.04), S * STOP_H / 2, frameStopMat, 0.02)); }
    }
    // the door section (moves as one group; its materials are not clipped)
    const secDoor = new THREE.Group(); sec.add(secDoor);
    secDoor.add(slab(-S * DX, sy(DZ0), S * DX, sy(DZ1), SD, SM.door, SM.doorCut));
    secDoor.add(slab(-S * DX + 0.16, sy(DZ1) - 0.02, S * DX - 0.16, sy(DZ1) + 0.04, SD, SM.lining, SM.liningCut));
    secDoor.add(ghostSlab(-S * DX, sy(DZ0), S * DX, sy(DZ1) + 0.04, SD));
    for (const s of [-1, 1]) {
      const x0 = s > 0 ? S * (DX - 0.02) : -S * (DX + 0.12), x1 = s > 0 ? S * (DX + 0.12) : -S * (DX - 0.02);
      secDoor.add(boxAt(x0, sy(0.04), -S * STOP_H / 2, x1, sy(0.12), S * STOP_H / 2, doorStopMat, 0.02));
    }
    // the jam markers where the stops meet (red ring, white core)
    const jamRings = [-1, 1].map((s) => { const r = glowRing(0.2, 0.026); r.o.position.set(s * S * (HX + 0.0), sy(0.04), 0.16); sec.add(r.o); return r; });
    const jamCores = [-1, 1].map((s) => { const r = glowRing(0.2, 0.009); r.o.position.set(s * S * (HX + 0.0), sy(0.04), 0.17); r.o.renderOrder = 15; sec.add(r.o); return r; });
    // air: dense in the cabin above, thinning outside below (deterministic jitter)
    const NAIR = 70;
    const airDotMat = mat.emissive(C.air, 1.9); airDotMat.transparent = true;
    const mkAir = (yLo, yHi, seed) => {
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), airDotMat, NAIR); inst.frustumCulled = false; inst.renderOrder = 8; sec.add(inst);
      const base = [];
      for (let i = 0; i < NAIR; i++) base.push({ p: V3(lerp(-2.0, 2.0, rand(seed + i * 7)), lerp(yLo, yHi, rand(seed + i * 7 + 1)), lerp(-0.6, 0.6, rand(seed + i * 7 + 2))), ph: rand(seed + i * 7 + 3) * 6.28, k: rand(seed + i * 7 + 4) });
      return { inst, base };
    };
    const cabinAir = mkAir(0.95, 2.1, 11), outAir = mkAir(-1.9, -0.45, 503);
    const dO = new THREE.Object3D();
    const setAir = (a, t, density, scale) => {
      a.base.forEach((b, i) => {
        const on = b.k < density;
        dO.position.set(b.p.x + 0.05 * Math.sin(t * 1.7 + b.ph), b.p.y + 0.05 * Math.sin(t * 1.3 + b.ph * 1.7), b.p.z);
        dO.scale.setScalar(on ? scale * Math.min(1, (density - b.k) / 0.08) : 1e-4);
        dO.updateMatrix(); a.inst.setMatrixAt(i, dO.matrix);
      });
      a.inst.instanceMatrix.needsUpdate = true;
    };
    // the push on the door (air-coloured arrows, cabin to outside)
    const secArrowMat = mat.emissive(C.air, 2.0); secArrowMat.transparent = true; secArrowMat.depthTest = false;
    const secArrows = [-0.84, -0.42, 0, 0.42, 0.84].map((x) => { const a = P.arrow(secArrowMat, { shaft: 0.03, head: 0.09, headLength: 0.18 }); a.renderOrder = 13; sec.add(a); return { a, x }; });
    // the "few cars": ghost cars stacked on the door
    const carMat = mat.ghost('#cfe2ff', 0.07, 0.85);
    const carProfile = [[-0.5, 0.05], [0.5, 0.05], [0.52, 0.2], [0.44, 0.25], [0.2, 0.27], [0.08, 0.41], [-0.22, 0.41], [-0.36, 0.27], [-0.52, 0.24]];
    const cars = [0, 1, 2].map((i) => {
      const g = new THREE.Group(); sec.add(g);
      const body = noShadow(P.extrude(carProfile, 0.42, carMat, { bevel: 0.015 })); g.add(body);
      for (const x of [-0.3, 0.3]) { const w = noShadow(P.cylinder(0.085, 0.44, carMat, { segments: 28 })); w.rotation.x = Math.PI / 2; w.position.set(x, 0.085, 0); g.add(w); }
      g.scale.setScalar(1.45); g.renderOrder = 12; g.traverse((o) => { o.renderOrder = 12; });
      g.userData.flip = i === 1 ? -1 : 1;
      return g;
    });
    const CAR_H = 0.41 * 1.45 + 0.01;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT HOLDS'], ['IT ', ['SHUT', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:however') + 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Plug door', anchor: () => V3(-0.3, 0.95, DZ1 + 0.02), at: [300, 470], from: tPlug, to: T.stops - 0.15 });
    overlay.label({ text: 'Door stops', color: C.cold, anchor: () => V3(DX + 0.05, 0.25, 0.12), at: [330, 520], from: tSteel, to: T.climb - 0.12 });
    overlay.label({ text: 'Frame stops', color: C.hot, anchor: () => V3(HX - 0.02, -0.3, 0.0), at: [610, 1110], from: tMatch, to: T.climb - 0.12 });
    overlay.label({ text: 'Cabin air', color: C.air, anchor: () => V3(-1.1, 1.45, 0.3), at: [330, 470], from: tCabin, to: T.push + 0.3 });

    // ------------------------------------------------------------------ camera
    const D0 = { center: [0.0, 0.05, 0], width: 3.7, az: 28, el: 8 };
    const shots = [
      [0, D0],
      [tPull + 0.3, { center: [0.08, 0.02, 0], width: 3.35, az: 22, el: 7 }, 'inOut'],
      [T.part + 0.3, { center: [0.05, 0.05, 0], width: 3.3, az: 26, el: 7 }, 'linear'],
      [tInside + 0.3, { center: [0.0, 0.1, 0], width: 3.4, az: 52, el: 10 }, 'inOut'],
      [T.stops - 0.15, { center: [0.1, 0.15, 0], width: 3.2, az: 46, el: 10 }, 'linear'],
      [tEdges + 0.2, { center: [0.92, 0.3, 0.05], width: 1.85, az: 40, el: 12 }, 'inOut'],
      [tFrame + 0.1, { center: [0.9, 0.25, 0.05], width: 1.8, az: 58, el: 14 }, 'inOut'],
      ...whipOut(T.climb, { center: [0.9, 0.25, 0.05], width: 1.8, az: 60, el: 14 }, 40),
      ...whipIn(T.climb, { center: [0.2, 0.3, 0], width: 3.7, az: -14, el: 22 }, -45),
      [tPress + 0.3, { center: [0.2, 0.25, 0], width: 3.6, az: -8, el: 20 }, 'inOut'],
      [tThins + 0.3, { center: [0.3, 0.0, 0], width: 3.7, az: -3, el: 18 }, 'inOut'],
      [tOutward + 0.2, { center: [0.6, 0.25, 0], width: 3.4, az: 4, el: 14 }, 'inOut'],
      [tJam + 0.4, { center: [1.2, 0.15, 0], width: 2.3, az: 8, el: 14 }, 'inOut'],
      [T.tons + 0.2, { center: [1.0, 0.25, 0], width: 2.5, az: 6, el: 14 }, 'linear'],
      [tSeveral + 0.3, { center: [0.2, 0.55, 0], width: 3.6, az: -4, el: 12 }, 'inOut'],
      [T.open - 0.2, { center: [0.0, 0.75, 0], width: 3.9, az: -8, el: 12 }, 'inOut'],
      ...whipOut(T.open, { center: [0.0, 0.75, 0], width: 3.9, az: -9, el: 12 }, -40),
      ...whipIn(T.open, { center: [-0.1, 0.1, 0], width: 3.9, az: 30, el: 9 }, 45),
      [tInward - 0.25, { center: [0.55, 0.2, 0.05], width: 2.2, az: 62, el: 12 }, 'inOut'],
      [tOff + 0.5, { center: [0.6, 0.3, 0.05], width: 2.1, az: 66, el: 12 }, 'inOut'],
      [tSwing + 0.5, { center: [-0.2, 0.1, 0], width: 3.9, az: 40, el: 9 }, 'inOut'],
      [T.payoff + 0.1, { center: [0.15, 0.0, 0], width: 2.7, az: 24, el: 7 }, 'inOut'],
      [T.twist - 0.1, { center: [0.12, 0.0, 0], width: 2.65, az: 22, el: 7 }, 'linear'],
      [tMatchP + 0.4, { center: [-0.1, 0.05, 0], width: 3.6, az: 34, el: 8 }, 'inOut'],
      [tOpens + 1.2, { center: [-0.25, 0.05, 0], width: 3.9, az: 42, el: 9 }, 'inOut'],
      [T.loop + 0.2, { center: [-0.2, 0.05, 0], width: 3.9, az: 40, el: 9 }, 'linear'],
      [T.end, D0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.0), RED = col(C.stop).multiplyScalar(2.0), WHITE = col('#ffffff').multiplyScalar(1.4);
    const AIRC = col(C.air), ACC = col(C.accent), GOC = col(C.go);

    function update(t) {
      const set = setAt(t);
      doorSet.visible = set === 'door'; sec.visible = set === 'section';
      stage.floor.position.y = set === 'door' ? -2.05 : -2.3;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tJam + 0.12, 0.04, 0.35) + shake(t, tPullP + 0.25, 0.03, 0.3) + tCars.reduce((a, tc) => a + shake(t, tc + 0.22, 0.025, 0.25), 0);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.6, [3.4, 7.5, 7]);

      const pr = pressure(t);
      if (set === 'door') {
        // the glass move: the frame and the lining turn to glass, solid again for the loop
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        setOpacity(M.lining, solid); lining.visible = solid > 0.004;
        setOpacity(M.frame, solid); frameSolid.visible = solid > 0.004;

        // the real door, and its strain against the pull
        const p = realP(t);
        placeDoor(door, p);
        const strainH = t < tPull + 0.6 ? 1 : 0;
        const strainP = t >= T.payoff && t < T.twist ? ramp(t, tPullP - 0.1, tPullP + 0.1) * (1 - ramp(t, T.payoff + 1.5, T.twist)) : 0;
        const strain = Math.max(strainH, strainP);
        door.position.z += 0.006 * strain * Math.sin(t * 47) * (p < 0.01 ? 1 : 0);
        // the ghost path
        const ga = ghostA(t);
        ghostDoor.visible = ga > 0.01;
        if (ga > 0.01) { placeDoor(ghostDoor, ghostP(t)); const gm = ghostDoor.userData.gm; gm.uniforms.uOpacity.value = 0.16 * ga; gm.uniforms.uRim.value = 1.0 * ga; }
        const dim = 1 - 0.72 * ga;
        for (const m of [M.doorSkin, M.doorLining, M.dark, M.seal]) setOpacity(m, dim);
        setOpacity(doorStopMat, dim);

        // highlights
        const rimM = door.userData.rimMat;
        const plugA = pulse(t, tPlug + 0.3, 0.6) + 0.6 * pulse(t, tCork + 0.1, 0.35);
        const goA = t >= tMatchP && t < T.loop + 0.2 ? ramp(t, tMatchP, tMatchP + 0.3) * (1 - ramp(t, T.loop - 0.2, T.loop + 0.2)) : 0;
        rimM.uniforms.uColor.value.copy(goA > 0.01 ? GOC : ACC);
        rimM.uniforms.uRim.value = 0.9 * Math.max(plugA, goA * 0.8); rimM.uniforms.uOpacity.value = 0.05 * Math.max(plugA, goA * 0.6);
        // "like a cork": the door seats outward into its frame
        if (t >= tCork - 0.1 && t < tCork + 0.5) door.position.z -= 0.025 * Math.sin(Math.PI * ramp(t, tCork - 0.1, tCork + 0.4, 'linear'));
        doorStopMat.emissiveIntensity = 0.12 + 0.9 * pulse(t, tSteel + 0.3, 0.6) + 0.5 * pulse(t, tEdges + 0.2, 0.4);
        frameStopMat.emissiveIntensity = 0.12 + 0.9 * pulse(t, tMatch + 0.3, 0.6) + 0.5 * pulse(t, tFrame + 0.2, 0.4);

        // the pull: yellow while you try, red when it will not move
        const pullOn = (t < T.part ? 1 - ramp(t, T.part - 0.3, T.part) : 0) + (t >= T.payoff && t < T.twist ? ramp(t, tArm, tArm + 0.2) * (1 - ramp(t, T.twist - 0.3, T.twist)) : 0) + (t > T.end - 0.45 ? ramp(t, T.end - 0.45, T.end - 0.05) : 0);
        const blocked = (t >= tPull && t < T.part) || (t >= tPullP && t < T.twist);
        pullMat.color.copy(blocked ? RED : col(C.accent).multiplyScalar(2.0));
        pullMat.opacity = Math.min(1, pullOn);
        const strainLen = 0.5 + 0.06 * Math.sin(t * 9);
        { const h = HANDLE.clone(); h.z += door.position.z - 0.0;
          pullArrow.setFromTo(h, h.clone().add(V3(0.9 * strainLen, 0.04, 0.42 * strainLen)), 1); pullArrow.visible = pullOn > 0.01; }
        const br = blocked ? ramp(t, t < T.part ? tPull : tPullP, (t < T.part ? tPull : tPullP) + 0.15) * (t < T.part ? 1 - ramp(t, T.part - 0.3, T.part) : 1 - ramp(t, T.twist - 0.3, T.twist)) : 0;
        blockRing.o.visible = br > 0.01; blockRing.m.opacity = 0.95 * br; blockRing.m.color.copy(RED);

        // pressure arrows on the door (cabin air pushing it outward)
        const big = 1 + 0.45 * ramp(t, tArm, tArm + 0.4) * (t < T.twist ? 1 : 0);
        const arrA = pr * (t < T.part ? 0.85 : t < T.stops ? 0.5 * (1 - ramp(t, T.stops - 0.3, T.stops)) : t < T.open ? 0 : ramp(t, T.open + 0.2, T.open + 0.6));
        airMat.opacity = Math.min(1, arrA);
        pArrows.forEach(({ a, x, y }, i) => {
          const bob = 0.05 * Math.sin(t * 6 + i * 1.3);
          a.setFromTo([x, y, DZ1 + 0.75 * big + bob + 0.12], [x, y, DZ1 + 0.06 + door.position.z], 1);
          a.scale.setScalar(big); a.visible = arrA > 0.02 && p < 0.02;
        });
        // the seal ring: green when the pressures match
        sealRing.visible = goA > 0.01; sealMat.opacity = 0.9 * goA; sealMat.color.copy(GREEN);
      } else {
        // SECTION: air, push, jam, cars
        setOpacity(doorStopMat, 1);
        const climbU = ramp(t, tOutside, tThins + 0.5);
        setAir(cabinAir, t, 1.0, 1 + 0.35 * pulse(t, tPress + 0.3, 0.6));
        setAir(outAir, t, 1.0 - 0.82 * climbU, 1);
        airDotMat.color.copy(AIRC).multiplyScalar(1.9);
        // the door: a hair inboard until the push seats it on the stops
        const seat = ramp(t, tOutward, tOutward + 0.35, 'inQuad');
        secDoor.position.y = 0.035 * (1 - seat);
        // pressure arrows
        const pa = ramp(t, tPushes - 0.05, tPushes + 0.3) * (1 - 0.6 * ramp(t, tCars[0], tCars[0] + 0.3));
        const fat = 1 + 0.5 * ramp(t, tSeveral, tSeveral + 0.35);
        secArrowMat.opacity = pa;
        secArrows.forEach(({ a, x }, i) => {
          const bob = 0.05 * Math.sin(t * 6 + i * 1.1);
          a.setFromTo([x, 1.2 + bob, 0.25], [x, sy(DZ1) + 0.07 + secDoor.position.y, 0.25], ramp(t, tPushes - 0.05, tPushes + 0.35, 'outCubic'));
          a.scale.set(fat, a.scale.y, fat); a.visible = a.visible && pa > 0.02;
        });
        // the stops jam together
        const ja = ramp(t, tJam, tJam + 0.2) * (1 - ramp(t, T.open - 0.3, T.open));
        jamRings.forEach((r) => { r.o.visible = ja > 0.01; r.m.opacity = 0.95 * ja; r.m.color.copy(RED).multiplyScalar(1 + 0.4 * pulse(t, tJam + 0.15, 0.35)); });
        jamCores.forEach((r) => { r.o.visible = ja > 0.01; r.m.opacity = 0.9 * ja; r.m.color.copy(WHITE); });
        doorStopMat.emissiveIntensity = 0.12 + 0.6 * pulse(t, tJam + 0.2, 0.5);
        frameStopMat.emissiveIntensity = 0.12 + 0.6 * pulse(t, tJam + 0.2, 0.5);
        // the cars drop onto the door, one on another
        cars.forEach((g, i) => {
          const t0 = tCars[i];
          const u = ramp(t, t0 - 0.05, t0 + 0.22, 'inQuad');
          const fade = 1 - ramp(t, T.open - 0.35, T.open);
          const on = t >= t0 - 0.05 && fade > 0.01;
          g.visible = on;
          const yBase = sy(DZ1) + 0.04 + i * CAR_H + 0.01;
          g.position.set(0.12 * (i - 1) * g.userData.flip, yBase + 0.9 * (1 - u), 0);
          g.scale.set(1.45 * g.userData.flip, 1.45, 1.45);
          carMat.uniforms.uOpacity.value = 0.07 * fade; carMat.uniforms.uRim.value = 0.85 * fade;
        });
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    [0.15, 0.7, 1.3].forEach((d, i) => SND(d, 'tick', -16 - i, { pitch: 0.7 }));         // the handle straining
    SND(tPull + 0.15, 'buzz', -14);
    SND(tPlug + 0.15, 'pop', -12);
    SND(tInside + 0.2, 'slide', -17, { dur: 0.6 });
    SND(tCork + 0.25, 'click', -11, { pitch: 0.8 });
    SND(tSteel + 0.15, 'pop', -12, { pitch: 1.1 });
    [0, 1, 2, 3].forEach((i) => SND(tEdges + 0.1 + 0.1 * i, 'tick', -15, { pitch: 1.0 + 0.15 * i }));
    SND(tMatch + 0.15, 'pop', -12, { pitch: 0.9 });
    cutWhoosh(T.climb);
    SND(tCabin + 0.1, 'pop', -13, { pitch: 1.2 });
    SND(tOutside + 0.1, 'whoosh', -17, { dur: 1.0 });
    SND(tPushes + 0.05, 'whoosh', -15, { dur: 0.5 });
    SND(tOutward + 0.3, 'slide', -15, { dur: 0.3 });
    SND(cue('push:jamming') + 0.25, 'thunk', -9, { pitch: 0.9 });
    SND(cue('push.end') + 0.05, 'buzz', -16);
    SND(tSeveral + 0.15, 'whoosh', -16, { dur: 0.5 });
    tCars.forEach((tc, i) => SND(tc + 0.2, 'clunk', -11 - i, { pitch: 0.8 + 0.1 * i }));
    cutWhoosh(T.open);
    SND(tInward + 0.1, 'slide', -14, { dur: 0.4 });
    SND(tOff + 0.1, 'slide', -14, { dur: 0.4 });
    SND(tOff + 0.5, 'tick', -12, { pitch: 1.4 });
    SND(tSwing, 'whoosh', -14, { dur: 0.6 });
    SND(tPullP + 0.2, 'buzz', -12);
    SND(tPullP + 0.27, 'thunk', -11, { pitch: 0.8 });
    SND(tMatchP + 0.25, 'ding', -11);
    SND(tOpens + 0.05, 'slide', -14, { dur: 0.5 });
    SND(tOpens + 0.8, 'whoosh', -14, { dur: 0.5 });
    SND(T.loop + 0.2, 'whoosh', -15, { dur: 0.5 });
    SND(T.loop + 0.75, 'slide', -15, { dur: 0.45 });
    SND(T.loop + 1.4, 'clunk', -12, { pitch: 0.9 });
    SND(T.end - 0.35, 'tick', -16, { pitch: 0.7 });

    return { update, sounds };
  },
};
