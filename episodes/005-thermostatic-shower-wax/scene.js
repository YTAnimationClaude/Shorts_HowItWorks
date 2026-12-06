// Episode 005 — the thermostatic shower cartridge: a wax capsule slides the shuttle between hot and cold.
// Two "sets" share the stage and are joined by whip-pans:
//   valve — the cartridge sliced down its axis: the dial and spindle on top, the cold inlet (left) feeding an
//           annular gallery above the shuttle, the hot inlet (right) feeding a gallery below it, the shuttle
//           (a sliding sleeve) between the cold seat and the hot seat, the wax capsule hanging from the
//           shuttle with its piston up against the spindle, the return spring, and the outlet below.
//   cap   — the wax capsule itself, sliced: a brass cup full of wax, a rubber plug in the neck and the piston.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, wax: cue('wax') - 0.08, expand: cue('expand') - 0.08,
      shove: cue('shove') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tCap = cue('wax:sealed') - 0.1;                    // whip from the cartridge to the capsule
    // hook: a flush dips the cold, the shuttle twitches and the mix holds
    const tDip = cue('hook:flushes') + 0.05;
    const tFight = cue('hook:fighting') - 0.05;
    // part line
    const tHot = cue('part:hot') - 0.08, tCold = cue('part:cold') - 0.08, tMeet = cue('part:meet') - 0.05;
    const tSlide = cue('part:sliding') - 0.05, tShuttle = cue('part:shuttle') - 0.08;
    // problem line: the flush steals cold, the mix heats up
    const tSteal = cue('problem:steals') + 0.05;
    const tHotter = cue('problem:hotter') - 0.05;
    // wax line
    const tFlowOver = cue('wax:flows') - 0.05;
    const tCapsule = cue('wax:capsule') - 0.08;
    const tWaxWord = cue('wax:wax') - 0.05;
    // expand line
    const tWarms = cue('expand:warms') - 0.1;
    const tExpands = cue('expand:expands') - 0.05;
    const tPiston = cue('expand:piston') - 0.08;
    // shove line
    const tShove = [cue('shove:shoves') + 0.05, cue('shove:over') + 0.25];
    const tNarrow = cue('shove:narrows') - 0.05, tWiden = cue('shove:widens') - 0.05;
    const tHotGap = cue('shove:hot') - 0.08, tColdGap = cue('shove:cold') - 0.08;
    // payoff
    const tCools = cue('payoff:cools') - 0.05, tSetting = cue('payoff:setting') + 0.1;
    // twist: the cold fails, the wax slams the hot side shut
    const tFail = cue('twist:fails') - 0.05;
    const tPush = cue('twist:pushes') - 0.05;
    const tSlam = cue('twist:shut') + 0.08;
    // loop: the cold comes back, the shuttle returns, everything flows -> frame 0
    const tBack = [T.loop + 0.1, T.end - 0.25];

    // ------------------------------------------------------------------ dimensions (valve set, scene units)
    const SH = 0.15;                         // shuttle half height
    const SI = 0.22, SO = 0.38;              // shuttle inner / outer radius
    const GAP = 0.1;                         // each gap when the shuttle is centred (its travel is +-GAP)
    const CSEAT = SH + GAP, HSEAT = -SH - GAP;
    const LAND = 0.045;                      // the seal land between the two galleries
    const RG = 0.52, RO = 0.62;              // gallery outer radius, body outer radius
    const YC = (LAND + CSEAT) / 2, YH = -YC; // inlet pipe heights (cold above, hot below)
    const YTOP = 0.9, YBOT = -1.05, YLEDGE = -0.92;
    const PIST_TOP = 0.55;                   // the piston's tip rests on the spindle here
    const RPIPE = 0.09, RPIPE_I = 0.07;
    const WIN = 0.165;                       // half-angle of the pipe window in the gallery wall

    // ------------------------------------------------------------------ the story's state
    // cold supply (1 normal, 0.4 while the flush steals it, 0 when it fails)
    const coldSup = (t) => {
      if (t < T.part) return 1 - 0.45 * pulse(t, tDip + 0.25, 0.9);
      if (t < T.problem) return 1;
      if (t < T.twist) return 1 - 0.6 * ramp(t, tSteal - 0.1, tSteal + 0.5);
      if (t < T.loop) return 0.4 * (1 - ramp(t, tFail - 0.05, tFail + 0.55, 'inOut'));
      return ramp(t, tBack[0], tBack[0] + 0.5);
    };
    // wax expansion as the valve set shows it (0 rest, 1 compensating, 2 hot side shut)
    const waxV = (t) => {
      if (t < T.part) return 0.45 * pulse(t, tDip + 0.55, 0.9);
      if (t < T.shove) return 0;
      if (t < T.twist) return ramp(t, tShove[0], tShove[1], 'inOut');
      if (t < T.loop) return 1 + ramp(t, tPush + 0.1, tSlam, 'inQuad');
      return 2 * (1 - ramp(t, tBack[0], tBack[1], 'inOut'));
    };
    // shuttle centre (negative = toward the hot seat); in the part line it slides to show it can
    const shuttleY = (t) => {
      let y = -0.6 * GAP * waxV(t);
      if (t >= T.part && t < T.problem) y += 0.55 * GAP * Math.sin(Math.PI * 2 * ramp(t, tSlide, tShuttle + 0.1, 'inOut'));
      return clamp(y, -GAP, GAP);
    };
    const coldGap = (t) => CSEAT - (shuttleY(t) + SH);
    const hotGap = (t) => (shuttleY(t) - SH) - HSEAT;
    const strength = (t, k) => (k.startsWith('hot') ? clamp(Math.min(1.25, hotGap(t) / GAP)) : clamp(coldSup(t) * Math.min(1.25, coldGap(t) / GAP)));
    // how far the water has travelled (integral of the flow strength), so particles slow and stop with the flow
    const DT = 1 / 60, NT = Math.ceil((duration + 1) / DT);
    const travelTab = { cold: new Float32Array(NT + 1), hot: new Float32Array(NT + 1) };
    for (const k of ['cold', 'hot']) { let acc = 0; for (let i = 0; i <= NT; i++) { travelTab[k][i] = acc; acc += DT * (0.25 + 0.75 * strength(i * DT, k)); } }
    const travel = (t, k) => { const x = clamp(t / DT, 0, NT - 1), i = Math.floor(x); return lerp(travelTab[k][i], travelTab[k][i + 1], x - i); };
    // the mix temperature, relative: 0.5 = the setting, 1 = all hot
    const mixT = (t) => {
      if (t < T.problem) return 0.5;
      if (t < T.shove) return 0.5 + 0.32 * ramp(t, tSteal + 0.3, tHotter + 0.3);
      if (t < T.twist) return 0.82 - 0.32 * ramp(t, tShove[0] + 0.3, tSetting - 0.1);
      if (t < T.loop) return 0.5 + 0.5 * ramp(t, tFail + 0.2, tPush);
      return 1 - 0.5 * ramp(t, tBack[0], tBack[1]);
    };
    // wax expansion as the capsule set shows it (0..1)
    const waxC = (t) => ramp(t, tExpands - 0.1, tPiston + 0.35, 'inOut');

    // ------------------------------------------------------------------ materials
    const BODY = '#8d8a80', BODY_CUT = '#b5b1a5';
    const PIPE = '#b88a4a', PIPE_CUT = '#d9b27a';
    const ghost = mat.ghost(C.ghost, 0.035, 0.42);
    const M = {
      body: mat.metal(BODY, 0.42), bodyFront: mat.metal(BODY, 0.42, { transparent: true }), bodyCut: mat.cut(BODY_CUT),
      pipe: mat.metal(PIPE, 0.35), pipeFront: mat.metal(PIPE, 0.35, { transparent: true }), pipeCut: mat.cut(PIPE_CUT),
    };
    const fronts = [M.bodyFront, M.pipeFront];
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    // a revolved part sliced through its axis: solid back half with cut faces, solid front skin (fades in the
    // glass move) and a glass front. `win` leaves a window (radians) at one side for a pipe.
    const halfLathe = (parent, pts, back, cutM, front, { winAt = 0, w = 0, seg = 96 } = {}) => {
      const g = new THREE.Group(); parent.add(g);
      const b0 = Math.PI / 2 + (winAt > 0 ? w : 0), bl = Math.PI - w;
      g.add(P.latheCut(pts, back, cutM, { phiStart: b0, phiLength: bl, segments: seg }));
      const f0 = -Math.PI / 2 + (winAt < 0 ? w : 0), fl = Math.PI - w;
      if (front) g.add(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, f0, fl), front));
      g.add(noShadow(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, f0, fl), ghost)));
      return g;
    };

    // ================================================================== VALVE SET
    const valve = new THREE.Group(); scene.add(valve);
    // ---- the cartridge body: upper part (cold seat underneath), seal land, lower part (hot seat on top)
    halfLathe(valve, [[0.06, YTOP], [RO, YTOP], [RO, CSEAT], [0.26, CSEAT], [0.26, 0.6], [0.06, 0.6]], M.body, M.bodyCut, M.bodyFront);
    halfLathe(valve, [[0.385, -LAND], [RO, -LAND], [RO, LAND], [0.385, LAND]], M.body, M.bodyCut, M.bodyFront);
    halfLathe(valve, [[0.3, HSEAT], [RO, HSEAT], [RO, YBOT], [0.13, YBOT], [0.13, YLEDGE], [0.3, YLEDGE]], M.body, M.bodyCut, M.bodyFront);
    // the gallery walls, each with a window where its pipe comes in (cold from the left, hot from the right)
    halfLathe(valve, [[RG, LAND], [RO, LAND], [RO, CSEAT], [RG, CSEAT]], M.body, M.bodyCut, M.bodyFront, { winAt: -1, w: WIN });
    halfLathe(valve, [[RG, HSEAT], [RO, HSEAT], [RO, -LAND], [RG, -LAND]], M.body, M.bodyCut, M.bodyFront, { winAt: 1, w: WIN });
    // the outlet pipe below
    halfLathe(valve, [[0.13, YBOT], [0.2, YBOT], [0.2, -1.75], [0.13, -1.75]], M.pipe, M.pipeCut, M.pipeFront);
    // inlet pipes along x (a lathe rotated onto the x axis: local y -> world x)
    const xPipe = (y, x0, x1) => {
      const g = new THREE.Group(); g.rotation.z = -Math.PI / 2; g.position.y = y; valve.add(g);
      halfLathe(g, [[RPIPE_I, x0], [RPIPE, x0], [RPIPE, x1], [RPIPE_I, x1]], M.pipe, M.pipeCut, M.pipeFront);
    };
    xPipe(YC, -1.95, -0.54);
    xPipe(YH, 0.54, 1.95);
    // ---- the spindle and the dial on top (the spindle sets the temperature; it is the piston's stop)
    const spindle = P.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.47, 32), mat.metal('#c9ced6', 0.3));
    spindle.position.y = PIST_TOP + 0.235; valve.add(spindle);
    const dialG = new THREE.Group(); valve.add(dialG);
    const dialMat = mat.plastic('#2b3039', 0.5);
    { const d = P.mesh(new THREE.CylinderGeometry(0.4, 0.42, 0.24, 64), dialMat); d.position.y = YTOP + 0.15; dialG.add(d);
      const cap = P.mesh(new THREE.CylinderGeometry(0.33, 0.4, 0.05, 64), dialMat); cap.position.y = YTOP + 0.295; dialG.add(cap); }
    const markMat = mat.signal('#e7e2d6', 0.0); markMat.emissive = col(C.go);
    const mark = P.box(0.05, 0.03, 0.22, markMat, 0.01); mark.position.set(0, YTOP + 0.325, 0.2); dialG.add(mark);
    for (let i = -3; i <= 3; i++) {                        // the scale round the dial
      const a = i * 0.32;
      const tk = P.box(0.022, 0.012, 0.07, mat.plastic('#8b93a3', 0.5), 0.004);
      tk.position.set(Math.sin(a) * 0.36, YTOP + 0.275, Math.cos(a) * 0.36); tk.rotation.y = a; dialG.add(tk);
    }

    // ---- the moving parts (whole, in front of the cut; the shuttle's front half is glass)
    const mover = new THREE.Group(); valve.add(mover);               // moves with the shuttle (y = shuttleY)
    const shutCol = '#c9ced6';
    const shutMat = mat.signal(shutCol, 0.0); shutMat.metalness = 0.55; shutMat.roughness = 0.35; shutMat.emissive = col(C.accent);
    const shutCut = mat.cut('#e3e7ed'); shutCut.emissive = col(C.accent); shutCut.emissiveIntensity = 0;
    mover.add(P.latheCut([[SI, -SH], [SO, -SH], [SO, SH], [SI, SH]], shutMat, shutCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 96 }));
    { const g = P.mesh(new THREE.LatheGeometry(v2([[SI, -SH], [SO, -SH], [SO, SH], [SI, SH], [SI, -SH]]), 96, -Math.PI / 2, Math.PI), mat.ghost(C.ghost, 0.05, 0.6)); mover.add(noShadow(g)); }
    // spokes from the shuttle to the capsule
    for (const s of [1, -1]) { const sp = P.box(0.13, 0.035, 0.05, shutMat, 0.008); sp.position.set(s * 0.165, 0.05, 0); mover.add(sp); }
    // the wax capsule: brass cup, neck, and its piston (the piston's tip stays on the spindle)
    const capMat = mat.signal(C.brass, 0.0); capMat.metalness = 0.85; capMat.roughness = 0.3; capMat.emissive = col(C.hot);
    { const pts = [[0, -0.62], [0.08, -0.615], [0.1, -0.58], [0.1, 0.06], [0.05, 0.1], [0.05, 0.17], [0, 0.17]];
      mover.add(P.mesh(new THREE.LatheGeometry(v2(pts), 48), capMat));
      const collar = P.mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.03, 48), capMat); collar.position.y = 0.04; mover.add(collar); }
    const pistonMat = mat.metal('#d7dbe2', 0.25);
    const piston = P.mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 24), pistonMat); valve.add(piston);
    // the return spring: from the ledge up under the shuttle
    const springMat = mat.signal('#c9ced6', 0.0); springMat.metalness = 0.6; springMat.roughness = 0.35; springMat.emissive = col(C.accent);
    const spring = P.spring({ radius: 0.27, wire: 0.017, turns: 6, length: 0.7, material: springMat });
    const springG = new THREE.Group(); springG.position.y = YLEDGE; valve.add(springG); springG.add(spring);

    // ---- water: cold from the left pipe and round the gallery, hot from the right; both on to the outlet
    const Z = 0.03;
    const mkPath = (n) => new THREE.CatmullRomCurve3(Array.from({ length: n }, () => V3(0, 0, Z)), false, 'catmullrom', 0.35);
    const setPath = (curve, pts) => { pts.forEach(([x, y], i) => curve.points[i].set(x, y, Z)); curve.updateArcLengths(); };
    const paths = {
      coldL: mkPath(12), coldR: mkPath(10), hotR: mkPath(12), hotL: mkPath(10),
    };
    const pathPts = (ys) => {
      const gC = (ys + SH + CSEAT) / 2, gH = (ys - SH + HSEAT) / 2;
      const down = (x, xo) => [[x, -0.4], [x, -0.82], [xo, -1.0], [xo * 0.6, -1.25], [xo * 0.6, -1.8]];
      return {
        coldL: [[-2.05, YC], [-0.9, YC], [-0.5, YC], [-0.43, gC + 0.015], [-0.33, gC], [-0.22, gC - 0.01], [-0.135, ys - 0.02], ...down(-0.125, -0.075)],
        coldR: [[0.48, YC + 0.04], [0.43, gC + 0.015], [0.33, gC], [0.22, gC - 0.01], [0.135, ys - 0.02], ...down(0.125, 0.075)],
        hotR: [[2.05, YH], [0.9, YH], [0.5, YH], [0.43, gH - 0.015], [0.33, gH], [0.235, gH + 0.01], [0.175, gH - 0.12], ...down(0.17, 0.1)],
        hotL: [[-0.48, YH - 0.04], [-0.43, gH - 0.015], [-0.33, gH], [-0.235, gH + 0.01], [-0.175, gH - 0.12], ...down(-0.17, -0.1)],
      };
    };
    const flowCfg = { coldL: [30, C.cold, 0.27], coldR: [18, C.cold, 0.45], hotR: [30, C.hot, 0.27], hotL: [18, C.hot, 0.45] };
    const flows = {};
    for (const k of Object.keys(paths)) {
      const [count, c] = flowCfg[k];
      const f = P.flow(paths[k], { count, size: 0.026, color: c, intensity: 1.9 }); f.renderOrder = 9; f.material.transparent = true; valve.add(f); flows[k] = f;
    }
    // gap markers (shove line) and the stop marker on the hot seat (twist)
    const gapMarks = [];
    for (const s of [1, -1]) for (const kind of ['cold', 'hot']) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.085, 1, 0.01), mat.glow()); m.renderOrder = 11; valve.add(m);
      gapMarks.push({ m, s, kind });
    }
    const stopMarks = [];
    for (const s of [1, -1]) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.01), mat.glow()); bar.renderOrder = 11; bar.position.set(s * 0.37, HSEAT, 0.3); valve.add(bar);
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.01), mat.glow()); core.renderOrder = 12; core.position.set(s * 0.37, HSEAT, 0.305); valve.add(core);
      stopMarks.push({ bar, core });
    }

    // ================================================================== CAP SET (the wax capsule, sliced)
    const cap = new THREE.Group(); scene.add(cap);
    const cupCol = '#9c7a3c';
    const cupMat = mat.signal(cupCol, 0.0); cupMat.metalness = 0.85; cupMat.roughness = 0.3; cupMat.emissive = col(C.hot);
    const cupCut = mat.cut('#c2a066');
    const capGlass = mat.ghost(C.ghost, 0.03, 0.38);
    const capHalf = (pts, m, cm, glass = true) => {
      cap.add(P.latheCut(pts, m, cm, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 72 }));
      if (glass) cap.add(noShadow(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), 72, -Math.PI / 2, Math.PI), capGlass)));
    };
    const NECK0 = 0.03, NECK1 = 0.62;
    capHalf([[0, -1.05], [0.38, -1.05], [0.42, -1.0], [0.42, 0.08], [0.2, 0.14], [0.2, NECK1], [0.1, NECK1], [0.1, NECK0], [0.35, NECK0], [0.35, -0.98], [0, -0.98]], cupMat, cupCut);
    // the wax filling the cup (cut, glows when it expands)
    const waxMat = mat.signal('#f3e6b3', 0.0); waxMat.emissive = col(C.accent);
    const waxCut = mat.cut('#f1e8c6'); waxCut.emissive = col(C.accent); waxCut.emissiveIntensity = 0;
    capHalf([[0, -0.98], [0.35, -0.98], [0.35, NECK0], [0, NECK0]], waxMat, waxCut, false);
    // the wax that is squeezed up into the neck (height scaled with the expansion)
    const waxNeck = P.latheCut([[0, 0], [0.098, 0], [0.098, 1], [0, 1]], waxMat, waxCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 48 });
    waxNeck.position.y = NECK0; cap.add(waxNeck);
    // the rubber plug and the piston (whole)
    const PLUG_H = 0.14, NECK_RISE = 0.4;
    const plug = P.mesh(new THREE.CylinderGeometry(0.097, 0.097, PLUG_H, 40), mat.rubber('#262a31')); cap.add(plug);
    const capPiston = P.mesh(new THREE.CylinderGeometry(0.065, 0.065, 1, 32), mat.metal('#d7dbe2', 0.25)); cap.add(capPiston);
    // water streaming down past the capsule (mostly hot while the flush steals cold)
    const capFlows = [[-0.62, C.hot, 0.0, 14], [0.62, C.hot, 0.5, 14], [-0.62, C.cold, 0.033, 6], [0.62, C.cold, 0.53, 6]].map(([x, c, ph, n]) => {
      const z = c === C.cold ? 0.1 : 0.06;
      const curve = new THREE.CatmullRomCurve3([V3(x, 1.7, z), V3(x * 0.97, 0.3, z), V3(x, -1.0, z), V3(x * 0.9, -1.6, z)]);
      const f = P.flow(curve, { count: n, size: 0.04, color: c, intensity: 1.9 }); f.renderOrder = 9; f.material.transparent = true; cap.add(f);
      return { f, c, ph };
    });

    // ------------------------------------------------------------------ which set is on screen
    const setAt = (t) => (t >= tCap && t < T.shove ? 'cap' : 'valve');

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHY IT WON'T"], [['SCALD', 'accent'], ' YOU']];
    overlay.card({ lines: hookLines, from: 0, to: Math.min(2.6, cue('hook:something') + 0.1), size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    overlay.label({ text: 'Hot', color: C.hot, anchor: () => V3(1.25, YH + 0.06, 0.08), at: [800, 1090], from: tHot, to: tShuttle - 0.15 });
    overlay.label({ text: 'Cold', color: C.cold, anchor: () => V3(-1.25, YC + 0.06, 0.08), at: [270, 560], from: tCold, to: tShuttle - 0.15 });
    overlay.label({ text: 'Shuttle', anchor: () => V3(0.32, shuttleY(lastT) + 0.1, 0.12), at: [790, 560], from: tShuttle, to: T.problem + 0.7 });
    overlay.label({ text: 'Wax capsule', anchor: () => V3(0.26, -0.55, 0.3), at: [300, 1120], from: tCapsule, to: T.shove - 0.15 });
    overlay.label({ text: 'Piston', anchor: () => (lastT < T.shove ? V3(0.05, 0.85 + NECK_RISE * waxC(lastT), 0.06) : V3(0.03, 0.4, 0.03)), at: [800, 560], from: tPiston, to: T.shove - 0.12 });
    overlay.label({ text: 'Piston', anchor: () => V3(0.03, 0.42, 0.03), at: [790, 470], from: T.shove + 0.3, to: tShove[1] + 0.5 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0, -0.3, 0], width: 4.1, az: -18, el: 10 };
    const shots = [
      [0, OPEN],
      [1.7, { center: [0, -0.2, 0], width: 3.7, az: -11, el: 9 }, 'outCubic'],
      [tFight, { center: [0, -0.1, 0], width: 2.9, az: -5, el: 8 }, 'inOut'],
      ...whipOut(T.part, { center: [0, -0.08, 0], width: 2.85, az: -3, el: 8 }, 40),
      ...whipIn(T.part, { center: [0, -0.05, 0], width: 4.2, az: -22, el: 7 }, -45),
      [tMeet, { center: [0, -0.1, 0], width: 3.9, az: -13, el: 7 }, 'inOut'],
      [tSlide + 0.1, { center: [0.02, -0.02, 0], width: 2.45, az: -8, el: 5 }, 'inOut'],
      [T.problem, { center: [0.02, -0.02, 0], width: 2.4, az: -5, el: 5 }, 'linear'],
      [tSteal + 0.2, { center: [-0.65, 0.05, 0], width: 2.8, az: -17, el: 7 }, 'inOut'],
      [cue('problem:mix'), { center: [-0.55, 0.0, 0], width: 2.85, az: -12, el: 7 }, 'linear'],
      [tHotter + 0.2, { center: [0, -0.45, 0], width: 2.9, az: -6, el: 6 }, 'inOut'],
      [tFlowOver + 0.3, { center: [0, -0.55, 0], width: 2.6, az: -2, el: 5 }, 'inOut'],
      ...whipOut(tCap, { center: [0, -0.58, 0], width: 2.55, az: 0, el: 5 }, 40),
      ...whipIn(tCap, { center: [0, -0.05, 0], width: 3.2, az: -20, el: 6 }, -45),
      [tWaxWord + 0.2, { center: [0, -0.1, 0], width: 2.95, az: -10, el: 5 }, 'inOut'],
      [tWarms + 0.5, { center: [0, -0.08, 0], width: 2.9, az: -4, el: 5 }, 'linear'],
      [tExpands + 0.3, { center: [0, 0.05, 0], width: 2.85, az: 2, el: 6 }, 'inOut'],
      [tPiston + 0.3, { center: [0, 0.2, 0], width: 3.0, az: 8, el: 6 }, 'inOut'],
      [T.shove - 0.2, { center: [0, 0.22, 0], width: 3.05, az: 10, el: 6 }, 'linear'],
      ...whipOut(T.shove, { center: [0, 0.22, 0], width: 3.05, az: 10, el: 6 }, 40),
      ...whipIn(T.shove, { center: [0, -0.05, 0], width: 2.7, az: -16, el: 6 }, -45),
      [tShove[1], { center: [0.05, -0.08, 0], width: 2.5, az: -9, el: 5 }, 'inOut'],
      [tNarrow + 0.2, { center: [0.12, -0.15, 0], width: 2.3, az: -6, el: 5 }, 'inOut'],
      [tWiden + 0.2, { center: [-0.05, 0.0, 0], width: 2.35, az: -9, el: 5 }, 'inOut'],
      [T.payoff + 0.1, { center: [-0.03, -0.02, 0], width: 2.4, az: -10, el: 5 }, 'linear'],
      [tSetting - 0.3, { center: [0, -0.15, 0], width: 3.6, az: -12, el: 10 }, 'inOut'],
      [T.twist - 0.25, { center: [0, -0.15, 0], width: 3.65, az: -10, el: 10 }, 'linear'],
      ...whipOut(T.twist, { center: [0, -0.15, 0], width: 3.65, az: -9, el: 10 }, 40),
      ...whipIn(T.twist, { center: [-0.45, 0.0, 0], width: 3.2, az: -22, el: 7 }, -45),
      [tFail + 0.6, { center: [-0.35, -0.05, 0], width: 3.0, az: -14, el: 7 }, 'inOut'],
      [tPush, { center: [0.1, -0.15, 0], width: 2.5, az: -8, el: 6 }, 'inOut'],
      [T.loop - 0.2, { center: [0.12, -0.17, 0], width: 2.45, az: -6, el: 6 }, 'linear'],
      ...whipOut(T.loop, { center: [0.12, -0.17, 0], width: 2.5, az: -5, el: 6 }, 40, 0.16),
      ...whipIn(T.loop, { center: [0, -0.25, 0], width: 3.8, az: -12, el: 9 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4);
    const HOTC = col(C.hot).multiplyScalar(2.1), COLDC = col(C.cold).multiplyScalar(2.1);
    const WHITE = col('#ffffff').multiplyScalar(1.6);

    function update(t) {
      lastT = t;
      const set = setAt(t);
      valve.visible = set === 'valve'; cap.visible = set === 'cap';
      stage.floor.position.y = set === 'valve' ? -1.85 : -1.3;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSlam, 0.045) + shake(t, tShove[1] - 0.05, 0.012, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.2, [3.4, 7.5, 7]);

      if (set === 'valve') {
        // the glass move: solid front skins dissolve in the hook, come back for the loop
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        fronts.forEach((m) => { setOpacity(m, solid); m.depthWrite = false; });

        const ys = shuttleY(t);
        mover.position.y = ys;
        // piston from the capsule's neck up to the spindle
        const pBot = ys + 0.17, pLen = PIST_TOP - pBot;
        piston.scale.y = pLen; piston.position.y = pBot + pLen / 2;
        // spring from the ledge up to the shuttle's lower rim
        spring.setLength(ys - SH - YLEDGE);
        springMat.emissiveIntensity = 0.5 * pulse(t, tShove[1] - 0.1, 0.5);

        // shuttle highlight: on "fighting back", on "shuttle", when it is shoved, when it slams
        const sg = 0.7 * pulse(t, tFight + 0.2, 0.6) + 0.9 * pulse(t, tShuttle + 0.2, 0.55) + 0.5 * pulse(t, tSlide + 0.4, 0.8)
          + 0.6 * pulse(t, tShove[0] + 0.3, 0.5) + 0.7 * pulse(t, tSlam + 0.05, 0.45);
        shutMat.emissiveIntensity = sg; shutCut.emissiveIntensity = 0.8 * sg;
        // the capsule warms with the mix
        const hotness = clamp((mixT(t) - 0.5) * 2);
        capMat.emissiveIntensity = 0.65 * hotness + 0.35 * pulse(t, tFight + 0.25, 0.6) + 0.4 * pulse(t, tFlowOver + 0.4, 0.6);
        // the dial's mark: green on "setting"
        markMat.emissiveIntensity = 1.4 * pulse(t, tSetting, 0.6) + 0.3 * pulse(t, cue('part:dial') + 0.1, 0.5);
        markMat.emissive = col(t > T.payoff ? C.go : C.accent);

        // water
        const P0 = pathPts(ys);
        for (const k of Object.keys(paths)) setPath(paths[k], P0[k]);
        const boost = (k) => (k.startsWith('hot') ? 1 + 0.6 * pulse(t, tHot + 0.15, 0.5) + 0.5 * pulse(t, tHotter + 0.2, 0.6) : 1 + 0.6 * pulse(t, tCold + 0.15, 0.5));
        for (const k of Object.keys(flows)) {
          const f = flows[k], [, c, sp] = flowCfg[k];
          const a = strength(t, k);
          f.update(travel(t, k.startsWith('hot') ? 'hot' : 'cold'), { speed: sp, amount: 1 });
          f.material.opacity = clamp(a * 4) * (0.45 + 0.55 * clamp(a));
          f.material.color.copy(col(c)).multiplyScalar(1.9 * boost(k));
          f.visible = f.visible && a > 0.02;
        }

        // gap markers: through the shove line and the payoff
        const gm = (t >= T.shove && t < T.twist) ? ramp(t, tHotGap - 0.05, tHotGap + 0.2) * (1 - ramp(t, tSetting + 0.2, tSetting + 0.6)) : 0;
        const gmC = (t >= T.shove && t < T.twist) ? ramp(t, tColdGap - 0.05, tColdGap + 0.2) * (1 - ramp(t, tSetting + 0.2, tSetting + 0.6)) : 0;
        for (const g of gapMarks) {
          const isHot = g.kind === 'hot';
          const h = isHot ? hotGap(t) : coldGap(t);
          const y0 = isHot ? HSEAT : ys + SH;
          const a = isHot ? gm : gmC;
          g.m.visible = a > 0.01 && h > 0.005;
          g.m.scale.y = Math.max(0.001, h); g.m.position.set(g.s * 0.31, y0 + h / 2, 0.3);
          g.m.material.color.copy(isHot ? HOTC : COLDC).multiplyScalar(1 + 0.6 * pulse(t, (isHot ? tNarrow : tWiden) + 0.1, 0.5));
          g.m.material.opacity = 0.95 * a;
        }
        // stop marker on the hot seat once the shuttle slams down on it
        const sm = (t >= T.twist && t < T.loop) ? ramp(t, tSlam - 0.03, tSlam + 0.08) : (t >= T.loop ? 1 - ramp(t, tBack[0], tBack[0] + 0.3) : 0);
        for (const m of stopMarks) {
          m.bar.visible = m.core.visible = sm > 0.01;
          m.bar.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tSlam + 0.05, 0.45)); m.bar.material.opacity = 0.92 * sm;
          m.core.material.color.copy(WHITE); m.core.material.opacity = 0.95 * sm;
        }
      } else {
        // CAP: the wax warms, expands, squeezes the plug and pushes the piston out
        const w = waxC(t);
        const rise = NECK_RISE * w;
        waxNeck.scale.y = Math.max(0.001, rise); waxNeck.visible = rise > 0.002;
        plug.position.y = NECK0 + rise + PLUG_H / 2;
        const pb = NECK0 + rise + PLUG_H, pt = 1.05 + rise;
        capPiston.scale.y = pt - pb; capPiston.position.y = (pt + pb) / 2;
        const wg = 0.55 * pulse(t, tWaxWord + 0.2, 0.55) + 0.5 * w * (0.7 + 0.3 * Math.sin(t * 6)) + 0.6 * pulse(t, tExpands + 0.2, 0.6);
        waxMat.emissiveIntensity = 0.8 * wg; waxCut.emissiveIntensity = 0.8 * wg;
        const warm = 0.25 + 0.75 * ramp(t, tWarms - 0.1, tWarms + 0.6);
        cupMat.emissiveIntensity = 0.3 * warm + 0.3 * pulse(t, tCapsule + 0.2, 0.5);
        for (const q of capFlows) {
          q.f.update(t, { speed: 0.42, amount: 1, phase: q.ph });
          const a = 1;
          q.f.material.opacity = a; q.f.visible = q.f.visible && a > 0.02;
        }
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -19, { dur: 1.8 });                          // running water under the hook
    SND(tDip + 0.4, 'slide', -15, { dur: 0.3 });
    SND(tDip + 0.95, 'click', -13, { pitch: 1.2 });
    SND(tFight + 0.15, 'tick', -11, { pitch: 1.2 });
    cutWhoosh(T.part);
    SND(cue('part:dial') + 0.1, 'tick', -13, { pitch: 0.9 });
    SND(tHot, 'pop', -12, { pitch: 1.1 });
    SND(tCold, 'pop', -12, { pitch: 0.95 });
    SND(tMeet + 0.15, 'whoosh', -17, { dur: 0.6 });
    SND(tSlide + 0.1, 'slide', -13, { dur: 0.45 });
    SND(tShuttle - 0.05, 'slide', -14, { dur: 0.35, reverse: true });
    SND(tShuttle, 'pop', -12);
    SND(tSteal, 'whoosh', -13, { dur: 0.7, reverse: true });
    SND(tHotter + 0.35, 'buzz', -16);
    SND(tFlowOver + 0.2, 'whoosh', -16, { dur: 0.7 });
    cutWhoosh(tCap);
    SND(tCapsule, 'pop', -12, { pitch: 1.05 });
    SND(tWaxWord + 0.25, 'tick', -12, { pitch: 1.0 });
    SND(tWarms + 0.2, 'tick', -13, { pitch: 1.15 });
    SND(tExpands + 0.1, 'slide', -12, { dur: tPiston + 0.3 - tExpands });
    SND(tPiston, 'pop', -12, { pitch: 0.9 });
    SND(tPiston + 0.4, 'click', -10);
    cutWhoosh(T.shove);
    SND(tShove[0], 'slide', -11, { dur: tShove[1] - tShove[0] });
    SND(tShove[1] - 0.05, 'clunk', -12);
    SND(tNarrow + 0.25, 'tick', -12, { pitch: 0.85 });
    SND(tWiden + 0.25, 'tick', -12, { pitch: 1.3 });
    SND(tCools + 0.2, 'whoosh', -17, { dur: 0.6 });
    SND(tSetting + 0.3, 'ding', -10);
    cutWhoosh(T.twist);
    SND(tFail + 0.3, 'whoosh', -13, { dur: 0.8, reverse: true });
    SND(tPush + 0.1, 'slide', -12, { dur: tSlam - tPush - 0.1 });
    SND(tSlam - 0.02, 'thunk', -6); SND(tSlam, 'clunk', -10);
    SND(tSlam + 0.3, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(tBack[0] + 0.1, 'slide', -13, { dur: 0.8, reverse: true });
    SND(T.end - 0.6, 'whoosh', -16, { dur: 0.6 });

    return { update, sounds };
  },
};
