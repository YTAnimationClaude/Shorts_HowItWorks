// Episode 003 — the sliding hook on a tape measure.
// Two "sets" share the stage and are cut between with a whip-pan:
//   whole   — the tape measure: glass case with the coiled blade, the blade, the hook and its two rivets
//   section — the end of the tape sliced lengthwise through one rivet: hook plate and tab, the slot round
//             the rivet, the blade's zero point (a glowing line), a board edge or a wall to measure from
// Geometry of the slide (both sets): in blade coordinates the blade tip is at x = 0 and the tape's zero
// point is one hook-thickness beyond it (x = -HT). The hook's offset h runs from 0 (pushed in: tab's inner
// face touches the blade tip, its OUTSIDE face is on zero) to -HT (pulled out: rivet at the far end of the
// slot, its INSIDE face is on zero). Everything is a pure function of time; cues come from timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, invLerp, ease, window01, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, edge: cue('edge'), wall: cue('wall') - 0.08,
      payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop:the') - 0.02, end: duration,
    };
    const inWhole = (t) => t < T.problem || (t >= T.payoff && t < T.twist) || t >= T.loop;
    const phase = (t) => (t < T.part ? 'hook' : t < T.problem ? 'part' : t < T.edge - 0.12 ? 'problem' : t < T.wall ? 'edge' : t < T.payoff ? 'wall' : t < T.twist ? 'payoff' : t < T.loop ? 'twist' : 'loop');

    // section-set beats
    const tLift = [T.edge - 0.12, cue('edge:over') + 0.05];                // tape lifts, board slides in
    const tDown = [cue('edge:over') + 0.05, cue('edge:edge') + 0.25];       // tape lowered: tab over the edge
    const tPull = [cue('edge:pull') - 0.06, cue('edge:out') + 0.16];        // the pull
    const tPush = [cue('wall:push') + 0.12, cue('wall:in') + 0.12];         // the push
    const tBack = [cue('twist:slides') - 0.1, cue('twist:exactly') + 0.15]; // off the wall again
    const tFlick = [cue('twist:slides') + 0.15, cue('twist:exactly') + 0.1];// the hook slides out
    const tTight = cue('twist:rivet') + 0.08;                               // rivet squeezed tight
    const tPush2 = [cue('twist:and') - 0.08, cue('twist:those') + 0.02];   // push again: the hook can't slide in
    const tOff = tPush2[1];                                                 // zero stops short of the wall: red
    const tVerdict = cue('twist:off') + 0.12;                               // the verdict pulse, just after "off"
    const tZeroEdge = cue('edge.end') - 0.06, tZeroWall = cue('wall.end') - 0.06, tTrue = cue('payoff.end') - 0.04;

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const CASE = '#5c6474', BLADE = '#ece5cf', BLADE_CUT = '#fbf6e8', HOOK_CUT = '#9ad4ff', WOOD = '#9b7a55', WALL = '#4f5666';
    const hookMat = () => mat.signal(C.cold, 0.16);
    const M = {
      blade: mat.plastic(BLADE, 0.42),
      bladeBack: withClip(mat.plastic(BLADE, 0.42, { side: THREE.DoubleSide }), clipBack),
      bladeGlass: withClip(mat.ghost('#fff3d6', 0.04, 0.4), clipFront),
      bladeCut: mat.cut(BLADE_CUT),
      tick: mat.plastic('#22262e', 0.6),
      rivet: mat.metal('#c9ced6', 0.26),
      hookBack: withClip(mat.signal(C.cold, 0.16), clipBack),
      hookGlass: withClip(mat.ghost('#9fd8ff', 0.05, 0.45), clipFront),
      hookCut: mat.cut(HOOK_CUT),
      caseBack: withClip(mat.metal(CASE, 0.4, { side: THREE.DoubleSide }), clipBack),
      caseFront: withClip(mat.metal(CASE, 0.4, { transparent: true }), clipFront),
      caseGlass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      caseCut: mat.cut('#8b95a8'),
      coil: mat.plastic(BLADE, 0.45, { side: THREE.DoubleSide }),
      hub: mat.metal('#3d434f', 0.4),
      wood: mat.plastic(WOOD, 0.75),
      wall: mat.plastic(WALL, 0.85),
    };
    const glow = mat.glow;
    const GREEN = col(C.go).multiplyScalar(2.2), RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#fff1c9').multiplyScalar(1.2);
    const YELLOW = col(C.accent).multiplyScalar(2.0);
    const glowBox = (w, h, d, color = WHITE) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), glow()); m.material.color.copy(color); m.renderOrder = 10; return m; };
    const boxAt = (x0, x1, y0, y1, z0, z1, material) => { const m = P.mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), material); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m; };
    const stadium = (cx, cs, half, r, seg = 14) => {    // slot outline in the plate's (x, s) plane
      const pts = [];
      for (let i = 0; i <= seg; i++) { const a = -Math.PI / 2 + (i / seg) * Math.PI; pts.push([cx + half + Math.cos(a) * r, cs + Math.sin(a) * r]); }
      for (let i = 0; i <= seg; i++) { const a = Math.PI / 2 + (i / seg) * Math.PI; pts.push([cx - half + Math.cos(a) * r, cs + Math.sin(a) * r]); }
      return pts;
    };
    /** Hook plate: a flat plate with two slots, extruded upward (y) from y0 by thickness th. Shape s maps to world z = -s. */
    const plate = (x0, x1, s0, s1, slots, th, material, bevel = 0) => {
      const m = P.extrude([[x0, s0], [x1, s0], [x1, s1], [x0, s1]], th, material, { holes: slots, bevel });
      m.rotation.x = -Math.PI / 2; m.position.y = th / 2;
      return m;
    };

    // =================================================================== WHOLE SET (the tape measure)
    const HA = 0.075, WA = 0.5, BA = 0.022, YA = -0.4, TABA = 0.21, PLA = 0.36, XRA = 0.16, SRA = 0.034, ZRA = 0.12;
    const TIPA = -1.3;                                   // blade tip x (world)
    const CX = 1.05, RO = 0.58, CY = YA + RO - BA;        // coil centre and outer radius
    const whole = new THREE.Group(); scene.add(whole);
    const W = {};
    {
      // case: back half solid (open toward us), front half: solid skin that dissolves + glass
      const caseBox = (m) => { const b = P.box(1.5, 1.5, 0.66, m, 0.22); b.position.set(CX, CY, 0); return b; };
      whole.add(caseBox(M.caseBack));
      W.caseFront = caseBox(M.caseFront); whole.add(W.caseFront);
      const g = caseBox(M.caseGlass); g.castShadow = false; whole.add(g);
      const outer = P.roundRect(CX - 0.75, CY - 0.75, CX + 0.75, CY + 0.75, 0.22), inner = P.roundRect(CX - 0.69, CY - 0.69, CX + 0.69, CY + 0.69, 0.17);
      const rim = new THREE.Shape(outer.map(([x, y]) => new THREE.Vector2(x, y)));
      rim.holes.push(new THREE.Path(inner.map(([x, y]) => new THREE.Vector2(x, y))));
      const rimMesh = P.mesh(new THREE.ShapeGeometry(rim, 12), M.caseCut, { cast: false }); whole.add(rimMesh);
      // the coiled blade and its hub
      for (let r = 0.17; r <= RO + 1e-6; r += 0.034) {
        const ring = P.mesh(new THREE.CylinderGeometry(r, r, WA, 72, 1, true), M.coil); ring.rotation.x = Math.PI / 2; ring.position.set(CX, CY, 0); whole.add(ring);
      }
      const hub = P.mesh(new THREE.CylinderGeometry(0.15, 0.15, WA + 0.06, 48), M.hub); hub.rotation.x = Math.PI / 2; hub.position.set(CX, CY, 0); whole.add(hub);
      // blade (fixed in this set) with its scale
      whole.add(boxAt(TIPA, CX, YA - BA, YA, -WA / 2, WA / 2, M.blade));
      for (let k = 0; TIPA + PLA + 0.06 + k * 0.08 < CX - 0.75; k++) {
        const x = TIPA + PLA + 0.06 + k * 0.08, L = k % 5 === 0 ? 0.2 : 0.11;
        whole.add(boxAt(x - 0.006, x + 0.006, YA, YA + 0.002, WA / 2 - L, WA / 2 - 0.02, M.tick));
      }
      // rivets (fixed to the blade): domed heads on top of the hook plate
      W.rivetMat = mat.metal('#c9ced6', 0.26);
      W.rivets = [-ZRA, ZRA].map((z) => { const r = P.mesh(new THREE.SphereGeometry(0.052, 32, 16), W.rivetMat); r.scale.y = 0.5; r.position.set(TIPA + XRA, YA + HA, z); whole.add(r); return r; });
      // hook: plate with two slots + tab, moves as one
      W.hook = new THREE.Group(); whole.add(W.hook);
      const slotsA = [stadium(XRA + HA / 2, ZRA, HA / 2, SRA), stadium(XRA + HA / 2, -ZRA, HA / 2, SRA)];
      W.hookMat = hookMat();
      W.hook.add(plate(-HA, PLA, -WA / 2, WA / 2, slotsA, HA, W.hookMat, 0.006));
      W.hook.add(boxAt(-HA, 0, -TABA, HA, -WA / 2 - 0.03, WA / 2 + 0.03, W.hookMat));
      // glowing slot outlines ("slots")
      W.slotGlow = [ZRA, -ZRA].map((s) => {
        const o = stadium(XRA + HA / 2, s, HA / 2, SRA + 0.022), i = stadium(XRA + HA / 2, s, HA / 2, SRA + 0.004);
        const sh = new THREE.Shape(o.map(([x, y]) => new THREE.Vector2(x, y))); sh.holes.push(new THREE.Path(i.slice().reverse().map(([x, y]) => new THREE.Vector2(x, y))));
        const m = new THREE.Mesh(new THREE.ShapeGeometry(sh), glow()); m.rotation.x = -Math.PI / 2; m.position.y = HA + 0.004; m.renderOrder = 10; W.hook.add(m); return m;
      });
      W.hook.position.y = YA;
      // "slide along the blade": a double arrow above the hook
      const am = glow(); am.color.copy(YELLOW);
      W.arrows = [P.arrow(am, { shaft: 0.014, head: 0.04, headLength: 0.09 }), P.arrow(am, { shaft: 0.014, head: 0.04, headLength: 0.09 })];
      W.arrowMat = am; W.arrows.forEach((a) => { a.traverse((o) => { o.renderOrder = 11; }); whole.add(a); });
      // payoff: a wall, the zero line on it and the measurement arrow
      W.wall = boxAt(-3.4, TIPA - HA, -1.15, 1.15, -1.0, 0.55, M.wall); whole.add(W.wall);
      W.zero = glowBox(0.02, 0.62, 0.01, GREEN); W.zero.position.set(TIPA - HA, YA - 0.08, 0.3); whole.add(W.zero);
      const mm = glow(); mm.color.copy(GREEN); W.measureMat = mm;
      W.measure = P.arrow(mm, { shaft: 0.018, head: 0.055, headLength: 0.12 }); W.measure.traverse((o) => { o.renderOrder = 11; }); whole.add(W.measure);
    }

    // =================================================================== SECTION SET (sliced through one rivet)
    const HT = 0.1, BT = 0.03, TAB = 0.4, PL = 0.95, XR = 0.5, RR = 0.045, LEN = 7;
    const Z_A = -0.6, Z_B = 0.2;                         // blade spans z from Z_A to Z_B; rivets at z = 0 and z = -0.4
    const SL0 = XR - RR - 0.004, SL1 = XR + RR + HT + 0.004;  // slot ends in hook coordinates
    const sect = new THREE.Group(); scene.add(sect);
    const S = {};
    {
      // blade
      S.blade = new THREE.Group(); sect.add(S.blade);
      S.blade.add(boxAt(0, LEN, -BT, 0, Z_A, Z_B, M.bladeBack));
      const bg = boxAt(0, LEN, -BT, 0, Z_A, Z_B, M.bladeGlass); bg.castShadow = false; S.blade.add(bg);
      S.blade.add(P.cutFace([[0, -BT, XR - RR, 0], [XR + RR, -BT, LEN, 0]], M.bladeCut, 0));
      for (let k = 0; k < 26; k++) {
        const x = -HT + 1.125 + k * 0.125, L = k % 4 === 0 ? 0.42 : 0.24;
        S.blade.add(boxAt(x - 0.008, x + 0.008, 0, 0.003, Z_A + 0.03, Z_A + 0.03 + L, M.tick));
      }
      // rivets: shank through the blade and the slot, domed head above the plate, a small tail below
      for (const z of [0, -0.4]) {
        const shank = P.mesh(new THREE.CylinderGeometry(RR, RR, HT + BT + 0.02, 32), M.rivet); shank.position.set(XR, (HT - BT - 0.02) / 2 + 0.0, z); S.blade.add(shank);
        const head = P.mesh(new THREE.SphereGeometry(0.085, 32, 16), M.rivet); head.scale.y = 0.45; head.position.set(XR, HT, z); S.blade.add(head);
        const tail = P.mesh(new THREE.SphereGeometry(0.065, 32, 16), M.rivet); tail.scale.y = 0.3; tail.position.set(XR, -BT, z); S.blade.add(tail);
      }
      // the rivet squeezed tight (twist): a red ring with a white core round the head
      S.lock = new THREE.Group(); S.lock.position.set(XR, HT + 0.03, 0); S.blade.add(S.lock);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.02, 12, 64), glow()); ring.material.color.copy(RED); ring.rotation.x = Math.PI / 2; ring.renderOrder = 10;
      const core = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.008, 10, 64), glow()); core.material.color.setScalar(1.6); core.rotation.x = Math.PI / 2; core.renderOrder = 11;
      S.lock.add(ring, core); S.lockMats = [ring.material, core.material];

      // hook: plate (two slots) + tab; back half solid, front half glass, flat cut face at z = 0
      S.hook = new THREE.Group(); sect.add(S.hook);
      const slotsB = [stadium(XR + HT / 2, 0, HT / 2, RR + 0.004), stadium(XR + HT / 2, 0.4, HT / 2, RR + 0.004)];
      S.hook.add(plate(-HT, PL, -Z_B, -Z_A, slotsB, HT, M.hookBack));
      const pg = plate(-HT, PL, -Z_B, -Z_A, slotsB, HT, M.hookGlass); pg.castShadow = false; S.hook.add(pg);
      S.hook.add(boxAt(-HT, 0, -TAB, 0.001, Z_A, Z_B, M.hookBack));
      const tg = boxAt(-HT, 0, -TAB, 0.001, Z_A, Z_B, M.hookGlass); tg.castShadow = false; S.hook.add(tg);
      S.hook.add(P.cutFace([[-HT, -TAB, 0, HT], [0, 0, SL0, HT], [SL1, 0, PL, HT]], M.hookCut, 0.001));
      // the two faces of the tab
      S.inner = glowBox(0.016, TAB, 0.01, YELLOW); S.inner.position.set(0.008, -TAB / 2, 0.24); S.hook.add(S.inner);
      S.outer = glowBox(0.016, TAB + HT, 0.01, YELLOW); S.outer.position.set(-HT - 0.008, (HT - TAB) / 2, 0.24); S.hook.add(S.outer);
      // dimension brackets: the tab's thickness, and the free length of the slot (the travel)
      const bracket = (x0, x1, y) => {
        const g = new THREE.Group();
        const bar = glowBox(x1 - x0, 0.024, 0.01, YELLOW); bar.position.set((x0 + x1) / 2, y, 0.24);
        const a = glowBox(0.02, 0.11, 0.01, YELLOW); a.position.set(x0, y - 0.03, 0.24);
        const b = glowBox(0.02, 0.11, 0.01, YELLOW); b.position.set(x1, y - 0.03, 0.24);
        g.add(bar, a, b); g.mats = [bar.material, a.material, b.material]; return g;
      };
      S.thick = bracket(-HT, 0, HT + 0.2); S.hook.add(S.thick);
      S.travel = bracket(SL0, SL0 + HT, HT + 0.2); S.hook.add(S.travel);

      // the tape's zero point: a glowing line that rides with the blade
      S.zero = glowBox(0.018, 1.0, 0.01, WHITE); S.zero.position.set(0, -0.15, 0.26); sect.add(S.zero);
      // red gap between the wall and zero (twist)
      S.gap = new THREE.Group(); sect.add(S.gap);
      S.gapBar = glowBox(1, 0.06, 0.01, RED); S.gapCore = glowBox(1, 0.02, 0.01, col('#ffffff').multiplyScalar(1.6)); S.gapCore.position.z = 0.005; S.gapCore.renderOrder = 11;
      S.gap.add(S.gapBar, S.gapCore); S.gap.position.set(0, 0.42, 0.27);

      // things to measure from
      // (sliced at z = 0 like the tape, so they never stand in front of the cut)
      S.board = new THREE.Group(); sect.add(S.board);
      S.board.add(boxAt(-1.6, 1.6, -0.48, -BT - 0.02, -0.85, 0, M.wood), P.cutFace([[-1.6, -0.48, 1.6, -BT - 0.02]], mat.cut('#c4a57f'), 0.001));
      S.wall = new THREE.Group(); sect.add(S.wall);
      S.wall.add(boxAt(-1.5, 0, -1.0, 1.0, -1.2, 0, M.wall), P.cutFace([[-1.5, -1.0, 0, 1.0]], mat.cut('#7d8697'), 0.001));
    }
    stage.floor.position.y = -1.45;

    // ------------------------------------------------------------------ motion
    // whole set: s = how far the hook is pulled out (0 in .. 1 out)
    const sKeys = [
      [0, 0.5], [0.3, 1, 'inOutSine'], [0.75, 0, 'inOutSine'], [1.25, 1, 'inOutSine'], [1.8, 0, 'inOutSine'],
      [cue('hook:moves') + 0.05, 0], [cue('hook:moves') + 0.4, 1, 'inOutSine'], [cue('hook:purpose') + 0.05, 0, 'inOutSine'], [cue('hook:purpose') + 0.45, 1, 'inOutSine'],
      [cue('part:slide') - 0.05, 1], [cue('part:slide') + 0.3, 0, 'inOutSine'], [cue('part:the') - 0.1, 1, 'inOutSine'], [cue('part:blade') + 0.15, 0, 'inOutSine'],
      [T.payoff, 0], [T.twist, 0],
      [T.loop, 1], [cue('loop:next') + 0.05, 1], [cue('loop:time') + 0.25, 0, 'inOutSine'], [cue('loop:hook') + 0.05, 1, 'inOutSine'], [T.end - 0.38, 0, 'inOutSine'], [T.end, 0.5, 'inOutSine'],
    ];
    const sWhole = (t) => kf(t, sKeys);

    // section set: blade position bx, lift ly, hook offset h (0 .. -HT)
    const pullBx = (t) => tween(t, tPull[0], tPull[1], -0.38, HT, 'inQuad');     // a hand pull: speeds up, stops dead
    const pushBx = (t) => tween(t, tPush[0], tPush[1], 0.55, HT, 'inQuad');
    function sectState(t) {
      let bx = 0.05, ly = 0, h = -HT / 2, board = 4, wall = false, locked = false;
      if (t < T.edge - 0.12) {                                  // "problem": the hook, loose, a small wobble
        h = -HT / 2 - (HT / 2) * Math.sin((t - T.problem) * 2.2) * 0.9;
      } else if (t < T.wall) {                                  // "edge"
        const u = ramp(t, tLift[0], tLift[1]);
        board = lerp(3.2, 0, ramp(t, tLift[0], tLift[1] + 0.05, 'outCubic'));
        ly = 0.55 * u * (1 - ramp(t, tDown[0], tDown[1], 'inOutSine'));
        const h0 = -HT / 2 - (HT / 2) * Math.sin((tLift[0] - T.problem) * 2.2) * 0.9;
        bx = lerp(0.05, -0.38, u);
        h = lerp(h0, 0, u);
        if (t >= tPull[0]) { bx = pullBx(t); h = Math.min(0, -bx); }
        board = Math.max(0, board);
      } else if (t < T.twist) {                                  // "wall" (and the payoff, which is in the other set)
        wall = true; board = 4;
        bx = pushBx(t);
        const hx = Math.max(bx - HT, HT); h = hx - bx;
      } else {                                                   // "twist"
        wall = true; board = 4;
        bx = tween(t, tBack[0], tBack[1], HT, 0.42, 'inOutSine');
        h = -HT * ramp(t, tFlick[0], tFlick[1], 'inOutSine');
        if (t >= tTight) {
          locked = true; h = -HT;
          bx = tween(t, tPush2[0], tPush2[1], 0.42, 2 * HT, 'inQuad');
        }
      }
      return { bx, ly, h, board, wall, locked };
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY THE HOOK'], [['WOBBLES', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:broken') + 0.45, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const wv = (obj, x, y, z) => () => obj.localToWorld(new THREE.Vector3(x, y, z));
    overlay.label({ text: 'Hook', color: C.cold, anchor: wv(W.hook, -HA / 2, -TABA * 0.6, WA / 2 + 0.03), at: [250, 1080], from: cue('hook:broken') + 0.55, to: T.part - 0.25 });
    overlay.label({ text: 'Rivet', color: '#d5dbe4', anchor: () => W.rivets[1].position.clone().add(new THREE.Vector3(0, 0.02, 0)), at: [250, 520], from: cue('part:riveted') - 0.08, to: T.problem - 0.25 });
    overlay.label({ text: 'Slot', anchor: wv(W.hook, XRA + HA + SRA - 0.01, HA, -ZRA), at: [810, 1050], from: cue('part:slots') - 0.08, to: T.problem - 0.25 });
    overlay.label({ text: 'Zero', color: C.go, anchor: () => S.zero.position.clone().add(new THREE.Vector3(0, 0.42, 0)), at: [800, 470], from: cue('edge:zero') - 0.05, to: T.wall - 0.25 });
    overlay.label({ text: 'Reads short', color: C.stop, anchor: () => S.gap.position.clone().add(new THREE.Vector3(HT / 2, 0, 0)), at: [300, 1060], from: tOff + 0.1, to: T.loop - 0.2 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.2, 0.1, 0], width: 4.5, az: -18, el: 13 };
    const HOOKA = [TIPA + 0.12, YA + 0.02, 0];
    const shots = [
      [0, OPEN],
      [1.45, { center: [0.22, 0.05, 0], width: 4.1, az: -10, el: 15 }, 'outCubic'],
      ...whipOut(T.part, { center: [0.1, 0.0, 0], width: 3.8, az: -5, el: 17 }, -40),
      ...whipIn(T.part, { center: HOOKA, width: 1.55, az: -30, el: 38 }, 45),
      [cue('part:slots'), { center: HOOKA, width: 1.45, az: -19, el: 42 }, 'linear'],
      [cue('part:slide') + 0.2, { center: HOOKA, width: 1.6, az: -6, el: 34 }, 'inOut'],
      ...whipOut(T.problem, { center: HOOKA, width: 1.62, az: -3, el: 33 }, 40),
      ...whipIn(T.problem, { center: [0.32, 0.0, 0], width: 1.9, az: -14, el: 8 }, -45),
      [cue('problem:both'), { center: [0.25, 0.0, 0], width: 1.75, az: -6, el: 7 }, 'linear'],
      [cue('edge:over'), { center: [0.2, 0.1, 0], width: 2.15, az: -2, el: 9 }, 'inOut'],
      [cue('edge:pull'), { center: [0.15, -0.04, 0], width: 2.35, az: 4, el: 9 }, 'inOut'],
      [cue('edge:inside'), { center: [0.08, -0.08, 0], width: 1.85, az: 8, el: 7 }, 'inOut'],
      ...whipOut(T.wall, { center: [0.08, -0.08, 0], width: 1.8, az: 10, el: 7 }, 40),
      ...whipIn(T.wall, { center: [0.22, 0.0, 0], width: 2.15, az: 16, el: 9 }, -45),
      [cue('wall:outside'), { center: [0.1, -0.04, 0], width: 1.8, az: 8, el: 7 }, 'inOut'],
      ...whipOut(T.payoff, { center: [0.1, -0.04, 0], width: 1.76, az: 6, el: 7 }, 40),
      ...whipIn(T.payoff, { center: [-0.05, 0.05, 0], width: 4.3, az: 20, el: 14 }, -45),
      [cue('payoff:measurement'), { center: [-0.1, 0.0, 0], width: 4.0, az: 14, el: 13 }, 'linear'],
      ...whipOut(T.twist, { center: [-0.12, 0.0, 0], width: 3.9, az: 12, el: 13 }, -40),
      ...whipIn(T.twist, { center: [0.32, 0.02, 0], width: 1.95, az: 12, el: 8 }, 45),
      [cue('twist:rivet') - 0.1, { center: [0.32, 0.02, 0], width: 1.85, az: 6, el: 9 }, 'linear'],
      [cue('twist:rivet') + 0.4, { center: [0.28, -0.02, 0], width: 1.75, az: -6, el: 10 }, 'inOut'],
      [cue('twist:off'), { center: [0.2, -0.04, 0], width: 1.78, az: -10, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [0.2, -0.04, 0], width: 1.75, az: -12, el: 8 }, -40),
      ...whipIn(T.loop, { center: [0.1, 0.05, 0], width: 3.9, az: -8, el: 12 }, 45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const setGlow = (m, c, a) => { m.color.copy(c); m.opacity = a; m.visible = a > 0.01; };

    function update(t) {
      const wholeOn = inWhole(t), ph = phase(t);
      whole.visible = wholeOn; sect.visible = !wholeOn;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tPull[1], 0.012, 0.25) + shake(t, tPush[1], 0.012, 0.25)
        + shake(t, tTight, 0.02, 0.3) + shake(t, tPush2[1], 0.035);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey(wholeOn ? [0.2, 0, 0] : [0.3, 0, 0], wholeOn ? 3.0 : 2.2, [3.2, 7.5, 7]);

      if (wholeOn) {
        // the glass move: the case's near skin dissolves in the hook and comes back for the loop
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        setOpacity(M.caseFront, solid); W.caseFront.visible = solid > 0.004; M.caseFront.depthWrite = false;
        const sv = sWhole(t);
        W.hook.position.x = TIPA - HA * sv;
        W.hookMat.emissiveIntensity = 0.16 + 0.7 * pulse(t, cue('hook:hook') + 0.1, 0.4) + 0.6 * pulse(t, cue('hook:moves') + 0.15, 0.4);
        // rivets light up on "riveted", slots on "slots"
        const rv = 0.9 * pulse(t, cue('part:riveted') + 0.12, 0.45);
        W.rivetMat.emissive.copy(col(C.accent)); W.rivetMat.emissiveIntensity = rv * 0.5;
        const sa = ph === 'part' ? window01(t, cue('part:slots') - 0.05, T.problem, 0.15, 0.3) : 0;
        W.slotGlow.forEach((m) => { setGlow(m.material, tmpC.copy(YELLOW).multiplyScalar(1 + 0.6 * pulse(t, cue('part:slots') + 0.12, 0.35)), sa); });
        // double arrow on "slide along the blade"
        const aa = ph === 'part' ? window01(t, cue('part:slide') - 0.1, cue('part.end') + 0.2, 0.15, 0.25) : 0;
        W.arrowMat.opacity = aa;
        const ax = W.hook.position.x + PLA * 0.45, ay = YA + HA + 0.16;
        W.arrows[0].setFromTo([ax + 0.02, ay, 0], [ax + 0.24, ay, 0], aa > 0.01 ? 1 : 0);
        W.arrows[1].setFromTo([ax - 0.02, ay, 0], [ax - 0.24, ay, 0], aa > 0.01 ? 1 : 0);
        // payoff: wall, zero and the measurement
        const pay = ph === 'payoff';
        W.wall.visible = pay;
        const za = pay ? 1 : 0;
        setGlow(W.zero.material, tmpC.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, cue('payoff:way') + 0.2, 0.4) + 0.7 * pulse(t, tTrue + 0.1, 0.4)), za);
        const mu = pay ? ramp(t, cue('payoff:measurement') - 0.1, cue('payoff:starts') + 0.2, 'outCubic') : 0;
        W.measureMat.opacity = pay ? 1 : 0;
        W.measure.setFromTo([TIPA - HA + 0.02, YA + 0.3, 0.25], [CX - 0.8, YA + 0.3, 0.25], mu);
      } else {
        const st = sectState(t);
        S.blade.position.set(st.bx, st.ly, 0);
        S.hook.position.set(st.bx + st.h, st.ly, 0);
        S.board.position.x = 1.6 + st.board; S.board.visible = st.board < 3.5;
        S.wall.visible = st.wall;
        // zero line rides with the blade (its zero point is one hook-thickness beyond the tip)
        const zx = st.bx - HT;
        S.zero.position.set(zx, -0.15 + st.ly, 0.26);
        let zc = WHITE, za = 0, zb = 1;
        if (ph === 'edge') {
          za = ramp(t, T.edge, T.edge + 0.35);
          if (t >= tZeroEdge) { zc = GREEN; zb = 1 + 0.8 * pulse(t, tZeroEdge + 0.1, 0.4); }
        } else if (ph === 'wall') {
          za = 1;
          if (t >= tZeroWall) { zc = GREEN; zb = 1 + 0.8 * pulse(t, tZeroWall + 0.1, 0.4); }
        } else if (ph === 'twist') {
          za = 1;
          if (t < tBack[0] + 0.15) zc = GREEN;
          if (t >= tOff) { zc = RED; zb = 1 + 0.5 * pulse(t, tOff + 0.08, 0.35) + 0.6 * pulse(t, tVerdict, 0.4); }
        }
        setGlow(S.zero.material, tmpC.copy(zc).multiplyScalar(zb), za);
        S.zero.scale.x = zc === RED ? 1.8 : 1;
        // the tab's two faces
        const ia = ph === 'problem' ? window01(t, cue('problem:both') - 0.05, T.edge - 0.15, 0.12, 0.3) : ph === 'edge' ? window01(t, cue('edge:inside') - 0.05, tZeroEdge + 0.1, 0.12, 0.3) : 0;
        const oa = ph === 'problem' ? window01(t, cue('problem:faces') - 0.05, T.edge - 0.15, 0.12, 0.3) : ph === 'wall' ? window01(t, cue('wall:outside') - 0.05, tZeroWall + 0.1, 0.12, 0.3) : 0;
        setGlow(S.inner.material, tmpC.copy(YELLOW).multiplyScalar(1 + 0.6 * pulse(t, cue('problem:both') + 0.1, 0.3) + 0.6 * pulse(t, cue('edge:inside') + 0.1, 0.3)), ia);
        setGlow(S.outer.material, tmpC.copy(YELLOW).multiplyScalar(1 + 0.6 * pulse(t, cue('problem:faces') + 0.1, 0.3) + 0.6 * pulse(t, cue('wall:outside') + 0.1, 0.3)), oa);
        // brackets: thickness ("thickness" in both lines), travel ("slides exactly")
        const ta = ph === 'problem' ? window01(t, cue('problem:thickness') - 0.05, cue('problem:both') + 0.1, 0.12, 0.25)
          : ph === 'twist' ? window01(t, cue('twist:thickness') - 0.05, tTight - 0.05, 0.12, 0.2) : 0;
        const tra = ph === 'twist' ? window01(t, cue('twist:own') - 0.1, tTight - 0.05, 0.12, 0.2) : 0;
        const tb = 1 + 0.7 * pulse(t, cue('problem:thickness') + 0.12, 0.35) + 0.7 * pulse(t, cue('twist:thickness') + 0.12, 0.35);
        S.thick.mats.forEach((m) => setGlow(m, tmpC.copy(YELLOW).multiplyScalar(tb), ta));
        S.travel.mats.forEach((m) => setGlow(m, tmpC.copy(YELLOW).multiplyScalar(1 + 0.7 * pulse(t, cue('twist:own') + 0.05, 0.35)), tra));
        // rivet squeezed tight, and the red gap it leaves at the wall
        const la = st.locked ? ramp(t, tTight, tTight + 0.12) : 0;
        const lb = 1 + 0.6 * pulse(t, tTight + 0.12, 0.35);
        setGlow(S.lockMats[0], tmpC.copy(RED).multiplyScalar(lb), la);
        S.lockMats[1].opacity = la; S.lockMats[1].visible = la > 0.01;
        const ga = ph === 'twist' && t >= tOff ? ramp(t, tOff, tOff + 0.12) : 0;
        const gw = Math.max(0.001, zx), gs = 1 + 0.6 * pulse(t, tOff + 0.08, 0.35) + 0.6 * pulse(t, tVerdict, 0.4);
        S.gap.position.x = gw / 2; S.gapBar.scale.set(gw + 0.04, gs, 1); S.gapCore.scale.set(gw + 0.04, 1, 1);
        S.gapBar.material.opacity = S.gapCore.material.opacity = ga; S.gap.visible = ga > 0.01;
      }
    }
    const tmpC = new THREE.Color();

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const dt = 1 / 240;
    // whole set: a click each time the hook reaches either end of its slots
    {
      let prev = sWhole(0), dir = 0, lastT = -1;
      for (let t = dt; t < T.end; t += dt) {
        const v = sWhole(t), d = Math.sign(v - prev);
        if (inWhole(t) && dir !== 0 && d !== dir && (v > 0.97 || v < 0.03) && t - lastT > 0.1) { SND(t, 'click', -13, { pitch: v > 0.5 ? 1.12 : 0.95, pan: -0.25 }); lastT = t; }
        if (d !== 0) dir = d;
        prev = v;
      }
    }
    // section set: a click when the hook reaches either end of its travel
    {
      const end = (h) => (h <= -HT + 1e-6 ? -1 : h >= -1e-6 ? 1 : 0);
      let prev = end(sectState(T.problem).h);
      for (let t = T.problem; t < T.end; t += dt) {
        if (inWhole(t)) continue;
        const e = end(sectState(t).h);
        if (e !== 0 && e !== prev) SND(t, 'click', -10, { pitch: e > 0 ? 0.9 : 1.1 });
        prev = e;
      }
    }
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(cue('hook:broken') + 0.55, 'pop', -12);
    cutWhoosh(T.part);
    SND(cue('part:riveted') - 0.08, 'pop', -12);
    SND(cue('part:slots') - 0.08, 'pop', -12, { pitch: 1.1 });
    SND(cue('part:slots') + 0.12, 'tick', -12, { pitch: 1.2 });
    SND(cue('part:slide') - 0.05, 'slide', -13, { dur: 0.9 });
    cutWhoosh(T.problem);
    SND(cue('problem:thickness') + 0.05, 'tick', -11, { pitch: 1.0 });
    SND(cue('problem:both') + 0.05, 'tick', -12, { pitch: 1.12 });
    SND(cue('problem:faces') + 0.05, 'tick', -12, { pitch: 1.25 });
    SND(tLift[0], 'slide', -12, { dur: tLift[1] - tLift[0] });
    SND(tDown[1] - 0.06, 'click', -10, { pitch: 0.8 });
    SND(tPull[0], 'slide', -10, { dur: tPull[1] - tPull[0] });
    // contact: the tab meets the board's edge (bx = 0), and later the wall (bx = 2 HT)
    const firstT = (f, t0, t1) => { for (let t = t0; t < t1; t += dt) if (f(t)) return t; return t1; };
    SND(firstT((t) => pullBx(t) >= 0, tPull[0], tPull[1]), 'thunk', -9);
    SND(cue('edge:inside') - 0.02, 'tick', -12, { pitch: 1.1 });
    SND(cue('edge:zero') - 0.05, 'pop', -12);
    SND(tZeroEdge + 0.08, 'ding', -9);
    cutWhoosh(T.wall);
    SND(tPush[0], 'slide', -10, { dur: tPush[1] - tPush[0] });
    SND(firstT((t) => pushBx(t) <= 2 * HT, tPush[0], tPush[1]), 'thunk', -9);
    SND(cue('wall:outside') - 0.02, 'tick', -12, { pitch: 1.1 });
    SND(tZeroWall + 0.08, 'ding', -9, { pitch: 1.12 });
    cutWhoosh(T.payoff);
    SND(cue('payoff:way') + 0.2, 'tick', -12, { pitch: 1.2 });
    SND(cue('payoff:measurement') - 0.1, 'slide', -13, { dur: 0.7 });
    SND(tTrue + 0.1, 'ding', -8, { pitch: 1.19 });
    cutWhoosh(T.twist);
    SND(tBack[0], 'slide', -13, { dur: tBack[1] - tBack[0], reverse: true });
    SND(cue('twist:own') - 0.08, 'tick', -11, { pitch: 1.0 });
    SND(cue('twist:thickness') - 0.03, 'tick', -11, { pitch: 1.12 });
    SND(tTight, 'clunk', -8);
    SND(tPush2[0], 'slide', -11, { dur: tPush2[1] - tPush2[0] });
    SND(tPush2[1], 'thunk', -8);
    SND(tOff + 0.1, 'pop', -12, { pitch: 0.7 });
    SND(tVerdict, 'buzz', -13);
    cutWhoosh(T.loop);
    SND(T.loop + 0.6, 'whoosh', -13, { dur: 1.0 });
    sounds.sort((a, b) => a.t - b.t);

    return { update, sounds };
  },
};
