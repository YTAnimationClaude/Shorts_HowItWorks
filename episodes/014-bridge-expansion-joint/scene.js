// Episode 014 — the bridge's finger expansion joint.
// One model of a bridge end: the steel deck (left, running off frame) rests on a sliding bearing on the
// abutment's seat (right, concrete). Across the gap between them, two steel combs (teal) mesh: the deck's
// fingers and the abutment's fingers. The deck's length follows one temperature track tau(t) (-1 winter,
// +1 summer); the deck tints orange/blue with it, slides on its bearing, and its fingers slide in and out
// between the fixed ones. Two views joined by whip-pans: a view from above (A: the teeth) and a side view
// through the glass edge beam (B: the deck, the gap, the bearing). A tyre rolls across: over the teeth it
// stays level; over a plain gap (fingers retracted) its height is computed from the two gap edges.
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

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), gap: cue('gap'), teeth: cue('teeth'), summer: cue('summer'),
      winter: cue('winter'), payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tSame = cue('hook:same'), tHSummer = cue('hook:summer'), tHWinter = cue('hook:winter');
    const tDeck = cue('part:deck') - 0.05, tGrows = cue('part:grows'), tHeat = cue('part:heat'), tShorter = cue('part:shorter'), tCold = cue('part:cold');
    const tEnd = cue('problem:end'), tMoves = cue('problem:moves'), tHand = cue("problem:hand's") - 0.05, tWidth = cue('problem:width');
    const tPlain = cue('gap:plain') - 0.05, tGWinter = cue('gap:winter'), tDrop = cue('gap:drop');
    const tBoth = cue('teeth:both'), tSides = cue('teeth:sides'), tSteel = cue('teeth:steel') - 0.05, tMeshed = cue('teeth:meshed'), tFingers = cue('teeth:fingers');
    const tHot = cue('summer:hot'), tPushes = cue('summer:pushes'), tDeep = cue('summer:deep');
    const tWCold = cue('winter:cold'), tSlide = cue('winter:slide'), tOut = cue('winter:out'), tStill = cue('winter:still');
    const tNever = cue('payoff:never');
    const tWeld = cue('twist:weld'), tShut = cue('twist:shut'), tTHeat = cue('twist:summer'), tCrack = cue('twist:crack');

    // ------------------------------------------------------------------ dimensions (1 unit ~ 1 m; movement exaggerated)
    const HW = 1.1;                              // half the road width shown
    const WALL = 0.12;                           // abutment wall face (x)
    const XD0 = -0.12;                           // deck end at mid temperature
    const ext = (tau) => (tau > 0 ? 0.12 * tau : 0.18 * tau);
    const DECK_L = 7.5;
    const YB = -0.75, YT = -0.05;                // deck bottom / top of steel (road surface at y = 0)
    const FL = 0.52, FB = 0.22;                  // deck fingers: from xD - FB to xD - FB + FL
    const AT = -0.12, AB = 0.42;                 // abutment fingers: tips at AT, base at AB
    const PITCH = 0.2, FW = 0.085, FH = 0.05;
    const R = 0.32;                              // tyre radius
    const WZ = 0.72;                             // tyre track (z)

    // ------------------------------------------------------------------ temperature: one track for the whole film
    const TAU0 = -0.25;
    const tau = (t) => kf(t, [
      [0, TAU0],
      [tHSummer + 0.3, 1, 'inOut'],
      [tHWinter + 0.4, -1, 'inOut'],
      [T.part, 0, 'inOut'],
      [tGrows, 0],
      [tHeat + 0.25, 1, 'inOut'],
      [tShorter - 0.1, 1],
      [tCold + 0.3, -1, 'inOut'],
      [tEnd, 0, 'inOut'],
      [tMoves + 0.35, 1, 'inOut'],
      [tHand - 0.05, 1],
      [tWidth + 0.25, -1, 'inOut'],
      [T.gap, -0.2, 'inOut'],
      [tGWinter - 0.1, -0.2],
      [tGWinter + 0.4, -1, 'inOut'],
      [T.teeth, -1],
      [tSteel, 0, 'inOut'],
      [tHot - 0.05, 0],
      [tDeep + 0.2, 1, 'inOut'],
      [tWCold - 0.05, 1],
      [tOut + 0.25, -1, 'inOut'],
      [tTHeat - 0.05, -1],
      [tCrack - 0.05, 1, 'inOut'],
      [T.loop + 0.3, 1],
      [T.end, TAU0, 'inOut'],
    ]);
    // the weld locks the deck where it is on "weld"; released at the loop
    const XLOCK = XD0 + ext(-1);
    const weldOn = (t) => t >= tWeld && t < T.loop + 0.6;
    const xDeck = (t) => {
      const free = XD0 + ext(tau(t));
      if (t < tWeld) return free;
      if (t < T.loop) return XLOCK;
      return lerp(XLOCK, free, ramp(t, T.loop, T.loop + 0.7, 'inOut'));
    };
    // fingers: retracted for the plain gap, grown back on "both" / "sides"
    const fingersDeck = (t) => (t < T.gap + 0.2 || t >= tBoth + 0.4 ? 1 : t < tBoth ? 1 - ramp(t, tPlain, tPlain + 0.45, 'inOut') : ramp(t, tBoth, tBoth + 0.4, 'outCubic'));
    const fingersAbut = (t) => (t < T.gap + 0.2 || t >= tSides + 0.4 ? 1 : t < tSides ? 1 - ramp(t, tPlain + 0.08, tPlain + 0.53, 'inOut') : ramp(t, tSides, tSides + 0.4, 'outCubic'));

    // ------------------------------------------------------------------ the tyre's path (x of its centre)
    const V = 1.15, X0 = -1.35;
    const tDropC = tDrop + 0.05;
    const tCross = tNever + 0.1;
    function wheelX(t) {
      if (t < T.part) return X0 + V * t;                       // hook: rolling across the teeth
      if (t >= T.loop) return X0 + V * (t - T.end);            // loop: arriving where frame 0 starts
      if (t >= T.gap && t < T.teeth) return (XLOCK + WALL) / 2 + 0.75 * (t - tDropC);   // the plain gap
      if (t >= T.payoff && t < T.twist) return 0.15 + V * (t - tCross);
      return null;
    }
    // height of the tyre's centre: level on the road and on the teeth; over a plain gap it rests on the edges
    function wheelY(t, x) {
      const plain = t >= T.gap && t < T.teeth;
      if (!plain) return R;
      const xL = xDeck(t), xR = WALL;
      if (x <= xL || x >= xR) return R;
      const a = x - xL, b = xR - x;
      return Math.max(a < R ? Math.sqrt(R * R - a * a) : 0, b < R ? Math.sqrt(R * R - b * b) : 0);
    }

    // ------------------------------------------------------------------ materials
    const M = {
      deck: mat.metal('#8e97a7', 0.42, { emissive: col('#000000'), emissiveIntensity: 0 }),
      rib: mat.metal('#7b8494', 0.45),
      asphalt: mat.rubber('#2a2e37'),
      concrete: mat.plastic('#8b909a', 0.85),
      concreteCut: mat.cut('#c9c2b4'),
      teeth: mat.signal(C.air, 0.05),
      plate: mat.metal('#aeb5c1', 0.35),
      bearing: mat.metal('#c9ced6', 0.3),
      pad: mat.rubber('#1d2028'),
      fasciaSolid: mat.metal('#9aa2b0', 0.4, { transparent: true }),
      fasciaGhost: mat.ghost(C.ghost, 0.05, 0.5),
      tyre: mat.rubber('#1b1e25'),
      rim: mat.metal('#c3c9d2', 0.3),
      bolt: mat.metal('#e2e5ea', 0.25),
    };
    M.fasciaSolid.depthWrite = false;
    const box = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.006) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const slab = (parent, outline, z0, z1, m, bevel = 0) => {
      const e = P.extrude(outline, z1 - z0, m, { bevel, center: false }); e.position.z = z0; parent.add(e); return e;
    };
    stage.floor.visible = false;

    // ================================================================== ABUTMENT (fixed, concrete)
    const fixed = new THREE.Group(); scene.add(fixed);
    slab(fixed, [[WALL, YT], [WALL, -0.95], [-0.92, -0.95], [-0.92, -1.7], [2.2, -1.7], [2.2, YT]], -HW, HW, [M.concreteCut, M.concrete]);
    box(fixed, 0.62, 2.2, YT, 0.0, -HW, HW, M.asphalt, 0.004);                         // road on the abutment
    box(fixed, AB, 0.62, YT, 0.0, -HW, HW, M.plate, 0.004);                            // comb back plate
    // bearing: lower sliding plate fixed on the seat
    box(fixed, -0.84, -0.1, -0.95, -0.91, -0.75, 0.75, M.bearing, 0.006);
    // abutment fingers (grow from their base toward the gap)
    const abutFingers = [];
    for (let k = 0; k < 10; k++) {
      const z = -0.9 + PITCH * k;
      const f = P.box(AB - AT, FH, FW, M.teeth, 0.01); fixed.add(f); abutFingers.push({ f, z });
    }
    // edge beam over the abutment (near side): solid at frame 0, glass after the glass move
    const fasciaA = [[WALL + 0.004, 0.0], [2.2, 0.0], [2.2, -1.02], [WALL + 0.004, -1.02]];
    slab(fixed, fasciaA, HW + 0.01, HW + 0.05, M.fasciaSolid);
    slab(fixed, fasciaA, HW + 0.01, HW + 0.05, M.fasciaGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });

    // ================================================================== DECK (moves as one with xD)
    const deck = new THREE.Group(); scene.add(deck);              // local x = 0 is the deck end
    box(deck, -DECK_L, 0, YB, YT, -HW, HW, M.deck, 0.012);
    box(deck, -DECK_L, -FB - 0.2, YT, 0.0, -HW, HW, M.asphalt, 0.004);                 // road on the deck
    box(deck, -FB - 0.2, -FB, YT, 0.0, -HW, HW, M.plate, 0.004);                       // comb back plate
    for (let x = -0.35; x > -DECK_L; x -= 0.55) box(deck, x - 0.03, x + 0.03, YB + 0.04, YT - 0.04, HW, HW + 0.025, M.rib, 0.006);   // stiffeners
    box(deck, -0.45, -0.15, -0.91, YB, -0.7, 0.7, M.bearing, 0.008);                    // bearing: upper slider (moves with the deck)
    box(deck, -0.43, -0.17, -0.87, -0.79, -0.72, 0.72, M.pad, 0.006);
    const deckFingers = [];
    for (let k = 0; k < 11; k++) {
      const z = -1.0 + PITCH * k;
      const f = P.box(FL, FH, FW, M.teeth, 0.01); deck.add(f); deckFingers.push({ f, z });
    }
    const fasciaD = [[-DECK_L, 0.0], [-0.004, 0.0], [-0.004, -0.85], [-DECK_L, -0.85]];
    slab(deck, fasciaD, HW + 0.03, HW + 0.07, M.fasciaSolid);
    slab(deck, fasciaD, HW + 0.03, HW + 0.07, M.fasciaGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });

    // ================================================================== THE TYRE
    const wheel = new THREE.Group(); scene.add(wheel);
    {
      const tyre = P.mesh(new THREE.CylinderGeometry(R, R, 0.21, 64), M.tyre); tyre.rotation.x = Math.PI / 2; wheel.add(tyre);
      const side = P.mesh(new THREE.TorusGeometry(R - 0.035, 0.035, 12, 64), M.tyre); side.position.z = 0.105; wheel.add(side);
      const rim = P.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.215, 48), M.rim); rim.rotation.x = Math.PI / 2; wheel.add(rim);
      const hub = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.23, 24), M.bolt); hub.rotation.x = Math.PI / 2; wheel.add(hub);
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        const b = P.mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.225, 12), M.bolt); b.rotation.x = Math.PI / 2;
        b.position.set(0.12 * Math.cos(a), 0.12 * Math.sin(a), 0); wheel.add(b);
      }
    }

    // ================================================================== ANNOTATIONS
    const glowBox = (w, h, d) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.renderOrder = 10; o.visible = false; scene.add(o); return o; };
    const glowRing = (r, tube) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), m); o.renderOrder = 10; o.visible = false; scene.add(o); return o; };
    const endBar = glowBox(0.018, 0.78, 0.018);                       // the deck end, "the end moves"
    const measure = glowBox(1, 0.022, 0.022);                         // the travel, "a hand's width"
    const mTickA = glowBox(0.018, 0.16, 0.018), mTickB = glowBox(0.018, 0.16, 0.018);
    const gapEdgeA = glowBox(0.022, 0.022, 2 * HW), gapEdgeB = glowBox(0.022, 0.022, 2 * HW);   // the plain gap's two edges
    const dropRing = glowRing(0.09, 0.013), dropCore = glowRing(0.09, 0.004); dropCore.renderOrder = 11;
    const overlap = glowBox(1, 0.008, 2 * HW - 0.1);                  // the overlap band
    const meshLine = glowBox(0.016, 0.016, 2 * HW - 0.1);
    const ovA = glowBox(0.02, 0.02, 2 * HW - 0.1), ovB = glowBox(0.02, 0.02, 2 * HW - 0.1);   // the overlap's two edges             // "meshed": the line where the tips pass
    const okRing = glowRing(0.12, 0.012); okRing.rotation.x = Math.PI / 2;
    const weld = glowBox(1, 0.03, 2 * HW - 0.06), weldCore = glowBox(1, 0.034, 2 * HW - 0.06); weldCore.renderOrder = 11;
    const crack = [];
    {
      const pts = []; const N = 14;
      for (let i = 0; i <= N; i++) { const z = -HW + 0.05 + (2 * HW - 0.1) * (i / N); pts.push(V3(1.05 + 0.09 * Math.sin(i * 2.3) + 0.05 * (anim.rand(i + 7) - 0.5), 0.012, z)); }
      for (let i = 0; i < N; i++) {
        const a = pts[i], b = pts[i + 1], d = b.clone().sub(a), L = d.length();
        const o = glowBox(0.03, 0.012, L), core = glowBox(0.011, 0.014, L); core.renderOrder = 11;
        for (const g of [o, core]) { g.position.copy(a).add(b).multiplyScalar(0.5); g.rotation.y = Math.atan2(d.x, d.z); }
        crack.push({ o, core });
      }
    }
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mGrow = arrowMat(C.hot), mShrink = arrowMat(C.cold), mPush = arrowMat(C.stop);
    const aGrow = P.arrow(mGrow, { shaft: 0.03, head: 0.08, headLength: 0.18 }); scene.add(aGrow);
    const aShrink = P.arrow(mShrink, { shaft: 0.03, head: 0.08, headLength: 0.18 }); scene.add(aShrink);
    const aPush = P.arrow(mPush, { shaft: 0.03, head: 0.08, headLength: 0.18 }); scene.add(aPush);
    for (const a of [aGrow, aShrink, aPush]) a.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY DO BRIDGES'], ['HAVE ', ['TEETH', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: tSame - 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    overlay.label({ text: 'Deck', color: C.accent, anchor: () => V3(xDeck(lastT) - 2.2, -0.35, HW + 0.08), at: [300, 560], from: tDeck, to: T.problem - 0.1 });
    overlay.label({ text: 'Gap', color: C.accent, anchor: () => V3((xDeck(lastT) + WALL) / 2, -0.3, HW + 0.05), at: [760, 470], from: tPlain + 0.1, to: tDrop - 0.1 });
    overlay.label({ text: 'Steel teeth', color: C.air, anchor: () => V3(0.25, 0.0, -0.5), at: [820, 400], from: tSteel, to: tFingers + 0.6 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.05, -0.2, 0.15], width: 3.1, az: -38, el: 34 };
    const B_WIDE = { center: [-1.5, -0.45, 0.4], width: 4.7, az: -14, el: 9 };
    const B_CLOSE = { center: [-0.15, -0.4, 0.8], width: 2.0, az: -6, el: 6 };
    const B_GAP = { center: [-0.05, 0.1, 0.7], width: 1.55, az: -6, el: 2 };
    const A_TOP = { center: [0.12, -0.05, 0.05], width: 2.6, az: -26, el: 50 };
    const B_LOW = { center: [0.1, -0.05, 0.45], width: 2.2, az: -46, el: 15 };
    const A_TW = { center: [0.35, -0.05, 0.05], width: 2.7, az: -20, el: 52 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.25, { center: [0.0, -0.18, 0.15], width: 2.85, az: -32, el: 35 }, 'inOut'],
      ...whipOut(T.part, { center: [0.0, -0.18, 0.15], width: 2.85, az: -31, el: 35 }, 40),
      ...whipIn(T.part, B_WIDE, -45),
      [T.problem - 0.2, { ...B_WIDE, center: [-1.3, -0.45, 0.4], width: 4.5, az: -10 }, 'linear'],
      [T.problem + 0.8, B_CLOSE, 'inOut'],
      [T.gap - 0.1, { ...B_CLOSE, center: [-0.1, -0.4, 0.8], az: -2 }, 'linear'],
      [T.gap + 0.8, B_GAP, 'inOut'],
      [T.teeth - 0.2, { ...B_GAP, az: -10, width: 1.95 }, 'linear'],
      ...whipOut(T.teeth, { ...B_GAP, az: -10, width: 1.95 }, -40),
      ...whipIn(T.teeth, A_TOP, 45),
      [tFingers - 0.3, { ...A_TOP, az: -22, el: 52, width: 2.5 }, 'linear'],
      [tFingers + 0.5, { center: [0.1, -0.05, 0.25], width: 2.05, az: -18, el: 54 }, 'inOut'],
      [T.summer + 0.4, { center: [0.08, -0.05, 0.2], width: 2.15, az: -28, el: 50 }, 'inOut'],
      [T.winter + 0.2, { center: [0.05, -0.05, 0.2], width: 2.1, az: -34, el: 48 }, 'inOut'],
      [T.payoff - 0.2, { center: [0.05, -0.05, 0.2], width: 2.05, az: -37, el: 47 }, 'linear'],
      ...whipOut(T.payoff, { center: [0.05, -0.05, 0.2], width: 2.05, az: -37, el: 47 }, 40),
      ...whipIn(T.payoff, B_LOW, -45),
      [T.twist - 0.2, { ...B_LOW, center: [0.3, -0.05, 0.45], az: -40 }, 'linear'],
      ...whipOut(T.twist, { ...B_LOW, center: [0.3, -0.05, 0.45], az: -40 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tCrack - 0.3, { ...A_TW, center: [0.45, -0.05, 0.05], az: -16, width: 2.6 }, 'linear'],
      [T.loop - 0.2, { ...A_TW, center: [0.5, -0.05, 0.05], az: -14, width: 2.55 }, 'linear'],
      ...whipOut(T.loop, { ...A_TW, center: [0.5, -0.05, 0.05], az: -14, width: 2.55 }, 40),
      ...whipIn(T.loop, { center: [-0.1, -0.2, 0.15], width: 3.0, az: -44, el: 33 }, -30),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const HOT = col(C.hot), COLD = col(C.cold);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };

    function update(t) {
      lastT = t;
      const ta = tau(t), xD = xDeck(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tDropC + 0.02, 0.02, 0.32) + shake(t, tCrack + 0.05, 0.03, 0.4);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.0, sh.width * 0.9), [3.0, 7.5, 7]);

      // the glass move: edge beams nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.8, T.end, 'inOut');
      setOpacity(M.fasciaSolid, solid); M.fasciaSolid.depthWrite = false;

      // deck: position and temperature tint
      deck.position.x = xD;
      const heat = Math.max(0, ta), cold = Math.max(0, -ta);
      M.deck.emissive.copy(heat > cold ? HOT : COLD);
      M.deck.emissiveIntensity = (heat > cold ? 0.6 : 0.45) * Math.max(heat, cold) + 0.25 * pulse(t, tDeck + 0.15, 0.5);

      // fingers
      const gd = fingersDeck(t), ga = fingersAbut(t);
      for (const { f, z } of deckFingers) {
        const L = Math.max(0.002, FL * gd);
        f.scale.x = L / FL; f.position.set(-FB + L / 2, YT + FH / 2, z); f.visible = gd > 0.004;
      }
      for (const { f, z } of abutFingers) {
        const L = Math.max(0.002, (AB - AT) * ga);
        f.scale.x = L / (AB - AT); f.position.set(AB - L / 2, YT + FH / 2, z); f.visible = ga > 0.004;
      }
      M.teeth.emissiveIntensity = 0.05 + 0.7 * pulse(t, tSteel + 0.15, 0.5) + 0.3 * window01(t, tSteel, tFingers + 0.6, 0.2, 0.3)
        + 0.6 * pulse(t, tMeshed + 0.1, 0.45) + 0.35 * pulse(t, tSame + 0.1, 0.5);

      // tyre
      const wx = wheelX(t);
      wheel.visible = wx !== null && wx > -3.6 && wx < 2.8;
      if (wheel.visible) {
        const wy = wheelY(t, wx);
        wheel.position.set(wx, wy, WZ); wheel.rotation.z = -wx / R;
      }

      // "the end moves": a yellow bar on the deck end, then the travel between summer and winter
      show(endBar, 0.9 * window01(t, tEnd - 0.1, tHand + 0.1, 0.15, 0.2));
      endBar.position.set(xD + 0.01, (YB + YT) / 2, HW + 0.1); endBar.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tEnd + 0.1, 0.4));
      {
        const a = window01(t, tHand - 0.1, T.gap + 0.1, 0.2, 0.25), xa = XD0 + ext(-1), xb = XD0 + ext(1);
        const g = ramp(t, tHand - 0.1, tHand + 0.35, 'outCubic');
        show(measure, 0.95 * a); measure.scale.x = Math.max(0.01, (xb - xa) * g); measure.position.set(xa + (xb - xa) * g / 2, -0.4, HW + 0.12);
        show(mTickA, 0.95 * a); mTickA.position.set(xa, -0.4, HW + 0.12);
        show(mTickB, 0.95 * a * (g > 0.98 ? 1 : 0)); mTickB.position.set(xb, -0.4, HW + 0.12);
        for (const o of [measure, mTickA, mTickB]) o.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tHand + 0.4, 0.4));
      }

      // the plain gap: a yellow band across it, red ring where the tyre drops in
      {
        const a = window01(t, tPlain + 0.35, T.teeth, 0.2, 0.15);
        show(gapEdgeA, 0.9 * a); gapEdgeA.position.set(xD - 0.01, 0.0, 0);
        show(gapEdgeB, 0.9 * a); gapEdgeB.position.set(WALL + 0.01, 0.0, 0);
        for (const o of [gapEdgeA, gapEdgeB]) o.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tPlain + 0.45, 0.4) + 0.5 * pulse(t, tGWinter + 0.3, 0.4));
        const r = window01(t, tDrop - 0.05, T.teeth, 0.12, 0.15);
        const p = V3((xD + WALL) / 2, -0.02, WZ + 0.16);
        show(dropRing, 0.9 * r); dropRing.position.copy(p); dropRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tDropC + 0.05, 0.35));
        show(dropCore, 0.85 * r); dropCore.position.copy(p); dropCore.material.color.copy(WHITE);
      }

      // the overlap band: from the fixed tips to the deck's tips (yellow on "deep", green on "still overlap")
      {
        const a = window01(t, tMeshed - 0.1, T.payoff, 0.2, 0.1);
        const x0 = AT, x1 = xD - FB + FL;
        show(overlap, 0.12 * a);
        show(ovA, 0.9 * a); ovA.position.set(x0, 0.012, 0); show(ovB, 0.9 * a); ovB.position.set(x1, 0.012, 0); overlap.scale.x = Math.max(0.01, x1 - x0); overlap.position.set((x0 + x1) / 2, 0.008, 0);
        const g = ramp(t, tStill - 0.05, tStill + 0.2);
        overlap.material.color.copy(YEL).lerp(GREEN, g).multiplyScalar(1 + 0.3 * pulse(t, tDeep + 0.1, 0.45) + 0.35 * pulse(t, tStill + 0.2, 0.45));
        for (const o of [ovA, ovB]) o.material.color.copy(overlap.material.color);
        const ml = window01(t, tMeshed - 0.1, T.summer, 0.15, 0.3);
        show(meshLine, 0.8 * ml); meshLine.position.set((x0 + x1) / 2, 0.012, 0); meshLine.scale.x = 1;
        meshLine.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tMeshed + 0.1, 0.4));
      }

      // payoff: green ring under the tyre while it crosses the teeth
      {
        const a = t >= T.payoff && t < T.twist ? window01(t, tCross - 0.45, tCross + 1.0, 0.15, 0.3) : 0;
        show(okRing, 0.9 * a);
        if (wx !== null) okRing.position.set(wx, 0.012, WZ);
        okRing.material.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, tCross, 0.4));
      }

      // growth arrows: orange toward the gap when the deck grows, blue away when it shrinks
      {
        const top = t >= T.teeth && t < T.payoff;          // view from above: arrows on the road
        const ay = top ? 0.1 : -0.4, az = top ? 0.55 : HW + 0.15;
        const gA = Math.max(window01(t, tGrows - 0.05, tShorter - 0.1, 0.15, 0.2), window01(t, tHot - 0.05, tWCold - 0.1, 0.15, 0.2), window01(t, tMoves - 0.1, tHand - 0.1, 0.15, 0.2));
        const sA = Math.max(window01(t, tShorter - 0.1, T.problem - 0.05, 0.15, 0.2), window01(t, tWCold - 0.05, tStill, 0.15, 0.2), window01(t, tHand, tWidth + 0.6, 0.15, 0.2));
        mGrow.opacity = gA; aGrow.visible = gA > 0.01;
        mShrink.opacity = sA; aShrink.visible = sA > 0.01;
        const len = top ? 0.5 : 1.0, xa = top ? xD - FB - 0.08 : xD - FB - 0.3;
        if (aGrow.visible) aGrow.setFromTo([xa - len, ay, az], [xa, ay, az]);
        if (aShrink.visible) aShrink.setFromTo([xa, ay, az], [xa - len, ay, az]);
        // twist: the deck pushes and cannot move
        const pA = window01(t, tTHeat, T.loop, 0.2, 0.15);
        mPush.opacity = pA; aPush.visible = pA > 0.01;
        if (aPush.visible) aPush.setFromTo([xD - FB - 0.6, 0.1, 0.55], [xD - FB - 0.08, 0.1, 0.55], ramp(t, tTHeat, tTHeat + 0.35, 'outCubic'));
      }

      // twist: the weld across the joint, then the crack in the road
      {
        const on = weldOn(t);
        const a = on ? window01(t, tWeld, T.loop + 0.4, 0.1, 0.4) : 0;
        const sweep = ramp(t, tWeld, tShut + 0.1, 'inOut');
        const x0 = AT - 0.02, x1 = xD - FB + FL + 0.02, zl = (2 * HW - 0.06) * Math.max(0.01, sweep);
        for (const o of [weld, weldCore]) { o.scale.set(Math.max(0.01, x1 - x0), 1, Math.max(0.01, sweep)); o.position.set((x0 + x1) / 2, 0.012, -HW + 0.03 + zl / 2); }
        show(weld, 0.75 * a); show(weldCore, 0.0);
        weld.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tShut + 0.1, 0.4) + 0.6 * pulse(t, tCrack, 0.4));
        const ca = t >= tCrack - 0.05 ? window01(t, tCrack - 0.05, T.loop + 0.4, 0.05, 0.4) : 0;
        const grow = ramp(t, tCrack - 0.05, tCrack + 0.3, 'outCubic');
        crack.forEach(({ o, core }, i) => {
          const vis = grow * crack.length > i ? ca : 0;
          show(o, 0.95 * vis); show(core, 0.9 * vis);
          o.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tCrack + 0.15, 0.4)); core.material.color.copy(WHITE);
        });
      }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // the tyre bumping over the comb edges: a tick each time its contact point crosses an edge
    for (let t = 0; t < T.end - 0.02; t += 1 / 120) {
      const a = wheelX(t), b = wheelX(t + 1 / 120);
      if (a === null || b === null) continue;
      if (t >= T.gap && t < T.teeth) continue;
      const xD = xDeck(t);
      for (const e of [xD - FB - 0.2, xD - FB + FL, AT, AB + 0.2]) if (a < e && b >= e) SND(t, 'tick', -15, { pitch: 0.8 });
    }
    // the deck sliding (hook, part, problem, summer, winter)
    SND(tSame + 0.1, 'pop', -14, { pitch: 1.2 });
    SND(tDeck, 'pop', -11);
    SND(tGrows, 'slide', -16, { dur: tHeat + 0.25 - tGrows });
    SND(tShorter - 0.1, 'slide', -16, { dur: tCold + 0.4 - tShorter, pitch: 0.85 });
    SND(tEnd, 'pop', -12, { pitch: 1.1 });
    SND(tMoves, 'slide', -16, { dur: 0.35 });
    SND(tHand + 0.4, 'tick', -12, { pitch: 1.3 });
    SND(tWidth, 'slide', -16, { dur: 0.25, pitch: 0.85 });
    SND(tPlain, 'slide', -14, { dur: 0.5, pitch: 1.2 });
    SND(tPlain + 0.15, 'pop', -12);
    SND(tGWinter, 'slide', -15, { dur: 0.4, pitch: 0.8 });
    // the drop: the tyre falls off the deck edge, then hits the far edge
    { const xL = XLOCK; let tIn = null, tOutE = null;
      for (let t = T.gap; t < T.teeth; t += 1 / 120) { const x = wheelX(t); if (tIn === null && x > xL) tIn = t; if (tOutE === null && x + R * 0.0 > WALL - 0.12) { tOutE = t; break; } }
      if (tIn !== null) SND(tIn + 0.08, 'thunk', -9);
      if (tOutE !== null) SND(tOutE + 0.05, 'clunk', -11);
    }
    SND(tDrop + 0.45, 'buzz', -13);
    cutWhoosh(T.teeth);
    SND(tBoth + 0.4, 'click', -9, { pitch: 1.0 });
    SND(tSides + 0.4, 'click', -9, { pitch: 1.15 });
    SND(tSteel, 'pop', -11, { pitch: 1.05 });
    SND(tMeshed + 0.1, 'tick', -11, { pitch: 1.4 });
    SND(tHot, 'slide', -14, { dur: tDeep + 0.2 - tHot });
    SND(tDeep + 0.2, 'click', -10, { pitch: 0.9 });
    SND(tWCold, 'slide', -14, { dur: tOut + 0.25 - tWCold, pitch: 0.85 });
    SND(tStill + 0.25, 'ding', -12);
    cutWhoosh(T.payoff);
    SND(tCross + 0.35, 'ding', -12, { pitch: 1.1 });
    cutWhoosh(T.twist);
    SND(tWeld, 'slide', -13, { dur: tShut + 0.1 - tWeld, pitch: 1.4 });
    SND(tShut + 0.15, 'clunk', -10);
    SND(tTHeat, 'turn', -15, { dur: tCrack - tTHeat, pitch: 0.8 });
    SND(tCrack + 0.05, 'thunk', -8);
    SND(tCrack + 0.12, 'buzz', -13);
    cutWhoosh(T.loop);
    SND(T.end - 0.35, 'slide', -16, { dur: 0.35 });

    return { update, sounds };
  },
};
