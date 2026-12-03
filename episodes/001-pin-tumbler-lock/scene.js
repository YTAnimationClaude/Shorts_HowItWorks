// Episode 001 — the pin-tumbler lock.
// Two "sets" share the stage and are cut between with a whip-pan:
//   side  — the lock sliced lengthwise: all five pin stacks, the key sliding in
//   front — the lock sliced across at one pin: the plug turning (or refusing to)
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt } from '/engine/camera.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, invLerp, ease, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ dimensions (scene units)
    const XF = -1.45, XB = 1.45;            // housing front / back along the lock axis
    const XFP = XF - 0.12;                  // plug face (flange front)
    const RP = 0.5, RH = 0.8;               // plug radius, housing radius
    const YT = 1.85, YCH = 1.72;            // bible top, pin chamber top
    const BIBLE_Z = 0.24;                   // bible half-width
    const RC = 0.115, RPIN = 0.1;           // chamber radius, pin radius
    const KW0 = -0.36, KW1 = 0.3;           // keyway bottom / top
    const PIN_X = [-0.8, -0.38, 0.04, 0.46, 0.88];
    const LK = [0.4, 0.56, 0.3, 0.48, 0.36]; // key-pin lengths (the "combination")
    const LD = 0.4;                         // driver-pin length
    const REST = -0.1;                      // lowest a key pin can drop
    const HELD = RP + 0.05;                 // key-pin tip height while a stack is held up inside its chamber
    const KEY_L = 2.75, KEY_TOP = 0.27, KEY_BOTTOM = -0.34, KEY_T = 0.075;
    const XIN = XFP;                        // key x when fully inserted (shoulder against the plug face)
    const CUT_POS = PIN_X.map((x) => x - XIN);
    const BAD = 3;                          // the stack the wrong key gets wrong
    const RIGHT_CUTS = LK.map((l) => RP - l);            // each cut lifts its stack exactly to the shear line
    const WRONG_CUTS = RIGHT_CUTS.map((h, i) => (i === BAD ? h + 0.075 : h)); // one cut too shallow -> that pin sits too high

    // ------------------------------------------------------------------ key profile and pin heights
    const keyTop = (cuts) => (xl) => {
      if (xl < 0 || xl > KEY_L) return -Infinity;
      let y = KEY_TOP;
      for (let i = 0; i < cuts.length; i++) y = Math.min(y, cuts[i] + Math.max(0, Math.abs(xl - CUT_POS[i]) - 0.045));
      return Math.min(y, -0.1 + (KEY_L - xl));        // tip ramp
    };
    const keyBottom = (xl) => Math.max(KEY_BOTTOM, -0.1 - (KEY_L - xl));
    const rightTop = keyTop(RIGHT_CUTS), wrongTop = keyTop(WRONG_CUTS);

    /** Height of key pin i's tip when a key (profile fn) sits at keyX: a cone tip riding the key's edge. */
    const pinBottomOn = (topFn, keyX, i) => {
      let y = REST;
      for (let k = -8; k <= 8; k++) {
        const dx = (k / 8) * RPIN;
        y = Math.max(y, topFn(PIN_X[i] + dx - keyX) - Math.max(0, Math.abs(dx) - 0.03));
      }
      return y;
    };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      plug: cue('plug') - 0.08, block: cue('block') - 0.08, stack: cue('stack') - 0.05, lift: cue('lift') - 0.05,
      turn: cue('turn') - 0.08, wrong: cue('wrong') - 0.08, jam: cue('wrong:keeps') - 0.12, loop: cue('loop') - 0.05, end: duration,
    };
    // Result beats land just AFTER the word that announces them, so no effect sits on top of a key word.
    const tSolve = cue('hook.end') - 0.1;                                   // hook: the whole line goes green
    const hookGate = PIN_X.map((_, i) => lerp(1.6, tSolve - 0.3, i / 4));   // hook: gaps confirmed one by one
    const tFree = [cue('plug:turn') - 0.05, cue('plug:turn') + 0.7];        // "Turn it": the empty plug turns freely
    const tUnlock = cue('plug.end') - 0.08;
    const tFive = cue('block:five') - 0.05;
    const tDrop = PIN_X.map((_, i) => cue('block:push') - 0.12 + i * 0.085); // "push down into it": stacks released one by one
    const tJam = cue('block.end') - 0.06;
    const tTwo = cue('stack:two') + 0.3;
    const tInsert = [cue('lift:right') - 0.1, cue('lift:amount') - 0.05];
    const gate = PIN_X.map((_, i) => lerp(cue('lift:every') - 0.05, cue('lift:edge') - 0.15, i / 4));
    const tAllGreen = cue('lift:shear') - 0.28;
    const tTurn = [cue('turn:so') - 0.05, cue('turn.end') + 0.12];
    const tWrongIn = [T.wrong + 0.12, cue('wrong:even') - 0.05];
    const tBad = cue('wrong:one') - 0.05;
    const tLocked = [T.jam + 0.3, T.jam + 0.58];                            // two failed attempts to turn
    const tWrongOut = [T.loop + 0.1, T.loop + 0.7];

    const hookInsert = (tau) => lerp(-6.0, XIN, ease.outQuad(invLerp(-0.5, 1.45, tau)));
    const rightKeyX = (t) => {
      if (t < T.plug) return hookInsert(t);
      if (t < T.lift) return -9;
      if (t < T.turn) return tween(t, tInsert[0], tInsert[1], -6.3, XIN, 'outQuad');
      if (t < T.end - 0.5) return -9;
      return hookInsert(t - T.end);
    };
    const wrongKeyX = (t) => {
      if (t < T.wrong || t > tWrongOut[1]) return -9;
      if (t < tWrongOut[0]) return tween(t, tWrongIn[0], tWrongIn[1], -6.3, XIN, 'outQuad');
      return tween(t, tWrongOut[0], tWrongOut[1], XIN, -6.6, 'inCubic');
    };
    // Between the hook and "push down into it" the stacks are held up inside the housing (springs loaded),
    // then released one after another and bounce to rest across the shear line.
    const held = (t, i) => (t < T.plug || t >= T.stack ? 0 : (HELD - REST) * (1 - ease.bounce(invLerp(tDrop[i], tDrop[i] + 0.42, t))));
    const pinBottom = (t, i) => Math.max(pinBottomOn(rightTop, rightKeyX(t), i), pinBottomOn(wrongTop, wrongKeyX(t), i), REST + held(t, i));

    const inSide = (t) => t < T.plug || (t >= T.block && t < T.turn) || (t >= T.wrong && t < T.jam) || t >= T.loop;
    const visit = (t) => (t < T.block ? 1 : t < T.wrong ? 2 : 3);   // which front-set shot

    // ------------------------------------------------------------------ materials
    const clipBack = [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];   // keep z < 0
    const clipFront = [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)];   // keep z > 0
    const withClip = (m, planes) => { m.clippingPlanes = planes; m.clipShadows = true; return m; };
    const HOUSING = '#5c6474', HOUSING_CUT = '#7d8799', PLUG_CUT = '#e2bd6b', INNER = '#2c313b';
    const KEY_COL = '#d5d9df', WRONG_COL = '#5f6e92';                    // the wrong key is blued steel, square-headed

    const M = {
      housing: withClip(mat.metal(HOUSING, 0.38), clipBack),
      plug: withClip(mat.brass(), clipBack),
      housingCut: mat.cut(HOUSING_CUT),
      plugCut: mat.cut(PLUG_CUT),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col(INNER), metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      plugInner: withClip(new THREE.MeshStandardMaterial({ color: col('#8a6a2c'), metalness: 0.7, roughness: 0.5, side: THREE.DoubleSide }), clipBack),
      // front halves: solid skin (fades out) and glass
      housingFront: withClip(mat.metal(HOUSING, 0.38, { transparent: true }), clipFront),
      plugFront: withClip(mat.brass({ transparent: true }), clipFront),
      housingGlass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      plugGlass: withClip(mat.ghost('#ffd98a', 0.03, 0.3), clipFront),
      key: mat.metal(KEY_COL, 0.3),
      wrongKey: mat.metal(WRONG_COL, 0.36),
      spring: mat.metal('#aeb6c4', 0.35),
    };
    const keyPinMat = () => mat.signal(C.cold, 0.18);
    const driverMat = () => mat.signal(C.hot, 0.18);

    // ------------------------------------------------------------------ helpers
    const rectsMesh = (rects, material, z) => {
      const shapes = rects.map(([x0, y0, x1, y1]) => new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]));
      const m = P.mesh(new THREE.ShapeGeometry(shapes), material, { cast: false });
      m.position.z = z;
      return m;
    };
    const xCyl = (r, x0, x1, material, { open = false, seg = 96 } = {}) => {
      const m = P.mesh(new THREE.CylinderGeometry(r, r, x1 - x0, seg, 1, open), material);
      m.rotation.z = Math.PI / 2; m.position.x = (x0 + x1) / 2;
      return m;
    };
    const keyPinGeo = (L) => new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(0.03, 0), new THREE.Vector2(RPIN, 0.07), new THREE.Vector2(RPIN, L - 0.018), new THREE.Vector2(RPIN - 0.018, L), new THREE.Vector2(0, L),
    ], 48);
    const driverGeo = () => new THREE.LatheGeometry([
      new THREE.Vector2(0, 0), new THREE.Vector2(RPIN - 0.018, 0), new THREE.Vector2(RPIN, 0.018), new THREE.Vector2(RPIN, LD - 0.018), new THREE.Vector2(RPIN - 0.018, LD), new THREE.Vector2(0, LD),
    ], 48);
    // ExtrudeGeometry is faceted; smooth it but keep hard edges at the caps (material groups survive).
    const smooth = (g) => { const groups = g.groups.map((x) => ({ ...x })); const o = toCreasedNormals(g, Math.PI / 5); o.clearGroups(); groups.forEach((x) => o.addGroup(x.start, x.count, x.materialIndex)); return o; };

    function keyOutline(cuts, bow) {
      const top = keyTop(cuts), pts = [];
      const N = 330;
      for (let i = 0; i <= N; i++) { const x = (i / N) * KEY_L; pts.push([x, keyBottom(x)]); }
      for (let i = N; i >= 0; i--) { const x = (i / N) * KEY_L; pts.push([x, top(x)]); }
      pts.push([0, 0.4]);
      if (bow === 'round') {
        const cx = -0.95, cy = -0.03, r = 0.66;
        const a0 = Math.atan2(0.43, 0.5), a1 = Math.PI * 2 - Math.atan2(0.37, 0.547);
        for (let i = 0; i <= 56; i++) { const a = lerp(a0, a1, i / 56); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
      } else {
        const x0 = -1.62, x1 = -0.38, y0 = -0.66, y1 = 0.6, r = 0.16;   // square bow with rounded corners
        const arc = (cx, cy, s) => { for (let i = 0; i <= 8; i++) { const a = s + (i / 8) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
        pts.push([x1, 0.4]);
        arc(x1 - r, y1 - r, 0); arc(x0 + r, y1 - r, Math.PI / 2); arc(x0 + r, y0 + r, Math.PI); arc(x1 - r, y0 + r, Math.PI * 1.5);
        pts.push([x1, -0.4]);
      }
      pts.push([0, -0.4]);
      return pts;
    }
    const makeKey = (cuts, bow, material) => P.extrude(keyOutline(cuts, bow), KEY_T, material, { holes: [P.circlePts(bow === 'round' ? -1.2 : -1.28, -0.03, 0.15)], bevel: 0.012 });

    // =================================================================== SIDE SET
    const side = new THREE.Group(); scene.add(side);
    {
      // housing: back half solid, front half glass (+ a solid skin that dissolves in the hook)
      const add = (matBody) => {
        const g = new THREE.Group();
        g.add(xCyl(RH, XF, XB, matBody));
        const bible = P.mesh(new THREE.BoxGeometry(XB - XF, YT, BIBLE_Z * 2), matBody); bible.position.set((XF + XB) / 2, YT / 2, 0);
        g.add(bible);
        return g;
      };
      side.add(add(M.housing));
      const housingFront = add(M.housingFront); side.add(housingFront);
      const housingGlass = add(M.housingGlass); housingGlass.traverse((o) => { o.castShadow = false; o.receiveShadow = false; }); side.add(housingGlass);
      // housing cut face: strip below the bore, and a comb above it with the five chambers
      const comb = [[XF, YCH, XB, YT]];
      const edges = [XF, ...PIN_X.flatMap((x) => [x - RC, x + RC]), XB];
      for (let i = 0; i < edges.length; i += 2) comb.push([edges[i], RP, edges[i + 1], YCH]);
      side.add(rectsMesh([[XF, -RH, XB, -RP], ...comb], M.housingCut, 0));
      // chamber walls + bore wall
      for (const x of PIN_X) {
        const ch = P.mesh(new THREE.CylinderGeometry(RC, RC, YCH - RP, 40, 1, true), M.inner); ch.position.set(x, (YCH + RP) / 2, 0); side.add(ch);
        const top = P.mesh(new THREE.CircleGeometry(RC, 40), M.inner); top.rotation.x = Math.PI / 2; top.position.set(x, YCH, 0); side.add(top);
      }
      side.add(xCyl(RP, XF, XB, M.inner, { open: true }));

      // plug: back half solid + flange, cut face, keyway
      const plugBody = (m) => { const g = new THREE.Group(); g.add(xCyl(RP - 0.004, XF, XB, m)); g.add(xCyl(0.6, XFP, XF, m)); return g; };
      side.add(plugBody(M.plug));
      const plugFront = plugBody(M.plugFront); side.add(plugFront);
      const plugGlass = plugBody(M.plugGlass); plugGlass.traverse((o) => { o.castShadow = false; }); side.add(plugGlass);
      const KW_END = XIN + KEY_L + 0.07;
      const pr = [[XFP, -0.6, XF, KW0], [XFP, KW1, XF, 0.6], [XF, -RP, XB, KW0], [KW_END, KW0, XB, KW1]];
      const pe = [XF, ...PIN_X.flatMap((x) => [x - RC, x + RC]), XB];
      for (let i = 0; i < pe.length; i += 2) pr.push([pe[i], KW1, pe[i + 1], RP]);
      side.add(rectsMesh(pr, M.plugCut, 0));
      side.add(rectsMesh([[XFP, KW0, KW_END, KW1]], M.plugInner, -0.05));
      for (const x of PIN_X) { const h = P.mesh(new THREE.CylinderGeometry(RC, RC, RP - KW1, 40, 1, true), M.plugInner); h.position.set(x, (RP + KW1) / 2, 0); side.add(h); }
      side.userData = { housingFront, plugFront };
    }
    // pins and springs
    const stacks = PIN_X.map((x, i) => {
      const keyPin = P.mesh(keyPinGeo(LK[i]), keyPinMat());
      const driver = P.mesh(driverGeo(), driverMat());
      const spring = P.spring({ radius: 0.078, wire: 0.02, turns: 7, length: 0.8, material: M.spring });
      keyPin.position.x = driver.position.x = spring.position.x = x;
      side.add(keyPin, driver, spring);
      return { keyPin, driver, spring };
    });
    // keys
    const rightKey = makeKey(RIGHT_CUTS, 'round', M.key); side.add(rightKey);
    const wrongKey = makeKey(WRONG_CUTS, 'square', M.wrongKey); side.add(wrongKey);
    // Shear line: a glowing segment at each pin plus the stretches between. Each pin's segment shows its
    // state: white = undecided, green = gap on the line, red bar with a white core = something crosses.
    const glowMat = () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false, depthTest: false });
    const SEG = 0.2;
    const segEdges = [XF, ...PIN_X.flatMap((x) => [x - SEG, x + SEG]), XB];
    const lineSegs = [];
    for (let i = 0; i + 1 < segEdges.length; i++) {
      const w = segEdges[i + 1] - segEdges[i] - 0.01;
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.03, 0.01), glowMat());
      m.position.set((segEdges[i] + segEdges[i + 1]) / 2, RP, 0.13); m.renderOrder = 10;
      const core = new THREE.Mesh(new THREE.BoxGeometry(w, 0.016, 0.01), glowMat());
      core.position.set(m.position.x, RP, 0.135); core.renderOrder = 11; core.visible = false;
      core.material.color.setScalar(1.6);
      side.add(m, core); lineSegs.push({ m, core, pin: i % 2 === 1 ? (i - 1) / 2 : -1 });
    }

    // =================================================================== FRONT SET (axis toward camera)
    const front = new THREE.Group(); scene.add(front);
    const FL = 2.2;                                         // depth behind the cut
    const F = {};
    {
      const yb = Math.sqrt(RH * RH - BIBLE_Z * BIBLE_Z), a0 = Math.atan2(yb, -BIBLE_Z), a1 = Math.atan2(yb, BIBLE_Z) + Math.PI * 2;
      const outline = [[BIBLE_Z, yb], [BIBLE_Z, YT - 0.05], [BIBLE_Z - 0.05, YT], [-BIBLE_Z + 0.05, YT], [-BIBLE_Z, YT - 0.05], [-BIBLE_Z, yb]];
      for (let i = 1; i < 80; i++) { const a = lerp(a0, a1, i / 80); outline.push([Math.cos(a) * RH, Math.sin(a) * RH]); }
      const yc = Math.sqrt(RP * RP - RC * RC), b0 = Math.atan2(yc, -RC), b1 = Math.atan2(yc, RC) + Math.PI * 2;
      const hole = [[RC, yc], [RC, YCH], [-RC, YCH], [-RC, yc]];
      for (let i = 1; i < 64; i++) { const a = lerp(b0, b1, i / 64); hole.push([Math.cos(a) * RP, Math.sin(a) * RP]); }
      const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
      shape.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
      const hg = new THREE.ExtrudeGeometry(shape, { depth: FL, bevelEnabled: false, curveSegments: 24 }); hg.translate(0, 0, -FL);
      front.add(P.mesh(smooth(hg), [mat.cut(HOUSING_CUT), mat.metal(HOUSING, 0.38)]));

      // plug (rotates): disc with the keyway and the pin hole cut into it
      const plugG = new THREE.Group(); front.add(plugG);
      const rp = RP - 0.006, yp = Math.sqrt(rp * rp - RC * RC), c0 = Math.atan2(yp, -RC), c1 = Math.atan2(yp, RC) + Math.PI * 2;
      const po = [[RC, yp], [RC, KW1], [0.05, KW1], [0.05, KW0], [-0.05, KW0], [-0.05, KW1], [-RC, KW1], [-RC, yp]];
      for (let i = 1; i < 80; i++) { const a = lerp(c0, c1, i / 80); po.push([Math.cos(a) * rp, Math.sin(a) * rp]); }
      const ps = new THREE.Shape(po.map(([x, y]) => new THREE.Vector2(x, y)));
      const pg = new THREE.ExtrudeGeometry(ps, { depth: FL, bevelEnabled: false, curveSegments: 24 }); pg.translate(0, 0, -FL);
      F.plugCutMat = mat.cut(PLUG_CUT); F.plugCutMat.emissive = col(C.accent); F.plugCutMat.emissiveIntensity = 0;
      plugG.add(P.mesh(smooth(pg), [F.plugCutMat, mat.brass()]));
      // keys: solid behind the cut, a flat cross-section at the cut, and glass in front (so the turn is visible)
      const zShoulder = PIN_X[0] - XFP;
      const frontKey = (srcMesh, colour, cutHeight) => {
        const g = new THREE.Group(); plugG.add(g);
        const ghost = new THREE.Mesh(srcMesh.geometry, withClip(mat.ghost(colour, 0.04, 0.4), clipFront)); ghost.rotation.y = Math.PI / 2; ghost.position.z = zShoulder; g.add(ghost);
        const solid = P.mesh(srcMesh.geometry, withClip(mat.metal(colour, 0.55), clipBack)); solid.rotation.y = Math.PI / 2; solid.position.z = zShoulder; g.add(solid);
        g.add(rectsMesh([[-KEY_T / 2, KEY_BOTTOM, KEY_T / 2, cutHeight]], mat.cut(colour), 0.002));
        return g;
      };
      F.keyRight = frontKey(rightKey, '#e8eef8', RIGHT_CUTS[0]);
      F.keyWrong = frontKey(wrongKey, '#8fa0cc', WRONG_CUTS[BAD]);
      // pin stack at the cut (two key pins: the first stack for shots 1–2, the wrong-height stack for shot 3)
      F.keyPinA = P.mesh(keyPinGeo(LK[0]), keyPinMat()); front.add(F.keyPinA);
      F.keyPinB = P.mesh(keyPinGeo(LK[BAD]), keyPinMat()); front.add(F.keyPinB);
      F.driver = P.mesh(driverGeo(), driverMat()); front.add(F.driver);
      F.spring = P.spring({ radius: 0.078, wire: 0.02, turns: 7, length: 0.8, material: M.spring }); front.add(F.spring);
      // shear ring (the edge of the plug) and the turn arrow
      F.ringMat = glowMat();
      F.ring = new THREE.Mesh(new THREE.TorusGeometry(RP, 0.016, 12, 120), F.ringMat); F.ring.position.z = 0.12; F.ring.renderOrder = 10; front.add(F.ring);
      F.arrowMat = glowMat(); F.arrowMat.color.copy(col(C.accent).multiplyScalar(2.0));
      F.arrow = new THREE.Group(); F.arrow.position.z = 0.16; front.add(F.arrow);
      F.arrowArc = new THREE.Mesh(new THREE.BufferGeometry(), F.arrowMat); F.arrowArc.renderOrder = 11; F.arrow.add(F.arrowArc);
      F.arrowHead = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.17, 20), F.arrowMat); F.arrowHead.renderOrder = 11; F.arrow.add(F.arrowHead);
      F.plugG = plugG;
    }
    const AR = 0.64;                                          // arrow radius
    function setArrow(a0, sweep, alpha) {                    // clockwise sweep (radians) starting at angle a0
      F.arrow.visible = alpha > 0.01 && sweep > 0.05;
      if (!F.arrow.visible) return;
      F.arrowMat.opacity = alpha;
      F.arrowArc.geometry.dispose();
      F.arrowArc.geometry = new THREE.TorusGeometry(AR, 0.022, 10, 48, sweep);
      F.arrowArc.rotation.z = a0 - sweep;
      const a = a0 - sweep;
      F.arrowHead.position.set(Math.cos(a) * AR, Math.sin(a) * AR, 0);
      F.arrowHead.rotation.z = a - Math.PI;                  // cone points clockwise along the arc
    }

    stage.floor.position.y = -1.9;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY THE ', ['WRONG', 'accent']], ["KEY WON'T TURN"]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:solving') + 0.2, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });   // back in for the loop
    overlay.label({ text: 'Plug', anchor: [-0.3, -0.26, 0.02], at: [215, 1120], from: cue('plug:plug') - 0.1, to: T.block - 0.3 });
    overlay.label({ text: 'Key pin', color: C.cold, anchor: () => stacks[1].keyPin.position.clone().add(new THREE.Vector3(0, LK[1] * 0.45, RPIN)), at: [225, 1125], from: cue('stack:key') - 0.08, to: T.lift - 0.2 });
    overlay.label({ text: 'Driver pin', color: C.hot, anchor: () => stacks[2].driver.position.clone().add(new THREE.Vector3(0, LD * 0.55, RPIN)), at: [800, 560], from: cue('stack:driver') - 0.08, to: T.lift - 0.2 });
    overlay.label({ text: 'Shear line', color: C.go, anchor: [-1.24, RP, 0.13], at: [250, 290], from: tAllGreen + 0.1, to: T.turn - 0.3 });
    overlay.label({ text: 'Too high', color: C.stop, anchor: () => stacks[BAD].keyPin.position.clone().add(new THREE.Vector3(0.06, LK[BAD] - 0.02, RPIN)), at: [800, 600], from: tBad + 0.4, to: T.jam - 0.25 });

    // ------------------------------------------------------------------ camera
    // The front view looks along the lock from its face; a whip-pan toward that side joins the two sets.
    const whipOut = (t, shot, dAz, d = 0.2) => [[t - d, shot, 'linear'], [t, { ...shot, az: shot.az + dAz, width: shot.width * 1.05 }, 'inCubic']];
    const whipIn = (t, shot, dAz, d = 0.28) => [[t, { ...shot, cut: true, az: shot.az + dAz, width: shot.width * 1.05 }], [t + d, shot, 'outCubic']];
    const SIDE0 = { center: [-0.35, 0.45, 0], width: 4.5, az: -25, el: 12 };
    const mid = [0, 0.5, 0];
    const shots = [
      [0, SIDE0],
      [1.45, { center: [-0.05, 0.5, 0], width: 3.6, az: -10, el: 9 }, 'outCubic'],
      ...whipOut(T.plug, { center: [-0.05, 0.5, 0], width: 3.5, az: -5, el: 9 }, -40),
      ...whipIn(T.plug, { center: mid, width: 3.7, az: -24, el: 12 }, 45),
      ...whipOut(T.block, { center: mid, width: 3.45, az: -15, el: 11 }, 40),
      ...whipIn(T.block, { center: mid, width: 3.8, az: 8, el: 9 }, -45),
      [T.stack - 0.3, { center: mid, width: 3.6, az: 3, el: 9 }, 'linear'],
      [T.stack + 0.3, { center: [-0.17, 0.48, 0], width: 3.0, az: 7, el: 7 }, 'inOut'],
      [T.lift - 0.25, { center: [-0.17, 0.48, 0], width: 2.9, az: 11, el: 7 }, 'linear'],
      [T.lift + 0.45, { center: [-0.12, 0.5, 0], width: 3.75, az: -11, el: 9 }, 'inOut'],
      [cue('lift:until'), { center: [-0.05, 0.5, 0], width: 3.6, az: -5, el: 9 }, 'linear'],
      [cue('lift:shear') + 0.3, { center: mid, width: 3.4, az: -1, el: 7 }, 'inOut'],
      ...whipOut(T.turn, { center: mid, width: 3.35, az: 1, el: 7 }, -40),
      ...whipIn(T.turn, { center: mid, width: 3.7, az: -26, el: 12 }, 45),
      ...whipOut(T.wrong, { center: mid, width: 3.45, az: -16, el: 11 }, 40),
      ...whipIn(T.wrong, { center: [-0.1, 0.5, 0], width: 3.8, az: 9, el: 9 }, -45),
      [tBad, { center: [-0.1, 0.5, 0], width: 3.65, az: 5, el: 9 }, 'linear'],
      [tBad + 0.5, { center: [0.3, 0.48, 0], width: 2.9, az: 4, el: 6 }, 'inOut'],
      ...whipOut(T.jam, { center: [0.3, 0.48, 0], width: 2.8, az: 2, el: 6 }, -40),
      ...whipIn(T.jam, { center: mid, width: 3.5, az: -22, el: 12 }, 45, 0.24),
      ...whipOut(T.loop, { center: mid, width: 3.42, az: -19, el: 11 }, 40, 0.16),
      ...whipIn(T.loop, { center: mid, width: 3.7, az: 6, el: 9 }, -45),
      [T.end, SIDE0, 'inOut'],
    ];
    for (let i = 1; i < shots.length; i++) if (shots[i][0] < shots[i - 1][0]) throw new Error(`camera keys out of order at ${i}: ${shots[i - 1][0]} > ${shots[i][0]}`);
    const shake = (t, t0, amp = 0.035, dur = 0.38) => (t < t0 || t > t0 + dur ? 0 : amp * Math.sin((t - t0) * 70) * Math.pow(1 - (t - t0) / dur, 2));

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4), NEUTRAL = col('#fff1c9').multiplyScalar(1.15);
    const tmp = new THREE.Color();
    const EPS = 0.006;

    function stackState(t) {
      return PIN_X.map((_, i) => {
        const yb = pinBottom(t, i), gap = yb + LK[i];
        const crossing = (yb < RP - EPS && gap > RP + EPS) || (gap < RP - EPS && gap + LD > RP + EPS);
        return { yb, gap, aligned: Math.abs(gap - RP) < EPS, crossing };
      });
    }
    const gateOf = (t, i) => (t < T.plug ? hookGate[i] : t < T.wrong ? gate[i] : tWrongIn[1] + 0.05);
    const turnEase = (u) => ease.outBack(ease.inOutSine(u), 1.1);

    function update(t) {
      const sideOn = inSide(t);
      side.visible = sideOn; front.visible = !sideOn;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tJam) + shake(t, tLocked[0], 0.045) + shake(t, tLocked[1], 0.035) + shake(t, tTurn[1] - 0.12, 0.02, 0.25) + shake(t, tFree[1] - 0.1, 0.012, 0.2);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([0, 0.4, 0], 3.2, sideOn ? [3.2, 7.5, 7] : [-3.5, 7.5, 7]);

      if (sideOn) {
        const st = stackState(t);
        // the glass move: the solid near skin dissolves in the hook and comes back for the loop
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        const { housingFront, plugFront } = side.userData;
        setOpacity(M.housingFront, solid); setOpacity(M.plugFront, solid);
        housingFront.visible = plugFront.visible = solid > 0.004;
        M.housingFront.depthWrite = M.plugFront.depthWrite = false;

        rightKey.position.x = rightKeyX(t); rightKey.visible = rightKey.position.x > -8;
        wrongKey.position.x = wrongKeyX(t); wrongKey.visible = wrongKey.position.x > -8;

        const allAligned = st.every((x) => x.aligned);
        const allGreenAt = t < T.plug ? tSolve : t < T.wrong ? tAllGreen : Infinity;
        const sep = 0.13 * pulse(t, tTwo, 0.3);               // "two pins": the drivers lift off for a moment
        st.forEach((x, i) => {
          const { keyPin, driver, spring } = stacks[i];
          keyPin.position.y = x.yb; driver.position.y = x.gap + sep;
          spring.position.y = x.gap + sep + LD; spring.setLength(YCH - (x.gap + sep + LD));
          // glows: counted on "five", named in "stack", confirmed one by one in "lift", the culprit in "wrong"
          let kGlow = 0.18 + 0.9 * pulse(t, cue('stack:key') + 0.15, 0.45), dGlow = 0.18 + 0.9 * pulse(t, cue('stack:driver') + 0.15, 0.45);
          if (x.aligned) { const f = pulse(t, gateOf(t, i) + 0.07, 0.3); kGlow += f * 1.5; dGlow += f * 1.5; }
          { const f = pulse(t, tFive + 0.08 + i * 0.07, 0.22); kGlow += f * 1.1; dGlow += f * 1.1; }
          if (t < T.stack) dGlow += 0.9 * pulse(t, tJam + 0.1, 0.4);
          if (i === BAD && t >= T.wrong) kGlow += ramp(t, tBad, tBad + 0.25) * (0.5 + 0.4 * Math.sin((t - tBad) * 9));
          keyPin.material.emissiveIntensity = kGlow; driver.material.emissiveIntensity = dGlow;
        });

        // shear line
        let alpha;
        if (t < T.plug) alpha = ramp(t, 1.3, 1.55);
        else if (t < T.stack) alpha = ramp(t, tDrop[0] - 0.1, tDrop[0] + 0.15);
        else alpha = 1 - ramp(t, T.loop + 0.15, T.loop + 0.5);
        const redOn = (t >= tJam - 0.08 && t < T.lift) || (t >= tBad && t < T.loop + 0.5);
        const everyGreen = allAligned && t >= allGreenAt;
        for (const { m, core, pin } of lineSegs) {
          let c = NEUTRAL, boost = 1, red = false;
          if (everyGreen) { c = GREEN; boost = 1 + 0.8 * pulse(t, allGreenAt + 0.1, 0.4); }
          else if (pin >= 0) {
            const x = st[pin];
            if (x.aligned && t >= gateOf(t, pin)) { c = GREEN; boost = 1 + 1.4 * pulse(t, gateOf(t, pin) + 0.07, 0.32); }
            else if (x.crossing && redOn) { c = RED; red = true; boost = 1 + 0.5 * pulse(t, tJam + 0.1, 0.4); }
          }
          m.material.color.copy(c).multiplyScalar(boost);
          m.material.opacity = alpha;
          m.visible = alpha > 0.01;
          let sy = 1;
          if (pin >= 0 && c === GREEN) sy = 1.35 * (1 + 1.2 * pulse(t, gateOf(t, pin) + 0.07, 0.3));
          if (red) sy = 2.3 * (1 + 0.5 * pulse(t, tJam + 0.1, 0.35) + 0.25 * Math.max(0, Math.sin((t - tBad) * 9)) * (t >= T.wrong ? 1 : 0));
          m.scale.y = sy;
          core.visible = red && alpha > 0.01; core.material.opacity = alpha;
        }
      } else {
        // FRONT: one pin stack, the plug turning — or not
        const v = visit(t);
        F.keyRight.visible = v === 2; F.keyWrong.visible = v === 3;
        const keyPin = v === 3 ? F.keyPinB : F.keyPinA, L = v === 3 ? LK[BAD] : LK[0];
        F.keyPinA.visible = v !== 3; F.keyPinB.visible = v === 3;
        // shot 1: stack held up, plug empty and free.  shot 2: right key, gap on the line.  shot 3: wrong key, pin too high.
        const yb = v === 1 ? HELD : v === 2 ? RIGHT_CUTS[0] : WRONG_CUTS[BAD];
        const gap = yb + L;
        let ang = 0, jam = 0;
        if (v === 1) ang = -Math.PI / 2 * ramp(t, tFree[0], tFree[1], turnEase);
        else if (v === 2) ang = -Math.PI / 2 * ramp(t, tTurn[0], tTurn[1], turnEase);
        else { jam = pulse(t, tLocked[0] + 0.02, 0.17) + 0.85 * pulse(t, tLocked[1] + 0.02, 0.15); ang = -0.055 * jam; }
        F.plugG.rotation.z = ang;
        // only when the gap is on the line does the key pin ride round with the plug
        const carried = v === 2 ? ang : 0;
        keyPin.position.set(-yb * Math.sin(carried), yb * Math.cos(carried), 0); keyPin.rotation.z = carried;
        F.driver.position.set(0, gap, 0);
        F.spring.position.set(0, gap + LD, 0); F.spring.setLength(YCH - (gap + LD));
        // highlights
        F.plugCutMat.emissiveIntensity = v === 1 ? 0.45 * pulse(t, cue('plug:brass') + 0.25, 0.5) + 0.5 * pulse(t, cue('plug:plug') + 0.2, 0.5) : 0;
        F.driver.material.emissiveIntensity = 0.18;
        keyPin.material.emissiveIntensity = 0.18 + (v === 3 ? 0.5 + 0.9 * jam : 0);
        let ringC = NEUTRAL, ringBoost = 1;
        if (v === 1) { const u = ramp(t, tFree[0], tFree[1]); ringC = tmp.copy(NEUTRAL).lerp(GREEN, u); ringBoost = 1 + 0.35 * pulse(t, tUnlock + 0.08, 0.4); }
        else if (v === 2) { if (t > cue('turn:nothing') + 0.1) { ringC = GREEN; ringBoost = 1 + 0.5 * pulse(t, cue('turn:nothing') + 0.2, 0.4); } }
        else { ringC = RED; ringBoost = 0.8 + 0.6 * jam; }
        F.ringMat.color.copy(ringC).multiplyScalar(ringBoost);
        F.ringMat.opacity = v === 1 ? ramp(t, cue('plug:plug') - 0.1, cue('plug:plug') + 0.2) : 1;
        // turn arrow
        const A0 = Math.PI * 0.82, SW = Math.PI * 0.62;
        if (v === 1) setArrow(A0, SW * ramp(t, tFree[0] - 0.1, tFree[0] + 0.35, 'outCubic'), window01(t, tFree[0] - 0.1, tFree[1] + 0.5, 0.15, 0.25));
        else if (v === 2) setArrow(A0, SW * ramp(t, tTurn[0] - 0.1, tTurn[0] + 0.35, 'outCubic'), window01(t, tTurn[0] - 0.1, tTurn[1] + 0.3, 0.15, 0.25));
        else setArrow(A0, 0, 0);
      }
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    // pin clicks: every time a pin lands in a cut, on the plug, or drops back to rest
    const dt = 1 / 240;
    for (let i = 0; i < 5; i++) {
      let prev = pinBottom(0, i), falling = 0, lastT = -1;
      for (let t = dt; t < T.end; t += dt) {
        const y = pinBottom(t, i);
        if (!inSide(t)) { prev = y; falling = 0; continue; }
        const v = y - prev;
        if (v < -1e-5) falling += -v;
        else { if (falling > 0.035 && t - lastT > 0.05) { S(t + i * 0.007, 'click', -12 + Math.min(6, falling * 14), { pan: PIN_X[i] * 0.35, pitch: 1 + i * 0.05 }); lastT = t; } falling = 0; }
        prev = y;
      }
    }
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    S(0.0, 'slide', -9, { dur: 1.4 });
    hookGate.forEach((g, i) => S(g, 'tick', -11, { pitch: 1 + i * 0.122 }));
    S(tSolve, 'ding', -9);
    cutWhoosh(T.plug);
    S(cue('plug:plug') - 0.1, 'pop', -12);
    S(tFree[0], 'turn', -9, { dur: tFree[1] - tFree[0] });
    S(tFree[1] - 0.12, 'clunk', -8);
    S(tUnlock, 'ding', -11, { pitch: 1.19 });
    cutWhoosh(T.block);
    PIN_X.forEach((_, i) => S(tFive + 0.08 + i * 0.07, 'tick', -13, { pitch: 0.8 + i * 0.1 }));
    S(tJam, 'thunk', -8); S(tJam, 'buzz', -15);
    S(T.stack + 0.05, 'whoosh', -14);
    S(tTwo + 0.14, 'click', -9);
    S(cue('stack:key') - 0.08, 'pop', -11); S(cue('stack:driver') - 0.08, 'pop', -11, { pitch: 0.85 });
    S(T.lift + 0.1, 'whoosh', -14);
    S(tInsert[0], 'slide', -9, { dur: tInsert[1] - tInsert[0] });
    gate.forEach((g, i) => S(g, 'tick', -10, { pitch: 1 + i * 0.122 }));
    S(tAllGreen, 'ding', -9);
    cutWhoosh(T.turn);
    S(tTurn[0], 'turn', -8, { dur: tTurn[1] - tTurn[0] });
    S(tTurn[1] - 0.12, 'clunk', -6);
    cutWhoosh(T.wrong);
    S(tWrongIn[0], 'slide', -9, { dur: tWrongIn[1] - tWrongIn[0] });
    S(tBad + 0.05, 'whoosh', -15);
    S(tBad + 0.4, 'pop', -11, { pitch: 0.7 });
    cutWhoosh(T.jam);
    S(tLocked[0], 'thunk', -8); S(tLocked[0], 'buzz', -13);
    S(tLocked[1], 'thunk', -10);
    cutWhoosh(T.loop);
    S(tWrongOut[0], 'slide', -12, { dur: 0.6, reverse: true });
    S(T.loop + 0.6, 'whoosh', -13, { dur: 1.0 });

    return { update, sounds };
  },
};
