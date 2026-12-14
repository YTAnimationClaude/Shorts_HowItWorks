// Episode 014 — the dry-barrel fire hydrant.
// Two sets, joined by whip-pans:
//   SET 1 (x = 0): a winter hydrant and the ground it stands in, cut in half (front half glass). Water main in from
//   the left, an elbow (the shoe), the long iron barrel up to the red hydrant top. The main valve (orange) sits at
//   the bottom of the barrel, under a bronze seat ring, well below the frost line; a long rod runs from the
//   operating nut on top down to it. Two drain holes through the seat ring lead out into a gravel pocket. Two
//   rubber drain pads ride on the rod: open the valve and they slide over the holes, shut it and they uncover them.
//   SET 2 (x = X2): a warm-climate (wet-barrel) hydrant, shallow, full of water to the top.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, setColorMix, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, open: cue('open') - 0.08, rise: cue('rise') - 0.08,
      shut: cue('shut') - 0.08, drain: cue('drain') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tFull = cue('hook:full') - 0.05;
    const tWater = cue('hook:water');
    const tValve = cue('part:valve') - 0.08;
    const tBuried = cue('part:buried') - 0.05;
    const tGround = cue('part:ground') - 0.05;
    const tNever = cue('part:never') - 0.05;
    const tLeft = cue('problem:left') - 0.1;
    const tUp = cue('problem:up');
    const tFreeze = cue('problem:freeze') - 0.05;
    const tCrack = cue('problem:crack');
    const tTurn = cue('open:turn') - 0.05;
    const tTop = cue('open:top');
    const tRod = cue('open:rod') - 0.08;
    const tPushes = cue('open:pushes') - 0.05;
    const tOpen = cue('open:open');
    const tRushes = cue('rise:rushes') - 0.05;
    const tEmpty = cue('rise:empty');
    const tBlasts = cue('rise:blasts') - 0.05;
    const tShut = cue('shut:shut') - 0.05;
    const tUncovers = cue('shut:uncovers');
    const tHole = cue('shut:drain') - 0.08;
    const tLeftover = cue('drain:leftover');
    const tSoil = cue('drain:soil') - 0.05;
    const tPlug = cue('drain:plug');
    const tNothing = cue('payoff:nothing') - 0.05;
    const tFreeze2 = cue('payoff:freeze');
    const tWarm = cue('twist:warm') - 0.05;
    const tStay = cue('twist:stay') - 0.05;
    const tMany = cue('twist:many') - 0.05;
    const tYear = cue('twist:year');
    const tWinter = cue('loop:winter');

    // ------------------------------------------------------------------ dimensions (scene units)
    const R = 0.14, r = 0.11;                  // barrel and main: outer / bore radius
    const YG = 0.35;                           // ground level
    const YF = -0.42;                          // frost line: the ground above it freezes in winter
    const YM = -1.5, RE = 0.28, XL = -1.05;    // water main height, elbow radius, left edge of the ground
    const XR = 0.95, YB = -1.85;               // right edge and bottom of the ground block
    const YSB = -1.0, YST = -0.78, rs = 0.075; // seat ring: bottom, top, bore
    const YD = -0.95, hD = 0.015;              // drain holes: centre height, half height
    const DV = 0.11;                           // valve travel
    const PAD_A = 0.07, PAD_H = 0.08;          // drain pad: bottom above the hole when shut, height
    const YN = 0.72, ro = 0.075, rb = 0.055;   // hose nozzles: height, outer, bore
    const YTOP = 1.05;                         // top of the barrel (bonnet seat)
    const X2 = 4.4;                            // the warm-climate hydrant
    const YM2 = -0.62, RE2 = 0.24;
    const LMIN = YD - hD - 0.002;              // drained: water only below the drain holes
    const L0 = YD + 0.32;                      // the level at frame 0 (still draining)
    const LTOP = YTOP - 0.015, LSPILL = YN - rb + 0.004, LOPEN = YST + 0.06, LHYP = 0.56;

    // ------------------------------------------------------------------ pipe centre lines (lines + arcs)
    class PathCurve extends THREE.Curve {
      constructor(segs) {
        super(); this.segs = segs; let L = 0;
        for (const s of segs) { s.len = s.type === 'line' ? Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) : Math.abs(s.a1 - s.a0) * s.r; s.L0 = L; L += s.len; }
        this.L = L;
      }
      xy(u) {
        const d = clamp(u) * this.L;
        let s = this.segs[this.segs.length - 1];
        for (const q of this.segs) { if (d <= q.L0 + q.len) { s = q; break; } }
        const k = s.len > 0 ? clamp((d - s.L0) / s.len) : 0;
        if (s.type === 'line') return [lerp(s.a[0], s.b[0], k), lerp(s.a[1], s.b[1], k)];
        const a = lerp(s.a0, s.a1, k); return [s.c[0] + s.r * Math.cos(a), s.c[1] + s.r * Math.sin(a)];
      }
      getPoint(u, target = new THREE.Vector3()) { const [x, y] = this.xy(u); return target.set(x, y, 0); }
    }
    const makePipe = (x0, xl, ym, re, ytop) => {
      const segs = [
        { type: 'line', a: [xl, ym], b: [x0 - re, ym] },
        { type: 'arc', c: [x0 - re, ym + re], r: re, a0: -Math.PI / 2, a1: 0 },
        { type: 'line', a: [x0, ym + re], b: [x0, ytop] },
      ];
      const c = new PathCurve(segs);
      c.uY = (y) => (segs[2].L0 + (y - (ym + re))) / c.L;     // u at height y on the vertical barrel
      return c;
    };
    const pipe1 = makePipe(0, XL, YM, RE, YG + 0.03);
    const pipe2 = makePipe(X2, X2 - 0.8, YM2, RE2, YG + 0.03);
    const offsetPts = (pipe, u0, u1, d, n = 160) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const u = lerp(u0, u1, i / n);
        const [x, y] = pipe.xy(u); const [x2, y2] = pipe.xy(Math.min(1, u + 1e-4)); const [x1, y1] = pipe.xy(Math.max(0, u - 1e-4));
        let tx = x2 - x1, ty = y2 - y1; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        out.push(new THREE.Vector2(x - ty * d, y + tx * d));
      }
      return out;
    };
    const bandShape = (pipe, u0, u1, d0, d1) => { const a = offsetPts(pipe, u0, u1, d0), b = offsetPts(pipe, u0, u1, d1).reverse(); return new THREE.Shape([...a, ...b]); };
    const subCurve = (pipe, u0, u1) => { const c = new THREE.Curve(); c.getPoint = (u, tg = new THREE.Vector3()) => pipe.getPoint(lerp(u0, u1, u), tg); return c; };

    // ------------------------------------------------------------------ the story's state
    // valve: 0 shut, 1 open (the rod and valve travel DV down)
    const valve = (t) => {
      if (t < T.open || t >= T.drain + 1.0) return 0;
      if (t < T.rise) return ramp(t, tTurn + 0.1, tOpen + 0.2, 'inOut');
      if (t < T.shut) return 1;
      return 1 - ramp(t, tUncovers - 0.65, tUncovers + 0.45, 'inOut');
    };
    // the time the water level reaches the nozzles while rising
    const riseK = (t) => ramp(t, tRushes - 0.1, tEmpty + 0.45, 'inOut');
    let tN = tEmpty;
    for (let tt = tRushes - 0.1; tt < tEmpty + 0.5; tt += 0.005) { if (lerp(LOPEN, LTOP, riseK(tt)) >= YN - rb * 0.3) { tN = tt; break; } }
    const tShutDone = tUncovers + 0.45;
    // water level in the barrel (set 1)
    const level = (t) => {
      if (t < T.part) return lerp(L0, LMIN, ramp(t, 0, tFull + 0.2, 'outQuad'));
      if (t < T.problem) return LMIN;
      if (t < T.open) return lerp(LMIN, LHYP, ramp(t, tLeft, tUp + 0.35, 'inOut'));   // "would": what it would look like
      if (t < T.rise) return lerp(LMIN, LOPEN, ramp(t, tOpen - 0.05, tOpen + 0.5, 'outQuad'));
      if (t < T.shut) return lerp(LOPEN, LTOP, riseK(t));
      if (t < T.payoff) {
        const spill = lerp(LTOP, LSPILL, ramp(t, tUncovers - 0.6, tShutDone + 0.2, 'inOut'));
        return lerp(spill, LMIN, ramp(t, tUncovers + 0.05, tPlug + 0.35, 'inOut'));
      }
      if (t < T.loop) return LMIN;
      return lerp(L0 + 0.16, L0, ramp(t, T.loop, T.end, 'linear'));
    };
    // how hard the drain is running (0..1)
    const draining = (t) => {
      const L = level(t), wet = clamp((L - LMIN) / 0.05);
      if (t < T.part) return wet;
      if (t >= T.shut && t < T.payoff) return wet * ramp(t, tUncovers - 0.1, tUncovers + 0.2);
      if (t >= T.loop) return 1;
      return 0;
    };
    // the spray out of the open nozzle (0..1)
    const spraying = (t) => (t >= T.rise && t < T.drain + 0.5 ? ramp(t, tN, tN + 0.3) * clamp(valve(t) * 1.6) : 0);
    const ice = (t) => (t >= T.problem && t < T.open ? ramp(t, tFreeze, tFreeze + 0.45, 'inOut') : 0);

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const IRON = '#4d535e', IRON_CUT = '#878f9b';
    const BODY = '#a5262d', BODY_CUT = '#cf8a8d';
    const BRONZE = '#a88446', BRONZE_CUT = '#d2b98a';
    const SOIL = '#4a3a2f', SOIL_CUT = '#6f5a4a';
    const FROZEN = '#6f7784', FROZEN_CUT = '#9eaabb';
    const WARM = '#5a4532', WARM_CUT = '#86694f';
    const SNOW = '#d9e1ec', SNOW_CUT = '#eef2f7';
    const ds = (m) => { m.side = THREE.DoubleSide; return m; };
    const earth = (c, planes) => withClip(new THREE.MeshStandardMaterial({ color: col(c), metalness: 0, roughness: 0.95 }), planes);
    const M = {
      iron: ds(withClip(mat.metal(IRON, 0.5), clipBack)), ironFront: withClip(mat.metal(IRON, 0.5, { transparent: true }), clipFront),
      body: ds(withClip(mat.plastic(BODY, 0.5), clipBack)), bodyFront: withClip(mat.plastic(BODY, 0.5, { transparent: true }), clipFront),
      bronze: ds(withClip(mat.metal(BRONZE, 0.35), clipBack)), bronzeFront: withClip(mat.metal(BRONZE, 0.35, { transparent: true }), clipFront),
      soil: earth(SOIL, clipBack), soilFront: earth(SOIL, clipFront),
      frozen: earth(FROZEN, clipBack), frozenFront: earth(FROZEN, clipFront),
      warm: earth(WARM, clipBack), warmFront: earth(WARM, clipFront),
      snow: withClip(mat.plastic(SNOW, 0.8), clipBack), snowFront: withClip(mat.plastic(SNOW, 0.8, { transparent: true }), clipFront),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col('#353a44'), metalness: 0.2, roughness: 0.75, side: THREE.DoubleSide }), clipBack),
      glass: withClip(mat.ghost(C.ghost, 0.03, 0.4), clipFront),
      ironCut: mat.cut(IRON_CUT), bodyCut: mat.cut(BODY_CUT), bronzeCut: mat.cut(BRONZE_CUT), snowCut: mat.cut(SNOW_CUT),
      soilCut: withClip(mat.cut(SOIL_CUT), [new THREE.Plane(V3(0, -1, 0), YF)]),
      frozenCut: mat.cut(FROZEN_CUT), warmCut: mat.cut(WARM_CUT),
      hole: new THREE.MeshBasicMaterial({ color: col('#12151b') }),
    };
    const fronts = [M.ironFront, M.bodyFront, M.bronzeFront, M.soilFront, M.frozenFront, M.warmFront, M.snowFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const rig = new THREE.Group(); scene.add(rig);
    const triple = (parent, make, back, front) => { parent.add(make(back)); parent.add(make(front)); parent.add(noShadow(make(M.glass))); };
    // vertical solid of revolution, sectioned: back half with cut faces, front solid skin and glass
    const vLathe = (parent, profile, x, back, cutM, front, { caps = true } = {}) => {
      if (caps) { const g = P.latheCut(profile, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 80 }); g.position.x = x; parent.add(g); }
      const pts = profile.map(([rr, yy]) => new THREE.Vector2(rr, yy)); pts.push(pts[0].clone());
      const list = caps ? [front, M.glass] : [back, front, M.glass];
      for (const m of list) {
        const h = P.mesh(new THREE.LatheGeometry(pts, 80, m === back ? Math.PI / 2 : -Math.PI / 2, Math.PI), m); h.position.x = x;
        if (m === M.glass) noShadow(h); parent.add(h);
      }
    };
    const box = (x0, x1, y0, y1, z0, z1, m) => { const b = P.mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), m); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };

    // ================================================================== GROUND (sectioned block)
    const ground = (x0, x1, yb, layers, snow) => {
      for (const [y0, y1, back, front] of layers) triple(rig, (m) => box(x0, x1, y0, y1, -0.55, 0.55, m), back, front);
      if (snow) {
        triple(rig, (m) => box(x0, x1, YG, YG + 0.045, -0.55, 0.55, m), M.snow, M.snowFront);
      }
    };
    ground(XL, XR, YB, [[YB, YF, M.soil, M.soilFront], [YF, YG, M.frozen, M.frozenFront]], true);
    // set 1 cut faces: the earth with the pipe's outline left out
    {
      const uG = pipe1.uY(YG);
      const a = offsetPts(pipe1, 0, uG, R + 0.002);
      const A = new THREE.Shape([new THREE.Vector2(XL, YG), ...a]);
      const b = offsetPts(pipe1, 0, uG, -R - 0.002);
      const B = new THREE.Shape([...b, new THREE.Vector2(XR, YG), new THREE.Vector2(XR, YB), new THREE.Vector2(XL, YB)]);
      const f = P.mesh(new THREE.ShapeGeometry([A, B], 2), M.soilCut, { cast: false }); f.position.z = 0.001; rig.add(f);
      rig.add(P.cutFace([[XL, YF, -R - 0.002, YG], [R + 0.002, YF, XR, YG]], M.frozenCut, 0.001));
      rig.add(P.cutFace([[XL, YG, -0.24, YG + 0.045], [0.24, YG, XR, YG + 0.045]], M.snowCut, 0.0015));
    }
    // frost tint over the frozen layer (glows on "never freezes")
    const frostMat = mat.emissive('#bfe3ff', 1.0); frostMat.transparent = true; frostMat.opacity = 0; frostMat.depthWrite = false;
    for (const [x0, x1] of [[XL, -R - 0.002], [R + 0.002, XR]]) {
      const f = new THREE.Mesh(new THREE.PlaneGeometry(x1 - x0, YG - YF), frostMat); f.position.set((x0 + x1) / 2, (YF + YG) / 2, 0.003); f.renderOrder = 6; rig.add(f);
    }
    // gravel pocket round the valve (stones sit on the cut face)
    {
      const stoneMat = new THREE.MeshStandardMaterial({ color: col('#7f7b73'), metalness: 0, roughness: 0.8 });
      const stoneGeo = new THREE.IcosahedronGeometry(1, 1);
      const centre = []; for (let i = 0; i <= 300; i++) centre.push(pipe1.xy(i / 300));
      const inPipe = (x, y) => centre.some(([cx, cy]) => Math.hypot(cx - x, cy - y) < R + 0.035);
      let n = 0;
      for (let i = 0; i < 900 && n < 150; i++) {
        const x = (rand(i * 3 + 1) - 0.5) * 1.1, y = -1.0 + (rand(i * 5 + 2) - 0.5) * 0.66;
        if (((x / 0.55) ** 2 + ((y + 1.0) / 0.33) ** 2) > 1 || inPipe(x, y)) continue;
        const s = 0.018 + 0.016 * rand(i * 7 + 3);
        const m = new THREE.Mesh(stoneGeo, stoneMat); m.position.set(x, y, -0.004); m.scale.set(s * 1.2, s, s * 0.8);
        m.rotation.set(rand(i) * 3, rand(i + 9) * 3, 0); rig.add(m); n++;
      }
    }
    // the frost line: a dashed line across the cut face
    const frostLineMat = mat.glow();
    {
      const g = new THREE.Group(); rig.add(g);
      for (const [x0, x1] of [[XL + 0.04, -R - 0.03], [R + 0.03, XR - 0.04]]) {
        for (let x = x0; x + 0.05 <= x1; x += 0.085) { const d = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.014, 0.004), frostLineMat); d.position.set(x + 0.025, YF, 0.006); d.renderOrder = 13; g.add(d); }
      }
    }

    // ================================================================== PIPES (main, shoe, barrel)
    const buildPipe = (pipe, gaps = []) => {
      const segs = 360;
      triple(rig, (m) => P.mesh(new THREE.TubeGeometry(pipe, segs, R, 40, false), m), M.iron, M.ironFront);
      rig.add(P.mesh(new THREE.TubeGeometry(pipe, segs, r, 40, false), M.inner));
      // cut faces, with gaps (the drain holes)
      const cuts = [0]; gaps.forEach(([a, b]) => cuts.push(a, b)); cuts.push(1);
      for (let i = 0; i < cuts.length; i += 2) {
        for (const s of [1, -1]) { const mm = P.mesh(new THREE.ShapeGeometry(bandShape(pipe, cuts[i], cuts[i + 1], s * r, s * R), 1), M.ironCut, { cast: false }); mm.position.z = 0.001; rig.add(mm); }
      }
    };
    buildPipe(pipe1, [[pipe1.uY(YD - hD), pipe1.uY(YD + hD)]]);
    // the drain holes: dark slots through the wall
    rig.add(P.cutFace([[-R - 0.003, YD - hD, -rs, YD + hD], [rs, YD - hD, R + 0.003, YD + hD]], M.hole, -0.002));
    // seat ring (bronze), split at the drain holes
    vLathe(rig, [[rs, YSB], [r - 0.002, YSB], [r - 0.002, YD - hD], [rs, YD - hD]], 0, M.bronze, M.bronzeCut, M.bronzeFront);
    vLathe(rig, [[rs, YD + hD], [r - 0.002, YD + hD], [r - 0.002, YST], [rs + 0.01, YST], [rs, YST - 0.01]], 0, M.bronze, M.bronzeCut, M.bronzeFront);

    // ================================================================== HYDRANT TOP (above ground)
    const nutMats = [];
    const buildTop = (x0, openRight) => {
      // barrel casting, split at the nozzles
      vLathe(rig, [[r, YG - 0.01], [0.25, YG - 0.01], [0.25, YG + 0.05], [0.18, YG + 0.08], [0.17, YN - ro - 0.01], [r, YN - ro - 0.01]], x0, M.body, M.bodyCut, M.bodyFront);
      vLathe(rig, [[r, YN - ro - 0.01], [0.17, YN - ro - 0.01], [0.17, YN + ro + 0.01], [r, YN + ro + 0.01]], x0, M.body, M.bodyCut, M.bodyFront, { caps: false });
      vLathe(rig, [[r, YN + ro + 0.01], [0.17, YN + ro + 0.01], [0.165, YTOP - 0.04], [0.21, YTOP - 0.04], [0.21, YTOP], [r, YTOP]], x0, M.body, M.bodyCut, M.bodyFront);
      // the bonnet (dome) with the rod's hole
      vLathe(rig, [[0.03, YTOP], [0.21, YTOP], [0.21, YTOP + 0.035], [0.18, YTOP + 0.08], [0.12, YTOP + 0.13], [0.06, YTOP + 0.155], [0.03, YTOP + 0.155]], x0, M.body, M.bodyCut, M.bodyFront);
      // hose nozzles (along x, cut lengthwise)
      for (const s of [1, -1]) {
        const xa = x0 + s * 0.16, xb = x0 + s * 0.4, lo = Math.min(xa, xb), hi = Math.max(xa, xb);
        triple(rig, (m) => { const c = P.axisCylinder(ro, lo, hi, m, { open: true }); c.position.y = YN; return c; }, M.body, M.bodyFront);
        { const c = P.axisCylinder(rb, lo, hi, M.inner, { open: true }); c.position.y = YN; rig.add(c); }
        const xe0 = s > 0 ? hi - 0.035 : lo - 0.005, xe1 = s > 0 ? hi + 0.005 : lo + 0.035;
        triple(rig, (m) => { const c = P.axisCylinder(ro + 0.012, xe0, xe1, m, { open: true }); c.position.y = YN; return c; }, M.body, M.bodyFront);
        rig.add(P.cutFace([[lo, YN + rb, hi, YN + ro], [lo, YN - ro, hi, YN - rb], [xe0, YN + ro, xe1, YN + ro + 0.012], [xe0, YN - ro - 0.012, xe1, YN - ro]], M.bodyCut, 0.001));
        const capped = s < 0 || !openRight;
        if (capped) {
          const c0 = s > 0 ? hi : lo - 0.05, c1 = s > 0 ? hi + 0.05 : lo;
          triple(rig, (m) => { const c = P.axisCylinder(ro + 0.022, c0, c1, m); c.position.y = YN; return c; }, M.body, M.bodyFront);
          rig.add(P.cutFace([[c0, YN - ro - 0.022, c1, YN + ro + 0.022]], M.bodyCut, 0.001));
          const nm = mat.plastic(BODY, 0.5);
          const n = P.mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.04, 5), nm); n.rotation.z = Math.PI / 2; n.position.set(s > 0 ? c1 + 0.02 : c0 - 0.02, YN, 0); rig.add(n);
        }
      }
      // operating nut (pentagon) on top: a moving part, whole
      const nm = mat.plastic(BODY, 0.45); nm.emissive = col(C.accent); nm.emissiveIntensity = 0; nutMats.push(nm);
      const nut = P.mesh(new THREE.CylinderGeometry(0.06, 0.066, 0.09, 5), nm); nut.position.set(x0, YTOP + 0.2, 0); rig.add(nut);
      const collar = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 24), mat.metal(IRON, 0.4)); collar.position.set(x0, YTOP + 0.16, 0); rig.add(collar);
      return nut;
    };
    const nut1 = buildTop(0, true);

    // ================================================================== VALVE ASSEMBLY (moving, whole)
    const valveG = new THREE.Group(); rig.add(valveG);
    const valveMat = mat.plastic(C.hot, 0.55); valveMat.emissive = col(C.hot); valveMat.emissiveIntensity = 0.15;
    const disc = P.mesh(new THREE.CylinderGeometry(0.1, 0.098, 0.05, 48), valveMat); disc.position.y = YSB - 0.025; valveG.add(disc);
    const plate = P.mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.02, 48), mat.steel()); plate.position.y = YSB - 0.06; valveG.add(plate);
    const bnut = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 6), mat.steel()); bnut.position.y = YSB - 0.085; valveG.add(bnut);
    const rodLen = YTOP + 0.2 - YSB;
    const rodMat = mat.steel();
    const rod = P.mesh(new THREE.CylinderGeometry(0.02, 0.02, rodLen, 24), rodMat); rod.position.y = YSB + rodLen / 2; valveG.add(rod);
    const padMat = mat.rubber('#2a2e35');
    for (const s of [1, -1]) {
      const pad = P.mesh(new THREE.BoxGeometry(0.024, PAD_H, 0.07), padMat); pad.position.set(s * (rs - 0.013), YD + PAD_A + PAD_H / 2, 0); valveG.add(pad);
      const arm = P.mesh(new THREE.BoxGeometry(rs - 0.035, 0.014, 0.03), mat.steel()); arm.position.set(s * (0.02 + (rs - 0.035) / 2), YD + PAD_A + PAD_H / 2, 0); valveG.add(arm);
    }
    const rodMark = new THREE.Object3D(); rig.add(rodMark);

    // ================================================================== WATER (set 1)
    const liq = (planes) => { const m = withClip(mat.liquid(C.cold, 0.55), planes); m.side = THREE.DoubleSide; m.depthWrite = false; m.emissiveIntensity = 0.15; return m; };
    const planeL = new THREE.Plane(V3(0, -1, 0), 0);
    const wBody = liq([clipBack[0], planeL]), wCut = liq([planeL]);
    const mBody = liq(clipBack), mCut = liq([]);
    const waterMats = [wBody, wCut];
    const mainMats = [mBody, mCut];
    {
      // main + shoe, always full (up to the valve)
      const uV = pipe1.uY(YSB);
      const b = P.mesh(new THREE.TubeGeometry(subCurve(pipe1, 0, uV), 200, r - 0.004, 32, false), mBody, { cast: false }); b.renderOrder = 3; rig.add(b);
      const c = P.mesh(new THREE.ShapeGeometry(bandShape(pipe1, 0, uV, r - 0.002, -(r - 0.002)), 1), mCut, { cast: false }); c.position.z = 0.003; c.renderOrder = 4; rig.add(c);
      // seat bore and barrel, clipped at the level
      const cyl = (rr, y0, y1) => { const g = P.mesh(new THREE.CylinderGeometry(rr, rr, y1 - y0, 48, 1, false), wBody, { cast: false }); g.position.y = (y0 + y1) / 2; g.renderOrder = 3; rig.add(g); };
      cyl(rs - 0.003, YSB, YST); cyl(r - 0.004, YST, YTOP);
      for (const s of [1, -1]) {
        const lo = Math.min(s * 0.1, s * 0.4), hi = Math.max(s * 0.1, s * 0.4);
        const n = P.axisCylinder(rb - 0.004, lo, hi, wBody); n.position.y = YN; n.renderOrder = 3; rig.add(n);
      }
      const cf = P.cutFace([[-rs + 0.002, YSB, rs - 0.002, YST], [-r + 0.003, YST, r - 0.003, YTOP], [0.1, YN - rb + 0.003, 0.4, YN + rb - 0.003], [-0.4, YN - rb + 0.003, -0.1, YN + rb - 0.003]], wCut, 0.003);
      cf.renderOrder = 4; rig.add(cf);
    }
    const surfGeo = new THREE.CircleGeometry(1, 48, 0, Math.PI); surfGeo.rotateX(-Math.PI / 2);
    const surfMat = mat.emissive(C.cold, 1.25); surfMat.transparent = true; surfMat.opacity = 0.4; surfMat.depthWrite = false;
    const surf = new THREE.Mesh(surfGeo, surfMat); surf.renderOrder = 5; rig.add(surf);

    // ------------------------------------------------------------------ flows
    const stream = (curve, { count = 40, size = 0.022, color = C.cold, intensity = 2.0 } = {}) => {
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 12, 8), mat.emissive(color, intensity), count);
      inst.frustumCulled = false; inst.material.transparent = true; inst.material.depthTest = false;
      const d = new THREE.Object3D(), p = new THREE.Vector3();
      inst.update = (t, { speed = 0.4, lo = 0, hi = 1, phase = 0 } = {}) => {
        let any = false;
        for (let i = 0; i < count; i++) {
          const u = (((i / count + t * speed + phase) % 1) + 1) % 1;
          curve.getPointAt(u, p); d.position.copy(p);
          const edge = Math.min(u / 0.04, (1 - u) / 0.04, 1);
          const on = u >= lo && u <= hi;
          d.scale.setScalar(on ? Math.max(0.0001, edge) : 0.0001); if (on) any = true;
          d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
        }
        inst.instanceMatrix.needsUpdate = true; inst.visible = any;
      };
      return inst;
    };
    // up the barrel and out of the right nozzle
    const upPath = (s) => {
      const pts = [];
      for (let i = 0; i <= 30; i++) {
        const u = i / 30 * pipe1.uY(YSB - 0.2);
        const [x, y] = pipe1.xy(u); const [x2, y2] = pipe1.xy(u + 1e-4);
        let tx = x2 - x, ty = y2 - y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        pts.push(V3(x - ty * 0.04 * s, y + tx * 0.04 * s, 0.03));
      }
      pts.push(V3(s * 0.104, YSB - DV - 0.03, 0.03), V3(s * 0.09, YSB - 0.04, 0.03), V3(s * 0.05, YSB + 0.03, 0.03), V3(s * 0.05, YST + 0.05, 0.03),
        V3(s * 0.055, 0.0, 0.03), V3(s * 0.055, YN - 0.12, 0.03));
      if (s > 0) pts.push(V3(0.09, YN - 0.02, 0.03), V3(0.25, YN - 0.012, 0.03), V3(0.43, YN - 0.012, 0.03));
      else pts.push(V3(-0.04, YN + 0.03, 0.03), V3(0.1, YN + 0.015, 0.03), V3(0.25, YN + 0.012, 0.03), V3(0.43, YN + 0.012, 0.03));
      return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    };
    const upFlows = [1, -1].map((s) => { const f = stream(upPath(s), { count: 64 }); f.renderOrder = 9; rig.add(f); return f; });
    // the spray: arcs out of the nozzle onto the snow
    const sprays = [0, 1, 2].map((k) => {
      const pts = []; for (let i = 0; i <= 20; i++) { const tau = i / 20; pts.push(V3(0.42 + (0.75 + 0.12 * k) * tau, YN - 0.01 * k + 0.05 * tau - (0.4 + 0.05 * k) * tau * tau * 1.0, 0.03 + 0.02 * (k - 1))); }
      const f = stream(new THREE.CatmullRomCurve3(pts), { count: 26, size: 0.026 }); f.renderOrder = 9; rig.add(f); return f;
    });
    // the drain: through the holes, out into the gravel
    const drainPath = (s, k) => new THREE.CatmullRomCurve3([
      V3(s * 0.03, YD + 0.06, 0.03), V3(s * (rs - 0.01), YD + 0.004, 0.03), V3(s * (R + 0.02), YD, 0.03),
      V3(s * (R + 0.14), YD - 0.05 - 0.03 * k, 0.03), V3(s * (R + 0.26), YD - 0.16 - 0.04 * k, 0.03), V3(s * (R + 0.34 - 0.04 * k), YD - 0.3 - 0.02 * k, 0.03)], false, 'catmullrom', 0.3);
    const drains = [];
    for (const s of [1, -1]) for (const k of [0, 1]) { const f = stream(drainPath(s, k), { count: 18, size: 0.02 }); f.renderOrder = 9; rig.add(f); drains.push(f); }

    // ------------------------------------------------------------------ annotations
    const RED = col(C.stop).multiplyScalar(2.4), YELLOW = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.0), BLUE = col(C.cold).multiplyScalar(2.0);
    // the empty inside of the barrel: two lines up the inner walls
    const wallLine = (s) => new THREE.LineCurve3(V3(s * (r - 0.012), YST + 0.02, 0.012), V3(s * (r - 0.012), YTOP - 0.02, 0.012));
    const emptyMat = mat.glow();
    const emptyLines = [1, -1].map((s) => { const m = new THREE.Mesh(new THREE.TubeGeometry(wallLine(s), 60, 0.011, 10, false), emptyMat); m.renderOrder = 12; rig.add(m); return m; });
    const emptyIdx = emptyLines[0].geometry.index.count;
    // the rod lighting up, from the top down
    const rodGlowMat = mat.glow();
    const rodGlow = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V3(0, YTOP + 0.22, 0), V3(0, YSB + 0.01, 0)), 80, 0.026, 12, false), rodGlowMat); rodGlow.renderOrder = 12; rig.add(rodGlow);
    const rodGlowIdx = rodGlow.geometry.index.count;
    // cracks in the frozen barrel (red with a white core)
    const crackPts = (s) => { const pts = []; for (let i = 0; i <= 9; i++) pts.push(V3(s * ((r + R) / 2 + (i % 2 ? 0.014 : -0.014)), 0.22 - i * 0.045, 0.012)); return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.0); };
    const crackMat = mat.glow(), crackCore = mat.glow();
    const cracks = [];
    for (const s of [1, -1]) {
      const a = new THREE.Mesh(new THREE.TubeGeometry(crackPts(s), 90, 0.014, 8, false), crackMat); a.renderOrder = 13; rig.add(a);
      const b = new THREE.Mesh(new THREE.TubeGeometry(crackPts(s), 90, 0.0055, 8, false), crackCore); b.position.z = 0.006; b.renderOrder = 14; rig.add(b);
      cracks.push(a, b);
    }
    const crackIdx = cracks[0].geometry.index.count, crackCoreIdx = cracks[1].geometry.index.count;
    // drain holes: green rings when open
    const holeRings = [1, -1].map((s) => { const m = new THREE.Mesh(new THREE.RingGeometry(0.036, 0.05, 40), mat.glow()); m.position.set(s * (R + 0.005), YD, 0.02); m.renderOrder = 13; rig.add(m); return m; });

    // ================================================================== SET 2: the warm-climate hydrant
    ground(X2 - 0.8, X2 + 0.9, YM2 - 0.45, [[YM2 - 0.45, YG, M.warm, M.warmFront]], false);
    {
      const uG = pipe2.uY(YG);
      const a = offsetPts(pipe2, 0, uG, R + 0.002);
      const A = new THREE.Shape([new THREE.Vector2(X2 - 0.8, YG), ...a]);
      const b = offsetPts(pipe2, 0, uG, -R - 0.002);
      const B = new THREE.Shape([...b, new THREE.Vector2(X2 + 0.9, YG), new THREE.Vector2(X2 + 0.9, YM2 - 0.45), new THREE.Vector2(X2 - 0.8, YM2 - 0.45)]);
      const f = P.mesh(new THREE.ShapeGeometry([A, B], 2), M.warmCut, { cast: false }); f.position.z = 0.001; rig.add(f);
    }
    buildPipe(pipe2);
    const nut2 = buildTop(X2, false);
    const w2Body = liq(clipBack), w2Cut = liq([]);
    {
      const b = P.mesh(new THREE.TubeGeometry(pipe2, 200, r - 0.004, 32, false), w2Body, { cast: false }); b.renderOrder = 3; rig.add(b);
      const c = P.mesh(new THREE.ShapeGeometry(bandShape(pipe2, 0, 1, r - 0.002, -(r - 0.002)), 1), w2Cut, { cast: false }); c.position.z = 0.003; c.renderOrder = 4; rig.add(c);
      const g = P.mesh(new THREE.CylinderGeometry(r - 0.004, r - 0.004, YTOP - YG, 48), w2Body, { cast: false }); g.position.set(X2, (YG + YTOP) / 2, 0); g.renderOrder = 3; rig.add(g);
      for (const s of [1, -1]) {
        const lo = X2 + Math.min(s * 0.1, s * 0.4), hi = X2 + Math.max(s * 0.1, s * 0.4);
        const n = P.axisCylinder(rb - 0.004, lo, hi, w2Body); n.position.y = YN; n.renderOrder = 3; rig.add(n);
      }
      const cf = P.cutFace([[X2 - r + 0.003, YG, X2 + r - 0.003, LTOP], [X2 + 0.1, YN - rb + 0.003, X2 + 0.4, YN + rb - 0.003], [X2 - 0.4, YN - rb + 0.003, X2 - 0.1, YN + rb - 0.003]], w2Cut, 0.003);
      cf.renderOrder = 4; rig.add(cf);
    }
    const w2Mats = [w2Body, w2Cut];
    // the "full" line: up the inside of the warm hydrant
    const fullMat = mat.glow();
    const fullLines = [1, -1].map((s) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(V3(X2 + s * (r - 0.012), YM2 + RE2, 0.012), V3(X2 + s * (r - 0.012), LTOP, 0.012)), 60, 0.011, 10, false), fullMat); m.renderOrder = 12; rig.add(m); return m; });
    const fullIdx = fullLines[0].geometry.index.count;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHY THEY DON'T"], [['FREEZE', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: tWater + 0.35, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Valve', color: C.hot, anchor: () => V3(0.1, YSB - 0.03, 0.05), at: [800, 1100], from: tValve, to: T.problem - 0.15 });
    overlay.label({ text: 'Frost line', color: C.cold, anchor: () => V3(0.62, YF, 0.01), at: [790, 560], from: tNever, to: T.problem - 0.15 });
    overlay.label({ text: 'Rod', anchor: rodMark, at: [300, 760], from: tRod, to: T.rise - 0.15 });
    overlay.label({ text: 'Drain hole', color: C.go, anchor: () => V3(R + 0.04, YD, 0.02), at: [760, 1110], from: tHole, to: T.drain - 0.15 });

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [0.05, -0.25, 0], width: 3.75, az: -14, el: 8 };
    const VALVE_SHOT = { center: [0.02, -0.82, 0], width: 2.35, az: -10, el: 7 };
    const shots = [
      [0, OPEN_SHOT],
      [tFull, { center: [0.05, -0.22, 0], width: 3.7, az: -10, el: 8 }, 'outCubic'],
      ...whipOut(T.part, { center: [0.05, -0.22, 0], width: 3.7, az: -9, el: 8 }, 40),
      ...whipIn(T.part, { center: [0.02, -0.95, 0], width: 1.9, az: -18, el: 7 }, -45),
      [tBuried + 0.1, { center: [0.02, -0.9, 0], width: 2.0, az: -12, el: 7 }, 'inOut'],
      [tGround, VALVE_SHOT, 'inOut'],
      [T.problem - 0.2, { ...VALVE_SHOT, center: [0.02, -0.7, 0], width: 2.6, az: -8 }, 'inOut'],
      ...whipOut(T.problem, { ...VALVE_SHOT, center: [0.02, -0.7, 0], width: 2.6, az: -7 }, 40),
      ...whipIn(T.problem, { center: [0.05, 0.25, 0], width: 2.5, az: -16, el: 9 }, -45),
      [tFreeze, { center: [0.03, 0.2, 0], width: 2.35, az: -10, el: 8 }, 'inOut'],
      [T.open - 0.2, { center: [0.02, 0.15, 0], width: 2.2, az: -7, el: 8 }, 'linear'],
      ...whipOut(T.open, { center: [0.02, 0.15, 0], width: 2.2, az: -6, el: 8 }, 40),
      ...whipIn(T.open, { center: [0.02, 0.95, 0], width: 1.55, az: -18, el: 12 }, -45),
      [tTop + 0.1, { center: [0.02, 0.92, 0], width: 1.55, az: -12, el: 11 }, 'inOut'],
      [tRod + 0.05, { center: [0.02, 0.6, 0], width: 1.75, az: -10, el: 9 }, 'inOut'],
      [tOpen - 0.1, { center: [0.02, -0.88, 0], width: 1.6, az: -9, el: 7 }, 'inOut'],
      [T.rise - 0.2, { center: [0.02, -0.86, 0], width: 1.65, az: -7, el: 7 }, 'linear'],
      ...whipOut(T.rise, { center: [0.02, -0.86, 0], width: 1.65, az: -6, el: 7 }, 40),
      ...whipIn(T.rise, { center: [0.22, -0.3, 0], width: 3.6, az: -16, el: 8 }, -45),
      [tBlasts, { center: [0.3, -0.15, 0], width: 3.55, az: -11, el: 8 }, 'inOut'],
      [T.shut - 0.2, { center: [0.3, -0.1, 0], width: 3.45, az: -8, el: 8 }, 'linear'],
      ...whipOut(T.shut, { center: [0.3, -0.1, 0], width: 3.45, az: -7, el: 8 }, 40),
      ...whipIn(T.shut, { center: [0.04, -0.9, 0], width: 1.3, az: -18, el: 7 }, -45),
      [tUncovers, { center: [0.05, -0.92, 0], width: 1.22, az: -11, el: 7 }, 'inOut'],
      [T.drain - 0.2, { center: [0.06, -0.92, 0], width: 1.25, az: -8, el: 7 }, 'linear'],
      [tSoil, { center: [0.08, -0.55, 0], width: 2.6, az: -10, el: 8 }, 'inOut'],
      [T.payoff - 0.2, { center: [0.06, -0.4, 0], width: 3.0, az: -8, el: 8 }, 'inOut'],
      ...whipOut(T.payoff, { center: [0.06, -0.4, 0], width: 3.0, az: -7, el: 8 }, 40),
      ...whipIn(T.payoff, { center: [0.04, -0.2, 0], width: 3.5, az: -16, el: 9 }, -45),
      [T.twist - 0.2, { center: [0.04, -0.22, 0], width: 3.4, az: -9, el: 8 }, 'outCubic'],
      ...whipOut(T.twist, { center: [0.04, -0.22, 0], width: 3.4, az: -8, el: 8 }, 40),
      ...whipIn(T.twist, { center: [X2 + 0.05, 0.12, 0], width: 2.9, az: -16, el: 8 }, -45),
      [tMany, { center: [X2 + 0.05, 0.05, 0], width: 2.8, az: -12, el: 8 }, 'inOut'],
      [tStay, { center: [X2 + 0.03, 0.2, 0], width: 2.45, az: -9, el: 8 }, 'inOut'],
      [T.loop - 0.2, { center: [X2 + 0.05, 0.15, 0], width: 2.65, az: -7, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [X2 + 0.05, 0.15, 0], width: 2.65, az: -6, el: 8 }, 40, 0.16),
      ...whipIn(T.loop, { center: [0.05, -0.22, 0], width: 3.6, az: -10, el: 8 }, -45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const ICE = col('#9fc6ff');
    function update(t) {
      stage.floor.position.y = YB - 0.1;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tCrack + 0.15, 0.035) + shake(t, tOpen + 0.15, 0.015, 0.3) + shake(t, tUncovers + 0.4, 0.015, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

      // valve, rod, nut
      const v = valve(t);
      valveG.position.y = -DV * v;
      nut1.rotation.y = -v * Math.PI * 2.4;
      rodMark.position.set(0.02, clamp(s.center[1] + 0.1, YSB + 0.1, YTOP - 0.1), 0.02);
      nutMats[0].emissiveIntensity = 0.55 * window01(t, tTurn, tRod, 0.15, 0.3);
      valveMat.emissiveIntensity = 0.15 + 0.5 * pulse(t, tValve + 0.15, 0.5) + 0.4 * pulse(t, tOpen + 0.1, 0.4);

      // the water level
      const L = level(t);
      planeL.constant = L;
      surf.visible = L > YSB + 0.004;
      const rr = (L < YST ? rs - 0.003 : r - 0.004);
      surf.position.set(0, L, 0); surf.scale.set(rr, 1, rr);
      const ic = ice(t);
      const hyp = (t >= T.problem && t < T.open) ? 1 : 0;
      const wg = 0.15 + 0.45 * pulse(t, tRushes + 0.3, 0.6) + 0.35 * window01(t, tStay, T.loop - 0.1, 0.2, 0.3);
      waterMats.forEach((m) => {
        setColorMix(m, C.cold, '#d3e6f7', ic); m.emissive.copy(col(C.cold).lerp(ICE, ic));
        m.emissiveIntensity = lerp(wg, 0.08, ic); m.opacity = (hyp ? 0.5 : 0.55) + 0.22 * ic;
      });
      surfMat.color.copy(col(C.cold).lerp(ICE, ic)).multiplyScalar(lerp(1.25, 0.75, ic));
      mainMats.forEach((m) => { m.emissiveIntensity = 0.15 + 0.6 * pulse(t, tWater + 0.1, 0.6) + 0.35 * pulse(t, tOpen + 0.05, 0.5); });

      // flows
      const vo = clamp(v * 2);
      const flowOn = t >= T.open && t < T.drain + 0.5 && vo > 0.01;
      const k = t < T.rise ? 0 : ramp(t, tN, tN + 0.35, 'linear');
      const hiU = t < T.rise ? 0.33 * ramp(t, tOpen - 0.1, tOpen + 0.45, 'linear') : lerp(0.33 + 0.55 * clamp((L - LOPEN) / (YN - LOPEN)), 1, k);
      upFlows.forEach((f, i) => { f.update(t, { speed: 0.55, lo: 0, hi: flowOn ? hiU : 0, phase: i * 0.5 / 64 }); f.material.opacity = vo; if (!flowOn) f.visible = false; });
      const sp = spraying(t);
      sprays.forEach((f, i) => { f.update(t, { speed: 0.9, lo: 0, hi: sp > 0.01 ? clamp(sp * 1.5) : 0, phase: i * 0.31 }); f.material.opacity = sp; if (sp < 0.01) f.visible = false; });
      const dr = draining(t);
      drains.forEach((f, i) => { f.update(t, { speed: 0.5, lo: 0, hi: dr > 0.01 ? 1 : 0, phase: i * 0.23 }); f.material.opacity = dr; if (dr < 0.01) f.visible = false; });

      // the empty barrel (hook: yellow; payoff: green)
      const eh = t < T.part ? ramp(t, tFull - 0.1, tFull + 0.1) * (1 - ramp(t, T.part - 0.35, T.part - 0.05)) : 0;
      const ep = (t >= T.payoff && t < T.twist) ? ramp(t, tNothing, tNothing + 0.15) * (1 - ramp(t, T.twist - 0.3, T.twist)) : 0;
      const eo = Math.max(eh, ep);
      const edraw = eh > 0 ? ramp(t, tFull - 0.1, tFull + 0.55, 'inOut') : ramp(t, tNothing - 0.05, tNothing + 0.45, 'inOut');
      emptyLines.forEach((m) => { m.visible = eo > 0.01; m.geometry.setDrawRange(0, Math.max(3, Math.floor(emptyIdx * Math.max(0.04, edraw) / 3) * 3)); });
      emptyMat.color.copy(ep > 0 ? GREEN : YELLOW).multiplyScalar(1 + 0.5 * pulse(t, (ep > 0 ? tFreeze2 : tWater) + 0.1, 0.4)); emptyMat.opacity = 0.9 * eo;

      // frost: the frozen ground glows on "never freezes", and again on the payoff
      const fr = 0.04 + 0.2 * window01(t, tNever, T.problem - 0.1, 0.25, 0.3) + 0.14 * window01(t, tFreeze, T.open - 0.1, 0.25, 0.2) + 0.14 * window01(t, tFreeze2 - 0.1, T.twist - 0.1, 0.2, 0.2);
      frostMat.opacity = t >= T.twist && t < T.loop ? 0 : fr;
      const fl = (t >= T.part && t < T.problem) ? ramp(t, tNever - 0.1, tNever + 0.15) * (1 - ramp(t, T.problem - 0.3, T.problem)) : 0;
      frostLineMat.color.copy(BLUE).multiplyScalar(1 + 0.4 * pulse(t, tNever + 0.15, 0.4)); frostLineMat.opacity = 0.25 + 0.7 * fl;

      // the rod lights up from the top down
      const rg = (t >= T.open && t < T.rise) ? ramp(t, tRod - 0.05, tRod + 0.1) * (1 - ramp(t, T.rise - 0.35, T.rise - 0.05)) : 0;
      rodGlow.visible = rg > 0.01; rodGlow.position.y = -DV * v;
      rodGlow.geometry.setDrawRange(0, Math.max(3, Math.floor(rodGlowIdx * Math.max(0.04, ramp(t, tRod - 0.05, tPushes + 0.35, 'inOut')) / 3) * 3));
      rodGlowMat.color.copy(YELLOW).multiplyScalar(0.8); rodGlowMat.opacity = 0.55 * rg;

      // cracks
      const ck = (t >= T.problem && t < T.open) ? ramp(t, tCrack, tCrack + 0.12) * (1 - ramp(t, T.open - 0.3, T.open)) : 0;
      const cd = ramp(t, tCrack - 0.05, tCrack + 0.3, 'outQuad');
      cracks.forEach((m, i) => { m.visible = ck > 0.01; m.geometry.setDrawRange(0, Math.max(3, Math.floor((i % 2 ? crackCoreIdx : crackIdx) * Math.max(0.04, cd) / 3) * 3)); });
      crackMat.color.copy(RED).multiplyScalar(1 + 0.5 * pulse(t, tCrack + 0.15, 0.4)); crackMat.opacity = 0.95 * ck;
      crackCore.color.setScalar(1.6); crackCore.opacity = 0.9 * ck;

      // drain holes: green rings once they are uncovered
      const padBottom = YD + PAD_A - DV * v;
      const uncovered = padBottom >= YD + hD;
      const hr = (t >= T.shut && t < T.payoff) ? (uncovered ? ramp(t, tUncovers - 0.1, tUncovers + 0.1) : 0) * (1 - ramp(t, T.payoff - 0.3, T.payoff)) : 0;
      holeRings.forEach((m) => { m.visible = hr > 0.01; m.material.color.copy(GREEN).multiplyScalar(1 + 0.5 * pulse(t, tHole + 0.1, 0.4)); m.material.opacity = 0.95 * hr; });

      // set 2: full of water
      const f2 = (t >= T.twist && t < T.loop) ? ramp(t, tStay, tStay + 0.12) * (1 - ramp(t, T.loop - 0.3, T.loop)) : 0;
      fullLines.forEach((m) => { m.visible = f2 > 0.01; m.geometry.setDrawRange(0, Math.max(3, Math.floor(fullIdx * Math.max(0.04, ramp(t, tStay - 0.05, tStay + 0.5, 'inOut')) / 3) * 3)); });
      fullMat.color.copy(BLUE).multiplyScalar(1 + 0.5 * pulse(t, tYear + 0.1, 0.4)); fullMat.opacity = 0.9 * f2;
      w2Mats.forEach((m) => { m.emissiveIntensity = 0.15 + 0.5 * window01(t, tStay, T.loop - 0.1, 0.2, 0.3) + 0.45 * pulse(t, tMany + 0.1, 0.5); });
      nut2.rotation.y = 0;

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'slide', -19, { dur: tFull + 0.2 });                      // the last of the water draining
    SND(tFull + 0.05, 'tick', -12, { pitch: 1.1 });
    SND(cue('hook.end') + 0.03, 'pop', -14, { pitch: 0.8 });
    cutWhoosh(T.part);
    SND(tValve, 'pop', -12);
    SND(tBuried, 'slide', -16, { dur: 0.5, reverse: true });
    SND(tNever + 0.05, 'pop', -13, { pitch: 1.1 });
    cutWhoosh(T.problem);
    SND(tLeft, 'slide', -16, { dur: tUp + 0.35 - tLeft });
    SND(tFreeze + 0.05, 'tick', -12, { pitch: 1.3 });
    SND(tCrack + 0.12, 'thunk', -7); SND(tCrack + 0.15, 'buzz', -15);
    cutWhoosh(T.open);
    SND(tTurn + 0.1, 'turn', -11, { dur: tOpen + 0.2 - tTurn - 0.1 });
    SND(tRod, 'pop', -12);
    SND(tOpen + 0.15, 'clunk', -10);
    cutWhoosh(T.rise);
    SND(tRushes, 'whoosh', -12, { dur: tN - tRushes + 0.4, reverse: true });
    SND(tN + 0.05, 'whoosh', -14, { dur: 1.6 });
    cutWhoosh(T.shut);
    SND(tUncovers - 0.6, 'turn', -12, { dur: 1.0 });
    SND(cue('shut.end') + 0.03, 'click', -10, { pitch: 1.1 });
    SND(tHole, 'pop', -12, { pitch: 1.05 });
    SND(tLeftover, 'slide', -15, { dur: tPlug + 0.35 - tLeftover, reverse: true });
    SND(cue('drain.end') + 0.03, 'tick', -12, { pitch: 0.9 });
    cutWhoosh(T.payoff);
    SND(cue('payoff.end') + 0.03, 'ding', -10);
    cutWhoosh(T.twist);
    SND(tMany + 0.05, 'tick', -13, { pitch: 1.05 });
    SND(tStay + 0.05, 'pop', -12, { pitch: 0.95 });
    SND(tYear + 0.1, 'tick', -12, { pitch: 1.0 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'slide', -18, { dur: T.end - T.loop - 0.15 });

    return { update, sounds };
  },
};
