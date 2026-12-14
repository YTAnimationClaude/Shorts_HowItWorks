// Episode 014 — the siphon flush.
// One set, joined by whip-pans between its regions:
//   a toilet cut in half from front to back (the front half glass): the bowl, the bent pipe under it (the trapway:
//   down from the bowl, round a U, up over a hump, down to the floor drain), and the tank behind with its flush
//   valve, flapper, handle and fill valve. Water (blue) stands at the hump's level; a flush pours the tank into the
//   bowl, the water spills over the hump and fills the pipe, the falling water pulls the bowl empty (a siphon), and
//   air (teal) gets in and breaks it with a gurgle. The bowl and tank refill and the next flush starts (the loop).
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, flush: cue('flush') - 0.08, spill: cue('spill') - 0.08,
      drag: cue('drag') - 0.08, payoff: cue('payoff') - 0.08, siphon: cue('siphon') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tBent = cue('part:bent') - 0.05;
    const tHump = cue('part:hump') - 0.05;
    const tStill = cue('problem:still') - 0.05;
    const tCant = cue("problem:can't") - 0.05;
    const tSits = cue('problem:sits') - 0.05;
    const tPress = cue('flush:flush') - 0.12;
    const tTank = cue('flush:tank') - 0.08;
    const tDumps = cue('flush:dumps') - 0.05;
    const tSpills = cue('spill:spills') - 0.05;
    const tFills = cue('spill:fills') - 0.05;
    const tBrim = cue('spill:brim') - 0.05;
    const tFalling = cue('drag:falling') - 0.05;
    const tDrags = cue('drag:drags') - 0.05;
    const tSucked = cue('payoff:sucked') - 0.05;
    const tEmpty = cue('payoff:empty');
    const tSiphon = cue('siphon:siphon') - 0.08;
    const tHose = cue('siphon:hose') - 0.05;
    const tAir = cue('twist:air') - 0.08;
    const tBreaks = cue('twist:breaks') - 0.03;
    const tPull = cue('twist:pull');
    const tGurgle = cue('twist:gurgle') - 0.05;
    const PRE = 0.5;                                              // the hook's flush began this long before frame 0
    const tPress2 = T.end - PRE;                                   // the next flush, which frame 0 continues

    // ------------------------------------------------------------------ dimensions (scene units)
    const R = 0.13, r = 0.105;                                   // trapway outer / bore radius
    const XB = -0.55;                                            // bowl axis
    const YBB = -0.42;                                           // bottom of the bowl (top of the throat)
    const YD0 = -0.78, RB = 0.35;                                // U: arc centre height, radius
    const XI = XB + 2 * RB;                                      // the up leg
    const YCR = -0.02, RC = 0.2;                                 // hump: top of the centre line, radius
    const XC = XI + RC, XO = XI + 2 * RC;                        // hump centre, down leg
    const YF = -1.2, YFLOOR = -1.3;                              // end of the down leg, floor
    const YWEIR = YCR - r;                                       // the hump's floor: still water stands here
    const LW = YWEIR - 0.004;
    const LHIGH = YWEIR + 0.07;                                  // the bowl while the tank pours in
    const LEMPTY = YBB + 0.035;                                  // a bowl sucked empty
    const LLOW = YD0 - 0.11;                                     // what the U keeps after the gurgle

    // ------------------------------------------------------------------ the trapway's centre line (lines + arcs)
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
    const segThroat = { type: 'line', a: [XB, YBB + 0.02], b: [XB, YD0] };
    const segU = { type: 'arc', c: [XB + RB, YD0], r: RB, a0: Math.PI, a1: 2 * Math.PI };
    const segUp = { type: 'line', a: [XI, YD0], b: [XI, YCR - RC] };
    const segCrest = { type: 'arc', c: [XC, YCR - RC], r: RC, a0: Math.PI, a1: 0 };
    const segDown = { type: 'line', a: [XO, YCR - RC], b: [XO, YF] };
    const pipe = new PathCurve([segThroat, segU, segUp, segCrest, segDown]);
    const uTop = (segCrest.L0 + segCrest.len / 2) / pipe.L;      // the top of the hump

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
    const bandShape = (u0, u1, d0, d1) => { const a = offsetPts(u0, u1, d0), b = offsetPts(u0, u1, d1).reverse(); return new THREE.Shape([...a, ...b]); };
    // a flat band whose triangles run in order along the path, so setDrawRange can grow it like the tube
    const ribbon = (u0, u1, d, n) => {
      const a = offsetPts(u0, u1, d, n), b = offsetPts(u0, u1, -d, n);
      const pos = [], idx = [];
      for (let i = 0; i <= n; i++) pos.push(a[i].x, a[i].y, 0, b[i].x, b[i].y, 0);
      for (let i = 0; i < n; i++) { const k = 2 * i; idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return g;
    };
    const subCurve = (u0, u1) => { const c = new THREE.Curve(); c.getPoint = (u, tg = new THREE.Vector3()) => pipe.getPoint(lerp(u0, u1, u), tg); return c; };

    // ------------------------------------------------------------------ bowl (inner wall profile, radius vs height)
    const BIN = [[r, YBB], [0.2, -0.39], [0.31, -0.3], [0.41, -0.15], [0.5, 0.05], [0.58, 0.25], [0.64, 0.42], [0.67, 0.55]];
    const BOUT = [[0.74, 0.55], [0.72, 0.42], [0.66, 0.25], [0.58, 0.05], [0.49, -0.15], [0.39, -0.3], [0.27, -0.41], [0.16, -0.47], [r, -0.47]];
    const YRIM = 0.55, YLIP = 0.6, RLIP = 0.77;
    const rB = (y) => {
      if (y <= BIN[0][1]) return BIN[0][0];
      for (let i = 1; i < BIN.length; i++) if (y <= BIN[i][1]) return lerp(BIN[i - 1][0], BIN[i][0], (y - BIN[i - 1][1]) / (BIN[i][1] - BIN[i - 1][1]));
      return BIN[BIN.length - 1][0];
    };

    // ------------------------------------------------------------------ tank
    const TX0 = 0.24, TX1 = 0.86, TY0 = 0.66, TY1 = 1.6, TZ = 0.42, TW = 0.04;
    const VX = 0.46, VR = 0.075;                                 // flush valve opening in the tank floor
    const HY = 1.44;                                             // handle height
    const TK_FULL = 1.36, TK_EMPTY = TY0 + TW + 0.035;

    // ------------------------------------------------------------------ one flush, as a function of the time since the handle went down
    const handleA = (ph) => 0.42 * (ramp(ph, 0, 0.18, 'outQuad') - ramp(ph, 0.6, 1.0, 'inOut'));
    const flapA = (ph) => 1.15 * (ramp(ph, 0.02, 0.3, 'outQuad') - ramp(ph, 3.1, 3.45, 'inQuad'));
    const tankL = (ph) => lerp(TK_FULL, TK_EMPTY, ramp(ph, 0.15, 3.25, 'outQuad'));
    const pouring = (ph) => ramp(ph, 0.12, 0.35) * (1 - ramp(ph, 2.9, 3.35));
    // which flush is running at time t (and how far it is)
    const phase = (t) => {
      if (t < T.part) return t + PRE;
      if (t >= tPress2) return t - tPress2;
      if (t >= T.flush && t < T.siphon) return t - tPress;
      return -1;
    };
    const refill = (t) => (t >= T.siphon && t < tPress2 ? ramp(t, T.siphon, tPress2 - 0.25, 'inOut') : 0);
    const tank = (t) => {
      const ph = phase(t);
      if (ph >= 0) return tankL(ph);
      if (t >= T.siphon) return lerp(TK_EMPTY, TK_FULL, refill(t));
      return TK_FULL;
    };

    // ------------------------------------------------------------------ the story's state: bowl level, pipe level, the full down leg
    const bowl = (t) => {
      if (t < T.part) return LW + 0.045 * ramp(t + PRE, 0.5, 3.6, 'inOut');
      if (t < T.flush) return LW + 0.012 * Math.sin(9 * (t - tCant)) * Math.exp(-2.2 * Math.max(0, t - tCant)) * (t > tCant ? 1 : 0);
      if (t < T.drag) return lerp(LW, LHIGH, ramp(t, tDumps - 0.1, tSpills + 0.1, 'inOut'));
      if (t < T.twist) return lerp(LHIGH, LEMPTY, ramp(t, tFalling, tEmpty + 0.05, 'inQuad'));
      if (t < T.loop) return lerp(LEMPTY, LLOW, ramp(t, tAir + 0.05, tBreaks + 0.35, 'inOut'));
      if (t < tPress2) return lerp(LLOW, LW, ramp(t, T.loop + 0.05, tPress2 - 0.15, 'inOut'));
      return LW;
    };
    // the down leg fills from the hump (head) and empties after the break (tail): fractions of the leg
    const tPrimed = tBrim + 0.25;
    const legHead = (t) => (t >= T.spill && t < T.loop ? ramp(t, tFills - 0.1, tPrimed, 'inQuad') : 0);
    const legTail = (t) => (t >= T.spill && t < T.loop ? ramp(t, tBreaks + 0.1, tBreaks + 0.9, 'inQuad') : 0);
    const BIG = 5;
    // water level in the bowl side of the pipe (throat, U, up leg, to the top of the hump)
    const pipeLevel = (t) => {
      const lb = bowl(t);
      if (t < T.spill || t >= T.loop) return lb;
      if (t < tPrimed - 0.3) return lb;
      if (t < tBreaks + 0.05) return lerp(lb, BIG, ramp(t, tPrimed - 0.3, tPrimed));
      return lerp(YCR + R, lb, ramp(t, tBreaks + 0.05, tBreaks + 0.55, 'inOut'));
    };

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const CER = '#e3e6eb', CER_CUT = '#f3f4f6';                   // white ceramic
    const SEAT = '#4a5263', SEAT_CUT = '#6b7487';
    const M = {
      cer: withClip(mat.plastic(CER, 0.32), clipBack),
      cerFront: withClip(mat.plastic(CER, 0.32, { transparent: true }), clipFront),
      seat: withClip(mat.plastic(SEAT, 0.5), clipBack),
      seatFront: withClip(mat.plastic(SEAT, 0.5, { transparent: true }), clipFront),
      inner: withClip(new THREE.MeshStandardMaterial({ color: col('#b4b9c1'), metalness: 0.0, roughness: 0.55, side: THREE.DoubleSide }), clipBack),
      glass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      cerCut: mat.cut(CER_CUT), seatCut: mat.cut(SEAT_CUT),
    };
    M.cer.side = THREE.DoubleSide;
    const fronts = [M.cerFront, M.seatFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const rig = new THREE.Group(); scene.add(rig);
    const triple = (parent, make, back, front) => { parent.add(make(back)); parent.add(make(front)); parent.add(noShadow(make(M.glass))); };
    const vLathe = (parent, profile, x, y, back, cutM, front) => {
      const g = P.latheCut(profile, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 80 });
      g.position.set(x, y, 0); parent.add(g);
      const pts = profile.map(([rr, yy]) => new THREE.Vector2(rr, yy)); pts.push(pts[0].clone());
      for (const m of [front, M.glass]) {
        const h = P.mesh(new THREE.LatheGeometry(pts, 80, -Math.PI / 2, Math.PI), m); h.position.set(x, y, 0);
        if (m === M.glass) noShadow(h); parent.add(h);
      }
    };

    // ================================================================== BOWL + SEAT
    {
      const wall = [[r, YBB], ...BOUT.slice().reverse(), [RLIP, YRIM], [RLIP, YLIP], [0.67, YLIP], ...BIN.slice().reverse()];
      const prof = []; for (const p of wall) { const q = prof[prof.length - 1]; if (!q || Math.hypot(q[0] - p[0], q[1] - p[1]) > 1e-4) prof.push(p); }
      if (Math.hypot(prof[0][0] - prof[prof.length - 1][0], prof[0][1] - prof[prof.length - 1][1]) < 1e-4) prof.pop();
      vLathe(rig, prof, XB, 0, M.cer, M.cerCut, M.cerFront);
      // the seat: a flat ring on the rim
      vLathe(rig, [[0.6, YLIP], [0.8, YLIP], [0.8, YLIP + 0.05], [0.6, YLIP + 0.05]], XB, 0, M.seat, M.seatCut, M.seatFront);
    }

    // ================================================================== TRAPWAY (the bent pipe)
    const pipeSegs = 420;
    triple(rig, (m) => P.mesh(new THREE.TubeGeometry(pipe, pipeSegs, R, 40, false), m), M.cer, M.cerFront);
    rig.add(P.mesh(new THREE.TubeGeometry(pipe, pipeSegs, r, 40, false), M.inner));
    // cut faces; the hump gets its own material so it can light up when it is named
    const humpCut = mat.cut(CER_CUT); humpCut.emissive = col(C.accent); humpCut.emissiveIntensity = 0;
    const uH0 = segCrest.L0 / pipe.L, uH1 = (segCrest.L0 + segCrest.len) / pipe.L;
    const cutBands = (u0, u1, m) => {
      const g = new THREE.Group();
      for (const s of [1, -1]) { const mm = P.mesh(new THREE.ShapeGeometry(bandShape(u0, u1, s * r, s * R), 1), m, { cast: false }); mm.position.z = 0.001; g.add(mm); }
      return g;
    };
    rig.add(cutBands(0, uH0, M.cerCut));
    rig.add(cutBands(uH0, uH1, humpCut));
    rig.add(cutBands(uH1, 1, M.cerCut));
    // the floor drain: a dark stub and a flange
    {
      const drainM = withClip(mat.plastic('#3a4150', 0.6), clipBack); drainM.side = THREE.DoubleSide;
      const dFront = withClip(mat.plastic('#3a4150', 0.6, { transparent: true }), clipFront); fronts.push(dFront);
      vLathe(rig, [[R, YF + 0.02], [R + 0.09, YF + 0.02], [R + 0.09, YFLOOR], [R, YFLOOR]], XO, 0, drainM, mat.cut('#5c6475'), dFront);
    }

    // ================================================================== TANK (walls, flush valve, flapper, handle, fill valve)
    {
      const wallBox = (x0, y0, x1, y1, z0, z1) => (m) => { const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, 0.015); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
      const walls = [
        [TX0, TY0, TX0 + TW, TY1, -TZ, TZ], [TX1 - TW, TY0, TX1, TY1, -TZ, TZ],                          // front, back
        [TX0, TY0, VX - VR, TY0 + TW, -TZ, TZ], [VX + VR, TY0, TX1, TY0 + TW, -TZ, TZ],                   // floor, with the valve opening
        [TX0 - 0.02, TY1, TX1 + 0.02, TY1 + 0.06, -TZ - 0.02, TZ + 0.02],                                // lid
        [TX0, TY0, TX1, TY1, -TZ, -TZ + TW], [TX0, TY0, TX1, TY1, TZ - TW, TZ],                           // sides
      ];
      walls.forEach(([x0, y0, x1, y1, z0, z1]) => triple(rig, wallBox(x0, y0, x1, y1, z0, z1), M.cer, M.cerFront));
      rig.add(P.cutFace([[TX0, TY0, TX0 + TW, TY1], [TX1 - TW, TY0, TX1, TY1], [TX0, TY0, VX - VR, TY0 + TW], [VX + VR, TY0, TX1, TY0 + TW],
        [TX0 - 0.02, TY1, TX1 + 0.02, TY1 + 0.06]], M.cerCut, 0.002));
    }
    // the passage from the tank into the bowl's rim
    const chanPts = [V3(VX, TY0 + 0.02), V3(VX, 0.56), V3(0.32, 0.5), V3(0.13, 0.47)];
    const chanCurve = new THREE.CatmullRomCurve3(chanPts, false, 'catmullrom', 0.4);
    triple(rig, (m) => P.mesh(new THREE.TubeGeometry(chanCurve, 60, VR + 0.02, 28, false), m), M.cer, M.cerFront);
    rig.add(P.mesh(new THREE.TubeGeometry(chanCurve, 60, VR - 0.005, 28, false), M.inner));
    // flush valve seat (a short ring) and the flapper (rubber, hinged on its back edge)
    const ringM = withClip(mat.metal('#aeb5bf', 0.3), clipBack); ringM.side = THREE.DoubleSide;
    const ringF = withClip(mat.metal('#aeb5bf', 0.3, { transparent: true }), clipFront); fronts.push(ringF);
    vLathe(rig, [[VR, TY0 + TW], [VR + 0.025, TY0 + TW], [VR + 0.025, TY0 + TW + 0.035], [VR, TY0 + TW + 0.035]], VX, 0, ringM, mat.cut('#cfd4db'), ringF);
    const flapHinge = new THREE.Group(); flapHinge.position.set(VX + VR + 0.03, TY0 + TW + 0.05, 0); rig.add(flapHinge);
    const flapper = P.cylinder(VR + 0.03, 0.03, mat.rubber('#2b2f36'), { segments: 48 }); flapper.position.set(-(VR + 0.03), 0, 0); flapHinge.add(flapper);
    // fill valve: a column with a float cup; its top sprays the refill
    const FVX = 0.76;
    const fillCol = P.cylinder(0.028, 0.62, mat.plastic('#8b929d', 0.5)); fillCol.position.set(FVX, TY0 + TW + 0.31, -0.05); rig.add(fillCol);
    const floatCup = P.cylinder(0.055, 0.12, mat.plastic('#6d7480', 0.5)); rig.add(floatCup);
    // handle: lever outside the front wall; arm inside; chain down to the flapper
    const handlePivot = new THREE.Group(); handlePivot.position.set(TX0, HY, 0.3); rig.add(handlePivot);
    const lever = P.box(0.2, 0.04, 0.05, mat.metal('#c9ced6', 0.22), 0.015); lever.position.set(-0.1, 0, 0); handlePivot.add(lever);
    const armPivot = new THREE.Group(); armPivot.position.set(TX0 + TW, HY, 0.02); rig.add(armPivot);
    const arm = P.box(0.3, 0.025, 0.025, mat.metal('#9aa1ab', 0.3), 0.01); arm.position.set(0.15, 0, 0); armPivot.add(arm);
    const chainM = mat.metal('#8b929d', 0.35);
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), chainM); rig.add(chain);

    // ================================================================== WATER
    const liqMat = (planes) => { const m = withClip(mat.liquid(C.cold, 0.55), planes); m.side = THREE.DoubleSide; m.depthWrite = false; m.emissiveIntensity = 0.15; return m; };
    const planeBowl = new THREE.Plane(V3(0, -1, 0), 0), planePipe = new THREE.Plane(V3(0, -1, 0), 0), planeTank = new THREE.Plane(V3(0, -1, 0), 0);
    const waterMats = [];
    // the bowl
    {
      const pts = [new THREE.Vector2(0, YBB), ...BIN.map(([rr, yy]) => new THREE.Vector2(rr - 0.004, yy)), new THREE.Vector2(0, YRIM)];
      const m = liqMat([clipBack[0], planeBowl]); waterMats.push(m);
      const g = P.mesh(new THREE.LatheGeometry(pts, 80, Math.PI / 2, Math.PI), m, { cast: false }); g.position.x = XB; g.renderOrder = 3; rig.add(g);
      const half = BIN.map(([rr, yy]) => new THREE.Vector2(XB + rr - 0.004, yy));
      const shape = new THREE.Shape([...half, ...half.slice().reverse().map((v) => new THREE.Vector2(2 * XB - v.x, v.y))]);
      const cm = liqMat([planeBowl]); waterMats.push(cm);
      const c = P.mesh(new THREE.ShapeGeometry(shape, 1), cm, { cast: false }); c.position.z = 0.003; c.renderOrder = 4; rig.add(c);
    }
    // the pipe up to the top of the hump (level-clipped)
    const pipeA = liqMat([clipBack[0], planePipe]), pipeACut = liqMat([planePipe]); waterMats.push(pipeA, pipeACut);
    { const b = P.mesh(new THREE.TubeGeometry(subCurve(0, uTop), 260, r - 0.004, 32, false), pipeA, { cast: false }); b.renderOrder = 3; rig.add(b);
      const c = P.mesh(new THREE.ShapeGeometry(bandShape(0, uTop, r - 0.002, -(r - 0.002)), 1), pipeACut, { cast: false }); c.position.z = 0.003; c.renderOrder = 4; rig.add(c); }
    // the down leg (grown along the path)
    const LEG_TUB = 160, LEG_RAD = 32;
    const pipeB = liqMat([clipBack[0]]), pipeBCut = liqMat([]); waterMats.push(pipeB, pipeBCut);
    const legBody = P.mesh(new THREE.TubeGeometry(subCurve(uTop, 1), LEG_TUB, r - 0.004, LEG_RAD, false), pipeB, { cast: false }); legBody.renderOrder = 3; rig.add(legBody);
    const legCut = P.mesh(ribbon(uTop, 1, r - 0.002, LEG_TUB), pipeBCut, { cast: false }); legCut.position.z = 0.003; legCut.renderOrder = 4; rig.add(legCut);
    const showLeg = (a, b) => {
      const ok = b - a > 0.004; legBody.visible = ok; legCut.visible = ok; if (!ok) return;
      const s0 = Math.floor(a * LEG_TUB), s1 = Math.ceil(b * LEG_TUB);
      legBody.geometry.setDrawRange(s0 * LEG_RAD * 6, (s1 - s0) * LEG_RAD * 6);
      legCut.geometry.setDrawRange(s0 * 6, (s1 - s0) * 6);
    };
    // the tank's water
    const tankM = liqMat([clipBack[0], planeTank]), tankCut = liqMat([planeTank]); waterMats.push(tankM, tankCut);
    { const ix0 = TX0 + TW + 0.003, ix1 = TX1 - TW - 0.003, iy0 = TY0 + TW + 0.002, iz = TZ - TW - 0.003;
      const b = P.mesh(new THREE.BoxGeometry(ix1 - ix0, TY1 - iy0, 2 * iz), tankM, { cast: false }); b.position.set((ix0 + ix1) / 2, (iy0 + TY1) / 2, 0); b.renderOrder = 3; rig.add(b);
      rig.add(Object.assign(P.cutFace([[ix0, iy0, ix1, TY1]], tankCut, 0.003), { renderOrder: 4 })); }
    // surfaces
    const surfMat = mat.emissive(C.cold, 1.25); surfMat.transparent = true; surfMat.opacity = 0.4; surfMat.depthWrite = false;
    const halfDisc = new THREE.CircleGeometry(1, 48, 0, Math.PI); halfDisc.rotateX(-Math.PI / 2);
    const bowlSurf = new THREE.Mesh(halfDisc, surfMat); bowlSurf.renderOrder = 5; rig.add(bowlSurf);
    const tankSurf = new THREE.Mesh(new THREE.PlaneGeometry(TX1 - TX0 - 2 * TW - 0.01, TZ - TW).rotateX(-Math.PI / 2), surfMat); tankSurf.renderOrder = 5; rig.add(tankSurf);
    const polyA = offsetPts(0, uTop, r, 260).concat(offsetPts(0, uTop, -r, 260).reverse());
    const centre = []; for (let i = 0; i <= 600; i++) centre.push(pipe.xy(i / 600 * uTop));
    const intervals = (poly, y) => {
      const xs = [];
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if ((a.y - y) * (b.y - y) < 0) xs.push(a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)); }
      xs.sort((p, q) => p - q);
      const out = []; for (let i = 0; i + 1 < xs.length; i += 2) out.push([xs[i], xs[i + 1]]);
      return out;
    };
    const depthAt = (x, y) => { let d = 1e9; for (const [cx, cy] of centre) d = Math.min(d, Math.hypot(cx - x, cy - y)); return Math.sqrt(Math.max(0, r * r - d * d)); };
    const pipeSurfs = []; for (let i = 0; i < 3; i++) { const s = new THREE.Mesh(halfDisc, surfMat); s.renderOrder = 5; rig.add(s); pipeSurfs.push(s); }

    // ------------------------------------------------------------------ flows
    const stream = (curve, { count = 40, size = 0.024, color = C.cold, intensity = 2.0 } = {}) => {
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 12, 8), mat.emissive(color, intensity), count);
      inst.frustumCulled = false; inst.material.transparent = true;
      const d = new THREE.Object3D(), p = new THREE.Vector3();
      inst.update = (t, { speed = 0.4, lo = 0, hi = 1, phase: ph = 0 } = {}) => {
        let any = false;
        for (let i = 0; i < count; i++) {
          const u = (((i / count + t * speed + ph) % 1) + 1) % 1;
          curve.getPointAt(u, p); d.position.copy(p);
          const on = u >= lo && u <= hi;
          const edge = Math.min((u - lo) / 0.04, (hi - u) / 0.04, 1);
          d.scale.setScalar(on ? Math.max(0.0001, edge) : 0.0001); if (on) any = true;
          d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
        }
        inst.instanceMatrix.needsUpdate = true; inst.visible = any;
      };
      return inst;
    };
    // the pour: tank → valve → passage → into the bowl at the rim → down the bowl wall into the pool
    const pourPath = (s) => new THREE.CatmullRomCurve3([
      V3(VX + 0.12 * s, TK_FULL - 0.25, 0.03), V3(VX + 0.02 * s, TY0 + 0.12, 0.03), V3(VX + 0.015 * s, 0.56, 0.03), V3(0.32, 0.5 + 0.015 * s, 0.03),
      V3(0.1, 0.45 + 0.01 * s, 0.03), V3(-0.02, 0.3, 0.03), V3(-0.12 - 0.02 * s, 0.05, 0.03), V3(-0.25 - 0.03 * s, -0.1, 0.03), V3(-0.45 - 0.05 * s, -0.25, 0.03),
    ], false, 'catmullrom', 0.3);
    const pours = [1, -1].map((s) => { const f = stream(pourPath(s), { count: 46, size: 0.024 }); f.renderOrder = 9; rig.add(f); return f; });
    // the run through the pipe: from the pool, down the throat, round the U, over the hump, down to the drain
    const runPath = (s) => {
      const pts = [V3(XB - 0.15 * s, -0.22, 0.03), V3(XB + 0.01 * s, YBB + 0.02, 0.03)];
      for (let i = 1; i <= 80; i++) {
        const u = i / 80; const [x, y] = pipe.xy(u); const [x2, y2] = pipe.xy(Math.min(1, u + 1e-3)); const [x1, y1] = pipe.xy(u - 1e-3);
        let tx = x2 - x1, ty = y2 - y1; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l;
        pts.push(V3(x - ty * 0.04 * s, y + tx * 0.04 * s, 0.03));
      }
      pts.push(V3(XO + 0.03 * s, YFLOOR - 0.12, 0.03));
      return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    };
    const runCurves = [1, -1].map(runPath);
    const runs = runCurves.map((c) => { const f = stream(c, { count: 64, size: 0.024 }); f.renderOrder = 9; rig.add(f); return f; });
    // where the top of the hump falls on the run path (for the spill)
    const uRunTop = (() => { const p = new THREE.Vector3(); let best = 0, bd = 1e9; for (let i = 0; i <= 400; i++) { runCurves[0].getPointAt(i / 400, p); const d = Math.hypot(p.x - XC, p.y - YCR); if (d < bd) { bd = d; best = i / 400; } } return best; })();
    // refill: a trickle from the fill valve into the tank, and from the passage down into the bowl
    const fillStream = stream(new THREE.CatmullRomCurve3([V3(FVX, TY0 + TW + 0.64, -0.05), V3(FVX + 0.02, TY0 + 0.45, 0.0), V3(FVX + 0.01, TY0 + 0.1, 0.02)]), { count: 14, size: 0.018 });
    fillStream.renderOrder = 9; rig.add(fillStream);
    const bowlFill = stream(pourPath(0), { count: 24, size: 0.018 }); bowlFill.renderOrder = 9; rig.add(bowlFill);
    // air: down the throat, round the U, up and over the hump
    const airCurve = (() => {
      const pts = [V3(XB - 0.02, YBB + 0.18, 0.04), V3(XB, YBB + 0.02, 0.04)];
      for (let i = 1; i <= 60; i++) { const u = i / 60 * (uTop + 0.03); const [x, y] = pipe.xy(u); const [x2, y2] = pipe.xy(u + 1e-3); const [x1, y1] = pipe.xy(u - 1e-3);
        let tx = x2 - x1, ty = y2 - y1; const l = Math.hypot(tx, ty) || 1; tx /= l; ty /= l; pts.push(V3(x - ty * 0.05, y + tx * 0.05, 0.04)); }
      return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.3);
    })();
    const airInst = new THREE.InstancedMesh(new THREE.SphereGeometry(0.034, 14, 10), mat.emissive(C.air, 1.9), 14);
    airInst.frustumCulled = false; airInst.material.transparent = true; airInst.material.depthTest = false; airInst.renderOrder = 10; rig.add(airInst);

    // ------------------------------------------------------------------ annotations
    const YELLOW = col(C.accent).multiplyScalar(2.0), RED = col(C.stop).multiplyScalar(2.4);
    const lineMat = mat.emissive(C.accent, 2.0); lineMat.transparent = true; lineMat.depthTest = false;
    const pipeLine = new THREE.Mesh(new THREE.TubeGeometry(subCurve(0, 1), 300, 0.014, 10, false), lineMat); pipeLine.renderOrder = 12; rig.add(pipeLine);
    const pipeLineIdx = pipeLine.geometry.index.count;
    // the level line: still water in the bowl and the pipe stands at the same height, the hump's floor
    const levelMat = mat.glow();
    const lvX0 = XB - rB(LW) + 0.02, lvX1 = XC + 0.05;
    const levelLine = new THREE.Mesh(new THREE.BoxGeometry(1, 0.018, 0.01), levelMat); levelLine.renderOrder = 13; rig.add(levelLine);
    // falling water: an arrow down the leg
    const arrowMat = mat.emissive(C.accent, 2.0); arrowMat.transparent = true; arrowMat.depthTest = false;
    const fallArrow = P.arrow(arrowMat, { shaft: 0.022, head: 0.07, headLength: 0.16 }); fallArrow.renderOrder = 13; fallArrow.traverse((o) => { o.renderOrder = 13; }); rig.add(fallArrow);
    // the break: a red bar with a white core across the top of the hump
    const block = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2 * R + 0.14, 0.01), mat.glow()); block.renderOrder = 13; rig.add(block);
    const blockCoreM = mat.glow(); const blockCore = new THREE.Mesh(new THREE.BoxGeometry(0.016, 2 * R + 0.1, 0.01), blockCoreM); blockCore.renderOrder = 14; rig.add(blockCore);
    block.position.set(XC, YCR, 0.25); blockCore.position.set(XC, YCR, 0.255);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['THE ', ['GURGLE', 'accent']], ['IS A CLUE']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:when') + 0.1, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Hump', anchor: () => V3(XC, YCR + R, 0.05), at: [800, 560], from: tHump, to: T.problem - 0.15 });
    overlay.label({ text: 'Tank', color: C.cold, anchor: () => V3(TX1 - 0.1, 1.2, 0.1), at: [830, 470], from: tTank, to: T.spill - 0.4 });
    overlay.label({ text: 'Siphon', anchor: () => V3(XC, YCR + R, 0.05), at: [800, 560], from: tSiphon, to: T.twist - 0.15 });
    overlay.label({ text: 'Air', color: C.air, anchor: () => V3(XB, YBB + 0.12, 0.05), at: [230, 640], from: tAir + 0.1, to: T.loop - 0.15 });

    // ------------------------------------------------------------------ camera
    const OPEN_SHOT = { center: [-0.08, 0.15, 0], width: 3.5, az: -16, el: 8 };
    const PIPE_SHOT = { center: [-0.05, -0.5, 0], width: 2.35, az: -10, el: 7 };
    const shots = [
      [0, OPEN_SHOT],
      [1.8, { center: [-0.05, 0.12, 0], width: 3.4, az: -11, el: 8 }, 'outCubic'],
      [T.part - 0.2, { center: [-0.04, 0.1, 0], width: 3.38, az: -9, el: 8 }, 'linear'],
      ...whipOut(T.part, { center: [-0.04, 0.1, 0], width: 3.38, az: -8, el: 8 }, 40),
      ...whipIn(T.part, { ...PIPE_SHOT, az: -18 }, -45),
      [tBent + 0.3, PIPE_SHOT, 'inOut'],
      [tHump + 0.3, { center: [0.02, -0.42, 0], width: 2.15, az: -8, el: 7 }, 'inOut'],
      [tStill + 0.2, { center: [-0.12, -0.45, 0], width: 2.0, az: -12, el: 6 }, 'inOut'],
      [T.flush - 0.2, { center: [-0.1, -0.46, 0], width: 1.98, az: -8, el: 6 }, 'linear'],
      ...whipOut(T.flush, { center: [-0.1, -0.46, 0], width: 1.98, az: -7, el: 6 }, 40),
      ...whipIn(T.flush, { center: [0.45, 1.02, 0], width: 1.9, az: -20, el: 8 }, -45),
      [tTank + 0.1, { center: [0.42, 0.95, 0], width: 1.95, az: -13, el: 8 }, 'inOut'],
      [tDumps + 0.6, { center: [-0.02, 0.0, 0], width: 2.95, az: -10, el: 8 }, 'inOut'],
      [T.spill - 0.2, { center: [-0.02, -0.02, 0], width: 2.98, az: -8, el: 8 }, 'linear'],
      ...whipOut(T.spill, { center: [-0.02, -0.02, 0], width: 2.98, az: -7, el: 8 }, 40),
      ...whipIn(T.spill, { center: [0.2, -0.52, 0], width: 1.8, az: -18, el: 6 }, -45),
      [tSpills + 0.3, { center: [0.22, -0.53, 0], width: 1.8, az: -11, el: 6 }, 'inOut'],
      [tBrim, { center: [0.25, -0.55, 0], width: 2.0, az: -9, el: 6 }, 'inOut'],
      [T.drag + 0.4, { center: [0.05, -0.5, 0], width: 2.4, az: -10, el: 7 }, 'inOut'],
      [T.payoff - 0.2, { center: [-0.05, -0.45, 0], width: 2.5, az: -7, el: 7 }, 'linear'],
      ...whipOut(T.payoff, { center: [-0.05, -0.45, 0], width: 2.5, az: -6, el: 7 }, 40),
      ...whipIn(T.payoff, { center: [-0.4, -0.48, 0], width: 1.85, az: -18, el: 8 }, -45),
      [tEmpty + 0.2, { center: [-0.42, -0.52, 0], width: 1.8, az: -10, el: 8 }, 'inOut'],
      [tSiphon + 0.3, { center: [-0.08, -0.5, 0], width: 2.45, az: -11, el: 7 }, 'inOut'],
      [T.twist - 0.2, { center: [-0.05, -0.5, 0], width: 2.45, az: -8, el: 7 }, 'linear'],
      ...whipOut(T.twist, { center: [-0.05, -0.5, 0], width: 2.45, az: -7, el: 7 }, 40),
      ...whipIn(T.twist, { center: [-0.3, -0.62, 0], width: 1.9, az: -18, el: 6 }, -45),
      [tAir + 0.5, { center: [-0.25, -0.6, 0], width: 1.85, az: -11, el: 6 }, 'inOut'],
      [tBreaks + 0.2, { center: [0.15, -0.5, 0], width: 1.85, az: -9, el: 6 }, 'inOut'],
      [T.loop - 0.2, { center: [0.13, -0.5, 0], width: 1.88, az: -7, el: 6 }, 'linear'],
      ...whipOut(T.loop, { center: [0.13, -0.5, 0], width: 1.88, az: -6, el: 6 }, 40, 0.16),
      ...whipIn(T.loop, { center: [-0.06, 0.1, 0], width: 3.4, az: -10, el: 8 }, -45),
      [T.end, OPEN_SHOT, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const pv = new THREE.Vector3(), pa = new THREE.Vector3(), pb = new THREE.Vector3(), dO = new THREE.Object3D();

    function update(t) {
      stage.floor.position.y = YFLOOR;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tBreaks + 0.05, 0.03) + shake(t, tCant + 0.15, 0.012, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.6, [3.4, 7.5, 7]);

      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

      // the flush mechanism (handle, arm, chain, flapper, tank)
      const ph = phase(t);
      const ha = ph >= 0 ? handleA(ph) : 0, fa = ph >= 0 ? flapA(ph) : 0;
      handlePivot.rotation.z = ha;                  // the lever tip goes down
      armPivot.rotation.z = ha;                     // the arm inside lifts
      flapHinge.rotation.z = -fa;                   // the flapper swings up about its back edge
      pa.set(TX0 + TW + 0.3 * Math.cos(ha), HY + 0.3 * Math.sin(ha), 0.02);
      flapper.updateMatrixWorld(true);
      pb.set(-(VR + 0.03) * 0.75, 0.016, 0); flapHinge.updateMatrixWorld(true); flapHinge.localToWorld(pb);
      chain.position.copy(pa).add(pb).multiplyScalar(0.5);
      chain.scale.set(1, pa.distanceTo(pb), 1);
      chain.quaternion.setFromUnitVectors(V3(0, 1, 0), pv.copy(pa).sub(pb).normalize());
      const tl = tank(t);
      planeTank.constant = tl;
      tankSurf.position.set((TX0 + TX1) / 2, tl, -(TZ - TW) / 2);
      floatCup.position.set(FVX, Math.min(TY0 + TW + 0.55, tl - 0.04), -0.05);

      // the bowl
      const lb = bowl(t);
      planeBowl.constant = lb;
      bowlSurf.visible = lb > YBB + 0.003;
      if (bowlSurf.visible) { const rr = rB(lb) - 0.006; bowlSurf.position.set(XB, lb, 0); bowlSurf.scale.set(rr, 1, rr); }

      // the pipe: level-clipped up to the top of the hump, and the down leg
      const la = pipeLevel(t);
      planePipe.constant = la;
      pipeSurfs.forEach((m) => { m.visible = false; });
      if (la < YCR + r) {
        intervals(polyA, la).forEach(([x0, x1], i) => {
          if (i >= pipeSurfs.length) return;
          if (x1 < XB + r + 0.01 && x0 > XB - r - 0.01 && la > YBB) return;   // inside the bowl: the bowl's surface covers it
          const m = pipeSurfs[i], hx = (x1 - x0) / 2, zr = Math.max(0.02, depthAt((x0 + x1) / 2, la));
          m.visible = hx > 0.005; m.position.set((x0 + x1) / 2, la, 0); m.scale.set(hx, 1, zr);
        });
      }
      showLeg(legTail(t), legHead(t));

      // water glow: the pipe full to the brim, the falling water
      const wg = 0.15 + 0.5 * pulse(t, tSits + 0.1, 0.5) + 0.7 * pulse(t, tBrim + 0.2, 0.6) + 0.5 * window01(t, tSiphon - 0.1, T.twist, 0.2, 0.3);
      waterMats.forEach((m) => { m.emissiveIntensity = wg; m.opacity = 0.55 + 0.15 * Math.min(1, wg); });
      surfMat.opacity = 0.4 + 0.2 * Math.min(1, wg - 0.15);

      // the pour from the tank into the bowl
      const pr = ph >= 0 ? pouring(ph) : 0;
      const phT = ph >= 0 ? ph : 0;
      pours.forEach((f, i) => { f.update(t, { speed: 0.5, lo: clamp((phT - 2.9) * 0.6), hi: clamp((phT - 0.1) * 0.9), phase: i * 0.5 / 46 }); f.material.opacity = 1; if (pr < 0.01) f.visible = false; });

      // the run through the pipe
      let rlo = 0, rhi = 0, rsp = 0.32;
      if (t >= T.spill && t < T.drag) { rlo = uRunTop - 0.03; rhi = clamp(uRunTop + (t - tSpills) * 0.5); rsp = 0.3; }
      else if (t >= T.drag && t < T.twist) { rlo = 0; rhi = 1; rsp = t < T.siphon ? 0.42 : 0.3; }
      else if (t >= T.twist && t < T.loop) { rlo = ramp(t, tBreaks, tBreaks + 0.8) * 0.97; rhi = t < tBreaks + 0.8 ? 1 : 0; rsp = 0.26; }
      runs.forEach((f, i) => { f.update(t, { speed: rsp * 0.55, lo: rlo, hi: rhi, phase: i * 0.5 / 64 }); if (rhi <= rlo + 0.001) f.visible = false; });

      // refill trickles
      const rf = (t >= T.siphon && t < tPress2 - 0.1) ? ramp(t, T.siphon + 0.2, T.siphon + 0.6) * (1 - ramp(t, tPress2 - 0.5, tPress2 - 0.1)) : 0;
      fillStream.update(t, { speed: 0.9, lo: 0, hi: 1 }); fillStream.material.opacity = rf; if (rf < 0.01) fillStream.visible = false;
      const bf = (t >= T.loop && t < tPress2) ? ramp(t, T.loop, T.loop + 0.3) * (1 - ramp(t, tPress2 - 0.4, tPress2 - 0.05)) : 0;
      bowlFill.update(t, { speed: 0.55, lo: 0.25, hi: 1 }); bowlFill.material.opacity = bf; if (bf < 0.01) bowlFill.visible = false;

      // air bubbles: in at the bottom of the bowl, over the hump on "breaks"
      const airOn = t >= tAir && t < T.loop;
      airInst.visible = airOn;
      if (airOn) {
        const dur = tBreaks - tAir;
        for (let i = 0; i < 14; i++) {
          const u = (t - tAir) / dur - i * 0.07;
          if (u < 0 || u > 1.25) { dO.scale.setScalar(0.0001); }
          else { airCurve.getPointAt(Math.min(1, u), pv); dO.position.copy(pv); if (u > 1) dO.position.y += (u - 1) * 0.6; dO.scale.setScalar(Math.min(1, u / 0.05) * (0.8 + 0.25 * Math.sin(i * 2.1 + t * 9)) * (1 - clamp((u - 1) / 0.25))); }
          dO.updateMatrix(); airInst.setMatrixAt(i, dO.matrix);
        }
        airInst.instanceMatrix.needsUpdate = true;
        airInst.material.opacity = 1 - ramp(t, tGurgle + 0.3, T.loop - 0.1);
      }

      // the hump lights up when it is named
      humpCut.emissiveIntensity = 0.3 * pulse(t, tHump + 0.15, 0.45);
      // the bent pipe traced (part) and the siphon traced (siphon)
      const tr1 = (t >= T.part && t < T.problem) ? ramp(t, tBent - 0.1, tBent + 0.05) * (1 - ramp(t, T.problem - 0.45, T.problem - 0.1)) : 0;
      const tr2 = (t >= T.siphon && t < T.twist) ? ramp(t, tSiphon - 0.1, tSiphon + 0.05) * (1 - ramp(t, T.twist - 0.4, T.twist - 0.1)) : 0;
      const grow = t < T.siphon ? ramp(t, tBent - 0.05, tBent + 0.9, 'inOut') : ramp(t, tSiphon - 0.05, tSiphon + 0.8, 'inOut');
      pipeLine.visible = tr1 + tr2 > 0.01;
      pipeLine.geometry.setDrawRange(0, Math.max(3, Math.floor(pipeLineIdx * Math.max(0.03, grow) / 3) * 3));
      lineMat.color.copy(YELLOW).multiplyScalar((1 + 0.5 * pulse(t, tHump + 0.12, 0.4) + 0.5 * pulse(t, tSiphon + 0.15, 0.4)) / 2.0);
      lineMat.opacity = 0.85 * (tr1 + tr2);

      // the level line (problem)
      const lv = (t >= T.problem && t < T.flush) ? ramp(t, tCant - 0.15, tCant + 0.1) * (1 - ramp(t, T.flush - 0.5, T.flush - 0.15)) : 0;
      levelLine.visible = lv > 0.01;
      const lvGrow = ramp(t, tCant - 0.15, tCant + 0.45, 'inOut');
      levelLine.scale.x = Math.max(0.001, (lvX1 - lvX0) * lvGrow); levelLine.position.set(lvX0 + (lvX1 - lvX0) * lvGrow / 2, LW + 0.003, 0.22);
      levelMat.color.copy(YELLOW).multiplyScalar(1 + 0.5 * pulse(t, tCant + 0.45, 0.4)); levelMat.opacity = 0.95 * lv;

      // the falling water (drag): an arrow running down beside the leg
      const fw = (t >= T.drag && t < T.payoff) ? ramp(t, tFalling - 0.1, tFalling + 0.15) * (1 - ramp(t, T.payoff - 0.4, T.payoff - 0.1)) : 0;
      const fy = YCR - 0.15 - 0.45 * ((((t - tFalling) * 0.7) % 1 + 1) % 1);
      fallArrow.setFromTo([XO + R + 0.1, fy + 0.3, 0.2], [XO + R + 0.1, fy - 0.12, 0.2], fw > 0.01 ? 1 : 0);
      arrowMat.opacity = fw;

      // the break (twist)
      const bk = (t >= T.twist && t < T.loop) ? ramp(t, tBreaks - 0.05, tBreaks + 0.08) * (1 - ramp(t, T.loop - 0.4, T.loop - 0.1)) : 0;
      block.visible = bk > 0.01; blockCore.visible = bk > 0.01;
      block.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tBreaks + 0.05, 0.4)); block.material.opacity = 0.9 * bk;
      blockCoreM.color.setScalar(1.6); blockCoreM.opacity = 0.95 * bk;

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -18, { dur: T.part - 0.3 });                   // the tank pouring under the hook
    cutWhoosh(T.part);
    SND(tBent, 'slide', -15, { dur: 0.9 });
    SND(tHump + 0.05, 'pop', -12);
    SND(tStill + 0.05, 'tick', -13, { pitch: 0.9 });
    SND(tCant + 0.15, 'click', -11, { pitch: 0.85 });
    SND(tSits + 0.05, 'tick', -12, { pitch: 1.1 });
    cutWhoosh(T.flush);
    SND(tPress + 0.02, 'click', -9, { pitch: 1.0 });                  // the handle
    SND(tPress + 0.2, 'thunk', -14);                                  // the flapper lifts
    SND(tTank, 'pop', -12, { pitch: 0.95 });
    SND(tDumps, 'whoosh', -13, { dur: 2.4 });
    cutWhoosh(T.spill);
    SND(tSpills + 0.1, 'slide', -14, { dur: 0.8 });
    SND(tFills, 'whoosh', -15, { dur: tPrimed - tFills });
    SND(cue('spill.end') + 0.03, 'clunk', -10);                         // full to the brim
    SND(tFalling, 'whoosh', -14, { dur: 2.0, reverse: true });
    SND(tDrags + 0.05, 'tick', -11, { pitch: 1.0 });
    SND(cue('drag.end') - 0.2, 'tick', -12, { pitch: 1.2 });
    cutWhoosh(T.payoff);
    SND(tSucked, 'whoosh', -12, { dur: 0.9 });
    SND(cue('payoff.end') + 0.05, 'ding', -10);
    SND(tSiphon, 'pop', -12);
    SND(tSiphon + 0.1, 'slide', -16, { dur: 0.8 });
    SND(tHose + 0.1, 'tick', -13, { pitch: 1.1 });
    cutWhoosh(T.twist);
    SND(tAir + 0.1, 'pop', -13, { pitch: 1.3 });
    SND(tAir + 0.35, 'pop', -14, { pitch: 1.15 });
    SND(tBreaks + 0.05, 'thunk', -7); SND(tBreaks + 0.08, 'buzz', -16);
    [0, 0.13, 0.24, 0.37, 0.52].forEach((d, i) => SND(cue('twist.end') + 0.02 + d, 'pop', -11 - i, { pitch: 0.75 - 0.05 * i }));   // the gurgle
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'whoosh', -19, { dur: tPress2 - T.loop - 0.3 });  // refilling
    SND(tPress2 + 0.02, 'click', -10, { pitch: 1.0 });

    return { update, sounds };
  },
};
