// Episode 009 — the Stockbridge damper on a power line.
// Two sets, joined by whip-pans:
//   A (the line)  — a stretch of conductor hanging from a suspension clamp under a polymer insulator and a crossarm,
//                   with a Stockbridge damper clamped to it near the clamp: a hub, a short stranded steel "messenger"
//                   cable and two weights (blue). A wave travels along the conductor (slowed down and exaggerated).
//   W (the wind)  — the conductor seen end-on, sliced: its strands, the breeze flowing round it and the little
//                   whirlpools (vortices) it sheds from top and bottom in turn, tugging it up and down.
// The damper's weights lag behind the clamp, the messenger cable bends, its strands rub, and the shaking becomes heat;
// past the damper the wave is gone. Everything is a pure function of time; cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const smooth = (u) => { u = clamp(u); return u * u * (3 - 2 * u); };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem') - 0.05, shake: cue('shake'), danger: cue('danger'), reach: cue('reach') - 0.05,
      heat: cue('heat') - 0.05, payoff: cue('payoff') - 0.05, loop: cue('loop'), end: duration,
    };
    const tDumb = cue('hook:dumbbells');
    const tLines = cue('hook:lines');
    const tThousand = cue('hook:thousand');
    const tDamper = cue('part:stockbridge');
    const tWeights = cue('part:weights') - 0.05;
    const tCable = cue('part:steel') - 0.05;
    const tClamped = cue('part:clamped');
    const tBreeze = cue('problem:gentle');
    const tSheds = cue('problem:sheds');
    const tWhirl = cue('problem:whirlpools');
    const tUp = cue('shake:up');
    const tDown = cue('shake:down');
    const tDozens = cue('shake:dozens') - 0.05;
    const tBending = cue('danger:bending');
    const tCracks = cue('danger:cracks') + 0.05;
    const tHangs = cue('danger:hangs') - 0.05;
    const tTower = cue('danger:tower');
    const tWave = cue('reach:wave');
    const tReaches = cue('reach:damper');
    const tHeavy = cue('reach:heavy');
    const tLag = cue('reach:lag');
    const tFlexes = cue('heat:flexes');
    const tStrands = cue('heat:strands');
    const tRub = cue('heat:rub');
    const tHeatW = cue('heat:heat');
    const tDies = cue('payoff:dies');
    const tThere = cue('payoff:there');

    // which set: W from "problem" until "dozens"
    const inW = (t) => t >= T.problem && t < tDozens;
    // the damper is on the line except while the line is shown "left alone" (from "dozens" to "reach")
    const damperOn = (t) => t < tDozens || t >= T.reach;

    // ------------------------------------------------------------------ dimensions (set A)
    const Y0 = 0.6;                 // conductor height at rest
    const RC = 0.05;                // conductor radius
    const XC = -1.5;                // suspension clamp
    const XD = -0.75;               // damper clamp
    const X0 = -4.6, X1 = 7.2;      // conductor drawn from X0 to X1
    const HUB_Y = -0.23;            // messenger axis below the conductor (damper-local)
    const HUB_X = 0.06;             // hub half length
    const ARM = { 1: 0.38, [-1]: 0.3 };      // free length of each messenger arm (to the weight's face)
    const WS = { 1: 1.0, [-1]: 0.85 };       // weight scale (the two weights differ, as on real dampers)
    const WL = 0.32, BORE = 0.13;            // weight length (scale 1), depth the messenger goes into it
    const LAM = 1.5, PER = 0.75;             // wave length and period (slowed down and exaggerated)
    const TAU = 0.1;                         // what is left of the wave past a working damper

    // ------------------------------------------------------------------ the wave (pure functions of x, t)
    const amp = (t) => {
      if (t < tDozens) return 0.05;
      if (t < T.payoff) return 0.1;
      return lerp(0.1, 0.05, ramp(t, T.payoff + 0.5, T.end - 0.2, 'inOut'));
    };
    // a wave front arriving from the right during "reach": it gets to the damper on "damper"
    const xFront = (t) => {
      if (t < T.reach || t >= T.heat) return -99;
      const v = (2.4) / Math.max(0.3, tReaches + 0.05 - (T.reach + 0.05));
      return XD + 2.4 - v * (t - (T.reach + 0.05));
    };
    const frontF = (x, t) => { const xf = xFront(t); return xf < -50 ? 1 : smooth((x - xf) / 0.6 + 0.5); };
    // the damper takes the wave out: full wave right of it, a fraction left of it
    const damperF = (x, t) => {
      if (!damperOn(t)) return 1;
      if (x >= XD) return lerp(0.35, 1, smooth((x - XD) / 0.55));
      return lerp(TAU, 0.35, smooth((x - (XD - 0.3)) / 0.3));
    };
    // the suspension clamp holds the conductor still: a node there (sharp bend just beside it)
    const nodeF = (x) => smooth(Math.abs(x - XC) / 0.42);
    const phase = (x, t) => 2 * Math.PI * (x / LAM + t / PER);     // travels toward -x (toward the clamp)
    const w = (x, t) => amp(t) * damperF(x, t) * nodeF(x) * frontF(x, t) * Math.sin(phase(x, t));
    const lineY = (x, t) => Y0 + w(x, t);
    const slope = (x, t) => (w(x + 0.01, t) - w(x - 0.01, t)) / 0.02;
    // the damper: its clamp rides the conductor; the weights lag behind, bending the messenger arms
    const LAGS = { 1: 1.25, [-1]: 0.95 };
    const tipBend = (sg, t) => {
      const aD = amp(t) * damperF(XD, t) * frontF(XD, t);
      return -1.5 * aD * Math.sin(phase(XD, t) - LAGS[sg]);
    };
    const bendRate = (sg, t) => (tipBend(sg, t + 0.01) - tipBend(sg, t - 0.01)) / 0.02;
    const shape = (s) => (s * s * (3 - s)) / 2;     // cantilever bending shape, 0..1 with zero slope at the root

    // ------------------------------------------------------------------ materials
    const M = {
      cond: mat.metal('#b7bdc6', 0.38),
      clampA: mat.metal('#a3aab4', 0.4),
      hub: mat.metal('#b0b6bf', 0.36),
      strand: mat.metal('#d3d8df', 0.26),
      core: mat.metal('#9aa1ab', 0.3),
      wt: mat.signal(C.cold, 0.06),
      wtFront: mat.signal(C.cold, 0.06),
      wtCut: mat.cut('#74bdf5'),
      ghost: mat.ghost(C.ghost, 0.05, 0.5),
      ins: mat.plastic('#8d939c', 0.55),
      insRod: mat.plastic('#c9ccd2', 0.5),
      arm: mat.darkSteel(),
      fit: mat.metal('#8a919c', 0.35),
      // set W
      al: mat.metal('#c3c8cf', 0.32),
      st: mat.metal('#7d8591', 0.35),
      alCut: mat.cut('#e9dcc3'),
      stCut: mat.cut('#c9c2b4'),
    };
    M.wtFront.transparent = true;
    const mk = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.008) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const noShadow = (o) => { o.traverse((c) => { c.castShadow = false; c.receiveShadow = false; }); return o; };

    stage.floor.position.y = -0.55;

    // ================================================================== SET A: THE LINE
    const setA = new THREE.Group(); scene.add(setA);
    // conductor (rebuilt every frame along the wave)
    const cond = P.mesh(new THREE.BufferGeometry(), M.cond); setA.add(cond);
    const condCurve = (t, x0 = X0, x1 = X1, n = 240) => {
      const pts = []; for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); pts.push(V3(x, lineY(x, t), 0)); }
      return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    };
    // lay lines on the conductor (a few helical strands drawn just proud of its surface, near the clamps)
    const lay = P.mesh(new THREE.BufferGeometry(), M.cond); setA.add(lay);

    // suspension clamp (saddle + keeper + hanger)
    const sus = new THREE.Group(); sus.position.set(XC, Y0, 0); setA.add(sus);
    {
      const sad = P.axisCylinder(RC + 0.032, -0.2, 0.2, M.clampA, { seg: 48 }); sus.add(sad);
      mk(sus, -0.13, 0.13, RC + 0.01, RC + 0.07, -0.055, 0.055, M.clampA, 0.02);
      for (const x of [-0.09, 0.09]) { const u = P.cylinder(0.016, 0.2, M.fit); u.rotation.x = Math.PI / 2; u.position.set(x, 0, 0); sus.add(u); }
      mk(sus, -0.03, 0.03, RC + 0.06, 0.26, -0.02, 0.02, M.fit, 0.01);
      const eye = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.012, 10, 28), M.fit); eye.position.set(0, 0.28, 0); sus.add(eye);
    }
    // polymer insulator: rod with sheds, end fittings
    const INS_Y0 = Y0 + 0.32, INS_Y1 = Y0 + 1.72;
    {
      const rod = P.cylinder(0.026, INS_Y1 - INS_Y0, M.insRod); rod.position.set(XC, (INS_Y0 + INS_Y1) / 2, 0); setA.add(rod);
      const n = 13;
      for (let i = 0; i < n; i++) {
        const y = lerp(INS_Y0 + 0.12, INS_Y1 - 0.12, i / (n - 1));
        const r = i % 2 ? 0.1 : 0.14;
        const sh = P.cylinder(r, 0.018, M.ins, { rTop: r * 0.55, segments: 48 }); sh.position.set(XC, y, 0); setA.add(sh);
      }
      for (const [y, h] of [[INS_Y0 + 0.03, 0.1], [INS_Y1 - 0.03, 0.1]]) { const f = P.cylinder(0.04, h, M.fit); f.position.set(XC, y, 0); setA.add(f); }
    }
    // crossarm: a short lattice of angle steel along z
    const ARM_Y = INS_Y1 + 0.12, AZ0 = -1.5, AZ1 = 0.32;
    {
      mk(setA, XC - 0.09, XC + 0.09, ARM_Y, ARM_Y + 0.04, AZ0, AZ1, M.arm, 0.006);
      mk(setA, XC - 0.09, XC + 0.09, ARM_Y + 0.3, ARM_Y + 0.34, AZ0, AZ1 - 0.25, M.arm, 0.006);
      for (const sx of [-1, 1]) {
        mk(setA, XC + sx * 0.09 - 0.012, XC + sx * 0.09 + 0.012, ARM_Y, ARM_Y + 0.04, AZ0, AZ1, M.arm, 0.004);
        for (let k = 0; k < 6; k++) {
          const z0 = lerp(AZ0, AZ1 - 0.25, k / 6), z1 = lerp(AZ0, AZ1 - 0.25, (k + 1) / 6);
          const L = Math.hypot(z1 - z0, 0.3);
          const d = P.box(0.016, L, 0.016, M.arm, 0.004); d.position.set(XC + sx * 0.085, ARM_Y + 0.17, (z0 + z1) / 2);
          d.rotation.x = (k % 2 ? 1 : -1) * Math.atan2(z1 - z0, 0.3); setA.add(d);
        }
      }
      const tipP = mk(setA, XC - 0.1, XC + 0.1, ARM_Y - 0.03, ARM_Y + 0.34, AZ1 - 0.06, AZ1, M.arm, 0.006); void tipP;
      const hang = P.cylinder(0.02, 0.1, M.fit); hang.position.set(XC, INS_Y1 + 0.07, 0); setA.add(hang);
    }

    // ------------------------------------------------------------------ the Stockbridge damper
    const dmp = new THREE.Group(); setA.add(dmp);
    {
      // clamp on the conductor: jaw + keeper with a bolt, body down to the hub
      const jaw = P.axisCylinder(RC + 0.026, -0.075, 0.075, M.clampA, { seg: 48 }); dmp.add(jaw);
      mk(dmp, -0.075, 0.075, -RC - 0.05, -RC + 0.005, -0.045, 0.045, M.clampA, 0.012);
      const bolt = P.cylinder(0.014, 0.16, M.fit); bolt.rotation.x = Math.PI / 2; bolt.position.set(0, -RC - 0.03, 0); dmp.add(bolt);
      const nut = P.cylinder(0.026, 0.02, M.fit, { segments: 6 }); nut.rotation.x = Math.PI / 2; nut.position.set(0, -RC - 0.03, 0.08); dmp.add(nut);
      mk(dmp, -0.032, 0.032, HUB_Y + 0.02, -RC - 0.04, -0.026, 0.026, M.clampA, 0.01);
      const hub = P.axisCylinder(0.042, -HUB_X, HUB_X, M.hub, { seg: 40 }); hub.position.y = HUB_Y; dmp.add(hub);
    }
    // weights: back half (solid, with cut faces showing the bore and the messenger end), front half fades to glass
    const wProfile = [[0.024, 0], [0.05, 0], [0.085, 0.03], [0.11, 0.08], [0.12, 0.15], [0.118, 0.22], [0.1, 0.28], [0.06, 0.315], [0, 0.32], [0, BORE], [0.024, BORE]];
    const weights = {};
    for (const sg of [1, -1]) {
      const g = new THREE.Group(); dmp.add(g);
      const inner = new THREE.Group(); g.add(inner);
      inner.rotation.z = -sg * Math.PI / 2;   // lathe axis (+Y) along +x for the right weight, -x for the left
      inner.scale.setScalar(WS[sg]);
      const back = P.latheCut(wProfile, M.wt, M.wtCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 64 });
      inner.add(back);
      const frontPts = [...wProfile, wProfile[0]].map(([r, y]) => new THREE.Vector2(r, y));
      const front = P.mesh(new THREE.LatheGeometry(frontPts, 64, -Math.PI / 2, Math.PI), M.wtFront);
      inner.add(front);
      const gh = noShadow(P.mesh(new THREE.LatheGeometry(frontPts, 64, -Math.PI / 2, Math.PI), M.ghost));
      inner.add(gh);
      // a "rigid" ghost of the weight: where it would be if it did not lag (shown on "lag behind")
      const rig = new THREE.Group(); dmp.add(rig);
      const rigIn = new THREE.Group(); rig.add(rigIn); rigIn.rotation.z = -sg * Math.PI / 2; rigIn.scale.setScalar(WS[sg]);
      const rigM = mat.ghost(C.accent, 0.06, 0.7);
      rigIn.add(noShadow(P.mesh(new THREE.LatheGeometry(frontPts, 48, 0, Math.PI * 2), rigM)));
      weights[sg] = { g, rig, rigM };
    }
    // messenger cable: 1 core + 6 helical outer strands per arm (rebuilt every frame along the bent arm)
    const RS = 0.0085, RH = 0.0155, LAYP = 0.11;
    const strands = { 1: [], [-1]: [] };
    for (const sg of [1, -1]) for (let k = 0; k < 7; k++) { const m = P.mesh(new THREE.BufferGeometry(), k === 0 ? M.core : M.strand); dmp.add(m); strands[sg].push(m); }
    // messenger centre line for arm sg (damper-local): from the hub to BORE inside the weight
    const armPt = (sg, s, d) => {   // s in [0, 1 + bore fraction]
      const L = ARM[sg];
      if (s <= 1) return [sg * (HUB_X + s * L), HUB_Y + d * shape(s)];
      const sl = (d * 1.5) / L;     // slope at the face (shape'(1) = 1.5)
      const ex = (s - 1) * L;
      return [sg * (HUB_X + L + ex), HUB_Y + d + sl * ex];
    };
    const armSlope = (sg, s, d) => { const L = ARM[sg]; const ss = Math.min(1, s); return (d * (6 * ss - 3 * ss * ss)) / 2 / L; };
    function buildArm(sg, d) {
      const L = ARM[sg], sEnd = 1 + (BORE * WS[sg] - 0.01) / L, sStart = -HUB_X / L * 0.6;
      const N = 70;
      for (let k = 0; k < 7; k++) {
        const pts = [];
        for (let i = 0; i <= N; i++) {
          const s = lerp(sStart, sEnd, i / N);
          const [x, y] = armPt(sg, Math.max(0, s), d);
          const xx = s < 0 ? sg * (HUB_X + s * L) : x;
          if (k === 0) { pts.push(V3(xx, y, 0)); continue; }
          const a = (k - 1) * (Math.PI / 3) + sg * (Math.abs(xx) / LAYP) * 2 * Math.PI;
          const sl = armSlope(sg, Math.max(0, s), d) * sg;     // dy/dx in world x
          const nx = -sl / Math.hypot(1, sl), ny = 1 / Math.hypot(1, sl);
          pts.push(V3(xx + RH * Math.cos(a) * nx, y + RH * Math.cos(a) * ny, RH * Math.sin(a)));
        }
        const m = strands[sg][k];
        m.geometry.dispose();
        m.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), N * 2, RS, 6, false);
      }
    }

    // ------------------------------------------------------------------ annotations (set A)
    const glowTube = () => { const o = new THREE.Mesh(new THREE.BufferGeometry(), mat.glow()); o.renderOrder = 10; setA.add(o); return o; };
    const glowRing = (r, tube, parent = setA) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), mat.glow()); o.renderOrder = 10; parent.add(o); return o; };
    const waveGlow = glowTube();          // yellow along the travelling wave ("wave")
    const deadGlow = glowTube();          // green on the calm stretch past the damper ("dies out")
    const bendGlow = glowTube();          // yellow at the clamp mouth ("bending")
    const armGlow = { 1: glowTube(), [-1]: glowTube() };   // yellow ("flexes") then orange ("heat") along the messenger
    for (const sg of [1, -1]) dmp.add(armGlow[sg]);
    const crackRing = glowRing(RC + 0.035, 0.009), crackCore = glowRing(RC + 0.035, 0.003); crackCore.renderOrder = 11;
    const crackBits = [];
    for (let k = 0; k < 5; k++) { const o = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.008, 0.008), mat.glow()); o.renderOrder = 12; setA.add(o); crackBits.push(o); }
    const dmpRing = glowRing(0.12, 0.008, dmp), dmpCore = glowRing(0.12, 0.003, dmp); dmpCore.renderOrder = 11;
    // heat: little orange motes rising from the messenger arms
    const NH = 36;
    const heatMat = mat.emissive(C.hot, 2.0); heatMat.transparent = true;
    const heat = new THREE.InstancedMesh(new THREE.SphereGeometry(0.007, 8, 6), heatMat, NH); heat.frustumCulled = false; heat.renderOrder = 12; dmp.add(heat);
    // rubbing glints between the strands
    const NG = 16;
    const glintMat = mat.emissive(C.accent, 2.2); glintMat.transparent = true;
    const glints = new THREE.InstancedMesh(new THREE.SphereGeometry(0.0055, 8, 6), glintMat, NG); glints.frustumCulled = false; glints.renderOrder = 12; dmp.add(glints);
    const dummy = new THREE.Object3D();

    // ================================================================== SET W: THE WIND, END-ON
    const WY = 1.0;
    const setW = new THREE.Group(); setW.position.set(0, WY, 0); scene.add(setW);
    const condW = new THREE.Group(); setW.add(condW);
    const RW = 0.032;     // strand radius (end-on scale)
    const RCW = 0.224;    // conductor radius (end-on scale)
    {
      const add = (x, y, steel) => {
        const c = P.mesh(new THREE.CylinderGeometry(RW * 0.97, RW * 0.97, 1.8, 28), [steel ? M.st : M.al, steel ? M.stCut : M.alCut, steel ? M.stCut : M.alCut]);
        c.rotation.x = Math.PI / 2; c.position.set(x, y, -0.9); condW.add(c);
      };
      add(0, 0, true);
      for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; add(Math.cos(a) * 2 * RW, Math.sin(a) * 2 * RW, true); }
      for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6 + 0.13; add(Math.cos(a) * 4 * RW, Math.sin(a) * 4 * RW, false); }
      for (let i = 0; i < 18; i++) { const a = i * Math.PI / 9 + 0.05; add(Math.cos(a) * 6 * RW, Math.sin(a) * 6 * RW, false); }
    }
    // streamlines of the breeze round the conductor (potential flow round a cylinder), particles along them
    const AEFF = RCW + 0.07;
    const streamY = (x, c) => {   // solve y (1 - a^2 / (x^2 + y^2)) = c (bisection), y with the sign of c
      const cc = Math.abs(c), f = (y) => y * (1 - (AEFF * AEFF) / (x * x + y * y)) - cc;
      let lo = Math.sqrt(Math.max(AEFF * AEFF - x * x, 0)) + 1e-6, hi = cc + 1;
      for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2; if (f(m) > 0) hi = m; else lo = m; }
      return Math.sign(c) * (lo + hi) / 2;
    };
    const streams = [];
    for (const c of [-0.95, -0.72, -0.5, -0.32, -0.16, 0.16, 0.32, 0.5, 0.72, 0.95]) {
      const pts = [];
      for (let i = 0; i <= 80; i++) { const x = lerp(-2.0, 2.4, i / 80); pts.push(V3(x, streamY(x, c), 0.08)); }
      const curve = new THREE.CatmullRomCurve3(pts);
      const f = P.flow(curve, { count: Math.round(14 + 6 * (1 - Math.abs(c))), size: 0.016, color: C.air, intensity: 1.8 }); f.renderOrder = 9; setW.add(f);
      streams.push({ f, c });
    }
    // vortices shed from top and bottom in turn
    const TV = PER;                          // one top + one bottom vortex per period
    const UV = 0.85, NV = 14, MV = 10;
    const vortMat = mat.emissive(C.air, 2.0);
    const vort = new THREE.InstancedMesh(new THREE.SphereGeometry(0.017, 10, 8), vortMat, NV * MV); vort.frustumCulled = false; vort.renderOrder = 10; setW.add(vort);
    const bobAmp = (t) => 0.035 * ramp(t, tSheds, tSheds + 1.2, 'inOut') + 0.03 * ramp(t, T.shake - 0.3, tUp, 'inOut');
    const bob = (t) => bobAmp(t) * Math.sin(2 * Math.PI * (t - tUp) / TV);
    // up / down arrows
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mUp = arrowMat(C.accent), mDown = arrowMat(C.accent);
    const aUp = P.arrow(mUp, { shaft: 0.018, head: 0.05, headLength: 0.1 }); setW.add(aUp);
    const aDown = P.arrow(mDown, { shaft: 0.018, head: 0.05, headLength: 0.1 }); setW.add(aDown);
    for (const a of [aUp, aDown]) a.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT ARE'], ['THESE ', ['FOR', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    let lastT = 0;
    const dmpWorld = (lx, ly) => {   // damper-local point -> world (the damper group's transform for lastT)
      const t = lastT, yc = lineY(XD, t), th = Math.atan(slope(XD, t));
      return V3(XD + lx * Math.cos(th) - ly * Math.sin(th), yc + lx * Math.sin(th) + ly * Math.cos(th), 0);
    };
    overlay.label({ text: 'Stockbridge damper', color: C.accent, anchor: () => dmpWorld(0, HUB_Y - 0.04), at: [540, 1130], from: tDamper, to: tWeights - 0.1 });
    overlay.label({ text: 'Weights', color: C.cold, anchor: () => dmpWorld(HUB_X + ARM[1] + 0.16, HUB_Y - 0.1), at: [790, 1110], from: tWeights, to: T.problem - 0.05 });
    overlay.label({ text: 'Steel cable', color: C.accent, anchor: () => dmpWorld(-HUB_X - ARM[-1] * 0.5, HUB_Y), at: [300, 1110], from: tCable, to: T.problem - 0.05 });
    overlay.label({ text: 'Suspension clamp', color: C.accent, anchor: () => V3(XC, Y0 + RC + 0.07, 0.05), at: [770, 900], from: tHangs, to: T.reach - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.75, 0.82, 0.0], width: 3.3, az: -22, el: 8 };
    const A_DMP = { center: [XD + 0.05, Y0 - 0.12, 0.0], width: 2.3, az: -10, el: 8 };
    const A_DMP2 = { center: [XD + 0.05, Y0 - 0.2, 0.0], width: 1.95, az: 4, el: 6 };
    const A_CLAMPED = { center: [XD, Y0 - 0.05, 0.0], width: 1.55, az: 18, el: 14 };
    const W_IN = { center: [0.55, WY, 0.0], width: 3.2, az: 10, el: 6 };
    const W_UP = { center: [0.35, WY, 0.0], width: 2.6, az: 16, el: 8 };
    const A_WIDE = { center: [-0.2, 0.95, 0.0], width: 4.2, az: -14, el: 6 };
    const A_BEND = { center: [XC + 0.3, Y0 + 0.05, 0.0], width: 1.6, az: -34, el: 10 };
    const A_TOWER = { center: [XC + 0.05, Y0 + 0.75, 0.0], width: 2.7, az: -26, el: 6 };
    const A_REACH = { center: [XD + 0.7, Y0 - 0.05, 0.0], width: 3.0, az: 14, el: 6 };
    const A_LAG = { center: [XD + 0.05, Y0 - 0.2, 0.0], width: 1.75, az: 6, el: 4 };
    const H_IN = { center: [XD + 0.3, Y0 + HUB_Y, 0.0], width: 0.85, az: -26, el: 10 };
    const H_OUT = { center: [XD + 0.15, Y0 + HUB_Y + 0.02, 0.0], width: 1.2, az: -14, el: 8 };
    const PAY = { center: [-0.35, 0.72, 0.0], width: 3.1, az: -12, el: 6 };
    const shots = [
      [0, A_OPEN],
      [tLines, { center: [-0.7, 0.75, 0.0], width: 2.9, az: -16, el: 8 }, 'inOut'],
      [tDamper, A_DMP, 'inOut'],
      [tCable, A_DMP2, 'inOut'],
      [tClamped + 0.1, A_CLAMPED, 'inOut'],
      [T.problem - 0.2, { ...A_CLAMPED, az: 22, width: 1.5 }, 'linear'],
      ...whipOut(T.problem, { ...A_CLAMPED, az: 22, width: 1.5 }, 40),
      ...whipIn(T.problem, W_IN, -45),
      [tWhirl, { ...W_IN, az: 14, width: 3.0 }, 'inOut'],
      [tUp - 0.1, W_UP, 'inOut'],
      [tDozens - 0.2, { ...W_UP, az: 20, width: 2.5 }, 'linear'],
      ...whipOut(tDozens, { ...W_UP, az: 20, width: 2.5 }, 40),
      ...whipIn(tDozens, A_WIDE, -45),
      [T.danger + 0.3, { ...A_WIDE, az: -18, width: 3.9 }, 'inOut'],
      [tBending, A_BEND, 'inOut'],
      [tHangs - 0.1, { ...A_BEND, az: -30, width: 1.7 }, 'inOut'],
      [tTower + 0.2, A_TOWER, 'inOut'],
      [T.reach - 0.2, { ...A_TOWER, az: -22, width: 2.75 }, 'linear'],
      ...whipOut(T.reach, { ...A_TOWER, az: -22, width: 2.75 }, -40),
      ...whipIn(T.reach, A_REACH, 45),
      [tHeavy, { ...A_REACH, center: [XD + 0.3, Y0 - 0.12, 0], width: 2.4 }, 'inOut'],
      [tLag + 0.2, A_LAG, 'inOut'],
      [T.heat - 0.2, { ...A_LAG, az: 10, width: 1.7 }, 'linear'],
      ...whipOut(T.heat, { ...A_LAG, az: 10, width: 1.7 }, 40),
      ...whipIn(T.heat, H_IN, -45),
      [tRub, { ...H_IN, az: -18, width: 0.9 }, 'inOut'],
      [tHeatW + 0.2, H_OUT, 'inOut'],
      [T.payoff - 0.2, { ...H_OUT, az: -10, width: 1.25 }, 'linear'],
      ...whipOut(T.payoff, { ...H_OUT, az: -10, width: 1.25 }, 40),
      ...whipIn(T.payoff, PAY, -45),
      [tThere + 0.2, { ...PAY, az: -16, width: 3.0 }, 'inOut'],
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0), HOT = col(C.hot).multiplyScalar(2.1);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const setTube = (o, curve, r, n = 160) => { o.geometry.dispose(); o.geometry = new THREE.TubeGeometry(curve, n, r, 10, false); };

    function update(t) {
      lastT = t;
      const W = inW(t);
      setA.visible = !W; setW.visible = W;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tCracks, 0.025, 0.35) + shake(t, tReaches + 0.1, 0.02, 0.3);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.0, sh.width * 0.9), [3.4, 7.5, 7]);

      if (!W) {
        // ---------------- set A
        cond.geometry.dispose(); cond.geometry = new THREE.TubeGeometry(condCurve(t), 900, RC, 14, false);
        lay.visible = false;
        // the damper rides the conductor at XD
        const on = damperOn(t);
        dmp.visible = on;
        if (on) {
          const th = Math.atan(slope(XD, t));
          dmp.position.set(XD, lineY(XD, t), 0); dmp.rotation.z = th;
          for (const sg of [1, -1]) {
            const d = tipBend(sg, t);
            buildArm(sg, d);
            const [fx, fy] = armPt(sg, 1, d);
            const sl = (d * 1.5) / ARM[sg];
            const W8 = weights[sg];
            // the weight's lathe starts at its face (y = 0 of the profile); the messenger runs BORE into it
            W8.g.position.set(fx, fy, 0); W8.g.rotation.z = Math.atan(sl) * sg;
            // rigid ghost: where the weight would be with no lag (the arm unbent)
            const ra = window01(t, tLag - 0.1, T.heat - 0.05, 0.2, 0.15);
            W8.rig.visible = ra > 0.01; W8.rigM.uniforms.uOpacity.value = 0.05 * ra; W8.rigM.uniforms.uRim.value = 0.75 * ra;
            W8.rig.position.set(sg * (HUB_X + ARM[sg]), HUB_Y, 0);
          }
        }
        // the glass move: weights' near halves fade to glass in 0.6 s and come back for the loop
        const frontA = 0.95 * Math.max(1 - ramp(t, 0.0, 0.6, 'inOut'), ramp(t, T.end - 0.9, T.end, 'inOut'));
        setOpacity(M.wtFront, frontA);
        M.wt.emissiveIntensity = 0.06 + 0.7 * pulse(t, tWeights + 0.15, 0.5) + 0.3 * window01(t, tWeights, T.problem, 0.2, 0.2) + 0.7 * pulse(t, tHeavy + 0.15, 0.5) + 0.25 * window01(t, tHeavy, T.heat, 0.2, 0.2);
        M.wtFront.emissiveIntensity = M.wt.emissiveIntensity;
        M.clampA.emissive = col(C.accent);
        M.clampA.emissiveIntensity = 0.0;
        M.hub.emissive = col(C.accent); M.hub.emissiveIntensity = 0.45 * pulse(t, tClamped + 0.15, 0.5) + 0.4 * pulse(t, tDamper + 0.2, 0.5);
        // messenger strands: yellow on "steel cable" and "flexes", orange heat from "heat"
        const heatK = ramp(t, tHeatW - 0.1, tHeatW + 0.5, 'outCubic') * (1 - ramp(t, T.payoff + 0.6, tThere + 0.5, 'inOut'));
        M.strand.emissive = col(t > tRub ? C.hot : C.accent); M.core.emissive = M.strand.emissive;
        M.strand.emissiveIntensity = 0.5 * pulse(t, tCable + 0.2, 0.5) + 0.35 * heatK;
        M.core.emissiveIntensity = M.strand.emissiveIntensity;
        for (const sg of [1, -1]) {
          const g = armGlow[sg];
          const fa = window01(t, tFlexes - 0.05, tStrands, 0.15, 0.3), ha = 0.55 * heatK;
          const a = Math.max(0.38 * fa, 0.75 * ha);
          g.visible = on && a > 0.01;
          if (g.visible) {
            const d = tipBend(sg, t), pts = [];
            for (let i = 0; i <= 24; i++) { const [x, y] = armPt(sg, (i / 24) * 0.85, d); pts.push(V3(x, y, 0)); }
            setTube(g, new THREE.CatmullRomCurve3(pts), RH + RS + 0.006, 40);
            g.material.opacity = a; g.material.color.copy(heatK > fa * 0.6 ? HOT : YEL).multiplyScalar(1 + 0.4 * pulse(t, tHeatW + 0.15, 0.4));
          }
        }
        // rubbing glints: small sparks between strands, flickering with how fast each arm is bending
        const ga = window01(t, tRub - 0.1, T.payoff, 0.1, 0.2);
        for (let i = 0; i < NG; i++) {
          const sg = i % 2 ? 1 : -1, s = 0.08 + 0.6 * rand(400 + i);
          const d = tipBend(sg, t);
          const [x, y] = armPt(sg, s, d);
          const a = (i * 2.1) + sg * (Math.abs(x) / LAYP) * 2 * Math.PI;
          const rate = Math.min(1, Math.abs(bendRate(sg, t)) / 0.35);
          const fl = 0.5 + 0.5 * Math.sin(t * 40 + i * 1.7);
          dummy.position.set(x, y + RH * 0.9 * Math.cos(a), RH * 0.9 * Math.sin(a) + 0.004);
          dummy.scale.setScalar(on ? Math.max(0.0001, ga * rate * fl) : 0.0001); dummy.updateMatrix(); glints.setMatrixAt(i, dummy.matrix);
        }
        glints.instanceMatrix.needsUpdate = true;
        // heat motes rising
        const hm = heatK * (1 - ramp(t, T.payoff, T.payoff + 0.4));
        for (let i = 0; i < NH; i++) {
          const sg = i % 2 ? 1 : -1, s = 0.05 + 0.75 * rand(500 + i);
          const [x, y] = armPt(sg, s, tipBend(sg, t));
          const u = ((t * 0.45 + rand(600 + i)) % 1);
          dummy.position.set(x + 0.02 * Math.sin(t * 3 + i), y + 0.03 + u * 0.22, (rand(700 + i) - 0.5) * 0.04);
          dummy.scale.setScalar(on ? Math.max(0.0001, hm * Math.sin(Math.PI * u)) : 0.0001); dummy.updateMatrix(); heat.setMatrixAt(i, dummy.matrix);
        }
        heat.instanceMatrix.needsUpdate = true;
        // damper ring: "damper" (reach) and "right there" (payoff)
        const ra = Math.max(window01(t, tReaches - 0.05, tReaches + 0.8, 0.1, 0.3), window01(t, tThere - 0.05, tThere + 0.9, 0.1, 0.3), window01(t, tDamper - 0.05, tDamper + 0.7, 0.1, 0.25));
        for (const o of [dmpRing, dmpCore]) { o.position.set(0, 0, 0); o.rotation.y = Math.PI / 2; }
        show(dmpRing, 0.85 * ra); show(dmpCore, 0.7 * ra);
        dmpRing.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tReaches + 0.1, 0.4)); dmpCore.material.color.copy(WHITE);

        // yellow glow along the travelling wave ("wave ... reaches")
        const wa = window01(t, tWave - 0.1, tReaches + 0.7, 0.15, 0.35);
        waveGlow.visible = wa > 0.01;
        if (waveGlow.visible) {
          const xf = Math.max(XD, xFront(t) - 0.3);
          setTube(waveGlow, condCurve(t, xf, Math.min(X1, xf + 3.2), 120), RC + 0.012, 200);
          waveGlow.material.opacity = 0.7 * wa; waveGlow.material.color.copy(YEL);
        }
        // green on the calm stretch past the damper ("dies out")
        const da = window01(t, tDies - 0.1, T.loop + 0.6, 0.2, 0.5);
        deadGlow.visible = da > 0.01;
        if (deadGlow.visible) { setTube(deadGlow, condCurve(t, XC + 0.05, XD - 0.1, 40), RC + 0.012, 60); deadGlow.material.opacity = 0.7 * da; deadGlow.material.color.copy(GREEN).multiplyScalar(1 + 0.4 * pulse(t, tDies + 0.15, 0.4)); }
        // the bend at the clamp mouth ("bending"), the crack ("cracks")
        const ba = window01(t, tBending - 0.1, tHangs, 0.15, 0.3);
        bendGlow.visible = ba > 0.01;
        if (bendGlow.visible) { setTube(bendGlow, condCurve(t, XC + 0.2, XC + 0.62, 30), RC + 0.012, 40); bendGlow.material.opacity = 0.7 * ba; bendGlow.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tBending + 0.1, 0.4)); }
        const ca = window01(t, tCracks - 0.05, T.reach, 0.08, 0.2);
        const xr = XC + 0.215;
        for (const o of [crackRing, crackCore]) { o.position.set(xr, lineY(xr, t), 0); o.rotation.y = Math.PI / 2; }
        show(crackRing, 0.9 * ca); show(crackCore, 0.8 * ca);
        crackRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tCracks + 0.05, 0.4)); crackCore.material.color.copy(WHITE);
        crackBits.forEach((o, i) => {
          const a = (i / 5) * Math.PI * 1.6 + 0.4;
          const g = ca * ramp(t, tCracks, tCracks + 0.15, 'outCubic');
          o.visible = g > 0.01; o.material.opacity = 0.9 * g; o.material.color.copy(RED);
          o.position.set(xr + 0.03 + 0.012 * i, lineY(xr, t) + Math.cos(a) * (RC + 0.012), Math.sin(a) * (RC + 0.012));
          o.rotation.set(a, 0, 0.5 * (rand(900 + i) - 0.5));
        });
      }

      if (W) {
        // ---------------- set W
        const fa = ramp(t, T.problem + 0.1, tBreeze + 0.6, 'outCubic');
        for (const s of streams) s.f.update(t, { speed: 0.16, amount: fa });
        condW.position.y = bob(t);
        let n = 0;
        const k0 = Math.ceil((tSheds - tUp) / (TV / 2)), k1 = Math.floor((t - tUp) / (TV / 2));
        for (let kk = Math.max(k0, k1 - NV + 1); kk <= k1 && n < NV * MV; kk++) {
          const tk = tUp + kk * (TV / 2);
          const age = t - tk;
          if (age < 0) continue;
          const top = ((kk % 2) + 2) % 2 === 0;
          const sgn = top ? 1 : -1;
          const cx = RCW * 0.95 + UV * age;
          if (cx > 2.4) continue;
          const cy = bob(tk) + sgn * RCW * (0.6 - 0.1 * ramp(age, 0, 1.5));
          const r = 0.04 + 0.12 * ramp(age, 0, 1.2, 'outCubic');
          const fade = Math.min(1, age / 0.25) * (1 - ramp(cx, 2.0, 2.4, 'linear'));
          for (let i = 0; i < MV; i++) {
            const a = i * (2 * Math.PI * 1.4 / MV) - sgn * 5.5 * age;
            const ri = r * (0.3 + 0.7 * (i / (MV - 1)));
            dummy.position.set(cx + Math.cos(a) * ri, cy + Math.sin(a) * ri, 0.08);
            dummy.scale.setScalar(Math.max(0.0001, fade * (0.6 + 0.4 * (i / MV)) * (1 + 0.4 * pulse(t, tWhirl + 0.1, 0.5))));
            dummy.updateMatrix(); vort.setMatrixAt(n++, dummy.matrix);
          }
        }
        for (; n < NV * MV; n++) { dummy.scale.setScalar(0.0001); dummy.position.set(0, 0, 0); dummy.updateMatrix(); vort.setMatrixAt(n, dummy.matrix); }
        vort.instanceMatrix.needsUpdate = true;
        // up / down arrows on "up" and "down"
        const ua = window01(t, tUp - 0.1, tDozens, 0.12, 0.2) * (0.35 + 0.65 * pulse(t, tUp + 0.1, 0.45));
        const dna = window01(t, tDown - 0.1, tDozens, 0.12, 0.2) * (0.35 + 0.65 * pulse(t, tDown + 0.1, 0.45));
        mUp.opacity = Math.max(ua, 0.35 * window01(t, tUp - 0.1, tDozens, 0.12, 0.2)); mDown.opacity = Math.max(dna, 0.35 * window01(t, tDown - 0.1, tDozens, 0.12, 0.2));
        aUp.setFromTo([0, bob(t) + RCW + 0.06, 0.1], [0, bob(t) + RCW + 0.36, 0.1], ramp(t, tUp - 0.1, tUp + 0.2, 'outCubic'));
        aDown.setFromTo([0, bob(t) - RCW - 0.06, 0.1], [0, bob(t) - RCW - 0.36, 0.1], ramp(t, tDown - 0.1, tDown + 0.2, 'outCubic'));
        aUp.visible = mUp.opacity > 0.01 && t >= tUp - 0.1; aDown.visible = mDown.opacity > 0.01 && t >= tDown - 0.1;
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tDumb + 0.05, 'pop', -13, { pitch: 1.2 });
    SND(tDamper + 0.1, 'pop', -11);
    SND(tWeights, 'pop', -12, { pitch: 0.9 });
    SND(tCable, 'pop', -12, { pitch: 1.1 });
    SND(tClamped + 0.15, 'click', -10, { pitch: 1.1 });
    cutWhoosh(T.problem);
    SND(tBreeze, 'whoosh', -17, { dur: 2.6 });
    // one soft tick per vortex shed (alternating pitch, top / bottom)
    { const k0 = Math.ceil((tSheds - tUp) / (TV / 2)); for (let kk = k0; ; kk++) { const tk = tUp + kk * (TV / 2); if (tk > tDozens - 0.25) break; SND(tk, 'tick', -21, { pitch: kk % 2 ? 0.8 : 1.0 }); } }
    SND(tWhirl + 0.05, 'pop', -14, { pitch: 1.25 });
    SND(tUp + 0.05, 'tick', -12, { pitch: 1.3 });
    SND(tDown + 0.05, 'tick', -12, { pitch: 0.9 });
    cutWhoosh(tDozens);
    SND(tBending, 'slide', -16, { dur: 0.4 });
    SND(tCracks, 'click', -8, { pitch: 1.6 });
    SND(tCracks + 0.03, 'thunk', -12, { pitch: 1.3 });
    SND(tCracks + 0.06, 'buzz', -16);
    SND(tHangs, 'pop', -12);
    cutWhoosh(T.reach);
    SND(tReaches + 0.1, 'clunk', -12, { pitch: 1.1 });
    SND(tLag, 'turn', -16, { dur: 0.8 });
    cutWhoosh(T.heat);
    SND(tFlexes, 'slide', -16, { dur: 0.5 });
    SND(tRub, 'slide', -15, { dur: 0.7 });
    SND(tHeatW + 0.2, 'shimmer', -14, { pitch: 0.8 });
    cutWhoosh(T.payoff);
    SND(tDies + 0.35, 'ding', -12);
    SND(T.loop + 0.4, 'whoosh', -16, { dur: 1.2 });

    return { update, sounds };
  },
};
