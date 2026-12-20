// Episode 025 — a polarized two-prong plug: one blade is wider, the socket has one wide slot, so the plug fits only one
// way. The wide blade always meets the safe (neutral) wire, so the dangerous (hot) wire goes through the lamp's switch
// and only to the little contact at the very bottom of the bulb; the threaded metal rim you can touch is on the safe wire.
// Two sets in one world, joined by whip-pans:
//   plug — a wall socket (faceplate in the plane z = 0, facing +z) with its contacts and the two house wires behind
//          it, and the plug in front (blades along -z). The fat (blue) blade is at x = -0.35, the narrow (orange) at +0.35.
//   lamp — at x = LX: the lamp's switch (sectioned box) on the orange wire, and the bulb holder (sectioned lathe) with
//          the bulb screwed in: orange wire to the centre contact under the bulb, blue wire to the threaded metal rim.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, wires: cue('wires') - 0.08, lands: cue('lands') - 0.08, sw: cue('switch') - 0.08,
      bottom: cue('bottom') - 0.08, rim: cue('rim') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const w = (c) => cue(c) - 0.05;
    const tFatH = w('hook:fat'), tGuard = w('hook:guarding'), tFingers = w('hook:fingers'), tPurpose = w('hook:purpose');
    const tSo = w('part:so'), tSocket = w('part:socket'), tWide = w('part:wide'), tSlot = w('part:slot'), tFits = w('part:fits'), tOnly = w('part:only'), tWay = w('part:way');
    const tDanger = w('wires:danger'), tOther = w('wires:other'), tSafe = w('wires:safe');
    const tFatL = w('lands:fat'), tLandsW = w('lands:lands'), tSafeW = w('lands:safe');
    const tPass = w('switch:pass'), tSwitchW = w('switch:switch'), tFirst = w('switch:first');
    const tTouches = w('bottom:touches'), tBottomW = w('bottom:bottom'), tBulbB = w('bottom:bulb');
    const tMetal = w('rim:metal'), tRimW = w('rim:rim'), tTouch = w('rim:touch'), tSafeR = w('rim:safe');
    const tClick = w('payoff:click'), tOff = w('payoff:off'), tWhole = w('payoff:whole'), tDead = w('payoff:dead');
    const tOld = w('twist:old'), tFlipped = w('twist:flipped'), tPutting = w('twist:putting'), tDangerT = w('twist:danger'), tRimT = w('twist:rim');
    const tGoes = w('loop:goes'), tWayL = w('loop:way');

    // which set is on stage
    const setAt = (t) => {
      if (t < T.sw) return 'plug';
      if (t < T.twist) return 'lamp';
      if (t < tPutting) return 'plug';
      if (t < T.loop) return 'lamp';
      return 'plug';
    };
    const oldPlugOn = (t) => t >= T.twist && t < tPutting;

    // ------------------------------------------------------------------ geometry (scene units)
    const SY = 0.15;                                   // the slots' and blades' centre height
    const BX = 0.35;                                   // blades at x = -BX (fat) and +BX (narrow)
    const FATH = 0.46, NARH = 0.32, BT = 0.06;         // blade heights (y) and thickness (x)
    const BL = 0.8;                                    // blade length (z)
    const SLW = 0.1, WIDE = FATH + 0.05, NARROW = NARH + 0.05; // slot width (x) and heights (y)
    const FPX = 0.95, FPY = 1.2, FPZ = 0.12;           // faceplate half-width, half-height, thickness
    const TIP_IN = -0.68, TIP_OUT = 0.5, TIP_STOP = 0.02, TIP_START = 0.42, TIP_FAR = 1.9;
    const LX = 9;                                      // the lamp set's x offset

    // ------------------------------------------------------------------ plug motion: depth of the blade tips and the flip
    // returns { z: tip z, flip: 0..1 (0 = fat blade left = right way round; 1 = turned half a turn) }
    function plugState(t) {
      if (t < T.part) return { z: lerp(TIP_START, TIP_IN, ramp(t, 0, tGuard + 0.15, 'inOut')), flip: 0 };
      if (t < tSo - 0.3) {
        // out, then turned upside down
        const z = lerp(TIP_IN, TIP_OUT, ramp(t, T.part + 0.05, tSocket + 0.35, 'inOut'));
        return { z, flip: ramp(t, tSocket + 0.2, tWide + 0.15, 'inOut') };
      }
      if (t < tOnly + 0.15) {
        // pushed in the wrong way round: the fat blade hits the narrow slot's face and stops on "fits"
        const u = ramp(t, tSo - 0.3, tFits + 0.05, 'inCubic');
        const back = 0.08 * pulse(t, tFits + 0.12, 0.3);
        return { z: lerp(TIP_OUT, TIP_STOP, u) + back, flip: 1 };
      }
      if (t < T.wires) {
        // back out a little, turned the right way, and in by "way"
        const z1 = lerp(TIP_STOP, 0.3, ramp(t, tOnly + 0.15, tOnly + 0.35, 'outCubic'));
        const z = lerp(z1, TIP_IN, ramp(t, tOnly + 0.45, tWay + 0.25, 'inOut'));
        return { z, flip: 1 - ramp(t, tOnly + 0.15, tOnly + 0.55, 'inOut') };
      }
      if (t < T.loop) return { z: TIP_IN, flip: 0 };
      return { z: lerp(TIP_FAR, TIP_START, ramp(t, T.loop + 0.1, T.end, 'outCubic')), flip: 0 };
    }
    const seatedHook = (t) => plugState(t).z <= TIP_IN + 0.01;
    // the old plug of the twist: comes in turned over (any way fits), seated on "flipped"
    const oldState = (t) => ({
      z: lerp(1.3, TIP_IN, ramp(t, T.twist + 0.1, tFlipped + 0.15, 'inOut')),
      flip: ramp(t, T.twist + 0.05, tFlipped - 0.15, 'inOut'),
    });

    // the switch: 1 = on (closed), 0 = off (open)
    const switchOn = (t) => (t < tClick ? 1 : 1 - ramp(t, tClick + 0.02, tClick + 0.16, 'outCubic'));

    // ------------------------------------------------------------------ materials
    const IVORY = '#d9d4c7', IVORY_CUT = '#ece8de';
    const HOLDER = '#3a404b', HOLDER_CUT = '#59606c';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9), WHITE = col('#ffffff').multiplyScalar(1.3);
    const BLUE = glowCol(C.cold, 2.0);
    const M = {
      plate: mat.plastic(IVORY, 0.55, { transparent: true, clearcoat: 0.1 }),
      body: mat.plastic(IVORY, 0.6, { transparent: true }),
      brass: mat.brass(), steel: mat.steel(),
      fat: mat.brass(), narrow: mat.brass(), oldBlade: mat.metal('#c9ccd2', 0.3),
      plugBody: mat.plastic('#2b313b', 0.55, { clearcoat: 0.2, transparent: true }), oldBody: mat.plastic('#6b5a4a', 0.6, { clearcoat: 0.1, transparent: true }),
      cord: mat.plastic('#262b34', 0.6),
      hotWire: mat.plastic(C.hot, 0.5), safeWire: mat.plastic(C.cold, 0.5),
      holder: mat.plastic(HOLDER, 0.55), holderCut: mat.cut(HOLDER_CUT),
      shell: mat.metal('#d8dbe0', 0.3), shellCut: mat.cut('#e9ebee'),
      base: mat.metal('#c3c7ce', 0.32), baseCut: mat.cut('#dfe2e6'),
      tip: mat.brass(), contact: mat.brass(), insul: mat.plastic('#14171c', 0.5),
      swBox: mat.plastic('#e4e1da', 0.6), swCut: mat.cut('#f1efea'), rocker: mat.plastic('#2b313b', 0.5),
      bulbGlass: mat.glass('#fff3d6', 0.2),
    };
    for (const k of ['fat', 'narrow', 'oldBlade', 'hotWire', 'safeWire', 'shell', 'tip', 'contact', 'brass']) { M[k].emissive = col('#000000'); M[k].emissiveIntensity = 0; }
    M.fat.emissive = col(C.cold); M.narrow.emissive = col(C.hot); M.hotWire.emissive = col(C.hot); M.safeWire.emissive = col(C.cold);
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const plateGhost = mat.ghost(C.ghost, 0.05, 0.6);
    const plugGhost = mat.ghost(C.ghost, 0.04, 0.5);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ================================================================== PLUG SET: the socket
    const plugSet = new THREE.Group(); scene.add(plugSet);
    const slotRect = (x, h) => [[x - SLW / 2, SY - h / 2], [x + SLW / 2, SY - h / 2], [x + SLW / 2, SY + h / 2], [x - SLW / 2, SY + h / 2]];
    const plateOutline = P.roundRect(-FPX, -FPY, FPX, FPY, 0.12);
    const mkPlate = (m) => { const p = P.extrude(plateOutline, FPZ, m, { holes: [slotRect(-BX, WIDE), slotRect(BX, NARROW)], bevel: 0.012, center: false }); p.position.z = -FPZ; return p; };
    const plate = mkPlate(M.plate); plugSet.add(plate);
    const plateG = noShadow(mkPlate(plateGhost)); plugSet.add(plateG);
    // the receptacle body behind the plate
    const mkBody = (m) => { const b = P.box(1.4, 1.5, 0.75, m, 0.06); b.position.set(0, SY, -FPZ - 0.375); return b; };
    const body = mkBody(M.body); plugSet.add(body);
    const bodyG = noShadow(mkBody(ghost)); plugSet.add(bodyG);
    // contacts: two brass leaves per slot, a strap to the side and a terminal screw
    const contacts = [];
    for (const [x, h, side] of [[-BX, FATH, -1], [BX, NARH, 1]]) {
      const g = new THREE.Group(); plugSet.add(g); contacts.push(g);
      for (const s of [-1, 1]) { const leaf = P.box(0.025, h + 0.02, 0.3, M.brass, 0.008); leaf.position.set(x + s * (BT / 2 + 0.014), SY, -FPZ - 0.47); g.add(leaf); }
      const strap = P.box(Math.abs(side * 0.62 - x), 0.1, 0.08, M.brass, 0.02); strap.position.set((x + side * 0.62) / 2, SY - 0.28, -FPZ - 0.5); g.add(strap);
      const drop = P.box(0.04, 0.3, 0.08, M.brass, 0.015); drop.position.set(x + side * 0.03, SY - 0.15, -FPZ - 0.5); g.add(drop);
      const screw = P.axisCylinder(0.07, side > 0 ? 0.6 : -0.74, side > 0 ? 0.74 : -0.6, M.steel); screw.position.set(0, SY - 0.28, -FPZ - 0.5); g.add(screw);
    }
    // the house wires: blue (safe) from the fat blade's side, orange (danger) from the narrow blade's side
    const houseSafePts = [[-0.74, SY - 0.28, -0.62], [-0.9, SY - 0.5, -0.75], [-0.85, -1.0, -0.95], [-0.6, -1.9, -1.1]].reverse();
    const houseHotPts = [[0.74, SY - 0.28, -0.62], [0.9, SY - 0.5, -0.75], [0.85, -1.0, -0.95], [0.6, -1.9, -1.1]].reverse();
    const houseSafe = P.tube(houseSafePts, 0.045, M.safeWire); plugSet.add(houseSafe);
    const houseHot = P.tube(houseHotPts, 0.045, M.hotWire); plugSet.add(houseHot);
    const houseHotFlow = P.flow(houseHot.userData.curve, { count: 14, size: 0.04, color: C.hot, intensity: 2.6 }); plugSet.add(houseHotFlow);

    // slot outlines (annotation), and the "blocked" marker
    const mkOutline = (x, h) => {
      const g = new THREE.Group(); const m = mat.glow(); const th = 0.022;
      for (const [w2, h2, dx, dy] of [[SLW + 2 * th, th, 0, h / 2 + th / 2], [SLW + 2 * th, th, 0, -h / 2 - th / 2], [th, h, SLW / 2 + th / 2, 0], [th, h, -SLW / 2 - th / 2, 0]]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.01), m); b.position.set(x + dx, SY + dy, 0.012); b.renderOrder = 12; g.add(b);
      }
      g.userData.m = m; plugSet.add(g); return g;
    };
    const wideOutline = mkOutline(-BX, WIDE), narrowOutline = mkOutline(BX, NARROW);
    const mkBlock = (wd, ht, parent) => {
      const g = new THREE.Group(); const a = mat.glow(), b = mat.glow();
      const m1 = new THREE.Mesh(new THREE.BoxGeometry(wd, ht, 0.01), a); m1.renderOrder = 14; g.add(m1);
      const m2 = new THREE.Mesh(new THREE.BoxGeometry(wd * 0.75, ht * 0.4, 0.012), b); m2.renderOrder = 15; g.add(m2);
      g.userData.set = (o) => { a.color.copy(RED); a.opacity = o; b.color.copy(WHITE); b.opacity = o; g.visible = o > 0.01; };
      parent.add(g); return g;
    };
    const slotBlock = mkBlock(0.36, 0.07, plugSet); slotBlock.position.set(BX, SY + NARROW / 2 + 0.03, 0.04);

    // ================================================================== PLUG SET: the plug (and the old plug of the twist)
    // the plug: `outer` follows the depth (and holds the cord, which never turns over); `rot` turns for the flip.
    // Its body is drawn in glass after the glass move, so the blades stay visible inside it (STYLE_GUIDE, glass parts).
    function mkPlug(fatM, narM, bodyM, fatH, narH) {
      const outer = new THREE.Group(); plugSet.add(outer);
      const root = new THREE.Group(); outer.add(root);
      const fat = P.box(BT, fatH, BL, fatM, 0.012); fat.position.set(-BX, 0, BL / 2); root.add(fat);
      const nar = P.box(BT, narH, BL, narM, 0.012); nar.position.set(BX, 0, BL / 2); root.add(nar);
      const b = P.box(1.15, 1.15, 0.55, bodyM, 0.16); b.position.set(0, 0, BL + 0.275); root.add(b);
      const bg = noShadow(P.box(1.15, 1.15, 0.55, plugGhost, 0.16)); bg.position.copy(b.position); root.add(bg);
      const strain = P.cylinder(0.16, 0.3, M.cord); strain.rotation.x = Math.PI / 2; strain.position.set(0, 0, BL + 0.68); outer.add(strain);
      outer.userData = { fat, nar, root, body: b };
      return outer;
    }
    const plug = mkPlug(M.fat, M.narrow, M.plugBody, FATH, NARH);
    const oldPlug = mkPlug(M.oldBlade, M.oldBlade, M.oldBody, NARH, NARH);
    // the cord leaves the plug and drops out of frame (follows the plug: a tube rebuilt per position is avoided by
    // keeping the cord a child of the plug, curving down behind it)
    for (const pl of [plug, oldPlug]) {
      const cord = P.tube([[0, 0, BL + 0.8], [0, -0.05, BL + 1.15], [0, -0.7, BL + 1.45], [0, -2.4, BL + 1.6]], 0.11, M.cord);
      pl.add(cord);
    }
    const placePlug = (pl, s) => { pl.position.set(0, SY, s.z); pl.userData.root.rotation.z = Math.PI * s.flip; };

    // ================================================================== LAMP SET
    const lamp = new THREE.Group(); lamp.position.x = LX; scene.add(lamp);
    const backHalf = { phiStart: Math.PI / 2, phiLength: Math.PI };
    const frontHalf = { phiStart: -Math.PI / 2, phiLength: Math.PI };
    // the holder body (insulating), open at the top, with a floor
    const holderProf = [[0.0, -0.08], [0.62, -0.08], [0.62, 1.02], [0.5, 1.02], [0.5, 0.1], [0.0, 0.1]];
    lamp.add(P.latheCut(holderProf, M.holder, M.holderCut, backHalf));
    lamp.add(noShadow(P.latheCut(holderProf, ghost, ghost, frontHalf)));
    // the threaded metal rim (the screw shell): wavy inside, straight outside
    const N = 60, Y0 = 0.3, Y1 = 1.0, PITCH = 0.12;
    const threads = (r0, amp, y0, y1) => { const pts = []; for (let i = 0; i <= N; i++) { const y = lerp(y0, y1, i / N); pts.push([r0 + amp * Math.sin((2 * Math.PI * (y - y0)) / PITCH), y]); } return pts; };
    const shellProf = [...threads(0.43, 0.018, Y0, Y1), [0.48, Y1], [0.48, Y0]];
    const shell = P.latheCut(shellProf, M.shell, M.shellCut, backHalf); lamp.add(shell);
    lamp.add(noShadow(P.latheCut(shellProf, ghost, ghost, frontHalf)));
    // the bulb's base: threaded metal, a black insulating ring, and the little contact at the very bottom
    const baseProf = [[0.0, Y0 + 0.12], ...threads(0.39, 0.018, Y0 + 0.06, Y1 + 0.1).map(([r, y]) => [r, y]), [0.0, Y1 + 0.1]];
    lamp.add(P.latheCut(baseProf, M.base, M.baseCut, backHalf));
    lamp.add(noShadow(P.latheCut(baseProf, ghost, ghost, frontHalf)));
    const insul = P.cylinder(0.24, 0.07, M.insul); insul.position.y = Y0 + 0.09; lamp.add(insul);
    const tip = P.cylinder(0.085, 0.06, M.tip); tip.position.y = Y0 + 0.03; lamp.add(tip);
    // the centre contact: a brass tab on the holder's floor, under the tip
    const contact = P.box(0.34, 0.05, 0.16, M.contact, 0.015); contact.position.set(0.05, 0.125, 0); lamp.add(contact);
    // the glass bulb and its light
    const bulbProf = [];
    for (let i = 0; i <= 40; i++) { const a = -Math.PI / 2 + (i / 40) * Math.PI; bulbProf.push([0.5 * Math.cos(a), 1.62 + 0.5 * Math.sin(a)]); }
    const neck = [[0.38, Y1 + 0.1], [0.32, 1.24]];
    const bulbPts = [...neck, ...bulbProf.filter(([r, y]) => y > 1.26)].map(([r, y]) => new THREE.Vector2(r, y));
    bulbPts.push(new THREE.Vector2(0.0001, 2.12));
    const bulb = new THREE.Mesh(new THREE.LatheGeometry(bulbPts, 64), M.bulbGlass); bulb.castShadow = false; lamp.add(bulb);
    const lightM = mat.emissive('#ffd98a', 1.0); lightM.transparent = true;
    const light = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16), lightM); light.position.y = 1.62; lamp.add(light);
    const filament = P.tube([[-0.14, 1.55, 0], [-0.07, 1.68, 0], [0, 1.59, 0], [0.07, 1.68, 0], [0.14, 1.55, 0]], 0.012, mat.emissive('#ffcf70', 1.6));
    lamp.add(filament);

    // the switch: a box on the orange wire, sectioned through its middle
    const SWX = -1.3, SWY = -0.62;
    const swOuter = [[-0.5, -0.24], [0.5, -0.24], [0.5, 0.24], [-0.5, 0.24]];
    const swHole = [[-0.42, -0.17], [0.42, -0.17], [0.42, 0.17], [-0.42, 0.17]];
    const swBack = P.extrude(swOuter, 0.25, M.swBox, { holes: [swHole], bevel: 0, center: false }); swBack.position.set(SWX, SWY, -0.25); lamp.add(swBack);
    { const lid = P.box(1.0, 0.48, 0.04, M.swBox, 0.01); lid.position.set(SWX, SWY, -0.27); lamp.add(lid); }
    { const cut = P.cutFace([[-0.5, -0.24, 0.5, -0.17], [-0.5, 0.17, 0.5, 0.24], [-0.5, -0.17, -0.42, 0.17], [0.42, -0.17, 0.5, 0.17]], M.swCut, 0.001); cut.position.set(SWX, SWY, 0); lamp.add(cut); }
    { const fr = noShadow(P.extrude(swOuter, 0.25, ghost, { bevel: 0, center: false })); fr.position.set(SWX, SWY, 0); lamp.add(fr); }
    const POSTL = SWX - 0.25, POSTR = SWX + 0.25, POSTY = SWY - 0.04;
    for (const x of [POSTL, POSTR]) { const p = P.box(0.1, 0.12, 0.12, M.contact, 0.02); p.position.set(x, POSTY - 0.06, 0.06); lamp.add(p); }
    const bridgePivot = new THREE.Group(); bridgePivot.position.set(POSTL - 0.03, POSTY + 0.02, 0.06); lamp.add(bridgePivot);
    { const b = P.box(0.6, 0.04, 0.1, M.contact, 0.012); b.position.set(0.3, 0, 0); bridgePivot.add(b); }
    const rocker = new THREE.Group(); rocker.position.set(SWX, SWY + 0.24, 0); lamp.add(rocker);
    { const r = P.box(0.42, 0.1, 0.3, M.rocker, 0.04); r.position.y = 0.04; rocker.add(r); }

    // the lamp's wires: orange (danger) to the switch, then to the centre contact; blue (safe) to the threaded rim
    const Z = 0.03;
    const hotA = P.tube([[-3.6, -0.7, Z], [-2.4, -0.7, Z], [-1.85, -0.66, Z], [POSTL, POSTY - 0.06, Z]], 0.04, M.hotWire); lamp.add(hotA);
    const hotB = P.tube([[POSTR, POSTY - 0.06, Z], [-0.6, -0.66, Z], [-0.2, -0.55, Z], [-0.02, -0.25, Z], [0, 0.05, Z], [0.1, 0.12, Z]], 0.04, M.hotWire); lamp.add(hotB);
    const safeC = P.tube([[-3.6, -1.0, Z], [-1.4, -1.02, Z], [0.3, -0.98, Z], [0.8, -0.65, Z], [0.84, 0.25, Z], [0.72, 0.6, Z], [0.48, 0.62, Z]], 0.04, M.safeWire); lamp.add(safeC);
    const flowA = P.flow(hotA.userData.curve, { count: 12, size: 0.04, color: C.hot, intensity: 2.6 }); lamp.add(flowA);
    const flowB = P.flow(hotB.userData.curve, { count: 12, size: 0.04, color: C.hot, intensity: 2.6 }); lamp.add(flowB);
    const flowC = P.flow(safeC.userData.curve, { count: 16, size: 0.04, color: C.hot, intensity: 2.6 }); lamp.add(flowC);

    // rim ring (annotation): yellow "touch here", blue safe, red danger; and a green ring on "dead"
    const mkRing = (r, y) => { const m = mat.glow(); const g = new THREE.Mesh(new THREE.TorusGeometry(r, 0.022, 12, 96), m); g.rotation.x = Math.PI / 2; g.position.y = y; g.renderOrder = 12; lamp.add(g); return { g, m }; };
    const rimRing = mkRing(0.56, Y1 + 0.02);
    const deadRing = mkRing(0.78, 0.5);
    const tipRing = mkRing(0.14, Y0 + 0.0);
    const switchRing = (() => { const m = mat.glow(); const g = new THREE.Group(); const th = 0.022;
      for (const [w2, h2, dx, dy] of [[1.08, th, 0, 0.28], [1.08, th, 0, -0.28], [th, 0.56, 0.54, 0], [th, 0.56, -0.54, 0]]) { const b = new THREE.Mesh(new THREE.BoxGeometry(w2, h2, 0.01), m); b.position.set(SWX + dx, SWY + dy, 0.3); b.renderOrder = 12; g.add(b); }
      lamp.add(g); return { g, m }; })();
    const rimBlock = mkBlock(0.07, 0.36, lamp); rimBlock.position.set(0.78, Y1 - 0.1, 0.3);

    // ------------------------------------------------------------------ overlay: hook card + labels (5)
    const hookLines = [['IT GUARDS YOUR'], [['FINGERS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: tGuard + 0.6, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Wide slot', anchor: () => V3(-BX, SY + WIDE / 2, 0.02), at: [300, 430], from: tSlot + 0.05, to: tFits - 0.1 });
    overlay.label({ text: 'Fat prong', color: C.cold, anchor: plug.userData.fat, at: [300, 470], from: tFatL + 0.05, to: T.sw - 0.12 });
    overlay.label({ text: 'Switch', anchor: () => V3(LX + SWX, SWY + 0.3, 0.1), at: [330, 560], from: tSwitchW + 0.05, to: T.bottom - 0.1 });
    overlay.label({ text: 'Old plug', anchor: oldPlug.userData.body, at: [760, 470], from: tOld + 0.05, to: tPutting - 0.1 });
    overlay.label({ text: 'Metal rim', anchor: () => V3(LX - 0.5, Y1 - 0.05, 0.15), at: [270, 470], from: tRimW + 0.05, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const L = (x, y, z = 0) => [LX + x, y, z];
    const OPEN = { center: [0, 0.05, 0.35], width: 3.7, az: -40, el: 22 };
    const PLUG2 = { center: [0, 0.1, 0.2], width: 3.5, az: -18, el: 12 };
    const BACK = { center: [0.0, -0.1, -0.45], width: 3.5, az: -140, el: 22 };
    const LAMPW = { center: L(-0.95, 0.5), width: 4.2, az: -8, el: 8 };
    const OLD = { center: [0, 0.05, 0.3], width: 3.6, az: -24, el: 14 };
    const LAMPT = { center: L(-0.1, 0.5), width: 3.4, az: 10, el: 10 };
    const shots = [
      [0, OPEN],
      [tGuard + 0.2, { center: [0, 0.05, 0.25], width: 3.45, az: -32, el: 18 }, 'inOut'],
      [T.part + 0.6, PLUG2, 'inOut'],
      [tFits + 0.1, { center: [0.05, 0.12, 0.2], width: 3.2, az: -14, el: 11 }, 'inOut'],
      [T.wires - 0.22, { center: [0, 0.1, 0.1], width: 3.4, az: -22, el: 12 }, 'inOut'],
      ...whipOut(T.wires, { center: [0, 0.1, 0.1], width: 3.4, az: -22, el: 12 }, -40),
      ...whipIn(T.wires, BACK, 45),
      [tSafe + 0.2, { center: [0.0, -0.15, -0.45], width: 3.4, az: -133, el: 20 }, 'inOut'],
      [tLandsW + 0.2, { center: [-0.3, 0.0, -0.4], width: 2.95, az: -122, el: 20 }, 'inOut'],
      [T.sw - 0.22, { center: [-0.3, 0.0, -0.4], width: 2.9, az: -120, el: 20 }, 'inOut'],
      ...whipOut(T.sw, { center: [-0.3, 0.0, -0.4], width: 2.9, az: -120, el: 20 }, 40),
      ...whipIn(T.sw, LAMPW, 45),
      [tSwitchW + 0.1, { center: L(-0.95, 0.35), width: 3.5, az: -10, el: 10 }, 'inOut'],
      [T.bottom + 0.3, { center: L(-0.5, 0.25), width: 3.4, az: -4, el: 8 }, 'inOut'],
      [tBottomW + 0.2, { center: L(0.05, 0.75), width: 2.65, az: 4, el: 8 }, 'inOut'],
      [tMetal, { center: L(0.05, 0.85), width: 2.7, az: 8, el: 14 }, 'inOut'],
      [tSafeR + 0.2, { center: L(0.1, 0.8), width: 2.8, az: 12, el: 14 }, 'inOut'],
      [tClick, { center: L(-0.55, 0.5), width: 4.0, az: 2, el: 10 }, 'inOut'],
      [T.twist - 0.22, { center: L(-0.5, 0.5), width: 3.9, az: 0, el: 10 }, 'inOut'],
      ...whipOut(T.twist, { center: L(-0.5, 0.5), width: 3.9, az: 0, el: 10 }, 40),
      ...whipIn(T.twist, OLD, -45),
      [tPutting - 0.22, { center: [0, 0.05, 0.15], width: 3.4, az: -18, el: 13 }, 'inOut'],
      ...whipOut(tPutting, { center: [0, 0.05, 0.15], width: 3.4, az: -18, el: 13 }, -40),
      ...whipIn(tPutting, LAMPT, 45),
      [tRimT, { center: L(0.1, 0.75), width: 2.9, az: 12, el: 12 }, 'inOut'],
      [T.loop - 0.22, { center: L(0.1, 0.75), width: 2.85, az: 14, el: 12 }, 'linear'],
      ...whipOut(T.loop, { center: L(0.1, 0.75), width: 2.85, az: 14, el: 12 }, 40),
      ...whipIn(T.loop, { center: [0, 0.05, 0.4], width: 3.8, az: -44, el: 16 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t);
      plugSet.visible = set === 'plug'; lamp.visible = set === 'lamp';

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh0 = shotAt(t, shots, { drift });
      const sh = shake(t, tGuard + 0.15, 0.022, 0.3) + shake(t, tFits + 0.12, 0.035, 0.38) + shake(t, tClick + 0.05, 0.02, 0.3)
        + shake(t, tRimT + 0.1, 0.03, 0.38) + shake(t, tFlipped + 0.15, 0.02, 0.3);
      sh0.center = [sh0.center[0] + sh, sh0.center[1] + sh * 0.4, sh0.center[2]];
      applyShot(camera, sh0);
      if (set === 'plug') { stage.floor.position.y = -1.6; stage.aimKey([0, 0, 0], 3.0, [3.5, 7.5, 6.5]); }
      else { stage.floor.position.y = -1.25; stage.aimKey([LX - 0.5, 0.4, 0], 3.2, [3.5, 7.5, 6.5]); }

      // ---------------- plug set
      // the glass move: plate and body solid at frame 0, glass after 0.6 s, solid again in the last second
      const solid = t < 3 ? 1 - ramp(t, 0.0, 0.6, 'inOut') : t >= T.loop ? ramp(t, T.loop + 0.6, T.end, 'inOut') : 0;
      setOpacity(M.plate, 0.42 + 0.58 * solid);
      setOpacity(M.body, 0.95 * solid); body.visible = solid > 0.01;
      setOpacity(M.plugBody, solid); plug.userData.body.visible = solid > 0.01;
      setOpacity(M.oldBody, 0.25);

      const ps = plugState(t);
      plug.visible = !oldPlugOn(t); oldPlug.visible = oldPlugOn(t);
      placePlug(plug, ps);
      if (oldPlugOn(t)) placePlug(oldPlug, oldState(t));

      // fat blade: blue glow on "fat prong" (hook), on "wide slot", and on "lands ... safe wire"
      let fatG = 0.55 * window01(t, tFatH, tGuard + 0.4, 0.12, 0.3) + 0.35 * pulse(t, tPurpose + 0.1, 0.5);
      if (t >= T.lands && t < T.sw) fatG = 0.9 * window01(t, tFatL, T.sw, 0.15, 0.2) * (0.85 + 0.15 * pulse(t, tSafeW + 0.15, 0.5));
      if (t >= T.part && t < T.wires) fatG = 0.45 * window01(t, tWide - 0.1, tOnly + 0.2, 0.15, 0.25);
      M.fat.emissiveIntensity = fatG;
      // narrow blade: orange while it sits on the danger wire (from "danger")
      M.narrow.emissiveIntensity = t >= T.wires && t < T.sw ? 0.5 * window01(t, tDanger + 0.2, T.sw, 0.3, 0.1) : 0;

      // slot outlines: wide slot yellow on "wide slot"; both green as the plug goes in the right way
      let wo = 0, no = 0, oc = YEL;
      if (t >= T.part && t < tFits - 0.1) wo = window01(t, tWide - 0.05, tFits - 0.1, 0.12, 0.2) * (0.8 + 0.2 * pulse(t, tSlot + 0.1, 0.5));
      if (t >= tOnly + 0.3 && t < T.wires + 0.3) { wo = no = window01(t, tWay, T.wires + 0.3, 0.12, 0.3); oc = GREEN; }
      wideOutline.userData.m.color.copy(oc); wideOutline.userData.m.opacity = wo; wideOutline.visible = wo > 0.01;
      narrowOutline.userData.m.color.copy(oc); narrowOutline.userData.m.opacity = no; narrowOutline.visible = no > 0.01;
      // blocked: the fat blade against the narrow slot
      const bo = t >= tFits - 0.05 && t < tOnly + 0.55 ? window01(t, tFits, tOnly + 0.55, 0.08, 0.2) : 0;
      slotBlock.userData.set(bo); slotBlock.scale.setScalar(0.6 + 0.4 * ramp(t, tFits, tFits + 0.2, 'outBack'));

      // house wires: orange glows and its danger beads run up on "danger"; blue glows on "safe" and on "lands"
      const hot = t >= T.wires && t < T.sw ? window01(t, tDanger - 0.1, T.sw, 0.25, 0.1) : 0;
      M.hotWire.emissiveIntensity = set === 'plug' ? 0.45 * hot : M.hotWire.emissiveIntensity;
      houseHotFlow.update(t, { speed: 0.55, amount: hot > 0.01 ? ramp(t, tDanger - 0.1, tDanger + 0.8, 'linear') : 0 });
      let safe = 0;
      if (t >= T.wires && t < T.lands) safe = window01(t, tSafe - 0.05, T.lands + 0.2, 0.2, 0.2);
      if (t >= T.lands && t < T.sw) safe = window01(t, tLandsW, T.sw, 0.2, 0.1) * (0.8 + 0.2 * pulse(t, tSafeW + 0.15, 0.5));
      if (set === 'plug') M.safeWire.emissiveIntensity = 0.45 * safe;

      // ---------------- lamp set
      const on = switchOn(t);
      bridgePivot.rotation.z = 0.32 * (1 - on); rocker.rotation.z = lerp(-0.18, 0.18, 1 - on);
      // danger: up to the switch from the start of the set; past it on "touches"; drained when switched off
      const twist2 = t >= tPutting && t < T.loop;
      const aAmt = t >= T.sw && t < T.twist ? ramp(t, T.sw + 0.1, tSwitchW, 'linear') : 0;
      let bAmt = t >= T.bottom && t < T.twist ? ramp(t, T.bottom + 0.05, tBottomW + 0.1, 'linear') : 0;
      bAmt *= on;
      flowA.update(t, { speed: 0.5, amount: aAmt });
      flowB.update(t, { speed: 0.5, amount: bAmt });
      // the twist: danger runs up the other wire to the rim, the switch no help
      const cAmt = twist2 ? ramp(t, tPutting + 0.1, tRimT, 'linear') : 0;
      flowC.update(t, { speed: 0.5, amount: cAmt });
      if (set === 'lamp') {
        M.hotWire.emissiveIntensity = 0.4 * (aAmt > 0 ? 1 : 0) * (t < T.twist ? 1 : 0);
        M.safeWire.emissiveIntensity = t >= T.rim && t < T.payoff ? 0.5 * window01(t, tSafeR - 0.05, T.payoff, 0.2, 0.2) : 0;
      }
      // the bulb's light: on until it is switched off; dark in the twist
      const lit = t >= T.sw && t < T.twist ? 1 - ramp(t, tClick + 0.1, tWhole + 0.1, 'inOut') : 0;
      M.bulbGlass.emissive = col('#ffcf70'); M.bulbGlass.emissiveIntensity = 0.35 * lit;
      lightM.opacity = 0.9 * lit; light.visible = lit > 0.01; filament.visible = lit > 0.01;
      light.scale.setScalar(0.85 + 0.15 * lit);
      // tip glows orange when the danger reaches it
      M.tip.emissive.copy(col(C.hot)); M.tip.emissiveIntensity = t >= T.bottom && t < T.twist ? 0.7 * window01(t, tBottomW - 0.05, T.twist, 0.15, 0.2) * on : 0;
      M.contact.emissive.copy(col(C.accent)); M.contact.emissiveIntensity = t >= T.sw && t < T.bottom ? 0.45 * window01(t, tSwitchW, T.bottom, 0.12, 0.2) : 0;
      // the rim (threaded shell): blue = safe; red in the twist
      let shellG = 0, shellC = col(C.cold);
      if (t >= T.rim && t < T.twist) shellG = 0.4 * window01(t, tSafeR - 0.05, T.twist, 0.2, 0.2);
      if (twist2) { shellG = 0.55 * ramp(t, tRimT - 0.15, tRimT + 0.15); shellC = col(C.stop); }
      M.shell.emissive.copy(shellC); M.shell.emissiveIntensity = shellG;

      // rings: yellow on "rim ... touch", red in the twist; green "dead"; orange tip ring on "bottom"
      let rr = 0, rc = YEL;
      if (t >= T.rim && t < T.payoff) rr = window01(t, tRimW - 0.05, T.payoff, 0.12, 0.2) * (0.8 + 0.2 * pulse(t, tTouch + 0.1, 0.5));
      if (twist2) { rr = window01(t, tRimT - 0.1, T.loop, 0.1, 0.1); rc = RED; }
      rimRing.m.color.copy(rc); rimRing.m.opacity = rr; rimRing.g.visible = rr > 0.01;
      const dr = t >= T.payoff && t < T.twist ? window01(t, tDead - 0.05, T.twist, 0.12, 0.1) : 0;
      deadRing.m.color.copy(GREEN); deadRing.m.opacity = dr; deadRing.g.visible = dr > 0.01;
      deadRing.g.scale.setScalar(0.85 + 0.15 * ramp(t, tDead - 0.05, tDead + 0.25, 'outBack'));
      const tr = t >= T.bottom && t < T.rim ? window01(t, tBottomW - 0.05, T.rim, 0.12, 0.2) : 0;
      tipRing.m.color.copy(glowCol(C.hot, 2.0)); tipRing.m.opacity = tr; tipRing.g.visible = tr > 0.01;
      const sr = t >= T.sw && t < T.bottom ? window01(t, tSwitchW - 0.05, T.bottom, 0.12, 0.2) * (0.8 + 0.2 * pulse(t, tFirst + 0.1, 0.5)) : (t >= T.payoff && t < T.twist ? window01(t, tClick - 0.05, tWhole, 0.1, 0.2) : 0);
      switchRing.m.color.copy(YEL); switchRing.m.opacity = sr; switchRing.g.visible = sr > 0.01;
      const rb = twist2 ? window01(t, tRimT, T.loop, 0.08, 0.1) : 0;
      rimBlock.userData.set(rb);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    const firstWhen = (t0, t1, f) => { for (let t = t0; t < t1; t += 1 / 120) if (f(t)) return t; return null; };
    const seat1 = firstWhen(0, T.part, (t) => plugState(t).z <= TIP_IN + 0.01);
    const hitStop = firstWhen(tSo - 0.3, tOnly + 0.2, (t) => plugState(t).z <= TIP_STOP + 0.01);
    const seat2 = firstWhen(tOnly, T.wires, (t) => plugState(t).z <= TIP_IN + 0.01);
    const seatOld = firstWhen(T.twist, tPutting, (t) => oldState(t).z <= TIP_IN + 0.01);
    SND(0.0, 'shimmer', -8);
    SND(0.02, 'slide', -15, { dur: 1.6 });
    SND(tFatH + 0.15, 'pop', -13, { pitch: 1.1 });
    if (seat1 !== null) SND(seat1 + 0.02, 'clunk', -12, { pitch: 1.0 });
    SND(tPurpose + 0.15, 'tick', -15, { pitch: 1.2 });
    SND(T.part + 0.05, 'slide', -15, { dur: 0.5 });
    SND(tSocket + 0.25, 'turn', -15, { dur: 0.5 });
    SND(tSlot + 0.05, 'pop', -12, { pitch: 1.0 });
    if (hitStop !== null) { SND(hitStop, 'thunk', -11, { pitch: 0.9 }); SND(hitStop + 0.1, 'buzz', -14, { pitch: 1.0 }); }
    SND(tOnly + 0.2, 'turn', -15, { dur: 0.4 });
    if (seat2 !== null) SND(seat2 + 0.02, 'clunk', -12, { pitch: 1.05 });
    SND(tWay + 0.25, 'ding', -14, { pitch: 1.1 });
    cutWhoosh(T.wires);
    SND(tDanger + 0.2, 'buzz', -18, { pitch: 1.2 });
    SND(tSafe + 0.2, 'tick', -14, { pitch: 1.3 });
    SND(tFatL + 0.1, 'pop', -12, { pitch: 1.15 });
    SND(tLandsW + 0.15, 'tick', -14, { pitch: 1.2 });
    SND(tSafeW + 0.2, 'tick', -14, { pitch: 1.4 });
    cutWhoosh(T.sw);
    SND(T.sw + 0.15, 'slide', -17, { dur: 0.9 });
    SND(tSwitchW + 0.05, 'pop', -12, { pitch: 1.0 });
    SND(tFirst + 0.1, 'tick', -14, { pitch: 1.3 });
    SND(T.bottom + 0.1, 'slide', -17, { dur: 0.7 });
    SND(tBottomW + 0.15, 'tick', -13, { pitch: 1.5 });
    SND(tRimW + 0.05, 'pop', -12, { pitch: 1.2 });
    SND(tTouch + 0.1, 'tick', -15, { pitch: 1.1 });
    SND(tSafeR + 0.2, 'tick', -14, { pitch: 1.3 });
    SND(tClick + 0.02, 'click', -10, { pitch: 1.0 });
    SND(tWhole + 0.1, 'slide', -18, { dur: 0.4 });
    SND(tDead + 0.3, 'ding', -12, { pitch: 1.2 });
    cutWhoosh(T.twist);
    SND(T.twist + 0.1, 'turn', -15, { dur: 0.6 });
    if (seatOld !== null) SND(seatOld + 0.02, 'clunk', -12, { pitch: 0.95 });
    cutWhoosh(tPutting);
    SND(tPutting + 0.2, 'slide', -17, { dur: 0.7 });
    SND(tRimT + 0.1, 'thunk', -12, { pitch: 0.9 });
    SND(tRimT + 0.2, 'buzz', -13, { pitch: 1.0 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'slide', -15, { dur: 1.3 });
    SND(tGoes + 0.1, 'tick', -16, { pitch: 1.1 });
    SND(T.end - 0.5, 'shimmer', -15);
    sounds.sort((a, b) => a.t - b.t);
    return { update, sounds };
  },
};
