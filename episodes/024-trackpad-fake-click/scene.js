// Episode 024 — the MacBook trackpad that fakes its click.
// One model, two "sets" joined by whip-pans:
//   top  — the laptop's palm rest seen from above the front edge, the trackpad glass turning to glass so the
//          parts under it show (hook, part, problem, payoff, loop)
//   side — the trackpad module alone, seen straight from the front, so the sideways jolt reads left-right
//          (sensors, magnet, jolt, twist)
// One state drives everything: the finger's force f(t) (0..1) and the power p(t). The electromagnet fires
// when f crosses the threshold with the power on; the pad's sideways jolt, the click sounds and the green
// "felt click" rings all come from the same list of firings.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, setColorMix, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, kf, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ geometry
    const PW = 3.0, PD = 2.0, PT = 0.09;   // pad width (x), depth (z), thickness
    const YB = 0.05;                        // top of the base plate
    const YP = 0.46;                        // underside of the pad at rest
    const TOP = YP + PT;                    // top of the glass
    const SX = 1.22, SZ = 0.72;             // sensor positions (+-SX, +-SZ)
    const PRESS = [0.55, 0.38];             // where the finger presses (pad-local x, z)
    const JOLT = 0.14;                      // the sideways jolt (drawn far larger than the real one)
    const DIP = 0.014;                      // how far the pad sinks at full force (barely)
    const FT = 0.7;                         // force threshold
    // the electromagnet: core and coil fixed on the base, steel armature hanging from the pad
    const CORE = { x0: 0.2, x1: 0.74, y0: 0.15, y1: 0.31, z0: -0.33, z1: -0.09 };
    const ARM = { x0: -0.08, x1: 0.04, y0: 0.1, y1: YP, z0: -0.4, z1: -0.02 };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, sensors: cue('sensors') - 0.08, magnet: cue('magnet') - 0.08,
      jolt: cue('jolt') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.08, end: duration,
    };
    // firings of the electromagnet: [time, slow?]
    const fires = [
      [cue('hook:click') + 0.04, false],
      [cue('problem:down') + 0.06, false],
      [cue('magnet:electromagnet') + 0.2, false],
      [cue('jolt:sideways') - 0.12, true],
      [cue('jolt:blink') + 0.08, false],
      [cue('payoff:click') + 0.06, false],
    ];
    // the finger's force: rises to cross the threshold exactly at each firing, then lets go
    const fKeys = [[0, 0]];
    const press = (a, b, peak, e = 'inOutSine') => { fKeys.push([a, 0], [b, peak, e]); };
    const release = (a, b) => { fKeys.push([a, fKeys[fKeys.length - 1][1]], [b, 0, 'outCubic']); };
    press(cue('hook:faking') - 0.2, fires[0][0] + 0.03, 0.78); release(cue('hook.end') - 0.1, cue('hook.end') + 0.25);
    press(cue('part:barely') - 0.35, cue('part:moves') + 0.05, 0.5); release(cue('part.end') + 0.0, cue('part.end') + 0.3);
    press(cue('problem:press') - 0.3, fires[1][0] + 0.03, 0.78); release(cue('problem.end') + 0.05, cue('problem.end') + 0.32);
    press(cue('sensors:exactly') - 0.2, cue('sensors:press') + 0.1, 0.6); release(cue('sensors.end') + 0.0, T.magnet + 0.12);
    press(cue('magnet:press') - 0.1, fires[2][0], FT); fKeys.push([fires[2][0] + 0.1, 0.85, 'outCubic']); release(cue('magnet.end') + 0.05, T.jolt + 0.2);
    press(T.jolt + 0.22, fires[3][0], FT); fKeys.push([fires[3][0] + 0.15, 0.82]); release(cue('jolt:fraction') + 0.1, cue('jolt:millimeter') - 0.05);
    press(cue('jolt:millimeter') + 0.05, fires[4][0], FT); fKeys.push([fires[4][0] + 0.1, 0.82]); release(cue('jolt.end') + 0.05, T.payoff + 0.15);
    press(cue('payoff:feels') - 0.35, fires[5][0], FT); fKeys.push([fires[5][0] + 0.1, 0.85]); release(cue('payoff.end') + 0.1, T.twist + 0.1);
    press(cue('twist:press') - 0.3, cue('twist:press') + 0.15, 1.0); release(cue('twist:dead') + 0.2, T.loop + 0.1);
    fKeys.push([T.end, 0]);
    for (let i = 1; i < fKeys.length; i++) if (fKeys[i][0] <= fKeys[i - 1][0]) fKeys[i][0] = fKeys[i - 1][0] + 0.01;
    const forceAt = (t) => kf(t, fKeys);
    // the power: off from "off" to the loop
    const powerAt = (t) => 1 - window01(t, cue('twist:off') + 0.05, T.loop + 0.3, 0.3, 0.4);
    // the jolt: a fast in-and-back pulse for each firing (the slow one is the slowed-down replay)
    function joltOne(t, t0, slow) {
      const up = slow ? 0.28 : 0.06, hold = slow ? 0.35 : 0.05, back = slow ? 0.45 : 0.16;
      if (t < t0 || t > t0 + up + hold + back) return 0;
      if (t < t0 + up) return ramp(t, t0, t0 + up, slow ? 'inOutSine' : 'outCubic');
      if (t < t0 + up + hold) return 1;
      return 1 - ramp(t, t0 + up + hold, t0 + up + hold + back, 'inOutSine');
    }
    const joltAt = (t) => fires.reduce((m, [t0, slow]) => Math.max(m, joltOne(t, t0, slow)), 0);
    const fireGlow = (t) => fires.reduce((m, [t0, slow]) => Math.max(m, window01(t, t0 - 0.02, t0 + (slow ? 0.65 : 0.22), 0.03, slow ? 0.3 : 0.15)), 0);

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; scene.add(g); return g; };
    const ring = (m, r, tube = 0.014) => { const g = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 56), m); g.rotation.x = Math.PI / 2; g.renderOrder = 12; scene.add(g); return g; };

    // ================================================================== the laptop (top set only)
    const laptop = new THREE.Group(); scene.add(laptop);
    const caseMat = mat.metal('#aeb5c0', 0.38);
    {
      const outer = P.roundRect(-2.75, -1.62, 2.75, 3.4, 0.22);
      const hole = P.roundRect(-PW / 2 - 0.04, -PD / 2 - 0.04, PW / 2 + 0.04, PD / 2 + 0.04, 0.16).reverse();
      // shape y -> world -z, extrude depth -> world y
      const top = P.extrude(outer, TOP - 0.03, caseMat, { holes: [hole], bevel: 0.015, center: false });
      top.rotation.x = -Math.PI / 2; laptop.add(top);
      const keyMat = mat.plastic('#1d2129', 0.55);
      for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) {
        laptop.add(boxAt(-2.42 + i * 0.538 - 0.21, TOP - 0.01, -1.95 - r * 0.54 - 0.21, -2.42 + i * 0.538 + 0.21, TOP + 0.04, -1.95 - r * 0.54 + 0.21, keyMat, 0.03));
      }
    }

    // ================================================================== the trackpad module
    const base = boxAt(-PW / 2 + 0.02, 0, -PD / 2 + 0.02, PW / 2 - 0.02, YB, PD / 2 - 0.02, mat.darkSteel(), 0.015); scene.add(base);
    // force sensors: a steel foot, the blue sensing body, a steel cap under the pad
    const sensorMat = mat.signal(C.cold, 0.12);
    const sensors = [];
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(([sx, sz]) => {
      const g = new THREE.Group(); g.position.set(sx * SX, 0, sz * SZ); scene.add(g);
      g.add(boxAt(-0.13, YB, -0.11, 0.13, YB + 0.08, 0.11, mat.darkSteel(), 0.01));
      const body = boxAt(-0.09, YB + 0.08, -0.08, 0.09, YP - 0.04, 0.08, sensorMat, 0.02); g.add(body);
      g.add(boxAt(-0.11, YP - 0.04, -0.1, 0.11, YP, 0.1, mat.steel(), 0.01));
      sensors.push(g);
    });
    // the electromagnet: steel core with an orange coil wound round it, fixed to the base
    const coilMat = mat.signal(C.hot, 0.1);
    const magnet = new THREE.Group(); scene.add(magnet);
    magnet.add(boxAt(CORE.x0, CORE.y0, CORE.z0, CORE.x1, CORE.y1, CORE.z1, mat.darkSteel(), 0.015));
    magnet.add(boxAt(CORE.x1 - 0.12, YB, CORE.z0 - 0.04, CORE.x1 + 0.02, CORE.y0, CORE.z1 + 0.04, mat.darkSteel(), 0.012));
    for (let i = 0; i < 7; i++) {
      const x0 = CORE.x0 + 0.09 + i * 0.062;
      magnet.add(boxAt(x0, CORE.y0 - 0.06, CORE.z0 - 0.06, x0 + 0.052, CORE.y1 + 0.06, CORE.z1 + 0.06, coilMat, 0.025));
    }
    // the pad: moves as one (glass + steel armature hanging under it)
    const pad = new THREE.Group(); scene.add(pad);
    const padMat = mat.plastic('#c3c8d0', 0.3, { transparent: true });
    const padSolid = boxAt(-PW / 2, YP, -PD / 2, PW / 2, TOP, PD / 2, padMat, 0.07); pad.add(padSolid);
    const padGhost = boxAt(-PW / 2, YP, -PD / 2, PW / 2, TOP, PD / 2, mat.ghost(C.ghost, 0.05, 0.6), 0.07); noShadow(padGhost); pad.add(padGhost);
    pad.add(boxAt(ARM.x0, ARM.y0, ARM.z0, ARM.x1, ARM.y1, ARM.z1, mat.steel(), 0.01));
    pad.add(boxAt(ARM.x0 - 0.1, YP - 0.035, ARM.z0, ARM.x1, YP, ARM.z1, mat.steel(), 0.01));
    // the pad's outline (a glowing line round the glass)
    const outlineMat = glowMat(C.accent, 2.0);
    {
      const pts = P.roundRect(-PW / 2 + 0.01, -PD / 2 + 0.01, PW / 2 - 0.01, PD / 2 - 0.01, 0.07).map(([x, y]) => new THREE.Vector3(x, TOP + 0.004, -y));
      const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true, 'catmullrom', 0.1), 200, 0.016, 8, true), outlineMat);
      o.renderOrder = 11; pad.add(o);
    }

    // ------------------------------------------------------------------ annotations
    const pressMat = mat.emissive(C.accent, 2.0); pressMat.transparent = true;
    const pressArrow = P.arrow(pressMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); pressArrow.renderOrder = 12; scene.add(pressArrow);
    const clickMat = glowMat(C.go, 2.2), clickRing = ring(clickMat, 1, 0.02);
    const clickMat2 = glowMat(C.go, 2.0), clickRing2 = ring(clickMat2, 1, 0.016);
    const noBtnMat = glowMat(C.stop, 2.2), noBtnRing = ring(noBtnMat, 0.17, 0.02);
    const noBtnCoreMat = glowMat('#ffffff', 1.3);
    const noBtnBar = glowBar(noBtnCoreMat, 0.016), noBtnBarR = glowBar(noBtnMat, 0.03);
    const sensRingMat = glowMat(C.cold, 2.2), sensRings = sensors.map(() => ring(sensRingMat, 0.2, 0.014));
    const fieldMat = glowMat(C.hot, 2.2), fieldBars = [0, 1, 2].map(() => glowBar(fieldMat, 0.014));
    const sideMat = mat.emissive(C.accent, 2.2); sideMat.transparent = true;
    const sideArrow = P.arrow(sideMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); sideArrow.renderOrder = 12; scene.add(sideArrow);
    const downMat = mat.emissive(C.go, 2.1); downMat.transparent = true;
    const downArrow = P.arrow(downMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); downArrow.renderOrder = 12; scene.add(downArrow);
    const deadMat = glowMat(C.stop, 2.2), deadRing = ring(deadMat, 0.2, 0.022);
    const deadCoreMat = glowMat('#ffffff', 1.3), deadCore = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), deadCoreMat); deadCore.renderOrder = 12; scene.add(deadCore);
    const deadLineMat = glowMat(C.stop, 2.0), deadLine = glowBar(deadLineMat, 0.016);
    // the force meter (side set): a track, a fill, and the threshold notch
    const MX = -1.05, MZ = 1.05, MY0 = TOP + 0.3, MH = 0.75;
    const trackMat = glowMat('#ffffff', 0.5), track = glowBar(trackMat, 0.045);
    const fillMat = glowMat(C.cold, 2.2), fill = glowBar(fillMat, 0.035);
    const notchMat = glowMat(C.accent, 2.2), notch = glowBar(notchMat, 0.018);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['EVERY CLICK'], ['IS ', ['FAKE', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Force sensor', color: C.cold, anchor: () => new THREE.Vector3(-SX, 0.3, SZ + 0.08), at: [300, 1110], from: cue('sensors:force') - 0.1, to: T.magnet - 0.1 });
    overlay.label({ text: 'Electromagnet', color: C.hot, anchor: () => new THREE.Vector3(CORE.x0 + 0.3, CORE.y1 + 0.02, CORE.z1 + 0.06), at: [640, 1110], from: cue('magnet:electromagnet') - 0.1, to: T.payoff - 0.12 });

    // ------------------------------------------------------------------ camera
    const A0 = { center: [0, 0.3, 0.15], width: 4.3, az: -22, el: 40 };
    const B0 = { center: [0, 0.55, 0], width: 3.75, az: 0, el: 7 };
    const shots = [
      [0, A0],
      [cue('hook.end'), { center: [0.05, 0.3, 0.2], width: 3.85, az: -14, el: 38 }, 'linear'],
      [cue('part:button') + 0.1, { center: [0, 0.28, 0.25], width: 3.55, az: -6, el: 34 }, 'inOut'],
      [cue('part.end'), { center: [0.1, 0.3, 0.25], width: 3.4, az: 4, el: 33 }, 'linear'],
      [cue('problem:press'), { center: [0.45, 0.4, 0.3], width: 2.85, az: 12, el: 31 }, 'inOut'],
      [Math.min(cue('problem.end'), T.sensors - 0.25), { center: [0.5, 0.4, 0.3], width: 2.75, az: 17, el: 30 }, 'linear'],
      ...whipOut(T.sensors, { center: [0.5, 0.4, 0.3], width: 2.75, az: 19, el: 30 }, 40),
      ...whipIn(T.sensors, B0, -45),
      [cue('sensors.end'), { center: [0, 0.55, 0], width: 3.65, az: 6, el: 8 }, 'linear'],
      [cue('magnet:electromagnet'), { center: [0.2, 0.42, 0], width: 3.05, az: -4, el: 6 }, 'inOut'],
      [cue('jolt:sideways'), { center: [0.15, 0.45, 0], width: 3.1, az: -2, el: 6 }, 'linear'],
      [Math.min(cue('jolt.end'), T.payoff - 0.25), { center: [0.1, 0.5, 0], width: 3.35, az: 3, el: 7 }, 'inOut'],
      ...whipOut(T.payoff, { center: [0.1, 0.5, 0], width: 3.35, az: 5, el: 7 }, -40),
      ...whipIn(T.payoff, { center: [0.55, 0.5, 0.35], width: 2.5, az: -28, el: 33 }, 45),
      [Math.min(cue('payoff.end'), T.twist - 0.25), { center: [0.55, 0.5, 0.35], width: 2.4, az: -36, el: 34 }, 'linear'],
      ...whipOut(T.twist, { center: [0.55, 0.5, 0.35], width: 2.4, az: -38, el: 34 }, 40),
      ...whipIn(T.twist, { center: [0, 0.55, 0], width: 3.6, az: 4, el: 8 }, -45),
      [Math.min(cue('twist.end'), T.loop - 0.25), { center: [0.1, 0.5, 0], width: 3.4, az: -3, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [0.1, 0.5, 0], width: 3.4, az: -4, el: 8 }, -40),
      ...whipIn(T.loop, { center: [0.05, 0.3, 0.2], width: 3.9, az: -14, el: 38 }, 45),
      [T.end, A0, 'inOut'],
    ];
    assertShotOrder(shots);
    const inTop = (t) => t < T.sensors || (t >= T.payoff && t < T.twist) || t >= T.loop;

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go), ACC = col(C.accent), GREY = '#5d6470';
    const fireTimes = fires.map((f) => f[0]);

    function update(t) {
      const top = inTop(t);
      laptop.visible = top;
      const f = forceAt(t), pw = powerAt(t);
      const jx = JOLT * joltAt(t) * pw;
      pad.position.set(jx, -DIP * f, 0);
      const padTop = TOP - DIP * f;
      const P0 = [PRESS[0] + jx, padTop, PRESS[1]];

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = fireTimes.reduce((m, ft) => m + shake(t, ft, 0.012, 0.25), 0) + shake(t, cue('twist:nothing') + 0.1, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = -0.02;
      if (top) stage.aimKey([0, 0.3, -0.4], 3.8, [3.0, 7.5, 6]);
      else stage.aimKey([0, 0.3, 0], 2.4, [3.0, 7.5, 7]);

      // the glass move: the pad solid at the ends, glass in between
      const solid = t < 2 ? 0.96 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.96 * ramp(t, T.end - 0.9, T.end, 'inOut');
      setOpacity(padMat, solid); padSolid.visible = solid > 0.004; padMat.depthWrite = false;

      // coded parts: glow with the force (sensors) and the firing (coil); grey when the power is off
      const fg = fireGlow(t) * pw;
      sensorMat.color.copy(col(C.cold)).lerp(col(GREY), 1 - pw);
      sensorMat.emissive.copy(sensorMat.color);
      sensorMat.emissiveIntensity = pw * (0.12 + 0.55 * f * (t >= T.sensors ? 1 : 0.5) + 0.7 * pulse(t, cue('sensors:force') + 0.15, 0.5));
      coilMat.color.copy(col(C.hot)).lerp(col(GREY), 1 - pw);
      coilMat.emissive.copy(coilMat.color);
      coilMat.emissiveIntensity = pw * (0.1 + 1.1 * fg + 0.5 * pulse(t, cue('magnet:electromagnet') + 0.1, 0.5));

      // pad outline: the hook ("glass trackpad") and "barely moves"
      { const a = Math.max(window01(t, cue('hook:glass') - 0.05, cue('hook:macbook') + 0.2, 0.15, 0.35), window01(t, cue('part:pad') - 0.1, cue('part.end') + 0.1, 0.15, 0.3));
        outlineMat.opacity = a; outlineMat.color.copy(ACC).multiplyScalar(2.0 * (1 + 0.4 * pulse(t, cue('part:barely') + 0.1, 0.4))); }

      // the press arrow (the finger)
      { const pa = 0.95 * (f > 0.005 || t < 0.3 || t > T.end - 1 ? 1 : 0);
        const hover = t < cue('hook:faking') - 0.2 ? 0.35 : t > T.end - 0.8 ? 0.35 * ramp(t, T.end - 0.8, T.end - 0.2) : 0.35 * (1 - clamp(f / 0.25));
        const a = Math.max(window01(t, -1, cue('hook.end') + 0.3, 0.01, 0.3), ...fKeysWindows.map(([a0, a1]) => window01(t, a0 - 0.25, a1 + 0.2, 0.2, 0.25)), ramp(t, T.end - 0.9, T.end - 0.3));
        pressArrow.setFromTo([P0[0], P0[1] + hover + 0.6, P0[2]], [P0[0], P0[1] + hover + 0.01, P0[2]], 1);
        pressMat.opacity = a * (pa ? 1 : 1); pressArrow.visible = a > 0.01; }

      // felt clicks: a green ring bursting out from the finger at each firing (power on)
      { let best = -1, u = 0;
        fireTimes.forEach((ft, i) => { const dt = t - ft; if (dt >= 0 && dt < 0.55 && (best < 0 || ft > fireTimes[best])) { best = i; u = dt / 0.55; } });
        const a = best >= 0 ? (1 - u) * pw : 0;
        clickRing.position.set(P0[0], P0[1] + 0.012, P0[2]); clickRing.scale.setScalar(0.12 + 0.5 * Math.pow(u, 0.6));
        clickRing2.position.set(P0[0], P0[1] + 0.012, P0[2]); clickRing2.scale.setScalar(0.08 + 0.3 * Math.pow(u, 0.6));
        clickMat.opacity = a; clickMat2.opacity = a * 0.8; clickRing.visible = clickRing2.visible = a > 0.01; }

      // "no button": a red ring with a white bar where a button would be (top set, part line)
      { const a = window01(t, cue('part:no') - 0.05, cue('part:pad') - 0.05, 0.12, 0.3) * (top ? 1 : 0);
        noBtnRing.position.set(0, YB + 0.01, 0.55); noBtnMat.opacity = a; noBtnCoreMat.opacity = a;
        placeBar(noBtnBarR, [-0.2, YB + 0.012, 0.55], [0.2, YB + 0.012, 0.55]); placeBar(noBtnBar, [-0.2, YB + 0.012, 0.55], [0.2, YB + 0.012, 0.55]);
        noBtnRing.visible = noBtnBar.visible = noBtnBarR.visible = a > 0.01;
        noBtnMat.color.copy(col(C.stop).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, cue('part:button') + 0.1, 0.4)))); }

      // sensors: a blue ring round each foot, bright with the force
      { const a = Math.max(window01(t, cue('sensors:force') - 0.1, cue('magnet.end'), 0.15, 0.3), window01(t, T.twist, cue('twist:off') + 0.3, 0.1, 0.25)) * pw;
        sensRings.forEach((r, i) => { r.position.set(sensors[i].position.x, YB + 0.01, sensors[i].position.z); r.scale.setScalar(1 + 0.35 * f); });
        const seq = sensors.map((_, i) => ramp(t, cue('sensors:four') + i * 0.1, cue('sensors:four') + i * 0.1 + 0.12));
        sensRingMat.opacity = a * (0.35 + 0.65 * Math.min(1, f / 0.6 + 0.2)) * seq[3];
        sensRings.forEach((r, i) => (r.visible = sensRingMat.opacity > 0.01 && seq[i] > 0.5)); }

      // force meter (side set: sensors, magnet, jolt lines and the twist)
      { const a = (window01(t, cue('sensors:feel') - 0.15, T.payoff, 0.2, 0.05) + window01(t, T.twist, T.loop, 0.05, 0.05)) * (top ? 0 : 1);
        placeBar(track, [MX, MY0, MZ], [MX, MY0 + MH, MZ]);
        const fv = f * pw;
        placeBar(fill, [MX, MY0, MZ], [MX, MY0 + Math.max(0.002, MH * Math.min(1, fv)), MZ]);
        placeBar(notch, [MX - 0.12, MY0 + MH * FT, MZ], [MX + 0.12, MY0 + MH * FT, MZ]);
        trackMat.opacity = 0.18 * a; fillMat.opacity = a * (fv > 0.01 ? 1 : 0); notchMat.opacity = a * (0.6 + 0.4 * pw);
        fillMat.color.copy(fv >= FT - 0.005 ? ACC.clone().multiplyScalar(2.2) : col(C.cold).multiplyScalar(2.2));
        notchMat.color.copy(ACC).multiplyScalar(2.2 * (1 + 0.6 * pulse(t, cue('magnet:enough') + 0.1, 0.4)));
        track.visible = fill.visible = notch.visible = a > 0.01; }

      // field lines across the gap while the magnet fires
      { const a = fg * (top ? 0.6 : 1);
        const xa = ARM.x1 + jx + 0.005, xc = CORE.x0 - 0.005;
        [0.17, 0.23, 0.29].forEach((y, i) => placeBar(fieldBars[i], [xa, y, ARM.z1 + 0.01], [xc, y, ARM.z1 + 0.01]));
        fieldMat.opacity = xc - xa > 0.01 ? a : 0; fieldBars.forEach((b) => (b.visible = fieldMat.opacity > 0.01)); }

      // sideways arrow: on the pad's front edge during the jolt line; beside the finger in the payoff
      { const aJ = window01(t, cue('jolt:yanks') - 0.1, cue('jolt.end') + 0.1, 0.15, 0.25);
        const aP = window01(t, cue('payoff:sideways') - 0.1, T.twist, 0.15, 0.05);
        if (aJ > 0.01) sideArrow.setFromTo([-0.55 + jx, YP + PT / 2, PD / 2 + 0.1], [0.45 + jx, YP + PT / 2, PD / 2 + 0.1], ramp(t, cue('jolt:yanks') - 0.1, cue('jolt:sideways') + 0.1, 'outCubic'));
        else sideArrow.setFromTo([P0[0] - 0.65, P0[1] + 0.05, P0[2] + 0.35], [P0[0] - 0.12, P0[1] + 0.05, P0[2] + 0.35], ramp(t, cue('payoff:sideways') - 0.1, cue('payoff:sideways') + 0.25, 'outCubic'));
        const a = Math.max(aJ, aP);
        sideMat.opacity = a; sideArrow.visible = sideArrow.visible && a > 0.01;
        const aD = window01(t, cue('payoff:down') - 0.1, T.twist, 0.15, 0.05);
        downArrow.setFromTo([P0[0] + 0.32, P0[1] + 0.6, P0[2] + 0.2], [P0[0] + 0.32, P0[1] + 0.06, P0[2] + 0.2], ramp(t, cue('payoff:down') - 0.1, cue('payoff:down') + 0.25, 'outCubic'));
        downMat.opacity = aD; downArrow.visible = downArrow.visible && aD > 0.01; }

      // twist: nothing happens — a red ring at the finger, then a red line along the dead pad
      { const a = window01(t, cue('twist:nothing') - 0.05, T.loop, 0.1, 0.05);
        deadRing.position.set(P0[0], P0[1] + 0.015, P0[2]); deadCore.position.set(P0[0], P0[1] + 0.03, P0[2]);
        deadMat.opacity = a; deadCoreMat.opacity = a; deadRing.visible = deadCore.visible = a > 0.01;
        deadMat.color.copy(col(C.stop).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, cue('twist:nothing') + 0.15, 0.4))));
        const b = window01(t, cue('twist:dead') - 0.1, T.loop, 0.12, 0.05);
        placeBar(deadLine, [-PW / 2 + 0.05, padTop + 0.01, PD / 2 + 0.02], [PW / 2 - 0.05, padTop + 0.01, PD / 2 + 0.02]);
        deadLineMat.opacity = b; deadLine.visible = b > 0.01; }
    }
    // windows when the finger is pressing (for the arrow's visibility)
    const fKeysWindows = [];
    { let on = false, a0 = 0;
      for (let i = 0; i * 0.01 <= T.end; i++) {
        const t = i * 0.01, f = forceAt(t);
        if (!on && f > 0.003) { on = true; a0 = t; } else if (on && f <= 0.003) { on = false; fKeysWindows.push([a0, t]); }
      }
      if (on) fKeysWindows.push([a0, T.end]); }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    fires.forEach(([ft, slow]) => { S(ft, 'click', slow ? -7 : -5, { pitch: slow ? 0.8 : 1.05 }); S(ft + 0.01, 'tick', -12, { pitch: 1.35 }); });
    S(cue('hook:glass') + 0.05, 'tick', -15, { pitch: 1.1 });
    S(cue('part:button') + 0.25, 'buzz', -13);
    S(cue('part:barely') + 0.1, 'tick', -14, { pitch: 0.9 });
    cutWhoosh(T.sensors);
    S(cue('sensors:force') - 0.1, 'pop', -12);
    sensors.forEach((_, i) => S(cue('sensors:four') + i * 0.1 + 0.1, 'tick', -14, { pitch: 1.0 + 0.12 * i }));
    S(cue('sensors:exactly') - 0.1, 'slide', -18, { dur: cue('sensors:press') - cue('sensors:exactly') + 0.2 });
    S(cue('magnet:press'), 'slide', -18, { dur: fires[2][0] - cue('magnet:press') - 0.05 });
    S(cue('magnet:enough') + 0.15, 'tick', -13, { pitch: 1.4 });
    S(cue('magnet:electromagnet') - 0.1, 'pop', -12);
    S(fires[2][0] + 0.02, 'thunk', -13, { pitch: 1.3 });
    cutWhoosh(T.payoff);
    S(cue('payoff.end') + 0.12, 'ding', -12, { pitch: 1.0 });
    cutWhoosh(T.twist);
    S(cue('twist:off') + 0.15, 'thunk', -10, { pitch: 0.7 });
    S(cue('twist:press') + 0.1, 'slide', -19, { dur: 0.3 });
    S(cue('twist:nothing') + 0.32, 'buzz', -12);
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
