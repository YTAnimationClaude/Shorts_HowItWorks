// Episode 014 — why escalator steps never fold: two wheel tracks keep every step level.
// One model of an escalator's top end, seen from the side through a glass side panel: the step band comes up the
// 30° slope, curves onto the flat, slides under the comb at the landing, turns round the drive sprocket and runs
// back underneath upside down. Every step is one rigid wedge with two pairs of wheels: the front wheels (blue) sit
// on the step chain and run on the front track; the back wheels (orange) run on their own back track. The back
// track is the front track's path shifted by the fixed axle-to-axle offset, so every step stays level the whole way;
// round the turnaround the step turns over smoothly and the back track follows the wheel it guides.
// Two views joined by whip-pans: a three-quarter view from the stairs (A) and a side view through the glass (B).
// The riser of each step is an arc of radius = pitch round the front edge of the step behind, so the steps slide
// over each other exactly as the slope changes. Everything is a pure function of time; cues from timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), wheels: cue('wheels'), level: cue('level'), stairs: cue('stairs'),
      floor: cue('floor'), payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tFold = cue('hook:fold'), tFlat0 = cue('hook:flat');
    const tWedge = cue('part:wedge') - 0.05, tBends = cue('part:bends');
    const tPStairs = cue('problem:stairs') - 0.05, tPFloor = cue('problem:floor') - 0.05;
    const tWheels = cue('wheels:wheels') - 0.05, tTrack = cue('wheels:track') - 0.05;
    const tTogether = cue('level:together'), tTracks = cue('level:tracks') - 0.05, tLevel = cue('level:level') - 0.05;
    const tSlope = cue('stairs:slope') - 0.05, tStack = cue('stairs:stack'), tStairs = cue('stairs:stairs') - 0.05;
    const tFlattens = cue('floor:flattens') - 0.05, tSlide = cue('floor:slide'), tFloor = cue('floor:floor') + 0.05;
    const tFolds = cue('payoff:folds'), tSlopeP = cue('payoff:slope') - 0.05, tChanges = cue('payoff:changes');
    const tUnder = cue('twist:under') - 0.05, tBack = cue('twist:back') - 0.05, tUpside = cue('twist:upside') - 0.05;

    // ------------------------------------------------------------------ dimensions (1 unit = 1 m)
    const PI = Math.PI;
    const PT = 0.4;                          // step pitch (chain length per step)
    const HW = 0.5;                          // half the step width
    const ANG = PI / 6, CA = Math.cos(ANG), SA = Math.sin(ANG);
    const RT = 1.5, LARC = RT * ANG;         // upper transition curve (slope -> flat)
    const XS = 1.7;                          // the sprocket's axis x (end of the top flat)
    const RS = (9 * PT) / (2 * PI);          // sprocket pitch radius: nine steps round
    const R2 = RT - 2 * RS;                  // return curve (parallel to the upper one)
    const S1 = XS, S2 = XS + PI * RS, S3 = S2 + XS, S4 = S3 + R2 * ANG;
    const A0 = [-RT * SA, -RT + RT * CA], A0r = [-R2 * SA, -RT + R2 * CA];
    const S_A = -4.2, S_B = S4 + 3.0;        // the drawn part of the step band
    const XC = 0.95;                         // comb tips (steps go under the landing here)
    const TY = 0.1;                          // tread top above the front axle
    const EF = [0.03, TY];                   // tread front edge (local, front axle = origin)
    const D_BACK = [-0.2, -0.24];            // back-wheel axle relative to the front axle (fixed in the step)
    const RW = 0.048, RWB = 0.044;           // wheel radii
    const Z_FW = 0.565, Z_BW = 0.62, Z_LINK = 0.535, Z_SPR = 0.512;
    const V0 = 0.5;                          // 0.5 m/s

    // ------------------------------------------------------------------ the chain path: front-axle position along chain coordinate s
    function axle(s) {
      if (s < -LARC) { const u = -LARC - s; return [A0[0] - u * CA, A0[1] - u * SA]; }
      if (s < 0) { const a = -s / RT; return [-RT * Math.sin(a), -RT + RT * Math.cos(a)]; }
      if (s < S1) return [s, 0];
      if (s < S2) { const a = (s - S1) / RS; return [XS + RS * Math.sin(a), -RS + RS * Math.cos(a)]; }
      if (s < S3) return [XS - (s - S2), -2 * RS];
      if (s < S4) { const a = (s - S3) / R2; return [-R2 * Math.sin(a), -RT + R2 * Math.cos(a)]; }
      const u = s - S4; return [A0r[0] - u * CA, A0r[1] - u * SA];
    }
    // step rotation: level on top, turns over smoothly round the sprocket, upside down on the return
    const TURN0 = S1, TURN1 = S2 + 0.45;
    const sm5 = (u) => { u = clamp(u); return u * u * u * (u * (u * 6 - 15) + 10); };
    const theta = (s) => -PI * sm5((s - TURN0) / (TURN1 - TURN0));
    const rot = (th, p) => [p[0] * Math.cos(th) - p[1] * Math.sin(th), p[0] * Math.sin(th) + p[1] * Math.cos(th)];
    const backAxle = (s) => { const a = axle(s), d = rot(theta(s), D_BACK); return [a[0] + d[0], a[1] + d[1]]; };
    // slope of the band at s (0 on the flat, ANG on the incline) — how much of a riser shows
    const slopeAt = (s) => (s >= 0 && s < S1 ? 0 : s < -LARC ? ANG : s < 0 ? -s / RT : 0);

    // ------------------------------------------------------------------ the band's motion: one function of time
    const sRaw = (t) => V0 * t;
    const rEnd = ((sRaw(T.end) % PT) + PT) % PT;
    const dLoop = rEnd > PT / 2 ? PT - rEnd : -rEnd;           // tiny correction so the last frame matches frame 0
    const sAt = (t) => sRaw(t) + dLoop * ramp(t, T.loop, T.end, 'inOut');
    // "the step that is at chain position sTarget at time tRef", followed through time
    const follow = (sTarget, tRef) => (t) => sTarget + sAt(t) - sAt(tRef);
    const H1 = follow(-0.95, tWedge + 0.3);       // the wedge: on the slope, into the curve by "bends"
    const H2 = follow(-0.55, tWheels);            // the wheels
    const H3 = follow(-0.55, tLevel);             // level through the curve
    const H4 = follow(-0.2, tFolds);              // payoff
    const H5 = follow(XC + 0.02, tUnder + 0.2);   // slips under the landing
    const H6 = follow(S2 + 0.25, tUpside + 0.25); // upside down on the return

    // ------------------------------------------------------------------ materials
    const M = {
      tread: mat.metal('#a7afbc', 0.34),
      riser: mat.metal('#8d95a3', 0.4),
      frame: mat.darkSteel(),
      fWheel: mat.signal(C.cold, 0.06),
      bWheel: mat.signal(C.hot, 0.06),
      fTrack: mat.signal(C.cold, 0.04),
      bTrack: mat.signal(C.hot, 0.04),
      axleM: mat.metal('#c9ced6', 0.3),
      link: mat.metal('#5b6270', 0.45),
      sprocket: mat.metal('#6c7482', 0.4),
      landing: mat.metal('#9aa2b0', 0.38),
      comb: mat.metal('#b7bec9', 0.3),
      truss: mat.metal('#2b313c', 0.6),
      panelSolid: mat.metal('#8f98a8', 0.34, { transparent: true }),
      panelGhost: mat.ghost(C.ghost, 0.05, 0.5),
      balGlass: mat.glass('#cfe6ff', 0.12),
      handrail: mat.rubber('#1d2028'),
    };
    M.panelSolid.depthWrite = false;
    const box = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.006) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const slab = (parent, outline, z0, z1, m, bevel = 0) => {
      const e = P.extrude(outline, z1 - z0, m, { bevel, center: false }); e.position.z = z0; parent.add(e); return e;
    };
    const zCyl = (r, z0, z1, m, seg = 32) => { const c = P.mesh(new THREE.CylinderGeometry(r, r, z1 - z0, seg), m); c.rotation.x = PI / 2; c.position.z = (z0 + z1) / 2; return c; };

    stage.floor.visible = false;

    // ================================================================== ONE STEP (local frame: front axle at the origin, step level)
    const riserPts = (n = 14) => { const o = []; for (let i = 0; i <= n; i++) { const f = (ANG * i) / n; o.push([EF[0] - PT * Math.cos(f), EF[1] - PT * Math.sin(f)]); } return o; };
    const RISER = riserPts();                                   // from the tread's rear edge down to the riser foot
    const sideOutline = [[0.03, TY], [0.045, 0.03], [0.03, -0.045], [-0.17, -0.285], [-0.235, -0.295], [-0.275, -0.25], ...RISER.slice().reverse()];
    // cleated tread (ridges along the travel direction)
    const PITCH = 0.05, WR = 0.022, NR = 20;
    const ridgeZ = (k) => -HW + PITCH / 2 + PITCH * k;
    const treadOutline = [[-HW, -0.04], [HW, -0.04], [HW, -0.022]];
    for (let k = NR - 1; k >= 0; k--) { const z = ridgeZ(k); treadOutline.push([z + WR / 2, -0.022], [z + WR / 2, 0], [z - WR / 2, 0], [z - WR / 2, -0.022]); }
    treadOutline.push([-HW, -0.022]);
    const treadGeo = new THREE.ExtrudeGeometry(new THREE.Shape(treadOutline.map(([x, y]) => new THREE.Vector2(x, y))), { depth: PT - 0.006, bevelEnabled: false });
    const riserBand = [...RISER, ...RISER.slice().reverse().map(([x, y]) => [x + 0.014, y])];
    const fWheelGeo = new THREE.CylinderGeometry(RW, RW, 0.03, 40), bWheelGeo = new THREE.CylinderGeometry(RWB, RWB, 0.03, 40);
    const linkGeo = new THREE.BoxGeometry(1, 0.034, 0.012);

    const NSTEP = Math.ceil((S_B - S_A) / PT) + 1;
    const steps = [];
    for (let i = 0; i < NSTEP; i++) {
      const g = new THREE.Group(); scene.add(g);
      const tr = P.mesh(treadGeo, M.tread); tr.rotation.y = PI / 2; tr.position.set(-0.367, TY, 0); g.add(tr);
      slab(g, riserBand, -HW + 0.01, HW - 0.01, M.riser);
      for (const z of [-HW, HW - 0.03]) slab(g, sideOutline, z, z + 0.03, M.frame);
      g.add(zCyl(0.016, -Z_FW, Z_FW, M.axleM));                                    // front axle
      const ba = zCyl(0.014, -Z_BW, Z_BW, M.axleM); ba.position.x = D_BACK[0]; ba.position.y = D_BACK[1]; g.add(ba);   // back axle
      for (const s of [1, -1]) {
        const fw = P.mesh(fWheelGeo, M.fWheel); fw.rotation.x = PI / 2; fw.position.set(0, 0, s * Z_FW); g.add(fw);
        const bw = P.mesh(bWheelGeo, M.bWheel); bw.rotation.x = PI / 2; bw.position.set(D_BACK[0], D_BACK[1], s * Z_BW); g.add(bw);
      }
      // chain links from this axle to the next one (placed in world space each frame)
      const links = [1, -1].map((s) => { const l = P.mesh(linkGeo, M.link); l.position.z = s * Z_LINK; scene.add(l); return l; });
      // glow profile of this step: tread top and riser (for "stairs" / "floor")
      const tLine = glowTube([[-0.37, TY + 0.004], [0.03, TY + 0.004]], 0.009); g.add(tLine);
      const rLine = glowTube(RISER.map(([x, y]) => [x, y]), 0.009); g.add(rLine);
      steps.push({ g, links, tLine, rLine });
    }

    // ================================================================== ANNOTATION HELPERS
    function glowTube(pts2, r, z = HW + 0.04, closed = false) {
      const path = new THREE.CurvePath();
      const p3 = pts2.map(([x, y]) => V3(x, y, z));
      for (let i = 0; i + 1 < p3.length; i++) path.add(new THREE.LineCurve3(p3[i], p3[i + 1]));
      if (closed) path.add(new THREE.LineCurve3(p3[p3.length - 1], p3[0]));
      const m = new THREE.Mesh(new THREE.TubeGeometry(path, Math.max(8, p3.length * 4), r, 8, false), mat.glow());
      m.renderOrder = 10; m.visible = false; return m;
    }
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const YEL = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.1), BLUE = col(C.cold).multiplyScalar(2.0), ORANGE = col(C.hot).multiplyScalar(2.0);
    // the outline of one step (follows whichever step is highlighted)
    const outline = new THREE.Group(); scene.add(outline);
    const outlineTube = glowTube(sideOutline, 0.011, HW + 0.05, true); outline.add(outlineTube);
    // the level bar (green) on a step's tread
    const levelBar = glowTube([[-0.62, TY + 0.012], [0.28, TY + 0.012]], 0.012, HW + 0.06); outline.add(levelBar);

    // ================================================================== TRACKS
    // a band offset from a sampled path along its "lower" normal (or both sides for a channel)
    const sample = (fn, s0, s1, n) => { const o = []; for (let i = 0; i <= n; i++) o.push(fn(lerp(s0, s1, i / n))); return o; };
    const normals = (pts, side) => pts.map((p, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
      let nx = ty, ny = -tx;
      if (side === 'down' && ny > 0) { nx = -nx; ny = -ny; }
      if (side === 'out') { /* caller passes the centre */ }
      return [nx, ny];
    });
    const band = (pts, ns, o0, o1) => [...pts.map((p, i) => [p[0] + ns[i][0] * o0, p[1] + ns[i][1] * o0]), ...pts.map((p, i) => [p[0] + ns[i][0] * o1, p[1] + ns[i][1] * o1]).reverse()];
    const tracks = new THREE.Group(); scene.add(tracks);
    const railZ = (zc, w) => [zc - w / 2, zc + w / 2];
    function rail(fn, s0, s1, off, m, zc, n = 120) {
      const pts = sample(fn, s0, s1, n), ns = normals(pts, 'down');
      for (const sgn of [1, -1]) { const [z0, z1] = railZ(sgn * zc, 0.032); slab(tracks, band(pts, ns, off, off + 0.03), z0, z1, m); }
      return pts;
    }
    // front track: up the slope to the sprocket, and back from it underneath
    const fTopPts = rail(axle, S_A - 0.6, S1 - 0.02, RW, M.fTrack, Z_FW);
    rail(axle, S2 + 0.02, S_B + 0.6, RW, M.fTrack, Z_FW);
    // back track: up the slope; a guide channel round the turnaround; back underneath
    const bTopPts = rail(backAxle, S_A - 0.6, TURN0 + 0.02, RWB, M.bTrack, Z_BW);
    {
      const c = [XS, -RS];
      const pts = sample(backAxle, TURN0 - 0.02, TURN1 + 0.02, 120);
      const ns = pts.map(([x, y]) => { const dx = x - c[0], dy = y - c[1], L = Math.hypot(dx, dy) || 1; return [dx / L, dy / L]; });
      for (const sgn of [1, -1]) {
        const [z0, z1] = railZ(sgn * Z_BW, 0.032);
        slab(tracks, band(pts, ns, RWB, RWB + 0.026), z0, z1, M.bTrack);
        slab(tracks, band(pts, ns, -RWB - 0.026, -RWB), z0, z1, M.bTrack);
      }
    }
    rail(backAxle, TURN1 - 0.02, S_B + 0.6, RWB, M.bTrack, Z_BW);
    void fTopPts; void bTopPts;

    // ================================================================== SPROCKET, LANDING, PANELS
    const spr = new THREE.Group(); spr.position.set(XS, -RS, 0); scene.add(spr);
    {
      const holes = []; for (let k = 0; k < 6; k++) { const a = (k / 6) * 2 * PI; holes.push(P.circlePts(0.3 * Math.cos(a), 0.3 * Math.sin(a), 0.085, 28)); }
      const gearOutline = P.gearPts({ teeth: 9, rOuter: RS + 0.04, rRoot: RS - 0.03, toothFrac: 0.42, seg: 3 });
      for (const s of [1, -1]) { const gm = P.extrude(gearOutline, 0.022, M.sprocket, { holes, bevel: 0, center: true }); gm.position.z = s * Z_SPR; spr.add(gm); }
      spr.add(zCyl(0.07, -0.62, 0.62, M.axleM, 40));
    }
    const fixed = new THREE.Group(); scene.add(fixed);
    // landing floor plate over the turnaround, and its comb
    const Y_FL = TY + 0.002, Y_FT = TY + 0.05;
    box(fixed, XC + 0.1, 2.6, Y_FL, Y_FT, -0.72, 0.72, M.landing, 0.006);
    for (let k = 0; k < NR - 1; k++) {
      const zc = ridgeZ(k) + PITCH / 2;
      slab(fixed, [[XC + 0.12, Y_FT], [XC + 0.12, Y_FL], [XC + 0.01, TY - 0.012], [XC, TY - 0.008], [XC + 0.012, TY + 0.004]], zc - 0.008, zc + 0.008, M.comb);
    }
    box(fixed, XC + 0.1, XC + 0.24, Y_FL, Y_FT, -0.62, 0.62, M.comb, 0.006);
    // side panels: the outline of the whole truss (skirt above the treads, enclosure below the return run)
    const top = (s0, s1, dy, n = 60) => sample((s) => { const a = axle(s); return [a[0], a[1] + dy]; }, s0, s1, n);
    const panelOutline = (() => {
      const upper = top(S_A - 1.2, XC - 0.05, TY + 0.16, 80).concat([[XC - 0.02, Y_FT], [2.6, Y_FT]]);
      const lowerRet = sample(axle, S3 - 0.3, S_B + 1.2, 60).map(([x, y]) => [x + 0.36 * SA, y - 0.36 * CA]);
      const lower = [[2.6, -1.62], [0.25, -1.62], ...lowerRet.filter(([x]) => x < 0.25)];
      return [...upper, ...lower];
    })();
    const nearSolid = slab(fixed, panelOutline, 0.7, 0.72, M.panelSolid);
    nearSolid.castShadow = false;
    slab(fixed, panelOutline, 0.7, 0.72, M.panelGhost).traverse((o) => { o.castShadow = false; o.receiveShadow = false; });
    slab(fixed, panelOutline, -0.72, -0.7, M.truss);
    {
      const topB = top(S_A - 1.2, 0.95, 0.95).concat([[1.4, 0.97]]);
      const botB = top(S_A - 1.2, XC - 0.05, TY + 0.16).concat([[XC - 0.02, Y_FT], [1.4, Y_FT]]).reverse();
      const bal = slab(fixed, [...topB, ...botB], -0.705, -0.695, M.balGlass); bal.castShadow = false;
      const railPts = top(S_A - 1.2, 0.95, 1.0, 50).map(([x, y]) => [x, y, -0.7]);
      for (let i = 0; i <= 12; i++) { const a = PI / 2 - (i / 12) * PI; railPts.push([1.4 + 0.13 * Math.cos(a), 0.87 + 0.13 * Math.sin(a), -0.7]); }
      railPts.push([1.22, 0.74, -0.7]);
      fixed.add(P.tube(railPts.map((p) => V3(...p)), 0.032, M.handrail, { segments: 400 }));
    }

    // ================================================================== MORE ANNOTATIONS
    // the chain path itself, drawn as a glowing line from the slope into the flat ("only the slope changes")
    const pathGlowPts = top(-2.4, 0.5, 0, 90);
    const pathGlow = glowTube(pathGlowPts, 0.014, Z_FW + 0.05); scene.add(pathGlow);
    const pathGlowLen = pathGlowPts.length;
    // the return arrow ("rides back down")
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mRet = arrowMat(C.accent);
    const aRet = P.arrow(mRet, { shaft: 0.018, head: 0.05, headLength: 0.11 }); scene.add(aRet);
    aRet.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHERE DO THE'], [['STAIRS', 'accent'], ' GO?']];
    overlay.card({ lines: hookLines, from: 0, to: tFlat0 + 0.6, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    const stepPoint = (H, lp, z) => () => { const s = H(lastT), a = axle(s), r = rot(theta(s), lp); return V3(a[0] + r[0], a[1] + r[1], z); };
    overlay.label({ text: 'Front wheels', color: C.cold, anchor: stepPoint(H2, [0, 0], Z_FW), at: [560, 470], from: tWheels, to: tTrack - 0.1 });
    overlay.label({ text: 'Back wheels', color: C.hot, anchor: stepPoint(H2, D_BACK, Z_BW), at: [310, 1110], from: tWheels + 0.15, to: tTrack - 0.1 });
    const trackPt = (fn, s, off) => () => { const a = fn(s), b = fn(s + 0.01); let tx = b[0] - a[0], ty = b[1] - a[1]; const L = Math.hypot(tx, ty); return V3(a[0] + (ty / L) * (off + 0.015), a[1] - (tx / L) * (off + 0.015), Z_FW + 0.02); };
    overlay.label({ text: 'Front track', color: C.cold, anchor: trackPt(axle, -0.15, RW), at: [600, 1080], from: tTrack, to: T.level - 0.1 });
    overlay.label({ text: 'Back track', color: C.hot, anchor: trackPt(backAxle, -1.05, RWB), at: [300, 1150], from: tTrack + 0.12, to: T.level - 0.1 });

    // ------------------------------------------------------------------ camera
    const posOf = (H, t, lp = [-0.15, -0.05]) => { const s = H(t), a = axle(s), r = rot(theta(s), lp); return [a[0] + r[0], a[1] + r[1], 0]; };
    const A_OPEN = { center: [-0.25, -0.12, 0.0], width: 2.75, az: -38, el: 23 };
    const A_PAY = { center: [-0.2, -0.08, 0.05], width: 2.3, az: -42, el: 26 };
    const B_WIDE = { center: [-0.45, -0.38, 0.1], width: 3.0, az: 5, el: 5 };
    const B_TW = { center: [1.1, -0.55, 0.1], width: 3.0, az: 7, el: 4 };
    const fol = (H, t, width, az, el, dx = 0, dy = 0) => { const p = posOf(H, t); return { center: [p[0] + dx, p[1] + dy, 0.2], width, az, el }; };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.25, { center: [-0.12, -0.06, 0.0], width: 2.35, az: -33, el: 21 }, 'inOut'],
      ...whipOut(T.part, { center: [-0.12, -0.06, 0.0], width: 2.33, az: -32, el: 21 }, 40, 0.18),
      ...whipIn(T.part, fol(H1, T.part + 0.3, 1.45, 8, 6), -45),
      [tWedge, fol(H1, tWedge, 1.3, 10, 6), 'inOut'],
      [tBends, fol(H1, tBends, 1.25, 4, 6), 'linear'],
      [T.problem + 0.2, fol(H1, T.problem + 0.2, 1.3, 2, 6), 'linear'],
      [tPStairs, { center: [-0.5, -0.4, 0.1], width: 2.9, az: 6, el: 6 }, 'inOut'],
      [tPFloor, B_WIDE, 'inOut'],
      [T.wheels + 0.2, { ...B_WIDE, center: [-0.42, -0.36, 0.1], width: 2.95, az: 4 }, 'linear'],
      [tWheels - 0.1, { center: [-0.42, -0.2, 0.2], width: 1.55, az: 12, el: 5 }, 'inOut'],
      [tTrack - 0.2, { center: [-0.5, -0.28, 0.2], width: 1.6, az: 8, el: 4 }, 'inOut'],
      [T.level - 0.05, { center: [-0.55, -0.3, 0.2], width: 1.7, az: 6, el: 4 }, 'linear'],
      [tTracks, fol(H3, tTracks, 1.5, 6, 5), 'inOut'],
      [tLevel, fol(H3, tLevel, 1.4, 3, 5), 'inOut'],
      [T.stairs - 0.1, fol(H3, T.stairs - 0.1, 1.45, 2, 5), 'linear'],
      [tSlope + 0.2, { center: [-1.45, -0.85, 0.15], width: 2.1, az: 14, el: 8 }, 'inOut'],
      [tStairs + 0.4, { center: [-1.3, -0.75, 0.15], width: 2.0, az: 10, el: 8 }, 'linear'],
      [tFlattens + 0.3, { center: [-0.25, -0.1, 0.15], width: 2.15, az: 6, el: 6 }, 'inOut'],
      [T.payoff - 0.2, { center: [-0.15, -0.05, 0.15], width: 2.05, az: 3, el: 6 }, 'linear'],
      ...whipOut(T.payoff, { center: [-0.15, -0.05, 0.15], width: 2.04, az: 2, el: 6 }, -40),
      ...whipIn(T.payoff, A_PAY, 45),
      [T.twist - 0.2, { ...A_PAY, center: [-0.12, -0.06, 0.05], width: 2.2, az: -36 }, 'linear'],
      ...whipOut(T.twist, { ...A_PAY, center: [-0.12, -0.06, 0.05], width: 2.2, az: -35 }, 40),
      ...whipIn(T.twist, B_TW, -45),
      [tBack, { ...B_TW, center: [1.05, -0.6, 0.1], width: 2.9, az: 4 }, 'inOut'],
      [T.loop - 0.2, { ...B_TW, center: [0.9, -0.65, 0.1], width: 2.95, az: 2 }, 'linear'],
      ...whipOut(T.loop, { ...B_TW, center: [0.9, -0.65, 0.1], width: 2.95, az: 1 }, -40, 0.16),
      ...whipIn(T.loop, { center: [-0.2, -0.1, 0.0], width: 2.6, az: -34, el: 22 }, 45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function placeStepAt(g, s) { const a = axle(s); g.position.set(a[0], a[1], 0); g.rotation.z = theta(s); }

    function update(t) {
      lastT = t;
      const s = sAt(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tFloor + 0.1, 0.01, 0.3) + shake(t, tChanges + 0.35, 0.012, 0.3);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(1.8, sh.width * 0.9), [3.4, 7.5, 7]);

      // the glass move: near panel nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
      setOpacity(M.panelSolid, solid); M.panelSolid.depthWrite = false;

      // steps
      const sMod = ((s - S_A) % PT + PT) % PT;
      const hl = [];
      for (let i = 0; i < NSTEP; i++) {
        const si = S_A + sMod + i * PT;
        const st = steps[i];
        st.g.visible = si <= S_B;
        placeStepAt(st.g, si);
        // chain links to the next axle
        const a = axle(si), b = axle(si + PT);
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]);
        for (const l of st.links) { l.visible = st.g.visible && si + PT <= S_B + PT; l.position.x = (a[0] + b[0]) / 2; l.position.y = (a[1] + b[1]) / 2; l.rotation.z = ang; l.scale.x = L; }
        // glow profiles: stairs (on the slope) and floor (on the flat)
        const onTop = si < S1 - 0.15;
        const sl = slopeAt(si - PT / 2) / ANG;                     // 1 on the slope, 0 on the flat
        const x = a[0];
        // "problem": the whole top surface; "stairs": the slope, one step after another; "floor": the flat ones
        const aProb = window01(t, tPStairs - 0.1, T.wheels - 0.1, 0.2, 0.3);
        const ord = clamp((x + 2.4) / 2.4);                       // left to right
        const aSt = window01(t, tStairs - 0.25 + 0.5 * ord, T.floor + 0.2, 0.12, 0.3) * clamp((sl - 0.5) * 4);
        const aFl = window01(t, tSlide, T.payoff - 0.1, 0.25, 0.3) * clamp(1 - sl * 3) * (x < XC + 0.1 ? 1 : 0);
        const aHook = window01(t, tFold - 0.1, T.part, 0.15, 0.2) * clamp(1 - sl * 3) * (x > -0.1 && x < XC + 0.1 ? 1 : 0);
        const aTop = onTop ? Math.max(aProb, aSt, aFl, aHook) : 0;
        show(st.tLine, 0.9 * aTop); show(st.rLine, 0.9 * aTop * clamp(sl * 1.5));
        const c = aFl > Math.max(aProb, aSt) ? GREEN : YEL;
        st.tLine.material.color.copy(c); st.rLine.material.color.copy(c);
        hl.push(si);
      }

      // sprocket turns with the chain (a tooth gap sits at every axle)
      spr.rotation.z = -(s - XS) / RS;

      // highlighted step outline: which step and which colour when
      let H = null, oc = YEL, oa = 0;
      if (t < T.problem + 0.4) { H = H1; oa = window01(t, tWedge - 0.1, T.problem + 0.4, 0.12, 0.3); }
      else if (t >= T.level && t < tSlope + 0.6) { H = H3; oa = window01(t, tTogether, tSlope + 0.6, 0.2, 0.3); }
      else if (t >= T.payoff && t < T.twist) { H = H4; oa = window01(t, tFolds - 0.05, T.twist - 0.05, 0.12, 0.2); oc = GREEN; }
      else if (t >= T.twist && t < tUpside - 0.15) { H = H5; oa = window01(t, tUnder - 0.3, tUpside - 0.15, 0.15, 0.15); }
      else if (t >= tUpside - 0.15 && t < T.loop + 0.2) { H = H6; oa = window01(t, tUpside - 0.15, T.loop + 0.2, 0.15, 0.2); }
      if (H) placeStepAt(outline, H(t));
      const boost = 1 + 0.7 * pulse(t, tWedge + 0.1, 0.4) + 0.7 * pulse(t, tBends + 0.1, 0.4) + 0.7 * pulse(t, tFolds + 0.1, 0.4) + 0.7 * pulse(t, tUpside + 0.1, 0.4);
      show(outlineTube, 0.9 * oa); outlineTube.material.color.copy(oc).multiplyScalar(boost);
      // the green level bar on H3 from "level"
      show(levelBar, H === H3 ? 0.9 * window01(t, tLevel - 0.1, tSlope + 0.6, 0.15, 0.3) : 0);
      levelBar.material.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, tLevel + 0.1, 0.45));

      // part colours: wheels on "wheels", tracks on "track" and "tracks"
      const wGlow = 0.06 + 0.8 * pulse(t, tWheels + 0.15, 0.5) + 0.3 * window01(t, tWheels, tTrack, 0.2, 0.3);
      M.fWheel.emissiveIntensity = wGlow; M.bWheel.emissiveIntensity = wGlow;
      const tGlow = 0.04 + 0.7 * pulse(t, tTrack + 0.15, 0.5) + 0.3 * window01(t, tTrack, T.level + 0.2, 0.2, 0.3) + 0.6 * pulse(t, tTracks + 0.15, 0.45) + 0.25 * window01(t, tTogether, T.stairs, 0.3, 0.3);
      M.fTrack.emissiveIntensity = tGlow; M.bTrack.emissiveIntensity = tGlow;

      // the path line: "the slope" (stairs line) and "only the slope changes" (payoff), swept along
      {
        const a1 = window01(t, tSlope - 0.1, tStack + 0.3, 0.15, 0.3);
        const a2 = window01(t, tFlattens - 0.1, tSlide, 0.15, 0.3);
        const a3 = window01(t, tSlopeP - 0.1, T.twist - 0.05, 0.12, 0.2);
        const a = Math.max(a1, a2, a3);
        show(pathGlow, 0.85 * a);
        const sweep = a3 > 0 ? ramp(t, tSlopeP - 0.1, tChanges + 0.2, 'inOut') : a2 > 0 ? 1 : ramp(t, tSlope - 0.1, tSlope + 0.5, 'outCubic');
        pathGlow.geometry.setDrawRange(0, Math.floor(pathGlow.geometry.index.count * clamp(sweep)));
        pathGlow.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tChanges + 0.2, 0.4));
        void pathGlowLen;
      }

      // "rides back down": arrow along the return run
      const ra = window01(t, tBack - 0.15, T.loop, 0.15, 0.2);
      mRet.opacity = ra; aRet.visible = ra > 0.01;
      if (aRet.visible) { const p0 = axle(S2 + 0.45), p1 = axle(S2 + 1.55); aRet.setFromTo([p0[0], p0[1] - 0.2, 0.75], [p1[0], p1[1] - 0.2, 0.75], ramp(t, tBack - 0.15, tBack + 0.45, 'outCubic')); }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // a soft tick each time a step joint passes under the comb
    for (let t = 0; t < T.end - 0.05; t += 1 / 120) {
      const a = Math.floor((sAt(t) - XC) / PT), b = Math.floor((sAt(t + 1 / 120) - XC) / PT);
      if (a !== b) SND(t, 'tick', -20, { pitch: 0.9 });
    }
    SND(tFlat0 + 0.05, 'pop', -14, { pitch: 1.2 });
    cutWhoosh(T.part);
    SND(tWedge, 'click', -10, { pitch: 1.1 });
    SND(tBends + 0.3, 'thunk', -12);
    SND(tPStairs, 'slide', -15, { dur: 0.5 });
    SND(tPFloor + 0.3, 'pop', -12);
    SND(tWheels, 'pop', -11);
    SND(tWheels + 0.15, 'pop', -12, { pitch: 1.1 });
    SND(tTrack, 'pop', -11, { pitch: 0.95 });
    SND(tTrack + 0.12, 'pop', -12, { pitch: 1.05 });
    SND(tTracks, 'slide', -15, { dur: 0.5 });
    SND(tLevel + 0.45, 'ding', -12);
    SND(tSlope, 'slide', -14, { dur: 0.5 });
    // a rising tick as each stair lights
    {
      const xs = [];
      for (let i = 0; i < NSTEP; i++) { const si = S_A + (((sAt(tStairs) - S_A) % PT) + PT) % PT + i * PT; if (si < -LARC && axle(si)[0] > -2.6) xs.push(axle(si)[0]); }
      xs.sort((a, b) => a - b).forEach((x, j) => SND(tStairs - 0.25 + 0.5 * clamp((x + 2.4) / 2.4), 'tick', -12, { pitch: 1.0 + 0.08 * j }));
    }
    SND(tFlattens, 'slide', -14, { dur: 0.6 });
    SND(tSlide, 'slide', -15, { dur: 0.5 });
    SND(tFloor + 0.15, 'clunk', -11);
    cutWhoosh(T.payoff);
    SND(tFolds + 0.45, 'ding', -12);
    SND(tSlopeP, 'slide', -14, { dur: tChanges + 0.2 - tSlopeP });
    SND(tChanges + 0.35, 'clunk', -10);
    cutWhoosh(T.twist);
    SND(tUnder, 'slide', -13, { dur: 0.5 });
    SND(tBack, 'turn', -13, { dur: 0.7, pitch: 0.85 });
    SND(tUpside, 'click', -10, { pitch: 0.9 });
    SND(tUpside + 0.55, 'thunk', -13);
    cutWhoosh(T.loop);
    SND(T.end - 0.35, 'slide', -15, { dur: 0.35 });

    return { update, sounds };
  },
};
