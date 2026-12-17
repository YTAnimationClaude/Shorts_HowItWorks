// Episode 023 — no skyscraper stands still: a tuned mass damper (a huge ball hung on cables near the top,
// with shock absorbers under it) swings against the tower's sway and calms it.
// Two "sets" share the stage and are joined by whip-pans:
//   tower — the whole tower, its façade turned to glass: floors, core, and the ball hanging in the top
//           floors. The tower bends in the wind (its top moves most).
//   room  — the top floors, sliced open and drawn large: the ball on its four cables, the shock absorbers
//           under it, the floors it passes through.
// The motion is ONE function for both sets: the tower's sway s(t) = A(t) sin(wt), and the ball's swing
// relative to the tower r(t) = -B(t) sin(wt - LAG): it swings at the tower's own pace and lags behind it,
// so it always pulls the top back. The period is fitted so the video holds a whole number of sways and
// loops. The shock absorbers' glow and the heat come from the ball's computed speed.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9), BLUE = glowCol(C.cold, 1.9);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const Y_UP = V3(0, 1, 0);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      problem: cue('problem') - 0.08, part: cue('part') - 0.08, tune: cue('tune') - 0.08, lag: cue('lag') - 0.08,
      pull: cue('pull') - 0.08, heat: cue('heat') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tStill = cue('hook:still') - 0.05, tSteel = cue('hook:steel') - 0.05, tCant = cue('hook:can\'t') - 0.05;
    const tGust = cue('problem:gust') - 0.05, tShoves = cue('problem:shoves') - 0.05, tRocks = cue('problem:rocks') - 0.05;
    const tBall = cue('part:ball') - 0.05, tCables = cue('part:cables') - 0.05;
    const tLength = cue('tune:length') - 0.1, tSwings = cue('tune:swings') - 0.05, tPace = cue('tune:pace') - 0.05;
    const tLeans = cue('lag:leans') - 0.05, tLags = cue('lag:lags') - 0.05;
    const tPulls = cue('pull:pulls') - 0.05, tHand = cue('pull:hand') - 0.05;
    const tShock = cue('heat:shock') - 0.05, tTurn = cue('heat:turn') - 0.05, tHeatW = cue('heat:heat') - 0.05;
    const tSway = cue('payoff:sway') - 0.05, tDies = cue('payoff:dies') - 0.05, tCalms = cue('payoff:calms') - 0.05;
    const tWithout = cue('twist:without') - 0.05, tTop = cue('twist:top') - 0.05, tSeasick = cue('twist:seasick') - 0.05;

    const setAt = (t) => (t < T.part ? 'tower' : t < T.payoff ? 'room' : t < T.twist ? 'tower' : t < T.loop ? 'room' : 'tower');

    // ------------------------------------------------------------------ the sway (one model for both sets)
    const NCYC = Math.max(1, Math.round(duration / 1.75));
    const PER = duration / NCYC;                       // a whole number of sways in the video: it loops
    const W = (2 * Math.PI) / PER;
    const LAG = 0.65;                                  // the ball's swing trails the tower's (radians)
    const A0 = 0.55;
    const Aof = (t) => kf(t, [
      [0, A0], [tShoves, A0], [tShoves + 0.9, 1.0, 'outCubic'], [tTurn, 1.0],
      [tDies - 0.1, 0.78, 'inOut'], [tCalms + 0.25, 0.2, 'inOut'], [tWithout + 0.25, 0.2],
      [tSeasick + 0.15, 1.35, 'inOut'], [T.loop + 0.25, 1.35], [T.end - 0.05, A0, 'inOut'],
    ]);
    const lockOf = (t) => (t >= T.twist && t < T.loop ? ramp(t, tWithout + 0.05, tWithout + 0.4, 'inOut') : t >= T.loop ? 1 - ramp(t, T.loop + 0.1, T.loop + 0.9, 'inOut') : 0);
    const Bof = (t) => 0.85 * Aof(t) * (1 - lockOf(t));
    const sOf = (t) => Aof(t) * Math.sin(W * t);                       // tower top, -1..1 (+ = right)
    const rOf = (t) => -Bof(t) * Math.sin(W * t - LAG);               // ball relative to the tower
    const rVel = (t) => (rOf(t + 0.01) - rOf(t - 0.01)) / 0.02;
    const RVMAX = 0.85 * W;
    // the moments the tower is at its furthest lean (the beat)
    const peakTimes = []; for (let k = 0; ; k++) { const tk = PER * (0.25 + k / 2); if (tk > duration) break; peakTimes.push(tk); }
    const beat = (t, w = 0.4) => { let b = 0; for (const tk of peakTimes) b = Math.max(b, pulse(t, tk + 0.04, w)); return b; };

    // ================================================================== TOWER SET
    const tower = new THREE.Group(); scene.add(tower);
    const H = 2.8, Y0 = -1.4, TW = 0.6, NSEG = 21, SH = H / NSEG;
    const SA = 0.24;                                    // top displacement at A = 1
    const bendX = (y, X) => X * Math.pow(clamp((y - Y0) / H, 0, 1.2), 2);
    const bendSlope = (y, X) => (2 * X * clamp((y - Y0) / H, 0, 1.2)) / H;
    const TM = {
      skin: mat.metal('#3f4b5f', 0.3, { transparent: true }),
      back: mat.plastic('#2a3242', 0.6),
      slab: mat.metal('#9aa3b2', 0.45),
      core: mat.metal(C.darkSteel, 0.45),
      ghost: mat.ghost(C.ghost, 0.04, 0.5),
    };
    TM.slab.emissive = col('#dfe7f3'); TM.slab.emissiveIntensity = 0;
    TM.core.emissive = col('#dfe7f3'); TM.core.emissiveIntensity = 0;
    const ATRIUM = NSEG - 3;                            // the top three floors are open: the ball hangs there
    const segs = [];
    for (let i = 0; i < NSEG; i++) {
      const g = new THREE.Group(); tower.add(g);
      const yc = Y0 + SH * (i + 0.5);
      const skin = P.box(TW, SH * 0.995, TW, TM.skin, 0.004); g.add(skin);
      const back = P.box(TW - 0.02, SH, 0.03, TM.back, 0.004); back.position.z = -TW / 2 + 0.03; g.add(back);
      const gh = noShadow(P.box(TW + 0.01, SH, TW + 0.01, TM.ghost, 0.004)); gh.renderOrder = 4; g.add(gh);
      if (i < ATRIUM || i === NSEG - 1) { const sl = P.box(TW - 0.03, 0.022, TW - 0.03, TM.slab, 0.004); sl.position.y = -SH / 2 + 0.011; g.add(sl); }
      if (i < ATRIUM) { const co = P.box(0.16, SH, 0.16, TM.core, 0.004); g.add(co); }
      segs.push({ g, yc });
    }
    // roof, crown, spire
    const crown = new THREE.Group(); tower.add(crown);
    { const roof = P.box(TW + 0.04, 0.06, TW + 0.04, TM.slab, 0.01); roof.position.y = 0.03; crown.add(roof);
      const cap = P.box(TW * 0.62, 0.12, TW * 0.62, TM.skin, 0.01); cap.position.y = 0.12; crown.add(cap);
      const spire = P.mesh(new THREE.CylinderGeometry(0.012, 0.022, 0.22, 12), mat.steel()); spire.position.y = 0.29; crown.add(spire); }
    // the ball in the top floors
    const tBallMat = mat.signal(C.cold, 0.25);
    const TB = { r: 0.105, piv: Y0 + H - 0.035, L: 0.2, U: 0.1 };
    const tBallMesh = P.sphere(TB.r, tBallMat, 32); tower.add(tBallMesh);
    const tCableMat = mat.metal('#c9d0db', 0.3);
    const towerCables = [-1, 1].map(() => { const m = P.mesh(new THREE.CylinderGeometry(0.006, 0.006, 1, 8), tCableMat); tower.add(m); return m; });
    // put a unit-height cylinder from a to b
    const _d = V3(0, 0, 0);
    const orient = (m, a, b) => { _d.copy(b).sub(a); const len = Math.max(_d.length(), 1e-4); m.position.copy(a).addScaledVector(_d, 0.5); m.quaternion.setFromUnitVectors(Y_UP, _d.normalize()); m.scale.set(1, len, 1); };
    // the sway gauge: how far the top travels (a glowing bar above the spire)
    const gaugeMat = mat.glow();
    const gauge = new THREE.Group(); tower.add(gauge);
    const gBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.032, 0.032), gaugeMat); gBar.renderOrder = 12; gauge.add(gBar);
    const gEnds = [-1, 1].map(() => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.17, 0.032), gaugeMat); e.renderOrder = 12; gauge.add(e); return e; });
    const gDot = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 12), gaugeMat); gDot.renderOrder = 13; gauge.add(gDot);
    const GY = Y0 + H + 0.56;
    // wind: streaks of air that bend round the tower, and the push of the gust
    const windFlows = [0.05, 0.4, 0.75, 1.1].map((y, i) => {
      const curve = new THREE.CatmullRomCurve3([V3(-2.4, y, 0.12), V3(-0.9, y + 0.02, 0.2), V3(0, y + 0.05, 0.62), V3(0.9, y + 0.02, 0.2), V3(2.4, y, 0.12)], false, 'catmullrom', 0.5);
      const f = P.flow(curve, { count: 14, size: 0.03, color: C.air, intensity: 1.9 }); f.renderOrder = 8; tower.add(f); f.phase = i * 0.27; return f;
    });
    const gustArrow = P.arrow(mat.emissive(C.air, 1.9), { shaft: 0.03, head: 0.09, headLength: 0.2 }); gustArrow.renderOrder = 10; tower.add(gustArrow);
    const rockMat = mat.emissive(C.accent, 2.0);
    const rockArrows = [-1, 1].map(() => { const a = P.arrow(rockMat, { shaft: 0.024, head: 0.075, headLength: 0.16 }); a.renderOrder = 10; tower.add(a); return a; });

    function poseTower(t) {
      const X = SA * sOf(t);
      for (const s of segs) {
        s.g.position.set(bendX(s.yc, X), s.yc, 0);
        s.g.rotation.z = -Math.atan(bendSlope(s.yc, X));
      }
      const yTop = Y0 + H;
      crown.position.set(bendX(yTop, X), yTop, 0); crown.rotation.z = -Math.atan(bendSlope(yTop, X));
      // the ball, hanging from the roof, relative swing r
      const pv = V3(bendX(TB.piv, X), TB.piv, 0);
      const u = TB.U * rOf(t), th = Math.asin(clamp(u / TB.L, -0.9, 0.9));
      const c = V3(pv.x + TB.L * Math.sin(th), pv.y - TB.L * Math.cos(th), 0);
      tBallMesh.position.copy(c);
      [-1, 1].forEach((k, i) => orient(towerCables[i], V3(pv.x + 0.05 * k, pv.y, 0), V3(c.x + 0.05 * k, c.y + 0.07, 0)));
      return { X, yTop };
    }

    // ================================================================== ROOM SET (top floors, sliced open)
    const room = new THREE.Group(); scene.add(room);
    const bld = new THREE.Group(); room.add(bld);           // moves with the tower's sway
    const RM = {
      wall: mat.plastic('#2b3344', 0.65), col: mat.metal(C.darkSteel, 0.42),
      slab: mat.cut('#7f8899'), ledge: mat.cut('#6c7587'), beam: mat.metal('#8e97a6', 0.35),
      ghost: mat.ghost(C.ghost, 0.035, 0.45),
    };
    RM.slab.emissive = col(C.stop); RM.slab.emissiveIntensity = 0;
    RM.wall.emissive = col(C.stop); RM.wall.emissiveIntensity = 0;
    const RW = 1.36, RD = 0.8, YC = 1.38, YF = -1.28;
    { const w = P.box(2 * RW, YC - YF, 0.08, RM.wall, 0.01); w.position.set(0, (YC + YF) / 2, -RD); bld.add(w);
      // window bands on the back wall
      for (const y of [-0.85, -0.05, 0.75]) { const b = P.box(2 * RW - 0.3, 0.38, 0.02, mat.plastic('#1b2231', 0.3), 0.01); b.position.set(0, y, -RD + 0.05); bld.add(b); }
      for (const x of [-RW, RW]) { const c = P.box(0.16, YC - YF + 0.16, 2 * RD, RM.col, 0.02); c.position.set(x, (YC + YF) / 2, 0); bld.add(c); }
      const ceil = P.box(2 * RW + 0.16, 0.16, 2 * RD, RM.slab, 0.01); ceil.position.y = YC; bld.add(ceil);
      const floor = P.box(2 * RW + 0.16, 0.16, 2 * RD, RM.slab, 0.01); floor.position.y = YF; bld.add(floor);
      // the floors the ball passes through end in ledges
      for (const y of [-0.42, 0.55]) for (const k of [-1, 1]) { const l = P.box(0.34, 0.1, 2 * RD, RM.ledge, 0.01); l.position.set(k * (RW - 0.17), y, 0); bld.add(l); }
      const beam = P.box(1.0, 0.1, 0.86, RM.beam, 0.02); beam.position.y = YC - 0.13; bld.add(beam);
      const gh = noShadow(P.box(2 * RW + 0.2, YC - YF + 0.2, 2 * RD + 0.04, RM.ghost, 0.02)); gh.position.y = (YC + YF) / 2; gh.renderOrder = 4; bld.add(gh);
      // façade mullions on the glass
      for (const x of [-0.9, -0.45, 0, 0.45, 0.9]) { const m = noShadow(P.box(0.012, YC - YF, 0.012, RM.ghost, 0.002)); m.position.set(x, (YC + YF) / 2, RD + 0.03); bld.add(m); }
    }
    // the ball on four parallel cables (it swings without turning), anchors under the beam
    const BR = 0.5, LC = 0.95, PIVY = YC - 0.13 - 0.05, UB = 0.3;
    const ballMat = mat.signal(C.cold, 0.12);
    const ball = P.sphere(BR, ballMat, 64); bld.add(ball);
    const band = P.mesh(new THREE.TorusGeometry(BR * 1.002, 0.018, 8, 96), mat.metal('#6f86a6', 0.35)); band.rotation.x = Math.PI / 2; ball.add(band);
    const CA = [[-0.28, -0.28], [0.28, -0.28], [-0.28, 0.28], [0.28, 0.28]];
    const cableMat = mat.metal('#cfd6e0', 0.28);
    const cables = CA.map(() => { const m = P.mesh(new THREE.CylinderGeometry(0.02, 0.02, 1, 12), cableMat); bld.add(m); return m; });
    const cableGlowMat = mat.glow();
    const cableGlows = CA.map(() => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 1, 12), cableGlowMat); m.renderOrder = 11; bld.add(m); return m; });
    // the cradle under the ball and the shock absorbers (floor -> cradle)
    const cradle = P.box(0.56, 0.06, 0.66, mat.metal('#8e97a6', 0.35), 0.02); bld.add(cradle);
    const DA = [[-1, -0.26], [1, -0.26], [-1, 0.26], [1, 0.26]];
    const dampBodyMat = mat.signal(C.hot, 0.1);
    const dampers = DA.map(() => {
      const body = P.mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 24), dampBodyMat); bld.add(body);
      const rod = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 16), mat.steel()); bld.add(rod);
      const foot = P.box(0.18, 0.05, 0.18, RM.beam, 0.01); bld.add(foot);
      return { body, rod, foot };
    });
    const heatBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 6), mat.emissive(C.hot, 2.0), DA.length * 8);
    heatBeads.frustumCulled = false; heatBeads.renderOrder = 9; bld.add(heatBeads);
    // annotations: length bracket, beat rings, lean / lag / pull arrows, the red cross
    const brMat = mat.glow();
    const bracket = new THREE.Group(); bld.add(bracket);
    const brLine = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 1, 8), brMat); brLine.renderOrder = 12; bracket.add(brLine);
    const brEnds = [0, 1].map(() => { const e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.022, 0.022), brMat); e.renderOrder = 12; bracket.add(e); return e; });
    const ringMat = mat.glow();
    const rings = [0.62, 0.2].map((r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.02, 8, 96), ringMat); m.renderOrder = 12; bld.add(m); return m; });
    const leanArrow = P.arrow(mat.emissive(C.accent, 2.0), { shaft: 0.035, head: 0.1, headLength: 0.2 }); leanArrow.renderOrder = 13; bld.add(leanArrow);
    const lagArrow = P.arrow(mat.emissive(C.cold, 2.0), { shaft: 0.035, head: 0.1, headLength: 0.2 }); lagArrow.renderOrder = 13; bld.add(lagArrow);
    const pullArrow = P.arrow(mat.emissive(C.go, 1.9), { shaft: 0.04, head: 0.11, headLength: 0.22 }); pullArrow.renderOrder = 13; bld.add(pullArrow);
    const xMat = mat.glow(), xCore = mat.glow();
    const xMark = new THREE.Group(); bld.add(xMark);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.13, 0.03), xMat); b.rotation.z = a; b.renderOrder = 14; xMark.add(b);
      const c = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.045, 0.035), xCore); c.rotation.z = a; c.renderOrder = 15; xMark.add(c);
    }

    const RSA = 0.2;                                   // room translation at A = 1
    function poseRoom(t) {
      const s = sOf(t), X = RSA * s;
      bld.position.set(X, 0, 0); bld.rotation.z = -0.03 * s;
      const u = UB * rOf(t), th = Math.asin(clamp(u / LC, -0.9, 0.9));
      const d = V3(LC * Math.sin(th), -LC * Math.cos(th), 0);
      // the ball's centre: the cables end 0.3 above it, so it hangs one cable length plus 0.3 below the anchors
      const c = V3(d.x, PIVY - 0.3 + d.y, 0);
      ball.position.copy(c);
      CA.forEach(([ax, az], i) => {
        const a = V3(ax, PIVY, az), e = V3(c.x + ax, c.y + 0.3, az);
        orient(cables[i], a, e); orient(cableGlows[i], a, e);
      });
      cradle.position.set(c.x, c.y - BR - 0.04, 0);
      DA.forEach(([k, z], i) => {
        const F = V3(k * 0.98, YF + 0.1, z), Pk = V3(c.x + k * 0.22, c.y - BR - 0.04, z);
        const dir = Pk.clone().sub(F).normalize();
        orient(dampers[i].body, F, F.clone().addScaledVector(dir, 0.52));
        orient(dampers[i].rod, F.clone().addScaledVector(dir, 0.3), Pk);
        dampers[i].foot.position.copy(F).add(V3(0, -0.02, 0));
      });
      return { s, u, c, th, d };
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['IT NEVER'], ['STANDS ', ['STILL', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:steel') + 0.1, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    const ballAnchor = () => { ball.updateMatrixWorld(true); return ball.localToWorld(V3(0.3, 0.32, 0.25)); };
    overlay.label({ text: 'Steel ball', color: C.cold, anchor: ballAnchor, at: [640, 440], from: tBall, to: T.tune - 0.1 });
    overlay.label({ text: 'Cables', anchor: () => { cables[2].updateMatrixWorld(true); return cables[2].localToWorld(V3(0, 0.2, 0)); }, at: [130, 470], from: tCables, to: T.lag - 0.1 });
    overlay.label({ text: 'Shock absorbers', color: C.hot, anchor: () => { dampers[2].body.updateMatrixWorld(true); return dampers[2].body.localToWorld(V3(0, 0.3, 0)); }, at: [300, 1175], from: tShock, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0, 0.36, 0], width: 3.9, az: -22, el: 7 };
    const TOP = (az, el, w, cy = 0.75) => ({ center: [0, cy, 0], width: w, az, el });
    const RS = (az, el, w, c = [0, 0.08, 0]) => ({ center: c, width: w, az, el });
    const shots = [
      [0, OPEN],
      [tSteel, { center: [0, 0.36, 0], width: 3.75, az: -12, el: 6 }, 'inOut'],
      [T.problem + 0.2, TOP(-8, 6, 3.4, 0.5), 'inOut'],
      [tRocks, TOP(4, 8, 3.0, 0.85), 'inOut'],
      ...whipOut(T.part, TOP(6, 8, 2.9, 0.95), 40),
      ...whipIn(T.part, RS(-26, 8, 3.55), -45),
      [tBall + 0.2, RS(-16, 9, 3.4), 'inOut'],
      [T.tune, RS(-8, 6, 3.3, [-0.1, 0.25, 0]), 'inOut'],
      [tSwings, RS(-4, 6, 3.35, [0, 0.12, 0]), 'inOut'],
      [T.lag, RS(4, 5, 3.4, [0, 0.15, 0]), 'inOut'],
      [T.pull, RS(10, 7, 3.3, [0, 0.25, 0]), 'inOut'],
      [T.heat - 0.2, RS(14, 8, 3.25, [0, 0.2, 0]), 'linear'],
      ...whipOut(T.heat, RS(16, 8, 3.25, [0, 0.2, 0]), 40),
      ...whipIn(T.heat, RS(-30, 3, 2.75, [0, -0.62, 0]), -45),
      [tTurn, RS(-20, 4, 2.65, [0, -0.6, 0]), 'inOut'],
      [T.payoff - 0.2, RS(-12, 6, 2.85, [0, -0.45, 0]), 'inOut'],
      ...whipOut(T.payoff, RS(-10, 6, 2.85, [0, -0.45, 0]), 40),
      ...whipIn(T.payoff, { center: [0, 0.62, 0], width: 3.3, az: -28, el: 7 }, -45),
      [tCalms, { center: [0, 0.56, 0], width: 3.4, az: -16, el: 6 }, 'inOut'],
      ...whipOut(T.twist, { center: [0, 0.56, 0], width: 3.4, az: -14, el: 6 }, 40),
      ...whipIn(T.twist, RS(-20, 7, 3.45), -45),
      [tSeasick, RS(-8, 6, 3.6, [0, 0.12, 0]), 'inOut'],
      [T.loop - 0.2, RS(-4, 6, 3.65, [0, 0.12, 0]), 'linear'],
      ...whipOut(T.loop, RS(-2, 6, 3.65, [0, 0.12, 0]), 40),
      ...whipIn(T.loop, { center: [0, 0.34, 0], width: 3.85, az: -32, el: 7 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const dO = new THREE.Object3D();
    function update(t) {
      const set = setAt(t);
      tower.visible = set === 'tower'; room.visible = set === 'room';
      stage.floor.position.y = set === 'tower' ? -1.42 : -1.4;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shake(t, tShoves + 0.1, 0.03, 0.35) + shake(t, tSeasick + 0.1, 0.045, 0.45);
      const s = shotAt(t, shots, { drift });
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (set === 'tower') {
        stage.aimKey([0, 0.1, 0], 2.4, [3.5, 7.5, 5.5]);
        const { X, yTop } = poseTower(t);
        // the glass move
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
        setOpacity(TM.skin, solid);
        // the ball glows (it is the thing to watch); brighter while the payoff calms the tower
        tBallMat.emissiveIntensity = 0.3 + 0.5 * pulse(t, tCalms + 0.2, 0.7);
        // "steel": the floors and core light up, then "can't stop it"
        const st = t < T.problem ? pulse(t, tSteel + 0.25, 0.6) : 0;
        const calm = t >= T.payoff && t < T.twist ? window01(t, tCalms, T.twist + 0.05, 0.25, 0.2) * (0.7 + 0.3 * pulse(t, tCalms + 0.25, 0.6)) : 0;
        TM.slab.emissive.set(calm > 0 ? C.go : '#dfe7f3');
        TM.slab.emissiveIntensity = 0.45 * st + 0.55 * calm; TM.core.emissiveIntensity = 0.45 * st;
        // the gauge: the range the top travels
        const gHook = t < T.part ? window01(t, tStill, tShoves + 0.3, 0.2, 0.3) : 0;
        const gPay = t >= T.payoff && t < T.twist ? window01(t, tSway, T.twist + 0.05, 0.2, 0.15) : 0;
        const gOn = Math.max(gHook, gPay);
        gauge.visible = gOn > 0.01;
        if (gauge.visible) {
          const span = SA * Aof(t);
          const yG = GY;
          gauge.position.set(0, yG, 0);
          gBar.scale.x = 2 * span; gEnds[0].position.x = -span; gEnds[1].position.x = span;
          gDot.position.set(bendX(yTop, X) + 0 * yTop, 0, 0);
          let c = YEL.clone();
          if (t < T.part) c.lerp(RED, ramp(t, tCant, tCant + 0.25) * (1 - ramp(t, tShoves, tShoves + 0.3)));
          else c.lerp(GREEN, ramp(t, tCalms, tCalms + 0.3));
          gaugeMat.color.copy(c); gaugeMat.opacity = gOn * (0.8 + 0.2 * pulse(t, tCalms + 0.2, 0.6));
          const sc = 1 + 0.25 * pulse(t, tCant + 0.15, 0.5) + 0.2 * pulse(t, tCalms + 0.2, 0.6);
          gEnds.forEach((e) => e.scale.set(1, sc, 1));
        }
        // wind and the gust
        const wind = t < T.part ? window01(t, tGust, T.part, 0.3, 0.35) : 0;
        windFlows.forEach((f) => f.update(t, { speed: 0.55, amount: wind > 0.01 ? 1 : 0, phase: f.phase }));
        windFlows.forEach((f) => { f.visible = wind > 0.01; f.scale.setScalar(1); });
        const gu = t < T.part ? ramp(t, tShoves - 0.25, tShoves + 0.05, 'outCubic') * (1 - ramp(t, tShoves + 0.9, tShoves + 1.2)) : 0;
        gustArrow.setFromTo(V3(-1.55, Y0 + H * 0.78, 0.35), V3(-0.42 + bendX(Y0 + H * 0.78, X), Y0 + H * 0.78, 0.35), gu);
        // "rocks back and forth": two arrows over the top
        const ro = t < T.part ? window01(t, tRocks, T.part, 0.2, 0.25) : 0;
        rockArrows.forEach((a, i) => {
          const k = i === 0 ? -1 : 1, base = V3(bendX(yTop, X) + 0.08 * k, yTop + 0.36, 0);
          const live = 0.6 + 0.4 * clamp(k * sOf(t) / Math.max(Aof(t), 1e-3) * 0.5 + 0.5);
          a.setFromTo(base, base.clone().add(V3(0.42 * k, 0, 0)), ro * live);
        });
      } else {
        stage.aimKey([0, 0, 0], 2.3, [3.5, 7.5, 6]);
        const R = poseRoom(t);
        const inPartSeq = t < T.payoff;
        // ball: lights on "ball"
        ballMat.emissiveIntensity = 0.12 + (inPartSeq ? 0.45 * pulse(t, tBall + 0.25, 0.8) + 0.3 * pulse(t, tLags + 0.2, 0.7) : 0);
        // cables: yellow on "cables", green while they pull
        const cy = inPartSeq ? pulse(t, tCables + 0.25, 0.8) : 0;
        const cg = inPartSeq && t >= T.pull ? window01(t, tPulls, T.heat, 0.25, 0.25) * (0.45 + 0.55 * Math.abs(R.u) / UB) : 0;
        cableGlowMat.color.copy(cg > cy ? GREEN : YEL); cableGlowMat.opacity = 0.75 * Math.max(cy, cg);
        cableGlows.forEach((m) => { m.visible = Math.max(cy, cg) > 0.02; });
        // the length bracket
        const br = inPartSeq ? window01(t, tLength, tSwings + 0.2, 0.2, 0.25) : 0;
        bracket.visible = br > 0.01;
        if (bracket.visible) {
          const a = V3(-0.28 - 0.2, PIVY, 0.36), e = a.clone().add(R.d.clone().setLength(LC));
          orient(brLine, a, e); brEnds[0].position.copy(a); brEnds[1].position.copy(e);
          brEnds.forEach((m) => { m.rotation.z = R.th; });
          brMat.color.copy(YEL); brMat.opacity = br;
        }
        // the beat: rings at the anchors and round the ball at each furthest lean
        const bt = inPartSeq && t >= T.tune ? window01(t, tSwings, T.lag + 0.1, 0.1, 0.2) * beat(t) * (1 + 0.6 * pulse(t, tPace + 0.1, 0.5)) : 0;
        ringMat.color.copy(YEL); ringMat.opacity = clamp(bt);
        rings[0].position.copy(R.c).add(V3(0, 0, 0.1)); rings[1].position.set(0, PIVY + 0.02, 0.45);
        rings.forEach((m) => { m.visible = bt > 0.02; m.scale.setScalar(0.85 + 0.25 * bt); });
        // lean (tower) and lag (ball) arrows, then the pull
        const lean = inPartSeq && t >= T.lag ? window01(t, tLeans, T.pull + 0.1, 0.2, 0.25) : 0;
        const lagA = inPartSeq && t >= T.lag ? window01(t, tLags, T.pull + 0.1, 0.2, 0.25) : 0;
        const pullA = inPartSeq && t >= T.pull ? window01(t, tPulls, T.heat + 0.05, 0.2, 0.2) : 0;
        const ceilP = V3(0, YC + 0.02, RD + 0.12);
        leanArrow.setFromTo(ceilP, ceilP.clone().add(V3(0.95 * R.s, 0, 0)), lean > 0.01 && Math.abs(R.s) > 0.12 ? lean : 0);
        const ballP = R.c.clone().add(V3(0, 0, BR + 0.12));
        lagArrow.setFromTo(ballP, ballP.clone().add(V3(2.3 * R.u, 0, 0)), lagA > 0.01 && Math.abs(R.u) > 0.04 ? lagA : 0);
        const pullP = ceilP;
        pullArrow.setFromTo(pullP, pullP.clone().add(V3(2.6 * R.u, 0, 0)), pullA > 0.01 && Math.abs(R.u) > 0.04 ? pullA : 0);
        if (pullA > 0.01) leanArrow.visible = false;
        // shock absorbers: glow with the ball's speed; heat rises from them
        const vN = Math.abs(rVel(t)) * UB / (RVMAX * UB) ;
        const hot = t >= T.heat && t < T.payoff ? window01(t, tShock, T.payoff + 0.1, 0.2, 0.2) : 0;
        dampBodyMat.emissiveIntensity = 0.1 + hot * (0.35 + 0.55 * clamp(vN)) + (t >= T.heat && t < T.payoff ? 0.4 * pulse(t, tShock + 0.25, 0.7) : 0);
        const heatOn = t >= T.heat && t < T.payoff ? window01(t, tTurn, T.payoff + 0.1, 0.4, 0.2) : 0;
        heatBeads.visible = heatOn > 0.01;
        if (heatBeads.visible) {
          let n = 0;
          dampers.forEach((dm, i) => {
            const base = dm.body.position;
            for (let j = 0; j < 8; j++) {
              const ph = (((t * 0.55 + j / 8 + i * 0.13) % 1) + 1) % 1;
              const jx = 0.06 * Math.sin(j * 2.3 + i + t * 3.1);
              dO.position.set(base.x + jx, base.y + 0.1 + ph * 0.75, base.z + 0.03 * Math.cos(j * 1.7 + i));
              const sz = heatOn * (0.5 + 0.7 * clamp(vN) + 0.6 * pulse(t, tHeatW + 0.15, 0.6)) * Math.sin(Math.PI * ph);
              dO.scale.setScalar(Math.max(1e-4, sz)); dO.updateMatrix(); heatBeads.setMatrixAt(n++, dO.matrix);
            }
          });
          heatBeads.instanceMatrix.needsUpdate = true;
        }
        // twist: the ball locked (red cross), the floors go red on "seasick"
        const xm = t >= T.twist && t < T.loop ? ramp(t, tWithout + 0.1, tWithout + 0.3, 'outBack') : 0;
        xMat.color.copy(RED); xMat.opacity = xm; xCore.color.set('#ffffff').multiplyScalar(1.2); xCore.opacity = xm;
        xMark.visible = xm > 0.01; xMark.position.copy(R.c).add(V3(0, 0, BR + 0.1));
        const sick = t >= T.twist && t < T.loop ? window01(t, tTop, T.loop + 0.05, 0.4, 0.2) * (0.6 + 0.4 * pulse(t, tSeasick + 0.15, 0.6)) : 0;
        RM.slab.emissiveIntensity = 0.45 * sick; RM.wall.emissiveIntensity = 0.35 * sick;
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tStill + 0.1, 'pop', -13, { pitch: 1.0 });
    SND(tSteel + 0.15, 'tick', -14, { pitch: 0.9 });
    SND(tCant + 0.2, 'buzz', -15, { pitch: 0.9 });
    SND(tGust, 'whoosh', -13, { dur: 0.9 });
    SND(tShoves + 0.12, 'thunk', -13, { pitch: 0.8 });
    SND(tRocks + 0.1, 'slide', -16, { dur: 0.6 });
    cutWhoosh(T.part);
    SND(tBall + 0.2, 'pop', -12, { pitch: 1.0 });
    SND(tCables + 0.2, 'pop', -12, { pitch: 1.2 });
    SND(tLength + 0.15, 'tick', -14, { pitch: 1.1 });
    peakTimes.filter((tk) => tk > tSwings && tk < T.lag).forEach((tk, i) => SND(tk + 0.04, 'tick', -15, { pitch: 1.0 + 0.08 * i }));
    SND(tLeans + 0.1, 'slide', -15, { dur: 0.5 });
    SND(tLags + 0.2, 'turn', -15, { dur: 0.45 });
    SND(tPulls + 0.2, 'clunk', -13, { pitch: 1.0 });
    SND(tHand + 0.1, 'tick', -15, { pitch: 1.2 });
    cutWhoosh(T.heat);
    SND(tShock + 0.2, 'pop', -12, { pitch: 0.9 });
    SND(tTurn + 0.05, 'slide', -15, { dur: 0.7 });
    SND(tHeatW + 0.15, 'shimmer', -16);
    cutWhoosh(T.payoff);
    SND(tDies + 0.1, 'slide', -16, { dur: 0.8 });
    SND(tCalms + 0.25, 'ding', -12, { pitch: 1.1 });
    cutWhoosh(T.twist);
    SND(tWithout + 0.2, 'buzz', -14, { pitch: 1.0 });
    SND(tSeasick + 0.15, 'thunk', -13, { pitch: 0.75 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.15, 'click', -15, { pitch: 1.1 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
