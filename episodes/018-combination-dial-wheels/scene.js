// Episode 018 — why a combination padlock's dial goes right, left, right.
// One model of a dial padlock: a steel body (solid at frame 0, glass after the glass move) with a black dial on its
// front and a steel shackle on top. Behind the dial, on one spindle, three notched wheels (orange): the front wheel is
// fixed to the dial; the middle and back wheels turn freely. Each gap between two wheels holds two pegs, one on each
// wheel, so a wheel only drags its neighbour once it has turned almost a full turn: when the dial reverses, the wheel
// behind is left where it is. Above the wheels a bar (blue) rests on their edges, pressed down by a small spring; when
// all three notches are at the top it drops into them and the shackle springs open.
// Every wheel angle is computed from the dial's motion by playing the pegs' contacts forward (a table made once at
// build time), so the wheels catch and let go exactly where the pegs meet, and the click sounds come from the same
// table. The notches are cut where the wheels end up after the third number, so the combination lines them up.
// Two views joined by whip-pans: from the front right, through the dial (F), and from the right side (S).
// Everything is a pure function of time; narration cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const TAU = Math.PI * 2;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), gather: cue('gather'), first: cue('first'), second: cue('second'),
      third: cue('third'), payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tWheels = cue('part:wheels');
    const tNotch = cue('part:notch');
    const tOpens = cue('problem:opens');
    const tJ1 = cue('problem:only') + 0.05;
    const tJ2 = cue('problem:all') + 0.08;
    const tLine = cue('problem:line');
    const tSpin = cue('gather:spin');
    const tGrab = cue('gather:grab');
    const tSet1 = cue('first:set');
    const tLeft = cue('second:left');
    const tSet2 = cue('second:set');
    const tRight3 = cue('third:right');
    const tSet3 = cue('third:set');
    const tRow = cue('payoff:row');
    const tBar = cue('payoff:bar');
    const tDrops = cue('payoff:drops');
    const tOneWay = cue('twist:one');
    const tDrag = cue('twist:drag');
    const tOff = cue('twist:off');

    // ------------------------------------------------------------------ dimensions (x: right, y: up, z: toward the viewer)
    const BODY = { x0: -0.95, x1: 0.95, y0: -0.9, y1: 0.95, z0: -0.5, z1: 0.46 };
    const RW = 0.58, TW = 0.08, ND = 0.11, NHW = 0.075;            // wheel radius, thickness, notch depth, notch half-width
    const WZ = [0.24, -0.04, -0.32];                                // wheel centres: front, middle, back
    const RP = 0.42, PR = 0.04, PL = 0.13;                          // peg radius from the axis, peg radius, peg length
    const W = (2 * PR) / RP;                                        // the pegs touch when their angles differ by W
    const LO = W, HI = TAU - W;                                     // allowed range of the angle between two touching pegs
    const DIAL = { z0: 0.47, z1: 0.59, rFace: 0.645, rOut: 0.8 };
    const BAR = { w: 0.12, h: 0.1, z0: -0.43, z1: 0.33 };
    const BAR_Y = RW + BAR.h / 2;                                   // the bar resting on the wheels' edges
    const SH = { x: 0.62, r: 0.1, arcY: 1.12, longB: 0.3, shortB: 0.55, z: -0.04, open: 0.5 };

    // ------------------------------------------------------------------ the dial's motion (angle about z; + = left, - = right)
    // trapezoid move of `delta` radians between t0 and t1 (accelerate over a, decelerate over d)
    const trap = (t, t0, t1, delta, a, d) => {
      if (t <= t0) return 0;
      if (t >= t1) return delta;
      const v = delta / (t1 - t0 - a / 2 - d / 2);
      const u = t - t0;
      if (u < a) return (v * u * u) / (2 * a);
      const mid = t1 - d;
      if (t < mid) return v * (a / 2) + v * (u - a);
      const r = t1 - t;
      return delta - (v * r * r) / (2 * d);
    };
    const OMEGA = 3.2;                                              // spin speed at the loop (rad/s)
    const TAU0 = 2.3;                                               // the spin at frame 0 slows to a stop over this long
    const startMove = (t) => (t < TAU0 ? OMEGA * (t - (t * t) / (2 * TAU0)) : (OMEGA * TAU0) / 2);
    const M2 = 2.3;                                                 // how far the middle wheel turns on the left turn
    const M3 = 2.9;                                                 // how far the front wheel turns on the last right turn
    const G = { t0: tSpin - 0.05, t1: cue('first:number') + 0.28, a: 0.35, d: 0.6 };
    const L2 = { t0: tLeft - 0.12, t1: cue('second:two') + 0.22, a: 0.3, d: 0.5, delta: HI - LO + M2 };
    const R3 = { t0: tRight3 - 0.06, t1: cue('third:three') + 0.26, a: 0.25, d: 0.4, delta: -M3 };
    const tShut = T.twist - 0.08;                                   // the shackle is pushed shut, the bar lifts
    const TW0 = T.twist + 0.42, TWA = 0.5;                          // the dial spins left again from here
    const twistMove = (t) => {
      if (t <= TW0) return 0;
      const u = t - TW0;
      return u < TWA ? (OMEGA * u * u) / (2 * TWA) : OMEGA * (TWA / 2) + OMEGA * (u - TWA);
    };
    // the right spin of the first number: long enough to gather all three wheels; its length is fitted so the
    // dial ends a whole number of turns from where it started (the video loops)
    const rest = startMove(T.end) + L2.delta + R3.delta + twistMove(T.end);
    const want = 3.3 * (G.t1 - G.t0 - G.a / 2 - G.d / 2);
    const k = Math.round((rest - want) / TAU);
    const gDelta = -(rest - k * TAU);                               // negative: to the right
    const D0 = 0.9;
    const dial = (t) => D0 + startMove(t) + trap(t, G.t0, G.t1, gDelta, G.a, G.d) + trap(t, L2.t0, L2.t1, L2.delta, L2.a, L2.d)
      + trap(t, R3.t0, R3.t1, R3.delta, R3.a, R3.d) + twistMove(t);

    // ------------------------------------------------------------------ the wheels, played forward (pegs: front 0 / middle pi, middle 0 / back pi)
    const PM1 = Math.PI, PM2 = 0, PB = Math.PI;
    const STEP = 1 / 600, N = Math.ceil(T.end / STEP) + 2;
    const tabD = new Float64Array(N), tabM = new Float64Array(N), tabB = new Float64Array(N);
    {
      let d = dial(0);
      let m = d - PM1 - HI, b = m + PM2 - PB - HI;                  // frame 0: all three gathered by a left spin
      for (let i = 0; i < N; i++) {
        d = dial(i * STEP);
        const d1 = d - (m + PM1);
        if (d1 < LO) m = d - PM1 - LO; else if (d1 > HI) m = d - PM1 - HI;
        const d2 = (m + PM2) - (b + PB);
        if (d2 < LO) b = m + PM2 - PB - LO; else if (d2 > HI) b = m + PM2 - PB - HI;
        tabD[i] = d; tabM[i] = m; tabB[i] = b;
      }
    }
    const look = (tab, t) => {
      const x = clamp(t, 0, T.end) / STEP, i = Math.min(N - 2, Math.floor(x)), u = x - i;
      return tab[i] + (tab[i + 1] - tab[i]) * u;
    };
    const angles = (t) => [look(tabD, t), look(tabM, t), look(tabB, t)];
    // the combination: where each wheel stands after the third number; its notch is cut to be at the top there
    const FINAL = angles(R3.t1 + 0.05);
    const NOTCH_AT = FINAL.map((a) => Math.PI / 2 - a);
    // the moments a peg catches the next wheel (the follower starts to move), found from the same table
    const catches = [];
    for (const [tab, wheel] of [[tabM, 1], [tabB, 2]]) {
      let moving = false;
      for (let i = 1; i < N; i++) {
        const mv = Math.abs(tab[i] - tab[i - 1]) > 1e-6;
        if (mv && !moving) catches.push({ t: i * STEP, wheel });
        moving = mv;
      }
    }
    // the stops, and when each wheel leaves its number in the twist
    const tStop1 = G.t1, tStop2 = L2.t1, tStop3 = R3.t1;
    const leaves = [0, 1, 2].map((w) => {
      const tab = [tabD, tabM, tabB][w];
      for (let i = Math.floor(TW0 / STEP); i < N; i++) if (Math.abs(tab[i] - FINAL[w]) > 0.03) return i * STEP;
      return T.end;
    });

    // the bar (0 = on the edges, 1 = down in the notches) and the shackle (0 = shut, 1 = open)
    const barDown = (t) => (t < T.payoff || t >= T.loop ? 0 : Math.min(ramp(t, tDrops - 0.02, tDrops + 0.16, 'inQuad'), 1 - ramp(t, tShut, tShut + 0.3, 'inOut')));
    const tPop = tDrops + 0.24;
    const jerk = (t, t0) => { const u = t - t0; return u < 0 || u > 0.55 ? 0 : Math.min(ramp(u, 0, 0.07, 'outQuad'), 1 - ramp(u, 0.18, 0.5, 'inOut')); };
    const shackleLift = (t) => {
      if (t >= T.problem && t < T.gather) return 0.035 * Math.max(jerk(t, tJ1), jerk(t, tJ2));
      if (t >= T.payoff && t < T.loop) return SH.open * Math.min(Math.min(1.04, 1.04 * ramp(t, tPop, tPop + 0.3, 'outBack')), 1 - ramp(t, tShut, tShut + 0.3, 'inOut'));
      return 0;
    };

    // ------------------------------------------------------------------ materials
    const M = {
      wheel: mat.signal(C.hot, 0.08), bar: mat.signal(C.cold, 0.08), peg: mat.darkSteel(), spindle: mat.steel(),
      shackle: mat.metal('#c9d0d8', 0.22), back: mat.metal('#5b6370', 0.5), spring: mat.steel(),
      dialRim: mat.plastic('#14171d', 0.5), knob: mat.plastic('#1d222b', 0.4), tick: mat.plastic('#e9eef5', 0.5),
    };
    const skinMat = mat.metal('#aeb6c1', 0.34, { transparent: true });
    const faceMat = mat.plastic('#161a21', 0.45, { transparent: true });
    const ghost = mat.ghost(C.ghost, 0.035, 0.42);
    const dialGhost = mat.ghost(C.ghost, 0.03, 0.35);

    stage.floor.position.y = BODY.y0 - 0.02;

    // ================================================================== THE BODY (fixed)
    const bw = BODY.x1 - BODY.x0, bh = BODY.y1 - BODY.y0, bd = BODY.z1 - BODY.z0;
    const bc = V3((BODY.x0 + BODY.x1) / 2, (BODY.y0 + BODY.y1) / 2, (BODY.z0 + BODY.z1) / 2);
    const skin = P.box(bw, bh, bd, skinMat, 0.12); skin.position.copy(bc); scene.add(skin);
    const shell = P.mesh(new THREE.BoxGeometry(bw, bh, bd), ghost, { cast: false, receive: false });
    shell.position.copy(bc); scene.add(shell);
    const backPlate = P.box(bw - 0.1, bh - 0.1, 0.05, M.back, 0.03);
    backPlate.position.set(bc.x, bc.y, BODY.z0 + 0.04); scene.add(backPlate);
    // the index mark above the dial
    {
      const s = new THREE.Shape([new THREE.Vector2(-0.05, 0.06), new THREE.Vector2(0.05, 0.06), new THREE.Vector2(0, -0.04)]);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: false });
      const m = P.mesh(g, M.tick); m.position.set(0, 0.85, BODY.z1 - 0.005); scene.add(m);
    }

    // ================================================================== THE SPINDLE, THE DIAL AND THE WHEELS (turn about z)
    const spindle = P.mesh(new THREE.CylinderGeometry(0.055, 0.055, DIAL.z0 - BODY.z0 - 0.06, 32), M.spindle);
    spindle.rotation.x = Math.PI / 2; spindle.position.set(0, 0, (DIAL.z0 + BODY.z0 + 0.06) / 2); scene.add(spindle);

    const dialG = new THREE.Group(); scene.add(dialG);
    {
      // the knurled rim: a ring with ridges round its edge
      const ring = new THREE.Shape(P.circlePts(0, 0, DIAL.rOut, 96, false).map(([x, y]) => new THREE.Vector2(x, y)));
      ring.holes.push(new THREE.Path(P.circlePts(0, 0, DIAL.rFace, 96, true).map(([x, y]) => new THREE.Vector2(x, y))));
      const rg = new THREE.ExtrudeGeometry(ring, { depth: DIAL.z1 - DIAL.z0, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelSegments: 2, curveSegments: 96 });
      const rim = P.mesh(P.smoothExtrusion(rg), M.dialRim); rim.position.z = DIAL.z0; dialG.add(rim);
      for (let i = 0; i < 60; i++) {
        const a = (i / 60) * TAU;
        const r = P.box(0.03, 0.035, DIAL.z1 - DIAL.z0 - 0.02, M.dialRim, 0.008);
        r.position.set(Math.cos(a) * (DIAL.rOut + 0.008), Math.sin(a) * (DIAL.rOut + 0.008), (DIAL.z0 + DIAL.z1) / 2);
        r.rotation.z = a; dialG.add(r);
      }
      // the graduations: 40 numbers, a long mark every fifth
      for (let i = 0; i < 40; i++) {
        const a = Math.PI / 2 + (i / 40) * TAU, long = i % 5 === 0;
        const len = long ? 0.1 : 0.05;
        const m = P.box(long ? 0.022 : 0.014, len, 0.012, M.tick, 0.004);
        const rr = DIAL.rOut - 0.035 - len / 2;
        m.position.set(Math.cos(a) * rr, Math.sin(a) * rr, DIAL.z1 + 0.012); m.rotation.z = a - Math.PI / 2; dialG.add(m);
      }
      // the face (solid at frame 0, glass after the glass move) and the knob
      const face = P.mesh(new THREE.CylinderGeometry(DIAL.rFace, DIAL.rFace, 0.03, 96), faceMat, { cast: false });
      face.rotation.x = Math.PI / 2; face.position.z = DIAL.z1 - 0.02; dialG.add(face);
      const faceGlass = P.mesh(new THREE.CylinderGeometry(DIAL.rFace, DIAL.rFace, 0.03, 96), dialGhost, { cast: false, receive: false });
      faceGlass.rotation.x = Math.PI / 2; faceGlass.position.z = DIAL.z1 - 0.02; dialG.add(faceGlass);
      const knob = P.mesh(new THREE.CylinderGeometry(0.17, 0.19, 0.08, 64), M.knob);
      knob.rotation.x = Math.PI / 2; knob.position.z = DIAL.z1 + 0.03; dialG.add(knob);
      const grip = P.box(0.3, 0.05, 0.05, M.knob, 0.02); grip.position.z = DIAL.z1 + 0.08; dialG.add(grip);
    }

    // a wheel with its notch at local angle nu, and pegs [{a, dir}] (dir +1: on the front face, -1: on the back face)
    const markers = [];
    const glowMesh = (geo, parent = scene, order = 10) => { const o = new THREE.Mesh(geo, mat.glow()); o.renderOrder = order; parent.add(o); return o; };
    const makeWheel = (z, nu, pegs) => {
      const g = new THREE.Group(); g.position.z = z; scene.add(g);
      const h = Math.asin(NHW / RW);
      const pts = [];
      for (let i = 0; i <= 160; i++) { const a = nu + h + ((TAU - 2 * h) * i) / 160; pts.push([Math.cos(a) * RW, Math.sin(a) * RW]); }
      const u = [Math.cos(nu), Math.sin(nu)], p = [-u[1], u[0]], rb = RW - ND;
      pts.push([u[0] * rb - p[0] * NHW, u[1] * rb - p[1] * NHW], [u[0] * rb + p[0] * NHW, u[1] * rb + p[1] * NHW]);
      const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
      s.holes.push(new THREE.Path(P.circlePts(0, 0, 0.065, 40, true).map(([x, y]) => new THREE.Vector2(x, y))));
      const geo = new THREE.ExtrudeGeometry(s, { depth: TW, bevelEnabled: true, bevelThickness: 0.008, bevelSize: 0.008, bevelSegments: 2, curveSegments: 64 });
      geo.translate(0, 0, -TW / 2);
      g.add(P.mesh(P.smoothExtrusion(geo), M.wheel));
      const hub = P.mesh(new THREE.CylinderGeometry(0.11, 0.11, TW + 0.04, 40), M.wheel); hub.rotation.x = Math.PI / 2; g.add(hub);
      for (const { a, dir } of pegs) {
        const pg = P.mesh(new THREE.CylinderGeometry(PR, PR, PL, 24), M.peg);
        pg.rotation.x = Math.PI / 2; pg.position.set(Math.cos(a) * RP, Math.sin(a) * RP, dir * (TW / 2 + PL / 2 - 0.005)); g.add(pg);
      }
      // the notch marker (yellow look-here, green when set, red when dragged off)
      const mk = glowMesh(new THREE.BoxGeometry(2 * NHW - 0.03, ND - 0.02, TW + 0.03), g, 10);
      mk.position.set(Math.cos(nu) * (RW - ND / 2), Math.sin(nu) * (RW - ND / 2), 0); mk.rotation.z = nu - Math.PI / 2;
      markers.push(mk);
      return g;
    };
    const wFront = makeWheel(WZ[0], NOTCH_AT[0], [{ a: 0, dir: -1 }]);
    const wMid = makeWheel(WZ[1], NOTCH_AT[1], [{ a: PM1, dir: 1 }, { a: PM2, dir: -1 }]);
    const wBack = makeWheel(WZ[2], NOTCH_AT[2], [{ a: PB, dir: 1 }]);
    const wheels = [wFront, wMid, wBack];

    // ================================================================== THE BAR, ITS SPRING, THE SHACKLE
    const bar = P.box(BAR.w, BAR.h, BAR.z1 - BAR.z0, M.bar, 0.025);
    bar.position.set(0, BAR_Y, (BAR.z0 + BAR.z1) / 2); scene.add(bar);
    const barSpring = P.spring({ radius: 0.045, wire: 0.011, turns: 6, length: 0.2, material: M.spring });
    barSpring.position.set(0, BAR_Y + BAR.h / 2, (BAR.z0 + BAR.z1) / 2); scene.add(barSpring);
    const shackle = new THREE.Group(); scene.add(shackle);
    {
      const leg = (x, y0) => { const m = P.mesh(new THREE.CylinderGeometry(SH.r, SH.r, SH.arcY - y0, 40), M.shackle); m.position.set(x, (y0 + SH.arcY) / 2, SH.z); shackle.add(m); };
      leg(-SH.x, SH.longB); leg(SH.x, SH.shortB);
      const arc = P.mesh(new THREE.TorusGeometry(SH.x, SH.r, 28, 96, Math.PI), M.shackle); arc.position.set(0, SH.arcY, SH.z); shackle.add(arc);
      for (const [x, y] of [[-SH.x, SH.longB], [SH.x, SH.shortB]]) {
        const cap = P.mesh(new THREE.SphereGeometry(SH.r, 32, 16), M.shackle); cap.position.set(x, y, SH.z); shackle.add(cap);
      }
    }

    // ================================================================== ANNOTATIONS
    // the line along the top where the notches must meet (yellow in the problem, green when they do)
    const topLine = glowMesh(new THREE.BoxGeometry(0.03, 0.03, WZ[0] - WZ[2] + TW + 0.2));
    topLine.position.set(0, RW - ND / 2, (WZ[0] + WZ[2]) / 2);
    // the ring where the bar meets the wheels (red with a white core when blocked), faces the camera
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 56);
    const ring = glowMesh(ringGeo(0.16, 0.012), scene, 11), ringCore = glowMesh(ringGeo(0.16, 0.0045), scene, 12);
    // a flash where a peg catches the next wheel
    const flash = glowMesh(ringGeo(0.085, 0.01), scene, 11);
    // the pull on the shackle (problem)
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPull = arrowMat(C.accent);
    const pullArrow = P.arrow(mPull, { shaft: 0.026, head: 0.075, headLength: 0.15 }); pullArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(pullArrow);
    // the direction of the dial's turn: a curved arrow round the rim (yellow), shown on each turn
    const mTurn = arrowMat(C.accent);
    const turnArc = new THREE.Mesh(new THREE.TorusGeometry(DIAL.rOut + 0.12, 0.022, 10, 64, Math.PI * 0.55), mTurn); turnArc.renderOrder = 12; scene.add(turnArc);
    const turnHead = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.15, 20), mTurn); turnHead.renderOrder = 12; scene.add(turnHead);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY THE DIAL'], [['REVERSES', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const wheelPos = (w, a, r) => V3(Math.cos(a) * r, Math.sin(a) * r, WZ[w]);
    overlay.label({ text: 'Wheels', color: C.hot, anchor: () => V3(0.05, -RW + 0.02, WZ[2]), at: [300, 1130], from: tWheels, to: T.problem - 0.1 });
    // the notch to point at: the one nearest the upper right when it is named
    const pa0 = angles(T.part), nw = [0, 1, 2].reduce((b, w) => (Math.cos(NOTCH_AT[w] + pa0[w] - 0.6) > Math.cos(NOTCH_AT[b] + pa0[b] - 0.6) ? w : b), 0);
    overlay.label({ text: 'Notch', color: C.accent, anchor: () => wheelPos(nw, NOTCH_AT[nw] + pa0[nw], RW - ND / 2), at: [810, 430], from: tNotch, to: T.problem - 0.1 });
    overlay.label({ text: 'Bar', color: C.cold, anchor: () => V3(0, BAR_Y + BAR.h / 2, BAR.z0 + 0.1), at: [250, 520], from: tOpens, to: T.gather - 0.1 });

    // ------------------------------------------------------------------ camera
    const F_OPEN = { center: [0.0, 0.45, 0], width: 4.0, az: 30, el: 12 };
    const F_HOOK = { center: [0.0, 0.4, 0], width: 3.3, az: 36, el: 14 };
    const S_PART = { center: [0.0, 0.3, -0.05], width: 3.0, az: 80, el: 22 };
    const S_PROB = { center: [0.0, 0.5, -0.05], width: 3.1, az: 84, el: 14 };
    const F_GATH = { center: [0.0, 0.32, 0], width: 3.0, az: 40, el: 18 };
    const S_SET = { center: [0.0, 0.35, -0.05], width: 2.9, az: 76, el: 24 };
    const F_LEFT = { center: [0.0, 0.32, 0], width: 3.0, az: 34, el: 18 };
    const S_PAY = { center: [0.0, 0.5, -0.05], width: 3.1, az: 82, el: 16 };
    const F_TW = { center: [0.0, 0.35, 0], width: 3.1, az: 40, el: 16 };
    const shots = [
      [0, F_OPEN],
      [1.8, F_HOOK, 'inOut'],
      [T.part - 0.2, { ...F_HOOK, az: 42 }, 'linear'],
      ...whipOut(T.part, { ...F_HOOK, az: 42 }, 40),
      ...whipIn(T.part, S_PART, -45),
      [T.problem - 0.3, { ...S_PART, az: 74, width: 2.9 }, 'linear'],
      [T.problem + 0.6, S_PROB, 'inOut'],
      [T.gather - 0.2, { ...S_PROB, az: 78, width: 3.0 }, 'linear'],
      ...whipOut(T.gather, { ...S_PROB, az: 78, width: 3.0 }, 40),
      ...whipIn(T.gather, F_GATH, -45),
      [T.first - 0.2, { ...F_GATH, az: 30, width: 2.9 }, 'linear'],
      ...whipOut(T.first, { ...F_GATH, az: 30, width: 2.9 }, -40),
      ...whipIn(T.first, S_SET, 45),
      [T.second - 0.2, { ...S_SET, az: 70, width: 2.8 }, 'linear'],
      ...whipOut(T.second, { ...S_SET, az: 70, width: 2.8 }, -40),
      ...whipIn(T.second, F_LEFT, 45),
      [T.third - 0.2, { ...F_LEFT, az: 44, width: 2.9 }, 'linear'],
      ...whipOut(T.third, { ...F_LEFT, az: 44, width: 2.9 }, 40),
      ...whipIn(T.third, S_SET, -45),
      [T.payoff - 0.1, { ...S_SET, az: 70, width: 2.8 }, 'linear'],
      [T.payoff + 0.9, S_PAY, 'inOut'],
      [T.twist - 0.2, { ...S_PAY, az: 78, width: 3.2, center: [0, 0.55, -0.05] }, 'linear'],
      ...whipOut(T.twist, { ...S_PAY, az: 78, width: 3.2, center: [0, 0.55, -0.05] }, -40),
      ...whipIn(T.twist, F_TW, 45),
      [T.loop - 0.1, { ...F_TW, az: 34, width: 3.2 }, 'linear'],
      [T.end, F_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const stops = [tStop3, tStop2, tStop1];                         // when each wheel (front, middle, back) reaches its number
    const sets = [tSet3, tSet2, tSet1];
    const blockedAt = [tJ1, tJ2];
    const turns = [                                                  // [from, to, direction] of each turn of the dial
      [G.t0, G.t1, -1], [L2.t0, L2.t1, 1], [R3.t0, R3.t1, -1], [TW0, T.end + 1, 1],
    ];

    function update(t) {
      const [aD, aM, aB] = angles(t);
      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const kk = blockedAt.reduce((s, tb) => s + shake(t, tb + 0.05, 0.018, 0.3), 0) + shake(t, tDrops + 0.12, 0.014, 0.28);
      sh.center = [sh.center[0] + kk, sh.center[1] + kk * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.4, sh.width * 0.9), [3.0, 8.0, 5.5]);

      // the glass move: solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 1 - ramp(t, 0.0, 0.6, 'inOut') : ramp(t, T.loop + 0.8, T.end, 'inOut');
      setOpacity(skinMat, 0.95 * solid); skinMat.depthWrite = false;
      setOpacity(faceMat, 0.12 + 0.86 * solid); faceMat.depthWrite = false;

      // the moving parts
      dialG.rotation.z = aD;
      wFront.rotation.z = aD; wMid.rotation.z = aM; wBack.rotation.z = aB;
      const bd = barDown(t);
      bar.position.y = BAR_Y - ND * bd;
      barSpring.position.y = bar.position.y + BAR.h / 2;
      barSpring.setLength(BODY.y1 - 0.04 - barSpring.position.y);
      shackle.position.y = shackleLift(t);

      // --- the notch markers
      for (let w = 0; w < 3; w++) {
        const mk = markers[w];
        let a = 0, c = YEL, boost = 0;
        if (t >= tNotch - 0.05 && t < T.gather) { a = window01(t, tNotch - 0.05, T.gather + 0.3, 0.12, 0.3); boost = 0.6 * pulse(t, tNotch + 0.1 + 0.08 * w, 0.4); }
        if (t >= T.gather && t < stops[w]) a = 0.55;
        if (t >= stops[w] && t < T.twist) { a = 0.95; c = GREEN; boost = 0.6 * pulse(t, sets[w] + 0.1, 0.4) + 0.5 * pulse(t, tRow + 0.1, 0.4); }
        if (t >= T.twist) {
          a = 0.95 * (1 - ramp(t, T.loop + 0.3, T.end - 0.4, 'inOut'));
          c = t >= leaves[w] ? RED : GREEN;
          boost = t >= leaves[w] ? 0.6 * pulse(t, leaves[w] + 0.1, 0.4) : 0;
        }
        show(mk, a); mk.material.color.copy(c).multiplyScalar(1 + boost);
      }
      // the top line
      let la = 0, lc = YEL;
      if (t >= T.problem && t < T.gather + 0.5) la = 0.8 * window01(t, tLine - 0.1, T.gather + 0.4, 0.15, 0.3);
      if (t >= T.payoff && t < T.twist + 0.6) { la = 0.9 * window01(t, tRow - 0.15, T.twist + 0.5, 0.15, 0.3); lc = GREEN; }
      show(topLine, la); topLine.material.color.copy(lc).multiplyScalar(1 + 0.5 * pulse(t, tLine + 0.1, 0.4) + 0.5 * pulse(t, tRow + 0.1, 0.4));
      // the blocked ring where the bar meets the front wheel's edge (problem)
      const blockA = blockedAt.reduce((m, tb) => Math.max(m, window01(t, tb - 0.02, tb + 0.6, 0.06, 0.25)), 0);
      const ra = t >= T.problem && t < T.gather ? blockA : 0;
      show(ring, 0.9 * ra); show(ringCore, 0.85 * ra);
      ring.position.set(0, RW + 0.01, WZ[0]); ringCore.position.copy(ring.position);
      ring.quaternion.copy(camera.quaternion); ringCore.quaternion.copy(camera.quaternion);
      ring.material.color.copy(RED).multiplyScalar(1 + 0.6 * blockedAt.reduce((m, tb) => m + pulse(t, tb + 0.04, 0.35), 0));
      ringCore.material.color.copy(WHITE);
      // the catch flashes (at the peg that drives the caught wheel)
      let fa = 0, fp = null;
      for (const c of catches) {
        const v = window01(t, c.t - 0.02, c.t + 0.45, 0.05, 0.3);
        if (v > fa) {
          fa = v;
          const lead = c.wheel === 1 ? aD : aM, z = c.wheel === 1 ? (WZ[0] + WZ[1]) / 2 : (WZ[1] + WZ[2]) / 2;
          fp = [Math.cos(lead) * RP, Math.sin(lead) * RP, z];
        }
      }
      show(flash, 0.9 * fa);
      if (fp) flash.position.set(...fp);
      flash.quaternion.copy(camera.quaternion);
      flash.material.color.copy(YEL).multiplyScalar(1 + 0.6 * fa);
      // the pull on the shackle (problem: "opens")
      const pa = t >= T.problem && t < T.gather ? window01(t, tOpens - 0.1, T.gather - 0.2, 0.12, 0.25) : 0;
      mPull.opacity = 0.95 * pa; mPull.color.copy(blockA > 0.3 ? RED : YEL);
      const top = SH.arcY + SH.x + SH.r + shackle.position.y;
      pullArrow.setFromTo([0, top + 0.05, SH.z], [0, top + 0.36, SH.z], pa > 0.01 ? 1 : 0);
      // the turn arrow round the dial: shows which way the dial is going
      let ta = 0, dir = 1;
      for (const [a0, a1, d] of turns) { const v = window01(t, a0 - 0.05, a1, 0.15, 0.25); if (v > ta) { ta = v; dir = d; } }
      if (t < 1.6) { ta = Math.max(ta, window01(t, -1, 1.6, 0.1, 0.4)); dir = 1; }
      mTurn.opacity = 0.95 * ta; mTurn.color.copy(YEL);
      turnArc.visible = turnHead.visible = ta > 0.01;
      const arcR = DIAL.rOut + 0.12, a0 = Math.PI * 0.2;                    // the arc runs over the top of the dial
      turnArc.position.set(0, 0, DIAL.z1 + 0.02); turnArc.rotation.set(0, 0, a0);
      const tipA = dir > 0 ? a0 + Math.PI * 0.55 : a0;
      turnHead.position.set(Math.cos(tipA) * arcR, Math.sin(tipA) * arcR, DIAL.z1 + 0.02);
      turnHead.rotation.set(0, 0, tipA + (dir > 0 ? 0 : Math.PI));

      // part glows
      M.wheel.emissiveIntensity = 0.08 + 0.5 * pulse(t, tWheels + 0.12, 0.5) + 0.3 * pulse(t, tGrab + 0.1, 0.45);
      M.bar.emissiveIntensity = 0.08 + 0.6 * pulse(t, cue('problem:only') + 0.1, 0.5) + 0.7 * pulse(t, tBar + 0.1, 0.45) + 0.5 * pulse(t, tDrops + 0.2, 0.45);

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // the dial's detents: a soft tick every eighth of a turn, read from the same motion
    {
      let last = Math.floor(dial(0) / (TAU / 8)), lt = -1;
      for (let t = 0; t < T.end; t += 1 / 240) {
        const n = Math.floor(dial(t) / (TAU / 8));
        if (n !== last) { if (t - lt > 0.09) { SND(t, 'tick', -24, { pitch: 1.5 }); lt = t; } last = n; }
      }
    }
    for (const c of catches) SND(c.t, 'click', -9, { pitch: c.wheel === 1 ? 1.0 : 0.9 });
    SND(tStop1 + 0.02, 'tick', -13, { pitch: 1.0 }); SND(tSet1 + 0.25, 'tick', -12, { pitch: 1.6 });
    SND(tStop2 + 0.02, 'tick', -13, { pitch: 1.0 }); SND(tSet2 + 0.25, 'tick', -12, { pitch: 1.75 });
    SND(tStop3 + 0.02, 'tick', -13, { pitch: 1.0 }); SND(tSet3 + 0.25, 'tick', -12, { pitch: 1.9 });
    cutWhoosh(T.part); cutWhoosh(T.gather); cutWhoosh(T.first); cutWhoosh(T.second); cutWhoosh(T.third); cutWhoosh(T.twist);
    SND(tWheels + 0.05, 'pop', -12);
    SND(tNotch + 0.05, 'pop', -12, { pitch: 1.1 });
    SND(tOpens + 0.05, 'pop', -13, { pitch: 0.95 });
    for (const tb of blockedAt) { SND(tb + 0.06, 'thunk', -10, { pitch: 1.15 }); SND(tb + 0.1, 'buzz', -16); }
    SND(tLine + 0.1, 'tick', -14, { pitch: 1.3 });
    SND(tRow + 0.12, 'tick', -12, { pitch: 2.0 });
    SND(tDrops + 0.14, 'clunk', -10);
    SND(tPop + 0.08, 'ding', -12);
    SND(tShut + 0.28, 'click', -10, { pitch: 1.1 });
    for (const w of [0, 1, 2]) if (leaves[w] < T.loop) SND(leaves[w] + 0.05, 'buzz', -20, { pitch: 1.0 + 0.1 * w });

    return { update, sounds };
  },
};
