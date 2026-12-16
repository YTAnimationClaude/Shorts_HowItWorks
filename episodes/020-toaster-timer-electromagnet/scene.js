// Episode 020 — the pop-up toaster: a timer, an electric magnet and a spring. Nothing looks at the toast.
// One set: the whole toaster, sliced through its middle (plane z = 0). The back half of the shell is solid with
// matte cut faces, the front half is glass. Inside: two slices of bread on the carriage, three heating elements
// (mica sheets wound with wire), and at the right-hand end the mechanism: the guide rod, the carriage's slider
// with its iron plate, the electric magnet under it, the spring above it, and the wire from the timer behind the
// browning dial to the magnet. The lever knob and the dial sit outside the front face and stay solid.
// One mechanical state drives everything: the carriage height c(t) (0 = down and held, 1 = up). The bread rides
// it and flies a little when the carriage stops at the top. The timer's remaining time drives the ring of ticks.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), dial: cue('dial'), count: cue('count'), cut: cue('cut'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const W1 = T.part - 0.08;      // open view -> right half (push down)
    const W2 = T.problem - 0.08;   // -> mechanism (spring)
    const W3 = T.dial - 0.08;      // -> dial
    const W4 = T.count - 0.08;     // -> whole toaster (counting down, bread browning)
    const W5 = T.cut - 0.08;       // -> mechanism (power cut)
    const W6 = T.payoff - 0.08;    // -> right half (the pop)
    const W7 = T.twist - 0.08;     // -> whole toaster (already brown toast)
    const W8 = T.loop - 0.08;      // -> back to the opening view

    const tBrownH = cue('hook:brown');
    const tPush = cue('part:push'), tDown = cue('part:down'), tElec = cue('part:electric'), tMag = cue('part:magnet'), tHolds = cue('part:holds'), tHeats = cue('part:heats');
    const tSpring = cue('problem:spring'), tPulls = cue('problem:pulls'), tWay = cue('problem:way'), tThrow = cue('problem:throw'), tUp = cue('problem:up');
    const tBrowning = cue('dial:browning'), tCheck = cue('dial:check'), tColor = cue('dial:color'), tSets = cue('dial:sets'), tTimeD = cue('dial:time');
    const tCounts = cue('count:counts'), tWhatever = cue('count:whatever'), tColorC = cue('count:color'), tTurns = cue('count:turns');
    const tOut = cue('cut:out'), tCuts = cue('cut:cuts'), tPower = cue('cut:power'), tMagC = cue('cut:magnet');
    const tLets = cue('payoff:lets'), tGo = cue('payoff:go'), tSpringP = cue('payoff:spring'), tFires = cue('payoff:fires');
    const tPut = cue('twist:put'), tToastT = cue('twist:toast'), tAlready = cue('twist:already'), tFull = cue('twist:full'), tTimeT = cue('twist:time');

    // the release: just after "go", in the pause before "and the spring fires"
    const tRel = Math.min(tGo + 0.3, tSpringP - 0.35);
    const RISE = 0.2;                            // seconds for the carriage to shoot up
    // pushes (the lever going down)
    const push1 = [tPush + 0.02, tDown + 0.12];
    const push2 = [tPut + 0.05, Math.min(tToastT + 0.3, tAlready - 0.1)];

    // ------------------------------------------------------------------ dimensions (toaster units)
    const X0 = -1.35, X1 = 1.45, Y0 = -0.75, Y1 = 0.75, Z1 = 0.6, WT = 0.04;
    const SLOT = [-1.15, 0.75];                  // slot length (x)
    const ZS = 0.22, SW = 0.1;                   // slot centres at z = +-0.22, half width 0.1
    const XR = 1.15;                             // guide rod (x), at z = 0
    const XM = 1.3;                              // magnet (x)
    const XL = 0.95;                             // lever arm, front slot and dial (x)
    const YS0 = -0.42, TRAVEL = 0.55;            // slider centre when down; carriage travel
    const ysAt = (c) => YS0 + TRAVEL * c;
    const MAG_TOP = YS0 - 0.115;                 // the plate's underside when down = the magnet's top
    const BREAD = { x0: -0.78, x1: 0.38, h: 1.08 };
    const DIAL = [XL, 0.45, Z1 + 0.03];        // browning dial on the front face, above the lever slot

    // ------------------------------------------------------------------ states (pure functions of t)
    // carriage: 1 = up, 0 = down and held by the magnet
    const carriage = (t) => {
      if (t < W1) return 0;
      if (t < tRel) return 1 - ramp(t, push1[0], push1[1], 'inOut');
      if (t < W7) { const u = clamp((t - tRel) / RISE); return u < 1 ? u * u * (3 - 2 * u) * 0.25 + 0.75 * (1 - (1 - u) ** 3) : 1 + 0.025 * Math.sin((t - tRel - RISE) * 30) * Math.exp(-(t - tRel - RISE) * 9); }
      return 1 - ramp(t, push2[0], push2[1], 'inOut');
    };
    const held = (t) => (t < W1 ? 1 : t < tRel ? (t >= push1[1] ? 1 : 0) : t < W7 ? 0 : (t >= push2[1] ? 1 : 0));
    // the strain of the spring against the magnet ("trying to throw the toast back up"): a tremble, no movement
    const tremble = (t) => (t >= tThrow - 0.1 && t < W3 ? 0.006 * window01(t, tThrow - 0.1, tUp + 0.3, 0.1, 0.3) * Math.sin(t * 47) : 0);
    // the bread's hop above the carriage after the pop
    const FLY = 0.62, PEAK = 0.34;
    const hop = (t) => {
      const t0 = tRel + RISE * 0.8;
      if (t < t0 || t >= W7) return 0;
      const u = t - t0;
      if (u < FLY) return 4 * PEAK * (u / FLY) * (1 - u / FLY);
      const v = u - FLY;                         // a small bounce
      return v < 0.22 ? 4 * 0.035 * (v / 0.22) * (1 - v / 0.22) : 0;
    };
    const tLand = tRel + RISE * 0.8 + FLY;
    // power: the elements and the magnet are on while the carriage is held
    const power = (t) => {
      if (t < W1) return 1;
      if (t < W5) return t >= push1[1] ? ramp(t, push1[1] - 0.05, push1[1] + 0.25, 'linear') : 0;
      if (t < W6) return 1 - ramp(t, tCuts + 0.05, tPower + 0.1, 'linear');
      if (t < W7) return 0;
      return ramp(t, push2[1] - 0.05, push2[1] + 0.25, 'linear');
    };
    const magPower = power;
    const heat = (t) => {
      if (t >= W5 && t < W6) return 1;                       // the heat stays on until the carriage rises
      if (t >= W6 && t < W7) return 1 - ramp(t, tRel + 0.05, tRel + 0.45, 'linear');
      return power(t);
    };
    // the timer: fraction of the set time still to run (the ring of ticks around the dial)
    const RATE = 0.04;                                       // the full time is long: barely moves in the twist
    const tFullSet = tFull + 0.05;
    const remEnd = 1 - RATE * Math.max(0, T.end - (tFullSet + 0.6));
    const remaining = (t) => {
      if (t < W1) return remEnd - RATE * t;                  // continues from the last frame (loop)
      if (t < tSets - 0.05) return 0;
      if (t < W7) {
        const set = ramp(t, tSets - 0.05, tTimeD + 0.2, 'inOut');
        if (t < tCounts) return set;
        return 1 - ramp(t, tCounts, tOut + 0.05, 'linear');
      }
      if (t < tFullSet) return 0;
      const fill = ramp(t, tFullSet, tFullSet + 0.6, 'inOut');
      return fill - RATE * Math.max(0, t - (tFullSet + 0.6));
    };
    const ringVis = (t) => {
      if (t < W1) return 1;
      if (t >= W3 && t < W6) return t < W4 ? window01(t, tSets - 0.2, W4 + 0.1, 0.15, 0.05) : t < W5 ? 1 : window01(t, W5, W6 + 0.1, 0.05, 0.05);
      if (t >= W7) return ramp(t, tFullSet - 0.25, tFullSet, 'linear');
      return 0;
    };
    // browning: 0 pale, 0.55 golden brown, 1 nearly black
    const brownAt = (t) => {
      if (t < W1) return 0.8 + 0.02 * (t / W1);
      if (t < W7) {
        const a = 0.12 * ramp(t, push1[1], T.count, 'linear');
        const b = 0.33 * ramp(t, tWhatever - 0.3, tTurns + 0.3, 'inOut');
        const c = 0.1 * ramp(t, tTurns + 0.3, tRel, 'linear');
        return a + b + c;
      }
      return 0.55 + 0.25 * ramp(t, push2[1] + 0.2, T.end, 'linear');
    };

    // =================================================================== THE TOASTER
    const planes = sectionPlanes();
    const BODY = '#b7bec8', BODY_CUT = '#e2e6ec';
    const fronts = [];
    const tst = new THREE.Group(); scene.add(tst);
    const S = {};
    const boxAt = (x0, y0, z0, x1, y1, z1, m, r = 0.012) => { const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, r); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
    {
      // shell: walls as boxes. Back half solid (clipped), front half a fading skin + glass (both clipped to z > 0).
      const backM = withClip(mat.metal(BODY, 0.34), planes.back);
      const frontM = withClip(mat.metal(BODY, 0.34, { transparent: true }), planes.front); fronts.push(frontM);
      const ghostM = withClip(mat.ghost(C.ghost, 0.035, 0.5), planes.front);
      const walls = [
        [X0, Y0, -Z1, X0 + WT, Y1, Z1],                          // left end
        [X1 - WT, Y0, -Z1, X1, Y1, Z1],                          // right end
        [X0, Y0, -Z1, X1, Y0 + WT, Z1],                          // bottom
        [X0, Y1 - WT, -Z1, X1, Y1, -ZS - SW],                    // top: back strip
        [X0, Y1 - WT, -ZS + SW, X1, Y1, ZS - SW],                // top: middle strip
        [X0, Y1 - WT, ZS + SW, X1, Y1, Z1],                      // top: front strip
        [X0, Y1 - WT, -ZS - SW, SLOT[0], Y1, -ZS + SW], [SLOT[1], Y1 - WT, -ZS - SW, X1, Y1, -ZS + SW],
        [X0, Y1 - WT, ZS - SW, SLOT[0], Y1, ZS + SW], [SLOT[1], Y1 - WT, ZS - SW, X1, Y1, ZS + SW],
      ];
      for (const w of walls) {
        if (w[2] < 0) tst.add(boxAt(...w, backM, 0.01));
        if (w[5] > 0) { tst.add(boxAt(...w, frontM, 0.01)); tst.add(noShadow(boxAt(...w, ghostM, 0.01))); }
      }
      // back and front faces
      tst.add(boxAt(X0, Y0, -Z1, X1, Y1, -Z1 + WT, mat.metal(BODY, 0.34), 0.03));
      tst.add(boxAt(X0, Y0, Z1 - WT, X1, Y1, Z1, frontM, 0.03));
      tst.add(noShadow(boxAt(X0, Y0, Z1 - WT, X1, Y1, Z1, ghostM, 0.03)));
      // cut faces where the plane z = 0 slices the end walls, the bottom and the top's middle strip
      tst.add(P.cutFace([[X0, Y0, X0 + WT, Y1], [X1 - WT, Y0, X1, Y1], [X0, Y0, X1, Y0 + WT], [X0, Y1 - WT, X1, Y1]], mat.cut(BODY_CUT), 0.002));
      // the slot on the front face for the lever, drawn on the solid skin
      S.slotMat = mat.plastic('#14171d', 0.6, { transparent: true }); fronts.push(S.slotMat);
      tst.add(boxAt(XL - 0.035, ysAt(0) - 0.07, Z1 - 0.005, XL + 0.035, ysAt(1) + 0.07, Z1 + 0.004, S.slotMat, 0.01));
      // feet
      for (const [x, z] of [[X0 + 0.2, -0.4], [X0 + 0.2, 0.4], [X1 - 0.2, -0.4], [X1 - 0.2, 0.4]]) { const f = P.cylinder(0.07, 0.05, mat.rubber()); f.position.set(x, Y0 - 0.025, z); tst.add(f); }

      // heating elements: mica sheets (faint) wound with wire, either side of each slice
      S.elemWire = mat.metal('#8a7f74', 0.45, { emissive: col(C.hot), emissiveIntensity: 0 });
      S.elemGlow = [];
      const mica = mat.glass('#efe2c4', 0.12);
      for (const z of [-0.42, 0]) {           // the outer element in front of the near slice is left out (README)
        const sheet = boxAt(SLOT[0] + 0.02, -0.56, z - 0.008, SLOT[1] - 0.02, 0.6, z + 0.008, mica, 0.005); tst.add(noShadow(sheet));
        const pts = [];
        const N = 30;
        for (let i = 0; i <= N; i++) { const x = lerp(SLOT[0] + 0.07, SLOT[1] - 0.07, i / N); pts.push([x, i % 2 ? 0.54 : -0.5, z + (i % 2 ? 0.008 : -0.008)]); }
        const zig = []; // sharpen the zigzag: add points near each turn
        for (let i = 0; i < pts.length; i++) { zig.push(pts[i]); if (i < pts.length - 1) { const a = pts[i], b = pts[i + 1]; zig.push([lerp(a[0], b[0], 0.5), lerp(a[1], b[1], 0.5), lerp(a[2], b[2], 0.5)]); } }
        const w = P.tube(zig, 0.0065, S.elemWire, { tension: 0.1, segments: 700 }); tst.add(noShadow(w));
        const gm = mat.glow(); gm.depthTest = true; gm.depthWrite = false; gm.opacity = 0;
        const g = new THREE.Mesh(new THREE.TubeGeometry(w.userData.curve, 700, 0.012, 6, false), gm); g.renderOrder = 8; g.userData.front = z > 0.3; tst.add(g);
        S.elemGlow.push(g);
      }

      // the carriage: two rails under the slices, a cross bar, the slider on the guide rod, the iron plate, the lever
      S.car = new THREE.Group(); tst.add(S.car);   // moved in y only (no clipping planes on it)
      const railM = mat.metal(C.darkSteel, 0.4);
      for (const z of [-ZS, ZS]) { const r = P.axisCylinder(0.02, SLOT[0] + 0.05, XL - 0.02, railM); r.position.set(r.position.x, -0.15, z); S.car.add(r); }
      const bar = P.cylinder(0.022, 2 * ZS + 0.04, railM); bar.rotation.x = Math.PI / 2; bar.position.set(XL - 0.04, -0.15, 0); S.car.add(bar);
      S.sliderMat = mat.metal('#d3d8df', 0.3); S.sliderMat.emissive = col(C.accent); S.sliderMat.emissiveIntensity = 0;
      S.car.add(boxAt(XL - 0.06, -0.07, -0.1, XR + 0.1, 0.07, 0.1, S.sliderMat, 0.02));
      S.car.add(boxAt(XL - 0.06, -0.15, -0.025, XL - 0.02, -0.06, 0.025, railM, 0.005));   // bracket to the cross bar
      // iron plate (the part the magnet holds)
      S.plateMat = mat.metal('#9aa3b0', 0.35);
      S.car.add(boxAt(XR + 0.02, -0.115, -0.09, XM + 0.11, -0.075, 0.09, S.plateMat, 0.008));
      // lever arm through the front slot, and the knob outside
      S.car.add(boxAt(XL - 0.02, -0.02, 0.1, XL + 0.02, 0.02, Z1 + 0.02, railM, 0.006));
      S.knobMat = mat.plastic('#22262e', 0.5); S.knobMat.emissive = col(C.accent); S.knobMat.emissiveIntensity = 0;
      S.car.add(boxAt(XL - 0.13, -0.05, Z1 + 0.02, XL + 0.13, 0.05, Z1 + 0.16, S.knobMat, 0.04));
      // the bread: two slices (crumb faces + crust sides), riding the carriage
      S.bread = new THREE.Group(); tst.add(S.bread);
      const bw = BREAD.x1 - BREAD.x0;
      const outline = [];
      {
        const r = 0.07, yb = 0, yt = BREAD.h - 0.16;
        const corner = (cx, cy, a0) => { for (let i = 0; i <= 6; i++) { const a = a0 + (i / 6) * Math.PI / 2; outline.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
        corner(bw - r, yb + r, -Math.PI / 2);
        // domed top: two lobes like a sandwich loaf
        for (let i = 0; i <= 24; i++) { const u = i / 24; const x = lerp(bw, 0, u); const y = yt + 0.16 * Math.sin(Math.PI * u) ** 0.6 + 0.03 * Math.sin(2 * Math.PI * u); outline.push([x, y]); }
        corner(r, yb + r, Math.PI);
      }
      S.crumb = mat.plastic('#ead7a8', 0.85); S.crumb.clearcoat = 0;
      S.crust = mat.plastic('#c08a4a', 0.8); S.crust.clearcoat = 0;
      S.slices = [];
      for (const z of [-ZS, ZS]) {
        const sl = P.extrude(outline, 0.07, [S.crumb, S.crust], { bevel: 0.02 });
        sl.geometry = P.smoothExtrusion(sl.geometry);
        sl.position.set(BREAD.x0, 0, z); S.bread.add(sl); S.slices.push(sl);
      }
      // guide rod, spring anchor, the electric magnet, the wire from the timer
      { const rod = P.cylinder(0.016, Y1 - Y0 - 0.1, mat.steel()); rod.position.set(XR, 0, 0); tst.add(rod); }
      tst.add(boxAt(XR - 0.09, Y1 - 0.1, -0.06, XR + 0.09, Y1 - 0.06, 0.06, mat.metal(C.darkSteel, 0.4), 0.01));
      S.springMat = mat.signal(C.air, 0.12); S.springMat.metalness = 0.3;
      S.spring = P.spring({ radius: 0.05, wire: 0.011, turns: 11, length: 0.9, material: S.springMat }); S.spring.position.set(XR, 0, 0); tst.add(S.spring);
      // magnet: blue coil round an iron core, on a bracket
      S.magMat = mat.signal(C.cold, 0.15);
      const coil = P.cylinder(0.085, 0.13, S.magMat); coil.position.set(XM, MAG_TOP - 0.085, 0); tst.add(coil);
      for (let i = 0; i < 6; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.006, 8, 48), S.magMat); ring.rotation.x = Math.PI / 2; ring.position.set(XM, MAG_TOP - 0.14 + i * 0.021, 0); tst.add(ring); }
      const core = P.cylinder(0.04, 0.17, mat.metal('#a7afba', 0.3)); core.position.set(XM, MAG_TOP - 0.085, 0); tst.add(core);
      tst.add(boxAt(XM - 0.12, Y0 + WT, -0.1, XM + 0.12, MAG_TOP - 0.15, 0.1, mat.metal(C.darkSteel, 0.4), 0.01));
      // timer board behind the dial, and its wire down to the magnet
      tst.add(boxAt(DIAL[0] - 0.13, DIAL[1] - 0.1, 0.36, DIAL[0] + 0.13, DIAL[1] + 0.1, 0.44, mat.plastic('#1f5c3a', 0.5), 0.01));
      const wirePts = [[DIAL[0] - 0.12, DIAL[1] - 0.06, 0.4], [0.84, 0.25, 0.38], [0.83, -0.1, 0.36], [0.83, -0.5, 0.33], [0.88, -0.67, 0.26], [1.05, -0.69, 0.16], [XM - 0.12, -0.67, 0.09], [XM - 0.08, MAG_TOP - 0.12, 0.07]];
      const wire = P.tube(wirePts, 0.012, mat.plastic('#3a404c', 0.5), { segments: 160 }); tst.add(wire);
      S.wireCurve = wire.userData.curve;
      S.wireFlow = P.flow(S.wireCurve, { count: 18, size: 0.017, color: C.cold, intensity: 2.2 }); S.wireFlow.renderOrder = 12; tst.add(S.wireFlow);
      // the dial (outside the front face: stays solid)
      S.dial = new THREE.Group(); S.dial.position.set(...DIAL); tst.add(S.dial);
      S.dialMat = mat.plastic('#e8eaee', 0.45); S.dialMat.emissive = col(C.accent); S.dialMat.emissiveIntensity = 0;
      const dk = P.cylinder(0.085, 0.05, S.dialMat); dk.rotation.x = Math.PI / 2; S.dial.add(dk);
      const ptr = boxAt(-0.012, 0.01, 0.026, 0.012, 0.075, 0.034, mat.plastic('#22262e', 0.5), 0.004); S.dial.add(ptr);
      S.dialRot = S.dial;   // rotated about z

      // ---------------- annotations
      const glowMesh = (geo, parent = tst) => { const m = mat.glow(); m.opacity = 0; const o = new THREE.Mesh(geo, m); o.renderOrder = 10; parent.add(o); return o; };
      // ring of timer ticks round the dial
      S.NT = 24; S.ticks = [];
      for (let i = 0; i < S.NT; i++) {
        const a = Math.PI / 2 - (i / S.NT) * Math.PI * 2;
        const o = glowMesh(new THREE.BoxGeometry(0.014, 0.05, 0.004));
        o.position.set(DIAL[0] + Math.cos(a) * 0.135, DIAL[1] + Math.sin(a) * 0.135, Z1 + 0.012); o.rotation.z = a - Math.PI / 2;
        S.ticks.push(o);
      }
      // magnet: glow ring at its top (held) and a ring at the gap (released)
      S.magRing = glowMesh(new THREE.TorusGeometry(0.12, 0.011, 12, 64)); S.magRing.rotation.x = Math.PI / 2; S.magRing.position.set(XM, MAG_TOP - 0.01, 0);
      S.magCore = glowMesh(new THREE.TorusGeometry(0.12, 0.004, 12, 64)); S.magCore.rotation.x = Math.PI / 2; S.magCore.position.copy(S.magRing.position);
      // spring pull arrow (up) and the stop bar on the wire
      S.arrowMat = mat.emissive(C.air, 2.0); S.arrowMat.transparent = true; S.arrowMat.opacity = 0;
      S.arrow = P.arrow(S.arrowMat, { shaft: 0.016, head: 0.042, headLength: 0.09 }); S.arrow.renderOrder = 12; tst.add(S.arrow);
      S.downMat = mat.emissive(C.accent, 2.0); S.downMat.transparent = true; S.downMat.opacity = 0;
      S.downArrow = P.arrow(S.downMat, { shaft: 0.018, head: 0.048, headLength: 0.1 }); S.downArrow.renderOrder = 12; tst.add(S.downArrow);
      const cutAt = S.wireCurve.getPointAt(0.42);
      S.cutBar = glowMesh(new THREE.BoxGeometry(0.16, 0.032, 0.03)); S.cutBar.position.copy(cutAt); S.cutBar.position.z += 0.03; S.cutBar.rotation.z = 0.5;
      S.cutCore = glowMesh(new THREE.BoxGeometry(0.15, 0.011, 0.034)); S.cutCore.position.copy(S.cutBar.position); S.cutCore.rotation.z = 0.5;
      // dashed line from the dial to the bread (crossed out: no link), and its stop bar
      S.dashes = [];
      const dA = V3(DIAL[0] - 0.11, DIAL[1] - 0.02, Z1 + 0.02), dB = V3(0.22, 0.32, ZS + 0.06);
      const ND = 9;
      for (let i = 0; i < ND; i++) {
        const u0 = (i + 0.15) / ND, u1 = (i + 0.75) / ND;
        const a = dA.clone().lerp(dB, u0), b = dA.clone().lerp(dB, u1);
        const len = a.distanceTo(b);
        const o = glowMesh(new THREE.CylinderGeometry(0.008, 0.008, len, 8));
        o.position.copy(a).lerp(b, 0.5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), b.clone().sub(a).normalize());
        S.dashes.push(o);
      }
      const mid = dA.clone().lerp(dB, 0.5);
      S.noBar = glowMesh(new THREE.BoxGeometry(0.2, 0.04, 0.03)); S.noBar.position.copy(mid); S.noBar.rotation.z = 0.9;
      S.noCore = glowMesh(new THREE.BoxGeometry(0.19, 0.013, 0.034)); S.noCore.position.copy(mid); S.noCore.rotation.z = 0.9;
      // outline round the front slice (yellow: look at the colour; red: burning)
      const ol = outline.map(([x, y]) => [x - 0, y, 0]);
      const olPts = ol.map(([x, y]) => [x, y, 0]);
      const olCurve = new THREE.CatmullRomCurve3(olPts.map((p) => V3(p[0] * 1.03 - 0.015, p[1] * 1.03 - 0.015, 0)), true, 'catmullrom', 0.2);
      S.olGroup = new THREE.Group(); S.olGroup.position.set(BREAD.x0, 0, ZS + 0.06); S.bread.add(S.olGroup);
      S.outline = glowMesh(new THREE.TubeGeometry(olCurve, 200, 0.012, 8, true), S.olGroup);
      S.outlineCore = glowMesh(new THREE.TubeGeometry(olCurve, 200, 0.0045, 8, true), S.olGroup);
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT MAKES'], ['TOAST ', ['POP?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Electric magnet', color: C.cold, anchor: () => V3(XM - 0.07, MAG_TOP - 0.07, 0.09), at: [330, 1130], from: tElec - 0.1, to: W2 - 0.12 });
    overlay.label({ text: 'Spring', color: C.air, anchor: () => V3(XR + 0.05, ysAt(carriage(tSpring)) + 0.45, 0.02), at: [800, 560], from: tSpring - 0.1, to: W3 - 0.12 });
    overlay.label({ text: 'Browning dial', color: C.accent, anchor: () => V3(DIAL[0] + 0.07, DIAL[1] + 0.05, DIAL[2] + 0.02), at: [640, 440], from: tBrowning - 0.1, to: W4 - 0.12 });
    overlay.label({ text: 'Already brown', color: C.accent, anchor: () => V3(-0.1, ysAt(carriage(tAlready)) - 0.13 + 0.85, ZS + 0.05), at: [360, 430], from: tAlready - 0.1, to: W8 - 0.12 });

    // ------------------------------------------------------------------ camera
    const M0 = { center: [0.05, 0.12, 0], width: 3.75, az: 16, el: 14 };
    const RH = { center: [0.62, 0.1, 0], width: 2.55, az: 24, el: 11 };
    const MECH = { center: [1.1, -0.3, 0.1], width: 1.55, az: 26, el: 8 };
    const shots = [
      [0, M0],
      [W1 - 0.2, { center: [0.08, 0.1, 0], width: 3.5, az: 10, el: 13 }, 'linear'],
      ...whipOut(W1, { center: [0.08, 0.1, 0], width: 3.45, az: 8, el: 13 }, 40),
      ...whipIn(W1, RH, -45),
      [tDown + 0.1, { ...RH, center: [0.7, 0.0, 0], width: 2.4, az: 26 }, 'inOut'],
      [tMag + 0.1, MECH, 'inOut'],
      [W2 - 0.2, { ...MECH, width: 1.5, az: 33 }, 'linear'],
      ...whipOut(W2, { ...MECH, width: 1.5, az: 33 }, 40),
      ...whipIn(W2, { center: [1.12, -0.02, 0], width: 1.95, az: 6, el: 6 }, -45),
      [tThrow - 0.1, { center: [1.14, -0.05, 0], width: 1.8, az: 12, el: 6 }, 'inOut'],
      [W3 - 0.2, { center: [1.14, -0.06, 0], width: 1.75, az: 15, el: 6 }, 'linear'],
      ...whipOut(W3, { center: [1.14, -0.06, 0], width: 1.75, az: 17, el: 6 }, -40),
      ...whipIn(W3, { center: [0.62, 0.3, 0.25], width: 1.9, az: -4, el: 6 }, 45),
      [tColor + 0.2, { center: [0.6, 0.3, 0.25], width: 1.85, az: -8, el: 6 }, 'inOut'],
      [tSets - 0.1, { center: [0.85, 0.38, 0.3], width: 1.4, az: -6, el: 5 }, 'inOut'],
      [W4 - 0.2, { center: [0.86, 0.38, 0.3], width: 1.35, az: -8, el: 5 }, 'linear'],
      ...whipOut(W4, { center: [0.86, 0.38, 0.3], width: 1.35, az: -10, el: 5 }, -40),
      ...whipIn(W4, { center: [0.12, 0.08, 0], width: 3.3, az: -8, el: 10 }, 45),
      [tWhatever - 0.2, { center: [0.05, 0.1, 0], width: 3.1, az: -2, el: 10 }, 'inOut'],
      [W5 - 0.2, { center: [0.02, 0.1, 0], width: 3.0, az: 2, el: 10 }, 'linear'],
      ...whipOut(W5, { center: [0.02, 0.1, 0], width: 3.0, az: 4, el: 10 }, 40),
      ...whipIn(W5, { center: [1.08, -0.08, 0.15], width: 1.8, az: 20, el: 8 }, -45),
      [tPower, { center: [1.08, -0.18, 0.12], width: 1.7, az: 24, el: 8 }, 'inOut'],
      [W6 - 0.2, { center: [1.06, -0.28, 0.1], width: 1.6, az: 27, el: 8 }, 'linear'],
      ...whipOut(W6, { center: [1.06, -0.28, 0.1], width: 1.6, az: 29, el: 8 }, 40),
      ...whipIn(W6, { center: [0.55, 0.3, 0], width: 2.9, az: 22, el: 11 }, -45),
      [tLand, { center: [0.5, 0.35, 0], width: 3.0, az: 18, el: 12 }, 'inOut'],
      [W7 - 0.2, { center: [0.48, 0.35, 0], width: 3.05, az: 16, el: 12 }, 'linear'],
      ...whipOut(W7, { center: [0.48, 0.35, 0], width: 3.05, az: 14, el: 12 }, -40),
      ...whipIn(W7, { center: [0.05, 0.22, 0], width: 3.4, az: -14, el: 13 }, 45),
      [tFull - 0.2, { center: [0.12, 0.18, 0], width: 3.25, az: -6, el: 13 }, 'inOut'],
      [W8 - 0.2, { center: [0.14, 0.16, 0], width: 3.2, az: -2, el: 13 }, 'linear'],
      ...whipOut(W8, { center: [0.14, 0.16, 0], width: 3.2, az: 0, el: 13 }, 40),
      ...whipIn(W8, { center: [0.08, 0.12, 0], width: 3.6, az: 4, el: 14 }, -45),
      [T.end, M0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const COLD = col(C.cold), HOT = col(C.hot), ACC = col(C.accent), RED = col(C.stop), GREEN = col(C.go), WHITE = col('#ffffff'), AIR = col(C.air);
    const CRUMB = ['#ead7a8', '#ddb877', '#c48b45', '#8f5a2a', '#4a2c16', '#2c1a0e'].map(col);
    const CRUST = ['#c08a4a', '#a8692f', '#8a4e22', '#5e3417', '#33200f', '#1e130a'].map(col);
    const grad = (arr, u, out) => { const x = clamp(u) * (arr.length - 1); const i = Math.min(arr.length - 2, Math.floor(x)); return out.copy(arr[i]).lerp(arr[i + 1], x - i); };
    const show = (o, a) => { o.material.opacity = a; o.visible = a > 0.01; };

    function update(t) {
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, push1[1], 0.02) + shake(t, tRel + RISE, 0.035) + shake(t, push2[1], 0.02);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = Y0 - 0.05;
      stage.aimKey([0.05, 0.1, 0], 2.6, [3.0, 7.5, 6.5]);

      // the glass move
      const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
      for (const m of fronts) setOpacity(m, solid);

      // carriage and bread
      const c = carriage(t);
      const ys = ysAt(c) + tremble(t);
      S.car.position.y = ys;
      S.bread.position.y = ys - 0.13 + hop(t);
      const u = brownAt(t);
      grad(CRUMB, u, S.crumb.color); grad(CRUST, u, S.crust.color);

      // spring: from the slider's top to the anchor under the lid
      const sb = ys + 0.07;
      S.spring.position.y = sb; S.spring.setLength(Y1 - 0.1 - sb);
      const sp = t >= W2 && t < W3 ? window01(t, tSpring - 0.1, W3, 0.15, 0.05) : 0;
      S.springMat.emissiveIntensity = 0.12 + 0.5 * sp + 0.6 * pulse(t, tSpring + 0.1, 0.5) * (t >= W2 && t < W3 ? 1 : 0) + 0.7 * pulse(t, tSpringP + 0.1, 0.5) * (t >= W6 ? 1 : 0) + 0.5 * (t >= W6 && t < W7 ? pulse(t, tRel + 0.08, 0.35) : 0);

      // heat
      const h = heat(t);
      S.elemWire.emissiveIntensity = 0.8 * h;
      S.elemGlow.forEach((g, i) => { g.material.color.copy(HOT).multiplyScalar(1.5 * (1 + 0.3 * pulse(t, tHeats + 0.15 + 0.08 * i, 0.5))); show(g, (g.userData.front ? 0.18 : 0.45) * h); });

      // magnet
      const mp = magPower(t);
      S.magMat.emissiveIntensity = 0.15 + 0.6 * mp + 0.5 * pulse(t, tMag + 0.1, 0.5) + 0.4 * pulse(t, tMagC + 0.1, 0.5) * mp;
      let mra = 0, mrc = COLD, core = 0;
      if (t >= W1 && t < W2) mra = window01(t, tHolds - 0.1, W2, 0.15, 0.05);
      else if (t >= W2 && t < W3) mra = window01(t, tThrow - 0.1, W3, 0.15, 0.05);
      else if (t >= W5 && t < W6) mra = 0.9 * mp;
      else if (t >= W6 && t < W7) { mra = window01(t, tLets - 0.05, tSpringP, 0.1, 0.3); mrc = GREEN; }
      S.magRing.position.y = MAG_TOP - 0.01 + (t >= W6 && t < W7 ? 0.04 * ramp(t, tRel, tRel + 0.15) : 0);
      S.magRing.material.color.copy(mrc).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, tHolds + 0.1, 0.4) + 0.5 * pulse(t, tUp + 0.05, 0.4) + 0.6 * pulse(t, tGo + 0.05, 0.4)));
      show(S.magRing, 0.9 * mra);
      S.magCore.material.color.copy(WHITE); S.magCore.position.y = S.magRing.position.y; show(S.magCore, 0.6 * core);
      S.wireFlow.update(t, { speed: 0.35, amount: (t >= W5 && t < W6 ? mp : 0) });

      // the spring's pull (up) and the push down on the lever
      const aa = t >= W2 && t < W3 ? window01(t, tPulls - 0.1, W3, 0.15, 0.05) : 0;
      const grow = ramp(t, tPulls - 0.1, tWay + 0.2, 'outCubic') * (1 + 0.12 * pulse(t, tThrow + 0.1, 0.4) + 0.12 * pulse(t, tUp + 0.05, 0.4));
      S.arrow.setFromTo([XR + 0.17, ys + 0.05, 0.12], [XR + 0.17, ys + 0.05 + 0.42, 0.12], grow);
      S.arrowMat.opacity = aa; S.arrow.visible = S.arrow.visible && aa > 0.01;
      const pushA = (t >= W1 && t < W2 ? window01(t, tPush - 0.15, push1[1] + 0.2, 0.1, 0.25) : 0) + (t >= W7 ? window01(t, push2[0] - 0.2, push2[1] + 0.15, 0.1, 0.25) : 0);
      S.downArrow.setFromTo([XL, ys + 0.38, Z1 + 0.1], [XL, ys + 0.1, Z1 + 0.1], 1);
      S.downMat.opacity = pushA; S.downArrow.visible = pushA > 0.01;
      S.knobMat.emissiveIntensity = 0.5 * pushA;

      // the dial: turned on "browning"; glows while named
      const turn = t >= W3 && t < W4 ? ramp(t, tBrowning - 0.05, tBrowning + 0.5, 'inOut') : t >= W4 && t < W7 ? 1 : 0;
      S.dial.rotation.z = -(30 + 120 * turn) * DEG;
      S.dialMat.emissiveIntensity = (t >= W3 && t < W4 ? 0.45 * window01(t, tBrowning - 0.1, W4, 0.15, 0.05) : 0) + 0.3 * (t >= W7 ? pulse(t, tFull + 0.05, 0.5) : 0);
      // ticks: remaining time
      const rem = remaining(t), rv = ringVis(t);
      const flashOut = t >= W5 && t < W6 ? pulse(t, tOut + 0.08, 0.45) : 0;
      for (let i = 0; i < S.NT; i++) {
        const lit = clamp(rem * S.NT - i);
        const o = S.ticks[i];
        if (flashOut > 0.01 && lit < 0.01) { o.material.color.copy(RED).multiplyScalar(2.0); show(o, 0.85 * flashOut * rv); continue; }
        o.material.color.copy(ACC).multiplyScalar(2.0 * (1 + 0.4 * pulse(t, tTimeD + 0.1, 0.4)));
        show(o, 0.25 * rv + 0.7 * lit * rv);
      }
      // dashed line dial -> bread, crossed out
      const da = t >= W3 && t < W4 ? window01(t, tCheck - 0.15, tSets - 0.1, 0.15, 0.25) : 0;
      const draw = ramp(t, tCheck - 0.15, tColor, 'linear');
      S.dashes.forEach((d, i) => { d.material.color.copy(ACC).multiplyScalar(1.8); show(d, da * clamp(draw * S.dashes.length - i)); });
      const na = t >= W3 && t < W4 ? window01(t, tColor + 0.05, tSets - 0.1, 0.1, 0.25) : 0;
      S.noBar.material.color.copy(RED).multiplyScalar(2.0); show(S.noBar, 0.95 * na);
      S.noCore.material.color.copy(WHITE); show(S.noCore, 0.9 * na);
      // stop bar on the wire: "cuts the power"
      const ca = t >= W5 && t < W6 ? window01(t, tCuts - 0.05, W6, 0.1, 0.05) : 0;
      S.cutBar.material.color.copy(RED).multiplyScalar(2.1 * (1 + 0.4 * pulse(t, tPower + 0.05, 0.4))); show(S.cutBar, 0.95 * ca);
      S.cutCore.material.color.copy(WHITE); show(S.cutCore, 0.9 * ca);
      // the slice outline: yellow on "color" (count), red on "full time" (twist)
      let oa = 0, oc = ACC, oCore = 0;
      if (t >= W4 && t < W5) oa = window01(t, tColorC - 0.1, W5, 0.15, 0.05);
      else if (t >= W7) { oa = window01(t, tFull - 0.05, T.end - 1.0, 0.12, 0.5); oc = RED; oCore = oa; }
      S.outline.material.color.copy(oc).multiplyScalar(2.0 * (1 + 0.4 * pulse(t, tColorC + 0.1, 0.4) + 0.4 * pulse(t, tTimeT + 0.05, 0.4)));
      show(S.outline, 0.9 * oa);
      S.outlineCore.material.color.copy(WHITE); show(S.outlineCore, 0.8 * oCore);
      // the slider flashes as the carriage hits the top
      S.sliderMat.emissiveIntensity = 0.5 * (t >= W6 && t < W7 ? pulse(t, tRel + RISE, 0.4) : 0);
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    for (let i = 0; i < 5; i++) SND(0.5 + i * 0.5, 'tick', -22, { pitch: 1.5 });
    [W1, W2, W3, W4, W5, W6, W7, W8].forEach(cutWhoosh);
    SND(push1[0], 'slide', -15, { dur: push1[1] - push1[0] });
    SND(push1[1], 'clunk', -9, { pitch: 1.1 });
    SND(push1[1] + 0.12, 'thunk', -13, { pitch: 1.4 });
    SND(tElec - 0.1, 'pop', -12);
    SND(tHolds + 0.1, 'tick', -14, { pitch: 0.9 });
    SND(tHeats + 0.1, 'slide', -21, { dur: 0.7 });
    SND(tSpring - 0.1, 'pop', -12);
    SND(tPulls, 'slide', -18, { dur: 0.5 });
    for (let i = 0; i < 4; i++) SND(tThrow + i * 0.12, 'tick', -19, { pitch: 0.8 + 0.05 * i });
    SND(tBrowning - 0.1, 'pop', -12);
    SND(tBrowning, 'turn', -14, { dur: 0.5 });
    SND(tColor + 0.3, 'buzz', -15);
    for (let i = 0; i < 6; i++) SND(tSets + i * 0.1, 'tick', -16, { pitch: 1.2 + 0.06 * i });
    // the countdown: one tick per tick-mark going out
    {
      const t0 = tCounts, t1 = tOut + 0.05;
      for (let k = S.NT - 1; k >= 0; k--) { const tt = t0 + (1 - k / S.NT) * (t1 - t0); if (tt < t1 - 0.02 && tt > t0 + 0.05 && (S.NT - k) % 2 === 0) SND(tt, 'tick', -20, { pitch: 1.4 }); }
    }
    SND(tColorC - 0.05, 'pop', -14);
    SND(tOut + 0.1, 'ding', -15, { pitch: 0.9 });
    SND(tCuts + 0.05, 'buzz', -12);
    SND(tMagC + 0.2, 'tick', -14, { pitch: 0.7 });
    SND(tRel, 'click', -6, { pitch: 1.0 });
    SND(tRel + 0.02, 'whoosh', -13, { dur: 0.35 });
    SND(tRel + RISE, 'clunk', -8, { pitch: 1.2 });
    SND(tLand, 'thunk', -15, { pitch: 1.6 });
    SND(cue('payoff.end') + 0.08, 'ding', -11, { pitch: 1.12 });
    SND(push2[0], 'slide', -16, { dur: push2[1] - push2[0] });
    SND(push2[1], 'clunk', -10, { pitch: 1.1 });
    SND(tAlready - 0.1, 'pop', -12);
    for (let i = 0; i < 6; i++) SND(tFullSet + i * 0.1, 'tick', -16, { pitch: 1.2 + 0.06 * i });
    SND(cue('twist.end') + 0.05, 'buzz', -13);
    SND(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
