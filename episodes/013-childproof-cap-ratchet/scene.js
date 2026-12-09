// Episode 013 — the child-resistant "push and turn" medicine cap.
// One model of a pill bottle (neutral plastic, threaded neck) with a two-piece cap, sliced through its axis
// (plane z = 0): the inner cap (blue) is screwed onto the neck; the outer cap (orange), the one you grip, sits
// over it, held on by a lip under the inner cap's skirt and free to spin. A ring of slanted teeth sits on top of
// the inner cap and a matching ring hangs from the underside of the outer cap. Turned the opening way without a
// push, the outer teeth ride up the slopes and drop off the steep faces (the clicks); the outer cap lifts a little
// each time and the inner cap never moves. Pushed down, the teeth cannot ride up, so both caps turn together and
// the inner cap unscrews.
// Two views joined by whip-pans: the whole bottle through its glass front half (A), and a low close-up of the
// front of the teeth ring (B, the teeth behind the axis hidden so the front teeth read in profile).
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;
    const TAU = Math.PI * 2;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), slip: cue('slip'), click: cue('click'), press: cue('press'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tPurpose = cue('hook:purpose');
    const tTwo = cue('part:two'), tInner = cue('part:inner'), tScrewed = cue('part:screwed'), tBottle = cue('part:bottle');
    const tOuter = cue('problem:outer'), tGrip = cue('problem:grip'), tSpin = cue('problem:spin');
    const tTwistS = cue('slip:twist'), tTeeth = cue('slip:teeth'), tSlide = cue('slip:slide'), tOver = cue('slip:over');
    const tLifts = cue('click:lifts'), tSlips = cue('click:slips'), tClicks = cue('click:clicks');
    const tPress = cue('press:press'), tLift = cue('press:lift'), tLock = cue('press:lock');
    const tTurn = cue('payoff:turn'), tOpens = cue('payoff:opens');
    const tPush = cue('twist:push'), tTw = cue('twist:twist'), tBoth = cue('twist:both'), tHard = cue('twist:hard');

    // ------------------------------------------------------------------ dimensions
    const BOT = { r: 0.62, y0: -1.0, yS: -0.08, rN: 0.40, yN: 0.08, yL: 0.62, w: 0.035 };
    const THR = { r: 0.412, tube: 0.018, y0: 0.2, turns: 1.75, pitch: 0.171 };   // the neck's thread (right-hand)
    const IN = { r: 0.50, ri: 0.455, y0: 0.24, yT: 0.64, y1: 0.70 };             // inner cap
    const OUT = { r: 0.60, ri: 0.555, y0: 0.09, yLip: 0.13, rLip: 0.47, yT: 0.80, y1: 0.86 };  // outer cap
    const TEETH = { n: 10, r0: 0.24, r1: 0.46, h: 0.10 };
    const pitch = TAU / TEETH.n;
    const UNSCREW = 1.65 * TAU;          // turns until the inner cap's thread is free of the neck
    const frac = (x) => x - Math.floor(x);

    // ------------------------------------------------------------------ motion (pure functions of t)
    // Outer cap angle (positive = anticlockwise seen from above = the opening way).
    const OMEGA = pitch / 0.3;            // the free spin of the hook and the loop: a click every 0.3 s
    // hook: spinning at frame 0, slowing to rest on a whole tooth just before "part"
    const tDec = T.part - 0.75;
    const thDec = OMEGA * tDec;
    const dDec = pitch * Math.ceil((thDec + OMEGA * 0.3) / pitch) - thDec;
    const durDec = (2 * dDec) / OMEGA;
    const thHook = thDec + dDec;
    const thProb = thHook + 3 * pitch;                       // "free to spin": three teeth
    const kSlip = Math.max(3, Math.round((tLifts - 0.45 - tTwistS) / 0.55));
    const thSlip = thProb + kSlip * pitch;                   // "twist it, ... slide up and over": several teeth
    const thClick = thSlip + pitch;                          // "lifts, slips, and clicks back down": one tooth, slowly
    const tLockStart = tLock + 0.05;
    const tFree = tOpens - 0.12;                             // the inner cap's thread leaves the neck
    const lockTurn = (t) => UNSCREW * ramp(t, tLockStart, tFree, 'inOut');
    const tTwRot0 = tTw - 0.05, tTwRot1 = tTw + 0.75;
    const tBoth0 = tBoth + 0.05, tBoth1 = tBoth + 0.9;

    function angles(t) {
      // returns [outer, inner]
      if (t < T.part) {
        if (t < tDec) return [OMEGA * t, 0];
        const u = Math.min(t - tDec, durDec);
        return [thDec + OMEGA * u - (OMEGA * u * u) / (2 * durDec), 0];
      }
      if (t < T.problem) return [thHook, 0];
      if (t < T.slip) return [thHook + 3 * pitch * ramp(t, tSpin - 0.12, tSpin + 0.95, 'inOut'), 0];
      if (t < T.click) return [thProb + kSlip * pitch * ramp(t, tTwistS - 0.05, T.click - 0.12, 'inOutSine'), 0];
      if (t < T.press) return [thSlip + pitch * ramp(t, tLifts - 0.35, tClicks + 0.03, 'inQuad'), 0];
      if (t < T.twist) { const a = lockTurn(t); return [thClick + a, a]; }
      if (t < T.loop) {
        const tw = 2 * pitch * ramp(t, tTwRot0, tTwRot1, 'inOut');
        const both = pitch * ramp(t, tBoth0, tBoth1, 'inOut');
        return [tw + both, both];
      }
      return [OMEGA * (t - T.end), 0];
    }
    // the outer cap's lift as its teeth ride the slopes (exactly the height the inner teeth push it to)
    const liftOf = (rel) => {
      const u = frac(rel / pitch + 1e-6);
      return TEETH.h * u + 0.012 * (u < 0.14 ? Math.sin((Math.PI * u) / 0.14) : 0);
    };
    // the inner cap rises along the thread as it unscrews, then comes off
    const capY = (t, inner) => {
      let y = (THR.pitch * Math.min(inner, UNSCREW)) / TAU;
      if (t >= T.payoff && t < T.twist) y += 0.55 * ramp(t, tFree, tOpens + 0.45, 'outCubic');
      return y;
    };
    // pushing down (0..1): only the arrow and a small squash show it; the teeth are already seated
    const pushAmt = (t) => {
      if (t >= T.press && t < T.payoff) return window01(t, tPress - 0.1, T.payoff + 0.2, 0.15, 0.2);
      if (t >= T.payoff && t < T.twist) return 1 - ramp(t, tFree - 0.2, tFree + 0.1);
      if (t >= T.twist && t < T.loop) return Math.max(window01(t, tPush - 0.08, tPush + 0.55, 0.1, 0.2), window01(t, tBoth - 0.1, T.loop, 0.1, 0.15));
      return 0;
    };

    // ------------------------------------------------------------------ materials
    const IN_CUT = '#a9dcff', OUT_CUT = '#ffd2a6', BOT_COL = '#dfe3ea', BOT_CUT = '#f4f5f7';
    const ghost = mat.ghost(C.ghost, 0.05, 0.5);
    const ds = (m) => { m.side = THREE.DoubleSide; return m; };
    const M = {
      bottle: ds(mat.plastic(BOT_COL, 0.5)), bottleFront: ds(mat.plastic(BOT_COL, 0.5, { transparent: true })), bottleCut: mat.cut(BOT_CUT),
      inner: ds(mat.signal(C.cold, 0.04)), innerFront: ds(mat.signal(C.cold, 0.04)), innerCut: mat.cut(IN_CUT),
      outer: ds(mat.signal(C.hot, 0.04)), outerFront: ds(mat.signal(C.hot, 0.04)), outerCut: mat.cut(OUT_CUT),
      inTeeth: ds(mat.signal(C.cold, 0.06)), outTeeth: ds(mat.signal(C.hot, 0.06)),
      thread: mat.plastic(BOT_COL, 0.5), pill: mat.plastic('#f2f0ea', 0.55),
    };
    M.innerFront.transparent = true; M.outerFront.transparent = true;
    const fronts = [M.bottleFront, M.innerFront, M.outerFront];
    const planes = sectionPlanes();
    // in the close-up (B) the teeth behind the axis are hidden so the front teeth read in profile
    const nearClip = new THREE.Plane(V3(0, 0, 1), 100);
    for (const m of [M.inTeeth, M.outTeeth]) { m.clippingPlanes = [nearClip]; m.clipShadows = true; }
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    const crease = (g) => toCreasedNormals(g, Math.PI / 4);
    const lathe = (pts, m, phiStart, seg = 128) => P.mesh(crease(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, phiStart, Math.PI)), m);
    const halfLathe = (parent, pts, back, front) => {
      parent.add(lathe(pts, back, Math.PI / 2));
      parent.add(lathe(pts, front, -Math.PI / 2));
      parent.add(noShadow(lathe(pts, ghost, -Math.PI / 2)));
    };
    const polyFace = (polys, m) => P.mesh(new THREE.ShapeGeometry(polys.map((p) => new THREE.Shape(v2(p)))), m, { cast: false });
    const mirrorFace = (pts, m) => polyFace([pts.map(([r, y]) => [r, y]), pts.map(([r, y]) => [-r, y]).reverse()], m);
    const P3 = (r, a, y) => [r * Math.cos(a), y, -r * Math.sin(a)];   // angle a: anticlockwise from +x seen from above

    // A ring of slanted teeth: the solid between lower(f) and upper(f), f = 0..1 across each tooth.
    function sawRing(lower, upper, m = 14) {
      const pos = [];
      const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let k = 0; k < TEETH.n; k++) {
        for (let i = 0; i < m; i++) {
          const f0 = i / m, f1 = (i + 1) / m;
          const a0 = (k + f0) * pitch, a1 = (k + f1) * pitch;
          const lo0 = lower(f0), lo1 = lower(f1), up0 = upper(f0), up1 = upper(f1);
          quad(P3(TEETH.r0, a0, up0), P3(TEETH.r1, a0, up0), P3(TEETH.r1, a1, up1), P3(TEETH.r0, a1, up1));   // top
          quad(P3(TEETH.r0, a1, lo1), P3(TEETH.r1, a1, lo1), P3(TEETH.r1, a0, lo0), P3(TEETH.r0, a0, lo0));   // bottom
          quad(P3(TEETH.r1, a0, lo0), P3(TEETH.r1, a1, lo1), P3(TEETH.r1, a1, up1), P3(TEETH.r1, a0, up0));   // outer wall
          quad(P3(TEETH.r0, a1, lo1), P3(TEETH.r0, a0, lo0), P3(TEETH.r0, a0, up0), P3(TEETH.r0, a1, up1));   // inner wall
        }
        const aS = k * pitch, aE = (k + 1) * pitch;
        quad(P3(TEETH.r0, aS, lower(0)), P3(TEETH.r1, aS, lower(0)), P3(TEETH.r1, aS, upper(0)), P3(TEETH.r0, aS, upper(0)));
        quad(P3(TEETH.r1, aE, lower(1)), P3(TEETH.r0, aE, lower(1)), P3(TEETH.r0, aE, upper(1)), P3(TEETH.r1, aE, upper(1)));
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return g;
    }

    stage.floor.position.y = BOT.y0 - 0.005;

    // ================================================================== THE BOTTLE (static)
    const bottle = new THREE.Group(); scene.add(bottle);
    const bProfile = [];
    {
      const { r, y0, yS, rN, yN, yL, w } = BOT;
      bProfile.push([0, y0], [r - 0.06, y0], [r, y0 + 0.06], [r, yS]);
      for (let i = 1; i <= 10; i++) { const s = i / 10; bProfile.push([rN + (r - rN) * Math.cos((s * Math.PI) / 2), yS + (yN - yS) * Math.sin((s * Math.PI) / 2)]); }
      bProfile.push([rN, yL - 0.01], [rN - 0.01, yL], [rN - w, yL], [rN - w, yN + 0.01]);
      for (let i = 10; i >= 1; i--) { const s = i / 10; bProfile.push([rN - w + (r - rN) * Math.cos((s * Math.PI) / 2), yS + (yN - yS) * Math.sin((s * Math.PI) / 2)]); }
      bProfile.push([r - w, yS], [r - w, y0 + w + 0.04], [r - w - 0.04, y0 + w], [0, y0 + w]);
    }
    halfLathe(bottle, bProfile, M.bottle, M.bottleFront);
    bottle.add(mirrorFace(bProfile, M.bottleCut));
    // the neck's thread: a raised helix (back half solid, front half glass)
    {
      const pts = [];
      const steps = 140;
      for (let i = 0; i <= steps; i++) { const a = (i / steps) * THR.turns * TAU; pts.push(P3(THR.r, a, THR.y0 + (THR.pitch * a) / TAU)); }
      const back = P.tube(pts, THR.tube, withClip(mat.plastic(BOT_COL, 0.5), planes.back), { tension: 0.5, segments: 360 });
      const frontS = P.tube(pts, THR.tube, withClip(mat.plastic(BOT_COL, 0.5, { transparent: true }), planes.front), { tension: 0.5, segments: 360 });
      const frontG = P.tube(pts, THR.tube, withClip(mat.ghost(C.ghost, 0.06, 0.5), planes.front), { tension: 0.5, segments: 360 });
      fronts.push(frontS.material);
      bottle.add(back, frontS, noShadow(frontG));
      M.threadBack = back.material; M.threadFront = frontS.material;
    }
    // a few pills inside
    [[-0.22, 0.1, 30], [0.18, -0.2, -20], [0.02, 0.24, 75], [0.3, 0.12, 10], [-0.12, -0.28, -55]].forEach(([x, z, a], i) => {
      const pill = P.pin(0.07, 0.26, M.pill, { chamfer: 1 });
      pill.rotation.set(0, a * DEG, Math.PI / 2); pill.position.set(x, BOT.y0 + BOT.w + 0.07 + (i === 2 ? 0.12 : 0), z);
      if (i === 2) pill.rotation.x = 0.3;
      bottle.add(pill);
    });

    // ================================================================== THE INNER CAP (blue): screwed on
    const innerG = new THREE.Group(); scene.add(innerG);           // rises as it unscrews (no rotation: sliced)
    const innerRot = new THREE.Group(); innerG.add(innerRot);       // turns with the cap (teeth)
    const inProfile = [[0, IN.y1], [IN.r - 0.02, IN.y1], [IN.r, IN.y1 - 0.02], [IN.r, IN.y0], [IN.ri, IN.y0], [IN.ri, IN.yT], [0, IN.yT]];
    halfLathe(innerG, inProfile, M.inner, M.innerFront);
    innerG.add(mirrorFace(inProfile, M.innerCut));
    const inTeeth = P.mesh(sawRing(() => IN.y1, (f) => IN.y1 + TEETH.h * f), M.inTeeth);
    innerRot.add(inTeeth);
    // the glowing line along the slopes of the inner teeth (outer edge)
    const contactMat = mat.glow(); contactMat.depthTest = true; contactMat.clippingPlanes = [nearClip];
    {
      const path = new THREE.CurvePath();
      const rr = TEETH.r1 + 0.006;
      for (let k = 0; k < TEETH.n; k++) {
        for (let i = 0; i < 8; i++) {
          const f0 = i / 8, f1 = (i + 1) / 8;
          path.add(new THREE.LineCurve3(V3(...P3(rr, (k + f0) * pitch, IN.y1 + TEETH.h * f0 + 0.002)), V3(...P3(rr, (k + f1) * pitch, IN.y1 + TEETH.h * f1 + 0.002))));
        }
        path.add(new THREE.LineCurve3(V3(...P3(rr, (k + 1) * pitch, IN.y1 + TEETH.h + 0.002)), V3(...P3(rr, (k + 1) * pitch, IN.y1 + 0.002))));
      }
      const line = new THREE.Mesh(new THREE.TubeGeometry(path, TEETH.n * 9 * 6, 0.0075, 8, true), contactMat);
      line.renderOrder = 9; innerRot.add(line);
    }

    // ================================================================== THE OUTER CAP (orange): the one you grip
    const outerG = new THREE.Group(); scene.add(outerG);
    const outerRot = new THREE.Group(); outerG.add(outerRot);
    const outProfile = [[0, OUT.y1], [OUT.r - 0.03, OUT.y1], [OUT.r, OUT.y1 - 0.03], [OUT.r, OUT.y0 + 0.02], [OUT.r - 0.02, OUT.y0], [OUT.rLip, OUT.y0], [OUT.rLip, OUT.yLip], [OUT.ri, OUT.yLip], [OUT.ri, OUT.yT], [0, OUT.yT]];
    halfLathe(outerG, outProfile, M.outer, M.outerFront);
    outerG.add(mirrorFace(outProfile, M.outerCut));
    const outTeeth = P.mesh(sawRing((f) => IN.y1 + TEETH.h * f, () => OUT.yT + 0.004), M.outTeeth);
    outerRot.add(outTeeth);
    // grip ribs round the skirt (they show the outer cap turning): back ones solid, front ones glass
    {
      const ribBack = withClip(mat.signal(C.hot, 0.04), planes.back);
      const ribFront = withClip(mat.signal(C.hot, 0.04), planes.front); ribFront.transparent = true; fronts.push(ribFront);
      const ribGhost = withClip(mat.ghost(C.ghost, 0.05, 0.45), planes.front);
      M.ribBack = ribBack; M.ribFront = ribFront;
      for (let k = 0; k < 36; k++) {
        const a = (k / 36) * TAU;
        for (const [m, sh] of [[ribBack, true], [ribFront, true], [ribGhost, false]]) {
          const rib = P.box(0.028, 0.52, 0.03, m, 0.01);
          const [x, , z] = P3(OUT.r + 0.008, a, 0);
          rib.position.set(x, (OUT.y0 + OUT.y1) / 2 + 0.02, z); rib.rotation.y = a;
          if (!sh) noShadow(rib);
          outerRot.add(rib);
        }
      }
    }

    // ================================================================== ANNOTATIONS
    const glowMat = () => { const m = mat.glow(); return m; };
    // curved twist arrow round the front of the outer cap, pointing the opening way
    const twistMat = glowMat();
    const twistArrow = new THREE.Group(); scene.add(twistArrow);
    {
      const R = 0.74, a0 = -128 * DEG, a1 = -52 * DEG;
      const pts = []; for (let i = 0; i <= 24; i++) pts.push(P3(R, lerp(a0, a1, i / 24), 0));
      const arc = P.tube(pts, 0.018, twistMat, { segments: 60 }); arc.renderOrder = 12; noShadow(arc);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.052, 0.13, 24), twistMat); head.renderOrder = 12;
      head.position.set(...P3(R, a1, 0));
      head.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(-Math.sin(a1), 0, -Math.cos(a1)));
      head.position.add(V3(-Math.sin(a1), 0, -Math.cos(a1)).multiplyScalar(0.05));
      twistArrow.add(arc, head);
    }
    // push arrow (down, onto the top of the outer cap)
    const pushMat = mat.emissive(C.accent, 2.0); pushMat.transparent = true;
    const pushArrow = P.arrow(pushMat, { shaft: 0.026, head: 0.075, headLength: 0.15 }); pushArrow.traverse((o) => { o.renderOrder = 12; o.castShadow = false; }); scene.add(pushArrow);
    // small "lifts" arrows either side on the outer cap's top (close-up)
    const liftMat = mat.emissive(C.accent, 2.0); liftMat.transparent = true;
    const liftArrows = [-0.2, 0.2].map(() => { const a = P.arrow(liftMat, { shaft: 0.012, head: 0.034, headLength: 0.07 }); a.traverse((o) => { o.renderOrder = 12; o.castShadow = false; }); scene.add(a); return a; });
    // green ring on the open bottle's mouth
    const openRing = new THREE.Mesh(new THREE.TorusGeometry(BOT.rN - 0.015, 0.012, 12, 72), glowMat());
    openRing.rotation.x = Math.PI / 2; openRing.position.y = BOT.yL + 0.01; openRing.renderOrder = 10; scene.add(openRing);
    // the thread's glow on "screwed" (a thin helix just outside the thread)
    const threadGlowMat = glowMat(); threadGlowMat.depthTest = true;
    {
      const pts = [];
      for (let i = 0; i <= 140; i++) { const a = (i / 140) * THR.turns * TAU; pts.push(P3(THR.r + 0.012, a, THR.y0 + (THR.pitch * a) / TAU)); }
      const g = P.tube(pts, 0.006, threadGlowMat, { segments: 360 }); g.renderOrder = 9; noShadow(g); bottle.add(g);
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY IT JUST'], [['CLICKS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Inner cap', color: C.cold, anchor: () => V3(-IN.r + 0.02, innerG.position.y + 0.42, 0.0), at: [250, 1110], from: tInner, to: T.problem - 0.1 });
    overlay.label({ text: 'Outer cap', color: C.hot, anchor: () => V3(OUT.r - 0.02, outerG.position.y + 0.62, 0.0), at: [790, 470], from: tOuter, to: T.slip - 0.1 });
    overlay.label({ text: 'Teeth', color: C.accent, anchor: () => V3(-0.12, IN.y1 + 0.03, 0.43), at: [260, 1100], from: tTeeth, to: T.click - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0, -0.06, 0], width: 2.75, az: -22, el: 22 };
    const A_HOOK = { center: [0, 0.38, 0], width: 2.0, az: -12, el: 30 };
    const A_SIDE = { center: [0, 0.34, 0], width: 1.85, az: 6, el: 10 };
    const A_PROB = { center: [0, 0.5, 0], width: 1.7, az: 18, el: 26 };
    const B_TEETH = { center: [0, 0.76, 0.40], width: 0.64, az: 0, el: 5 };
    const B_CLICK = { center: [0, 0.77, 0.40], width: 0.56, az: -5, el: 6 };
    const B_PRESS = { center: [0, 0.87, 0.36], width: 0.85, az: 6, el: 8 };
    const A_PAY = { center: [0, 0.3, 0], width: 2.3, az: -16, el: 20 };
    const A_OFF = { center: [0, 0.55, 0], width: 2.5, az: -10, el: 24 };
    const A_TW = { center: [0, 0.42, 0], width: 2.0, az: 16, el: 26 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.3, A_HOOK, 'inOut'],
      [tScrewed - 0.2, A_SIDE, 'inOut'],
      [T.problem - 0.1, { ...A_SIDE, az: 2, width: 1.8 }, 'linear'],
      [tGrip, A_PROB, 'inOut'],
      [T.slip - 0.2, { ...A_PROB, az: 22, width: 1.65 }, 'linear'],
      ...whipOut(T.slip, { ...A_PROB, az: 22, width: 1.65 }, 40),
      ...whipIn(T.slip, B_TEETH, -45),
      [T.click - 0.2, { ...B_TEETH, az: 4, width: 0.62 }, 'linear'],
      [tLifts, B_CLICK, 'inOut'],
      [T.press - 0.1, { ...B_CLICK, az: -2 }, 'linear'],
      [tPress + 0.3, B_PRESS, 'inOut'],
      [T.payoff - 0.2, { ...B_PRESS, az: 10 }, 'linear'],
      ...whipOut(T.payoff, { ...B_PRESS, az: 10 }, 40),
      ...whipIn(T.payoff, A_PAY, -45),
      [tFree, { ...A_PAY, az: -10, width: 2.25 }, 'inOut'],
      [tOpens + 0.5, A_OFF, 'inOut'],
      [T.twist - 0.2, { ...A_OFF, az: -6 }, 'linear'],
      ...whipOut(T.twist, { ...A_OFF, az: -6 }, 40),
      ...whipIn(T.twist, A_TW, -45),
      [tBoth, { ...A_TW, az: 8, width: 1.9 }, 'inOut'],
      [T.loop - 0.16, { ...A_TW, az: 4, width: 1.88 }, 'linear'],
      ...whipOut(T.loop, { ...A_TW, az: 4, width: 1.88 }, -40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -30, width: 3.0 }, 45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);
    const inB = (t) => t >= T.slip && t < T.payoff;

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), GREEN = col(C.go).multiplyScalar(2.2), YEL = col(C.accent).multiplyScalar(2.0);
    const BLUE = col(C.cold).multiplyScalar(1.9);

    function update(t) {
      const B = inB(t);
      nearClip.constant = B ? -0.04 : 100;
      // camera (+ a small shake when the teeth click home and when they lock)
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tClicks + 0.04, 0.012, 0.3) + shake(t, tLockStart + 0.02, 0.014, 0.32) + shake(t, tPush + 0.05, 0.01, 0.25);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(1.6, sh.width * 0.9), [3.0, 7.5, 6.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      for (const m of fronts) { setOpacity(m, frontA); m.depthWrite = false; }

      // the caps
      const [th, ti] = angles(t);
      const yIn = capY(t, ti);
      const push = pushAmt(t);
      const lift = liftOf(th - ti);
      innerG.position.y = yIn;
      innerRot.rotation.y = ti;
      outerG.position.y = yIn + lift - 0.006 * push;
      outerRot.rotation.y = th;

      // glowing slope line: yellow on "teeth", red when they slip, yellow on "press down", green once locked
      let ca = 0, cc = YEL;
      if (t >= T.slip && t < T.click) ca = window01(t, tTeeth - 0.05, T.click + 0.2, 0.15, 0.2);
      if (t >= T.click && t < T.press) { ca = 1; cc = t >= tSlips - 0.05 ? RED : YEL; }
      if (t >= T.press && t < T.payoff) { ca = 1; cc = t >= tLock - 0.05 ? GREEN : YEL; }
      if (t >= T.payoff && t < T.twist) { ca = 1 - ramp(t, tFree - 0.3, tFree + 0.2); cc = GREEN; }
      if (t >= T.twist && t < T.loop) {
        ca = Math.max(window01(t, tTw - 0.1, tTwRot1 + 0.2, 0.1, 0.2), window01(t, tBoth - 0.1, T.loop, 0.1, 0.15));
        cc = t >= tBoth - 0.1 ? GREEN : RED;
      }
      contactMat.opacity = 0.95 * ca; contactMat.visible = ca > 0.01;
      contactMat.color.copy(cc).multiplyScalar(1 + 0.6 * pulse(t, tTeeth + 0.1, 0.4) + 0.6 * pulse(t, tSlips + 0.1, 0.4) + 0.35 * pulse(t, tLock + 0.1, 0.45));

      // twist arrow: yellow (spinning), red (slipping), green (both caps turning together)
      let ta = 0, tc = YEL;
      if (t < T.part) ta = window01(t, 0.0, T.part - 0.4, 0.001, 0.3);
      else if (t >= T.problem && t < T.slip) ta = window01(t, tSpin - 0.25, tSpin + 1.0, 0.15, 0.25);
      else if (t >= T.slip && t < T.click) ta = window01(t, tTwistS - 0.15, T.click + 0.2, 0.15, 0.2);
      else if (t >= T.click && t < T.press) { ta = window01(t, tLifts - 0.4, tClicks + 0.4, 0.15, 0.3); tc = t >= tSlips - 0.05 ? RED : YEL; }
      else if (t >= T.press && t < T.twist) { ta = t < T.payoff ? window01(t, tLock - 0.1, T.payoff + 1, 0.15, 0.2) : window01(t, T.payoff - 1, tFree, 0.15, 0.25); tc = GREEN; }
      else if (t >= T.twist && t < T.loop) { ta = Math.max(window01(t, tTw - 0.15, tTwRot1 + 0.15, 0.1, 0.2), window01(t, tBoth - 0.1, T.loop, 0.1, 0.15)); tc = t >= tBoth - 0.1 ? GREEN : RED; }
      else ta = window01(t, T.loop + 0.1, T.end, 0.2, 0.001);
      twistMat.opacity = 0.95 * ta; twistMat.visible = ta > 0.01; twistMat.color.copy(tc);
      // in the close-up the arrow sits just above the teeth
      twistArrow.position.y = B ? yIn + OUT.y1 + 0.09 : yIn + 0.48;
      twistArrow.scale.setScalar(B ? 0.72 : 1);

      // push arrow
      const pa = push > 0.01 ? Math.min(1, push * 1.4) : 0;
      pushMat.opacity = 0.95 * pa;
      const pzA = B ? 0.32 : 0.0;
      const topY = outerG.position.y + OUT.y1;
      const grow = t >= T.twist && t < T.loop ? Math.max(ramp(t, tPush - 0.08, tPush + 0.15, 'outCubic') * (t < tBoth - 0.1 ? 1 : 0), t >= tBoth - 0.1 ? ramp(t, tBoth - 0.1, tBoth + 0.15, 'outCubic') : 0)
        : ramp(t, tPress - 0.1, tPress + 0.18, 'outCubic');
      const L = B ? 0.3 : 0.42;
      pushArrow.setFromTo([0, topY + 0.03 + L, pzA], [0, topY + 0.03, pzA], pa > 0.01 ? Math.max(0.05, grow) : 0);
      pushMat.color.copy(col(C.accent)).multiplyScalar(1.8 * (1 + 0.15 * pulse(t, tPress + 0.15, 0.4)));

      // "lifts": two small up arrows on the outer cap's top in the close-up
      const la = t >= T.click && t < T.press ? window01(t, tLifts - 0.15, tSlips + 0.1, 0.12, 0.2) : 0;
      liftMat.opacity = 0.95 * la;
      liftArrows.forEach((a, i) => { const x = [-0.2, 0.2][i]; a.setFromTo([x, topY + 0.02, 0.42], [x, topY + 0.15, 0.42], la > 0.01 ? ramp(t, tLifts - 0.15, tLifts + 0.2, 'outCubic') : 0); });

      // open bottle
      const oa = t >= T.payoff && t < T.twist ? window01(t, tOpens + 0.05, T.twist, 0.15, 0.2) : 0;
      openRing.visible = oa > 0.01; openRing.material.opacity = oa; openRing.material.color.copy(GREEN).multiplyScalar(1 + 0.5 * pulse(t, tOpens + 0.25, 0.45));
      // thread glow on "screwed"
      const tg = t >= T.part && t < T.problem ? window01(t, tScrewed - 0.05, T.problem - 0.05, 0.12, 0.25) : 0;
      threadGlowMat.opacity = 0.9 * tg; threadGlowMat.visible = tg > 0.01; threadGlowMat.color.copy(YEL);

      // part glows: "two caps" (both), "inner cap", "outer cap"
      const glowIn = 0.04 + 0.55 * pulse(t, tTwo + 0.25, 0.55) + 0.5 * pulse(t, tInner + 0.15, 0.5);
      const glowOut = 0.04 + 0.55 * pulse(t, tTwo + 0.05, 0.55) + 0.5 * pulse(t, tOuter + 0.15, 0.5) + 0.3 * pulse(t, tGrip + 0.15, 0.4);
      for (const m of [M.inner, M.innerFront, M.inTeeth]) m.emissiveIntensity = glowIn + (m === M.inTeeth ? 0.12 * pulse(t, tTeeth + 0.15, 0.5) : 0);
      for (const m of [M.outer, M.outerFront, M.outTeeth, M.ribBack, M.ribFront]) m.emissiveIntensity = glowOut + (m === M.outTeeth ? 0.12 * pulse(t, tTeeth + 0.15, 0.5) : 0);
      void BLUE;
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // every drop of the outer teeth off a steep face is a click: found from the same lift function
    {
      let prev = liftOf(angles(0)[0] - angles(0)[1]);
      let last = -1;
      for (let t = 1 / 240; t < T.end; t += 1 / 240) {
        const [a, b] = angles(t);
        const l = liftOf(a - b);
        if (l < prev - TEETH.h * 0.5 && t - last > 0.08) {
          const deliberate = Math.abs(t - (tClicks + 0.03)) < 0.1;
          SND(t, deliberate ? 'click' : 'tick', deliberate ? -9 : -15, { pitch: deliberate ? 1.0 : 1.25 + 0.1 * ((Math.round(t * 7) % 3) - 1) });
          last = t;
        }
        prev = l;
      }
    }
    SND(tTwo + 0.05, 'tick', -14, { pitch: 1.1 });
    SND(tInner + 0.05, 'pop', -12);
    SND(tScrewed + 0.05, 'slide', -18, { dur: 0.6 });
    SND(tOuter + 0.05, 'pop', -12, { pitch: 0.95 });
    cutWhoosh(T.slip);
    SND(tTeeth + 0.05, 'pop', -12, { pitch: 1.1 });
    SND(tSlips + 0.25, 'buzz', -17);
    SND(tPress + 0.05, 'thunk', -12, { pitch: 1.05 });
    SND(tLockStart + 0.02, 'clunk', -10);
    SND(tLockStart + 0.1, 'turn', -14, { dur: T.payoff - tLockStart });
    cutWhoosh(T.payoff);
    SND(T.payoff + 0.05, 'turn', -13, { dur: tFree - T.payoff });
    SND(tFree + 0.05, 'slide', -15, { dur: 0.4 });
    SND(tOpens + 0.35, 'ding', -11);
    cutWhoosh(T.twist);
    SND(tPush + 0.05, 'thunk', -13);
    SND(tBoth + 0.1, 'clunk', -13);
    SND(tBoth + 0.15, 'turn', -15, { dur: 0.75 });
    cutWhoosh(T.loop);
    return { update, sounds };
  },
};
