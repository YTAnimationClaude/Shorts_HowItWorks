// Episode 026 — noise-cancelling earbuds make silence by playing more sound.
// One earbud in an ear canal, the sound drawn as glowing pressure lines, three "sets" joined by whip-pans:
//   A "earbud" — the earbud from the front-left, its shell turning to glass; the bus's hum (white) arrives from the
//                left, leaks into the ear canal and shakes the eardrum; the microphone hears it (hook, leak, mic, loop)
//   B "waves"  — side-on close-up of the canal: the hum as a wave with the air bunching and spreading under it; the chip
//                makes a copy and flips it; the speaker plays the flipped wave (orange); the two cancel (wave .. payoff)
//   C "voice"  — from the front-right: the hum stays cancelled (flat green line), but a sudden voice (yellow) slips
//                through and shakes the eardrum (twist)
// One state drives everything: the hum h(x, t) = sin(2π(f t − x / λ)) travelling to the right. The air dots, the
// eardrum and the speaker are moved by the same numbers the lines are drawn from: the air in the canal moves with the
// hum plus the anti-wave (wherever the anti-wave has arrived), so once both are there the air and the eardrum stand
// still. Everything is a pure function of time; cues come from timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const TAU = Math.PI * 2;

    // ------------------------------------------------------------------ numbers
    const F = Math.max(1, Math.round(2.0 * duration)) / duration; // hum frequency (slowed down), a whole number of cycles per loop
    const V = 2.8;                 // how fast the waves travel (drawn, slowed down)
    const LAM = V / F;             // wavelength
    const XO0 = -2.95, XO1 = -0.66; // the outside line: from the left edge to the microphone
    const XC0 = 0.8, XED = 2.45;   // the ear canal: from the ear tip to the eardrum
    const XC1 = XED - 0.05;
    const AO = 0.26, AI = 0.2;     // drawn amplitudes outside and in the canal (the tip blocks a little)
    const hum = (x, t) => Math.sin(TAU * (F * t - x / LAM));

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      leak: cue('leak') - 0.08, mic: cue('mic') - 0.08, wave: cue('wave') - 0.08, flip: cue('flip') - 0.08,
      speaker: cue('speaker') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.08, end: duration,
    };
    const setAt = (t) => (t < T.wave || t >= T.loop ? 'A' : t < T.twist ? 'B' : 'C');

    // is the noise cancelling switched on? on in the hook and the loop, off from "leaks" until the speaker plays
    const tOff0 = cue('leak:still') - 0.05, tOff1 = cue('leak:leaks') + 0.1;
    const tEmit = cue('speaker:plays') + 0.05;                 // the speaker starts the flipped wave
    const front = (x, t) => {                                   // 1 where the flipped wave has arrived
      if (t < tEmit || t >= T.loop) return 1;                   // hook and loop: already there (switched off by onAmt in between)
      return clamp((XC0 + V * (t - tEmit) - x) / 0.08 + 0.5);
    };
    const onAmt = (t) => (t < tEmit ? 1 - ramp(t, tOff0, tOff1, 'inOut') : 1);
    // the canal shows one flat green line (the sum) in the hook and from "cancel" on; on "playing more noise" it splits
    // into its two parts, the hum (white) and the flipped wave (orange), which merge again on "cancel"
    const tCancel = cue('payoff:cancel');
    const mergedAt = (t) => (t < tCancel - 0.1 ? 1 - ramp(t, cue('hook:playing') - 0.05, cue('hook:playing') + 0.3, 'inOut') : ramp(t, tCancel - 0.05, tCancel + 0.45, 'inOut'));
    // the voice in the twist: a short wiggly packet, from the left, straight through
    const tV0 = cue('twist:sudden') - 0.3;
    const XV0 = -2.3;
    const voice = (x, t) => {
      if (t < tV0 || t > T.loop + 0.4) return 0;
      const c = XV0 + V * (t - tV0), d = x - c;
      const env = Math.exp(-(d * d) / (2 * 0.26 * 0.26));
      return ramp(t, tV0, tV0 + 0.25) * env * (0.7 * Math.sin(TAU * d / 0.3) + 0.3 * Math.sin(TAU * d / 0.19 + 1.3));
    };
    // net pressure in the canal (what the air and the eardrum feel)
    const net = (x, t) => (1 - onAmt(t) * front(x, t)) * hum(x, t);

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const ringX = (m, r, tube = 0.014) => { const g = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 56), m); g.rotation.y = Math.PI / 2; g.renderOrder = 12; scene.add(g); return g; };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; scene.add(g); return g; };

    // A glowing line drawn as a flat ribbon in the x-y plane, with a colour and opacity per point.
    function ribbon(n, width, order = 20) {
      const pos = new Float32Array((n + 1) * 2 * 3), colr = new Float32Array((n + 1) * 2 * 4), idx = [];
      for (let i = 0; i < n; i++) { const a = 2 * i; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      g.setAttribute('color', new THREE.BufferAttribute(colr, 4));
      g.setIndex(idx);
      const m = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, toneMapped: false, depthTest: false, depthWrite: false, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh);
      mesh.isLine2 = true; // like three's own Line2 (a Mesh): the ambient-occlusion pass skips it, so the glowing line is never shaded grey
      const xs = new Float32Array(n + 1), ys = new Float32Array(n + 1);
      // fill(x0, x1, z, yOf(x) -> y, colOf(x, out[r,g,b,a]))
      const c4 = [0, 0, 0, 0];
      function fill(x0, x1, z, yOf, colOf) {
        for (let i = 0; i <= n; i++) { const x = lerp(x0, x1, i / n); xs[i] = x; ys[i] = yOf(x); }
        for (let i = 0; i <= n; i++) {
          const i0 = Math.max(0, i - 1), i1 = Math.min(n, i + 1);
          let tx = xs[i1] - xs[i0], ty = ys[i1] - ys[i0]; const L = Math.hypot(tx, ty) || 1; tx /= L; ty /= L;
          const nx = -ty * width / 2, ny = tx * width / 2;
          pos.set([xs[i] + nx, ys[i] + ny, z, xs[i] - nx, ys[i] - ny, z], i * 6);
          colOf(xs[i], c4);
          colr.set(c4, i * 8); colr.set(c4, i * 8 + 4);
        }
        g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true;
      }
      return { mesh, fill, material: m };
    }

    // ================================================================== the earbud
    const bud = new THREE.Group(); scene.add(bud);
    const shellMats = [];
    const shellMat = (c, r) => { const m = mat.plastic(c, r, { transparent: true }); shellMats.push(m); return m; };
    const ghosts = [];
    const ghostOf = (mesh) => { const g = new THREE.Mesh(mesh.geometry, mat.ghost(C.ghost, 0.05, 0.6)); g.position.copy(mesh.position); g.rotation.copy(mesh.rotation); g.scale.copy(mesh.scale); g.renderOrder = 5; noShadow(g); ghosts.push(g); return g; };
    // body: a rounded bulb
    const body = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 40), shellMat('#e9edf2', 0.38));
    body.scale.set(0.62, 0.52, 0.47); body.castShadow = true; bud.add(body, ghostOf(body));
    // stem: hangs down and a little back
    const stem = new THREE.Mesh(new THREE.CapsuleGeometry(0.12, 1.0, 10, 32), shellMat('#e9edf2', 0.38));
    stem.position.set(-0.2, -0.88, -0.02); stem.rotation.z = 0.16; stem.castShadow = true; bud.add(stem, ghostOf(stem));
    // nozzle towards the ear
    const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.42, 40), shellMat('#d9dee6', 0.4));
    nozzle.rotation.z = -Math.PI / 2; nozzle.position.set(0.52, 0, 0); nozzle.castShadow = true; bud.add(nozzle, ghostOf(nozzle));
    // soft ear tip (a translucent mushroom of silicone)
    const tipGeo = new THREE.LatheGeometry([[0.15, 0.0], [0.3, 0.02], [0.345, 0.08], [0.33, 0.18], [0.2, 0.26], [0.15, 0.27]].map(([r, y]) => new THREE.Vector2(r, y)), 56);
    const tipMat = mat.plastic('#8a96a8', 0.7, { transparent: true, opacity: 0.5, depthWrite: false });
    const tip = new THREE.Mesh(tipGeo, tipMat); tip.rotation.z = -Math.PI / 2; tip.position.set(0.55, 0, 0); tip.renderOrder = 4; bud.add(tip);
    // inside: a small board with the chip, the battery in the stem, the speaker behind the nozzle, the microphone outside
    bud.add(boxAt(-0.4, -0.2, -0.19, 0.06, -0.165, 0.19, mat.plastic('#2c3a35', 0.6), 0.01));
    const chipMat = mat.signal(C.air, 0.12);
    const chip = boxAt(-0.3, -0.165, -0.11, -0.04, -0.11, 0.11, chipMat, 0.012); bud.add(chip);
    const batt = P.cylinder(0.085, 0.62, mat.darkSteel()); batt.position.set(-0.24, -1.02, -0.02); batt.rotation.z = 0.16; bud.add(batt);
    // speaker: magnet + basket behind, a shallow cone (the diaphragm) facing the ear
    const magnet = P.cylinder(0.17, 0.1, mat.darkSteel()); magnet.rotation.z = -Math.PI / 2; magnet.position.set(0.12, 0, 0); bud.add(magnet);
    const spkMat = mat.signal(C.hot, 0.2);
    const cone = new THREE.Mesh(new THREE.LatheGeometry([[0.0, 0.05], [0.06, 0.045], [0.2, 0.012], [0.25, 0.0], [0.27, 0.0]].map(([r, y]) => new THREE.Vector2(r, y)), 48), spkMat);
    cone.material.side = THREE.DoubleSide; cone.rotation.z = -Math.PI / 2;
    const spk = new THREE.Group(); spk.add(cone); spk.position.set(0.18, 0, 0); bud.add(spk);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.27, 0.018, 10, 48), mat.darkSteel()); rim.rotation.y = Math.PI / 2; rim.position.set(0.18, 0, 0); bud.add(rim);
    // microphone: a little round port on the outer face, with a mesh grille
    const micMat = mat.signal(C.cold, 0.2);
    const mic = P.cylinder(0.075, 0.07, micMat); mic.rotation.z = Math.PI / 2; mic.position.set(-0.6, 0.0, 0.0); bud.add(mic);
    const grille = new THREE.Mesh(new THREE.TorusGeometry(0.08, 0.012, 8, 32), mat.darkSteel()); grille.rotation.y = Math.PI / 2; grille.position.set(-0.64, 0, 0); bud.add(grille);
    // a thin wire from the microphone to the chip and from the chip to the speaker (lights up when the signal runs)
    const wire1 = P.tube([[-0.56, -0.02, 0.05], [-0.45, -0.1, 0.08], [-0.3, -0.13, 0.06]], 0.012, mat.copper());
    const wire2 = P.tube([[-0.04, -0.13, 0.06], [0.05, -0.1, 0.08], [0.12, -0.06, 0.08]], 0.012, mat.copper());
    bud.add(wire1, wire2);
    // anchors for labels
    const aMic = new THREE.Object3D(); aMic.position.set(-0.66, 0.06, 0.05); bud.add(aMic);
    const aChip = new THREE.Object3D(); aChip.position.set(-0.17, -0.11, 0.08); bud.add(aChip);
    const aSpk = new THREE.Object3D(); aSpk.position.set(0.2, 0.2, 0.1); bud.add(aSpk);

    // ================================================================== the ear canal and the eardrum
    const canalLen = XED - 0.62;
    const canalMat = mat.ghost('#c9b6a6', 0.035, 0.42);
    const canal = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.34, canalLen, 56, 1, true), canalMat);
    canal.rotation.z = -Math.PI / 2; canal.position.set(0.62 + canalLen / 2, 0, 0); canal.renderOrder = 3; scene.add(canal);
    const drumMat = mat.plastic('#cfae9c', 0.55, { transparent: true, opacity: 0.85 });
    const drum = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.07, 56, 1, true), drumMat);
    drum.material.side = THREE.DoubleSide; drum.rotation.z = Math.PI / 2; scene.add(drum);
    const aDrum = new THREE.Object3D(); aDrum.position.set(XED, 0.3, 0); scene.add(aDrum);

    // air in the canal: dots that bunch up and spread out with the pressure
    const dotsX = [], NX = 16;
    for (let i = 0; i < NX; i++) for (const y of [-0.19, 0, 0.19]) for (const z of [-0.13, 0.13]) dotsX.push([lerp(XC0 + 0.06, XC1 - 0.06, i / (NX - 1)), y, z]);
    const airMat = new THREE.MeshBasicMaterial({ color: col('#b9d4f5'), transparent: true, toneMapped: false, depthWrite: false });
    const air = new THREE.InstancedMesh(new THREE.SphereGeometry(0.032, 12, 8), airMat, dotsX.length);
    air.renderOrder = 6; air.frustumCulled = false; scene.add(air);

    // ================================================================== the sound lines
    const outLine = ribbon(220, 0.04);           // outside: the hum (white), the voice (yellow) in the twist
    const inWhite = ribbon(160, 0.04, 21);       // canal: the hum that leaks in
    const inOrange = ribbon(160, 0.04, 22);      // canal: the flipped wave from the speaker
    // the chip's copy, above the canal, flipped about its own axis
    const copyG = new THREE.Group(); scene.add(copyG);
    const copyLine = ribbon(140, 0.04, 23); scene.remove(copyLine.mesh); copyG.add(copyLine.mesh);
    const CPY = 0.82;
    // markers: "pushes in" / "pulls out" brackets, "same moment" ticks, "silence" ring, the blocked ring at the eardrum
    const pushMat = glowMat(C.accent, 2.0), pushBar = glowBar(pushMat, 0.02);
    const pullMat = glowMat(C.accent, 2.0), pullBar = glowBar(pullMat, 0.02);
    const tickMats = [0, 1].map(() => glowMat(C.accent, 2.0)), ticks = tickMats.map((m) => glowBar(m, 0.012));
    const linkMat = glowMat(C.air, 1.8), link = glowBar(linkMat, 0.014);
    const goMat = glowMat(C.go, 2.1), goRing = ringX(goMat, 0.42, 0.022);
    const stopMat = glowMat(C.stop, 2.2), stopRing = ringX(stopMat, 0.42, 0.026);
    const stopCoreMat = glowMat('#ffffff', 1.3), stopCore = ringX(stopCoreMat, 0.42, 0.009);
    const micRingMat = glowMat(C.cold, 2.0), micRing = ringX(micRingMat, 0.12, 0.014);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['SILENCE IS'], ['MADE OF ', ['SOUND', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Eardrum', color: C.accent, anchor: aDrum, at: [760, 470], from: cue('leak:ear') - 0.1, to: T.mic - 0.12 });
    overlay.label({ text: 'Microphone', color: C.cold, anchor: aMic, at: [300, 470], from: cue('mic:microphone') - 0.1, to: T.wave - 0.12 });
    overlay.label({ text: 'Chip', color: C.air, anchor: aChip, at: [250, 1120], from: cue('flip:chip') - 0.1, to: T.speaker - 0.12 });
    overlay.label({ text: 'Speaker', color: C.hot, anchor: aSpk, at: [260, 1120], from: cue('speaker:speaker') - 0.1, to: T.payoff - 0.12 });

    // ------------------------------------------------------------------ camera
    const A0 = { center: [-0.15, -0.12, 0], width: 3.5, az: -30, el: 12 };
    const BW = { center: [1.0, 0.25, 0], width: 3.75, az: -4, el: 6 };
    const CW = { center: [0.1, 0.0, 0], width: 5.1, az: 20, el: 10 };
    const shots = [
      [0, A0],
      [cue('hook.end'), { center: [-0.05, -0.1, 0], width: 3.35, az: -24, el: 12 }, 'linear'],
      [cue('leak:leaks'), { center: [1.05, -0.05, 0], width: 3.7, az: -18, el: 14 }, 'inOut'],
      [cue('leak.end'), { center: [1.1, -0.05, 0], width: 3.6, az: -14, el: 14 }, 'linear'],
      [cue('mic:microphone'), { center: [-1.0, -0.05, 0], width: 3.4, az: -40, el: 12 }, 'inOut'],
      [Math.min(cue('mic.end'), T.wave - 0.25), { center: [-1.05, -0.05, 0], width: 3.3, az: -46, el: 12 }, 'linear'],
      ...whipOut(T.wave, { center: [-1.05, -0.05, 0], width: 3.3, az: -48, el: 12 }, -40),
      ...whipIn(T.wave, { center: [1.5, 0.05, 0], width: 3.1, az: -10, el: 6 }, 45),
      [cue('wave.end'), { center: [1.45, 0.08, 0], width: 3.0, az: -6, el: 6 }, 'linear'],
      [cue('flip:copies'), BW, 'inOut'],
      [cue('flip.end'), { center: [1.0, 0.25, 0], width: 3.65, az: 0, el: 6 }, 'linear'],
      [cue('speaker:plays'), { center: [0.95, 0.12, 0], width: 3.6, az: 4, el: 7 }, 'inOut'],
      [cue('speaker.end'), { center: [1.0, 0.08, 0], width: 3.5, az: 6, el: 7 }, 'linear'],
      [cue('payoff:cancel'), { center: [1.25, 0.04, 0], width: 3.2, az: 3, el: 6 }, 'inOut'],
      [Math.min(cue('payoff.end'), T.twist - 0.25), { center: [1.25, 0.04, 0], width: 3.1, az: 1, el: 6 }, 'linear'],
      ...whipOut(T.twist, { center: [1.25, 0.04, 0], width: 3.1, az: 0, el: 6 }, 40),
      ...whipIn(T.twist, CW, -45),
      [cue('twist:sudden'), { center: [0.1, 0.0, 0], width: 4.95, az: 17, el: 10 }, 'linear'],
      [cue('twist:through'), { center: [0.75, 0.0, 0], width: 4.3, az: 15, el: 10 }, 'inOut'],
      [Math.min(cue('twist.end'), T.loop - 0.25), { center: [0.8, 0.0, 0], width: 4.2, az: 14, el: 10 }, 'linear'],
      ...whipOut(T.loop, { center: [0.8, 0.0, 0], width: 4.2, az: 13, el: 10 }, 40),
      ...whipIn(T.loop, { center: [-0.05, -0.1, 0], width: 3.35, az: -24, el: 12 }, -45),
      [T.end, A0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const WHITE = col('#e6efff'), ORANGE = col(C.hot), GREEN = col(C.go), YELLOW = col(C.accent);
    const tmp = new THREE.Color(), m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), s1 = new THREE.Vector3(1, 1, 1), p3 = new THREE.Vector3();
    const setC = (out, c, k, a) => { out[0] = c.r * k; out[1] = c.g * k; out[2] = c.b * k; out[3] = a; };

    function update(t) {
      const set = setAt(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, cue('leak:leaks') + 0.15, 0.015, 0.25) + shake(t, cue('twist:through') + 0.1, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = -1.75;
      stage.aimKey([0.6, -0.3, 0], 4.0, [3.0, 7.5, 6]);

      // the glass move: solid at the ends, glass in between
      const solid = t < 2 ? 0.96 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.96 * ramp(t, T.end - 0.9, T.end, 'inOut');
      shellMats.forEach((m) => { setOpacity(m, solid); m.depthWrite = solid > 0.5; });
      body.visible = stem.visible = nozzle.visible = solid > 0.004;
      tipMat.opacity = 0.5 + 0.4 * (solid / 0.96);

      const on = onAmt(t);
      const mg = mergedAt(t);
      const k = 1 - mg;                                         // 1 = the two lines drawn apart, 0 = one flat green line

      // the outside line: the hum (white) + the voice packet (yellow)
      const vA = 0.55;
      outLine.fill(XO0, XO1, 0, (x) => AO * hum(x, t) + vA * voice(x, t), (x, o) => {
        const v = Math.min(1, Math.abs(voice(x, t)) * 3 + Math.exp(-Math.pow(x - (XV0 + V * (t - tV0)), 2) / 0.06) * (t > tV0 && t < T.loop ? 1 : 0));
        tmp.copy(WHITE).lerp(YELLOW, v);
        const fade = clamp((x - XO0) / 0.35);                    // soft start at the left
        setC(o, tmp, 1.5 + 0.4 * v, 0.95 * fade);
      });

      // canal: white (the leaking hum) and orange (the flipped wave), merging to a flat green line
      const vIn = (x) => vA * 0.85 * voice(x, t);
      const flash = 1 + 0.5 * pulse(t, cue('wave:wave') + 0.1, 0.4) + 0.7 * pulse(t, cue('twist:steady') + 0.15, 0.5);
      inWhite.fill(XC0, XC1, 0.001, (x) => AI * k * hum(x, t) + vIn(x), (x, o) => {
        const v = Math.min(1, Math.abs(voice(x, t)) * 3);
        tmp.copy(WHITE).lerp(GREEN, mg).lerp(YELLOW, v);
        setC(o, tmp, (1.5 + 0.4 * v) * flash, 0.95);
      });
      inOrange.fill(XC0, XC1, 0.002, (x) => -AI * k * hum(x, t) * front(x, t) * on + vIn(x), (x, o) => {
        const fr = front(x, t) * on;
        tmp.copy(ORANGE).lerp(GREEN, mg);
        setC(o, tmp, 1.7 + 0.6 * pulse(t, tEmit + 0.15, 0.4), 0.95 * fr * (mg > 0.98 ? 0 : 1));
      });

      // the chip's copy: appears on "copies", flips on "flips", hands over to the speaker on "plays"
      const cpIn = set === 'B' ? window01(t, cue('flip:copies') - 0.05, cue('speaker:plays') + 0.3, 0.4, 0.3) : 0;
      const flipU = ramp(t, cue('flip:flips') - 0.1, cue('flip:it') + 0.15, 'inOut');
      copyG.position.set(0, lerp(0.25, CPY, ramp(t, cue('flip:copies') - 0.05, cue('flip:copies') + 0.4, 'outCubic')) - 0.25 * ramp(t, cue('speaker:plays') - 0.1, cue('speaker:plays') + 0.3), 0);
      copyG.rotation.x = Math.PI * flipU;
      copyLine.fill(XC0, XC1, 0, (x) => AI * hum(x, t), (x, o) => {
        tmp.copy(WHITE).lerp(ORANGE, flipU);
        setC(o, tmp, 1.7, 0.95 * cpIn);
      });
      copyLine.mesh.visible = cpIn > 0.01;
      // chip -> copy -> speaker: a teal link
      { const a = set === 'B' ? window01(t, cue('flip:chip') - 0.05, cue('flip:wave') + 0.2, 0.15, 0.2) : 0;
        const b = set === 'B' ? window01(t, cue('speaker:plays') - 0.15, cue('speaker:plays') + 0.45, 0.1, 0.25) : 0;
        if (b > a) placeBar(link, [-0.04, -0.13, 0.12], [0.16, -0.06, 0.12]);
        else placeBar(link, [-0.17, -0.1, 0.1], [XC0 + 0.1, CPY - 0.02, 0]);
        linkMat.opacity = Math.max(a * ramp(t, cue('flip:chip') - 0.05, cue('flip:copies') + 0.2, 'outCubic'), b); link.visible = linkMat.opacity > 0.01; }
      chipMat.emissiveIntensity = 0.12 + 1.1 * (set === 'B' ? window01(t, cue('flip:chip') - 0.05, T.speaker + 0.5, 0.15, 0.2) : 0);

      // speaker: moves with the flipped wave at the nozzle
      { const amp = on * front(XC0, t);
        spk.position.x = 0.18 + 0.03 * amp * -hum(XC0, t);
        spkMat.emissiveIntensity = 0.2 + 0.5 * amp + 1.2 * pulse(t, cue('speaker:speaker') + 0.1, 0.45) + 0.8 * pulse(t, cue('hook:more') + 0.15, 0.5); }

      // microphone: flashes as each crest of the hum reaches it
      { const c = Math.max(0, hum(XO1, t));
        micMat.emissiveIntensity = 0.2 + 0.6 * c * c + 1.3 * pulse(t, cue('mic:microphone') + 0.1, 0.45) + 0.8 * (set === 'A' && t > T.mic ? c * c : 0);
        const a = set === 'A' ? window01(t, cue('mic:hears') - 0.1, T.wave, 0.15, 0.05) : 0;
        const u = ((F * t) % 1 + 1) % 1;
        micRing.position.set(-0.68, 0, 0); micRing.scale.setScalar(1 + 1.6 * u);
        micRingMat.opacity = a * (1 - u) * 0.9; micRing.visible = micRingMat.opacity > 0.01; }

      // the air dots and the eardrum move with the net pressure (the hum, minus the flipped wave where it has arrived)
      { const D = 0.085;
        const hl = set === 'B' ? window01(t, cue('wave:air') - 0.1, cue('flip:chip'), 0.2, 0.3) : 0;
        tmp.copy(col('#b9d4f5')).lerp(YELLOW, 0.5 * hl);
        airMat.color.copy(tmp).multiplyScalar(0.95 + 0.4 * hl);
        dotsX.forEach(([x, y, z], i) => {
          const th = TAU * (F * t - x / LAM);
          const amp = 1 - on * front(x, t);
          const xi = -D * amp * Math.cos(th) + 0.06 * voice(x, t) * (t > tV0 ? 1 : 0);
          p3.set(x + xi, y, z); m4.compose(p3, q0, s1); air.setMatrixAt(i, m4);
        });
        air.instanceMatrix.needsUpdate = true;
        airMat.opacity = 0.7; }
      const drumX = XED + 0.05 * net(XED, t) + 0.05 * voice(XED, t);
      drum.position.set(drumX, 0, 0);
      aDrum.position.set(drumX, 0.3, 0);

      // markers: "pushes in" (a crest of the hum) and "pulls out" (a trough), travelling with the wave
      { const crestX = (phase) => { // the x in the canal where the hum has the given phase, nearest the middle
          const mid = (XC0 + XC1) / 2; let x = LAM * (F * t - phase / TAU); x += LAM * Math.round((mid - x) / LAM); return x; };
        const aP = set === 'B' ? window01(t, cue('wave:pushes') - 0.08, cue('wave:then'), 0.12, 0.2) : 0;
        const aQ = set === 'B' ? window01(t, cue('wave:pulls') - 0.08, cue('flip:chip') - 0.1, 0.12, 0.2) : 0;
        const xp = crestX(Math.PI / 2), xq = crestX(-Math.PI / 2);
        placeBar(pushBar, [xp, -0.33, 0.2], [xp, 0.33, 0.2]); pushMat.opacity = aP; pushBar.visible = aP > 0.01;
        placeBar(pullBar, [xq, -0.33, 0.2], [xq, 0.33, 0.2]); pullMat.opacity = aQ; pullBar.visible = aQ > 0.01;
        // "pulling wherever the hum pushes": a crest of the hum joined to the trough of the flipped copy above it
        const aT = set === 'B' ? window01(t, cue('flip:pulling') - 0.1, cue('speaker:plays') - 0.1, 0.12, 0.2) : 0;
        const aS = set === 'B' ? window01(t, cue('speaker:same') - 0.1, cue('payoff:cancel') - 0.05, 0.12, 0.15) : 0;
        [xp, xp + LAM].forEach((x, i) => {
          const xx = clamp(x, XC0 + 0.05, XC1 - 0.05);
          if (aS > aT) placeBar(ticks[i], [xx, -AI - 0.05, 0.2], [xx, AI + 0.05, 0.2]);
          else placeBar(ticks[i], [xx, AI, 0.2], [xx, copyG.position.y - AI, 0.2]);
          tickMats[i].opacity = Math.max(aT, aS) * (Math.abs(x - xx) < 0.01 ? 1 : 0); ticks[i].visible = tickMats[i].opacity > 0.01;
        });
      }

      // payoff: a green ring at the still eardrum; the leak and the voice: a red ring
      { const aG = window01(t, cue('payoff:silence') - 0.1, T.twist, 0.15, 0.05);
        goRing.position.set(XED + 0.02, 0, 0); goMat.opacity = aG; goRing.visible = aG > 0.01;
        goMat.color.copy(GREEN).multiplyScalar(2.1 * (1 + 0.6 * pulse(t, cue('payoff:silence') + 0.15, 0.4)));
        const aL = set === 'A' ? window01(t, cue('leak:leaks') + 0.05, T.mic + 0.3, 0.12, 0.3) : 0;
        const aV = set === 'C' ? window01(t, cue('twist:through') - 0.05, T.loop, 0.12, 0.05) : 0;
        const aR = Math.max(aL, aV);
        stopRing.position.set(XED + 0.02, 0, 0); stopCore.position.copy(stopRing.position);
        stopMat.opacity = aR; stopCoreMat.opacity = aR; stopRing.visible = stopCore.visible = aR > 0.01;
        stopMat.color.copy(col(C.stop)).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, cue('leak:leaks') + 0.15, 0.4) + 0.5 * pulse(t, cue('twist:through') + 0.1, 0.4))); }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    S(cue('hook:silence') + 0.25, 'tick', -15, { pitch: 1.2 });
    S(cue('hook:more') + 0.12, 'pop', -12);
    S(cue('leak:hum') + 0.05, 'slide', -18, { dur: 0.5 });
    S(cue('leak:leaks') + 0.15, 'buzz', -13);
    S(cue('leak:ear') - 0.1, 'pop', -13);
    S(cue('mic:microphone') - 0.1, 'pop', -12);
    { // a tick every time a crest of the hum reaches the microphone while it listens: F t - XO1/λ = k + 1/4
      const a = cue('mic:hears') - 0.1, b = T.wave - 0.15; let n = 0;
      for (let kk = Math.floor(a * F - XO1 / LAM) - 1; (kk + 0.25 + XO1 / LAM) / F < b; kk++) {
        const tt = (kk + 0.25 + XO1 / LAM) / F;
        if (tt >= a) { S(tt, 'tick', -15, { pitch: 1.0 + 0.08 * n }); n++; }
      }
    }
    cutWhoosh(T.wave);
    S(cue('wave:wave') + 0.1, 'tick', -14, { pitch: 1.1 });
    S(cue('wave:pushes') + 0.05, 'click', -11, { pitch: 1.2 });
    S(cue('wave:pulls') + 0.05, 'click', -11, { pitch: 0.95 });
    S(cue('flip:chip') - 0.1, 'pop', -12);
    S(cue('flip:copies') + 0.05, 'slide', -17, { dur: 0.4 });
    S(cue('flip:flips') - 0.1, 'turn', -12, { dur: 0.45 });
    S(cue('flip:it') + 0.18, 'click', -9, { pitch: 1.3 });
    S(cue('flip:pulling') - 0.05, 'tick', -15, { pitch: 1.2 });
    S(cue('speaker:speaker') - 0.1, 'pop', -12);
    S(tEmit, 'slide', -15, { dur: (XC1 - XC0) / V });
    S(cue('speaker:same') + 0.05, 'tick', -14, { pitch: 1.4 });
    S(cue('payoff:cancel') + 0.4, 'clunk', -11);
    S(cue('payoff.end') + 0.1, 'ding', -12, { pitch: 1.0 });
    cutWhoosh(T.twist);
    S(cue('twist:steady') + 0.1, 'tick', -15, { pitch: 1.1 });
    S(tV0 + 0.1, 'slide', -17, { dur: 1.2 });
    S(cue('twist:through') + 0.15, 'buzz', -13);
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
