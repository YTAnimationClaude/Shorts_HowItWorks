// Episode 023 — an office chair floats on nothing but gas: a sealed tube of squeezed gas, split by a piston; a tiny
// valve lets the gas cross the piston, and shutting it traps the gas and locks the height.
// Two "sets" share the stage and are joined by whip-pans:
//   chair  — the whole chair: seat, backrest, five-star base; the column (the gas spring) cut open down the middle,
//            its front half glass. The tube moves with the seat; the piston rod is fixed to the base.
//   spring — the same gas spring, very large, cut open: outer tube, inner cylinder, the piston on its rod, the valve
//            (a pin with a head) at the top, pressed by the lever. The side passage between the two tubes joins the
//            valve to the far side of the piston. Here the tube is held still and the piston moves (same relative motion).
// The seat height h(t) drives everything: the piston position, the size of both gas chambers (the dots are packed
// into whatever room each chamber has), and the flow of gas through the valve (offset along the path = K x the
// height change), so the flow cannot drift from the motion. Everything is a pure function of time; narration cues
// come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, lever: cue('lever') - 0.08, flow: cue('flow') - 0.08, sit: cue('sit') - 0.08, stand: cue('stand') - 0.08,
      payoff: cue('payoff') - 0.08, lock: cue('lock') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const w = (c) => cue(c) - 0.05;
    const tSeat = w('part:seat'), tTube = w('part:tube'), tSqueezed = w('part:squeezed'), tGas = w('part:gas'), tPiston = w('part:piston');
    const tPullW = w('lever:pull'), TS1 = cue('lever:and') - 0.15, tLeverW = w('lever:lever'), tOpens = w('lever:opens'), tValve = w('lever:valve');
    const tRush = w('flow:rush'), tOther = w('flow:other');
    const tSitW = w('sit:sit'), tWeight = w('sit:weight'), tSqueezes = w('sit:squeezes'), tSinks = w('sit:sinks');
    const tStandW = w('stand:stand'), tGasS = w('stand:gas'), tRises = w('stand:rises');
    const tLet = w('payoff:let'), tShuts = w('payoff:shuts'), tTrapped = w('payoff:trapped');
    const tBarely = w('lock:barely'), tLocked = w('lock:locked');
    const tSlowly = w('twist:slowly'), tWorn = w('twist:worn'), tSneak = w('twist:sneak');
    const tSitL = w('loop:sit');

    const setAt = (t) => (t < TS1 ? 'chair' : t < T.stand ? 'spring' : t < T.payoff ? 'chair' : t < T.loop ? 'spring' : 'chair');

    // ------------------------------------------------------------------ the seat height (0 = lowest, 1 = highest)
    const H0 = 0.55, HLOW = 0.2, HHIGH = 0.8;
    // the loop's "sit down": the seat dips on the trapped gas and bobs back (gas alone is a little springy)
    const bob = (t) => {
      const tau = t >= T.loop ? t - tSitL : t + T.end - tSitL;
      if (tau < 0 || tau > 6) return 0;
      return -0.09 * Math.exp(-tau / 0.8) * Math.sin((2 * Math.PI * tau) / 0.8);
    };
    const dip = (t) => (t < tBarely ? 0 : 0.05 * Math.exp(-(t - tBarely) / 0.3) * Math.sin(Math.min(Math.PI * 3, (Math.PI * (t - tBarely)) / 0.3)));
    function hOf(t) {
      if (t < T.sit) return H0;
      if (t < T.stand) return lerp(H0, HLOW, ramp(t, tWeight, tSinks + 0.45, 'inOut'));
      if (t < T.payoff) return lerp(HLOW, HHIGH, ramp(t, tStandW + 0.25, tRises + 0.5, 'inOut'));
      if (t < T.twist) return HHIGH - (t >= T.lock ? Math.abs(dip(t)) : 0);
      if (t < T.loop) return HHIGH - 0.16 * ramp(t, tSlowly, T.loop + 0.2, 'inOut');
      return H0;
    }
    const hChair = (t) => (t < TS1 || t >= T.loop ? H0 + bob(t) : hOf(t));
    // the lever: pulled on "lever", held while you sit and stand, let go on "let go"
    const release = (t) => 1 - ramp(t, tLet + 0.05, tShuts + 0.05, 'inOut');
    const leverU = (t) => ramp(t, TS1 + 0.25, tOpens + 0.35, 'inOut') * release(t);
    const paddleU = (t) => Math.max(ramp(t, tPullW + 0.05, tLeverW + 0.35, 'inOut'), leverU(t)) * release(t);
    const LDROP = 0.125, GAP = 0.035, PIN = 0.09;                       // lever tip travel, gap to the pin, pin travel
    const pinDown = (t) => clamp(LDROP * leverU(t) - GAP, 0, PIN);
    const vOf = (t) => pinDown(t) / PIN;                               // valve open 0..1
    const leakOf = (t) => (t >= T.twist && t < T.loop ? window01(t, tWorn - 0.1, T.loop + 0.1, 0.25, 0.01) : 0);
    // how fast gas crosses (the seat is moving) -> how much of the bead stream shows
    const moving = (t) => clamp(Math.abs(hOf(t + 0.06) - hOf(t - 0.06)) / 0.12 / 0.05);
    const K = 11;                                                      // path distance per unit of height change

    // ------------------------------------------------------------------ materials
    const TUBE = '#3a414d', CUTC = '#9aa3b2';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));

    // ================================================================== THE GAS SPRING (built twice: big, and in the chair)
    // local frame: axis = y; the valve at the top, the rod out of the bottom. Piston centre yp = 0.6 - 1.2 h.
    const ypOf = (h) => 0.6 - 1.2 * h;
    const PR = 0.365, PH = 0.16;
    const pathPts = (sx) => [
      [0.24, 0.78], [0.16, 0.9], [0.12, 0.965], [0.07, 1.04], [0.07, 1.12], [0.2, 1.13], [0.36, 1.13], [0.49, 1.11],
      [0.5, 0.9], [0.5, 0.3], [0.5, -0.3], [0.5, -0.85], [0.48, -0.98], [0.33, -1.0], [0.22, -0.88],
    ].map(([x, y]) => V3(sx * x, y, 0.02));
    function makeSpring(parent, { rodLen, solidFront }) {
      const S = { root: new THREE.Group() }; parent.add(S.root);
      const body = mat.metal(TUBE, 0.36, { side: THREE.DoubleSide }), cutM = mat.cut(CUTC);
      const ghost = mat.ghost(C.ghost, 0.04, 0.5);
      S.front = solidFront ? mat.metal(TUBE, 0.36, { transparent: true }) : null;
      S.ghost = ghost;
      const half = (pts, seg = 96) => {
        S.root.add(P.latheCut(pts, body, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: seg }));
        if (S.front) S.root.add(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI), S.front));
        S.root.add(noShadow(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI), ghost)));
      };
      half([[0.57, -1.2], [0.62, -1.2], [0.62, 1.25], [0.57, 1.25]]);           // outer tube
      half([[0.09, 1.0], [0.57, 1.0], [0.57, 1.1], [0.09, 1.1]]);               // valve block, below the channel
      half([[0.055, 1.16], [0.57, 1.16], [0.57, 1.27], [0.055, 1.27]]);         // valve block, above the channel
      half([[0.37, -0.92], [0.42, -0.92], [0.42, 1.0], [0.37, 1.0]]);           // inner cylinder
      half([[0.105, -1.2], [0.57, -1.2], [0.57, -1.05], [0.105, -1.05]]);       // bottom block (rod seal)
      // the piston on its rod (moves)
      S.pist = new THREE.Group(); S.root.add(S.pist);
      S.pistMat = mat.signal(C.cold, 0.12);
      const pis = P.pin(PR, PH, S.pistMat, { chamfer: 0.08 }); S.pist.add(pis);
      const oring = P.mesh(new THREE.TorusGeometry(PR - 0.01, 0.018, 12, 64), mat.rubber('#2a2e36')); oring.rotation.x = Math.PI / 2; S.pist.add(oring);
      const rod = P.mesh(new THREE.CylinderGeometry(0.1, 0.1, rodLen, 40), mat.steel()); rod.position.y = -rodLen / 2 - PH / 2; S.pist.add(rod);
      S.pistAnchor = new THREE.Object3D(); S.pistAnchor.position.set(PR * 0.7, 0, 0.1); S.pist.add(S.pistAnchor);
      // the valve: a pin with a head, pressed down by the lever
      S.valve = new THREE.Group(); S.root.add(S.valve);
      S.valveMat = mat.signal(C.hot, 0.12);
      const head = P.pin(0.1, 0.045, S.valveMat, { chamfer: 0.3 }); head.position.y = 1.0 - 0.0225 - 0.002; S.valve.add(head);
      const stem = P.mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.47, 24), S.valveMat); stem.position.y = 1.0 + 0.235; S.valve.add(stem);
      S.valveAnchor = new THREE.Object3D(); S.valveAnchor.position.set(0.06, 1.2, 0.05); S.valve.add(S.valveAnchor);
      // gas dots: top chamber, bottom chamber (around the rod), side passage
      const NT = 70, NB = 46, NA = 44, N = NT + NB + NA;
      S.dotMat = new THREE.MeshBasicMaterial({ color: glowCol(C.air, 1.5), toneMapped: false, transparent: true });
      S.dots = new THREE.InstancedMesh(new THREE.SphereGeometry(0.026, 10, 6), S.dotMat, N); S.dots.frustumCulled = false; S.root.add(S.dots);
      S.dotHome = [];
      for (let i = 0; i < N; i++) S.dotHome.push([rand(i * 3 + 11), rand(i * 3 + 12), rand(i * 3 + 13), rand(i * 7 + 5)]);
      S.counts = { NT, NB, NA };
      // flow beads along the path (both sides) and the green trace
      S.beadMat = new THREE.MeshBasicMaterial({ color: glowCol(C.air, 1.8), toneMapped: false, transparent: true, depthTest: false });
      S.curves = [1, -1].map((sx) => new THREE.CatmullRomCurve3(pathPts(sx), false, 'catmullrom', 0.3));
      S.len = S.curves[0].getLength();
      S.NBEAD = 30;
      S.beads = S.curves.map(() => { const m = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 12, 8), S.beadMat, S.NBEAD); m.frustumCulled = false; m.renderOrder = 11; S.root.add(m); return m; });
      S.traceMat = mat.glow();
      S.traces = S.curves.map((cv) => { const m = new THREE.Mesh(new THREE.TubeGeometry(cv, 200, 0.022, 8, false), S.traceMat); m.renderOrder = 12; S.root.add(m); return m; });
      // red "shut" marks across the channel, a ring for the worn valve, a ring round the piston
      S.blockMat = mat.glow(); S.blockCore = mat.glow();
      S.blocks = new THREE.Group(); S.root.add(S.blocks);
      for (const sx of [1, -1]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.2, 0.02), S.blockMat); b.position.set(sx * 0.3, 1.13, 0.05); b.renderOrder = 13; S.blocks.add(b);
        const c = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.16, 0.021), S.blockCore); c.position.set(sx * 0.3, 1.13, 0.06); c.renderOrder = 14; S.blocks.add(c);
      }
      S.wornMat = mat.glow();
      S.worn = new THREE.Mesh(new THREE.TorusGeometry(0.15, 0.018, 8, 48), S.wornMat); S.worn.position.set(0, 0.99, 0); S.worn.renderOrder = 13; S.root.add(S.worn);
      S.ringMat = mat.glow();
      S.ring = new THREE.Mesh(new THREE.TorusGeometry(PR + 0.08, 0.02, 8, 80), S.ringMat); S.ring.rotation.x = Math.PI / 2; S.ring.renderOrder = 13; S.root.add(S.ring);
      S.outlineMat = mat.glow();
      { const pts = [[0.64, -1.22], [0.64, 1.29], [-0.64, 1.29], [-0.64, -1.22]].map(([x, y]) => V3(x, y, 0.03));
        S.outline = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.02), 120, 0.016, 6, true), S.outlineMat); S.outline.renderOrder = 12; S.root.add(S.outline); }
      S.topAnchor = new THREE.Object3D(); S.topAnchor.position.set(-0.2, 0.86, 0.05); S.root.add(S.topAnchor);

      const d = new THREE.Object3D(), p = V3(0, 0, 0);
      S.pose = (t, h, { flare = 0, topFlare = 0, trace = 0, beads = 0, beadThin = false, block = 0, worn = 0, ring = 0, outline = 0, press }) => {
        const yp = ypOf(h);
        S.pist.position.y = yp;
        S.valve.position.y = -press;
        // dots: packed into the room each chamber has now
        const topLo = yp + PH / 2 + 0.035, topHi = 0.965, botLo = -1.015, botHi = yp - PH / 2 - 0.035;
        for (let i = 0; i < N; i++) {
          const [a, b, c, ph] = S.dotHome[i];
          const jx = 0.018 * Math.sin(t * (5 + 4 * ph) + 13 * ph), jy = 0.018 * Math.sin(t * (6 + 3 * a) + 7 * b), jz = 0.018 * Math.cos(t * (5.5 + 3 * c) + 5 * a);
          let r, y, th = 2 * Math.PI * b;
          if (i < NT) { r = 0.33 * Math.sqrt(a); y = lerp(topLo, topHi, c); }
          else if (i < NT + NB) { r = 0.14 + 0.19 * Math.sqrt(a); y = lerp(botLo, botHi, c); }
          else { r = 0.445 + 0.1 * a; y = lerp(-1.0, 0.97, c); }
          d.position.set(r * Math.cos(th) + jx, y + jy, r * Math.sin(th) + jz);
          const big = i < NT ? 1 + 0.5 * topFlare : 1;
          d.scale.setScalar((1 + 0.35 * flare) * big); d.updateMatrix(); S.dots.setMatrixAt(i, d.matrix);
        }
        S.dots.instanceMatrix.needsUpdate = true;
        S.dotMat.color.copy(glowCol(C.air, 1.35 + 1.0 * flare));
        // beads: the gas crossing through the valve, offset by how far the seat has moved
        const off = K * (H0 - h);
        S.beads.forEach((inst, k) => {
          for (let i = 0; i < S.NBEAD; i++) {
            const u = (((i / S.NBEAD + off / S.len + k * 0.5 / S.NBEAD) % 1) + 1) % 1;
            const show = beads > 0.01 && (!beadThin || i % 2 === 0);
            if (show) { S.curves[k].getPointAt(u, p); d.position.copy(p); d.scale.setScalar(Math.max(1e-4, Math.min(u / 0.06, (1 - u) / 0.06, 1) * beads * (beadThin ? 1.3 : 1))); }
            else d.scale.setScalar(1e-4);
            d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
          }
          inst.instanceMatrix.needsUpdate = true; inst.visible = beads > 0.01;
        });
        // the green trace of the path
        S.traces.forEach((m) => { const total = m.geometry.index.count, per = 6 * 8; m.geometry.setDrawRange(0, Math.floor(clamp(trace) * total / per) * per); m.visible = trace > 0.005; });
        S.traceMat.color.copy(glowCol(C.go, 1.9));
        S.traceMat.opacity = trace > 0 ? 0.95 : 0;
        // marks
        S.blockMat.color.copy(glowCol(C.stop, 2.0)); S.blockMat.opacity = block; S.blockCore.color.set('#ffffff'); S.blockCore.opacity = block;
        S.blocks.visible = block > 0.01; S.blocks.scale.setScalar(0.6 + 0.4 * clamp(block * 1.5));
        S.wornMat.color.copy(glowCol(C.stop, 2.1)); S.wornMat.opacity = worn; S.worn.visible = worn > 0.01; S.worn.position.y = 0.99 - press;
        S.worn.scale.setScalar(1 + 0.15 * worn);
        S.ringMat.color.copy(glowCol(C.go, 1.9)); S.ringMat.opacity = ring; S.ring.visible = ring > 0.01; S.ring.position.y = yp; S.ring.scale.setScalar(1 + 0.2 * (1 - ring));
        S.outlineMat.color.copy(glowCol(C.accent, 1.8)); S.outlineMat.opacity = outline; S.outline.visible = outline > 0.01;
      };
      return S;
    }

    // ================================================================== CHAIR SET
    const chair = new THREE.Group(); scene.add(chair);
    const SA = 0.5, YA = -0.25;                                  // the spring's scale and where its piston sits (fixed to the base)
    const seatG = new THREE.Group(); chair.add(seatG);           // everything that moves with the seat
    const springA = makeSpring(seatG, { rodLen: 1.9, solidFront: true });
    springA.root.scale.setScalar(SA); springA.root.position.y = YA;
    const plastic = mat.plastic('#262b34', 0.6), fabric = mat.plastic('#1f2836', 0.85), mech = mat.metal('#4a5160', 0.4);
    { const m = P.box(0.62, 0.2, 0.7, mech, 0.05); m.position.y = 0.46; seatG.add(m); }
    { const s = P.box(1.8, 0.26, 1.7, fabric, 0.12); s.position.set(0, 0.69, 0.05); seatG.add(s); }
    { const b = P.box(0.16, 0.12, 0.95, mech, 0.04); b.position.set(0, 0.5, -0.6); seatG.add(b); }
    { const b = P.box(0.16, 0.95, 0.12, mech, 0.04); b.position.set(0, 0.95, -1.03); seatG.add(b); }
    { const b = P.box(1.6, 1.05, 0.2, fabric, 0.12); b.position.set(0, 1.55, -1.0); b.rotation.x = -0.08; seatG.add(b); }
    const paddle = new THREE.Group(); paddle.position.set(0.3, 0.46, 0.15); seatG.add(paddle);
    { const a = P.box(0.95, 0.05, 0.08, plastic, 0.02); a.position.x = 0.47; paddle.add(a); const k = P.box(0.2, 0.08, 0.18, plastic, 0.03); k.position.x = 0.95; paddle.add(k); }
    // the base: hub and five legs with casters
    const base = new THREE.Group(); chair.add(base);
    { const hub = P.mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.28, 40), plastic); hub.position.y = -0.98; base.add(hub);
      for (let k = 0; k < 5; k++) {
        const a = Math.PI / 2 + 0.3 + (k * 2 * Math.PI) / 5;
        const leg = new THREE.Group(); leg.rotation.y = a; base.add(leg);
        const L = P.box(1.05, 0.11, 0.16, plastic, 0.05); L.position.set(0.62, -1.04, 0); L.rotation.z = -0.07; leg.add(L);
        const cs = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.1, 12), mech); cs.position.set(1.1, -1.13, 0); leg.add(cs);
        const wh = P.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.09, 24), plastic); wh.rotation.x = Math.PI / 2; wh.position.set(1.12, -1.23, 0); leg.add(wh);
      } }
    // annotation arrows: weight on the seat (yellow), gas pushing up (teal)
    const arrowMatY = mat.emissive(C.accent, 2.0), arrowMatA = mat.emissive(C.air, 2.0);
    const weightA = P.arrow(arrowMatY, { shaft: 0.05, head: 0.16, headLength: 0.3 }); chair.add(weightA);
    const upA = P.arrow(arrowMatA, { shaft: 0.045, head: 0.14, headLength: 0.26 }); chair.add(upA);

    // ================================================================== SPRING SET
    const spring = new THREE.Group(); scene.add(spring);
    const springB = makeSpring(spring, { rodLen: 3.2, solidFront: false });
    // the lever (from the seat mechanism): pivots on the left, its tip presses the pin
    const leverB = new THREE.Group(); leverB.position.set(-0.85, 1.52, 0); spring.add(leverB);
    { const bar = P.box(1.12, 0.07, 0.16, plastic, 0.03); bar.position.x = 0.55; leverB.add(bar);
      const pv = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.22, 24), mech); pv.rotation.x = Math.PI / 2; leverB.add(pv); }
    const weightB = P.arrow(arrowMatY, { shaft: 0.045, head: 0.14, headLength: 0.26 }); spring.add(weightB);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['FLOATING'], ['ON ', ['GAS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:gas') + 0.3, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Gas', color: C.air, anchor: springA.topAnchor, at: [790, 500], from: tGas, to: TS1 - 0.1 });
    overlay.label({ text: 'Piston', color: C.cold, anchor: springA.pistAnchor, at: [290, 1060], from: tPiston, to: TS1 - 0.1 });
    overlay.label({ text: 'Valve', color: C.hot, anchor: springB.valveAnchor, at: [790, 470], from: tValve, to: T.sit - 0.12 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0, 0.45, 0], width: 4.3, az: -22, el: 10 };
    const B = (az, el, wd, c = [0, 0.2, 0]) => ({ center: c, width: wd, az, el });
    const shots = [
      [0, OPEN],
      [T.part, { center: [0, 0.4, 0], width: 4.2, az: -14, el: 9 }, 'inOut'],
      [tTube + 0.1, { center: [0, 0.15, 0], width: 2.45, az: -14, el: 7 }, 'inOut'],
      [tPiston + 0.2, { center: [0, 0.1, 0], width: 2.2, az: -6, el: 6 }, 'inOut'],
      [T.lever + 0.1, { center: [0.25, 0.4, 0], width: 2.6, az: 8, el: 9 }, 'inOut'],
      ...whipOut(TS1, { center: [0.25, 0.4, 0], width: 2.55, az: 10, el: 9 }, 40),
      ...whipIn(TS1, B(-24, 10, 2.2, [0, 1.05, 0]), -45),
      [tOpens + 0.3, B(-16, 12, 2.0, [0, 1.05, 0]), 'inOut'],
      [T.flow, B(-14, 12, 2.1, [0, 1.0, 0]), 'linear'],
      [tRush + 0.4, B(-4, 8, 3.45, [0, 0.15, 0]), 'inOut'],
      [T.sit, B(10, 7, 3.4, [0, 0.15, 0]), 'linear'],
      [tSqueezes, B(16, 9, 3.3, [0, 0.2, 0]), 'inOut'],
      [T.stand - 0.22, B(20, 9, 3.25, [0, 0.2, 0]), 'linear'],
      ...whipOut(T.stand, B(22, 9, 3.25, [0, 0.2, 0]), 40),
      ...whipIn(T.stand, { center: [0, 0.5, 0], width: 4.5, az: 22, el: 8 }, -45),
      [tRises + 0.3, { center: [0, 0.65, 0], width: 4.4, az: 14, el: 9 }, 'inOut'],
      [T.payoff - 0.22, { center: [0, 0.65, 0], width: 4.35, az: 12, el: 9 }, 'linear'],
      ...whipOut(T.payoff, { center: [0, 0.65, 0], width: 4.35, az: 11, el: 9 }, -40),
      ...whipIn(T.payoff, B(18, 10, 2.15, [0, 1.0, 0]), 45),
      [tShuts + 0.4, B(10, 11, 2.0, [0, 1.0, 0]), 'inOut'],
      [T.lock, B(6, 9, 2.4, [0, 0.55, 0]), 'inOut'],
      [tBarely + 0.2, B(-4, 8, 2.75, [0, 0.35, 0]), 'inOut'],
      [T.twist, B(-10, 9, 2.9, [0, 0.4, 0]), 'linear'],
      [tWorn, B(-18, 11, 2.3, [0, 0.8, 0]), 'inOut'],
      [T.loop - 0.22, B(-22, 11, 2.25, [0, 0.78, 0]), 'linear'],
      ...whipOut(T.loop, B(-23, 11, 2.25, [0, 0.78, 0]), -40),
      ...whipIn(T.loop, { center: [0, 0.5, 0], width: 4.5, az: -18, el: 10 }, 45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t);
      chair.visible = set === 'chair'; spring.visible = set === 'spring';
      stage.floor.position.y = set === 'chair' ? -1.32 : -2.1;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSinks + 0.45, 0.025, 0.3) + shake(t, tShuts + 0.1, 0.03, 0.35) + shake(t, tSitL + 0.05, 0.03, 0.35);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      const press = pinDown(t), v = vOf(t), leak = leakOf(t);
      if (set === 'chair') {
        stage.aimKey([0, 0.4, 0], 2.8, [3.5, 7.5, 5.5]);
        const h = hChair(t);
        seatG.position.y = SA * 1.2 * h;
        // the glass move
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
        setOpacity(springA.front, solid);
        // the piston stays with the base: in the tube's frame it sits at ypOf(h)
        const flareA = t < TS1 ? pulse(t, tSqueezed + 0.25, 0.7) : (t < T.payoff ? 0.8 * pulse(t, tGasS + 0.2, 0.6) : 0);
        springA.pose(t, h, {
          press, flare: flareA, beads: t >= T.stand && t < T.payoff ? v * moving(t) : 0,
          outline: t < TS1 ? window01(t, tTube, tPiston + 0.2, 0.15, 0.3) : 0,
        });
        springA.pistMat.emissiveIntensity = 0.12 + (t < TS1 ? 0.6 * window01(t, tPiston, TS1, 0.15, 0.2) * (0.6 + 0.4 * pulse(t, tPiston + 0.2, 0.5)) : 0);
        springA.valveMat.emissiveIntensity = 0.12;
        paddle.rotation.z = 0.2 * paddleU(t);
        fabric.emissive.copy(col(C.accent)); fabric.emissiveIntensity = t < TS1 ? 0.12 * pulse(t, tSeat + 0.2, 0.6) : 0;
        // the weight arrow: lands on "sit down" (loop) and lifts off on "stand up"
        const seatTop = SA * 1.2 * h + 0.82;
        const wIn = t >= T.loop ? ramp(t, tSitL - 0.25, tSitL + 0.05, 'outCubic') : (t < TS1 ? 1 - ramp(t, 0.15, 0.6, 'inOut') : (t < T.payoff ? 1 - ramp(t, tStandW, tStandW + 0.35, 'inOut') : 0));
        weightA.setFromTo([0.2, seatTop + 1.05 + 0.4 * (1 - wIn), 0.35], [0.2, seatTop + 0.08 + 0.4 * (1 - wIn), 0.35], wIn > 0.02 ? 1 : 0);
        weightA.visible = wIn > 0.02; arrowMatY.opacity = 1;
        weightA.scale.setScalar(Math.max(0.01, wIn));
        // gas pushes up (stand)
        const up = t >= T.stand && t < T.payoff ? window01(t, tGasS - 0.05, T.payoff - 0.1, 0.2, 0.2) : 0;
        const y0 = SA * 1.2 * h + YA - 0.55, y1 = y0 + 0.8 + 0.25 * up;
        upA.setFromTo([0.62, y0, 0.15], [0.62, y1, 0.15], up);
      } else {
        stage.aimKey([0, 0.2, 0], 2.4, [3.5, 7.5, 6.0]);
        const h = hOf(t);
        leverB.rotation.z = -Math.atan2(LDROP * leverU(t), 0.85);
        const trace = t >= T.flow && t < T.sit ? ramp(t, tRush - 0.05, tOther + 0.2, 'inOut') : 0;
        const beads = t < T.stand ? v * moving(t) : Math.max(v * moving(t), leak);
        const block = t >= T.payoff && t < T.twist ? window01(t, tShuts + 0.1, T.lock + 0.6, 0.12, 0.3) : 0;
        const worn = leak * (0.55 + 0.45 * Math.abs(Math.sin((t - tWorn) * 7)));
        const ring = t >= T.lock && t < T.twist ? window01(t, tLocked, T.twist, 0.12, 0.2) * (0.7 + 0.3 * pulse(t, tLocked + 0.2, 0.5)) : 0;
        springB.pose(t, h, {
          press, beads, beadThin: t >= T.twist, trace, block, worn, ring,
          topFlare: t >= T.payoff ? pulse(t, tTrapped + 0.25, 0.8) : 0, flare: t >= T.payoff && t < T.lock ? 0.8 * pulse(t, tTrapped + 0.25, 0.8) : 0,
        });
        springB.valveMat.emissiveIntensity = 0.12 + (t < T.flow + 1.0 ? 0.6 * window01(t, tValve - 0.05, T.flow + 1.0, 0.15, 0.3) : 0) + 0.35 * pulse(t, tShuts + 0.1, 0.5);
        springB.pistMat.emissiveIntensity = 0.12 + 0.4 * pulse(t, tBarely + 0.15, 0.6);
        // weight arrow on the top of the tube: sit (lands on "sit down"), lock (presses on "barely")
        const wSit = t >= T.sit && t < T.stand ? window01(t, tSitW - 0.1, T.stand + 0.3, 0.3, 0.01) : 0;
        const wLock = t >= T.lock && t < T.twist ? window01(t, tBarely - 0.3, tLocked + 0.1, 0.25, 0.3) : 0;
        const wb = Math.max(wSit, wLock);
        const land = 0.35 * (1 - wb);
        weightB.setFromTo([0.38, 1.95 + land, 0.25], [0.38, 1.34 + land, 0.25], wb > 0.02 ? 1 : 0);
        weightB.scale.setScalar(Math.max(0.01, wb));
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tSeat + 0.15, 'tick', -15, { pitch: 1.0 });
    SND(tTube + 0.1, 'tick', -14, { pitch: 1.2 });
    SND(tSqueezed + 0.2, 'shimmer', -16);
    SND(tGas + 0.1, 'pop', -12, { pitch: 1.0 });
    SND(tPiston + 0.1, 'pop', -12, { pitch: 1.25 });
    cutWhoosh(TS1);
    SND(tLeverW + 0.05, 'turn', -15, { dur: 0.4 });
    SND(tOpens + 0.2, 'click', -12, { pitch: 1.2 });
    SND(tValve + 0.1, 'pop', -12, { pitch: 1.1 });
    SND(tRush + 0.05, 'whoosh', -16, { dur: 0.7 });
    SND(tOther + 0.15, 'tick', -14, { pitch: 1.4 });
    SND(tSitW + 0.15, 'thunk', -14, { pitch: 1.0 });
    SND(tSqueezes, 'slide', -15, { dur: 0.9 });
    SND(tSinks + 0.45, 'thunk', -13, { pitch: 0.9 });
    cutWhoosh(T.stand);
    SND(tStandW + 0.25, 'slide', -15, { dur: 0.8 });
    SND(tRises + 0.5, 'tick', -13, { pitch: 1.3 });
    cutWhoosh(T.payoff);
    SND(tLet + 0.1, 'turn', -16, { dur: 0.3 });
    SND(tShuts + 0.1, 'clunk', -12, { pitch: 1.2 });
    SND(tTrapped + 0.25, 'shimmer', -15);
    SND(tBarely + 0.05, 'thunk', -14, { pitch: 1.1 });
    SND(tLocked + 0.25, 'ding', -12, { pitch: 1.1 });
    SND(tWorn + 0.15, 'buzz', -15, { pitch: 1.0 });
    SND(tSneak + 0.1, 'slide', -17, { dur: 0.8 });
    cutWhoosh(T.loop);
    SND(tSitL + 0.05, 'thunk', -13, { pitch: 1.0 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
