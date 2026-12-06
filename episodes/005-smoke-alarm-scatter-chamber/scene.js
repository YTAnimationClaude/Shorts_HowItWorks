// Episode 005 — the optical smoke alarm's scatter chamber.
// Two "sets" share the stage and are joined by whip-pans:
//   alarm   — a smoke alarm on a ceiling, seen from below; its cover sliced (back half solid, front half
//             glass), the black chamber in the middle with the beam inside; sound rings when it sounds.
//   chamber — the chamber close up, face-on through its glass lid: the black maze of vanes round the rim,
//             the infrared LED firing a beam across into a light trap, the sensor off to the side behind
//             a small wall. Smoke (then steam) drifts in; particles in the beam scatter light, some of it
//             onto the sensor.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, rand, clamp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      chamber: cue('chamber') - 0.08, maze: cue('maze') - 0.08, led: cue('led') - 0.08, sensor: cue('sensor') - 0.08,
      smoke: cue('smoke') - 0.08, hits: cue('hits') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    // hook (alarm set)
    const tHookSensor = cue('hook:sensor') - 0.08;
    const tOwnLight = cue('hook:own') - 0.05;
    // chamber line: lid turns to glass on "dark", the maze lights round the rim from "walled" to "maze"
    const tDark = cue('chamber:dark') - 0.1;
    const tWalled = cue('chamber:walled') - 0.05;
    const tMazeW = cue('chamber:maze') - 0.08;
    // maze line: air winds in through the vanes; room light is stopped by them
    const tAirIn = cue('maze:smoke') - 0.1;
    const tRoomLight = cue('maze:room') - 0.1;
    // led line
    const tLed = cue('led:infrared') - 0.08;
    const tFires = cue('led:fires') - 0.05;
    const tAcross = cue('led:across') - 0.05;
    // sensor line
    const tSensor = cue('sensor:sensor') - 0.08;
    const tSide = cue('sensor:side') - 0.1;
    const tMisses = cue('sensor:misses') - 0.05;
    // smoke line
    const tDrifts = cue('smoke:drifts') - 0.1;
    const tParticle = cue('smoke:particle') - 0.05;
    const tScatter = cue('smoke:scatters') - 0.08;
    const tSideways = cue('smoke:sideways') - 0.05;
    // hits line
    const tLands = cue('hits:lands') - 0.05;
    const tHitSensor = cue('hits:sensor') - 0.05;
    // payoff: "Now the sensor sees its own light" in the chamber; "and the alarm sounds" at the alarm
    const tSees = cue('payoff:sees') - 0.05;
    const tAlarmCut = cue('payoff:and') - 0.1;
    const tSounds = cue('payoff:sounds') - 0.02;
    // twist: steam in the chamber, then the alarm again
    const tSteam = cue('twist:steam') - 0.08;
    const tSteamScat = cue('twist:scatters') - 0.05;
    const tSame = cue('twist:same') - 0.05;
    const tFoolCut = cue('twist:so') - 0.1;
    const tFool = cue('twist:fool') - 0.05;
    // loop: the air clears, the alarm goes quiet, the cover re-solidifies -> frame 0
    const tUntil = cue('loop:until') - 0.05;

    const setAt = (t) => (t < T.chamber ? 'alarm' : t < tAlarmCut ? 'chamber' : t < T.twist ? 'alarm' : t < tFoolCut ? 'chamber' : 'alarm');

    // ------------------------------------------------------------------ the story's state
    // the beam is on all the time (the alarm checks continuously); it is "fired" on the led line in the close-up
    const beamLen = (t) => (t >= T.led && t < T.sensor ? ramp(t, tFires, tAcross + 0.1, 'inOut') : 1);
    // scattered light reaching the sensor (0..1): from "lands" (smoke) and again for the steam
    const reach = (t) => (t < T.loop ? Math.max(t < T.twist ? ramp(t, tLands, tLands + 0.5) : 0, ramp(t, tSteamScat + 0.25, tSame)) : 0);
    // the alarm sounding (0..1)
    const sounding = (t) => (t < T.twist ? ramp(t, tSounds - 0.05, tSounds + 0.1, 'linear') * (t >= tAlarmCut ? 1 : 0)
      : t < T.loop ? ramp(t, tFool, tFool + 0.15, 'linear') : 1 - ramp(t, T.loop, tUntil + 0.2, 'linear'));

    // ------------------------------------------------------------------ the chamber, in its own units
    // Lies in the XY plane, facing +z (its glass lid at z = +LID_Z, its black floor at z = -FLOOR_Z).
    const R_IN = 0.93, R_OUT = 1.28, DEPTH = 0.56, LID_Z = 0.3, FLOOR_Z = 0.31;
    const LED_X = -0.62;                         // the LED's tip; the beam runs along y = 0 to the trap
    const TRAP_X = 0.8;
    const S = V3(0.42, -0.74, 0);                // the sensor's face, off to the side of the beam
    const AIM = V3(0.02, 0.0, 0);                // where the sensor looks: the middle of the beam
    const sDir = AIM.clone().sub(S).normalize();
    const BLACK = '#1b1f27';

    function buildChamber(parent, { vaneMat, darkMat, lidMat, lidSolidMat, ledMat, sensMat, coneMat, simple = false }) {
      const g = new THREE.Group(); parent.add(g);
      // floor
      const floor = P.mesh(new THREE.CylinderGeometry(R_OUT + 0.02, R_OUT + 0.02, 0.06, 96), darkMat);
      floor.rotation.x = Math.PI / 2; floor.position.z = -FLOOR_Z; g.add(floor);
      // the maze: 16 chevron vanes round the rim, overlapping so no straight line gets through
      const vanes = [];
      const N = 16;
      for (let k = 0; k < N; k++) {
        const a = (k / N) * Math.PI * 2 + 0.1;
        const v = new THREE.Group(); v.position.set(Math.cos(a) * 1.1, Math.sin(a) * 1.1, -FLOOR_Z + DEPTH / 2); v.rotation.z = a; g.add(v);
        const p1 = P.box(0.06, 0.5, DEPTH, vaneMat, 0.012); p1.rotation.z = 0.85; v.add(p1);                      // tilted plate
        const p2 = P.box(0.05, 0.2, DEPTH, vaneMat, 0.012); p2.position.set(-0.17, -0.2, 0); p2.rotation.z = -0.7; v.add(p2); // inner hook
        vanes.push({ v, a });
      }
      // the LED in its black shroud (pointing along +x)
      for (const sy of [1, -1]) { const pl = P.box(0.36, 0.04, DEPTH * 0.8, darkMat, 0.01); pl.position.set(LED_X - 0.14, sy * 0.16, -FLOOR_Z + DEPTH * 0.4); g.add(pl); }
      { const bk = P.box(0.04, 0.36, DEPTH * 0.8, darkMat, 0.01); bk.position.set(LED_X - 0.32, 0, -FLOOR_Z + DEPTH * 0.4); g.add(bk); }
      const led = new THREE.Group(); led.position.set(LED_X - 0.1, 0, -0.02); g.add(led);
      { const b = P.mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.16, 32), ledMat); b.rotation.z = Math.PI / 2; led.add(b);
        const d = P.mesh(new THREE.SphereGeometry(0.09, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), ledMat); d.rotation.z = -Math.PI / 2; d.position.x = 0.08; led.add(d); }
      // the light trap: a black V that swallows the beam
      for (const s of [1, -1]) {
        const p = P.box(0.05, 0.3, DEPTH * 0.9, darkMat, 0.012); p.position.set(TRAP_X + 0.07, s * 0.1, -FLOOR_Z + DEPTH * 0.45); p.rotation.z = s * 0.75; g.add(p);
      }
      // the sensor (photodiode) in its shroud, looking at the middle of the beam
      const sens = new THREE.Group(); sens.position.copy(S); sens.position.z = -0.02;
      sens.quaternion.setFromUnitVectors(V3(0, 1, 0), sDir); g.add(sens);
      for (const sx of [1, -1]) { const pl = P.box(0.04, 0.34, DEPTH * 0.8, darkMat, 0.01); pl.position.set(sx * 0.17, -0.13, -FLOOR_Z + DEPTH * 0.4 + 0.02); sens.add(pl); }
      { const bk = P.box(0.38, 0.04, DEPTH * 0.8, darkMat, 0.01); bk.position.set(0, -0.3, -FLOOR_Z + DEPTH * 0.4 + 0.02); sens.add(bk);
        const face = P.box(0.26, 0.14, DEPTH * 0.6, sensMat, 0.02); face.position.set(0, -0.08, -FLOOR_Z + DEPTH * 0.4 + 0.02); sens.add(face); }
      // the small wall that shades the sensor from the LED
      const wallC = V3(-0.12, -0.32, 0);
      const wall = P.box(0.05, 0.34, DEPTH * 0.9, darkMat, 0.012); wall.position.set(wallC.x, wallC.y, -FLOOR_Z + DEPTH * 0.45); wall.rotation.z = -0.64; g.add(wall);
      // the sensor's field of view (annotation)
      let cone = null;
      if (coneMat) {
        const L = S.distanceTo(AIM) + 0.1;
        cone = new THREE.Mesh(new THREE.ConeGeometry(0.24, L, 40, 1, true), coneMat);
        cone.position.copy(S.clone().add(sDir.clone().multiplyScalar(L / 2))); cone.position.z = 0;
        cone.quaternion.setFromUnitVectors(V3(0, -1, 0), sDir); cone.renderOrder = 6; g.add(cone);
      }
      // the lid: dark plastic that dissolves to glass
      let lidSolid = null;
      const lid = P.mesh(new THREE.CylinderGeometry(R_OUT + 0.02, R_OUT + 0.02, 0.04, 96), lidMat, { cast: false });
      lid.rotation.x = Math.PI / 2; lid.position.z = LID_Z; lid.renderOrder = 5; g.add(lid);
      if (lidSolidMat) {
        lidSolid = P.mesh(new THREE.CylinderGeometry(R_OUT + 0.02, R_OUT + 0.02, 0.04, 96), lidSolidMat, { cast: false });
        lidSolid.rotation.x = Math.PI / 2; lidSolid.position.z = LID_Z + 0.005; g.add(lidSolid);
      }
      return { g, vanes, led, sens, cone, lid, lidSolid };
    }

    // the beam (annotation: unlit, blooms)
    function buildBeam(parent, scale = 1) {
      const core = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 16), mat.glow()); core.renderOrder = 10;
      const halo = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 1, 24), mat.glow()); halo.renderOrder = 9;
      core.rotation.z = halo.rotation.z = -Math.PI / 2;
      parent.add(core, halo);
      const set = (len, a) => {
        const x0 = LED_X, x1 = lerp(LED_X, TRAP_X, len);
        for (const [m, k] of [[core, 1], [halo, 0.28]]) {
          m.scale.y = Math.max(1e-4, x1 - x0); m.position.set((x0 + x1) / 2, 0, 0);
          m.material.color.copy(col(C.hot)).multiplyScalar(2.1); m.material.opacity = a * k; m.visible = a > 0.01 && len > 0.01;
        }
      };
      return { set };
    }

    // ------------------------------------------------------------------ particles (smoke, then steam)
    // Each particle drifts down through the maze and across the beam; particle i crosses the beam at c_i.
    // Position is a pure function of t. In the beam it lights up and scatters light.
    const VY = 0.6;
    const BEAM_HALF = 0.1;
    function particleRun(c0, n, dt, seed) {
      return Array.from({ length: n }, (_, i) => ({
        c: c0 + i * dt + 0.05 * rand(seed + i * 3),
        x: lerp(-0.42, 0.62, rand(seed + i * 7 + 1)),
        z: lerp(-0.18, 0.18, rand(seed + i * 5 + 2)),
        w: rand(seed + i * 11 + 3) * 6.28,
        s: 0.8 + 0.4 * rand(seed + i * 13 + 4),
      }));
    }
    const pPos = (p, t, out) => {
      const y = -VY * (t - p.c);
      const x = p.x + 0.08 * Math.sin(1.3 * t + p.w) + 0.18 * Math.max(0, Math.abs(y) - 0.9) * Math.sin(p.w * 2);
      return out.set(x, y, p.z);
    };
    const smokeRun = particleRun(tParticle + 0.05, 30, 0.21, 11);
    const steamRun = particleRun(tSteamScat - 0.55, 22, 0.2, 77);
    const runAt = (t) => (t < T.twist ? smokeRun : steamRun);
    const runOn = (t) => (t < T.twist ? (t >= T.smoke ? 1 : 0) : (t < tFoolCut ? 1 : 0));
    const inBeam = (q) => (q.x > LED_X + 0.04 && q.x < TRAP_X - 0.02 ? clamp(1 - Math.abs(q.y) / BEAM_HALF) : 0);

    // ================================================================== CHAMBER SET
    const ch = new THREE.Group(); scene.add(ch);
    const vaneMat = mat.signal(BLACK, 0); vaneMat.roughness = 0.7; vaneMat.emissive = col(C.accent);
    const darkMat = mat.plastic(BLACK, 0.7);
    const lidGlass = mat.ghost(C.ghost, 0.03, 0.35);
    const lidSolidMat = mat.plastic('#262b35', 0.6, { transparent: true });
    const ledMat = mat.signal(C.hot, 0.2);
    const sensMat = mat.signal(C.cold, 0.15);
    const coneMat = mat.ghost(C.cold, 0.0, 0.0);
    const B = buildChamber(ch, { vaneMat, darkMat, lidMat: lidGlass, lidSolidMat, ledMat, sensMat, coneMat });
    const beamB = buildBeam(ch);
    // sensor ring (look here) and the particles' scattered rays
    const ringMat = mat.glow();
    const sRing = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.025, 10, 64), ringMat); sRing.position.set(S.x, S.y, 0.05); sRing.renderOrder = 12; ch.add(sRing);
    const NP = 32;
    const partMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const parts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 14, 10), partMat, NP); parts.frustumCulled = false; parts.renderOrder = 8; ch.add(parts);
    parts.setColorAt(0, col('#ffffff'));
    const NR = NP * 7;
    const rayMat = new THREE.MeshBasicMaterial({ color: col(C.hot).multiplyScalar(1.9), toneMapped: false, transparent: true, depthTest: false });
    const rays = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8), rayMat, NR); rays.frustumCulled = false; rays.renderOrder = 11; ch.add(rays);
    // air winding in through the maze (maze line) and room light stopped by the vanes
    const airFlows = [0.55, 1.35, 2.2].map((a0, i) => {
      const pts = [];
      for (let k = 0; k <= 8; k++) { const r = lerp(1.75, 0.55, k / 8); const a = a0 + 0.35 * Math.sin(k * 1.4) + (k / 8) * 0.5; pts.push(V3(Math.cos(a) * r, Math.sin(a) * r, 0.05)); }
      const f = P.flow(new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5), { count: 12, size: 0.035, color: C.air, intensity: 1.8 });
      f.renderOrder = 9; f.material.transparent = true; ch.add(f); return f;
    });
    const roomRayMat = mat.emissive('#fff3c4', 1.7); roomRayMat.transparent = true; roomRayMat.depthTest = false;
    const roomRays = [[2.5, 0.9], [-0.55, -1.0], [0.45, 0.6], [3.75, -0.4]].map(([a, off]) => {
      const a0 = a, dir = V3(-Math.cos(a0), -Math.sin(a0), 0);
      const start = V3(Math.cos(a0) * 1.85, Math.sin(a0) * 1.85, 0.1).add(V3(-dir.y, dir.x, 0).multiplyScalar(off * 0.15));
      const ar = P.arrow(roomRayMat, { shaft: 0.02, head: 0.06, headLength: 0.12 }); ar.renderOrder = 12; ch.add(ar);
      const stopMat = mat.glow(); const stop = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.06, 0.02), stopMat); stop.renderOrder = 13; ch.add(stop);
      const core = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.02, 0.02), mat.glow()); core.renderOrder = 14; ch.add(core);
      return { ar, start, end: start.clone().add(dir.clone().multiplyScalar(0.6)), dir, stop, core };
    });

    // ================================================================== ALARM SET
    const al = new THREE.Group(); scene.add(al);
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const CEIL_Y = 0.46;
    const WHITE = '#dde2ea';
    const AM = {
      cover: withClip(mat.plastic(WHITE, 0.5), clipBack), coverCut: mat.cut('#f1f3f7'),
      coverFront: withClip(mat.plastic(WHITE, 0.5, { transparent: true }), clipFront),
      coverGlass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      ceiling: mat.plastic('#596172', 0.85),
      base: mat.plastic('#c9cfd8', 0.55),
      pcb: mat.plastic('#2f3744', 0.6),
      horn: mat.brass(), hornCut: mat.cut('#e2bd6b'),
      battery: mat.plastic('#3b4250', 0.5),
    };
    AM.cover.side = THREE.DoubleSide; AM.coverFront.side = THREE.DoubleSide;
    { const c = P.box(7.5, 0.26, 4.0, AM.ceiling, 0.04); c.position.set(0, CEIL_Y + 0.13, -0.6); c.castShadow = false; al.add(c); }
    { const b = P.mesh(new THREE.CylinderGeometry(1.5, 1.5, 0.08, 96), AM.base); b.position.y = CEIL_Y - 0.04; al.add(b); }
    // the cover, sliced: back half solid with cut faces, front half skin (fades) + glass
    const COVER = [[1.41, 0.42], [1.46, 0.42], [1.46, 0.12], [1.39, -0.04], [1.22, -0.16], [0.92, -0.24], [0.5, -0.28], [0.001, -0.29],
      [0.001, -0.25], [0.5, -0.24], [0.9, -0.2], [1.18, -0.12], [1.35, -0.01], [1.41, 0.12]];
    const closed = (pts) => [...pts, pts[0]];
    const lathe = (pts, m, phiStart = 0, phiLength = Math.PI * 2, seg = 96) => P.mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phiStart, phiLength), m);
    al.add(P.latheCut(COVER, mat.plastic(WHITE, 0.5), AM.coverCut, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 96 }));
    const coverFront = lathe(closed(COVER), AM.coverFront, -Math.PI / 2, Math.PI); al.add(coverFront);
    { const gl = lathe(closed(COVER), AM.coverGlass, -Math.PI / 2, Math.PI); gl.castShadow = false; al.add(gl); }
    // vent slots round the cover's side (dark gaps the smoke comes in through), back half only
    for (let k = 0; k < 14; k++) {
      const a = Math.PI / 2 + ((k + 0.5) / 14) * Math.PI;
      const s = P.box(0.06, 0.16, 0.2, darkMat, 0.02); s.position.set(Math.sin(a) * 1.44, 0.06, Math.cos(a) * 1.44); s.rotation.y = a; al.add(s);
    }
    // inside: circuit board, the horn, the battery, and the chamber (the chamber's own model, turned to face down)
    { const p = P.mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.04, 80), AM.pcb); p.position.y = 0.33; al.add(p); }
    const horn = P.mesh(new THREE.CylinderGeometry(0.3, 0.3, 0.06, 48), AM.horn); horn.position.set(-0.86, 0.26, -0.2); al.add(horn);
    { const b = P.box(0.42, 0.18, 0.3, AM.battery, 0.04); b.position.set(0.86, 0.22, -0.3); al.add(b); }
    const CS = 0.36;
    const chA = new THREE.Group(); chA.position.set(0, 0.17, 0.05); chA.rotation.x = Math.PI / 2; chA.scale.setScalar(CS); al.add(chA);
    const ledMatA = mat.signal(C.hot, 0.3), sensMatA = mat.signal(C.cold, 0.15);
    const lidA = mat.ghost(C.ghost, 0.02, 0.3);
    const A = buildChamber(chA, { vaneMat: darkMat, darkMat, lidMat: lidA, ledMat: ledMatA, sensMat: sensMatA });
    const beamA = buildBeam(chA);
    const ringMatA = mat.glow();
    const sRingA = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 10, 48), ringMatA); sRingA.position.set(S.x, S.y, -0.2); sRingA.renderOrder = 12; chA.add(sRingA);
    // sound rings spreading down from the horn
    const NSR = 4;
    const soundRings = Array.from({ length: NSR }, () => {
      const m = mat.glow();
      const r = new THREE.Mesh(new THREE.TorusGeometry(1, 0.025, 8, 96), m); r.rotation.x = Math.PI / 2; r.renderOrder = 12; al.add(r);
      return { r, m };
    });
    // smoke / steam puffs rising from the room into the alarm
    const puffMat = mat.ghost('#8f98a8', 0.3, -0.3); puffMat.uniforms.uPower.value = 0.8;
    const NPUFF = 26;
    const puffs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.17, 16, 10), puffMat, NPUFF); puffs.frustumCulled = false; puffs.renderOrder = 7; al.add(puffs);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHAT'S IN THE "], ['BLACK ', ['BOX?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:that') + 0.25, size: 108, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 108 });
    overlay.label({ text: 'Maze', anchor: () => V3(Math.cos(2.45) * 1.15, Math.sin(2.45) * 1.15, 0.3), at: [250, 420], from: tMazeW, to: T.led - 0.15 });
    overlay.label({ text: 'Infrared LED', color: C.hot, anchor: () => V3(LED_X - 0.2, -0.12, 0.1), at: [330, 1170], from: tLed, to: T.sensor - 0.15 });
    overlay.label({ text: 'Sensor', color: C.cold, anchor: () => V3(S.x + 0.08, S.y - 0.1, 0.1), at: [760, 1170], from: tSensor, to: T.smoke - 0.15 });
    overlay.label({ text: 'Steam', anchor: () => V3(0.35, 0.55, 0.1), at: [770, 420], from: tSteam + 0.1, to: tFoolCut - 0.15 });

    // ------------------------------------------------------------------ camera
    const AL0 = { center: [0, 0.02, 0], width: 3.9, az: -14, el: -24 };
    const shots = [
      [0, AL0],
      [tHookSensor, { center: [0.05, 0.05, 0], width: 3.3, az: -6, el: -30 }, 'inOut'],
      [T.chamber - 0.2, { center: [0.0, 0.06, 0], width: 3.0, az: -2, el: -34 }, 'inOut'],
      ...whipOut(T.chamber, { center: [0.0, 0.06, 0], width: 2.95, az: 0, el: -35 }, 40),
      ...whipIn(T.chamber, { center: [0, 0, 0], width: 3.6, az: -20, el: 16 }, -45),
      [tDark + 0.4, { center: [0, 0, 0], width: 3.25, az: -10, el: 12 }, 'inOut'],
      [tMazeW, { center: [0, 0.02, 0], width: 3.2, az: -4, el: 10 }, 'linear'],
      [T.maze + 0.5, { center: [0.0, 0.0, 0], width: 4.0, az: 6, el: 12 }, 'inOut'],
      [T.led - 0.1, { center: [0.0, 0.0, 0], width: 4.05, az: 8, el: 13 }, 'linear'],
      [tFires + 0.2, { center: [-0.1, 0.0, 0], width: 2.75, az: -4, el: 16 }, 'inOut'],
      [T.sensor - 0.1, { center: [0.0, -0.05, 0], width: 2.8, az: -7, el: 17 }, 'linear'],
      [tSide + 0.2, { center: [0.12, -0.2, 0], width: 2.6, az: 4, el: 20 }, 'inOut'],
      [T.smoke - 0.1, { center: [0.1, -0.15, 0], width: 2.7, az: 6, el: 19 }, 'linear'],
      [tParticle + 0.3, { center: [0.05, 0.05, 0], width: 3.0, az: -3, el: 12 }, 'inOut'],
      [tSideways + 0.3, { center: [0.15, -0.1, 0], width: 2.55, az: 3, el: 14 }, 'inOut'],
      [tLands + 0.3, { center: [0.22, -0.3, 0], width: 2.4, az: 8, el: 18 }, 'inOut'],
      [tSees + 0.3, { center: [0.2, -0.3, 0], width: 2.2, az: 10, el: 18 }, 'inOut'],
      ...whipOut(tAlarmCut, { center: [0.2, -0.3, 0], width: 2.2, az: 11, el: 18 }, -40),
      ...whipIn(tAlarmCut, { center: [0, -0.35, 0], width: 3.9, az: 16, el: -20 }, 45),
      [T.twist - 0.2, { center: [0, -0.3, 0], width: 3.7, az: 8, el: -20 }, 'inOut'],
      ...whipOut(T.twist, { center: [0, -0.3, 0], width: 3.7, az: 8, el: -20 }, -40),
      ...whipIn(T.twist, { center: [0.05, 0.05, 0], width: 3.0, az: 14, el: 14 }, 45),
      [tSame, { center: [0.18, -0.2, 0], width: 2.6, az: 6, el: 17 }, 'inOut'],
      ...whipOut(tFoolCut, { center: [0.18, -0.2, 0], width: 2.6, az: 5, el: 17 }, 40),
      ...whipIn(tFoolCut, { center: [0, -0.4, 0], width: 4.0, az: -22, el: -18 }, -45),
      [T.loop, { center: [0, -0.25, 0], width: 3.9, az: -18, el: -21 }, 'inOut'],
      [T.end, AL0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const YELLOW = col(C.accent).multiplyScalar(2.0), BLUE = col(C.cold).multiplyScalar(2.0);
    const GREY = col('#8e97a6'), STEAMC = col('#e4ecf6'), HOTC = col(C.hot).multiplyScalar(2.4);
    const dmy = new THREE.Object3D(), q = new THREE.Vector3(), tmp = new THREE.Color();
    const UP = V3(0, 1, 0);
    const placeRay = (i, a, b, r) => {
      const d = b.clone().sub(a); const L = d.length();
      dmy.position.copy(a).addScaledVector(d, 0.5);
      dmy.quaternion.setFromUnitVectors(UP, L > 1e-6 ? d.normalize() : UP);
      dmy.scale.set(r, Math.max(1e-4, L), r); dmy.updateMatrix(); rays.setMatrixAt(i, dmy.matrix);
    };
    const hideRay = (i) => { dmy.scale.set(1e-4, 1e-4, 1e-4); dmy.updateMatrix(); rays.setMatrixAt(i, dmy.matrix); };

    function update(t) {
      const set = setAt(t);
      ch.visible = set === 'chamber'; al.visible = set === 'alarm';
      stage.floor.position.y = set === 'alarm' ? -2.6 : -1.9;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSounds, 0.035, 0.38) + shake(t, tFool + 0.05, 0.03, 0.35);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, set === 'alarm' ? [3.4, -2.5, 7] : [3.4, 7.5, 7]);

      const snd = sounding(t);
      if (set === 'chamber') {
        // lid: dark plastic on arrival, dissolves to glass on "dark"
        const lidO = t < T.twist ? 0.96 * (1 - ramp(t, tDark, tDark + 0.6, 'inOut')) : 0;
        setOpacity(lidSolidMat, lidO); B.lidSolid.visible = lidO > 0.004;
        // the maze lights round the rim, then pulses on the label
        B.vanes.forEach(({ a }, k) => { /* per-vane sweep handled through one material: see below */ });
        vaneMat.emissiveIntensity = 0.55 * ramp(t, tWalled, tWalled + 0.5) * (1 - ramp(t, tMazeW + 0.5, T.maze + 0.6)) + 0.6 * pulse(t, tMazeW + 0.2, 0.5) + 0.35 * pulse(t, tRoomLight + 0.5, 0.4);
        // LED and beam
        const ledOn = t < T.led || t >= T.sensor ? 1 : ramp(t, tLed, tLed + 0.3);
        ledMat.emissiveIntensity = 0.25 + 0.75 * ledOn + 0.9 * pulse(t, tLed + 0.25, 0.5);
        const bOn = (t < T.led || t >= T.sensor) ? 1 : (t < tFires ? 0 : 1);
        beamB.set(beamLen(t), (0.75 + 0.25 * pulse(t, tMisses + 0.1, 0.5)) * bOn * (t < T.led && t < tDark ? 0.0 + ramp(t, T.chamber, T.chamber + 0.01) : 1));
        // sensor: lit by scattered light; ring yellow on "sees its own light"
        const rc = reach(t);
        sensMat.emissiveIntensity = 0.15 + 0.7 * pulse(t, tSensor + 0.25, 0.5) + 1.6 * rc + 0.5 * pulse(t, tHitSensor + 0.2, 0.4);
        sensMat.emissive.copy(col(C.cold));
        const ringY = pulse(t, tSees + 0.15, 0.55);
        ringMat.color.copy(ringY > 0.02 ? YELLOW : BLUE); ringMat.opacity = Math.max(ringY, 0.0); sRing.visible = ringY > 0.02;
        // the sensor's field of view: shown from "sits off to the side" to the end of the line, faint after
        const coneA = t < T.smoke ? window01(t, tSide, T.smoke - 0.1, 0.3, 0.3) : 0;
        coneMat.uniforms.uOpacity.value = 0.05 * coneA; coneMat.uniforms.uRim.value = 0.35 * coneA; B.cone.visible = coneA > 0.01;
        // maze line: air winds in, room light is stopped by the vanes
        const airA = t >= T.maze && t < T.led ? window01(t, tAirIn, T.led - 0.05, 0.3, 0.25) : 0;
        airFlows.forEach((f, i) => { f.update(t, { speed: 0.45, amount: airA, phase: i * 0.27 }); f.material.opacity = airA; f.visible = f.visible && airA > 0.01; });
        roomRays.forEach(({ ar, start, end, dir, stop, core }, i) => {
          const t0 = tRoomLight + i * 0.12;
          const on = t >= T.maze && t < T.led;
          const u = on ? ramp(t, t0, t0 + 0.3, 'outCubic') : 0;
          const fade = on ? 1 - ramp(t, T.led - 0.4, T.led - 0.1) : 0;
          ar.setFromTo(start, end, u); ar.visible = ar.visible && fade > 0.01;
          const hit = on && t > t0 + 0.28 ? fade : 0;
          const pos = end.clone().addScaledVector(dir, 0.05);
          for (const [m, c, z] of [[stop, col(C.stop).multiplyScalar(1.8), 0.11], [core, col('#ffffff').multiplyScalar(1.2), 0.12]]) {
            m.position.set(pos.x, pos.y, z); m.rotation.z = Math.atan2(dir.y, dir.x) + Math.PI / 2;
            m.material.color.copy(c); m.material.opacity = hit; m.visible = hit > 0.01;
          }
        });
        roomRayMat.opacity = 1;
        // particles and their scattered light
        const run = runAt(t), on = runOn(t);
        const scatA = t < T.twist ? ramp(t, tScatter, tScatter + 0.3) : 1;
        const isSteam = t >= T.twist;
        let ri = 0;
        for (let i = 0; i < NP; i++) {
          const p = run[i];
          if (!p || !on) { dmy.scale.setScalar(1e-4); dmy.position.set(0, 0, 0); dmy.updateMatrix(); parts.setMatrixAt(i, dmy.matrix); for (let k = 0; k < 7; k++) hideRay(ri++); continue; }
          pPos(p, t, q);
          const r = Math.hypot(q.x, q.y);
          const vis = clamp((1.5 - r) / 0.3);
          const g = inBeam(q) * vis;
          dmy.position.copy(q); dmy.scale.setScalar(Math.max(1e-4, vis * p.s * (1 + 0.4 * g) * (isSteam ? 0.85 : 1))); dmy.updateMatrix(); parts.setMatrixAt(i, dmy.matrix);
          tmp.copy(isSteam ? STEAMC : GREY).lerp(HOTC, g); parts.setColorAt(i, tmp);
          // six short rays out in every direction ("scatters a little light sideways")
          for (let k = 0; k < 6; k++) {
            const a = (k / 6) * Math.PI * 2 + p.w;
            const L = (0.1 + 0.16 * g) * scatA * g;
            if (L > 0.01) placeRay(ri, q.clone().add(V3(Math.cos(a), Math.sin(a), 0).multiplyScalar(0.05)), q.clone().add(V3(Math.cos(a), Math.sin(a), 0).multiplyScalar(0.05 + L)), 0.008); else hideRay(ri);
            ri++;
          }
          // and the ray that lands on the sensor
          const rr = reach(t) * g;
          if (rr > 0.02) { const to = q.clone().lerp(S, Math.min(1, rr * 1.15)); placeRay(ri, q, to, 0.012 + 0.006 * rr); } else hideRay(ri);
          ri++;
        }
        parts.instanceMatrix.needsUpdate = true; if (parts.instanceColor) parts.instanceColor.needsUpdate = true;
        rays.instanceMatrix.needsUpdate = true;
        rayMat.opacity = 0.95;
      } else {
        // ALARM: the glass move on the cover
        const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
        setOpacity(AM.coverFront, solid); AM.coverFront.depthWrite = false; coverFront.visible = solid > 0.004;
        beamA.set(1, 0.85 + 0.3 * pulse(t, tOwnLight + 0.1, 0.6));
        ledMatA.emissiveIntensity = 0.9 + 0.6 * pulse(t, tOwnLight + 0.1, 0.6);
        const lit = (t >= tAlarmCut && t < T.loop) ? Math.max(t < T.twist ? 1 : 0, t >= tFoolCut ? 1 : 0) : 0;
        sensMatA.emissiveIntensity = 0.15 + 0.9 * pulse(t, tHookSensor + 0.25, 0.55) + 1.4 * lit * (1 - ramp(t, T.loop, tUntil + 0.2));
        const ry = pulse(t, tHookSensor + 0.25, 0.55);
        ringMatA.color.copy(BLUE); ringMatA.opacity = ry; sRingA.visible = ry > 0.02;
        // the horn buzzes; sound rings spread down into the room
        horn.scale.y = 1 + 0.8 * snd * Math.abs(Math.sin(t * 70));
        const PER = 0.42;
        soundRings.forEach(({ r, m }, k) => {
          const ph = (((t - tSounds) / PER - k / NSR) % 1 + 1) % 1;
          const u = (((t - tSounds) / (PER * NSR) + k / NSR) % 1 + 1) % 1;
          r.position.set(0, -0.32 - 1.3 * u, 0); r.scale.setScalar(0.7 + 1.9 * u);
          m.color.copy(YELLOW); m.opacity = snd * (1 - u) * 0.9; r.visible = snd > 0.01 && u < 0.98;
          void ph;
        });
        // smoke (payoff) or steam (twist, loop) rising from below into the alarm
        const puffA = t < T.chamber ? 0 : t < T.twist ? ramp(t, tAlarmCut - 0.3, tAlarmCut + 0.2) : 1 - ramp(t, T.loop, tUntil + 0.6);
        const steam = t >= T.twist;
        puffMat.uniforms.uColor.value.copy(steam ? col('#dfe7f1') : col('#8f98a8'));
        puffMat.uniforms.uOpacity.value = (steam ? 0.22 : 0.3) * puffA; puffMat.uniforms.uRim.value = -0.3 * puffA;
        for (let k = 0; k < NPUFF; k++) {
          const u = (((t * 0.11 + k / NPUFF + rand(k * 3 + 5) * 0.3) % 1) + 1) % 1;
          const ang = rand(k * 7 + 9) * 6.28 + t * 0.15;
          const rad = 0.3 + 1.6 * rand(k * 5 + 2) + 0.5 * u;
          dmy.position.set(Math.cos(ang) * rad, -2.1 + 2.0 * u, Math.sin(ang) * rad * 0.6 - 0.1);
          const sc = (0.8 + 0.8 * rand(k * 13 + 1)) * (0.6 + 0.6 * u) * Math.min(1, u / 0.15) * Math.min(1, (1 - u) / 0.2) * (puffA > 0.01 ? 1 : 0);
          dmy.scale.set(Math.max(1e-4, sc * 1.4), Math.max(1e-4, sc), Math.max(1e-4, sc)); dmy.updateMatrix(); puffs.setMatrixAt(k, dmy.matrix);
        }
        puffs.instanceMatrix.needsUpdate = true; puffs.visible = puffA > 0.01;
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tHookSensor + 0.2, 'pop', -12, { pitch: 1.1 });
    SND(tOwnLight + 0.1, 'tick', -13, { pitch: 1.3 });
    cutWhoosh(T.chamber);
    SND(tDark, 'shimmer', -15);
    for (let i = 0; i < 6; i++) SND(lerp(tWalled, tMazeW - 0.1, i / 5), 'tick', -15 + i * 0.4, { pitch: 0.9 + i * 0.1, pan: Math.cos(i * 1.1) * 0.5 });
    SND(tMazeW + 0.1, 'pop', -12);
    SND(tAirIn + 0.05, 'whoosh', -17, { dur: 1.1 });
    [0, 1, 2, 3].forEach((i) => SND(tRoomLight + i * 0.12 + 0.3, 'thunk', -16, { pitch: 1.5 + i * 0.1, pan: [-0.5, -0.2, 0.4, 0.6][i] }));
    SND(tLed + 0.2, 'pop', -12, { pitch: 1.05 });
    SND(tFires, 'whoosh', -13, { dur: 0.5 });
    SND(tAcross + 0.12, 'click', -12, { pitch: 0.8 });
    SND(tSensor + 0.2, 'pop', -12, { pitch: 0.9 });
    SND(tSide + 0.1, 'slide', -16, { dur: 0.4 });
    SND(tMisses + 0.15, 'click', -14, { pitch: 0.7 });
    SND(tDrifts, 'whoosh', -17, { dur: 1.6 });
    // a soft tick each time a smoke particle crosses the beam once scattering is shown
    smokeRun.forEach((p, i) => { if (p.c > tScatter && p.c < tAlarmCut - 0.1 && i % 2 === 0) SND(p.c, 'tick', -17, { pitch: 1.4 + 0.05 * (i % 5), pan: (p.x - 0.1) * 0.6 }); });
    SND(tLands + 0.3, 'shimmer', -16);
    SND(tHitSensor + 0.18, 'ding', -12, { pitch: 1.3 });
    SND(tSees + 0.15, 'ding', -12, { pitch: 1.6 });
    cutWhoosh(tAlarmCut);
    for (let b = tSounds + 0.02; b < T.twist - 0.3; b += 0.42 * 2) SND(b, 'buzz', -12, { pitch: 2.6 });
    cutWhoosh(T.twist);
    SND(tSteam, 'whoosh', -16, { dur: 1.0 });
    steamRun.forEach((p, i) => { if (p.c > tSteamScat && p.c < tFoolCut - 0.1 && i % 2 === 0) SND(p.c, 'tick', -17, { pitch: 1.5 + 0.05 * (i % 5), pan: (p.x - 0.1) * 0.6 }); });
    SND(tSame + 0.1, 'ding', -13, { pitch: 1.3 });
    cutWhoosh(tFoolCut);
    for (let b = tFool + 0.02; b < T.loop - 0.2; b += 0.42 * 2) SND(b, 'buzz', -13, { pitch: 2.6 });
    SND(tUntil + 0.15, 'clunk', -15, { pitch: 1.2 });

    return { update, sounds };
  },
};
