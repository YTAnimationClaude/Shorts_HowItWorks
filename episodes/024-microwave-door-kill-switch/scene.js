// Episode 024 — the microwave door interlock: the door's hooks are the switches' actuators.
// One model of a countertop microwave: cabinet, cooking cavity with a turntable and a bowl, a hinged door with a
// pull handle and two latch hooks (blue) on its free edge, and behind the front frame the latch assembly: for
// each hook a catch that its barb drops behind, and under the barb the plunger of a switch (orange). A third
// switch (the monitor switch, orange) sits above the lower hook; the fuse (teal) sits on the incoming line.
// Two views joined by whip-pans: a three-quarter view of the oven (A, the control side turned to glass) and a
// side view of the latch assembly (B). The hook lift while the door shuts is computed from the barb and catch
// geometry, the plungers ride the barbs, and the switch states follow from the plunger heights.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), press: cue('press') - 0.05, problem: cue('problem') - 0.05, lift: cue('lift') - 0.05,
      cut: cue('cut'), payoff: cue('payoff') - 0.05, twist: cue('twist') - 0.05, loop: cue('loop') - 0.05, end: duration,
    };
    const tHooks = cue('hook:hooks') - 0.05;
    const tKill = cue('hook:kill');
    const tShut = cue('part:shut');
    const tSlide = cue('part:slide');
    const tSlots = cue('part:slots');
    const tPushes = cue('press:pushes') + 0.05;
    const tSwitch = cue('press:switch') - 0.05;
    const tClosed = cue('press:closed') + 0.05;
    const tPower = cue('press:power') - 0.05;
    const tFlow = cue('press:flow');
    const tRun = T.problem + 0.15;
    const tOpened = cue('problem:opened') - 0.05;
    const tPour = cue('problem:pour');
    const tOnto = cue('problem:onto');
    const tOpen = cue('lift:open') - 0.05;
    const tLift = cue('lift:lift') - 0.05;
    const tFirst = cue('lift:first');
    const tLet = cue('cut:let') - 0.05;
    const tSwitches = cue('cut:switches');
    const tCutW = cue('cut:cut');
    const tDoor = cue('payoff:door') - 0.1;
    const tOpens = cue('payoff:opens');
    const tSticks = cue('twist:sticks') - 0.05;
    const tThird = cue('twist:third');
    const tBlows = cue('twist:blows');
    const tFuse = cue('twist:fuse');
    const tPurpose = cue('twist:purpose');

    // ------------------------------------------------------------------ dimensions (1 unit ≈ 19 cm)
    const X0 = -1.3, X1 = 1.3, Y0 = -0.78, Y1 = 0.78, ZB = -0.95, ZF = 0.9;
    const CAV = { x0: -1.2, x1: 0.3, y0: -0.66, y1: 0.66, z0: -0.82 };
    const HINGE = [-1.3, 0.9];                       // door hinge axis (x, z)
    const DOOR_W = 1.72, DOOR_T = 0.1;
    const HOOK_X = 0.365, HOOK_LX = HOOK_X - HINGE[0];   // hook plane, and its distance from the hinge
    const PIV_LZ = 0.03;                              // hook pivot, inside the door (door-local z)
    const YH = [0.36, -0.36];                         // upper, lower hook heights
    // hook profile in (u = depth behind the pivot, v = height above the hook's axis)
    const HOOK = [[-0.03, 0.03], [0.30, 0.03], [0.33, 0.0], [0.30, -0.09], [0.25, -0.09], [0.25, -0.03], [-0.03, -0.03]];
    const CATCH_Z0 = 0.683, CATCH_Z1 = 0.75, CATCH_TOP = -0.04;     // catch block (z range) and its top (v)
    const PL_Z = 0.655, PL_PRESSED = -0.09, PL_FREE = -0.045;       // switch plunger under the barb
    const MON_Z = 0.755, MON_FREE = 0.045;                            // monitor plunger above the lower hook (v)
    const FUSE = { y: -0.02, z0: 0.38, z1: 0.54, x: 0.43 };

    // barb underside height (v) at hook depth u; null where there is no barb
    const barbV = (u) => (u < 0.25 || u > 0.33 ? null : u <= 0.30 ? -0.09 : -0.09 + ((u - 0.30) / 0.03) * 0.09);
    // lift of the tip needed for the barb to pass over the catch when the pivot sits s in front of home
    function rideLift(s) {
      let L = 0;
      for (let i = 0; i <= 40; i++) {
        const u = 0.25 + (0.08 * i) / 40;
        const z = 0.93 + s - u;
        if (z < CATCH_Z0 || z > CATCH_Z1 + 0.012) continue;
        const v = barbV(u); if (v === null) continue;
        // the catch's front top edge is chamfered: lower in front
        const top = CATCH_TOP - 0.03 * clamp((z - (CATCH_Z1 - 0.025)) / 0.037);
        L = Math.max(L, (top + 0.004 - v) / u);
      }
      return L;                                      // as an angle (rad)
    }

    // ------------------------------------------------------------------ the door: one function of time
    const sOf = (phi) => HOOK_LX * Math.sin(phi);
    const phiOfS = (s) => Math.asin(s / HOOK_LX);
    const PHI_OPEN = 40 * DEG;
    function doorPhi(t) {
      if (t < tPushes + 0.05) return kf(t, [[0, PHI_OPEN], [tSlide, phiOfS(0.30), 'inOut'], [tSlots + 0.25, phiOfS(0.15), 'inOut'], [tPushes - 0.03, phiOfS(0.006), 'inOut'], [tPushes + 0.02, 0, 'linear']]);
      if (t < T.payoff) return 0;
      if (t < T.twist) return 38 * DEG * ramp(t, tDoor - 0.15, tOpens + 0.45, 'inOut');
      if (t < T.loop) return 0;                                         // the twist: a replay with the door shut
      return lerp(38 * DEG, PHI_OPEN, ramp(t, T.loop, T.end, 'inOut'));
    }
    // the hooks' lift by the handle (rad): two stages in "lift" and "cut", twice in the twist
    const LIFT1 = 0.11, LIFT2 = 0.27;
    function handleLift(t) {
      if (t >= T.lift && t < T.twist) return LIFT1 * ramp(t, tLift, tFirst + 0.25, 'inOut') + (LIFT2 - LIFT1) * ramp(t, tLet, tSwitches + 0.15, 'inOut');
      if (t >= T.twist && t < T.loop) return LIFT2 * ramp(t, tSticks + 0.45, tThird + 0.1, 'inOut');
      return 0;
    }
    function hookState(t) {
      const phi = doorPhi(t);
      const s = sOf(phi);
      const th = Math.max(s < 0.25 ? rideLift(s) : 0, handleLift(t));
      return { phi, s, th };
    }
    // plunger travel (0 = pressed home, 1 = free) of the switch under hook i
    function plungerU(st, i, t) {
      if (i === 0 && t >= T.twist && t < T.loop) return 0;            // the stuck switch
      const u = 0.93 + st.s - PL_Z;
      const v = barbV(u);
      if (v === null) return 1;
      const h = v + u * st.th;
      return clamp((h - PL_PRESSED) / (PL_FREE - PL_PRESSED));
    }
    // monitor plunger push (0 = free/open, 1 = pushed home/closed)
    function monitorU(st) {
      const u = 0.93 + st.s - MON_Z;
      if (u < -0.03 || u > 0.30) return 0;
      const h = 0.03 + u * st.th;
      return clamp((h - MON_FREE) / 0.03);
    }

    // ------------------------------------------------------------------ materials
    const M = {
      shell: mat.metal('#aeb5c0', 0.36),
      shellFade: mat.metal('#aeb5c0', 0.36, { transparent: true }),
      shellGhost: mat.ghost(C.ghost, 0.05, 0.5),
      cavity: mat.metal('#c9ced6', 0.42),
      doorBody: mat.plastic('#1c2029', 0.5),
      window: mat.glass('#1a2233', 0.42),
      handle: mat.signal('#d4d9e0', 0.0),
      panel: mat.plastic('#161a22', 0.4),
      panelFade: mat.plastic('#161a22', 0.4, { transparent: true }),
      button: mat.plastic('#3a4150', 0.5),
      hook: mat.signal(C.cold, 0.06),
      catch: mat.plastic('#e4e1da', 0.55),
      housing: mat.plastic('#d8d5ce', 0.6),
      switchBody: mat.signal(C.hot, 0.05),
      plunger: mat.plastic('#f2efe8', 0.4),
      tab: mat.brass(),
      wire: mat.plastic('#5d6574', 0.5),
      fuseGlass: mat.glass('#e8fbff', 0.3),
      fuseCap: mat.signal(C.air, 0.06),
      filament: mat.metal('#d9dde3', 0.3),
      magnetron: mat.metal('#8d96a6', 0.4),
      fins: mat.metal('#c2c8d1', 0.3),
      transformer: mat.metal('#4a515e', 0.5),
      copper: mat.copper(),
      plate: mat.glass('#dff2ff', 0.28),
      bowl: mat.plastic('#efe9df', 0.4),
      soup: mat.plastic('#d9822b', 0.5),
    };
    M.shellFade.depthWrite = false; M.panelFade.depthWrite = false;
    const box = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.01) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.max(0.0005, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2)));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    // a (z, y) side profile extruded across x from x0 to x1
    const sideSlab = (parent, zy, x0, x1, m) => {
      // rotation.y = -90°: local (X, Y, Z) -> world (-Z, Y, X): X = z, and the extrusion runs from x1 down to x0
      const e = P.extrude(zy, x1 - x0, m, { bevel: 0, center: false });
      e.rotation.y = -Math.PI / 2; e.position.x = x1; parent.add(e); return e;
    };

    stage.floor.visible = true; stage.floor.position.y = Y0 - 0.32;

    // ================================================================== CABINET
    const cab = new THREE.Group(); scene.add(cab);
    // the cooking side: solid shell (left, back, bottom, top over the cavity)
    box(cab, X0, X0 + 0.04, Y0, Y1, ZB, ZF, M.shell, 0.02);                 // left side
    box(cab, X0, X1, Y0, Y1, ZB, ZB + 0.04, M.shell, 0.02);                 // back
    box(cab, X0, X1, Y0, Y0 + 0.04, ZB, ZF, M.shell, 0.02);                 // bottom
    box(cab, X0, 0.42, Y1 - 0.04, Y1, ZB, ZF, M.shell, 0.02);               // top over the cavity
    for (const [x0, x1] of [[X0 - 0.0, X0 + 0.25], [X1 - 0.25, X1]]) for (const z of [ZB + 0.2, ZF - 0.25]) box(cab, x0 + 0.05, x0 + 0.17, Y0 - 0.07, Y0, z - 0.06, z + 0.06, M.button, 0.02);   // feet
    // the control side: shell drawn twice (solid that fades, and glass)
    const ctlShell = new THREE.Group(); scene.add(ctlShell);
    const ctlGhost = new THREE.Group(); scene.add(ctlGhost);
    for (const [g, m, pm] of [[ctlShell, M.shellFade, M.panelFade], [ctlGhost, M.shellGhost, M.shellGhost]]) {
      box(g, X1 - 0.04, X1, Y0 + 0.04, Y1, ZB + 0.04, ZF, m, 0.01);          // right side
      box(g, 0.42, X1, Y1 - 0.04, Y1, ZB + 0.04, ZF, m, 0.01);               // top over the control side
      box(g, 0.42, X1, Y0 + 0.04, Y1 - 0.04, ZF, ZF + 0.06, pm, 0.012);      // control panel
    }
    ctlGhost.traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    // buttons and the display on the control panel (follow the panel's fade)
    const panelBits = new THREE.Group(); scene.add(panelBits);
    const btnMat = mat.plastic('#3a4150', 0.5, { transparent: true });
    const dispMat = new THREE.MeshBasicMaterial({ color: col('#8fd4ff').multiplyScalar(0.55), transparent: true });
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) {
      const b = P.cylinder(0.055, 0.02, btnMat, { segments: 28 }); b.rotation.x = Math.PI / 2;
      b.position.set(0.68 + c * 0.2, 0.02 - r * 0.15, ZF + 0.07); panelBits.add(b);
    }
    const disp = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 0.16), dispMat); disp.position.set(0.88, 0.42, ZF + 0.062); panelBits.add(disp);

    // cooking cavity: walls, front frame with the hook slots
    box(cab, CAV.x0 - 0.02, CAV.x1 + 0.02, CAV.y0 - 0.02, CAV.y0, CAV.z0, ZF - 0.04, M.cavity, 0.005);
    box(cab, CAV.x0 - 0.02, CAV.x1 + 0.02, CAV.y1, CAV.y1 + 0.02, CAV.z0, ZF - 0.04, M.cavity, 0.005);
    box(cab, CAV.x0 - 0.02, CAV.x0, CAV.y0, CAV.y1, CAV.z0, ZF - 0.04, M.cavity, 0.005);
    box(cab, CAV.x1, CAV.x1 + 0.02, CAV.y0, CAV.y1, CAV.z0, ZF - 0.04, M.cavity, 0.005);
    box(cab, CAV.x0, CAV.x1, CAV.y0, CAV.y1, CAV.z0 - 0.02, CAV.z0, M.cavity, 0.005);
    // front frame around the cavity opening (behind the door), with two slots at the hooks
    box(cab, X0 + 0.04, CAV.x0, Y0 + 0.04, Y1 - 0.04, ZF - 0.04, ZF, M.shell, 0.005);
    box(cab, CAV.x0, 0.42, CAV.y1, Y1 - 0.04, ZF - 0.04, ZF, M.shell, 0.005);
    box(cab, CAV.x0, 0.42, Y0 + 0.04, CAV.y0, ZF - 0.04, ZF, M.shell, 0.005);
    {
      const SL = [0.338, 0.395], cuts = [[YH[0] - 0.105, YH[0] + 0.085], [YH[1] - 0.105, YH[1] + 0.085]];
      box(cab, CAV.x1, SL[0], CAV.y0, CAV.y1, ZF - 0.04, ZF, M.shell, 0.004);
      box(cab, SL[1], 0.42, CAV.y0, CAV.y1, ZF - 0.04, ZF, M.shell, 0.004);
      const ys = [CAV.y0, cuts[1][0], cuts[1][1], cuts[0][0], cuts[0][1], CAV.y1];
      for (let k = 0; k < ys.length; k += 2) box(cab, SL[0], SL[1], ys[k], ys[k + 1], ZF - 0.04, ZF, M.shell, 0.004);
    }
    // turntable and a bowl of soup
    const turn = new THREE.Group(); turn.position.set(-0.45, CAV.y0 + 0.05, 0.02); scene.add(turn);
    { const pl = P.cylinder(0.56, 0.025, M.plate, { segments: 64 }); turn.add(pl);
      const prof = [[0.001, 0], [0.2, 0], [0.24, 0.03], [0.33, 0.2], [0.35, 0.22], [0.34, 0.225], [0.315, 0.2], [0.225, 0.04], [0.001, 0.04]].map(([x, y]) => new THREE.Vector2(x, y));
      const bw = P.mesh(new THREE.LatheGeometry(prof, 64), M.bowl); bw.position.y = 0.013; turn.add(bw);
      const sp = P.cylinder(0.3, 0.02, M.soup, { segments: 48 }); sp.position.y = 0.17; turn.add(sp);
      const mark = box(turn, 0.18, 0.3, 0.16, 0.19, -0.03, 0.03, mat.plastic('#a85a1c', 0.6), 0.01); void mark; }

    // magnetron, waveguide, transformer (the control side, behind)
    const mag = new THREE.Group(); scene.add(mag);
    box(mag, 0.62, 1.12, 0.12, 0.6, -0.62, -0.12, M.magnetron, 0.02);
    for (let i = 0; i < 7; i++) box(mag, 0.56, 1.18, 0.16 + i * 0.065, 0.18 + i * 0.065, -0.66, -0.08, M.fins, 0.004);
    box(mag, CAV.x1, 0.62, 0.3, 0.52, -0.48, -0.24, M.magnetron, 0.01);         // waveguide into the cavity
    box(mag, 0.6, 1.16, Y0 + 0.04, -0.25, -0.75, -0.18, M.transformer, 0.02);
    { const coil = P.cylinder(0.14, 0.34, M.copper, { segments: 40 }); coil.position.set(0.88, -0.5, -0.46); mag.add(coil); }

    // ================================================================== THE DOOR (group at the hinge)
    const door = new THREE.Group(); door.position.set(HINGE[0], 0, HINGE[1]); scene.add(door);
    {
      const outline = P.roundRect(0, -0.76, DOOR_W, 0.76, 0.04);
      const hole = P.roundRect(0.16, -0.5, 1.36, 0.5, 0.05).reverse();
      const body = P.extrude(outline, DOOR_T, M.doorBody, { holes: [hole], bevel: 0.006, center: false }); door.add(body);
      const win = P.box(1.22, 1.02, 0.02, M.window, 0.01); win.position.set(0.76, 0, 0.05); door.add(win);
      // pull handle on the free edge
      const hb = P.box(0.07, 0.9, 0.06, M.handle, 0.03); hb.position.set(1.56, 0, DOOR_T + 0.09); door.add(hb);
      for (const y of [0.38, -0.38]) { const st = P.box(0.06, 0.06, 0.08, M.handle, 0.02); st.position.set(1.56, y, DOOR_T + 0.035); door.add(st); }
    }
    // the hooks: pivot groups on the door's inner face, the profile drawn in (z, y)
    const hookPiv = [], hookTip = [];
    for (const yh of YH) {
      const pv = new THREE.Group(); pv.position.set(HOOK_LX, yh, PIV_LZ); door.add(pv);
      const prof = HOOK.map(([u, v]) => [-u, v]);                            // local (X = -u, Y = v)
      const e = P.extrude(prof, 0.035, M.hook, { bevel: 0.004, center: true });
      e.rotation.y = -Math.PI / 2;                                           // local X -> world -z... (X = -u -> z = -u)
      // rotation.y = -90°: (X, Y, Z) -> (-Z, Y, X): X = -u lands on z = -u (into the cabinet). ✓
      pv.add(e);
      const tip = new THREE.Object3D(); tip.position.set(0, 0.0, -0.3); pv.add(tip);
      hookPiv.push(pv); hookTip.push(tip);
    }

    // ================================================================== LATCH ASSEMBLY (fixed, behind the frame)
    const latch = new THREE.Group(); scene.add(latch);
    box(latch, 0.31, 0.325, -0.7, 0.62, 0.36, 0.86, M.housing, 0.006);           // back plate
    const plungers = [], swBodies = [];
    for (let i = 0; i < 2; i++) {
      const yh = YH[i];
      // catch: block with a chamfered front top edge
      sideSlab(latch, [[CATCH_Z0, yh - 0.12], [CATCH_Z1, yh - 0.12], [CATCH_Z1, yh - 0.07], [CATCH_Z1 - 0.025, yh + CATCH_TOP], [CATCH_Z0, yh + CATCH_TOP]], 0.325, 0.405, M.catch);
      // switch body, terminals, plunger
      swBodies.push(box(latch, 0.325, 0.405, yh - 0.25, yh - 0.13, 0.6, 0.74, M.switchBody, 0.01));
      for (const dy of [-0.2, -0.17]) box(latch, 0.35, 0.385, yh + dy - 0.012, yh + dy + 0.012, 0.575, 0.6, M.tab, 0.003);
      const pl = P.cylinder(0.014, 1, M.plunger, { segments: 24 }); pl.position.set(HOOK_X, 0, PL_Z); latch.add(pl);
      plungers.push(pl);
    }
    // monitor switch above the lower hook, plunger pointing down
    const monBody = box(latch, 0.325, 0.405, YH[1] + 0.07, YH[1] + 0.17, 0.71, 0.8, M.switchBody, 0.01);
    swBodies.push(monBody);
    for (const dy of [0.095, 0.145]) box(latch, 0.35, 0.385, YH[1] + dy - 0.012, YH[1] + dy + 0.012, 0.685, 0.71, M.tab, 0.003);
    const monPl = P.cylinder(0.014, 1, M.plunger, { segments: 24 }); monPl.position.set(HOOK_X, 0, MON_Z); latch.add(monPl);
    // fuse: glass tube, teal caps, filament (two halves so it can break)
    const fuse = new THREE.Group(); scene.add(fuse);
    { const g = P.cylinder(0.026, FUSE.z1 - FUSE.z0 - 0.05, M.fuseGlass, { segments: 32 }); g.rotation.x = Math.PI / 2; g.position.set(FUSE.x, FUSE.y, (FUSE.z0 + FUSE.z1) / 2); fuse.add(g);
      for (const z of [FUSE.z0 + 0.015, FUSE.z1 - 0.015]) { const c = P.cylinder(0.03, 0.03, M.fuseCap, { segments: 32 }); c.rotation.x = Math.PI / 2; c.position.set(FUSE.x, FUSE.y, z); fuse.add(c); }
      box(fuse, 0.325, 0.405, FUSE.y - 0.045, FUSE.y - 0.03, FUSE.z0 + 0.02, FUSE.z1 - 0.02, M.housing, 0.004); }
    const filMat = new THREE.MeshBasicMaterial({ color: col('#d9dde3'), toneMapped: false });
    const filA = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 8), filMat); filA.rotation.x = Math.PI / 2; fuse.add(filA);
    const filB = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.0035, 1, 8), filMat); filB.rotation.x = Math.PI / 2; fuse.add(filB);
    const FMID = (FUSE.z0 + FUSE.z1) / 2;

    // ================================================================== WIRES (the circuit)
    const WX = 0.445;
    const pts = (a) => a.map(([x, y, z]) => V3(x, y, z));
    const PATH = {
      L1: [[WX, -0.76, 0.3], [WX, -0.45, 0.33], [WX, -0.12, 0.34], [FUSE.x, FUSE.y, FUSE.z0 - 0.01]],
      L2: [[FUSE.x, FUSE.y, FUSE.z1 + 0.01], [WX, 0.05, 0.56], [WX, 0.13, 0.565], [0.4, YH[0] - 0.2, 0.585]],
      L3: [[0.4, YH[0] - 0.17, 0.585], [WX, 0.24, 0.52], [WX, 0.42, 0.4], [WX + 0.05, 0.58, 0.2], [0.62, 0.6, -0.02], [0.8, 0.52, -0.12]],
      N1: [[0.8, 0.3, -0.14], [0.55, 0.26, 0.04], [WX, 0.0, 0.12], [WX, -0.38, 0.15], [WX, -0.5, 0.42], [0.4, YH[1] - 0.17, 0.585]],
      N2: [[0.4, YH[1] - 0.2, 0.585], [WX, -0.61, 0.5], [WX, -0.65, 0.36], [WX, -0.76, 0.2]],
      S1: [[WX, 0.24, 0.52], [WX, 0.09, 0.6], [WX, -0.1, 0.64], [0.4, YH[1] + 0.145, 0.7]],
      S2: [[0.4, YH[1] + 0.095, 0.7], [WX, -0.31, 0.6], [WX, -0.44, 0.5], [WX, -0.64, 0.4]],
    };
    const curves = {};
    for (const [k, a] of Object.entries(PATH)) {
      const tb = P.tube(a, 0.009, M.wire, { segments: 80, tension: 0.4 }); scene.add(tb);
      curves[k] = tb.userData.curve;
    }
    // flow beads (power) along each wire; a white-hot stream for the short
    const beads = {};
    for (const k of ['L1', 'L2', 'L3', 'N1', 'N2']) { const f = P.flow(curves[k], { count: 9, size: 0.016, color: C.accent, intensity: 2.0 }); f.renderOrder = 9; scene.add(f); beads[k] = f; }
    const shortBeads = {};
    for (const k of ['L1', 'L2', 'S1', 'S2']) { const f = P.flow(curves[k], { count: 12, size: 0.02, color: '#fff1c4', intensity: 2.4 }); f.renderOrder = 9; scene.add(f); shortBeads[k] = f; }

    // ================================================================== MICROWAVES (beads on wavy paths)
    const waveCurve = (a, b, amp, n, side) => {
      const A = V3(...a), B = V3(...b), d = B.clone().sub(A), perp = V3(...side).normalize();
      const out = []; for (let i = 0; i <= 64; i++) { const u = i / 64; out.push(A.clone().addScaledVector(d, u).addScaledVector(perp, amp * Math.sin(u * Math.PI * 2 * n))); }
      return new THREE.CatmullRomCurve3(out);
    };
    const PORT = [0.27, 0.41, -0.36];
    const inWaves = [
      waveCurve(PORT, [-1.1, 0.5, -0.5], 0.05, 5, [0, 1, 0.3]),
      waveCurve(PORT, [-1.05, -0.2, 0.5], 0.05, 5, [0, 1, 0]),
      waveCurve(PORT, [-0.5, -0.35, 0.7], 0.05, 4, [0.3, 1, 0]),
      waveCurve(PORT, [-0.9, 0.3, 0.75], 0.05, 5, [0, 1, 0]),
      waveCurve(PORT, [-0.3, 0.55, 0.6], 0.04, 4, [0, 0.3, 1]),
    ].map((c) => { const f = P.flow(c, { count: 18, size: 0.022, color: C.accent, intensity: 1.7 }); scene.add(f); return f; });
    const outWaves = [
      waveCurve([-0.2, 0.2, 0.6], [0.6, 0.35, 2.6], 0.06, 4, [0, 1, 0]),
      waveCurve([-0.5, -0.1, 0.6], [0.2, -0.3, 2.8], 0.06, 4, [0, 1, 0]),
      waveCurve([-0.8, 0.35, 0.6], [-0.4, 0.7, 2.7], 0.06, 4, [0, 1, 0]),
      waveCurve([-0.1, -0.45, 0.6], [0.85, -0.6, 2.4], 0.06, 4, [0, 1, 0]),
      waveCurve([-0.95, -0.3, 0.6], [-0.9, -0.5, 2.6], 0.06, 4, [0, 1, 0]),
    ].map((c) => { const f = P.flow(c, { count: 16, size: 0.03, color: C.stop, intensity: 2.2 }); scene.add(f); return f; });

    // ghost door for the hypothetical ("if the door opened while it ran")
    const ghostDoor = new THREE.Group(); ghostDoor.position.copy(door.position); scene.add(ghostDoor);
    const gdMat = mat.ghost(C.stop, 0.1, 0.7);
    { const g = new THREE.Mesh(new THREE.BoxGeometry(DOOR_W, 1.52, DOOR_T), gdMat); g.position.set(DOOR_W / 2, 0, DOOR_T / 2); ghostDoor.add(g); }

    // ================================================================== ANNOTATIONS
    const glowBox = (w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.glow()); o.renderOrder = 10; scene.add(o); return o; };
    const glowRing = (r, tube) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), mat.glow()); o.renderOrder = 10; scene.add(o); return o; };
    const slotGlow = [0, 1].map(() => glowBox(0.075, 0.19, 0.012));
    const plRing = [0, 1].map(() => { const r = glowRing(0.04, 0.006); r.rotation.y = Math.PI / 2; return r; });
    const plCore = [0, 1].map(() => { const r = glowRing(0.04, 0.0022); r.rotation.y = Math.PI / 2; r.renderOrder = 11; return r; });
    const stopBars = [0, 1].map(() => glowBox(0.024, 0.024, 0.13));
    const stopCores = [0, 1].map(() => { const b = glowBox(0.009, 0.009, 0.1); b.renderOrder = 11; return b; });
    const monRing = glowRing(0.05, 0.006); monRing.rotation.y = Math.PI / 2;
    const fuseRing = glowRing(0.075, 0.008); fuseRing.rotation.y = Math.PI / 2;
    const fuseCore = glowRing(0.075, 0.0028); fuseCore.rotation.y = Math.PI / 2; fuseCore.renderOrder = 11;
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.06, 24, 16), mat.glow()); flash.renderOrder = 12; scene.add(flash);
    const pourRing = glowRing(0.16, 0.012), pourCore = glowRing(0.16, 0.004); pourCore.renderOrder = 11;
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPull = arrowMat(C.accent);
    const aPull = P.arrow(mPull, { shaft: 0.012, head: 0.034, headLength: 0.07 }); scene.add(aPull);
    const mUp = [arrowMat(C.accent), arrowMat(C.accent)];
    const aUp = mUp.map((m) => { const a = P.arrow(m, { shaft: 0.008, head: 0.024, headLength: 0.05 }); scene.add(a); return a; });
    for (const a of [aPull, ...aUp]) a.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['A HIDDEN'], [['KILL', 'accent'], ' SWITCH']];
    overlay.card({ lines: hookLines, from: 0, to: Math.min(2.5, tKill - 0.1), size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Hooks', color: C.cold, anchor: hookTip[0], at: [300, 560], from: tHooks, to: tSlide - 0.1 });
    overlay.label({ text: 'Slots', color: C.accent, anchor: () => V3(0.367, YH[0], ZF), at: [790, 520], from: tSlots - 0.05, to: T.press - 0.1 });
    overlay.label({ text: 'Switch', color: C.hot, anchor: () => V3(0.405, YH[0] - 0.19, 0.67), at: [790, 430], from: tSwitch, to: T.problem - 0.1 });
    overlay.label({ text: 'Fuse', color: C.air, anchor: () => V3(FUSE.x, FUSE.y, FMID), at: [800, 1010], from: tFuse - 0.05, to: T.loop - 0.1 });

    // ------------------------------------------------------------------ camera
    const A0 = { center: [0.02, -0.02, 0.5], width: 3.15, az: 40, el: 15 };
    const A_IN = { center: [0.3, 0.02, 0.8], width: 1.75, az: 52, el: 12 };
    const B_IN = { center: [0.44, -0.11, 0.66], width: 1.2, az: 84, el: 7 };
    const A_FR = { center: [-0.2, -0.02, 0.85], width: 3.0, az: 14, el: 9 };
    const B_LIFT = { center: [0.44, -0.1, 0.7], width: 1.2, az: 96, el: 7 };
    const A_PAY = { center: [-0.05, -0.02, 0.7], width: 3.25, az: 34, el: 14 };
    const B_TW = { center: [0.44, -0.12, 0.64], width: 1.2, az: 86, el: 7 };
    const shots = [
      [0, A0],
      [tShut - 0.3, { ...A0, center: [0.1, -0.01, 0.6], width: 2.9, az: 44 }, 'inOut'],
      [tSlots + 0.2, A_IN, 'inOut'],
      [T.press - 0.2, { ...A_IN, width: 1.7, az: 54 }, 'linear'],
      ...whipOut(T.press, { ...A_IN, width: 1.7, az: 54 }, 40),
      ...whipIn(T.press, B_IN, -45),
      [tSwitch, { ...B_IN, center: [0.44, -0.1, 0.64], width: 1.15, az: 88 }, 'inOut'],
      [T.problem - 0.2, { ...B_IN, center: [0.44, -0.1, 0.62], width: 1.17, az: 91 }, 'inOut'],
      ...whipOut(T.problem, { ...B_IN, center: [0.44, -0.1, 0.62], width: 1.17, az: 91 }, -40),
      ...whipIn(T.problem, A_FR, 45),
      [T.lift - 0.2, { ...A_FR, center: [-0.15, -0.02, 0.9], width: 2.85, az: 10 }, 'inOut'],
      ...whipOut(T.lift, { ...A_FR, center: [-0.15, -0.02, 0.9], width: 2.85, az: 10 }, 40),
      ...whipIn(T.lift, B_LIFT, -45),
      [tLet, { ...B_LIFT, center: [0.44, -0.08, 0.68], width: 1.12, az: 92 }, 'inOut'],
      [T.payoff - 0.2, { ...B_LIFT, center: [0.44, -0.07, 0.68], width: 1.08, az: 88 }, 'inOut'],
      ...whipOut(T.payoff, { ...B_LIFT, center: [0.44, -0.07, 0.68], width: 1.08, az: 88 }, -40),
      ...whipIn(T.payoff, A_PAY, 45),
      [T.twist - 0.2, { ...A_PAY, width: 3.35, az: 30 }, 'linear'],
      ...whipOut(T.twist, { ...A_PAY, width: 3.35, az: 30 }, 40),
      ...whipIn(T.twist, B_TW, -45),
      [tThird, { ...B_TW, center: [0.44, -0.14, 0.62], width: 1.14, az: 90 }, 'inOut'],
      [tFuse, { ...B_TW, center: [0.44, -0.1, 0.58], width: 1.05, az: 92 }, 'inOut'],
      [T.loop - 0.2, { ...B_TW, center: [0.44, -0.1, 0.58], width: 1.03, az: 93 }, 'linear'],
      ...whipOut(T.loop, { ...B_TW, center: [0.44, -0.1, 0.58], width: 1.03, az: 93 }, -40, 0.16),
      ...whipIn(T.loop, { ...A0, width: 3.1, az: 36 }, 45),
      [T.end, A0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const inSet = (t, a, b) => t >= a && t < b;

    // power: main line flowing, neutral flowing, the short; all three are functions of the switch states
    function power(t, st) {
      const up = plungerU(st, 0, t) < 0.75, lo = plungerU(st, 1, t) < 0.75;
      const switchedOn = t >= tPower && !(t >= T.loop);
      const blown = t >= tFuse + 0.08 && t >= T.twist && t < T.loop;
      const on = switchedOn && up && lo && !blown;
      const shortOn = t >= T.twist && t < T.loop && up && monitorU(st) > 0.5 && !blown;
      return { on, shortOn, blown, up, lo };
    }

    // when the turntable stops: the first moment the power is off after it came on (main run, and the replay)
    const firstOff = (a, b) => { for (let t = a; t < b; t += 1 / 120) if (!power(t, hookState(t)).on) return t; return b; };
    const tStopMain = firstOff(tPower + 0.1, T.twist);
    const tStopTwist = firstOff(T.twist + 0.05, T.loop);

    function update(t) {
      const st = hookState(t);
      const pw = power(t, st);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tPushes, 0.01, 0.3) + shake(t, tFuse + 0.08, 0.025, 0.4);
      sh.center = [sh.center[0] + k * 0.3, sh.center[1] + k * 0.4, sh.center[2] - k];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(1.8, sh.width * 0.9), [5, 7.5, 7]);

      // the glass move: control side solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      setOpacity(M.shellFade, solid); M.shellFade.depthWrite = false;
      setOpacity(M.panelFade, solid); M.panelFade.depthWrite = false;
      btnMat.opacity = 0.25 + 0.75 * solid; dispMat.opacity = 0.3 + 0.7 * solid;
      M.shellGhost.uniforms.uOpacity.value = 0.04 * (1 - solid);
      M.shellGhost.uniforms.uRim.value = 0.45 * (1 - solid) + 0.05;

      // door and hooks
      door.rotation.y = -st.phi;
      hookPiv.forEach((pv) => { pv.rotation.x = st.th; });

      // plungers (height follows the barb), monitor plunger
      for (let i = 0; i < 2; i++) {
        const u = plungerU(st, i, t);
        const top = YH[i] + lerp(PL_PRESSED, PL_FREE, u);
        const base = YH[i] - 0.13;
        plungers[i].scale.y = top - base; plungers[i].position.y = (top + base) / 2;
      }
      {
        const u = monitorU(st);
        const tip = YH[1] + MON_FREE + 0.03 * u, base = YH[1] + 0.07;
        monPl.scale.y = base - tip; monPl.position.y = (tip + base) / 2;
      }

      // fuse filament: whole, glowing white during the short, then broken
      {
        const L = FUSE.z1 - FUSE.z0 - 0.04;
        const brk = t >= T.twist && t < T.loop ? ramp(t, tFuse + 0.06, tFuse + 0.2, 'outCubic') : 0;
        const half = L / 2 - 0.035 * brk;
        filA.scale.y = half; filA.position.set(FUSE.x, FUSE.y + 0.01 * brk, FUSE.z0 + 0.02 + half / 2);
        filB.scale.y = half; filB.position.set(FUSE.x, FUSE.y - 0.008 * brk, FUSE.z1 - 0.02 - half / 2);
        filA.rotation.set(Math.PI / 2 + 0.5 * brk, 0, 0); filB.rotation.set(Math.PI / 2 - 0.4 * brk, 0, 0);
        const hot = t >= T.twist && t < T.loop ? window01(t, tBlows - 0.1, tFuse + 0.15, 0.2, 0.08) : 0;
        filMat.color.copy(col('#d9dde3')).lerp(col('#fff4d0').multiplyScalar(2.6), hot);
      }

      // wires: beads flow while powered
      const mainOn = pw.on;
      const amtMain = mainOn ? (t < T.twist ? clamp((t - tPower) / 0.5) : 1) : 0;
      for (const kk of ['L1', 'L2', 'L3', 'N1', 'N2']) beads[kk].update(t, { speed: 0.55, amount: amtMain });
      for (const kk of ['L1', 'L2', 'S1', 'S2']) shortBeads[kk].update(t, { speed: 2.2, amount: pw.shortOn ? 1 : 0 });
      for (const kk of ['L1', 'L2']) if (pw.shortOn) beads[kk].visible = false;

      // microwaves in the cavity while the oven runs; the hypothetical pour in "problem"
      const running = mainOn;
      inWaves.forEach((f, i) => f.update(t, { speed: 0.35, amount: running ? 1 : 0, phase: i * 0.17 }));
      const pour = inSet(t, T.problem, T.lift) ? ramp(t, tOpened + 0.3, tPour, 'linear') : 0;
      outWaves.forEach((f, i) => f.update(t, { speed: 0.4, amount: pour, phase: i * 0.21 }));
      turn.rotation.y = t < tPower || t >= T.loop ? 0 : t < T.twist ? 0.6 * (Math.min(t, tStopMain) - tPower) : 0.6 * (Math.min(t, tStopTwist) - T.twist);

      // ghost door: swings open in the hypothetical
      {
        const a = inSet(t, T.problem, T.lift) ? window01(t, tOpened - 0.1, T.lift, 0.2, 0.25) : 0;
        ghostDoor.visible = a > 0.01;
        gdMat.uniforms.uOpacity.value = 0.12 * a; gdMat.uniforms.uRim.value = 0.75 * a;
        ghostDoor.rotation.y = -32 * DEG * ramp(t, tOpened - 0.05, tPour, 'inOut');
        const ra = inSet(t, T.problem, T.lift) ? window01(t, tPour - 0.05, T.lift, 0.12, 0.2) : 0;
        const pc = V3(-0.2, 0.0, 1.35);
        show(pourRing, 0.9 * ra); show(pourCore, 0.85 * ra);
        pourRing.position.copy(pc); pourCore.position.copy(pc);
        pourRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tPour + 0.1, 0.4) + 0.6 * pulse(t, tOnto + 0.1, 0.4)); pourCore.material.color.copy(WHITE);
      }

      // part glows
      M.hook.emissiveIntensity = 0.06 + 0.9 * pulse(t, tHooks + 0.15, 0.5) + 0.35 * window01(t, tHooks, tShut, 0.2, 0.4) + 0.7 * pulse(t, tKill + 0.1, 0.45)
        + 0.6 * pulse(t, tPushes, 0.4) + 0.8 * pulse(t, tLift + 0.15, 0.5) + 0.35 * window01(t, tLift, tSwitches + 0.4, 0.2, 0.3)
        + 0.5 * (t >= T.payoff && t < T.twist ? window01(t, tOpens - 0.2, T.twist, 0.2, 0.1) : 0);
      M.hook.emissive.copy(col(C.cold));
      M.switchBody.emissiveIntensity = 0.05 + 0.9 * pulse(t, tSwitch + 0.12, 0.5) + 0.3 * window01(t, tSwitch, T.problem, 0.2, 0.2)
        + 0.6 * pulse(t, tSwitches + 0.1, 0.45) + 0.8 * pulse(t, tThird + 0.15, 0.45);
      M.handle.emissive.copy(col(C.accent));
      M.handle.emissiveIntensity = 0.9 * (inSet(t, T.lift, T.payoff) ? window01(t, tOpen - 0.1, tLet + 0.3, 0.12, 0.3) : inSet(t, T.twist, T.loop) ? window01(t, tSticks + 0.3, tThird + 0.3, 0.12, 0.3) : 0);
      M.fuseCap.emissiveIntensity = 0.06 + 0.9 * pulse(t, tFuse + 0.1, 0.5) + 0.3 * (t >= T.twist && t < T.loop ? window01(t, tFuse, T.loop, 0.2, 0.15) : 0);

      // slots: yellow on "slots"
      const sa = window01(t, tSlots - 0.1, T.press - 0.05, 0.12, 0.15);
      slotGlow.forEach((g, i) => {
        show(g, 0.85 * sa); g.position.set(0.367, YH[i] - 0.01, ZF + 0.004);
        g.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tSlots + 0.1, 0.4));
      });

      // plunger rings: green "closed" on "closed"; red "open" on "let go"; the stuck one red in the twist
      for (let i = 0; i < 2; i++) {
        const ring = plRing[i], core = plCore[i];
        let a = 0, c = GREEN, cored = false, boost = 1;
        const g = window01(t, tClosed - 0.05, tPower + 0.4, 0.12, 0.3);
        if (g > 0) { a = g; c = GREEN; boost = 1 + 0.6 * pulse(t, tClosed + 0.05, 0.4); }
        const r = inSet(t, T.lift, T.payoff) ? window01(t, tLet + 0.35, T.payoff, 0.1, 0.1) * (plungerU(st, i, t) > 0.8 ? 1 : 0) : 0;
        if (r > 0) { a = r; c = RED; cored = true; boost = 1 + 0.8 * pulse(t, tSwitches + 0.1, 0.4); }
        if (i === 0 && inSet(t, T.twist, T.loop)) { const w = window01(t, tSticks - 0.05, T.loop, 0.12, 0.12); if (w > 0) { a = w; c = RED; cored = true; boost = 1 + 0.9 * pulse(t, tSticks + 0.15, 0.4); } }
        const p = V3(HOOK_X + 0.035, YH[i] + PL_PRESSED - 0.012, PL_Z);
        show(ring, 0.9 * a); ring.position.copy(p); ring.material.color.copy(c).multiplyScalar(boost);
        show(core, cored ? 0.85 * a : 0); core.position.copy(p); core.material.color.copy(WHITE);
      }

      // red stop bars across the wires at the switches: "the power is cut"
      for (let i = 0; i < 2; i++) {
        const a = inSet(t, T.lift, T.payoff) ? window01(t, tCutW - 0.1, T.payoff, 0.1, 0.1) : 0;
        const p = i === 0 ? V3(WX + 0.012, 0.235, 0.53) : V3(WX + 0.012, -0.62, 0.49);
        show(stopBars[i], 0.9 * a); show(stopCores[i], 0.85 * a);
        stopBars[i].position.copy(p); stopCores[i].position.copy(p).add(V3(0.012, 0, 0));
        stopBars[i].rotation.set(0.6, 0, 0); stopCores[i].rotation.set(0.6, 0, 0);
        stopBars[i].scale.set(1, 1, 1); stopBars[i].material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tCutW + 0.05, 0.4)); stopCores[i].material.color.copy(WHITE);
      }

      // monitor switch ring (orange) on "third"; fuse ring red on "blows/fuse", green on "on purpose"
      {
        const a = inSet(t, T.twist, T.loop) ? window01(t, tThird + 0.05, tBlows + 0.2, 0.1, 0.2) : 0;
        show(monRing, 0.9 * a); monRing.position.set(HOOK_X + 0.04, YH[1] + 0.12, 0.755);
        monRing.material.color.copy(col(C.hot).multiplyScalar(2.2)).multiplyScalar(1 + 0.7 * pulse(t, tThird + 0.15, 0.4));
        const fr = inSet(t, T.twist, T.loop) ? window01(t, tFuse + 0.1, T.loop, 0.1, 0.1) : 0;
        const green = ramp(t, tPurpose - 0.1, tPurpose + 0.15, 'linear');
        show(fuseRing, 0.9 * fr); fuseRing.position.set(FUSE.x + 0.03, FUSE.y, FMID);
        fuseRing.material.color.copy(RED).lerp(GREEN, green).multiplyScalar(1 + 0.8 * pulse(t, tFuse + 0.15, 0.4) + 0.7 * pulse(t, tPurpose + 0.1, 0.45));
        show(fuseCore, 0.85 * fr * (1 - green)); fuseCore.position.copy(fuseRing.position); fuseCore.material.color.copy(WHITE);
        const fl = inSet(t, T.twist, T.loop) ? pulse(t, tFuse + 0.08, 0.3) : 0;
        show(flash, 0.9 * fl); flash.position.set(FUSE.x + 0.02, FUSE.y, FMID); flash.scale.setScalar(0.6 + 2.2 * fl);
        flash.material.color.copy(col('#fff4d0').multiplyScalar(2.4));
      }

      // the pull on the handle ("open"), in B; up arrows on the hooks ("lift"), in B
      {
        const a = inSet(t, T.lift, T.payoff) ? window01(t, tOpen - 0.1, tLet + 0.4, 0.15, 0.3) : (inSet(t, T.twist, T.loop) ? window01(t, tSticks + 0.3, tThird + 0.4, 0.15, 0.3) : 0);
        mPull.opacity = a; aPull.visible = false;  // the pull is shown by the glowing handle (an arrow would leave the frame)
        if (aPull.visible) {
          const t0 = inSet(t, T.twist, T.loop) ? tSticks + 0.3 : tOpen - 0.1;
          aPull.setFromTo([0.47, 0.05, DOOR_T + ZF + 0.12], [0.47, 0.05, DOOR_T + ZF + 0.27], ramp(t, t0, t0 + 0.4, 'outCubic'));
        }
        const ua = inSet(t, T.lift, T.payoff) ? window01(t, tLift - 0.1, tSwitches + 0.3, 0.15, 0.3) : 0;
        for (let i = 0; i < 2; i++) {
          mUp[i].opacity = ua; aUp[i].visible = ua > 0.01;
          if (aUp[i].visible) aUp[i].setFromTo([0.43, YH[i] + 0.06, 0.66], [0.43, YH[i] + 0.2, 0.66], ramp(t, tLift - 0.1, tLift + 0.3, 'outCubic'));
        }
      }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'slide', -17, { dur: 1.6 });                       // the door swinging
    SND(tHooks + 0.1, 'pop', -13, { pitch: 1.15 });
    SND(tKill + 0.1, 'tick', -12, { pitch: 1.3 });
    SND(tSlide, 'slide', -13, { dur: 0.6 });
    SND(tSlots, 'pop', -11);
    // hooks ride over the catches; the snap behind them
    { let prev = rideLift(sOf(doorPhi(T.part))); for (let t = T.part; t < tPushes + 0.2; t += 1 / 120) { const s = sOf(doorPhi(t)); const r = s < 0.25 ? rideLift(s) : 0; if (r > 0.02 && prev <= 0.02) SND(t, 'tick', -15, { pitch: 0.9 }); if (r < 0.02 && prev >= 0.02) { SND(t, 'click', -7, { pitch: 1.2 }); SND(t + 0.04, 'click', -10, { pitch: 1.0 }); } prev = r; } }
    cutWhoosh(T.press);
    SND(tSwitch, 'pop', -11, { pitch: 1.05 });
    SND(tClosed + 0.05, 'tick', -10, { pitch: 1.4 });
    SND(tPower, 'turn', -13, { dur: 0.8, pitch: 0.7 });
    cutWhoosh(T.problem);
    SND(tOpened, 'slide', -14, { dur: 0.6 });
    SND(tPour + 0.1, 'buzz', -12);
    cutWhoosh(T.lift);
    SND(tOpen, 'slide', -16, { dur: 0.4 });
    SND(tLift + 0.1, 'click', -10, { pitch: 0.9 });
    // plungers pop free
    { let prev = [false, false]; for (let t = T.lift; t < T.payoff; t += 1 / 120) { const st = hookState(t); for (let i = 0; i < 2; i++) { const f = plungerU(st, i, t) > 0.8; if (f && !prev[i]) SND(t, 'tick', -9, { pitch: 1.2 + 0.15 * i }); prev[i] = f; } } }
    SND(tCutW + 0.12, 'thunk', -10);
    cutWhoosh(T.payoff);
    SND(tDoor + 0.1, 'slide', -13, { dur: 0.9 });
    SND(tOpens + 0.3, 'ding', -12);
    cutWhoosh(T.twist);
    SND(tSticks + 0.15, 'buzz', -13);
    SND(tThird + 0.1, 'click', -8, { pitch: 1.1 });
    SND(tBlows, 'buzz', -11);
    SND(tFuse + 0.08, 'clunk', -8);
    SND(tPurpose + 0.1, 'ding', -13, { pitch: 1.2 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.2, 'slide', -15, { dur: 1.2 });

    return { update, sounds };
  },
};
