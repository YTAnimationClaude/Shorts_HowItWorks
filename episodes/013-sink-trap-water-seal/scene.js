// Episode 013 — the sink trap's water seal.
// One set, joined by whip-pans between its regions:
//   a sink basin cut in half, its drain and tailpiece running down into a U-shaped trap (chrome, sliced
//   lengthwise, front half glass), the trap's arm running to the wall pipe (the drain stack) that leads down to
//   the sewer. Water (blue) drains through, overflows the arm's floor (the weir) and leaves the U full; sewer
//   gas (teal) rises in the stack, reaches the water and stops; dried out, the gas runs through.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, rush: cue('rush') - 0.08, stop: cue('stop') - 0.08,
      settle: cue('settle') - 0.08, cork: cue('cork') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tRings = cue('hook:lost');
    const tU = cue('part:ushaped') - 0.05;
    const tTrap = cue('part:trap') - 0.08;
    const tHolds = cue('part:holds') - 0.05;
    const tDrain = cue('problem:drain') - 0.05;
    const tSewer = cue('problem:sewer');
    const tSmelly = cue('problem:smelly') - 0.08;
    const tEmpty = cue('rush:empty');
    const tRushes = cue('rush:rushes') - 0.05;
    const tStops = cue('stop:stops');
    const tCant = cue("stop:can't") - 0.05;
    const tSettles = cue('settle:settles') - 0.05;
    const tBottom = cue('settle:bottom') - 0.05;
    const tPlugs = cue('cork:plugs') - 0.08;
    const tCork = cue('cork:cork') - 0.05;
    const tHits = cue('payoff:hits');
    const tGasStops = cue('payoff:stops') + 0.02;
    const tWeeks = cue('twist:weeks') - 0.1;
    const tDries = cue('twist:dries') - 0.05;
    const tUp = cue('twist:up');
    const tThen = cue('twist:then') - 0.05;
    const tSmell = cue('twist:smell') - 0.05;
    const tIn = cue('twist:in');

    // ------------------------------------------------------------------ dimensions (scene units)
    const R = 0.13, r = 0.105;                                   // trap pipe outer / bore radius
    const XS = -0.55;                                            // basin + tailpiece axis
    const YTOP = 0.6;                                            // drain (top of the tailpiece)
    const YC = -0.55, RU = 0.28;                                 // U: arc centre height, centre-line radius
    const XU = XS + RU, XO = XS + 2 * RU;                        // U centre, outlet leg axis
    const RE = 0.2, YA = -0.12;                                  // elbow radius, arm height
    const XW = 1.2, RS = 0.155, RSI = 0.128;                     // drain stack axis, outer / bore radius
    const YS0 = -1.28, YS1 = 0.62;                               // drain stack bottom / top
    const YWEIR = YA - r;                                        // the weir: the arm's floor
    const YW = YWEIR - 0.004;                                    // still water stands just below it
    const YCROWN = YC - RU + r;                                  // the top of the bore at the bottom of the U
    const LDRY = YC - RU - r + 0.13;                             // a dried-out trap: a puddle below the crown
    const LFLOW = YWEIR + 0.02;                                    // while water runs over the weir

    // ------------------------------------------------------------------ the pipe's centre line (lines + arcs)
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
      uAt(len) { return len / this.L; }
    }
    const segTail = { type: 'line', a: [XS, YTOP], b: [XS, YC] };
    const segU = { type: 'arc', c: [XU, YC], r: RU, a0: Math.PI, a1: 2 * Math.PI };
    const segUp = { type: 'line', a: [XO, YC], b: [XO, YA - RE] };
    const segElbow = { type: 'arc', c: [XO + RE, YA - RE], r: RE, a0: Math.PI, a1: Math.PI / 2 };
    const segArm = { type: 'line', a: [XO + RE, YA], b: [XW - RSI + 0.01, YA] };
    const pipe = new PathCurve([segTail, segU, segUp, segElbow, segArm]);
    const uUbot = (segU.L0 + segU.len / 2) / pipe.L;            // the lowest point of the U
    const uUa = (YTOP - (-0.22)) / pipe.L, uUb = (segUp.L0 + segUp.len + 0.02) / pipe.L;   // the "U" for highlights

    // offset polyline of the centre line between u0..u1 at signed distance d (normal = left of travel)
    const offsetPts = (u0, u1, d, n = 160) => {
      const out = [];
      for (let i = 0; i <= n; i++) {
        const u = lerp(u0, u1, i / n);
        const [x, y] = pipe.xy(u); const [x2, y2] = pipe.xy(Math.min(1, u + 1e-4)); const [x1, y1] = pipe.xy(Math.max(0, u - 1e-4));
        let tx = x2 - x1, ty = y2 - y1; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        out.push(new THREE.Vector2(x - ty * d, y + tx * d));
      }
      return out;
    };
    // a band between two offsets (a cut face or the water's section)
    const bandShape = (u0, u1, d0, d1) => { const a = offsetPts(u0, u1, d0), b = offsetPts(u0, u1, d1).reverse(); return new THREE.Shape([...a, ...b]); };
    const subCurve = (u0, u1) => {
      const c = new THREE.Curve(); c.getPoint = (u, tg = new THREE.Vector3()) => pipe.getPoint(lerp(u0, u1, u), tg); return c;
    };

    // ------------------------------------------------------------------ basin (inner wall profile, radius vs height)
    const BIN = [[0.105, YTOP], [0.26, 0.632], [0.42, 0.7], [0.55, 0.79], [0.64, 0.91], [0.69, 1.03], [0.705, 1.1]];
    const BOUT = [[0.79, 1.1], [0.78, 1.02], [0.73, 0.88], [0.62, 0.75], [0.47, 0.64], [0.29, 0.566], [0.14, 0.54], [0.105, 0.54]];
    const YRIM = 1.1, YLIP = 1.155, RLIP = 0.86;
    const rB = (y) => {                                          // inner radius of the basin at height y
      if (y <= BIN[0][1]) return BIN[0][0];
      for (let i = 1; i < BIN.length; i++) if (y <= BIN[i][1]) return lerp(BIN[i - 1][0], BIN[i][0], (y - BIN[i - 1][1]) / (BIN[i][1] - BIN[i - 1][1]));
      return BIN[BIN.length - 1][0];
    };
    const P0 = 0.86;                                             // pool level in a full sink

    // ------------------------------------------------------------------ the story's state
    // pool in the basin (below YTOP+0.005 = empty)
    const EMPTYP = YTOP - 0.02;
    const pool = (t) => {
      if (t < T.rush) return lerp(P0, EMPTYP, ramp(t, -0.4, tRings + 0.25, 'inQuad'));
      if (t < T.loop) return lerp(P0 + 0.02, EMPTYP, ramp(t, tEmpty - 0.1, tStops + 0.05, 'inQuad'));
      return lerp(P0 + 0.035, P0 + 0.005, ramp(t, T.loop + 0.2, T.end, 'linear'));
    };
    // water stream through the pipe: visible between tail and head (fractions of the flow path)
    const SPD = 0.55;                                            // flow path per second
    const tFlowEnd1 = tRings + 0.3, tFlowEnd2 = tStops + 0.1;
    const head = (t) => {
      if (t < T.rush) return 1;
      if (t < T.loop) return clamp((t - (tEmpty - 0.05)) * SPD * 1.25);
      return ramp(t, T.loop + 0.05, T.end - 0.12, 'linear');
    };
    const tail = (t) => {
      if (t < T.rush) return clamp((t - tFlowEnd1) * SPD);
      if (t < T.loop) return clamp((t - tFlowEnd2) * SPD);
      return 0;
    };
    // how much water is running over the weir (0..1)
    const running = (t) => {
      if (t < T.rush) return 1 - ramp(t, tFlowEnd1 + 0.45, tFlowEnd1 + 1.05);
      if (t < T.loop) return ramp(t, tEmpty + 0.55, tEmpty + 1.0) * (1 - ramp(t, tFlowEnd2 + 0.45, tFlowEnd2 + 1.05));
      return ramp(t, T.end - 0.75, T.end - 0.1);
    };
    // slosh after the flow stops: + raises the outlet leg, lowers the inlet leg
    const slosh = (t) => {
      let a = 0;
      const ring = (t0, A, w = 7.2, k = 1.6) => (t > t0 ? A * Math.sin(w * (t - t0)) * Math.exp(-k * (t - t0)) : 0);
      if (t < T.rush) a += ring(t, 0, 0);
      if (t >= T.part && t < T.rush) a += ring(t, tFlowEnd1 + 0.9, 0.05);
      if (t >= T.stop && t < T.payoff) a += ring(t, tFlowEnd2 + 0.9, 0.075, 6.0, 1.1);
      if (t >= T.payoff && t < T.twist) a -= 0.022 * window01(t, tHits + 0.05, T.twist + 0.4, 0.25, 0.1);   // gas presses on the outlet side
      return a;
    };
    // the water level (base) in the trap
    const level = (t) => {
      if (t < T.rush) return lerp(LFLOW, YW, ramp(t, tFlowEnd1 + 0.45, tFlowEnd1 + 1.05));
      if (t < T.twist) return lerp(YW, LFLOW, running(t));
      if (t < T.loop) return lerp(YW, LDRY, ramp(t, tWeeks, tUp + 0.15, 'inOut'));
      return lerp(LDRY, LFLOW, ramp(t, T.loop + 0.15, T.end - 0.15, 'inOut'));
    };
    const levelOut = (t) => Math.min(LFLOW + 0.01, level(t) + slosh(t));
    const levelIn = (t) => level(t) - slosh(t);

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const PIPE = '#dfe2e7', PIPE_CUT = '#f1f2f4';                 // white plastic trap
    const BASIN = '#9aa1ab', BASIN_CUT = '#c3c8cf';               // stainless kitchen sink
    const STACK = '#5f6671', STACK_CUT = '#8a919c';
    const TOP = '#3a4150', TOP_CUT = '#5c6475';
    const M = {
      pipe: withClip(mat.plastic(PIPE, 0.42), clipBack),
      pipeFront: withClip(mat.plastic(PIPE, 0.42, { transparent: true }), clipFront),
      basin: withClip(mat.metal(BASIN, 0.3), clipBack),
      basinFront: withClip(mat.metal(BASIN, 0.3, { transparent: true }), clipFront),
      stack: withClip(mat.plastic(STACK, 0.55), clipBack),
      stackFront: withClip(mat.plastic(STACK, 0.55, { transparent: true }), clipFront),
      top: withClip(mat.plastic(TOP, 0.6), clipBack),
      topFront: withClip(mat.plastic(TOP, 0.6, { transparent: true }), clipFront),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col('#a9aeb6'), metalness: 0.0, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      stackInner: withClip(new THREE.MeshStandardMaterial({ color: col('#2f343d'), metalness: 0.1, roughness: 0.8, side: THREE.DoubleSide }), clipBack),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      pipeCut: mat.cut(PIPE_CUT), basinCut: mat.cut(BASIN_CUT), stackCut: mat.cut(STACK_CUT), topCut: mat.cut(TOP_CUT),
    };
    M.pipe.side = THREE.DoubleSide; M.stack.side = THREE.DoubleSide;
    const fronts = [M.pipeFront, M.basinFront, M.stackFront, M.topFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const rig = new THREE.Group(); scene.add(rig);
    const triple = (parent, make, back, front) => { parent.add(make(back)); parent.add(make(front)); parent.add(noShadow(make(M.glass))); };
    // vertical solid of revolution, sectioned: back half with cut faces, front solid skin and glass
    const vLathe = (parent, profile, x, y, back, cutM, front) => {
      const g = P.latheCut(profile, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 80 });
      g.position.set(x, y, 0); parent.add(g);
      const pts = profile.map(([rr, yy]) => new THREE.Vector2(rr, yy)); pts.push(pts[0].clone());
      for (const m of [front, M.glass]) {
        const h = P.mesh(new THREE.LatheGeometry(pts, 80, -Math.PI / 2, Math.PI), m); h.position.set(x, y, 0);
        if (m === M.glass) noShadow(h); parent.add(h);
      }
    };

    // ================================================================== BASIN + COUNTERTOP
    {
      // the wall of the bowl in (radius, y): from the drain along the outside, round the lip, back down the inside
      const wall = [[0.105, YTOP], ...BOUT.slice().reverse(), [RLIP, YRIM], [RLIP, YLIP], [0.705, YLIP], ...BIN.slice().reverse()];
      // de-duplicate: BOUT reversed starts at the drain; BIN reversed ends at the drain
      const prof = []; for (const p of wall) { const q = prof[prof.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-4) prof.push(p); }
      if (Math.hypot(prof[0][0] - prof[prof.length - 1][0], prof[0][1] - prof[prof.length - 1][1]) < 1e-4) prof.pop();
      vLathe(rig, prof, XS, 0, M.basin, M.basinCut, M.basinFront);
    }
    // drain flange (a chrome ring in the bottom of the bowl)
    vLathe(rig, [[r, YTOP - 0.005], [0.16, YTOP + 0.012], [0.16, YTOP + 0.03], [r, YTOP + 0.03]], XS, 0, withClip(mat.metal('#c9ced6', 0.22), clipBack), mat.cut('#e1e4ea'), M.basinFront);
    // countertop either side of the basin
    for (const [x0, x1] of [[-1.62, XS - 0.74], [XS + 0.74, 0.55]]) {
      const w = x1 - x0;
      triple(rig, (m) => { const b = P.box(w, 0.1, 1.5, m, 0.02); b.position.set((x0 + x1) / 2, YRIM + 0.05, 0); return b; }, M.top, M.topFront);
      rig.add(P.cutFace([[x0 + 0.01, YRIM + 0.0, x1 - 0.01, YRIM + 0.1]], M.topCut, 0.001));
    }

    // ================================================================== TRAP (tailpiece, U, outlet leg, elbow, arm)
    const pipeSegs = 420;
    triple(rig, (m) => P.mesh(new THREE.TubeGeometry(pipe, pipeSegs, R, 40, false), m), M.pipe, M.pipeFront);
    rig.add(P.mesh(new THREE.TubeGeometry(pipe, pipeSegs, r, 40, false), M.inner));
    // cut faces: the U gets its own material so it can light up when it is named
    const uCutMat = mat.cut(PIPE_CUT); uCutMat.emissive = col(C.accent); uCutMat.emissiveIntensity = 0;
    const cutBands = (u0, u1, m) => {
      const g = new THREE.Group();
      for (const s of [1, -1]) { const mm = P.mesh(new THREE.ShapeGeometry(bandShape(u0, u1, s * r, s * R), 1), m, { cast: false }); mm.position.z = 0.001; g.add(mm); }
      return g;
    };
    rig.add(cutBands(0, uUa, M.pipeCut));
    rig.add(cutBands(uUa, uUb, uCutMat));
    rig.add(cutBands(uUb, 1, M.pipeCut));
    // slip nuts: where the tailpiece meets the trap, and where the arm meets the wall
    const nutMat = withClip(mat.plastic('#cfd3da', 0.45), clipBack); nutMat.side = THREE.DoubleSide;
    vLathe(rig, [[R, -0.06], [R + 0.035, -0.05], [R + 0.035, 0.05], [R, 0.06]], XS, -0.02, nutMat, M.pipeCut, M.pipeFront);
    {
      const make = (m) => { const c = P.axisCylinder(R + 0.035, 0.86, 0.98, m, { open: true }); c.position.y = YA; return c; };
      triple(rig, make, nutMat, M.pipeFront);
      rig.add(P.cutFace([[0.86, YA + R, 0.98, YA + R + 0.035], [0.86, YA - R - 0.035, 0.98, YA - R]], M.pipeCut, 0.002));
    }

    // ================================================================== DRAIN STACK (the wall pipe down to the sewer)
    {
      const make = (m) => { const c = P.mesh(new THREE.CylinderGeometry(RS, RS, YS1 - YS0, 64, 1, true), m); c.position.set(XW, (YS0 + YS1) / 2, 0); return c; };
      triple(rig, make, M.stack, M.stackFront);
      const inner = P.mesh(new THREE.CylinderGeometry(RSI, RSI, YS1 - YS0, 64, 1, true), M.stackInner); inner.position.set(XW, (YS0 + YS1) / 2, 0); rig.add(inner);
      // cut faces; the left wall has the window where the arm comes in
      rig.add(P.cutFace([
        [XW - RS, YS0, XW - RSI, YA - R], [XW - RS, YA + R, XW - RSI, YS1],
        [XW + RSI, YS0, XW + RS, YS1],
      ], M.stackCut, 0.001));
      // the arm passes through the stack wall
      rig.add(P.cutFace([[XW - RS - 0.01, YA - R, XW - RSI + 0.01, YA - r], [XW - RS - 0.01, YA + r, XW - RSI + 0.01, YA + R]], M.pipeCut, 0.002));
    }

    // ================================================================== WATER
    const liqMat = (planes) => { const m = withClip(mat.liquid(C.cold, 0.55), planes); m.side = THREE.DoubleSide; m.depthWrite = false; return m; };
    const planeIn = new THREE.Plane(V3(0, -1, 0), 0), planeOut = new THREE.Plane(V3(0, -1, 0), 0), planePool = new THREE.Plane(V3(0, -1, 0), 0);
    const waterIn = liqMat([clipBack[0], planeIn]), waterOut = liqMat([clipBack[0], planeOut]);
    const waterInCut = liqMat([planeIn]), waterOutCut = liqMat([planeOut]);
    [waterIn, waterOut, waterInCut, waterOutCut].forEach((m) => { m.emissiveIntensity = 0.15; });
    const addWater = (u0, u1, body, cut) => {
      const b = P.mesh(new THREE.TubeGeometry(subCurve(u0, u1), 220, r - 0.004, 32, false), body, { cast: false }); b.renderOrder = 3; rig.add(b);
      const c = P.mesh(new THREE.ShapeGeometry(bandShape(u0, u1, r - 0.002, -(r - 0.002)), 1), cut, { cast: false }); c.position.z = 0.003; c.renderOrder = 4; rig.add(c);
    };
    addWater(0.0, uUbot, waterIn, waterInCut);
    addWater(uUbot, 1.0, waterOut, waterOutCut);
    // the surfaces: half-ellipses in the back half, placed from the bore's section at the current level
    const polyIn = offsetPts(0, uUbot, r, 200).concat(offsetPts(0, uUbot, -r, 200).reverse());
    const polyOut = offsetPts(uUbot, 1, r, 260).concat(offsetPts(uUbot, 1, -r, 260).reverse());
    const centre = []; for (let i = 0; i <= 600; i++) centre.push(pipe.xy(i / 600));
    const intervals = (poly, y) => {
      const xs = [];
      for (let i = 0; i < poly.length; i++) {
        const a = poly[i], b = poly[(i + 1) % poly.length];
        if ((a.y - y) * (b.y - y) < 0) xs.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y));
      }
      xs.sort((p, q) => p - q);
      const out = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
      return out;
    };
    const depthAt = (x, y) => { let d = 1e9; for (const [cx, cy] of centre) d = Math.min(d, Math.hypot(cx - x, cy - y)); return Math.sqrt(Math.max(0, r * r - d * d)); };
    const surfGeo = new THREE.CircleGeometry(1, 48, 0, Math.PI); surfGeo.rotateX(-Math.PI / 2);
    const surfMat = mat.emissive(C.cold, 1.25); surfMat.transparent = true; surfMat.opacity = 0.4; surfMat.depthWrite = false;
    const surfs = []; for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(surfGeo, surfMat); s.renderOrder = 5; rig.add(s); surfs.push(s); }
    const placeSurfs = (list, y) => {
      surfs.forEach((s) => { s.visible = false; });
      list.forEach(([x0, x1], i) => {
        if (i >= surfs.length) return;
        const s = surfs[i], hx = (x1 - x0) / 2, zr = Math.max(0.02, depthAt((x0 + x1) / 2, y[i]));
        s.visible = hx > 0.005; s.position.set((x0 + x1) / 2, y[i], 0); s.scale.set(hx, 1, zr);
      });
    };
    // basin pool
    const poolBody = (() => {
      const pts = [new THREE.Vector2(0, YTOP), ...BIN.map(([rr, yy]) => new THREE.Vector2(rr - 0.004, yy)), new THREE.Vector2(0, YRIM)];
      const m = liqMat([clipBack[0], planePool]); m.emissiveIntensity = 0.15;
      const g = P.mesh(new THREE.LatheGeometry(pts, 80, Math.PI / 2, Math.PI), m, { cast: false }); g.position.x = XS; g.renderOrder = 3; rig.add(g);
      const half = BIN.map(([rr, yy]) => new THREE.Vector2(XS + rr - 0.004, yy));
      const shape = new THREE.Shape([...half, ...half.slice().reverse().map((v) => new THREE.Vector2(2 * XS - v.x, v.y))]);
      const cm = liqMat([planePool]); cm.emissiveIntensity = 0.15;
      const c = P.mesh(new THREE.ShapeGeometry(shape, 1), cm, { cast: false }); c.position.z = 0.003; c.renderOrder = 4; rig.add(c);
      return [g, c];
    })();
    const poolSurf = new THREE.Mesh(surfGeo, surfMat); poolSurf.renderOrder = 5; rig.add(poolSurf);
    const waterMats = [waterIn, waterOut, waterInCut, waterOutCut];

    // ------------------------------------------------------------------ flows
    // water: from the basin down the tailpiece, round the U, over the weir along the arm's floor, down the stack
    const flowPath = (s) => {
      const pts = [V3(XS + 0.02 * s, P0 - 0.12, 0.03), V3(XS + 0.02 * s, YTOP + 0.06, 0.03)];
      for (let i = 0; i <= 60; i++) {
        const u = i / 60 * (segArm.L0 + 0.05) / pipe.L;
        const [x, y] = pipe.xy(u); const [x2, y2] = pipe.xy(u + 1e-4);
        let tx = x2 - x, ty = y2 - y; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        pts.push(V3(x - ty * 0.035 * s, y + tx * 0.035 * s, 0.03));
      }
      pts.push(V3(XO + RE + 0.12, YW + 0.03 + 0.01 * s, 0.03), V3(0.7, YW + 0.026 + 0.01 * s, 0.03), V3(XW - 0.2, YW + 0.022 + 0.01 * s, 0.03));
      pts.push(V3(XW - 0.03 + 0.03 * s, YA - 0.2, 0.03), V3(XW + 0.03 * s, YS0 + 0.25, 0.03), V3(XW + 0.03 * s, YS0 - 0.05, 0.03));
      return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    };
    // a stream whose visible window runs from tail to head (fractions of the path)
    const stream = (curve, { count = 40, size = 0.024, color = C.cold, intensity = 2.0 } = {}) => {
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 12, 8), mat.emissive(color, intensity), count);
      inst.frustumCulled = false; inst.material.transparent = true;
      const d = new THREE.Object3D(), p = new THREE.Vector3();
      inst.update = (t, { speed = 0.4, lo = 0, hi = 1, phase = 0 } = {}) => {
        let any = false;
        for (let i = 0; i < count; i++) {
          const u = (((i / count + t * speed + phase) % 1) + 1) % 1;
          curve.getPointAt(u, p); d.position.copy(p);
          const edge = Math.min(u / 0.05, (1 - u) / 0.05, 1);
          const on = u >= lo && u <= hi;
          d.scale.setScalar(on ? Math.max(0.0001, edge) : 0.0001); if (on) any = true;
          d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
        }
        inst.instanceMatrix.needsUpdate = true; inst.visible = any;
      };
      return inst;
    };
    const waterFlows = [1, -1].map((s) => { const f = stream(flowPath(s), { count: 56, size: 0.024 }); f.renderOrder = 9; rig.add(f); return f; });

    // sewer gas in the stack (problem): two rising wavy streams
    const gasMat = (f) => { f.material.depthTest = false; return f; };
    const stackGas = [-1, 1].map((s, j) => {
      const pts = []; for (let i = 0; i <= 24; i++) { const y = lerp(YS0 - 0.05, YS1 + 0.05, i / 24); pts.push(V3(XW + 0.055 * s * Math.sin(i * 0.9 + j), y, 0.02 + 0.03 * Math.cos(i * 0.7))); }
      const f = gasMat(stream(new THREE.CatmullRomCurve3(pts), { count: 22, size: 0.026, color: C.air, intensity: 1.9 })); f.renderOrder = 10; rig.add(f); return f;
    });
    // gas towards the trap (payoff): up the stack, along the top of the arm, down onto the water in the outlet leg
    const gasPathPts = [V3(XW + 0.02, YS0 + 0.1, 0.02), V3(XW, -0.6, 0.02), V3(XW - 0.04, YA - 0.04, 0.02), V3(XW - 0.25, YA + 0.04, 0.02), V3(0.7, YA + 0.045, 0.02),
      V3(XO + RE, YA + 0.04, 0.02), V3(XO + 0.07, YA - 0.03, 0.02), V3(XO + 0.01, YA - RE + 0.02, 0.02), V3(XO, YW + 0.04, 0.02)];
    const gasPath = new THREE.CatmullRomCurve3(gasPathPts, false, 'catmullrom', 0.3);
    const NG = 30, gasSpacing = 0.034, gasV = 0.42;
    const gasT0 = tHits - (1 - 0.0) / gasV + 0.02;               // the first particle lands on "hits"
    const gasInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 12, 8), mat.emissive(C.air, 1.9), NG);
    gasInst.frustumCulled = false; gasInst.material.transparent = true; gasInst.material.depthTest = false; gasInst.renderOrder = 10; rig.add(gasInst);
    const gasSpots = []; for (let i = 0; i < NG; i++) { const a = rand(i * 7 + 1), b = rand(i * 13 + 5), c = rand(i * 3 + 11); const h = 0.025 + (i % 5) * 0.02 + b * 0.015; gasSpots.push([0.015 + 0.35 * h + (a - 0.5) * 0.11, h, (c - 0.5) * 0.1]); }
    // gas through a dried-out trap (twist): stack, arm, down the outlet leg, over the puddle, up the tailpiece, out of the drain
    const leakPts = [V3(XW + 0.02, YS0 + 0.1, 0.02), V3(XW, -0.5, 0.02), V3(XW - 0.05, YA - 0.03, 0.02), V3(0.7, YA + 0.03, 0.02), V3(XO + RE, YA + 0.02, 0.02),
      V3(XO + 0.02, YA - RE, 0.02), V3(XO, YC, 0.02), V3(XU + 0.17, YC - RU + 0.06, 0.02), V3(XU, YC - RU + 0.075, 0.02), V3(XU - 0.17, YC - RU + 0.06, 0.02), V3(XS, YC, 0.02),
      V3(XS, -0.1, 0.02), V3(XS, YTOP, 0.02), V3(XS - 0.04, 0.85, 0.02), V3(XS + 0.03, 1.25, 0.02), V3(XS - 0.02, 1.6, 0.02)];
    const leaks = [-1, 1].map((s, j) => { const f = gasMat(P.flow(new THREE.CatmullRomCurve3(leakPts.map((v) => V3(v.x + 0.025 * s, v.y, v.z + 0.02 * j)), false, 'catmullrom', 0.3), { count: 44, size: 0.026, color: C.air, intensity: 1.9 })); f.material.transparent = true; f.renderOrder = 10; rig.add(f); return f; });
    // drying: faint wisps rising from the two surfaces
    const wisps = [XS, XO].map((x, j) => {
      const g = new THREE.Group(); rig.add(g);
      const f = P.flow(new THREE.CatmullRomCurve3([V3(x - 0.02, 0, -0.02), V3(x + 0.03, 0.15, -0.01), V3(x - 0.02, 0.32, 0)]), { count: 7, size: 0.014, color: '#cfe9ff', intensity: 1.4 });
      f.material.transparent = true; f.renderOrder = 8; g.add(f); g.userData.f = f; g.userData.j = j; return g;
    });

    // ------------------------------------------------------------------ annotations
    // the glowing line: the drain's path from the bend to the sewer
    const lineCurve = new THREE.CatmullRomCurve3([V3(XO, YC + 0.05, 0.01), V3(XO, YA - RE, 0.01), V3(XO + 0.06, YA - 0.06, 0.01), V3(XO + RE, YA, 0.01),
      V3(XW - 0.1, YA, 0.01), V3(XW, YA - 0.12, 0.01), V3(XW, YS0 - 0.02, 0.01)], false, 'catmullrom', 0.2);
    const lineMat = mat.emissive(C.accent, 2.0); lineMat.transparent = true; lineMat.depthTest = false;
    // the U, traced when it is named
    const uLineMat = mat.emissive(C.accent, 2.0); uLineMat.transparent = true; uLineMat.depthTest = false;
    const uLine = new THREE.Mesh(new THREE.TubeGeometry(subCurve(uUa, uUb), 200, 0.013, 10, false), uLineMat); uLine.renderOrder = 12; rig.add(uLine);
    const uLineIdx = uLine.geometry.index.count;
    const drainLine = new THREE.Mesh(new THREE.TubeGeometry(lineCurve, 240, 0.013, 10, false), lineMat); drainLine.renderOrder = 12; rig.add(drainLine);
    const lineIdx = drainLine.geometry.index.count;
    // the weir: where the water would have to climb to get out
    const weirMat = mat.glow(), weirCore = mat.glow();
    const weir = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.01), weirMat); weir.position.set(XO + 0.12, YWEIR, 0.2); weir.renderOrder = 13; rig.add(weir);
    // blocked: a thick red bar with a white core across the outlet leg, on the water
    const block = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 0.16, 0.05, 0.01), mat.glow()); block.renderOrder = 13; rig.add(block);
    const blockCore = new THREE.Mesh(new THREE.BoxGeometry(2 * R + 0.12, 0.016, 0.01), weirCore); blockCore.renderOrder = 14; rig.add(blockCore);
    // smell gets in: a red ring round the drain
    const drainRing = new THREE.Mesh(new THREE.RingGeometry(0.15, 0.185, 48), mat.glow()); drainRing.position.set(XS, YTOP + 0.06, 0.1); drainRing.renderOrder = 13; rig.add(drainRing);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY IT ', ['NEVER', 'accent']], ['EMPTIES']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:rings') + 0.2, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Trap', anchor: () => V3(XU, YC - RU - R + 0.01, 0.08), at: [300, 1130], from: tTrap, to: T.problem - 0.15 });
    overlay.label({ text: 'Sewer gas', color: C.air, anchor: () => V3(XW - 0.02, -0.75, 0.05), at: [700, 1120], from: tSmelly, to: T.rush - 0.15 });
    overlay.label({ text: 'Water seal', color: C.cold, anchor: () => V3(XU, YC - RU - 0.03, 0.05), at: [330, 1120], from: tPlugs, to: T.payoff - 0.15 });

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [-0.05, -0.1, 0], width: 3.4, az: -14, el: 8 };
    const U_SHOT = { center: [-0.25, -0.5, 0], width: 2.15, az: -8, el: 7 };
    const shots = [
      [0, OPEN_SHOT],
      [1.7, { center: [-0.1, -0.12, 0], width: 3.35, az: -9, el: 8 }, 'outCubic'],
      [tU + 0.2, { center: [-0.22, -0.42, 0], width: 2.45, az: -10, el: 7 }, 'inOut'],
      [tHolds, U_SHOT, 'inOut'],
      ...whipOut(T.problem, { ...U_SHOT, az: -5 }, 40),
      ...whipIn(T.problem, { center: [0.45, -0.3, 0], width: 2.2, az: -18, el: 8 }, -45),
      [tDrain + 0.1, { center: [0.5, -0.32, 0], width: 2.25, az: -12, el: 8 }, 'inOut'],
      [tSewer + 0.4, { center: [0.82, -0.55, 0], width: 2.55, az: -10, el: 7 }, 'inOut'],
      [T.rush - 0.2, { center: [0.86, -0.5, 0], width: 2.45, az: -7, el: 7 }, 'linear'],
      ...whipOut(T.rush, { center: [0.86, -0.5, 0], width: 2.45, az: -6, el: 7 }, 40),
      ...whipIn(T.rush, { center: [-0.2, 0.02, 0], width: 3.0, az: -16, el: 9 }, -45),
      [tRushes, { center: [-0.15, -0.12, 0], width: 2.95, az: -10, el: 8 }, 'inOut'],
      [T.stop - 0.2, { center: [-0.05, -0.28, 0], width: 2.75, az: -7, el: 7 }, 'linear'],
      ...whipOut(T.stop, { center: [-0.05, -0.28, 0], width: 2.75, az: -6, el: 7 }, 40),
      ...whipIn(T.stop, { center: [0.12, -0.38, 0], width: 1.55, az: -18, el: 6 }, -45),
      [tCant, { center: [0.1, -0.36, 0], width: 1.45, az: -9, el: 6 }, 'inOut'],
      [T.settle - 0.1, { center: [0.09, -0.37, 0], width: 1.45, az: -7, el: 6 }, 'linear'],
      [tBottom + 0.2, { center: [-0.25, -0.55, 0], width: 2.1, az: -10, el: 7 }, 'inOut'],
      [tPlugs + 0.1, { center: [-0.27, -0.58, 0], width: 1.95, az: -6, el: 6 }, 'inOut'],
      [T.payoff - 0.2, { center: [-0.25, -0.58, 0], width: 1.9, az: -3, el: 6 }, 'linear'],
      ...whipOut(T.payoff, { center: [-0.25, -0.58, 0], width: 1.9, az: -2, el: 6 }, 40),
      ...whipIn(T.payoff, { center: [0.45, -0.2, 0], width: 1.9, az: -18, el: 7 }, -45),
      [tHits, { center: [0.3, -0.24, 0], width: 1.65, az: -10, el: 6 }, 'inOut'],
      [T.twist - 0.2, { center: [0.27, -0.25, 0], width: 1.6, az: -7, el: 6 }, 'linear'],
      ...whipOut(T.twist, { center: [0.27, -0.25, 0], width: 1.6, az: -6, el: 6 }, 40),
      ...whipIn(T.twist, { center: [-0.22, -0.48, 0], width: 2.3, az: -16, el: 7 }, -45),
      [tUp, { center: [-0.25, -0.55, 0], width: 2.1, az: -9, el: 7 }, 'inOut'],
      [tSmell + 0.2, { center: [-0.2, -0.05, 0], width: 3.0, az: -9, el: 8 }, 'inOut'],
      [T.loop - 0.2, { center: [-0.2, -0.02, 0], width: 3.05, az: -7, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [-0.2, -0.02, 0], width: 3.1, az: -6, el: 8 }, 40, 0.16),
      ...whipIn(T.loop, { center: [-0.08, -0.06, 0], width: 3.45, az: -12, el: 8 }, -45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.4), YELLOW = col(C.accent).multiplyScalar(2.0);
    const pv = new THREE.Vector3();

    function update(t) {
      stage.floor.position.y = YS0 - 0.15;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tGasStops, 0.035) + shake(t, tCant + 0.2, 0.015, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

      // pool in the basin
      const pl = pool(t);
      planePool.constant = pl;
      const poolOn = pl > YTOP + 0.004;
      poolBody.forEach((m) => { m.visible = poolOn; });
      poolSurf.visible = poolOn;
      if (poolOn) { const rr = rB(pl) - 0.006; poolSurf.position.set(XS, pl, 0); poolSurf.scale.set(rr, 1, rr); }

      // water in the trap
      const li = levelIn(t), lo = levelOut(t);
      planeIn.constant = li; planeOut.constant = lo;
      const ivIn = intervals(polyIn, li), ivOut = intervals(polyOut, lo);
      const all = [...ivIn.map((iv) => [iv, li]), ...ivOut.map((iv) => [iv, lo])];
      placeSurfs(all.map((a) => a[0]), all.map((a) => a[1]));
      const wg = 0.15 + 0.5 * pulse(t, tHolds + 0.2, 0.6) + 0.45 * pulse(t, tBottom + 0.15, 0.5) + 0.6 * window01(t, tPlugs, T.payoff - 0.1, 0.2, 0.3) + 0.3 * pulse(t, tCork + 0.1, 0.4);
      waterMats.forEach((m) => { m.emissiveIntensity = wg; m.opacity = 0.55 + 0.15 * Math.min(1, wg); });
      surfMat.opacity = 0.4 + 0.2 * Math.min(1, wg - 0.15);

      // the water stream
      const hd = head(t), tl = tail(t);
      waterFlows.forEach((f, i) => { f.update(t, { speed: SPD * 0.55, lo: tl, hi: hd, phase: i * 0.5 / 56 }); f.material.opacity = 1; });

      // the U lights up when it is named
      uCutMat.emissiveIntensity = 0.25 * pulse(t, tTrap + 0.15, 0.4);
      const uo = (t >= T.part && t < T.problem) ? ramp(t, tU - 0.1, tU + 0.05) * (1 - ramp(t, tHolds - 0.1, tHolds + 0.25)) : 0;
      uLine.visible = uo > 0.01;
      uLine.geometry.setDrawRange(0, Math.max(3, Math.floor(uLineIdx * Math.max(0.04, ramp(t, tU - 0.05, tU + 0.6, 'inOut')) / 3) * 3));
      uLineMat.color.copy(YELLOW).multiplyScalar((1 + 0.5 * pulse(t, tTrap + 0.12, 0.4)) / 2.0 * 1.0); uLineMat.opacity = 0.9 * uo;

      // the drain's path to the sewer (problem)
      const run = ramp(t, tDrain, tSewer + 0.35, 'inOut');
      const lnOn = (t >= T.problem && t < T.rush) ? ramp(t, tDrain - 0.1, tDrain + 0.1) * (1 - ramp(t, T.rush - 0.5, T.rush - 0.15)) : 0;
      drainLine.visible = lnOn > 0.01;
      drainLine.geometry.setDrawRange(0, Math.max(3, Math.floor(lineIdx * Math.max(0.04, run) / 3) * 3));
      lineMat.opacity = 0.85 * lnOn;

      // sewer gas in the stack (problem)
      const sg = (t >= T.problem && t < T.rush) ? ramp(t, tSmelly - 0.1, tSmelly + 0.4) : 0;
      stackGas.forEach((f, i) => { f.update(t, { speed: 0.18, lo: 0, hi: lerp(0.0, 1, ramp(t, tSmelly - 0.1, tSmelly + 1.2, 'linear')), phase: i * 0.37 }); f.material.opacity = sg; if (sg < 0.01) f.visible = false; });

      // gas to the water (payoff): queue up on the surface, ride it down while it dries, then go on through
      const gasOn = t >= T.payoff - 0.3 && t < T.loop;
      const gasFade = (t < T.twist ? 1 : 1 - ramp(t, tThen, tSmell + 0.2)) * ramp(t, T.payoff - 0.3, T.payoff);
      gasInst.visible = gasOn && gasFade > 0.01; gasInst.material.opacity = gasFade;
      if (gasInst.visible) {
        const d = new THREE.Object3D();
        const tt = t;
        for (let i = 0; i < NG; i++) {
          const u = (tt - gasT0) * gasV - i * gasSpacing;
          if (u < 0) { d.scale.setScalar(0.0001); }
          else if (u < 1) { gasPath.getPointAt(u, pv); d.position.copy(pv); d.scale.setScalar(Math.min(1, u / 0.05)); }
          else {
            const ta = gasT0 + (1 + i * gasSpacing) / gasV, k = ramp(tt, ta, ta + 0.3, 'outQuad');
            gasPath.getPointAt(1, pv);
            const sp = gasSpots[i];
            d.position.set(lerp(pv.x, XO + sp[0], k), lerp(pv.y, lo + sp[1], k), lerp(pv.z, 0.02 + sp[2], k));
            if (t > T.twist) d.position.y = lo + sp[1] + 0.006 * Math.sin(t * 5 + i);
            d.scale.setScalar(1);
          }
          d.updateMatrix(); gasInst.setMatrixAt(i, d.matrix);
        }
        gasInst.instanceMatrix.needsUpdate = true;
      }
      // gas through the dried-out trap (twist)
      const lk = (t >= T.twist && t < T.loop + 0.3) ? ramp(t, tThen, tThen + 0.3) * (1 - ramp(t, T.loop - 0.05, T.loop + 0.2)) : 0;
      leaks.forEach((f, i) => { f.update(t, { speed: 0.3, amount: ramp(t, tThen, tIn + 0.4, 'linear'), phase: i * 0.5 / 44 }); f.material.opacity = lk; if (lk < 0.01) f.visible = false; });

      // drying wisps
      const wsOn = (t >= T.twist && t < T.loop) ? window01(t, tWeeks, tUp + 0.4, 0.25, 0.3) : 0;
      wisps.forEach((g) => { const f = g.userData.f; g.position.y = g.userData.j === 0 ? li : lo; f.update(t, { speed: 0.55, amount: 1, phase: g.userData.j * 0.3 }); f.material.opacity = 0.8 * wsOn; if (wsOn < 0.01) f.visible = false; });

      // the weir line (stop): where the water would have to climb
      const wr = (t >= T.stop && t < T.settle + 0.6) ? ramp(t, tCant - 0.1, tCant + 0.15) * (1 - ramp(t, tSettles + 0.2, tSettles + 0.6)) : 0;
      weir.visible = wr > 0.01;
      weirMat.color.copy(YELLOW).multiplyScalar(1 + 0.6 * pulse(t, tCant + 0.15, 0.4)); weirMat.opacity = 0.95 * wr;

      // blocked: red bar on the water where the gas stops
      const bk = (t >= T.payoff && t < T.twist + 0.4) ? ramp(t, tGasStops - 0.05, tGasStops + 0.08) * (1 - ramp(t, T.twist, T.twist + 0.3)) : 0;
      block.visible = bk > 0.01; blockCore.visible = bk > 0.01;
      block.position.set(XO, lo + 0.012, 0.2); blockCore.position.set(XO, lo + 0.012, 0.205);
      block.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tGasStops + 0.05, 0.4)); block.material.opacity = 0.9 * bk;
      weirCore.color.setScalar(1.6); weirCore.opacity = 0.95 * bk;

      // the smell gets in: red ring round the drain
      const dr = (t >= T.twist && t < T.loop) ? ramp(t, tSmell, tSmell + 0.2) * (1 - ramp(t, T.loop - 0.2, T.loop)) : 0;
      drainRing.visible = dr > 0.01;
      drainRing.material.color.copy(RED).multiplyScalar(1 + 0.5 * pulse(t, tIn + 0.05, 0.4)); drainRing.material.opacity = 0.9 * dr;

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -18, { dur: tFlowEnd1 + 0.4 });               // the water draining under the hook
    SND(tFlowEnd1 + 0.35, 'pop', -14, { pitch: 0.6 });               // the last gulp
    SND(tU, 'slide', -15, { dur: 0.6 });
    SND(tTrap, 'pop', -12);
    SND(tHolds + 0.1, 'tick', -11, { pitch: 1.1 });
    cutWhoosh(T.problem);
    SND(tDrain, 'slide', -15, { dur: tSewer + 0.35 - tDrain });
    SND(tSmelly, 'pop', -12, { pitch: 0.95 });
    SND(tSmelly + 0.1, 'whoosh', -18, { dur: 1.0, reverse: true });
    cutWhoosh(T.rush);
    SND(tEmpty + 0.05, 'tick', -12, { pitch: 1.0 });
    SND(tRushes, 'whoosh', -13, { dur: 1.5 });
    cutWhoosh(T.stop);
    SND(tFlowEnd2 + 0.3, 'pop', -14, { pitch: 0.6 });
    SND(tCant + 0.2, 'click', -10, { pitch: 0.9 });
    SND(tSettles + 0.1, 'slide', -16, { dur: 0.6, reverse: true });
    SND(tBottom + 0.1, 'tick', -11, { pitch: 1.2 });
    SND(tPlugs, 'pop', -12, { pitch: 1.05 });
    SND(cue('cork.end') + 0.05, 'ding', -10);
    cutWhoosh(T.payoff);
    SND(tHits - 0.45, 'whoosh', -15, { dur: 0.55, reverse: true });
    SND(tHits + 0.02, 'click', -11, { pitch: 0.8 });
    SND(tGasStops, 'thunk', -6); SND(tGasStops + 0.03, 'clunk', -11);
    cutWhoosh(T.twist);
    SND(tWeeks, 'slide', -15, { dur: tUp + 0.15 - tWeeks });
    SND(tUp + 0.1, 'tick', -12, { pitch: 0.9 });
    SND(tThen + 0.1, 'whoosh', -15, { dur: 1.2, reverse: true });
    SND(tIn + 0.1, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'whoosh', -17, { dur: T.end - T.loop - 0.15 });

    return { update, sounds };
  },
};
