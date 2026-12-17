// Episode 023 — an office toilet's flush valve (a diaphragm flushometer) has no tank and no timer:
// the pipe's own pressure does the flush, and a pinhole in the rubber seal decides how long it lasts.
// Two "sets" share the stage and are joined by whip-pans:
//   room  — the chrome flush valve on its supply pipe, above a wall-hung bowl; the valve's near half turns
//           to glass. Water rushes from the valve down the flush pipe and swirls round the bowl.
//   valve — the same valve, very large, sliced down the middle. The supply comes in from the left and fills
//           the ring around the outlet tube (the barrel). The orange rubber seal (the diaphragm) rests on the
//           barrel's rim; water trapped above it, under the dome, holds it shut. The teal relief valve sits in
//           the seal's centre, its stem hanging down to the handle's plunger. Tip it: the water on top drains
//           down the barrel, the pipe's pressure lifts the seal, and water rushes over the rim. A pinhole in the
//           seal lets water back on top; the seal sinks as it does, and closes.
// The seal's lift h(t), the pressure on top p(t) and the relief valve's tilt are each one function of time,
// and every picture (seal shape, water volumes, arrows, beads, sounds) is computed from them.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z = 0) => new THREE.Vector3(x, y, z);
    const smooth = (x) => { const u = clamp(x); return u * u * (3 - 2 * u); };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, push: cue('push') - 0.08, open: cue('open') - 0.08,
      rush: cue('rush') - 0.08, pinhole: cue('pinhole') - 0.08, timer: cue('timer') - 0.08, shut: cue('shut') - 0.08,
      payoff: cue('payoff') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tPipe = cue('hook:pipe') - 0.05;
    const tRubber = cue('part:rubber') - 0.05, tBlocks = cue('part:blocks') - 0.05;
    const tTrapped = cue('problem:trapped') - 0.05, tPresses = cue('problem:presses') - 0.05, tHarder = cue('problem:harder') - 0.05, tPushes = cue('problem:pushes') - 0.05;
    const tPushW = cue('push:push') - 0.05, tTips = cue('push:tips') - 0.05, tTiny = cue('push:tiny') - 0.05, tDrains = cue('push:drains') - 0.05;
    const tNothing = cue('open:nothing') - 0.05, tThrows = cue('open:throws') - 0.05;
    const tRushes = cue('rush:rushes') - 0.05, tBowl = cue('rush:bowl') - 0.05, tNo = cue('rush:no') - 0.05, tTank = cue('rush:tank') - 0.05;
    const tPin = cue('pinhole:pinhole') - 0.05, tSneak = cue('pinhole:sneak') - 0.05;
    const tRefills = cue('timer:refills') - 0.05, tLike = cue('timer:like') - 0.05, tEgg = cue('timer:egg') - 0.05;
    const tFull = cue('shut:full') - 0.05, tShutW = cue('shut:shut') - 0.05;
    const tPinP = cue('payoff:pinhole') - 0.05, tDecides = cue('payoff:decides') - 0.05, tLong = cue('payoff:long') - 0.05;
    const tHear = cue('loop:hear') - 0.05, tRoar = cue('loop:roar') - 0.05;

    const setAt = (t) => (t < T.part ? 'room' : t < T.rush ? 'valve' : t < T.pinhole ? 'room' : t < T.loop ? 'valve' : 'room');

    // ------------------------------------------------------------------ the three state functions
    const H = 0.22;                                     // the seal's full lift (valve units)
    const tLoopPush = Math.min(T.loop + 0.15, T.end - 1.0);
    const tLoopOpen = Math.min(Math.max(tLoopPush + 0.45, tRoar - 0.4), T.end - 0.4);
    const tClose = tShutW + 0.06;                       // the seal lands on the rim
    const hOf = (t) => {
      if (t < T.part) return H;
      if (t < tThrows) return 0;
      if (t < tSneak) return H * ramp(t, tThrows, tThrows + 0.32, 'outCubic');
      if (t < tClose) return H * (1 - ramp(t, tSneak + 0.1, tClose, 'inQuad'));
      if (t < tLoopOpen) return 0;
      return H * ramp(t, tLoopOpen, tLoopOpen + 0.3, 'outCubic');
    };
    // pressure on top of the seal, 0..1
    const P_LOW = 0.12;
    const pOf = (t) => {
      if (t < T.part) return P_LOW;
      if (t < T.push) return 1;
      if (t < tSneak) return lerp(1, P_LOW, ramp(t, tTips + 0.25, tDrains + 0.45, 'inOut'));
      if (t < tClose) return lerp(P_LOW, 1, ramp(t, tSneak + 0.1, tClose, 'linear'));
      if (t < tLoopPush) return 1;
      return lerp(1, P_LOW, ramp(t, tLoopPush + 0.15, tLoopOpen + 0.05, 'inOut'));
    };
    // the handle's push, 0..1 (moves the plunger, which tips the relief valve)
    const pushOf = (t) => {
      if (t >= T.push && t < T.rush) return ramp(t, tTips - 0.1, tTips + 0.2, 'outCubic') * (1 - ramp(t, tThrows + 0.15, tThrows + 0.5, 'inOut'));
      if (t >= T.loop) return ramp(t, tLoopPush, tLoopPush + 0.25, 'outCubic') * (1 - ramp(t, tLoopOpen + 0.05, Math.min(tLoopOpen + 0.3, T.end - 0.02), 'inOut'));
      return 0;
    };
    const TILT = -0.2;
    // open intervals of the main flow (for the water's head and tail)
    const OPEN_IV = [[tLoopOpen - T.end, T.part], [tThrows, tClose], [tLoopOpen, null]];
    const flowSpan = (t, v, lag = 0) => {
      let cur = null; for (const iv of OPEN_IV) if (iv[0] + lag <= t + 1e-6) cur = iv;
      if (!cur) return null;
      const head = v * (t - cur[0] - lag);
      const tail = cur[1] !== null && cur[1] + lag <= t ? v * (t - cur[1] - lag) : -1e9;
      return [head, tail];
    };
    
    // ------------------------------------------------------------------ valve geometry (valve units; seat = barrel rim at y = 0)
    const RB_IN = 0.24, RB_OUT = 0.3, YB0 = -1.45;          // barrel (outlet tube)
    const RW_IN = 0.8, RW_OUT = 0.9, YFL = -0.4, YFL_T = -0.32, YW_T = 0.1;   // body ring chamber
    const YIN = -0.16, RI_IN = 0.17, RI_OUT = 0.22;          // inlet
    const YCOV = 0.15;                                       // cover sits on the seal's clamped edge
    const TH = 0.065;                                         // seal thickness
    const R_FLAT = 0.4, R_CL = 0.76, R_EDGE = 0.88, R_HOLE = 0.065;
    const X_PIN = -0.56;                                     // the pinhole (left side, in the section plane)
    const Y_PL = -0.62;                                      // plunger height
    const sealBot = (r, h) => (r <= R_FLAT ? h : r >= R_CL ? YW_T : lerp(h, YW_T, smooth((r - R_FLAT) / (R_CL - R_FLAT))));
    const sealTop = (r, h) => sealBot(r, h) + TH;
    const COVER_IN = [[0, 0.56], [0.3, 0.555], [0.55, 0.52], [0.72, 0.44], [0.8, 0.32], [0.8, YCOV + TH * 0]];

    // ------------------------------------------------------------------ materials
    const CHROME = '#b8bfc9';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const planes = sectionPlanes();
    const ghostShell = () => mat.ghost(C.ghost, 0.035, 0.45);

    // a lathe of the back half (sliced at z = 0, cut faces drawn), plus optionally its front half as glass
    const halfLathe = (parent, pts, back, cutM, { front = null, ghost = true, seg = 96, phi0 = Math.PI / 2, phiL = Math.PI } = {}) => {
      const g = P.latheCut(pts, back, cutM, { phiStart: phi0, phiLength: phiL, segments: seg });
      parent.add(g);
      const v2 = [...pts, pts[0]].map(([r, y]) => new THREE.Vector2(r, y));
      if (front) parent.add(P.mesh(new THREE.LatheGeometry(v2, seg, -Math.PI / 2, Math.PI), front));
      if (ghost) { const gm = noShadow(P.mesh(new THREE.LatheGeometry(v2, seg, -Math.PI / 2, Math.PI), ghost === true ? ghostShell() : ghost)); gm.renderOrder = 4; parent.add(gm); }
      return g;
    };
    // a lathe whose profile changes every frame (the seal, the water volumes)
    const dynLathe = (parent, back, cutM, seg = 72) => {
      const holder = new THREE.Group(); parent.add(holder);
      return (pts) => {
        for (const c of [...holder.children]) { c.traverse((m) => { if (m.geometry) m.geometry.dispose(); }); holder.remove(c); }
        holder.add(P.latheCut(pts, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: seg }));
      };
    };

    // ------------------------------------------------------------------ bead streams (water)
    function makeBeads(parent, n, size, color, k = 1.9) {
      const m = new THREE.MeshBasicMaterial({ color: col(color).multiplyScalar(k), toneMapped: false, transparent: true });
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 12, 8), m, n);
      inst.frustumCulled = false; inst.renderOrder = 9; parent.add(inst);
      const d = new THREE.Object3D(), p = V3(0, 0, 0);
      // u = fraction along the curve; beads between `tail` and `head` (arc length) are shown
      inst.place = (curve, cyc, head, tail, phase = 0, scaleK = 1) => {
        const len = curve.getLength(); let any = false;
        for (let i = 0; i < n; i++) {
          const u = (((i / n + cyc + phase) % 1) + 1) % 1, s = u * len;
          if (s <= head && s >= tail) {
            curve.getPointAt(u, p); d.position.copy(p);
            d.scale.setScalar(Math.max(1e-4, scaleK * Math.min(u / 0.03, (1 - u) / 0.04, (head - s) / 0.06 + 0.35, 1)));
            any = true;
          } else d.scale.setScalar(1e-4);
          d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
        }
        inst.instanceMatrix.needsUpdate = true; inst.visible = any;
      };
      inst.hide = () => { inst.visible = false; };
      return inst;
    }
    const curveOf = (n) => new THREE.CatmullRomCurve3(Array.from({ length: n }, () => V3(0, 0, 0)), false, 'catmullrom', 0.35);
    const setCurve = (curve, pts) => { pts.forEach((q, i) => curve.points[i].copy(q)); curve.updateArcLengths(); };

    // ================================================================== THE VALVE (built twice: big, and in the room)
    // S = scale, O = position of the seat centre, inletX0 = where the supply pipe starts (valve units)
    function makeValve(parent, { S, O, inletX0, big }) {
      const V = { root: new THREE.Group() }; parent.add(V.root);
      V.root.position.copy(O); V.root.scale.setScalar(S);
      const M = {
        body: withClip(mat.metal(CHROME, 0.22, { side: THREE.DoubleSide }), planes.back), cut: mat.cut('#d9dde4'),
        front: mat.metal(CHROME, 0.22, { transparent: true }),
        seal: mat.signal(C.hot, 0), sealCut: mat.cut('#ffc38f'),
        water: mat.liquid(C.cold, 0.42), waterCut: mat.liquid(C.cold, 0.42),
        top: mat.liquid(C.cold, 0.42), topCut: mat.liquid(C.cold, 0.42),
        barrelW: mat.liquid(C.cold, 0.0), barrelWCut: mat.liquid(C.cold, 0.0),
        relief: mat.signal(C.air, 0), plunger: mat.metal('#9aa2ad', 0.3), handle: mat.metal(CHROME, 0.2),
      };
      [M.water, M.waterCut, M.top, M.topCut, M.barrelW, M.barrelWCut].forEach((m) => { m.depthWrite = false; });
      V.M = M;
      const front = big ? null : M.front;
      // barrel (outlet tube); the room's valve continues it as the flush pipe
      halfLathe(V.root, [[RB_IN, YB0], [RB_OUT, YB0], [RB_OUT, 0], [RB_IN, 0]], M.body, M.cut, { front });
      // body: floor ring + wall, with a window in the wall where the inlet comes in (left, -X)
      halfLathe(V.root, [[RB_OUT, YFL], [RW_IN, YFL], [RW_IN, YFL_T], [RB_OUT, YFL_T]], M.body, M.cut, { front });
      const dW = Math.asin((RI_IN + 0.005) / RW_IN);
      halfLathe(V.root, [[RW_IN, YFL], [RW_OUT, YFL], [RW_OUT, YW_T], [RW_IN, YW_T]], M.body, M.cut, { front, phiL: Math.PI - dW });
      halfLathe(V.root, [[RW_IN, YFL], [RW_OUT, YFL], [RW_OUT, YIN - RI_IN], [RW_IN, YIN - RI_IN]], M.body, M.cut, { front, ghost: false, phi0: 1.5 * Math.PI - dW, phiL: dW, seg: 8 });
      halfLathe(V.root, [[RW_IN, YIN + RI_IN], [RW_OUT, YIN + RI_IN], [RW_OUT, YW_T], [RW_IN, YW_T]], M.body, M.cut, { front, ghost: false, phi0: 1.5 * Math.PI - dW, phiL: dW, seg: 8 });
      // cover (dome) with its cap nut, clamping the seal's edge
      const COVER = [[0.8, YCOV], [0.98, YCOV], [0.98, 0.26], [0.92, 0.32], [0.88, 0.46], [0.74, 0.58], [0.5, 0.645], [0.2, 0.66], [0.2, 0.74], [0, 0.74],
        ...COVER_IN.slice(0, 5)];
      halfLathe(V.root, COVER, M.body, M.cut, { front });
      // inlet pipe from the left (a lathe about the x axis)
      { const g = new THREE.Group(); g.rotation.z = Math.PI / 2; g.position.y = YIN; V.root.add(g);
        // rotated +90 degrees about z: local +y -> world -x, so the profile's y runs from the wall outward
        halfLathe(g, [[RI_IN, RW_OUT - 0.04], [RI_OUT, RW_OUT - 0.04], [RI_OUT, -inletX0], [RI_IN, -inletX0]], M.body, M.cut, { front });
        const nut = halfLathe(g, [[RI_OUT, RW_OUT - 0.02], [RI_OUT + 0.06, RW_OUT - 0.02], [RI_OUT + 0.06, RW_OUT + 0.18], [RI_OUT, RW_OUT + 0.18]], M.body, M.cut, { front });
        nut.userData.nut = true; }
      // handle boss on the right of the outlet tube, at the plunger's height
      { const g = new THREE.Group(); g.rotation.z = -Math.PI / 2; g.position.y = Y_PL; V.root.add(g);
        halfLathe(g, [[0.055, RB_OUT - 0.02], [0.1, RB_OUT - 0.02], [0.1, 0.62], [0.055, 0.62]], M.body, M.cut, { front });
        halfLathe(g, [[0.055, 0.62], [0.15, 0.62], [0.15, 0.8], [0.055, 0.8]], M.body, M.cut, { front }); }
      // the moving parts
      V.setSeal = dynLathe(V.root, M.seal, M.sealCut, 96);
      V.setWater = dynLathe(V.root, M.water, M.waterCut, 64);
      V.setTop = dynLathe(V.root, M.top, M.topCut, 64);
      halfLathe(V.root, [[0, YB0], [RB_IN - 0.004, YB0], [RB_IN - 0.004, -0.004], [0, -0.004]], M.barrelW, M.barrelWCut, { ghost: false, seg: 48 });
      // inlet water (a half cylinder along x)
      { const g = new THREE.Group(); g.rotation.z = Math.PI / 2; g.position.y = YIN; V.root.add(g);
        halfLathe(g, [[0, RW_IN - 0.02], [RI_IN - 0.004, RW_IN - 0.02], [RI_IN - 0.004, -inletX0], [0, -inletX0]], M.water, M.waterCut, { ghost: false, seg: 48 }); }
      // relief valve: cap + stem, pivoting about the cap's right edge (whole, not sliced)
      V.reliefPivot = new THREE.Group(); V.root.add(V.reliefPivot);
      V.relief = new THREE.Group(); V.reliefPivot.add(V.relief);
      { const capR = 0.12;
        const cap = P.mesh(new THREE.CylinderGeometry(capR, capR, 0.045, 40), M.relief); cap.position.set(-capR, 0.0225, 0); V.relief.add(cap);
        const knob = P.mesh(new THREE.CylinderGeometry(0.035, 0.045, 0.09, 24), M.relief); knob.position.set(-capR, 0.09, 0); V.relief.add(knob);
        const stemL = -Y_PL + TH + 0.06;
        const stem = P.mesh(new THREE.CylinderGeometry(0.024, 0.024, stemL, 20), M.relief); stem.position.set(-capR, -stemL / 2, 0); V.relief.add(stem);
        const foot = P.mesh(new THREE.SphereGeometry(0.04, 20, 12), M.relief); foot.position.set(-capR, -stemL + 0.02, 0); V.relief.add(foot);
        V.capR = capR; V.stemL = stemL; }
      // plunger + handle
      V.plunger = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.78, 20), M.plunger); V.plunger.rotation.z = Math.PI / 2; V.root.add(V.plunger);
      V.handle = new THREE.Group(); V.handle.position.set(0.8, Y_PL, 0); V.root.add(V.handle);
      { const hub = P.mesh(new THREE.SphereGeometry(0.12, 28, 16), M.handle); V.handle.add(hub);
        const arm = P.mesh(new THREE.CylinderGeometry(0.05, 0.07, 0.75, 24), M.handle); arm.rotation.z = Math.PI / 2; arm.position.x = 0.42; V.handle.add(arm);
        const tip = P.mesh(new THREE.SphereGeometry(0.075, 24, 12), M.handle); tip.position.x = 0.8; V.handle.add(tip); }
      V.fronts = big ? [] : [M.front];
      // pose everything from the state
      V.pose = (h, p, push) => {
        // seal (sliced) with its centre hole
        const sp = [];
        const RS = [R_HOLE, 0.2, R_FLAT, 0.46, 0.52, 0.58, 0.64, 0.7, R_CL, R_EDGE];
        RS.forEach((r) => sp.push([r, sealBot(r, h)]));
        [...RS].reverse().forEach((r) => sp.push([r, sealTop(r, h)]));
        V.setSeal(sp);
        // ring water under the seal (always under the pipe's pressure)
        const wp = [[RB_OUT + 0.004, YFL_T + 0.004], [RW_IN - 0.004, YFL_T + 0.004], [RW_IN - 0.004, YW_T - 0.004]];
        [R_CL, 0.7, 0.64, 0.58, 0.52, 0.46, R_FLAT, RB_OUT + 0.004].forEach((r) => wp.push([r, sealBot(r, h) - 0.004]));
        V.setWater(wp);
        // water on top of the seal, under the dome
        const tp = [[0, sealTop(0, h) + 0.004]];
        [0.2, R_FLAT, 0.46, 0.52, 0.58, 0.64, 0.7, R_CL, 0.8 - 0.004].forEach((r) => tp.push([r, sealTop(Math.min(r, R_EDGE), h) + 0.004]));
        [...COVER_IN].reverse().forEach(([r, y], i) => { if (i > 0) tp.push([Math.max(0, r - 0.004), y - 0.004]); });
        V.setTop(tp);
        setOpacity(M.top, 0.1 + 0.42 * p); setOpacity(M.topCut, 0.1 + 0.42 * p); M.top.depthWrite = false; M.topCut.depthWrite = false;
        M.top.emissiveIntensity = M.topCut.emissiveIntensity = 0.06 + 0.3 * p;
        const fa = clamp(h / 0.07);
        setOpacity(M.barrelW, 0.3 * fa); setOpacity(M.barrelWCut, 0.3 * fa); M.barrelW.depthWrite = false; M.barrelWCut.depthWrite = false;
        // relief valve: rides on the seal; the plunger tips it
        V.reliefPivot.position.set(V.capR, sealTop(0, h), 0);
        const th = TILT * push;
        V.reliefPivot.rotation.z = th;
        // plunger: its tip touches the stem's foot at rest and pushes it left as the handle goes down
        const footX = V.capR - V.capR * Math.cos(th) + (V.stemL - 0.02) * Math.sin(th);
        V.plunger.position.set(footX + 0.04 + 0.39, Y_PL, 0);
        V.handle.rotation.z = -0.35 * push;
      };
      return V;
    }

    // ================================================================== VALVE SET (big)
    const valveSet = new THREE.Group(); scene.add(valveSet);
    const BV = makeValve(valveSet, { S: 1, O: V3(0, 0, 0), inletX0: -1.75, big: true });
    // seat ring (red = shut, green = open) with a white core
    const seatMat = mat.glow(), seatCore = mat.glow();
    const seat = new THREE.Mesh(new THREE.TorusGeometry((RB_IN + RB_OUT) / 2, 0.022, 10, 96), seatMat); seat.rotation.x = Math.PI / 2; seat.renderOrder = 14; valveSet.add(seat);
    const seatC = new THREE.Mesh(new THREE.TorusGeometry((RB_IN + RB_OUT) / 2, 0.008, 8, 96), seatCore); seatC.rotation.x = Math.PI / 2; seatC.renderOrder = 15; valveSet.add(seatC);
    // force arrows: down on the seal from the water on top (big), up from the pipe (small)
    const downMat = mat.glow(), upMat = mat.glow();
    const downs = [-0.62, -0.34, 0.34, 0.62].map((x) => { const a = P.arrow(downMat, { shaft: 0.028, head: 0.075, headLength: 0.14 }); a.userData.x = x; a.renderOrder = 16; a.traverse((m) => { m.renderOrder = 16; }); valveSet.add(a); return a; });
    const ups = [-0.5, 0.5].map((x) => { const a = P.arrow(upMat, { shaft: 0.018, head: 0.05, headLength: 0.1 }); a.userData.x = x; a.traverse((m) => { m.renderOrder = 16; }); valveSet.add(a); return a; });
    // the pinhole: a dark slot through the seal's cut face, and a glowing ring
    const pinSlot = P.mesh(new THREE.BoxGeometry(0.028, TH + 0.01, 0.01), new THREE.MeshBasicMaterial({ color: '#141a24' })); pinSlot.position.z = 0.003; valveSet.add(pinSlot);
    const pinMat = mat.glow();
    const pinRing = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.012, 8, 40), pinMat); pinRing.renderOrder = 15; valveSet.add(pinRing);
    // water: main flow (4 streams), drain (relief), and the pinhole trickle
    const mainCurves = [curveOf(9), curveOf(9), curveOf(8), curveOf(8)];
    const mainBeads = mainCurves.map(() => makeBeads(valveSet, 30, 0.032, C.cold));
    const mainPts = (k, h) => {
      const g = h * 0.5, zz = 0.03;
      if (k === 0 || k === 1) {
        const dy = k === 0 ? 0 : -0.06, dx = k === 0 ? 0 : 0.05;
        return [V3(-1.72, YIN + dy, zz), V3(-1.2, YIN + dy, zz), V3(-0.78, YIN + dy + 0.01, zz), V3(-0.55 + dx, -0.05 + dy, zz), V3(-0.36 + dx, Math.max(g - 0.04, -0.06), zz),
          V3(-RB_OUT + 0.01, g, zz), V3(-0.13 + dx, -0.28, zz), V3(-0.1 + dx, -0.9, zz), V3(-0.1 + dx, YB0 - 0.05, zz)];
      }
      const dx = k === 2 ? 0 : 0.06;
      return [V3(0.66 - dx, YFL_T + 0.05, zz), V3(0.62 - dx, -0.12, zz), V3(0.42, Math.max(g - 0.05, -0.08), zz), V3(RB_OUT - 0.01, g, zz),
        V3(0.14 - dx * 0.5, -0.28, zz), V3(0.1 - dx * 0.5, -0.7, zz), V3(0.1 - dx * 0.5, -1.1, zz), V3(0.1 - dx * 0.5, YB0 - 0.05, zz)];
    };
    const drainCurve = curveOf(7), drainBeads = makeBeads(valveSet, 22, 0.024, C.cold);
    const drainPts = (h) => [V3(-0.45, 0.42, 0.03), V3(-0.25, 0.3, 0.03), V3(-0.2, sealTop(0, h) + 0.07, 0.03), V3(-0.07, sealTop(0, h) - 0.02, 0.05),
      V3(-0.08, -0.3, 0.05), V3(-0.12, -0.9, 0.05), V3(-0.12, YB0 - 0.05, 0.05)];
    const pinCurve = curveOf(5), pinBeads = makeBeads(valveSet, 12, 0.03, '#8fd0ff', 2.3);
    const pinPts = (h) => { const yb = sealBot(-X_PIN, h), yt = sealTop(-X_PIN, h); return [V3(X_PIN + 0.12, -0.22, 0.03), V3(X_PIN, yb - 0.12, 0.03), V3(X_PIN, (yb + yt) / 2, 0.03), V3(X_PIN, yt + 0.1, 0.03), V3(X_PIN + 0.12, yt + 0.28, 0.03)]; };
    // the egg timer (the comparison): two glass bulbs and yellow sand
    const hg = new THREE.Group(); valveSet.add(hg); const HG = V3(1.12, 0.42, 0.15);
    const sandMat = mat.signal(C.accent, 0.35);
    const hgH = 0.24, hgR = 0.15;
    { const glassM = mat.ghost(C.ghost, 0.08, 0.6);
      const b1 = noShadow(P.mesh(new THREE.SphereGeometry(1, 32, 20), glassM)); b1.scale.set(hgR * 1.15, hgH * 0.62, hgR * 1.15); b1.position.y = hgH * 0.55; hg.add(b1);
      const b2 = b1.clone(); b2.position.y = -hgH * 0.55; hg.add(b2);
      const frameM = mat.metal('#8b939e', 0.35);
      for (const y of [hgH * 1.18, -hgH * 1.18]) { const plate = P.mesh(new THREE.CylinderGeometry(hgR * 1.35, hgR * 1.35, 0.035, 32), frameM); plate.position.y = y; hg.add(plate); }
      for (const a of [0.6, 2.7, 4.8]) { const rod = P.mesh(new THREE.CylinderGeometry(0.012, 0.012, hgH * 2.36, 10), frameM); rod.position.set(Math.cos(a) * hgR * 1.25, 0, Math.sin(a) * hgR * 1.25); hg.add(rod); } }
    const sandTop = P.mesh(new THREE.ConeGeometry(hgR * 0.95, hgH * 0.8, 32), sandMat); hg.add(sandTop);
    const sandBot = P.mesh(new THREE.ConeGeometry(hgR * 0.95, hgH * 0.8, 32), sandMat); hg.add(sandBot);
    const sandStream = P.mesh(new THREE.CylinderGeometry(0.008, 0.008, hgH * 1.0, 8), sandMat); hg.add(sandStream);
    hg.traverse((m) => { if (m.isMesh) m.castShadow = false; });

    // ================================================================== ROOM SET
    const room = new THREE.Group(); scene.add(room);
    const SR = 0.4, OR = V3(0, 1.3, 0);
    const RV = makeValve(room, { S: SR, O: OR, inletX0: -3.6, big: false });
    const toRoom = (v) => v.clone().multiplyScalar(SR).add(OR);
    // control stop on the supply pipe
    { const cs = P.box(0.2, 0.16, 0.16, mat.metal(CHROME, 0.25), 0.04); cs.position.set(-0.95, OR.y + YIN * SR, 0); room.add(cs);
      const cap = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.12, 24), mat.metal(CHROME, 0.25)); cap.position.set(-0.95, OR.y + YIN * SR + 0.13, 0); room.add(cap); }
    // the flush pipe from the valve down into the back of the bowl
    const YRIM = 0.05, BZ = 0.62, BSZ = 1.25;
    const fpPts = [toRoom(V3(0, YB0)), V3(0, 0.45, 0), V3(0, 0.25, 0), V3(0, 0.03, 0.02)];
    const flushPipe = P.tube(fpPts.map((v) => v.toArray()), 0.065, mat.metal(CHROME, 0.22), { tension: 0.2 }); room.add(flushPipe);
    { const ring = P.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.05, 32), mat.metal('#9aa1ab', 0.3)); ring.position.set(0, toRoom(V3(0, YB0)).y + 0.02, 0); room.add(ring); }
    // the bowl (wall-hung), white ceramic, with its back block
    const BIN = [[0.12, -0.48], [0.22, -0.4], [0.4, -0.2], [0.47, -0.02], [0.5, YRIM]];
    const rInner = (y) => { if (y <= BIN[0][1]) return BIN[0][0]; for (let i = 1; i < BIN.length; i++) if (y <= BIN[i][1]) return lerp(BIN[i - 1][0], BIN[i][0], (y - BIN[i - 1][1]) / (BIN[i][1] - BIN[i - 1][1])); return BIN[BIN.length - 1][0]; };
    const ceramic = mat.plastic('#e9edf2', 0.28);
    { const prof = [[0, -0.62], [0.18, -0.62], [0.42, -0.42], [0.56, -0.15], [0.6, 0.0], [0.6, YRIM], ...[...BIN].reverse(), [0, -0.48]].map(([r, y]) => new THREE.Vector2(r, y));
      const bowl = P.mesh(new THREE.LatheGeometry(prof, 96), ceramic); bowl.material.side = THREE.DoubleSide; bowl.scale.set(1, 1, BSZ); bowl.position.set(0, 0, BZ); room.add(bowl);
      const back = P.box(0.7, 0.62, 0.42, ceramic, 0.1); back.position.set(0, YRIM - 0.31, -0.06); room.add(back);
      const seatRing = P.mesh(new THREE.TorusGeometry(0.55, 0.035, 16, 96), mat.plastic('#2b313c', 0.5)); seatRing.rotation.x = Math.PI / 2; seatRing.scale.set(1, BSZ, 1); seatRing.position.set(0, YRIM + 0.035, BZ); room.add(seatRing); }
    // water in the bowl
    const pool = P.mesh(new THREE.CircleGeometry(1, 64), mat.liquid('#5fb8ff', 0.7)); pool.rotation.x = -Math.PI / 2; pool.receiveShadow = false; room.add(pool);
    // the streams: valve inlet -> through the valve -> down the flush pipe -> round the bowl
    const spiral = (dir, n = 10) => Array.from({ length: n }, (_, i) => {
      const s = (i + 1) / n, y = lerp(YRIM - 0.04, -0.36, s), a = Math.PI + dir * s * 1.6 * Math.PI, r = rInner(y) * 0.92;
      return V3(r * Math.sin(a), y, BZ + BSZ * r * Math.cos(a));
    });
    const roomCurves = [curveOf(7 + 3 + 10), curveOf(5 + 3 + 10)];
    const roomPts = (k, h) => [...mainPts(k === 0 ? 0 : 2, h).slice(0, k === 0 ? 7 : 5).map(toRoom), toRoom(V3(0.02 * (k ? 1 : -1), YB0 + 0.1)), V3(0.01 * (k ? 1 : -1), 0.4, 0.05), V3(0, 0.15, 0.06), ...spiral(k ? 1 : -1)];
    const roomBeads = roomCurves.map(() => makeBeads(room, 90, 0.022, C.cold));
    // the tank that is not needed (a glass ghost, crossed out)
    const tank = new THREE.Group(); room.add(tank); tank.position.set(0, 0.55, -0.42);
    { const tg = noShadow(P.box(1.05, 0.72, 0.36, mat.ghost(C.ghost, 0.07, 0.6), 0.06)); tank.add(tg); }
    const xMat = mat.glow(), xCore = mat.glow();
    const xMark = new THREE.Group(); room.add(xMark);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.09, 0.03), xMat); b.rotation.z = a; b.renderOrder = 14; xMark.add(b);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.03, 0.035), xCore); c.rotation.z = a; c.renderOrder = 15; xMark.add(c);
    }
    // a yellow glow running along the supply pipe ("The pipe does.")
    const pipeGlowMat = mat.glow();
    const pipeGlow = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 1, 24, 1, true), pipeGlowMat); pipeGlow.rotation.z = Math.PI / 2; pipeGlow.renderOrder = 13; room.add(pipeGlow);

    // ------------------------------------------------------------------ overlay: hook card + labels
    let curH = 0;
    const hookLines = [["YOU DON'T"], [['FLUSH', 'accent'], ' THIS']];
    overlay.card({ lines: hookLines, from: 0, to: Math.min(2.5, T.part - 0.1), size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Rubber seal', color: C.hot, anchor: () => V3(0.62, sealTop(0.62, 0) + 0.01, 0.0), at: [800, 470], from: tRubber, to: T.problem + 1.0 });
    overlay.label({ text: 'Trapped water', color: C.cold, anchor: () => V3(-0.45, 0.4, 0.05), at: [290, 430], from: tTrapped, to: T.push - 0.1 });
    overlay.label({ text: 'Tiny valve', color: C.air, anchor: () => { BV.relief.updateMatrixWorld(true); return BV.relief.localToWorld(V3(-0.12, 0.09, 0)); }, at: [300, 470], from: tTiny, to: T.open + 0.6 });
    overlay.label({ text: 'Pinhole', anchor: () => V3(X_PIN, sealTop(-X_PIN, curH) + 0.02, 0.03), at: [330, 480], from: tPin, to: T.timer + 0.3 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [-0.12, 0.55, 0.25], width: 3.55, az: -24, el: 18 };
    const VS = (c, w, az, el) => ({ center: c, width: w, az, el });
    const shots = [
      [0, OPEN],
      [T.part - 0.22, { center: [-0.1, 0.58, 0.2], width: 3.3, az: -14, el: 17 }, 'inOut'],
      ...whipOut(T.part, { center: [-0.1, 0.58, 0.2], width: 3.25, az: -12, el: 17 }, 40),
      ...whipIn(T.part, VS([0, -0.38, 0], 3.55, 20, 9), -45),
      [tRubber + 0.2, VS([0, -0.1, 0], 2.7, 12, 13), 'inOut'],
      [T.problem + 0.1, VS([0, 0.02, 0], 2.35, 4, 13), 'inOut'],
      [tHarder + 0.1, VS([0, -0.04, 0], 2.45, -8, 11), 'inOut'],
      [T.push + 0.1, VS([0.2, -0.3, 0], 2.45, -18, 9), 'inOut'],
      [tTips + 0.3, VS([0.05, -0.22, 0], 2.05, -24, 9), 'inOut'],
      [tDrains + 0.1, VS([0, -0.25, 0], 2.4, -14, 11), 'inOut'],
      [T.open + 0.2, VS([0, -0.12, 0], 2.55, -6, 12), 'inOut'],
      [tThrows + 0.25, VS([0, -0.4, 0], 3.1, 8, 10), 'inOut'],
      [T.rush - 0.22, VS([0, -0.42, 0], 3.2, 12, 10), 'linear'],
      ...whipOut(T.rush, VS([0, -0.42, 0], 3.2, 13, 10), 40),
      ...whipIn(T.rush, { center: [0, 0.55, 0.2], width: 3.4, az: 24, el: 19 }, -45),
      [tNo, { center: [0, 0.55, 0.1], width: 3.5, az: 30, el: 18 }, 'inOut'],
      [T.pinhole - 0.22, { center: [0, 0.55, 0.1], width: 3.55, az: 32, el: 18 }, 'linear'],
      ...whipOut(T.pinhole, { center: [0, 0.55, 0.1], width: 3.55, az: 33, el: 18 }, 40),
      ...whipIn(T.pinhole, VS([-0.42, 0.06, 0], 1.75, 16, 13), -45),
      [tSneak + 0.2, VS([-0.4, 0.08, 0], 1.6, 10, 14), 'inOut'],
      [T.timer + 0.15, VS([0.38, -0.05, 0], 3.0, 4, 11), 'inOut'],
      [tEgg + 0.2, VS([0.4, -0.02, 0], 2.9, -2, 11), 'inOut'],
      [T.shut + 0.1, VS([0.32, 0.0, 0], 2.75, -6, 12), 'inOut'],
      [T.payoff + 0.1, VS([-0.3, 0.06, 0], 2.0, -12, 13), 'inOut'],
      [tLong, VS([0.4, 0.0, 0], 3.0, -4, 12), 'inOut'],
      [T.loop - 0.22, VS([0.4, 0.0, 0], 3.05, -2, 12), 'linear'],
      ...whipOut(T.loop, VS([0.4, 0.0, 0], 3.05, -1, 12), 40),
      ...whipIn(T.loop, { center: [-0.1, 0.56, 0.22], width: 3.4, az: -32, el: 18 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // loop-safe bead speeds (whole cycles over the video)
    const cyc = (perSec) => { const k = Math.max(1, Math.round(perSec * T.end)); return (t) => (k / T.end) * t; };
    const cycMain = cyc(0.55), cycRoom = cyc(0.42), cycDrain = cyc(0.9), cycPin = cyc(0.22);
    const V_MAIN = 2.2, V_ROOM = 2.4;

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t);
      room.visible = set === 'room'; valveSet.visible = set === 'valve';
      stage.floor.position.y = set === 'room' ? -0.66 : -1.55;
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tThrows + 0.12, 0.03, 0.35) + shake(t, tClose, 0.035, 0.38) + shake(t, tPresses + 0.1, 0.015, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      const h = hOf(t), p = pOf(t), push = pushOf(t);
      curH = h;

      if (set === 'room') {
        stage.aimKey([0, 0.45, 0.2], 2.4, [3.5, 7.5, 6.0]);
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
        RV.fronts.forEach((m) => setOpacity(m, solid));
        RV.pose(h, p, push);
        // water to the bowl
        roomCurves.forEach((c, k) => {
          setCurve(c, roomPts(k, h));
          const sp = flowSpan(t, V_ROOM, 0);
          if (!sp) { roomBeads[k].hide(); return; }
          roomBeads[k].place(c, cycRoom(t), sp[0], sp[1], k * 0.5 / 90);
        });
        // the bowl's water level rises while water pours in
        const spB = flowSpan(t, V_ROOM, 0), Lb = roomCurves[0].getLength() * 0.55;
        const fill = spB ? clamp((spB[0] - Lb) / 1.2) * clamp(1 - Math.max(0, spB[1] - Lb) / 1.5) : 0;
        const lvl = -0.2 + 0.07 * fill;
        const pr = rInner(lvl) * 0.995; pool.position.set(0, lvl, BZ); pool.scale.set(pr, pr * BSZ, 1);
        // "The pipe does": a glow runs along the supply pipe
        const pg = t < T.part ? pulse(t, tPipe + 0.25, 0.9) : 0;
        const x0 = -1.45, x1 = OR.x - RW_OUT * SR;
        pipeGlow.visible = pg > 0.02; pipeGlowMat.color.copy(glowCol(C.accent, 1.7)); pipeGlowMat.opacity = 0.55 * pg;
        pipeGlow.scale.set(1, x1 - x0, 1); pipeGlow.position.set((x0 + x1) / 2, OR.y + YIN * SR, 0);
        // "No tank needed": a ghost tank appears and is crossed out
        const tk = t >= T.rush && t < T.pinhole ? ramp(t, tNo - 0.1, tNo + 0.3, 'outBack') : 0;
        tank.visible = tk > 0.01; tank.scale.setScalar(Math.max(0.01, tk));
        const xm = t >= T.rush && t < T.pinhole ? ramp(t, tTank + 0.15, tTank + 0.32, 'outBack') : 0;
        xMark.visible = xm > 0.01; xMark.position.copy(tank.position).add(V3(0, 0, 0.25)); xMark.quaternion.copy(camera.quaternion); xMark.scale.setScalar(Math.max(0.01, xm));
        xMat.color.copy(glowCol(C.stop, 1.9)); xMat.opacity = xm; xCore.color.set('#ffffff').multiplyScalar(1.2); xCore.opacity = xm;
      } else {
        stage.aimKey([0, -0.3, 0], 2.2, [3.0, 7.5, 6.5]);
        BV.pose(h, p, push);
        // seal glow (named; pinhole line; payoff)
        const sg = t < T.push ? window01(t, tRubber - 0.05, T.push, 0.2, 0.3) * (0.4 + 0.6 * pulse(t, tRubber + 0.2, 0.7)) : 0;
        BV.M.seal.emissiveIntensity = 0.35 * sg;
        BV.M.relief.emissiveIntensity = t >= T.push && t < T.rush ? 0.45 * window01(t, tTiny - 0.05, T.open + 0.6, 0.2, 0.3) : 0;
        // seat ring: red while shut (named moments), green when thrown open
        let ring = 0, green = 0;
        if (t < T.push) ring = Math.max(window01(t, tBlocks, T.problem + 0.5, 0.15, 0.3), window01(t, tPresses, T.push - 0.1, 0.15, 0.3));
        else if (t < T.rush) { ring = window01(t, tThrows + 0.12, T.rush, 0.15, 0.2); green = 1; }
        else if (t >= T.shut && t < T.payoff + 0.3) ring = window01(t, tClose, T.payoff + 0.3, 0.1, 0.3);
        seatMat.color.copy(green ? glowCol(C.go, 1.9) : glowCol(C.stop, 1.9)); seatMat.opacity = ring;
        seatCore.color.set('#ffffff').multiplyScalar(1.1); seatCore.opacity = green ? 0 : ring;
        seat.visible = seatC.visible = ring > 0.02;
        seat.position.y = seatC.position.y = green ? h * 0.5 : 0.0;
        seat.scale.setScalar(1 + 0.15 * pulse(t, (green ? tThrows : tClose) + 0.1, 0.4));
        // force arrows
        let dn = 0;
        if (t < T.push) dn = window01(t, tPresses - 0.05, T.push + 1, 0.2, 0.3);
        else if (t < T.open) dn = p > P_LOW + 0.01 ? clamp((p - P_LOW) / (1 - P_LOW)) : 0;
        else if (t >= T.shut && t < T.payoff) dn = window01(t, tClose - 0.05, T.payoff, 0.15, 0.3);
        downMat.color.copy(glowCol(C.accent, 1.9)); downMat.opacity = dn;
        downs.forEach((a) => { const x = a.userData.x, yt = sealTop(Math.abs(x), h); a.setFromTo([x, yt + 0.33, 0.06], [x, yt + 0.02, 0.06], Math.max(0.02, dn)); a.visible = dn > 0.02; });
        let up = 0;
        if (t < T.push) up = window01(t, tHarder, T.push + 1, 0.2, 0.3);
        else if (t < T.rush) up = window01(t, T.push, T.rush, 0.01, 0.2) * (1 + 0.6 * ramp(t, tNothing, tThrows, 'inOut'));
        upMat.color.copy(glowCol(C.accent, 1.9)); upMat.opacity = Math.min(1, up);
        const upL = 0.14 * Math.max(1, up);
        ups.forEach((a) => { const x = a.userData.x, yb = sealBot(Math.abs(x), h); a.setFromTo([x, yb - 0.03 - upL, 0.06], [x, yb - 0.03, 0.06], Math.max(0.02, Math.min(1, up))); a.visible = up > 0.02; });
        // pinhole
        const pinX = X_PIN, yb = sealBot(-pinX, h), yt = sealTop(-pinX, h);
        pinSlot.position.set(pinX, (yb + yt) / 2, 0.003);
        const slope = Math.atan2(sealBot(-pinX + 0.02, h) - sealBot(-pinX - 0.02, h), 0.04);
        pinSlot.rotation.z = -slope; pinRing.position.set(pinX, yt + 0.008, 0); pinRing.rotation.set(Math.PI / 2, 0, 0);
        const pg = t >= T.pinhole ? Math.max(window01(t, tPin - 0.05, T.timer + 0.4, 0.15, 0.3) * (0.6 + 0.4 * pulse(t, tPin + 0.2, 0.6)), window01(t, tPinP - 0.05, T.loop, 0.15, 0.2) * (0.6 + 0.6 * pulse(t, tDecides + 0.15, 0.6))) : 0;
        pinMat.color.copy(glowCol(C.accent, 2.0)); pinMat.opacity = pg; pinRing.visible = pg > 0.02;
        pinRing.scale.setScalar(1 + 0.6 * pulse(t, tPin + 0.2, 0.6) + 0.6 * pulse(t, tDecides + 0.15, 0.6));
        // main flow
        mainCurves.forEach((c, k) => {
          setCurve(c, mainPts(k, h));
          const sp = flowSpan(t, V_MAIN, 0);
          if (!sp || t < T.push) { mainBeads[k].hide(); return; }
          mainBeads[k].place(c, cycMain(t), sp[0], sp[1], k * 0.25 / 30, clamp(s.width / 2.8, 0.6, 1));
        });
        // drain through the tipped relief valve
        setCurve(drainCurve, drainPts(h));
        const drOn = t >= T.push && t < T.rush ? window01(t, tTips + 0.15, tThrows + 0.25, 0.1, 0.3) : 0;
        if (drOn > 0.02) drainBeads.place(drainCurve, cycDrain(t), 1e9, -1e9, 0, drOn); else drainBeads.hide();
        // the trickle through the pinhole
        setCurve(pinCurve, pinPts(h));
        const pnOn = t >= T.pinhole ? window01(t, tSneak - 0.1, tClose, 0.2, 0.15) : 0;
        if (pnOn > 0.02) pinBeads.place(pinCurve, cycPin(t), 1e9, -1e9, 0, pnOn); else pinBeads.hide();
        // the egg timer: sand runs while the seal sinks; flips on "how long"
        const hv = t >= T.timer ? window01(t, tLike - 0.1, T.loop, 0.25, 0.2) : 0;
        hg.visible = hv > 0.01; hg.position.copy(HG); hg.scale.setScalar(Math.max(0.01, ramp(t, tLike - 0.1, tLike + 0.25, 'outBack')));
        const flip = ramp(t, tLong, tLong + 0.5, 'inOut');
        hg.rotation.z = Math.PI * flip;
        const f1 = ramp(t, tSneak + 0.1, tClose, 'linear');                  // sand run before the flip (= the refill)
        const f2 = ramp(t, tLong + 0.5, tLong + 0.5 + (tClose - tSneak), 'linear');
        const flipped = flip > 0.5;
        const amtA = flipped ? f2 : 1 - f1, amtB = flipped ? 1 - f2 : f1;   // A = bulb at local +y, B = local -y
        const cone = (m, sgn, amt, onTop) => {
          const k = Math.cbrt(clamp(amt)); m.visible = k > 0.03; m.scale.setScalar(Math.max(0.01, k));
          m.rotation.z = sgn > 0 ? Math.PI : 0;                                 // apex toward the neck
          m.position.y = onTop ? sgn * (0.012 + hgH * 0.4 * k) : sgn * (hgH * 1.12 - hgH * 0.4 * k);
        };
        cone(sandTop, 1, amtA, !flipped); cone(sandBot, -1, amtB, flipped);
        const running = flip < 0.02 ? (f1 > 0 && f1 < 1) : (flip > 0.98 && f2 > 0 && f2 < 1);
        sandStream.visible = running; sandStream.position.y = (flipped ? 0.5 : -0.5) * hgH;
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'whoosh', -17, { dur: 1.2 });
    SND(tPipe + 0.2, 'slide', -16, { dur: 0.6 });
    cutWhoosh(T.part);
    SND(tRubber + 0.15, 'pop', -12, { pitch: 1.0 });
    SND(tBlocks + 0.15, 'thunk', -14, { pitch: 0.9 });
    SND(tTrapped + 0.15, 'pop', -13, { pitch: 1.2 });
    SND(tPresses + 0.1, 'thunk', -13, { pitch: 1.1 });
    SND(tHarder + 0.15, 'tick', -14, { pitch: 1.1 });
    SND(tPushW + 0.05, 'slide', -15, { dur: 0.35 });
    SND(tTips + 0.15, 'click', -12, { pitch: 1.3 });
    SND(tTiny + 0.15, 'pop', -12, { pitch: 1.35 });
    SND(tDrains + 0.05, 'whoosh', -17, { dur: 0.6 });
    SND(tNothing + 0.1, 'tick', -14, { pitch: 0.9 });
    SND(tThrows + 0.12, 'clunk', -12, { pitch: 1.0 });
    SND(tThrows + 0.2, 'whoosh', -13, { dur: 0.9 });
    cutWhoosh(T.rush);
    SND(tRushes + 0.05, 'whoosh', -14, { dur: 0.9 });
    SND(tNo + 0.1, 'pop', -13, { pitch: 0.9 });
    SND(tTank + 0.2, 'buzz', -14, { pitch: 1.0 });
    cutWhoosh(T.pinhole);
    SND(tPin + 0.15, 'pop', -12, { pitch: 1.4 });
    SND(tSneak + 0.1, 'tick', -15, { pitch: 1.5 });
    SND(tRefills + 0.1, 'slide', -17, { dur: 1.2 });
    SND(tLike + 0.15, 'pop', -13, { pitch: 1.1 });
    SND(tEgg + 0.15, 'tick', -14, { pitch: 1.3 });
    SND(tClose + 0.02, 'thunk', -11, { pitch: 1.0 });
    SND(tDecides + 0.2, 'ding', -12, { pitch: 1.2 });
    SND(tLong + 0.1, 'turn', -14, { dur: 0.5 });
    cutWhoosh(T.loop);
    SND(tLoopPush + 0.05, 'click', -13, { pitch: 1.2 });
    SND(tLoopOpen + 0.05, 'whoosh', -13, { dur: 0.8 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
