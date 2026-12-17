// Episode 023 — the screw that holds your shelf never touches the wall: it spreads a plastic wall plug, and
// the plug's two halves press out against the hole.
// Two "sets" share the stage and are joined by whip-pans:
//   wall — a block of wall sliced through the hole's axis (back half solid with matte cut faces, front half
//          glass), the drilled hole, the plastic plug in it (sliced the same way), the screw (whole), the
//          shelf bracket and the shelf. The hole runs along +x into the wall; the wall face is x = 0.
//   end  — a true cross-section across the hole, seen end-on: the wall ring, the plug's two halves and the
//          screw's section, which grows as the screw's tip passes the cut and wedges the halves apart.
// The plug's halves are deformed per frame from the screw's COMPUTED position: a point of the plug moves out
// only once the screw's tip has passed it, so the spreading always follows the screw.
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
    const sstep = (a, b, x) => { const u = clamp((x - a) / (b - a)); return u * u * (3 - 2 * u); };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, split: cue('split') - 0.08, drive: cue('drive') - 0.08, wedge: cue('wedge') - 0.08,
      press: cue('press') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tNever = cue('hook:never') - 0.05, tWallH = cue('hook:wall') - 0.05;
    const tTouch = cue('part:touches') - 0.05, tPlug = cue('part:plastic') - 0.05, tOwn = cue('part:on') - 0.1;
    const tSlides = cue('part:slides') - 0.05, tOut = cue('part:out') - 0.05;
    const tSplit = cue('split:split') - 0.05, tThinner = cue('split:thinner') - 0.05, tScrewS = cue('split:screw') - 0.05;
    const tDrive = cue('drive:drive') - 0.05, tThread = cue('drive:thread') - 0.05, tCuts = cue('drive:cuts') - 0.05;
    const tEvery = cue('wedge:every') - 0.05, tHalves = cue('wedge:halves') - 0.05, tApart = cue('wedge:apart') - 0.05;
    const tPress = cue('press:press') - 0.05, tAgainst = cue('press:against') - 0.05, tJammed = cue('press:jammed') - 0.05;
    const tSqueeze = cue('payoff:squeeze') - 0.05, tHolds = cue('payoff:holds') - 0.05;
    const tThin = cue('twist:thin') - 0.05, tNeverS = cue('twist:never') - 0.05, tPulls = cue('twist:pulls') - 0.05;
    const tTighten = cue('loop:tighten') - 0.05;

    // which set, and which version of the mechanism, is on stage
    const setAt = (t) => (t < T.wedge ? 'wall' : t < T.payoff ? 'end' : 'wall');
    const stateAt = (t) => (t < tOwn ? 'full' : t < T.payoff ? 'bare' : t < T.twist ? 'full' : t < T.loop ? 'thin' : 'full');

    // ------------------------------------------------------------------ geometry constants (scene units)
    const R_H = 0.315, L_HOLE = 1.8;                    // the drilled hole
    const WX1 = 2.05, WY = 1.25, WZ = 0.8;              // the block of wall
    const L_P = 1.5, R_P = 0.275, R_B = 0.055;          // plug length, outer radius (tooth tips), bore
    const SPREAD = R_H - R_P;                           // each half moves out this far: the gap closes
    const PITCH = 0.16, TIPLEN = 0.3;
    const SCREW = { fat: { core: 0.11, wire: 0.04, len: 1.75 }, thin: { core: 0.042, wire: 0.016, len: 1.75 } };
    const X0 = -0.06, X1 = 1.61;                        // tip at the plug's mouth / screwed home
    const tipAtDepth = (d) => X0 + d * (X1 - X0);

    // ------------------------------------------------------------------ the screw's depth (0 = tip at the mouth, 1 = home)
    function screwState(t) {
      const st = stateAt(t);
      if (st === 'full') {
        if (t < T.part) return { kind: 'fat', tip: tipAtDepth(0.9 + 0.1 * ramp(t, 0, 1.5, 'outCubic')) };
        if (t < tOwn) return { kind: 'fat', tip: X1 };
        if (t < T.loop) return { kind: 'fat', tip: X1 };
        return { kind: 'fat', tip: tipAtDepth(lerp(0.62, 0.9, ramp(t, T.loop, T.end, 'linear'))) };
      }
      if (st === 'thin') return { kind: 'thin', tip: X1 };
      // bare: no screw until "split" line; it comes to the mouth on "screw", then drives in
      if (t < T.split) return { kind: 'none', tip: -1.2 };
      if (t < T.drive) return { kind: 'fat', tip: lerp(-1.25, X0 - 0.02, ramp(t, tScrewS - 0.55, tScrewS + 0.15, 'outCubic')) };
      if (t < T.wedge) return { kind: 'fat', tip: tipAtDepth(0.45 * ramp(t, tDrive + 0.1, T.wedge - 0.15, 'inOut')) };
      return { kind: 'fat', tip: tipAtDepth(lerp(0.45, 1.0, ramp(t, T.wedge, T.press - 0.1, 'inOut'))) };
    }
    const legRamp = (x) => sstep(0.12, 0.55, x);
    // how far a point of the plug at axial position x is pushed out (each half), for a screw state
    const spreadAt = (x, ss) => (ss.kind === 'fat' ? SPREAD * legRamp(x) * sstep(x + 0.02, x + 0.42, ss.tip) : 0);

    // ------------------------------------------------------------------ materials
    const PLUG_COL = C.hot, PLUG_CUT = '#ffb877';
    const WALL_COL = '#5c636d', WALL_CUT = '#878e98';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9), WHITE = col('#ffffff').multiplyScalar(1.3);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const M = {
      wall: mat.plastic(WALL_COL, 0.92, { side: THREE.DoubleSide, clearcoat: 0 }),
      wallFront: mat.plastic(WALL_COL, 0.92, { transparent: true, side: THREE.DoubleSide, clearcoat: 0 }),
      wallCut: mat.cut(WALL_CUT),
      plug: mat.plastic(PLUG_COL, 0.5, { side: THREE.DoubleSide }), plugCut: mat.cut(PLUG_CUT),
      steel: mat.steel(), thread: mat.steel(), steelCut: mat.cut('#dfe3ea'),
      bracket: mat.metal('#5d6573', 0.4), wood: mat.plastic('#a8794c', 0.7, { clearcoat: 0.1 }),
    };
    M.plug.emissive = col(C.hot); M.plug.emissiveIntensity = 0;
    M.thread.emissive = col(C.accent); M.thread.emissiveIntensity = 0;
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const plugGhost = mat.ghost(C.hot, 0.06, 0.55);

    // ================================================================== a solid of revolution about the x axis
    // profile: closed [[x, r], ...]; theta measured from +y toward +z (y = r cos, z = r sin)
    function revolve(profile, th0, th1, seg = 48) {
      const n = profile.length; let area = 0;
      for (let i = 0; i < n; i++) { const [x0, r0] = profile[i], [x1, r1] = profile[(i + 1) % n]; area += x0 * r1 - x1 * r0; }
      const sgn = area > 0 ? 1 : -1;
      const pos = [], nor = [];
      for (let i = 0; i < n; i++) {
        const [xa, ra] = profile[i], [xb, rb] = profile[(i + 1) % n];
        const dx = xb - xa, dr = rb - ra, L = Math.hypot(dx, dr) || 1;
        const nx = (sgn * dr) / L, nr = (-sgn * dx) / L;
        for (let j = 0; j < seg; j++) {
          const a0 = th0 + ((th1 - th0) * j) / seg, a1 = th0 + ((th1 - th0) * (j + 1)) / seg;
          const P0 = [xa, ra * Math.cos(a0), ra * Math.sin(a0)], P1 = [xb, rb * Math.cos(a0), rb * Math.sin(a0)];
          const P2 = [xb, rb * Math.cos(a1), rb * Math.sin(a1)], P3 = [xa, ra * Math.cos(a1), ra * Math.sin(a1)];
          const N0 = [nx, nr * Math.cos(a0), nr * Math.sin(a0)], N1 = [nx, nr * Math.cos(a1), nr * Math.sin(a1)];
          pos.push(...P0, ...P1, ...P2, ...P0, ...P2, ...P3);
          nor.push(...N0, ...N0, ...N1, ...N0, ...N1, ...N1);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      return g;
    }
    // flat cap of the profile at angle th, normal given
    function revolveCap(profile, th, normal) {
      const shape = new THREE.Shape(profile.map(([x, r]) => new THREE.Vector2(x, r)));
      const g = new THREE.ShapeGeometry(shape);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), r = p.getY(i); p.setXYZ(i, x, r * Math.cos(th), r * Math.sin(th)); }
      const nr = g.attributes.normal; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, ...normal);
      return g.toNonIndexed();
    }

    // ================================================================== WALL SET
    const wallSet = new THREE.Group(); scene.add(wallSet);
    // back half of the wall: a YZ profile with a half-round groove, extruded along x (local z -> world x)
    const grooveShape = [[0, -WY], [WZ, -WY], [WZ, WY], [0, WY], [0, R_H]];
    for (let i = 1; i < 48; i++) { const s = (i / 48) * Math.PI; grooveShape.push([R_H * Math.sin(s), R_H * Math.cos(s)]); }
    grooveShape.push([0, -R_H]);
    const mkWall = (m) => {
      const g = new THREE.Group();
      const a = P.extrude(grooveShape, L_HOLE, m, { bevel: 0, center: false }); a.rotation.y = Math.PI / 2; g.add(a);
      const b = P.extrude([[0, -WY], [WZ, -WY], [WZ, WY], [0, WY]], WX1 - L_HOLE, m, { bevel: 0, center: false }); b.rotation.y = Math.PI / 2; b.position.x = L_HOLE; g.add(b);
      return g;
    };
    // local extrusion: shape (a, b) -> world (x = c, y = b, z = -a); rotation.y = +90deg maps local z to +x and local x to -z
    const wallBack = mkWall(M.wall); wallSet.add(wallBack);
    const wallCut = P.cutFace([[0, R_H, WX1, WY], [0, -WY, WX1, -R_H], [L_HOLE, -R_H, WX1, R_H]], M.wallCut, 0.002); wallSet.add(wallCut);
    const wallFront = mkWall(M.wallFront); wallFront.scale.z = -1; wallSet.add(wallFront);
    const wallGhost = noShadow(mkWall(ghost)); wallGhost.scale.z = -1; wallSet.add(wallGhost);
    // the hole's surface lines on the cut (where the plug grips) — annotation
    const gripMat = mat.glow();
    const gripLines = [R_H, -R_H].map((y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L_P - 0.12, 0.026, 0.01), gripMat); m.position.set(0.1 + (L_P - 0.12) / 2, y, 0.012); m.renderOrder = 12; wallSet.add(m); return m; });
    // the red "gap" bars (twist): thick red with a white core, sticking out past the gap
    const gapMat = mat.glow(), gapCore = mat.glow();
    const gapBars = [];
    for (const sy of [1, -1]) for (const x of [0.55, 1.15]) {
      const g = new THREE.Group(); g.position.set(x, sy * (R_H - SPREAD / 2), 0.03); wallSet.add(g);
      const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.16, 0.01), gapMat); a.renderOrder = 14; g.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.12, 0.012), gapCore); b.renderOrder = 15; g.add(b);
      gapBars.push(g);
    }

    // the plug (moves as one with "slide out" and the pull-out); its two halves deform per frame
    const plug = new THREE.Group(); wallSet.add(plug);
    const prof = [[-0.06, 0.12], [-0.06, 0.355], [0.0, 0.355], [0.0, 0.262]];
    for (let x0 = 0.04; x0 < L_P - 0.12; x0 += 0.16) { prof.push([x0, R_P], [x0 + 0.14, 0.25]); }
    prof.push([L_P - 0.06, 0.255], [L_P, 0.215], [L_P, R_B], [0.3, R_B], [0.06, 0.1]);
    const halves = [];
    const addHalf = (geo, material, sign, opts = {}) => {
      const m = P.mesh(geo, material, opts); plug.add(m);
      halves.push({ m, sign, base: Float32Array.from(geo.attributes.position.array) });
      return m;
    };
    // back quarters (solid, with the section's cut caps and the split faces)
    addHalf(revolve(prof, -Math.PI / 2, 0), M.plug, 1);
    addHalf(revolveCap(prof, 0, [0, 0, 1]), M.plugCut, 1);
    addHalf(revolveCap(prof, -Math.PI / 2, [0, -1, 0]), M.plug, 1);
    addHalf(revolve(prof, -Math.PI, -Math.PI / 2), M.plug, -1);
    addHalf(revolveCap(prof, -Math.PI, [0, 0, 1]), M.plugCut, -1);
    addHalf(revolveCap(prof, -Math.PI / 2, [0, 1, 0]), M.plug, -1);
    // front quarters (glass)
    addHalf(revolve(prof, 0, Math.PI / 2, 32), plugGhost, 1, { cast: false });
    addHalf(revolve(prof, Math.PI / 2, Math.PI, 32), plugGhost, -1, { cast: false });
    halves.forEach((h) => { h.m.frustumCulled = false; if (h.m.material === plugGhost) h.m.renderOrder = 4; });
    // the split, glowing along the plug's front, and the screw's width shown in the bore
    const splitMat = mat.glow();
    const splitLine = new THREE.Mesh(new THREE.BoxGeometry(L_P - 0.42, 0.018, 0.018), splitMat); splitLine.position.set(0.3 + (L_P - 0.42) / 2, 0, R_P - 0.01); splitLine.renderOrder = 13; plug.add(splitLine);
    const widthMat = mat.glow();
    const widthLines = [SCREW.fat.core, -SCREW.fat.core].map((y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L_P - 0.2, 0.016, 0.01), widthMat); m.position.set(0.12 + (L_P - 0.2) / 2, y, 0.02); m.renderOrder = 13; plug.add(m); return m; });
    const boreMat = mat.glow();
    const boreLines = [R_B, -R_B].map((y) => { const m = new THREE.Mesh(new THREE.BoxGeometry(L_P - 0.32, 0.014, 0.01), boreMat); m.position.set(0.3 + (L_P - 0.32) / 2, y, 0.022); m.renderOrder = 13; plug.add(m); return m; });

    // screws: core + pointed tip + a raised helical thread + a pan head. Local x: tip at 0, head at -len.
    function makeScrew(spec, threadMat) {
      const g = new THREE.Group();
      const { core, wire, len } = spec;
      const coreProf = [[-len, 0], [-len, core], [-TIPLEN, core], [-0.02, core * 0.12], [0, 0]];
      const shank = P.mesh(revolve(coreProf, 0, 2 * Math.PI, 40), M.steel); g.add(shank);
      class Helix extends THREE.Curve {
        getPoint(u, tg = new THREE.Vector3()) {
          const x = -len + 0.1 + u * (len - 0.1 - 0.04);
          const rc = x < -TIPLEN ? core : lerp(core * 0.12, core, clamp((-x - 0.02) / (TIPLEN - 0.02)));
          const a = (2 * Math.PI * x) / PITCH;
          const r = rc + wire * 0.55 * (x < -TIPLEN ? 1 : clamp((-x) / TIPLEN) * 0.8 + 0.2);
          return tg.set(x, r * Math.cos(a), r * Math.sin(a));
        }
      }
      const turns = (len - 0.14) / PITCH;
      const th = P.mesh(new THREE.TubeGeometry(new Helix(), Math.round(turns * 40), wire, 10, false), threadMat); g.add(th);
      // pan head with a cross recess
      const hr = core * 2.3, hl = core * 1.05;
      const head = P.mesh(revolve([[-len - hl, 0], [-len - hl, hr * 0.78], [-len - hl * 0.7, hr], [-len, hr], [-len, 0]], 0, 2 * Math.PI, 48), M.steel); g.add(head);
      const slotM = mat.metal('#3b414b', 0.5);
      for (const rot of [0, Math.PI / 2]) { const s = P.box(0.03, hr * 1.2, core * 0.35, slotM, 0.01); s.position.x = -len - hl - 0.005; s.rotation.x = rot; g.add(s); }
      g.userData.spec = spec;
      return g;
    }
    const screwFat = makeScrew(SCREW.fat, M.thread); wallSet.add(screwFat);
    const screwThin = makeScrew(SCREW.thin, M.steel); wallSet.add(screwThin);

    // the bracket and the shelf (they ride along with the pull-out)
    const fixture = new THREE.Group(); wallSet.add(fixture);
    { const v = P.box(0.08, 1.7, 0.64, M.bracket, 0.02); v.position.set(-0.1, 0.1, 0); fixture.add(v);
      const h = P.box(1.0, 0.08, 0.64, M.bracket, 0.02); h.position.set(-0.56, 0.91, 0); fixture.add(h);
      const brace = P.box(0.07, 1.2, 0.5, M.bracket, 0.02); brace.position.set(-0.52, 0.34, 0); brace.rotation.z = -Math.atan2(0.82, 1.25) ; fixture.add(brace);
      const s = P.box(1.18, 0.13, 1.4, M.wood, 0.025); s.position.set(-0.61, 1.015, 0); fixture.add(s); }
    // books dropped onto the shelf on "holds"
    const books = new THREE.Group(); fixture.add(books);
    [['#5b6577', 0.2, 0.5, -0.95], ['#6f6458', 0.17, 0.44, -0.74], ['#55606a', 0.22, 0.56, -0.54]].forEach(([c, w, h, x]) => {
      const b = P.box(w, h, 0.62, mat.plastic(c, 0.7, { clearcoat: 0.05 }), 0.02); b.position.set(x, 1.08 + h / 2, 0.05); books.add(b);
    });

    // ================================================================== END SET (section across the hole, seen end-on)
    const endSet = new THREE.Group(); scene.add(endSet);
    const K = 2.55, XS = 1.0, DEPTH = 0.55;                 // scale; where the section is taken (x); slab depth
    const capSide = (c, cutC, rough = 0.6) => [mat.cut(cutC), mat.plastic(c, rough, { clearcoat: 0 })];
    {
      const sq = 1.45;
      const w = P.extrude([[-sq, -sq], [sq, -sq], [sq, sq], [-sq, sq]], DEPTH, capSide(WALL_COL, '#656c76', 0.92), { holes: [P.circlePts(0, 0, R_H * K, 120)], bevel: 0, center: false });
      w.position.z = -DEPTH; endSet.add(w);
    }
    // plug halves: half rings, pushed out along y
    const endHalves = [1, -1].map((sgn) => {
      const pts = [];
      const r0 = R_B * K, r1 = R_P * K - 0.015, gap = 0.012;
      for (let i = 0; i <= 64; i++) { const a = Math.PI * (i / 64); pts.push([r1 * Math.cos(a), sgn * (r1 * Math.sin(a))]); }
      for (let i = 64; i >= 0; i--) { const a = Math.PI * (i / 64); pts.push([r0 * Math.cos(a), sgn * (r0 * Math.sin(a))]); }
      const sh = pts.map(([x, y]) => [x, y + sgn * gap / 2]);
      const m = P.extrude(sh, DEPTH, capSide(PLUG_COL, PLUG_CUT, 0.5), { bevel: 0, center: false });
      m.geometry = P.smoothExtrusion(m.geometry);
      m.position.z = -DEPTH + 0.001; endSet.add(m);
      m.material[1].emissive = col(C.hot); m.material[1].emissiveIntensity = 0;
      return m;
    });
    // the screw's section: a core with one thread lobe (its outline is the thread form around the circle)
    const screwSec = (() => {
      const pts = []; const rc = SCREW.fat.core * K, h = SCREW.fat.wire * 1.7 * K;
      for (let i = 0; i < 180; i++) {
        const a = (i / 180) * 2 * Math.PI; const u = i / 180;
        const tri = 1 - Math.abs(2 * (u % 1) - 1);
        pts.push([(rc + h * Math.pow(tri, 1.4)) * Math.cos(a), (rc + h * Math.pow(tri, 1.4)) * Math.sin(a)]);
      }
      const m = P.extrude(pts, DEPTH, [mat.cut('#d2d9e3'), mat.metal(C.steel, 0.3)], { bevel: 0, center: false });
      m.geometry = P.smoothExtrusion(m.geometry);
      const g = new THREE.Group(); g.add(m); m.position.z = -DEPTH + 0.004; endSet.add(g);
      return g;
    })();
    // contact arcs (where the halves press on the wall) and push arrows
    const contactMat = mat.glow();
    const arcs = [0, Math.PI].map((a0) => { const m = new THREE.Mesh(new THREE.TorusGeometry(R_H * K, 0.028, 8, 80, Math.PI * 0.72), contactMat); m.rotation.z = a0 + Math.PI * 0.14; m.position.z = 0.02; m.renderOrder = 12; endSet.add(m); return m; });
    const arrowMat = mat.glow();
    const pushArrows = [Math.PI / 2, Math.PI / 4, (3 * Math.PI) / 4, -Math.PI / 2, -Math.PI / 4, (-3 * Math.PI) / 4].map((a) => {
      const ar = P.arrow(arrowMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); ar.traverse((m) => { m.renderOrder = 13; }); endSet.add(ar); ar.userData.a = a; return ar;
    });
    const endSplitMat = mat.glow();
    const endSplit = [1, -1].map((sx) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.01), endSplitMat); m.position.set(sx * (R_B * K + R_P * K) / 2, 0, 0.02); m.renderOrder = 12; endSet.add(m); return m; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['', ['NEVER', 'accent'], ' TOUCHES'], ['THE WALL']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:wall') + 0.45, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Wall plug', color: C.hot, anchor: () => { plug.updateMatrixWorld(true); return plug.localToWorld(V3(0.9, 0.24, 0.12)); }, at: [600, 470], from: tPlug + 0.1, to: tOwn + 0.05 });
    overlay.label({ text: 'Split', anchor: () => { plug.updateMatrixWorld(true); return plug.localToWorld(V3(0.85, 0, R_P)); }, at: [640, 1130], from: tSplit + 0.05, to: T.drive - 0.15 });
    overlay.label({ text: 'Thread', anchor: () => V3(screwFat.position.x - 0.55, 0.15, 0.06), at: [200, 470], from: tThread + 0.05, to: T.wedge - 0.15 });
    overlay.label({ text: 'Two halves', color: C.hot, anchor: () => V3(-R_P * K * 0.55, R_P * K * 0.55 + endHalves[0].position.y, 0.02), at: [260, 430], from: tHalves + 0.05, to: T.press - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.35, 0.05, 0], width: 3.35, az: -24, el: 12 };
    const shots = [
      [0, OPEN],
      [T.part, { center: [0.4, 0.0, 0], width: 3.2, az: -16, el: 12 }, 'inOut'],
      [tPlug + 0.2, { center: [0.65, 0.0, 0], width: 2.6, az: -8, el: 10 }, 'inOut'],
      ...whipOut(tOwn, { center: [0.65, 0.0, 0], width: 2.55, az: -6, el: 10 }, 40),
      ...whipIn(tOwn, { center: [0.15, 0.0, 0], width: 3.0, az: 18, el: 14 }, -45),
      [tOut + 0.3, { center: [0.2, 0.0, 0], width: 2.95, az: 12, el: 15 }, 'inOut'],
      [tSplit + 0.1, { center: [0.65, 0.0, 0], width: 2.4, az: 8, el: 24 }, 'inOut'],
      [tThinner + 0.1, { center: [0.3, 0.0, 0], width: 2.45, az: -4, el: 12 }, 'inOut'],
      ...whipOut(T.drive, { center: [0.28, 0.0, 0], width: 2.45, az: -6, el: 12 }, -40),
      ...whipIn(T.drive, { center: [0.2, 0.0, 0], width: 2.3, az: -26, el: 8 }, 45),
      [tThread + 0.2, { center: [0.35, 0.0, 0], width: 2.1, az: -18, el: 10 }, 'inOut'],
      [T.wedge - 0.25, { center: [0.45, 0.0, 0], width: 2.0, az: -12, el: 10 }, 'inOut'],
      ...whipOut(T.wedge, { center: [0.45, 0.0, 0], width: 2.0, az: -10, el: 10 }, 40),
      ...whipIn(T.wedge, { center: [0, 0, 0], width: 3.4, az: -16, el: 10 }, -45),
      [tApart, { center: [0, 0, 0], width: 3.1, az: -6, el: 6 }, 'inOut'],
      [tPress + 0.2, { center: [0, 0.0, 0], width: 2.95, az: 4, el: 4 }, 'inOut'],
      [T.payoff - 0.2, { center: [0, 0.0, 0], width: 2.85, az: 10, el: 8 }, 'inOut'],
      ...whipOut(T.payoff, { center: [0, 0.0, 0], width: 2.85, az: 12, el: 8 }, 40),
      ...whipIn(T.payoff, { center: [-0.05, 0.25, 0], width: 3.6, az: -30, el: 14 }, -45),
      [T.twist - 0.22, { center: [0.0, 0.25, 0], width: 3.45, az: -22, el: 14 }, 'inOut'],
      ...whipOut(T.twist, { center: [0.0, 0.25, 0], width: 3.45, az: -20, el: 14 }, -40),
      ...whipIn(T.twist, { center: [0.45, 0.0, 0], width: 2.7, az: 14, el: 12 }, 45),
      [tNeverS, { center: [0.55, 0.0, 0], width: 2.4, az: 8, el: 12 }, 'inOut'],
      [tPulls, { center: [0.1, 0.1, 0], width: 3.4, az: 4, el: 12 }, 'inOut'],
      [T.loop - 0.2, { center: [0.0, 0.1, 0], width: 3.5, az: 0, el: 12 }, 'linear'],
      ...whipOut(T.loop, { center: [0.0, 0.1, 0], width: 3.5, az: -2, el: 12 }, 40),
      ...whipIn(T.loop, { center: [0.4, 0.05, 0], width: 3.3, az: -38, el: 12 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t), st = stateAt(t);
      wallSet.visible = set === 'wall'; endSet.visible = set === 'end';
      stage.floor.position.y = set === 'wall' ? -1.4 : -1.6;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tJammed + 0.2, 0.03, 0.35) + shake(t, tHolds + 0.3, 0.025, 0.3) + shake(t, tPulls + 0.6, 0.03, 0.35);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      const ss = screwState(t);
      if (set === 'wall') {
        stage.aimKey([0.2, 0, 0], 2.6, [3.0, 7.5, 6.5]);
        // the glass move
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut') : 0;
        setOpacity(M.wallFront, solid);
        wallFront.visible = solid > 0.01;
        // plug position: slides out and back (bare, "slides right out"); pulled out with the thin screw
        const slide = st === 'bare' ? 0.85 * (ramp(t, tSlides + 0.05, tOut + 0.25, 'inOut') - ramp(t, T.split - 0.1, T.split + 0.45, 'inOut')) : 0;
        const pull = st === 'thin' ? 0.95 * ramp(t, tPulls + 0.05, tPulls + 0.75, 'inQuad') : 0;
        const tilt = st === 'thin' ? -0.16 * ramp(t, tPulls + 0.35, tPulls + 0.95, 'inOut') : 0;
        plug.position.x = -slide - pull;
        // the halves spread where the screw has passed
        for (const h of halves) {
          const a = h.m.geometry.attributes.position; const arr = a.array, b = h.base;
          for (let i = 0; i < arr.length; i += 3) { arr[i + 1] = b[i + 1] + h.sign * spreadAt(b[i], ss); }
          a.needsUpdate = true;
        }
        // screws
        screwFat.visible = ss.kind === 'fat'; screwThin.visible = ss.kind === 'thin';
        const scr = ss.kind === 'thin' ? screwThin : screwFat;
        scr.position.set(ss.tip - pull, 0, 0);
        scr.rotation.x = ss.tip > X0 ? (2 * Math.PI * (ss.tip - X0)) / PITCH : 0;
        // fixture: there in the full and thin states, rides with the pull-out
        fixture.visible = st !== 'bare';
        fixture.position.set(-pull, 0, 0);
        fixture.rotation.z = tilt; scr.rotation.z = 0;
        if (st === 'thin') { plug.rotation.z = tilt * 0.6; scr.rotation.z = 0; } else plug.rotation.z = 0;
        const bookDrop = st === 'full' && t >= T.payoff && t < T.twist ? 1 - ramp(t, tHolds - 0.35, tHolds + 0.15, 'inQuad') : 0;
        books.visible = (st === 'full' && t >= tHolds - 0.35 && t < T.twist) || st === 'thin';
        books.position.y = 1.1 * bookDrop;
        // plug glow ("wall plug"), thread glow ("thread")
        M.plug.emissiveIntensity = 0.35 * (t < T.split ? window01(t, tPlug, tOwn + 0.6, 0.2, 0.4) : 0);
        M.thread.emissiveIntensity = 0.9 * (t >= T.drive && t < T.wedge ? window01(t, tThread, T.wedge, 0.15, 0.3) : 0) + 0.6 * (t < T.split ? pulse(t, tTouch + 0.2, 0.6) : 0);
        // grip lines: yellow on "wall" (hook), green on "squeeze/holds" (payoff)
        let gOp = 0, gC = YEL;
        if (t < T.part) gOp = pulse(t, tWallH + 0.15, 0.9);
        else if (st === 'full' && t >= T.payoff && t < T.twist) { gOp = window01(t, tSqueeze - 0.05, T.twist - 0.05, 0.2, 0.2); gC = GREEN; }
        gripMat.color.copy(gC); gripMat.opacity = gOp; gripLines.forEach((m) => { m.visible = gOp > 0.01; m.position.x = 0.1 + (L_P - 0.12) / 2 - pull; });
        // red gap markers (thin screw: the plug never spreads)
        const gap = st === 'thin' ? window01(t, tNeverS + 0.1, tPulls + 0.35, 0.15, 0.25) : 0;
        gapMat.color.copy(RED); gapMat.opacity = gap; gapCore.color.copy(WHITE); gapCore.opacity = gap;
        gapBars.forEach((g, i) => { g.visible = gap > 0.01; g.scale.setScalar(0.6 + 0.4 * ramp(t, tNeverS + 0.1 + 0.08 * i, tNeverS + 0.3 + 0.08 * i, 'outBack')); });
        // split line and the screw's width vs the hole (split line)
        const sp = t >= T.split && t < T.drive ? window01(t, tSplit, T.drive - 0.1, 0.15, 0.25) : 0;
        splitMat.color.copy(YEL); splitMat.opacity = sp * (0.7 + 0.3 * pulse(t, tSplit + 0.2, 0.6)); splitLine.visible = sp > 0.01;
        const wv = t >= T.split && t < T.drive ? window01(t, tThinner, T.drive - 0.05, 0.15, 0.2) : 0;
        boreMat.color.copy(YEL); boreMat.opacity = wv; boreLines.forEach((m) => { m.visible = wv > 0.01; });
        widthMat.color.copy(glowCol(C.stop, 1.8)); widthMat.opacity = t >= T.split && t < T.drive ? window01(t, tScrewS + 0.15, T.drive - 0.05, 0.15, 0.2) : 0;
        widthLines.forEach((m) => { m.visible = widthMat.opacity > 0.01; });
      } else {
        stage.aimKey([0, 0, 0], 2.2, [2.5, 6.5, 7.5]);
        // the section is at x = XS: the screw's section grows as its tip passes, the halves follow
        const grow = sstep(XS - 0.02, XS + TIPLEN, ss.tip);
        screwSec.visible = grow > 0.01; screwSec.scale.set(Math.max(0.01, grow), Math.max(0.01, grow), 1);
        screwSec.rotation.z = 0.0;
        const spr = spreadAt(XS, ss) * K;
        endHalves[0].position.y = spr; endHalves[1].position.y = -spr;
        const lit = window01(t, tHalves - 0.05, T.press + 0.3, 0.15, 0.3);
        endHalves.forEach((m) => { m.material[1].emissiveIntensity = 0.3 * lit; });
        endSplitMat.color.copy(YEL); endSplitMat.opacity = window01(t, tEvery - 0.05, tHalves + 0.6, 0.15, 0.3); endSplit.forEach((m) => { m.visible = endSplitMat.opacity > 0.01; });
        // contact arcs and push arrows ("press", "against the wall"), a jolt on "jammed"
        const cOn = t >= T.press ? ramp(t, tPress, tPress + 0.25) : 0;
        contactMat.color.copy(YEL).lerp(WHITE, 0.4 * pulse(t, tJammed + 0.15, 0.5)); contactMat.opacity = cOn * (0.75 + 0.25 * pulse(t, tAgainst + 0.2, 0.6));
        arcs.forEach((m) => { m.visible = cOn > 0.01; });
        arrowMat.color.copy(YEL); arrowMat.opacity = t >= T.press ? window01(t, tPress, T.payoff, 0.15, 0.2) : 0;
        pushArrows.forEach((ar, i) => {
          const a = ar.userData.a, sgn = Math.sin(a) > 0 ? 1 : -1;
          const beat = pulse(t, tPress + 0.1 + 0.06 * i, 0.5) + pulse(t, tJammed + 0.15, 0.5);
          const r0 = R_P * K * 0.62, r1 = R_P * K * 0.62 + 0.32 + 0.08 * beat;
          const cx = Math.cos(a), cy = Math.sin(a), oy = sgn * spr;
          ar.setFromTo([cx * r0, cy * r0 + oy, 0.03], [cx * r1, cy * r1 + oy, 0.03], arrowMat.opacity > 0.01 ? 1 : 0);
        });
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    // one tick per screw turn while the screw is being driven (found from the same function that moves it)
    const turnTicks = (t0, t1, gain = -16) => {
      let last = null;
      for (let t = t0; t < t1; t += 1 / 120) {
        const ss = screwState(t); if (ss.kind === 'none') continue;
        const n = Math.floor((ss.tip - X0) / PITCH);
        if (last !== null && n > last && ss.tip > X0) SND(t, 'tick', gain, { pitch: 0.9 + 0.05 * (n % 6) });
        last = n;
      }
    };
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'turn', -15, { dur: 1.2 });
    SND(tNever + 0.15, 'tick', -14, { pitch: 1.2 });
    SND(tWallH + 0.25, 'pop', -14, { pitch: 0.9 });
    SND(tTouch + 0.2, 'tick', -14, { pitch: 1.3 });
    SND(tPlug + 0.2, 'pop', -12, { pitch: 1.05 });
    cutWhoosh(tOwn);
    SND(tSlides + 0.05, 'slide', -13, { dur: 0.55 });
    SND(tOut + 0.25, 'click', -14, { pitch: 0.9 });
    SND(T.split - 0.05, 'slide', -15, { dur: 0.5 });
    SND(T.split + 0.45, 'thunk', -15, { pitch: 1.2 });
    SND(tSplit + 0.1, 'pop', -12, { pitch: 1.1 });
    SND(tScrewS - 0.5, 'slide', -15, { dur: 0.55 });
    SND(tThinner + 0.1, 'tick', -13, { pitch: 1.3 });
    cutWhoosh(T.drive);
    SND(tDrive + 0.1, 'turn', -14, { dur: 1.2 });
    SND(tThread + 0.1, 'pop', -12, { pitch: 1.2 });
    turnTicks(T.drive, T.wedge - 0.05, -15);
    cutWhoosh(T.wedge);
    SND(tEvery + 0.05, 'turn', -15, { dur: 1.6 });
    SND(tApart + 0.15, 'clunk', -12, { pitch: 1.0 });
    cutWhoosh(T.payoff - 0.0);
    SND(tPress + 0.15, 'pop', -12, { pitch: 1.1 });
    SND(tJammed + 0.2, 'thunk', -11, { pitch: 0.9 });
    SND(tHolds + 0.15, 'thunk', -12, { pitch: 0.8 });
    SND(tHolds + 0.4, 'ding', -12, { pitch: 1.2 });
    cutWhoosh(T.twist);
    SND(tThin + 0.15, 'tick', -13, { pitch: 1.5 });
    SND(tNeverS + 0.25, 'buzz', -14, { pitch: 1.0 });
    SND(tPulls + 0.05, 'slide', -12, { dur: 0.7 });
    SND(tPulls + 0.65, 'thunk', -11, { pitch: 0.7 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.1, 'turn', -15, { dur: 1.5 });
    turnTicks(T.loop + 0.05, T.end - 0.05, -17);
    SND(tTighten + 0.2, 'click', -15, { pitch: 1.0 });
    SND(T.end - 0.5, 'shimmer', -15);
    sounds.sort((a, b) => a.t - b.t);
    return { update, sounds };
  },
};
