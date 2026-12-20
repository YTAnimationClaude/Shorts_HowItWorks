// Episode 025 — a bottle jack turns one arm into tons. Each pump of the handle pushes a thin plunger down, and its oil
// squeezes through a one-way valve (a ball) under the wide ram. Trapped oil pushes equally hard on everything it
// touches, so the wide ram, with many times the plunger's area, pushes many times harder: the car rises, a hair per pump.
// One set: the jack cut open down the middle (back half solid with matte cut faces, front half glass), the car's sill
// resting on the saddle, the handle on its pivot. Shots move round it and change with whip-pans.
// One schedule drives everything: the pump strokes p(t). The handle angle follows from the plunger, the oil pushed
// (cumulative down travel) lifts the ram and empties the reservoir, the balls open while oil moves through them, and
// the beads move by the volume moved, so nothing can drift. The release at the loop returns everything to frame 0.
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
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, valve: cue('valve') - 0.08, equal: cue('equal') - 0.08,
      area: cue('area') - 0.08, payoff: cue('payoff') - 0.08, katch: cue('catch') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const w = (c) => cue(c) - 0.05;
    const tJack = w('hook:jack'), tArm = w('hook:arm'), tTwo = w('hook:two'), tTons = w('hook:tons');
    const tMotor = w('part:motor'), tPump = w('part:pump'), tHandle = w('part:handle'), tPushes = w('part:pushes'), tOil = w('part:oil');
    const tAlone = w('problem:alone'), tNever = w('problem:never'), tLift = w('problem:lift'), tCar = w('problem:car');
    const tSqueezes = w('valve:squeezes'), tOneway = w('valve:oneway'), tUnder = w('valve:under'), tWider = w('valve:wider'), tPiston = w('valve:piston');
    const tTrapped = w('equal:trapped'), tEqually = w('equal:equally'), tEverything = w('equal:everything'), tTouches = w('equal:touches');
    const tWide = w('area:wide'), tMany = w('area:many'), tAreaW = w('area:area'), tSo = w('area:so'), tMany2 = w('area:many#2'), tHarder = w('area:harder');
    const tLifts = w('payoff:lifts'), tCarP = w('payoff:car');
    const tEach = w('catch:each'), tHair = w('catch:hair'), tLike = w('catch:like'), tLowest = w('catch:lowest'), tGear = w('catch:gear');
    const tNext = w('loop:next'), tSee = w('loop:see'), tJackL = w('loop:jack'), tCarL = w('loop:car');

    // ------------------------------------------------------------------ geometry (model units)
    const FLOOR = -1.62;
    const BX0 = -1.05, BX1 = 1.45, BY0 = FLOOR, BY1 = -1.15, BD = 0.55;       // the base block
    const RB = 0.44, RW = 0.52, RS0 = 0.72, RS1 = 0.8, YTOP = 0.75, YCAP = 0.88; // bore, its wall, the reservoir shell, the cap
    const RR = 0.42, RL = 2.0;                                                 // the ram (the wide piston)
    const PX = 1.12, PB = 0.095, PO = 0.155, PTOPB = -0.4;                     // pump: axis x, bore, barrel, barrel top
    const PR = 0.09, PLEN = 0.85, PB_UP = -0.92, STROKE = 0.28;                // plunger: radius, length, bottom when up, stroke
    const FX = 0.86, FY = -0.21, LH = 1.95;                                    // handle pivot and length
    const Y0 = -1.0;                                                           // ram bottom at frame 0
    const KRISE = 0.042;                                                       // ram rise per full stroke (drawn larger than real)

    // channels in the base (x0, y0, x1, y1): pump well, inlet (reservoir -> pump), outlet (pump -> bore), release
    const WELL = [PX - PB, -1.49, PX + PB, BY1];
    const IN_V = [0.59, -1.33, 0.65, BY1], IN_H = [0.59, -1.33, PX - PB, -1.27], IN_P = [0.84, -1.36, 0.96, -1.24];
    const OUT_V = [0.07, -1.49, 0.13, BY1], OUT_H = [0.07, -1.49, PX - PB, -1.43], OUT_P = [0.43, -1.52, 0.58, -1.40];
    const REL_V = [-0.33, -1.33, -0.27, BY1], REL_A = [-0.65, -1.33, -0.59, BY1], REL_H = [BX0, -1.33, -0.27, -1.27];
    const HOLES = [WELL, IN_V, IN_H, IN_P, OUT_V, OUT_H, OUT_P, REL_V, REL_A, REL_H];
    const IN_BALL = { closed: 0.875, open: 0.915, y: -1.30 }, OUT_BALL = { closed: 0.545, open: 0.475, y: -1.46 }, BALL_R = 0.052;
    const NEEDLE_SHUT = -0.4, NEEDLE_OPEN = -0.74;                             // release needle tip x

    // ------------------------------------------------------------------ the pump strokes
    // each stroke: the handle goes down (plunger pushes oil out), then comes back up (plunger draws oil in)
    const DN = 0.42, UPD = 0.48;
    const S = (t, dn = DN, up = UPD) => ({ t, dn, up });
    const strokes = [
      S(-0.2), S(tArm - 0.1), S(tTons + 0.15),
      S(tPump - 0.1), S(tPushes + 0.05),
      S(tSqueezes - 0.05), S(tUnder + 0.05),
      S(tSo),
      S(cue('payoff') - 0.05, 0.3, 0.3), S(tLifts + 0.05, 0.3, 0.3), S(tCarP + 0.1, 0.3, 0.3),
      S(tEach, 0.3, 0.32), S(tHair - 0.05, 0.3, 0.32), S(tLike, 0.3, 0.32), S(tGear - 0.15, 0.3, 0.32),
      S(T.end - 0.2),
    ];
    // plunger travel p (0 = up, 1 = down) and the oil each stroke has pushed out (0..1 per stroke)
    const downFrac = (t, s) => ramp(t, s.t, s.t + s.dn, 'inOut');
    function pOf(t) {
      for (let i = strokes.length - 1; i >= 0; i--) {
        const s = strokes[i];
        if (t < s.t) continue;
        if (t < s.t + s.dn) return downFrac(t, s);
        const next = strokes[i + 1];
        if (!next) return 1;
        const u0 = Math.max(s.t + s.dn, next.t - s.up);
        return 1 - ramp(t, u0, next.t, 'inOut');
      }
      // before the first stroke (only t < -0.2, never drawn): mirror the last one so the loop is seamless
      return 0;
    }
    // the very first and the very last stroke are the same stroke seen at both ends of the loop
    const pPlunger = (t) => (t >= 0 ? pOf(t) : pOf(t + T.end));
    const pushed = (t) => strokes.reduce((a, s, i) => a + (i === strokes.length - 1 ? 0 : downFrac(t, s)), 0);
    const drawn = (t) => strokes.reduce((a, s, i) => {
      const next = strokes[i + 1]; if (!next) return a;
      const u0 = Math.max(s.t + s.dn, next.t - s.up); return a + ramp(t, u0, next.t, 'inOut');
    }, 0);
    // the release (loop): the needle opens, the car's weight pushes the oil home, the ram returns to frame 0
    const tRel0 = cue('loop') + 0.05, tRelEnd = T.end - 0.5;
    const relOpen = (t) => window01(t, tRel0, tRelEnd, 0.3, 0.3);
    const LAST = strokes[strokes.length - 1];
    const PUSHED_TOTAL = pushed(T.end - 0.25);                  // everything pushed before the last (= first) stroke
    const rel = (t) => ramp(t, tRel0 + 0.25, tRelEnd - 0.2, 'inOut');
    // ram rise above frame 0: oil pushed since frame 0, minus what the release lets back; the last stroke is frame 0's
    const riseOf = (t) => KRISE * (pushed(t) - pushed(0) - PUSHED_TOTAL * rel(t) + downFrac(t, LAST));
    const ybOf = (t) => Y0 + riseOf(t);                           // ram bottom
    const plungerBottom = (t) => PB_UP - STROKE * pPlunger(t);
    const handleAngle = (t) => Math.atan2(plungerBottom(t) + PLEN - FY, PX - FX);
    const vel = (f, t) => (f(t + 0.03) - f(t - 0.03)) / 0.06;
    const pushing = (t) => clamp(vel(pPlunger, t) / 1.2);        // oil moving pump -> bore
    const drawing = (t) => clamp(-vel(pPlunger, t) / 1.2);       // oil moving reservoir -> pump

    // ------------------------------------------------------------------ materials
    const BODY = '#3d4452', CUTC = '#9aa3b2';
    const body = mat.metal(BODY, 0.38, { side: THREE.DoubleSide }), cutM = mat.cut(CUTC);
    const inner = mat.metal('#262b34', 0.5);
    const ghost = mat.ghost(C.ghost, 0.035, 0.5);
    const front = mat.metal(BODY, 0.38, { transparent: true });
    const oilMat = mat.liquid(C.hot, 0.55); oilMat.depthWrite = false;

    // ================================================================== THE JACK
    const jack = new THREE.Group(); scene.add(jack);
    // --- the base: the cut face is made of solid rectangles around the channels (grooves behind them)
    function solidRects(outer, holes) {
      const xs = [...new Set([outer[0], outer[2], ...holes.flatMap((h) => [h[0], h[2]])])].filter((x) => x >= outer[0] && x <= outer[2]).sort((a, b) => a - b);
      const ys = [...new Set([outer[1], outer[3], ...holes.flatMap((h) => [h[1], h[3]])])].filter((y) => y >= outer[1] && y <= outer[3]).sort((a, b) => a - b);
      const out = [];
      for (let j = 0; j < ys.length - 1; j++) {
        let run = null;
        for (let i = 0; i < xs.length - 1; i++) {
          const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
          const solid = !holes.some((h) => cx > h[0] && cx < h[2] && cy > h[1] && cy < h[3]);
          if (solid) { if (run) run[2] = xs[i + 1]; else run = [xs[i], ys[j], xs[i + 1], ys[j + 1]]; }
          else if (run) { out.push(run); run = null; }
        }
        if (run) out.push(run);
      }
      return out;
    }
    const rectPts = ([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    for (const r of solidRects([BX0, BY0, BX1, BY1], HOLES)) {
      const m = P.extrude(rectPts(r), BD, [cutM, body], { bevel: 0, center: false }); m.position.z = -BD; jack.add(m);
    }
    for (const h of HOLES) {   // the grooves: the back halves of the round channels
      const dep = Math.min(0.1, Math.min(h[2] - h[0], h[3] - h[1]) / 2);
      const m = P.mesh(new THREE.BoxGeometry(h[2] - h[0], h[3] - h[1], BD - dep), inner, { cast: false });
      m.position.set((h[0] + h[2]) / 2, (h[1] + h[3]) / 2, -(BD + dep) / 2); jack.add(m);
    }
    { const g = new THREE.BoxGeometry(BX1 - BX0, BY1 - BY0, BD); g.translate((BX0 + BX1) / 2, (BY0 + BY1) / 2, BD / 2);
      jack.add(noShadow(P.mesh(g, ghost))); jack.add(P.mesh(g, front)); }
    // --- the tubes (lathe halves round the bore axis, and round the pump axis)
    const half = (pts, x = 0, seg = 96) => {
      const g = P.latheCut(pts, body, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: seg }); g.position.x = x; jack.add(g);
      const fg = new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI); fg.translate(x, 0, 0);
      jack.add(noShadow(P.mesh(fg, ghost))); jack.add(P.mesh(fg, front));
    };
    half([[RS0, BY1], [RS1, BY1], [RS1, YTOP], [RS0, YTOP]]);          // reservoir shell
    half([[RB, BY1], [RW, BY1], [RW, YTOP], [RB, YTOP]]);              // the cylinder the ram slides in
    half([[RR + 0.012, YTOP], [RS1, YTOP], [RS1, YCAP], [RR + 0.012, YCAP]]);   // top cap (the ram slides through it)
    half([[PB, BY1], [PO, BY1], [PO, PTOPB], [PB, PTOPB]], PX, 48);   // pump barrel
    // --- the oil: reservoir, under the ram, in the pump, in the channels (back halves, flat face at the cut)
    const oilHalf = (r0, r1, x = 0) => {
      const g = P.latheCut([[r0, 0], [r1, 0], [r1, 1], [r0, 1]], oilMat, oilMat, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 64 });
      g.position.x = x; noShadow(g); jack.add(g); return g;
    };
    const oilRes = oilHalf(RW + 0.004, RS0 - 0.004), oilBore = oilHalf(0.0, RB - 0.004), oilPump = oilHalf(0.0, PB - 0.004, PX);
    oilRes.position.y = BY1; oilBore.position.y = BY1; oilPump.position.y = -1.49;
    for (const h of HOLES) {
      if (h === WELL) continue;
      const m = P.mesh(new THREE.BoxGeometry(h[2] - h[0] - 0.006, h[3] - h[1] - 0.006, 0.03), oilMat, { cast: false });
      m.position.set((h[0] + h[2]) / 2, (h[1] + h[3]) / 2, -0.02); jack.add(m);
    }
    const LRES0 = 0.42, RES_K = 0.78;                                  // reservoir level at frame 0, drop per unit of ram rise
    // --- the ram (whole, the wide piston: coded blue), the saddle on it
    const ramMat = mat.signal(C.cold, 0.1);
    const ram = new THREE.Group(); jack.add(ram);
    { const c = P.mesh(new THREE.CylinderGeometry(RR, RR, RL, 72), ramMat); c.position.y = RL / 2; ram.add(c);
      const seal = P.mesh(new THREE.TorusGeometry(RR - 0.005, 0.016, 10, 72), mat.rubber('#262a31')); seal.rotation.x = Math.PI / 2; seal.position.y = 0.12; ram.add(seal);
      const sad = P.mesh(new THREE.CylinderGeometry(0.3, 0.34, 0.1, 48), mat.darkSteel()); sad.position.y = RL + 0.05; ram.add(sad);
      for (const x of [-0.15, 0, 0.15]) { const gr = P.box(0.03, 0.03, 0.5, mat.darkSteel(), 0.005); gr.position.set(x, RL + 0.105, 0); ram.add(gr); } }
    const ramAnchor = new THREE.Object3D(); ramAnchor.position.set(-0.3, 0.35, 0.42); ram.add(ramAnchor);
    const ramBottomMid = new THREE.Object3D(); ramBottomMid.position.set(0, 0, 0); ram.add(ramBottomMid);
    // --- the plunger (whole, neutral steel) and the handle on its pivot
    const plungerMat = mat.metal('#b9c1cc', 0.28);
    const plunger = new THREE.Group(); jack.add(plunger); plunger.position.x = PX;
    { const c = P.mesh(new THREE.CylinderGeometry(PR, PR, PLEN, 40), plungerMat); c.position.y = PLEN / 2; plunger.add(c);
      const pinP = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 16), mat.darkSteel()); pinP.rotation.x = Math.PI / 2; pinP.position.y = PLEN - 0.03; plunger.add(pinP); }
    const plungerAnchor = new THREE.Object3D(); plungerAnchor.position.set(0, 0.25, 0.1); plunger.add(plungerAnchor);
    { const br = P.box(0.14, 0.2, 0.14, mat.metal('#4a5263', 0.35), 0.02); br.position.set(RS1 + 0.04, FY, 0); jack.add(br); }
    const lever = new THREE.Group(); lever.position.set(FX, FY, 0); jack.add(lever);
    const armM = mat.metal('#59606e', 0.35);
    { const fork = P.box(0.5, 0.08, 0.22, armM, 0.02); fork.position.x = 0.22; lever.add(fork);
      const sock = P.mesh(new THREE.CylinderGeometry(0.055, 0.055, 0.5, 24), mat.darkSteel()); sock.rotation.z = Math.PI / 2; sock.position.x = 0.62; lever.add(sock);
      const bar = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, LH - 0.8, 20), mat.steel()); bar.rotation.z = Math.PI / 2; bar.position.x = 0.8 + (LH - 0.8) / 2; lever.add(bar);
      const grip = P.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.3, 24), mat.rubber('#1c2027')); grip.rotation.z = Math.PI / 2; grip.position.x = LH - 0.16; lever.add(grip);
      const piv = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.28, 16), mat.darkSteel()); piv.rotation.x = Math.PI / 2; lever.add(piv); }
    const handleTip = new THREE.Object3D(); handleTip.position.set(LH - 0.1, 0, 0); lever.add(handleTip);
    // --- the two check balls and the release needle
    const ballIn = P.sphere(BALL_R, mat.steel(), 32), ballOut = P.sphere(BALL_R, mat.steel(), 32);
    ballIn.position.set(IN_BALL.closed, IN_BALL.y, 0); ballOut.position.set(OUT_BALL.closed, OUT_BALL.y, 0); jack.add(ballIn, ballOut);
    const outAnchor = new THREE.Object3D(); outAnchor.position.set(0.5, -1.46, 0.06); jack.add(outAnchor);
    const needle = new THREE.Group(); jack.add(needle);
    { const n = P.axisCylinder(0.027, -0.72, 0, mat.brass()); needle.add(n);
      const tip = P.mesh(new THREE.ConeGeometry(0.027, 0.06, 20), mat.brass()); tip.rotation.z = -Math.PI / 2; tip.position.x = 0.03; needle.add(tip);
      const knob = P.axisCylinder(0.07, -0.8, -0.68, mat.darkSteel()); needle.add(knob); }
    // --- the car: its sill sits on the saddle (rides with the ram), a floor pan behind
    const car = new THREE.Group(); jack.add(car);
    const carPaint = mat.plastic('#55607a', 0.5);
    { const sill = P.box(3.6, 0.34, 0.5, carPaint, 0.05); sill.position.set(-0.2, 0.17 + 0.04, 0); car.add(sill);
      const weld = P.box(3.6, 0.06, 0.08, mat.metal('#4b5468', 0.4), 0.01); weld.position.set(-0.2, 0.02, 0); car.add(weld);
      const pan = P.box(3.6, 0.07, 2.2, mat.metal('#353c4a', 0.5), 0.02); pan.position.set(-0.2, 0.33, -1.3); car.add(pan); }
    const carTop = new THREE.Object3D(); carTop.position.set(0, 0.4, 0.1); car.add(carTop);

    // ------------------------------------------------------------------ annotations
    // oil paths: outlet (pump -> ball -> bore), inlet (reservoir -> ball -> pump), release (bore -> needle -> reservoir)
    const curve = (pts) => new THREE.CatmullRomCurve3(pts.map(([x, y]) => V3(x, y, 0.03)), false, 'catmullrom', 0.2);
    const outPath = curve([[PX, -1.25], [PX, -1.42], [PX - 0.13, -1.46], [0.75, -1.46], [0.5, -1.46], [0.25, -1.46], [0.1, -1.42], [0.1, -1.28], [0.08, -1.12]]);
    const inPath = curve([[0.62, -1.05], [0.62, -1.18], [0.64, -1.3], [0.8, -1.3], [0.95, -1.3], [PX - 0.1, -1.3], [PX, -1.27], [PX, -1.22]]);
    const relPath = curve([[-0.3, -1.12], [-0.3, -1.22], [-0.34, -1.3], [-0.5, -1.3], [-0.6, -1.27], [-0.62, -1.15], [-0.62, -1.0]]);
    const paths = [outPath, inPath, relPath];
    const lens = paths.map((c) => c.getLength());
    const NB = 18;
    const beadMat = new THREE.MeshBasicMaterial({ color: glowCol(C.hot, 2.0), toneMapped: false, transparent: true, depthTest: false });
    const beads = paths.map(() => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.022, 10, 6), beadMat, NB); m.frustumCulled = false; m.renderOrder = 11; jack.add(m); return m; });
    const traceMats = paths.map(() => mat.glow());
    const traces = paths.map((cv, k) => { const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 160, 0.011, 8, false), traceMats[k]); m.renderOrder = 10; jack.add(m); return m; });
    // valve ring (one-way valve), needle ring (release)
    const ring = (x, y, r) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.01, 8, 48), mat.glow()); m.position.set(x, y, 0.07); m.renderOrder = 13; jack.add(m); return m; };
    const ringOut = ring(0.5, -1.46, 0.095), ringRel = ring(-0.5, -1.3, 0.085);
    // pressure arrows: under the ram (up), on the bore walls and floor, under the plunger (up)
    const pressMat = mat.glow();
    const mkArrow = (m, o = {}) => { const a = P.arrow(m, { shaft: 0.013, head: 0.04, headLength: 0.07, ...o }); a.traverse((c) => { c.renderOrder = 12; }); jack.add(a); return a; };
    const RAM_XS = [-0.34, -0.255, -0.17, -0.085, 0, 0.085, 0.17, 0.255, 0.34];
    const ramArrows = RAM_XS.map(() => mkArrow(pressMat));
    const wallArrows = [0, 1, 2, 3].map(() => mkArrow(pressMat));
    const plungerArrow = mkArrow(pressMat);
    const greenMat = mat.glow();
    const ramArrowsG = RAM_XS.map(() => mkArrow(greenMat));
    // big arrows: the car's weight (red, down), the arm alone (small, up), the ram's push (green, up), the arm on the handle
    const weightMat = mat.glow(), armAMat = mat.glow(), bigMat = mat.glow(), handMat = mat.glow();
    const weightArrow = mkArrow(weightMat, { shaft: 0.05, head: 0.15, headLength: 0.28 });
    const armArrow = mkArrow(armAMat, { shaft: 0.025, head: 0.07, headLength: 0.13 });
    const bigArrow = mkArrow(bigMat, { shaft: 0.07, head: 0.2, headLength: 0.36 });
    const handArrow = mkArrow(handMat, { shaft: 0.02, head: 0.06, headLength: 0.11 });
    const stopMat = mat.glow(), stopCore = mat.glow();
    const stopBar = new THREE.Group(); jack.add(stopBar);
    { const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.02), stopMat); b.renderOrder = 13; stopBar.add(b);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.02, 0.021), stopCore); c.position.z = 0.005; c.renderOrder = 14; stopBar.add(c); }
    // the catch: the handle tip's long arc, and the ram's tiny step (ticks beside the ram)
    const arcMat = mat.glow();
    const arc = new THREE.Mesh(new THREE.TorusGeometry(LH - 0.1, 0.012, 8, 64, 1), arcMat); arc.position.set(FX, FY, 0.06); arc.renderOrder = 12; jack.add(arc);
    const tickMat = mat.glow(), markMat = mat.glow();
    const ticks = new THREE.Group(); jack.add(ticks);
    for (let k = 0; k < 14; k++) { const m = new THREE.Mesh(new THREE.BoxGeometry(k % 5 === 0 ? 0.12 : 0.07, 0.008, 0.01), tickMat); m.position.set(0.6, YCAP + 0.06 + k * KRISE, 0.3); m.renderOrder = 12; ticks.add(m); }
    const mark = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.016, 0.012), markMat); mark.renderOrder = 13; jack.add(mark);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['ONE ARM,'], [['TWO TONS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: tTons + 0.5, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Oil', color: C.hot, anchor: outAnchor, at: [300, 1080], from: tOil, to: T.problem - 0.1 });
    overlay.label({ text: 'One-way valve', color: C.accent, anchor: outAnchor, at: [330, 1100], from: tOneway, to: T.equal - 0.1 });
    overlay.label({ text: 'Wide piston', color: C.cold, anchor: ramAnchor, at: [300, 470], from: tWider, to: T.equal - 0.1 });
    overlay.label({ text: 'Thin pump', color: C.accent, anchor: plungerAnchor, at: [800, 470], from: tMany - 0.1, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.5, 0.05, 0], width: 4.2, az: -16, el: 11 };
    const sh = (cx, cy, wd, az, el) => ({ center: [cx, cy, 0], width: wd, az, el });
    const shots = [
      [0, OPEN],
      [tJack, sh(0.5, 0.1, 4.3, -10, 10), 'inOut'],
      [T.part + 0.2, sh(1.15, -0.55, 3.0, -4, 8), 'inOut'],
      [tHandle, sh(1.1, -0.6, 2.9, 2, 8), 'linear'],
      [tOil + 0.1, sh(0.6, -1.15, 2.3, 6, 7), 'inOut'],
      [T.problem - 0.22, sh(0.6, -1.15, 2.25, 8, 7), 'linear'],
      ...whipOut(T.problem, sh(0.6, -1.15, 2.25, 9, 7), 40),
      ...whipIn(T.problem, sh(0.2, 0.5, 5.0, 24, 14), -45),
      [tCar, sh(0.2, 0.5, 4.8, 18, 13), 'inOut'],
      [T.valve - 0.22, sh(0.2, 0.5, 4.75, 17, 13), 'linear'],
      ...whipOut(T.valve, sh(0.2, 0.5, 4.75, 16, 13), -40),
      ...whipIn(T.valve, sh(0.75, -1.3, 2.1, -14, 6), 45),
      [tOneway + 0.2, sh(0.55, -1.32, 1.85, -6, 6), 'inOut'],
      [tUnder, sh(0.45, -1.2, 1.95, -3, 7), 'linear'],
      [tPiston + 0.2, sh(0.25, -0.85, 2.7, 4, 8), 'inOut'],
      [T.equal - 0.22, sh(0.25, -0.85, 2.65, 6, 8), 'linear'],
      ...whipOut(T.equal, sh(0.25, -0.85, 2.65, 7, 8), 40),
      ...whipIn(T.equal, sh(0.3, -1.0, 2.2, -24, 9), -45),
      [tEverything, sh(0.35, -1.0, 2.1, -16, 9), 'inOut'],
      [T.area - 0.22, sh(0.35, -1.0, 2.05, -14, 9), 'linear'],
      ...whipOut(T.area, sh(0.35, -1.0, 2.05, -13, 9), -40),
      ...whipIn(T.area, sh(0.55, -0.75, 3.0, 12, 8), 45),
      [tMany2, sh(0.5, -0.7, 2.9, 6, 8), 'inOut'],
      [tHarder + 0.25, sh(0.35, 0.2, 4.7, 4, 10), 'inOut'],
      [T.payoff - 0.22, sh(0.35, 0.2, 4.7, 3, 10), 'linear'],
      ...whipOut(T.payoff, sh(0.35, 0.2, 4.7, 2, 10), 40),
      ...whipIn(T.payoff, sh(0.3, 0.45, 4.9, 26, 15), -45),
      [T.katch - 0.22, sh(0.3, 0.5, 4.7, 20, 15), 'inOut'],
      ...whipOut(T.katch, sh(0.3, 0.5, 4.7, 19, 15), -40),
      ...whipIn(T.katch, sh(0.4, 1.1, 2.6, -10, 8), 45),
      [tHair + 0.3, sh(0.4, 1.15, 2.4, -5, 8), 'inOut'],
      [tLike + 0.2, sh(1.0, 0.15, 4.2, 0, 9), 'inOut'],
      [T.loop - 0.22, sh(1.0, 0.15, 4.15, 2, 9), 'linear'],
      ...whipOut(T.loop, sh(1.0, 0.15, 4.15, 3, 9), 40),
      ...whipIn(T.loop, sh(0.2, -0.9, 2.6, -24, 9), -45),
      [tJackL + 0.2, sh(0.3, -0.6, 3.2, -20, 10), 'inOut'],
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const dd = new THREE.Object3D(), pp = V3(0, 0, 0);
    function poseBeads(k, offset, amount) {
      const inst = beads[k];
      for (let i = 0; i < NB; i++) {
        const u = (((i / NB + offset / lens[k]) % 1) + 1) % 1;
        if (amount > 0.01) { paths[k].getPointAt(u, pp); dd.position.copy(pp); dd.scale.setScalar(Math.max(1e-4, Math.min(u / 0.06, (1 - u) / 0.06, 1) * amount)); }
        else dd.scale.setScalar(1e-4);
        dd.updateMatrix(); inst.setMatrixAt(i, dd.matrix);
      }
      inst.instanceMatrix.needsUpdate = true; inst.visible = amount > 0.01;
    }
    const drawTrace = (k, u, color, op) => {
      const m = traces[k]; const total = m.geometry.index.count, per = 6 * 8;
      m.geometry.setDrawRange(0, Math.floor(clamp(u) * total / per) * per); m.visible = u > 0.005 && op > 0.01;
      traceMats[k].color.copy(glowCol(color, 1.8)); traceMats[k].opacity = 0.9 * op;
    };

    function update(t) {
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sk = shake(t, tNever + 0.15, 0.03, 0.35) + shake(t, tHarder + 0.3, 0.02, 0.3);
      s.center = [s.center[0] + sk, s.center[1] + sk * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.position.y = FLOOR - 0.005;
      stage.aimKey([0.4, 0.0, 0], 3.4, [4.0, 7.5, 6.0]);

      // the glass move
      const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.8, T.end, 'inOut') : 0;
      setOpacity(front, solid);

      // the mechanism
      const yb = ybOf(t), rise = yb - Y0;
      ram.position.y = yb; car.position.y = yb + RL + 0.1;
      oilBore.scale.y = Math.max(1e-3, yb - BY1);
      oilRes.scale.y = Math.max(1e-3, LRES0 - RES_K * rise - BY1);
      const pb = plungerBottom(t);
      plunger.position.y = pb; oilPump.scale.y = Math.max(1e-3, pb - (-1.49));
      lever.rotation.z = handleAngle(t);
      const push = pushing(t), draw = drawing(t), ro = relOpen(t);
      ballOut.position.x = lerp(OUT_BALL.closed, OUT_BALL.open, push);
      ballIn.position.x = lerp(IN_BALL.closed, IN_BALL.open, draw);
      needle.position.x = lerp(NEEDLE_SHUT, NEEDLE_OPEN, ro); needle.position.y = -1.3;

      // beads: offset = the oil moved along each path
      const showOut = t >= T.part && t < T.loop ? 1 : 0;
      poseBeads(0, pushed(t) * 0.9, showOut * (t < T.equal || t >= T.payoff ? 1 : 0.0) * Math.max(push, 0.35));
      poseBeads(1, drawn(t) * 0.9, (t >= T.valve && t < T.equal ? 1 : 0) * Math.max(draw, 0.0));
      poseBeads(2, rel(t) * 3.0, ro);
      beadMat.color.copy(glowCol(C.hot, 2.0));
      // traces
      const trOut = t >= T.valve && t < T.equal ? ramp(t, tSqueezes, tOneway + 0.4, 'inOut') : 0;
      drawTrace(0, trOut, C.accent, trOut > 0 ? window01(t, tSqueezes, T.equal, 0.2, 0.15) : 0);
      drawTrace(1, 0, C.accent, 0);
      drawTrace(2, ramp(t, tRel0, tRel0 + 0.6, 'inOut'), C.go, ro);
      // one-way valve ring: green while oil passes, red when it holds
      const vr = t >= T.valve && t < T.equal ? window01(t, tOneway - 0.05, T.equal, 0.15, 0.15) : 0;
      ringOut.visible = vr > 0.01; ringOut.material.opacity = vr;
      ringOut.material.color.copy(glowCol(push > 0.2 ? C.go : C.accent, 2.0));
      ringRel.visible = ro > 0.01; ringRel.material.opacity = ro; ringRel.material.color.copy(glowCol(C.go, 2.0));

      // the ram glows blue when it is named and when it pushes
      ramMat.emissiveIntensity = 0.1 + 0.5 * Math.max(t >= T.valve && t < T.equal ? window01(t, tWider, T.equal, 0.15, 0.3) : 0,
        t >= T.area && t < T.payoff ? window01(t, tWide, T.payoff, 0.15, 0.3) : 0);
      oilMat.emissiveIntensity = 0.12 + 0.45 * Math.max(t < T.problem ? window01(t, tOil - 0.05, T.problem, 0.15, 0.3) : 0,
        t >= T.equal && t < T.area ? window01(t, tTrapped, T.area, 0.2, 0.2) : 0);

      // pressure arrows (equal: all the same size, yellow; area: the many under the ram turn green)
      const L = 0.13;
      const eq = t >= T.equal && t < T.payoff ? window01(t, tEqually - 0.1, T.payoff, 0.15, 0.2) : 0;
      pressMat.color.copy(glowCol(C.accent, 2.0)); pressMat.opacity = 1;
      const seq = (k, n) => (t >= T.area ? 1 : ramp(t, tEqually + (k / n) * (tTouches - tEqually), tEqually + (k / n) * (tTouches - tEqually) + 0.25, 'outCubic'));
      const bot = BY1 + 0.005, thick = yb - bot;
      const aL = Math.min(L, thick * 0.8);
      RAM_XS.forEach((x, k) => {
        const u = eq * seq(k + 2, 14);
        ramArrows[k].setFromTo([x, yb - aL - 0.01, 0.1], [x, yb - 0.01, 0.1], u);
        ramArrows[k].visible = u > 0.02;
        const g = t >= T.area && t < T.payoff ? window01(t, tMany + 0.08 * k, T.payoff, 0.12, 0.2) : 0;
        ramArrowsG[k].setFromTo([x, yb - aL - 0.01, 0.12], [x, yb - 0.01, 0.12], g);
        ramArrowsG[k].visible = g > 0.02;
      });
      const ym = (bot + yb) / 2;
      [[[-0.3, ym, 0.1], [-0.43, ym, 0.1]], [[0.3, ym, 0.1], [0.43, ym, 0.1]], [[-0.2, ym, 0.1], [-0.2, bot, 0.1]], [[0.22, ym, 0.1], [0.22, bot, 0.1]]].forEach(([a, b], k) => {
        const u = eq * seq(k + 9, 14) * (t >= T.area ? 1 - ramp(t, tMany, tMany + 0.3, 'inOut') : 1);
        wallArrows[k].setFromTo(a, b, u); wallArrows[k].visible = u > 0.02;
      });
      { const u = eq * seq(0, 14); const pl = Math.min(L, (pb - (-1.49)) * 0.7);
        plungerArrow.setFromTo([PX, pb - pl - 0.01, 0.12], [PX, pb - 0.01, 0.12], u); plungerArrow.visible = u > 0.02; }
      greenMat.color.copy(glowCol(C.go, 2.0)); greenMat.opacity = 1;

      // the problem: the car's weight (red) against the arm alone (small, yellow), which stalls
      const pr = t >= T.problem && t < T.valve ? window01(t, T.problem + 0.1, T.valve, 0.25, 0.1) : 0;
      const carY = yb + RL + 0.1;
      weightMat.color.copy(glowCol(C.stop, 2.0)); weightMat.opacity = 1;
      weightArrow.setFromTo([-0.9, carY + 1.35, 0.3], [-0.9, carY + 0.45, 0.3], pr);
      const armU = t >= T.problem && t < T.valve ? ramp(t, tAlone - 0.1, tAlone + 0.4, 'outCubic') - 0.25 * pulse(t, tNever + 0.15, 0.4) : 0;
      armAMat.color.copy(glowCol(C.accent, 2.0)); armAMat.opacity = 1;
      armArrow.setFromTo([-1.55, carY - 0.75, 0.3], [-1.55, carY - 0.05, 0.3], clamp(armU) * pr);
      const st = t >= T.problem && t < T.valve ? window01(t, tNever + 0.1, T.valve, 0.1, 0.15) : 0;
      stopMat.color.copy(glowCol(C.stop, 2.1)); stopMat.opacity = st; stopCore.color.set('#ffffff'); stopCore.opacity = st;
      stopBar.visible = st > 0.01; stopBar.position.set(-1.55, carY - 0.03, 0.35); stopBar.scale.setScalar(0.6 + 0.4 * clamp(st * 1.5));

      // "many times harder": the big green push on the car; the payoff: it rises
      const big = Math.max(t >= T.area && t < T.payoff ? window01(t, tHarder - 0.1, T.payoff, 0.2, 0.15) : 0,
        t >= T.payoff && t < T.katch ? window01(t, T.payoff, T.katch, 0.15, 0.2) : 0);
      bigMat.color.copy(glowCol(C.go, 2.0)); bigMat.opacity = 1;
      bigArrow.setFromTo([0.0, carY + 0.5, 0.35], [0.0, carY + 1.45, 0.35], big);
      // the arm on the handle (yellow, small) while the ram pushes big
      const hu = t >= T.area && t < T.katch ? window01(t, tSo - 0.1, T.katch, 0.15, 0.2) * push : 0;
      handMat.color.copy(glowCol(C.accent, 2.0)); handMat.opacity = 1;
      { const a = handleAngle(t), tipX = FX + (LH - 0.1) * Math.cos(a), tipY = FY + (LH - 0.1) * Math.sin(a);
        handArrow.setFromTo([tipX, tipY + 0.55, 0.15], [tipX, tipY + 0.08, 0.15], hu); }

      // the catch: ticks beside the ram, a mark that steps up a hair per pump, the handle tip's long arc
      const ct = t >= T.katch && t < T.loop ? window01(t, T.katch + 0.1, T.loop, 0.2, 0.15) : 0;
      tickMat.color.copy(glowCol(C.accent, 1.6)); tickMat.opacity = 0.8 * ct; ticks.visible = ct > 0.01;
      const yCatch = ybOf(T.katch);
      markMat.color.copy(glowCol(C.go, 2.0)); markMat.opacity = ct; mark.visible = ct > 0.01;
      mark.position.set(0.6, YCAP + 0.06 + KRISE * 0 + (yb - yCatch), 0.31);
      const ar = t >= T.katch && t < T.loop ? window01(t, tLike - 0.05, T.loop, 0.15, 0.15) : 0;
      arcMat.color.copy(glowCol(C.accent, 1.8)); arcMat.opacity = 0.85 * ar; arc.visible = ar > 0.01;
      { const aMin = Math.atan2(PB_UP - STROKE + PLEN - FY, PX - FX), aMax = Math.atan2(PB_UP + PLEN - FY, PX - FX);
        arc.geometry.dispose(); arc.geometry = new THREE.TorusGeometry(LH - 0.1, 0.012, 8, 64, Math.max(0.01, (aMax - aMin)));
        arc.rotation.z = aMin; }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // every pump stroke: a click when the handle bottoms out (rising pitch through the catch)
    strokes.forEach((s, i) => { if (s.t > 0.2 && s.t < T.end - 0.5) SND(s.t + s.dn - 0.02, 'click', -16, { pitch: 1.0 + (s.t >= T.katch ? 0.08 * (i - 10) : 0) }); });
    SND(tOil + 0.1, 'pop', -12, { pitch: 1.0 });
    cutWhoosh(T.problem);
    SND(tAlone + 0.1, 'slide', -17, { dur: 0.6 });
    SND(tNever + 0.15, 'buzz', -14, { pitch: 1.0 });
    cutWhoosh(T.valve);
    SND(tOneway + 0.1, 'pop', -12, { pitch: 1.2 });
    SND(tWider + 0.1, 'pop', -12, { pitch: 1.0 });
    cutWhoosh(T.equal);
    SND(tEqually + 0.1, 'tick', -15, { pitch: 1.0 });
    SND(tEverything + 0.1, 'tick', -15, { pitch: 1.15 });
    SND(tTouches + 0.1, 'tick', -15, { pitch: 1.3 });
    cutWhoosh(T.area);
    SND(tMany + 0.05, 'pop', -13, { pitch: 1.1 });
    SND(tAreaW + 0.1, 'tick', -15, { pitch: 1.2 });
    SND(tHarder + 0.3, 'ding', -13, { pitch: 1.0 });
    cutWhoosh(T.payoff);
    SND(tLifts + 0.3, 'clunk', -12, { pitch: 1.0 });
    cutWhoosh(T.katch);
    SND(tHair + 0.25, 'tick', -14, { pitch: 1.6 });
    SND(tLike + 0.15, 'whoosh', -16, { dur: 0.5 });
    cutWhoosh(T.loop);
    SND(tRel0 + 0.1, 'turn', -15, { dur: 0.5 });
    SND(tRel0 + 0.3, 'slide', -16, { dur: 1.2 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
