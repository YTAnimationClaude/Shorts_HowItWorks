// Episode 026 — the contactless bank card that runs on the shop's power.
// One counter, one card reader, one card, three "sets" joined by whip-pans:
//   A "card"   — the card from above-front, its plastic turning to glass: the coil, the chip (hook, part, problem, loop)
//   B "field"  — from the front, low: the reader's coil and its magnetic field; the card taps down into it,
//                current runs in the card's coil, the chip wakes and flickers the field (field, tap, answer)
//   C "screen" — from above-front: the terminal's screen says paid; the card lifts a hand's width away and dies
//                (payoff, twist)
// One state drives everything: the card's height cardY(t) above the reader. How much power the card catches is
// computed from that height (the field fades with distance), so the coil and the chip light only where the field
// really reaches. The field (and the current it pushes in the coil) flips back and forth, slowed down enormously.
// Everything is a pure function of time; cues come from timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ numbers
    const CW = 2.2, CD = 1.39, CT = 0.04;  // the card (85.6 x 54 mm, drawn 2.2 units wide; thickness exaggerated)
    const ZC = 0.45;                        // the reader's coil centre (z) — the card hovers over it
    const TY = 0.3;                         // top of the terminal
    const RC = 0.62, YC = 0.2;              // the reader's coil: radius and height
    const CHIP = [-0.62, 0.05];             // the chip on the card (card-local x, z)
    const Y_HOOK = 0.72, Y_OUT = 1.72, Y_TAP = 0.5, Y_AWAY = 2.62;
    const FREQ = 2.0;                       // the field flips FREQ times a second here (13.56 million in reality)

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, field: cue('field') - 0.08, tap: cue('tap') - 0.08,
      answer: cue('answer') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.08, end: duration,
    };
    const setAt = (t) => (t < T.field || t >= T.loop ? 'A' : t < T.payoff ? 'B' : 'C');

    const tLift0 = T.part + 0.05, tLift1 = cue('part:coil') + 0.1;
    const tTap0 = cue('tap:tap') - 0.12, tTap1 = cue('tap:tap') + 0.3;
    const tAway0 = cue('twist:pull') - 0.02, tAway1 = cue('twist:away') + 0.25;
    const tBack0 = T.loop + 0.02, tBack1 = T.loop + 1.0;
    const bob = (t) => 0.025 * Math.sin((2 * Math.PI * t) / 3.2);
    function cardY(t) {
      const s = setAt(t);
      if (s === 'A' && t < T.loop) return lerp(Y_HOOK, Y_OUT, ramp(t, tLift0, tLift1, 'inOutSine')) + bob(t);
      if (s === 'B') return lerp(Y_OUT, Y_TAP, ramp(t, tTap0, tTap1, 'inCubic')) + bob(t) * (1 - ramp(t, tTap0, tTap1));
      if (s === 'C') return lerp(Y_TAP, Y_AWAY, ramp(t, tAway0, tAway1, 'inOutSine')) + bob(t) * ramp(t, tAway0, tAway1);
      return lerp(Y_AWAY, Y_HOOK, ramp(t, tBack0, tBack1, 'outCubic')) + bob(t - T.end) * ramp(t, tBack0, tBack1);
    }
    // how much of the field the card's coil catches at height y (1 close to the reader, 0 out of reach)
    const catchAt = (y) => clamp((1.5 - y) / 0.72);
    // the field flips back and forth: osc(t) in -1..1
    const osc = (t) => Math.sin(2 * Math.PI * FREQ * t);
    // the chip's answer: it switches its load on and off, so the field flickers in a pattern of bits
    const tFl0 = cue('answer:flickering') - 0.05, tFl1 = cue('payoff:flicker') + 0.45;
    const BITR = 7;
    const bitAt = (t) => (t >= tFl0 && t <= tFl1 && rand(Math.floor(t * BITR) * 7 + 3) < 0.5 ? 1 : 0);
    const chipAwake = (t) => ramp(t, cue('answer:wakes') - 0.1, cue('answer:wakes') + 0.15);

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; scene.add(g); return g; };
    const ring = (m, r, tube = 0.014) => { const g = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 56), m); g.rotation.x = Math.PI / 2; g.renderOrder = 12; scene.add(g); return g; };
    function placeRect(bars, cx, y, cz, hx, hz) {
      const c = [[cx - hx, y, cz - hz], [cx + hx, y, cz - hz], [cx + hx, y, cz + hz], [cx - hx, y, cz + hz]];
      bars.forEach((b, i) => placeBar(b, c[i], c[(i + 1) % 4]));
    }
    const flatShape = (outline, depth, material, bevel = 0.006) => {
      const m = P.extrude(outline, depth, material, { bevel, center: false }); m.rotation.x = -Math.PI / 2; return m;
    };

    // ================================================================== the terminal (the card reader)
    const termMat = mat.plastic('#262b34', 0.5, { transparent: true });
    const termOutline = P.roundRect(-0.95, -1.35, 0.95, 1.75, 0.24);
    const term = flatShape(termOutline, TY - 0.03, termMat, 0.03); scene.add(term);
    const termGhost = flatShape(termOutline, TY - 0.03, mat.ghost(C.ghost, 0.05, 0.55), 0.03); noShadow(termGhost); termGhost.renderOrder = 5; scene.add(termGhost);
    // the screen at the back of the top
    const SCZ = -1.08, SCW = 1.36, SCH = 0.86;
    const screenMat = new THREE.MeshBasicMaterial({ color: col('#122036'), toneMapped: false });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SCW, SCH).rotateX(-Math.PI / 2), screenMat);
    screen.position.set(0, TY + 0.004, SCZ); screen.renderOrder = 6; scene.add(screen);
    const bezel = boxAt(-SCW / 2 - 0.05, TY - 0.01, SCZ - SCH / 2 - 0.05, SCW / 2 + 0.05, TY + 0.002, SCZ + SCH / 2 + 0.05, mat.plastic('#14171c', 0.4), 0.01);
    scene.add(bezel);
    // the reader's coil, flat under the top
    const readerMat = mat.signal(C.cold, 0.3);
    const reader = new THREE.Group(); scene.add(reader);
    [RC, RC - 0.06, RC - 0.12].forEach((r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.018, 12, 96), readerMat); m.rotation.x = Math.PI / 2; m.position.set(0, YC, ZC); reader.add(m); });
    const aReader = new THREE.Object3D(); aReader.position.set(0.0, YC, ZC + RC); scene.add(aReader);

    // ================================================================== the field lines (above the terminal)
    const arcs = [];
    [0, 60, 120, 180, 240, 300].forEach((deg, k) => {
      const ph = (deg * Math.PI) / 180;
      [[0.42, 0.82], [0.6, 1.22]].forEach(([a, b], j) => {
        const th0 = Math.asin(clamp((TY + 0.02 - YC) / b, -1, 1));
        const pts = [];
        for (let i = 0; i <= 48; i++) {
          const th = lerp(Math.PI - th0, th0, i / 48); // from the inside (near the axis) up and over to the outside
          const r = RC + a * Math.cos(th), y = YC + b * Math.sin(th);
          pts.push(new THREE.Vector3(r * Math.cos(ph), y, ZC + r * Math.sin(ph)));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const m = mat.emissive(C.cold, 1.5); m.transparent = true; m.depthWrite = false; m.opacity = 0;
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 96, 0.009, 8, false), m); tube.renderOrder = 8; scene.add(tube);
        const beads = P.flow(curve, { count: 6, size: 0.026, color: C.cold, intensity: 2.3 });
        beads.material.transparent = true; beads.material.depthWrite = false; beads.renderOrder = 9; scene.add(beads);
        arcs.push({ tube, m, beads, n: tube.geometry.index.count, phase: (k * 0.37 + j * 0.5) % 1 });
      });
    });
    // the big flipping arrow up the middle of the field
    const flipMat = mat.emissive(C.cold, 2.2); flipMat.transparent = true; flipMat.depthTest = false;
    const flipArrow = P.arrow(flipMat, { shaft: 0.03, head: 0.09, headLength: 0.18 }); flipArrow.traverse((o) => (o.renderOrder = 14)); scene.add(flipArrow);

    // ================================================================== the card (moves as one group)
    const card = new THREE.Group(); scene.add(card);
    const cardOutline = P.roundRect(-CW / 2, -CD / 2, CW / 2, CD / 2, 0.08);
    const cardMat = mat.plastic('#3a4658', 0.38, { transparent: true });
    const cardBody = flatShape(cardOutline, CT, cardMat, 0.006); cardBody.position.y = -CT / 2; card.add(cardBody);
    const cardGhost = flatShape(cardOutline, CT, mat.ghost(C.ghost, 0.06, 0.6), 0.006); cardGhost.position.y = -CT / 2; noShadow(cardGhost); cardGhost.renderOrder = 7; card.add(cardGhost);
    // the coil: four turns round the edge of the card, a rounded-rectangle spiral, both ends to the chip
    const TURNS = 4, IN0 = 0.075, GAP = 0.042;
    const sgnPow = (v, p) => Math.sign(v) * Math.pow(Math.abs(v), p);
    const coilPts = [];
    for (let i = 0, N = TURNS * 180; i <= N; i++) {
      const u = i / 180, th = Math.PI + 2 * Math.PI * u, inset = IN0 + GAP * u;
      coilPts.push(new THREE.Vector3(sgnPow(Math.cos(th), 0.22) * (CW / 2 - inset), 0, sgnPow(Math.sin(th), 0.22) * (CD / 2 - inset)));
    }
    const coilCurve = new THREE.CatmullRomCurve3(coilPts);
    const coilMat = mat.signal(C.hot, 0.15);
    const coil = new THREE.Mesh(new THREE.TubeGeometry(coilCurve, 1400, 0.011, 8, false), coilMat); noShadow(coil); card.add(coil);
    const outerEnd = coilPts[0], innerEnd = coilPts[coilPts.length - 1];
    const leadA = P.tube([[innerEnd.x, 0, innerEnd.z], [CHIP[0] - 0.12, 0, CHIP[1] - 0.05]], 0.011, coilMat); noShadow(leadA); card.add(leadA);
    const leadB = P.tube([[outerEnd.x, 0, outerEnd.z], [outerEnd.x + 0.08, 0.013, CHIP[1] + 0.06], [CHIP[0] - 0.12, 0.006, CHIP[1] + 0.06]], 0.011, coilMat); noShadow(leadB); card.add(leadB);
    // the chip: the gold contact pad on top, the chip itself (air) under it
    const pad = boxAt(CHIP[0] - 0.14, CT / 2 - 0.004, CHIP[1] - 0.155, CHIP[0] + 0.14, CT / 2 + 0.006, CHIP[1] + 0.155, mat.brass(), 0.02); card.add(pad);
    {
      const lineMat = mat.metal('#8a6a2c', 0.5);
      card.add(boxAt(CHIP[0] - 0.14, CT / 2 + 0.006, CHIP[1] - 0.006, CHIP[0] + 0.14, CT / 2 + 0.0075, CHIP[1] + 0.006, lineMat, 0.001));
      card.add(boxAt(CHIP[0] - 0.006, CT / 2 + 0.006, CHIP[1] - 0.155, CHIP[0] + 0.006, CT / 2 + 0.0075, CHIP[1] + 0.155, lineMat, 0.001));
    }
    const dieMat = mat.signal(C.air, 0.1);
    const die = boxAt(CHIP[0] - 0.075, -0.012, CHIP[1] - 0.075, CHIP[0] + 0.075, 0.012, CHIP[1] + 0.075, dieMat, 0.008); card.add(die);
    // current in the coil: beads that shuttle back and forth with the field
    const current = P.flow(coilCurve, { count: 110, size: 0.02, color: C.accent, intensity: 2.2 });
    current.material.transparent = true; current.material.depthTest = false; current.renderOrder = 13; card.add(current);
    // the bright head that traces the coil on "coil"
    const headMat = mat.emissive(C.accent, 2.4); headMat.transparent = true; headMat.depthTest = false;
    const head = P.sphere(0.045, headMat, 20); head.renderOrder = 15; card.add(head);
    const tmpV = new THREE.Vector3();
    // label anchors
    // the chip's glow: a frame round the pad that lights when the chip has power
    const padGlowMat = glowMat(C.air, 2.0), padGlow = [0, 1, 2, 3].map(() => glowBar(padGlowMat, 0.016));
    const aCoil = new THREE.Object3D(); aCoil.position.set(0.55, 0, CD / 2 - IN0 - 0.06); card.add(aCoil);
    const aChip = new THREE.Object3D(); aChip.position.set(CHIP[0], 0.02, CHIP[1]); card.add(aChip);

    // ================================================================== annotations
    // "no battery": the outline of a battery that is not there, struck through
    const batMat = glowMat(C.stop, 2.2), batBars = [0, 1, 2, 3].map(() => glowBar(batMat, 0.02)), nubBars = [0, 1, 2, 3].map(() => glowBar(batMat, 0.016));
    const batCoreMat = glowMat('#ffffff', 1.25), batCore = [0, 1, 2, 3].map(() => glowBar(batCoreMat, 0.007));
    const slashMat = glowMat(C.stop, 2.3), slash = glowBar(slashMat, 0.028);
    const slashCoreMat = glowMat('#ffffff', 1.3), slashCore = glowBar(slashCoreMat, 0.01);
    // blocked marker on the chip: a red ring with a white core
    const stopMat = glowMat(C.stop, 2.2), stopRing = ring(stopMat, 0.24, 0.024);
    const stopCoreMat = glowMat('#ffffff', 1.3), stopCore = ring(stopCoreMat, 0.24, 0.008);
    // the chip's answer: rings that drop from the card to the reader at every flicker
    const ripMat = glowMat(C.accent, 2.0), ripples = [0, 1, 2].map(() => ring(ripMat.clone(), 1, 0.012));
    // paid: a green tick on the screen
    const tickMat = glowMat(C.go, 2.2), tick = [glowBar(tickMat, 0.035), glowBar(tickMat, 0.035)];
    // a hand's width: a double arrow between the reader and the card
    const measMat = mat.emissive(C.accent, 2.1); measMat.transparent = true; measMat.depthTest = false;
    const measUp = P.arrow(measMat, { shaft: 0.024, head: 0.075, headLength: 0.15 }), measDn = P.arrow(measMat, { shaft: 0.024, head: 0.075, headLength: 0.15 });
    [measUp, measDn].forEach((a) => { a.traverse((o) => (o.renderOrder = 15)); scene.add(a); });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['IT RUNS ON'], [['STOLEN', 'accent'], ' POWER']];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Coil', color: C.hot, anchor: aCoil, at: [760, 1120], from: cue('part:coil') - 0.1, to: T.problem + 0.6 });
    overlay.label({ text: 'Chip', color: C.air, anchor: aChip, at: [250, 560], from: cue('problem:chip') - 0.1, to: T.field - 0.12 });
    overlay.label({ text: 'Reader', color: C.cold, anchor: aReader, at: [780, 1140], from: cue('field:reader') - 0.1, to: cue('tap:tap') - 0.1 });
    overlay.label({ text: 'Chip', color: C.air, anchor: aChip, at: [240, 520], from: cue('answer:chip') - 0.1, to: T.payoff - 0.12 });

    // ------------------------------------------------------------------ camera
    const A0 = { center: [0, 0.58, 0.32], width: 3.05, az: -26, el: 30 };
    const AT = { center: [0.0, Y_OUT - 0.05, ZC + 0.05], width: 2.75, az: -12, el: 58 };
    const BW = { center: [0, 0.92, ZC], width: 3.55, az: 8, el: 16 };
    const CS = { center: [0, 0.55, -0.25], width: 3.4, az: -18, el: 38 };
    const shots = [
      [0, A0],
      [cue('hook.end'), { center: [0, 0.6, 0.34], width: 2.95, az: -20, el: 33 }, 'linear'],
      [cue('part:coil') + 0.1, AT, 'inOut'],
      [T.problem, { center: [0.0, Y_OUT - 0.05, ZC + 0.05], width: 2.7, az: -6, el: 60 }, 'linear'],
      [cue('problem:chip') + 0.1, { center: [-0.45, Y_OUT - 0.02, ZC + 0.08], width: 2.0, az: -18, el: 52 }, 'inOut'],
      [T.field - 0.2, { center: [-0.45, Y_OUT - 0.02, ZC + 0.08], width: 1.92, az: -24, el: 50 }, 'linear'],
      ...whipOut(T.field, { center: [-0.45, Y_OUT - 0.02, ZC + 0.08], width: 1.92, az: -25, el: 50 }, 40),
      ...whipIn(T.field, BW, -45),
      [cue('field:magnetic'), { center: [0, 0.9, ZC], width: 3.45, az: 12, el: 15 }, 'linear'],
      [cue('field:flipping'), { center: [0, 0.88, ZC], width: 3.3, az: 4, el: 18 }, 'inOut'],
      [T.tap, { center: [0, 0.86, ZC], width: 3.25, az: -2, el: 19 }, 'linear'],
      [tTap1 + 0.2, { center: [0, 0.62, ZC], width: 3.0, az: -10, el: 26 }, 'inOut'],
      [T.answer, { center: [0, 0.62, ZC], width: 2.95, az: -14, el: 27 }, 'linear'],
      [cue('answer:wakes') + 0.2, { center: [-0.3, 0.6, ZC], width: 2.55, az: -26, el: 30 }, 'inOut'],
      [T.payoff - 0.2, { center: [-0.25, 0.6, ZC], width: 2.6, az: -18, el: 30 }, 'linear'],
      ...whipOut(T.payoff, { center: [-0.25, 0.6, ZC], width: 2.6, az: -16, el: 30 }, 40),
      ...whipIn(T.payoff, CS, -45),
      [cue('payoff:paid'), { center: [0, 0.5, -0.3], width: 3.25, az: -10, el: 40 }, 'inOut'],
      [T.twist, { center: [0, 0.5, -0.3], width: 3.2, az: -6, el: 40 }, 'linear'],
      [cue('twist:away') + 0.25, { center: [0, 1.25, 0.0], width: 4.0, az: 10, el: 22 }, 'inOut'],
      [T.loop - 0.2, { center: [0, 1.25, 0.0], width: 4.05, az: 14, el: 22 }, 'linear'],
      ...whipOut(T.loop, { center: [0, 1.25, 0.0], width: 4.05, az: 15, el: 22 }, 40),
      ...whipIn(T.loop, { center: [0, 0.62, 0.34], width: 3.0, az: -22, el: 32 }, -45),
      [T.end, A0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const ACC = col(C.accent), COLD = col(C.cold), STOP = col(C.stop);

    function update(t) {
      const set = setAt(t);
      const cy = cardY(t);
      card.position.set(0, cy, ZC);
      const catchK = catchAt(cy);
      const o = osc(t), bit = bitAt(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tTap1, 0.02, 0.3) + shake(t, cue('twist:dead') + 0.25, 0.02, 0.3) + shake(t, cue('problem.end') + 0.05, 0.012, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = 0;
      stage.aimKey([0, 0.9, ZC - 0.3], 2.9, [3.0, 7.5, 6]);

      // the glass move: card and terminal solid at the ends, glass in between
      const solid = t < 2 ? 0.96 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.96 * ramp(t, T.end - 0.9, T.end, 'inOut');
      setOpacity(cardMat, Math.max(solid, 0.0)); cardBody.visible = solid > 0.004;
      setOpacity(termMat, 0.3 + 0.7 * solid / 0.96);

      // the field: brightness by set and line; it flickers with the chip's answer
      let fA;
      if (set === 'A') fA = t < T.loop ? 0.55 * (1 - ramp(t, T.part, T.part + 0.9)) : 0.55 * ramp(t, T.loop + 0.3, T.end - 0.3);
      else fA = set === 'B' ? ramp(t, cue('field:magnetic') - 0.1, cue('field:field') + 0.25) : 1;
      const grow = set === 'B' ? ramp(t, cue('field:magnetic') - 0.1, cue('field:field') + 0.35, 'outCubic') : 1;
      const flickW = window01(t, tFl0, tFl1, 0.05, 0.1);
      const fl = 1 - 0.7 * bit * flickW;
      const hum = 0.75 + 0.25 * Math.abs(o);
      const millions = pulse(t, cue('field:millions') + 0.15, 0.5);
      arcs.forEach((a) => {
        a.m.opacity = fA * hum * fl * 0.85;
        a.m.color.copy(COLD).lerp(ACC, 0.5 * millions + 0.35 * bit * flickW).multiplyScalar(1.5 * (1 + 0.5 * millions));
        a.tube.visible = a.m.opacity > 0.01 && grow > 0.01;
        a.tube.geometry.setDrawRange(0, Math.floor(a.n * grow / 6) * 6);
        a.beads.update(t, { speed: 0, phase: a.phase + 0.07 * o, amount: grow });
        a.beads.material.opacity = fA * fl;
        a.beads.visible = a.beads.visible && fA * fl > 0.01;
      });
      readerMat.emissiveIntensity = 0.3 + 0.7 * fA * hum + 0.6 * pulse(t, cue('field:reader') + 0.1, 0.45) + 1.0 * bit * flickW * (set === 'C' ? 1 : 0.4) + 0.8 * pulse(t, cue('payoff:feels') + 0.1, 0.5);

      // the flipping arrow (field line): points up, then down, with the field
      { const a = set === 'B' ? window01(t, cue('field:flipping') - 0.1, T.answer, 0.15, 0.2) : 0;
        const dir = o >= 0 ? 1 : -1, len = 0.25 + 0.5 * Math.abs(o);
        const y0 = 0.7, lo = [0, y0 - (dir * len) / 2, ZC], hi = [0, y0 + (dir * len) / 2, ZC];
        flipArrow.setFromTo(lo, hi, 1);
        flipMat.opacity = a; flipArrow.visible = flipArrow.visible && a > 0.01; }

      // the coil and its current: how much power the card catches
      const p = catchK * clamp(fA * 1.2) * (set === 'A' && t < T.loop ? 1 - ramp(t, T.part, T.part + 0.6) : 1);
      const steals = pulse(t, cue('hook:steals') + 0.2, 0.7);
      const traceU = ramp(t, cue('part:coil') - 0.05, cue('part:loops') + 0.1, 'inOutSine');
      const traceA = window01(t, cue('part:coil') - 0.1, cue('part:loops') + 0.35, 0.1, 0.25);
      const pushes = pulse(t, cue('tap:pushes') + 0.15, 0.6);
      coilMat.emissiveIntensity = 0.12 + 1.1 * p * (0.7 + 0.3 * Math.abs(o)) * fl + 0.8 * steals * p + 0.7 * traceA + 0.8 * pushes * p;
      current.update(t, { speed: 0, phase: 0.012 * o, amount: 1 });
      current.material.opacity = (1 - solid / 0.96) * clamp(p * 1.15) * (0.55 + 0.45 * fl) * (set === 'A' && t < T.part ? 0.8 : 1);
      current.visible = current.visible && current.material.opacity > 0.01;
      coilCurve.getPointAt(Math.min(traceU, 1), tmpV); head.position.copy(tmpV);
      headMat.opacity = traceA; head.visible = traceA > 0.01;

      // the chip: dark until the field wakes it; it flickers with its answer
      const awake = chipAwake(t) * p;
      dieMat.emissiveIntensity = 0.1 + 0.25 * p + 1.3 * awake * (1 - 0.5 * bit * flickW) + 0.8 * pulse(t, cue('problem:chip') + 0.1, 0.45) + 0.9 * pulse(t, cue('answer:wakes') + 0.12, 0.4) * p;

      { const a = clamp(0.9 * awake * (1 - 0.6 * bit * flickW) + 0.9 * pulse(t, cue('problem:chip') + 0.1, 0.5) + 0.8 * pulse(t, cue('answer:wakes') + 0.12, 0.4) * p);
        placeRect(padGlow, CHIP[0], cy + CT / 2 + 0.012, ZC + CHIP[1], 0.175, 0.19);
        padGlowMat.opacity = a; padGlow.forEach((b) => (b.visible = a > 0.01)); }

      // "no battery"
      { const a = set === 'A' ? window01(t, cue('hook:no') - 0.05, cue('hook:it') + 0.05, 0.12, 0.2) : 0;
        const bx = 0.32, bz = 0.0, y = cy + 0.035, hx = 0.34, hz = 0.2;
        placeRect(batBars, bx, y, ZC + bz, hx, hz); placeRect(batCore, bx, y + 0.002, ZC + bz, hx, hz);
        placeRect(nubBars, bx + hx + 0.045, y, ZC + bz, 0.045, 0.08);
        const su = ramp(t, cue('hook:battery') - 0.05, cue('hook:battery') + 0.25, 'outCubic');
        const s0 = [bx - hx - 0.12, y + 0.004, ZC + bz + hz + 0.12], s1 = [bx + hx + 0.16, y + 0.004, ZC + bz - hz - 0.12];
        placeBar(slash, s0, [lerp(s0[0], s1[0], su), y + 0.004, lerp(s0[2], s1[2], su)]);
        placeBar(slashCore, s0, [lerp(s0[0], s1[0], su), y + 0.006, lerp(s0[2], s1[2], su)]);
        batMat.opacity = a; batCoreMat.opacity = a * 0.8; slashMat.opacity = a * (su > 0.02 ? 1 : 0); slashCoreMat.opacity = slashMat.opacity * 0.8;
        [...batBars, ...nubBars, ...batCore, slash, slashCore].forEach((b) => (b.visible = a > 0.01)); }

      // the red ring on the chip: "nothing powers it" and "goes dead"
      { const a1 = set === 'A' && t < T.loop ? window01(t, cue('problem:nothing') - 0.05, T.field, 0.12, 0.05) : 0;
        const a2 = set === 'C' ? window01(t, cue('twist:dead') - 0.05, T.loop, 0.12, 0.05) : 0;
        const a = Math.max(a1, a2);
        const pos = [CHIP[0], cy + 0.035, ZC + CHIP[1]];
        stopRing.scale.setScalar(a2 > a1 ? 1.35 : 1); stopCore.scale.setScalar(a2 > a1 ? 1.35 : 1);
        stopRing.position.set(...pos); stopCore.position.set(pos[0], pos[1] + 0.002, pos[2]);
        stopMat.opacity = a; stopCoreMat.opacity = a; stopRing.visible = stopCore.visible = a > 0.01;
        stopMat.color.copy(STOP).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, cue('problem:powers') + 0.15, 0.4) + 0.5 * pulse(t, cue('twist:dead') + 0.2, 0.4))); }

      // the chip's answer: at every flicker a ring drops from the card to the reader
      ripples.forEach((r, i) => {
        const period = 0.42, u = (((t - tFl0) / period - i / ripples.length) % 1 + 1) % 1;
        const a = set !== 'A' ? flickW * (1 - u) * 0.9 : 0;
        r.position.set(0, lerp(cy - 0.03, TY + 0.03, u), ZC);
        r.scale.setScalar(lerp(0.35, 0.9, u));
        r.material.opacity = a; r.material.color.copy(ACC).multiplyScalar(2.0); r.visible = a > 0.01;
      });

      // paid: the screen turns green and shows a tick
      { const g = ramp(t, cue('payoff:paid') - 0.05, cue('payoff:paid') + 0.2);
        const gOff = 1 - ramp(t, T.loop, T.loop + 0.05);
        const k = g * gOff;
        screenMat.color.copy(col('#122036')).lerp(col('#0f3d2a'), k);
        const tk = ramp(t, cue('payoff:paid') - 0.02, cue('payoff:paid') + 0.3, 'outCubic');
        const a0 = [-0.2, TY + 0.01, SCZ + 0.02], a1 = [-0.05, TY + 0.01, SCZ + 0.17], a2 = [0.25, TY + 0.01, SCZ - 0.2];
        placeBar(tick[0], a0, [lerp(a0[0], a1[0], clamp(tk * 2)), a0[1], lerp(a0[2], a1[2], clamp(tk * 2))]);
        placeBar(tick[1], a1, [lerp(a1[0], a2[0], clamp(tk * 2 - 1)), a1[1], lerp(a1[2], a2[2], clamp(tk * 2 - 1))]);
        tickMat.opacity = k * (set === 'C' ? 1 : 0); tick[0].visible = tickMat.opacity > 0.01 && tk > 0.02; tick[1].visible = tickMat.opacity > 0.01 && tk > 0.5; }

      // a hand's width
      { const a = set === 'C' ? window01(t, cue("twist:hand's") - 0.1, T.loop, 0.15, 0.05) : 0;
        const x = CW / 2 + 0.22, bot = TY + 0.03, top = cy - 0.03, mid = (bot + top) / 2;
        measUp.setFromTo([x, mid, ZC], [x, top, ZC], 1); measDn.setFromTo([x, mid, ZC], [x, bot, ZC], 1);
        measMat.opacity = a; measUp.visible = measUp.visible && a > 0.01; measDn.visible = measDn.visible && a > 0.01; }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    S(cue('hook:card') + 0.05, 'tick', -15, { pitch: 1.1 });
    S(cue('hook:battery') + 0.3, 'buzz', -14);
    S(cue('hook:steals') + 0.1, 'slide', -17, { dur: 0.5 });
    S(tLift0, 'whoosh', -18, { dur: 0.6 });
    S(cue('part:coil') - 0.1, 'pop', -12);
    { const a = cue('part:coil'), b = cue('part:loops') + 0.1;
      for (let i = 0; i < 6; i++) S(lerp(a, b, i / 5), 'tick', -16, { pitch: 1.0 + 0.07 * i }); }
    S(cue('problem:chip') - 0.1, 'pop', -12);
    S(cue('problem.end') + 0.05, 'buzz', -13);
    cutWhoosh(T.field);
    S(cue('field:reader') - 0.1, 'pop', -12);
    S(cue('field:magnetic') - 0.05, 'slide', -18, { dur: 0.6 });
    { // a tick at every flip of the arrow, from "flipping" to the end of the line
      const a = cue('field:flipping'), b = cue('field.end') - 0.05; let n = 0;
      for (let k = Math.ceil(a * 2 * FREQ); k / (2 * FREQ) < b; k++, n++) S(k / (2 * FREQ), 'tick', -17, { pitch: n % 2 ? 1.15 : 0.95 }); }
    S(tTap0, 'whoosh', -16, { dur: tTap1 - tTap0 + 0.1 });
    S(tTap1, 'click', -6, { pitch: 1.1 });
    S(cue('tap:pushes') + 0.1, 'slide', -16, { dur: 0.7 });
    S(cue('answer:wakes') + 0.12, 'click', -9, { pitch: 1.4 });
    { // a tick at every rising flicker bit (the chip's answer)
      let prev = 0, n = 0;
      for (let f = Math.ceil(tFl0 * BITR); f / BITR < cue('answer.end') && n < 10; f++) {
        const b = bitAt(f / BITR + 0.01); if (b && !prev) { S(f / BITR, 'tick', -16, { pitch: 1.3 }); n++; } prev = b;
      } }
    cutWhoosh(T.payoff);
    S(cue('payoff:feels') + 0.05, 'tick', -14, { pitch: 1.2 });
    S(cue('payoff.end') + 0.08, 'ding', -11, { pitch: 1.0 });
    S(tAway0, 'slide', -16, { dur: tAway1 - tAway0 });
    S(cue('twist.end') + 0.05, 'thunk', -10, { pitch: 0.8 });
    cutWhoosh(T.loop);
    S(tBack0, 'whoosh', -15, { dur: 0.8 });
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
