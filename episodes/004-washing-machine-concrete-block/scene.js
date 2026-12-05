// Episode 004 — why a front-loading washing machine carries concrete.
// One model, seen from several sides and joined by whip-pans:
//   the cabinet (the glass shell of the glass move), the tub hanging on two springs and standing on two
//   dampers, the drum spinning inside the tub, wet laundry pinned to the drum wall, and two concrete
//   counterweights bolted to the tub (one on top, one underneath).
// The tub (cold blue) and the laundry (hot orange) are the two coded parts; the concrete lights up yellow
// (look here) when it is named.
// Computed, not faked: the drum turns a whole number of times over the episode (so the loop closes); the
// imbalance is the vector sum of where the laundry pieces sit on the drum wall; above its resonance a
// sprung tub orbits so the shared centre of mass stays put, so the tub's centre moves opposite the lump by
// (lump mass / tub mass) x radius — heavy tub, small orbit; light tub, big orbit.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, invLerp, ease, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const UP = V3(0, 1, 0);

    // ------------------------------------------------------------------ dimensions (scene units)
    const CAB = { w: 2.4, h: 2.9, d: 2.2 };          // cabinet, centred on the origin; floor at y = -1.5
    const C0 = V3(0, 0.08, -0.05);                   // tub axis centre at rest (with the concrete on)
    const RT = 0.92, ZT0 = -0.95, ZT1 = 0.6;        // tub radius and its back/front faces (tub frame)
    const RD = 0.8, ZD0 = -0.85, ZD1 = 0.5;         // drum
    const NL = 7;                                    // laundry pieces
    const A_HEAVY = 0.06, A_LIGHT = 0.2;             // orbit radius per unit imbalance: with / without concrete (about 3x the mass)
    const SAG = 0.07;                                // how much lower the heavy tub hangs on its springs

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), yank: cue('yank'), bolt: cue('bolt'), mass: cue('mass'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tConcrete0 = cue('hook:concrete') + 0.05;
    const tDrum = cue('part:drum') - 0.05;
    const tTub = cue('part:tub') - 0.05;
    const tSprings = cue('part:springs') - 0.05;
    const tSwing = cue('part:swing') - 0.1;
    const tFast = cue('problem:fast') - 0.05;
    const tBunch = cue('problem:bunches') - 0.1;
    const tSide = cue('problem:side') - 0.05;
    const tLump = cue('yank:lump') - 0.05;
    const tWhirls = cue('yank:whirls') - 0.05;
    const tTwenty = cue('yank:twenty') - 0.05;
    const tYanking = cue('yank:yanking') - 0.05;
    const tConcrete = cue('bolt:concrete') - 0.05;
    const tBolted = cue('bolt:bolted') - 0.05;
    const tHeavy = cue('bolt:heavy') - 0.1;
    const tYank2 = cue('mass:yank') - 0.05;
    const tMass = cue('mass:mass') - 0.05;
    const tBarely = cue('mass:barely') - 0.05;
    const tSteady = cue('payoff:steady') - 0.05;
    const tWithout = cue('twist:without') - 0.05;
    const tShake = cue('twist:shake') - 0.1;
    const tAcross = cue('twist:across') - 0.1;
    const tBack = T.loop + 0.35;

    // drum speed: a whole number of turns over the episode (shown slowed down; a real spin is ~20 turns a second)
    const F = Math.round(1.45 * T.end) / T.end;
    const phi = (t) => 2 * Math.PI * F * t;

    // ------------------------------------------------------------------ materials
    const M = {
      cab: mat.plastic('#e4e7ec', 0.5, { transparent: true }),
      cabGlass: mat.ghost(C.ghost, 0.03, 0.4),
      panel: mat.plastic('#2a303b', 0.5, { transparent: true }),
      doorRing: mat.metal('#c9ced6', 0.3, { transparent: true }),
      doorGlass: mat.ghost('#cfe6ff', 0.025, 0.3),
      tub: mat.signal(C.cold, 0.1),
      tubRim: mat.signal('#1d6fb0', 0.1),
      tubGlass: mat.ghost('#8fd0ff', 0.03, 0.42),
      drum: mat.metal('#c9ced6', 0.34),
      drumDark: mat.metal('#5a6170', 0.45),
      hole: mat.metal('#2b313c', 0.6),
      laundry: mat.signal(C.hot, 0.12),
      concrete: mat.plastic('#85868a', 0.95, { transparent: true, emissive: col(C.accent), emissiveIntensity: 0 }),
      concreteGhost: mat.ghost('#e9dcc3', 0.0, 0.0),
      bolt: mat.metal('#5a6170', 0.35),
      spring: mat.metal('#c9ced6', 0.3, { emissive: col(C.accent), emissiveIntensity: 0 }),
      damperBody: mat.metal('#4a505c', 0.42),
      damperRod: mat.metal('#d5d9e0', 0.25),
      frame: mat.metal('#4a505c', 0.45),
      foot: mat.rubber(),
    };
    M.tub.side = THREE.BackSide;
    M.drum.side = THREE.BackSide;
    M.tubGlass.side = THREE.FrontSide;
    const glowMat = mat.glow;
    const GO = col(C.go).multiplyScalar(2.2), ACC = col(C.accent).multiplyScalar(2.0), HOTG = col(C.hot).multiplyScalar(2.1);
    const STOP = col(C.stop).multiplyScalar(2.1), WHITE = col('#fff1c9').multiplyScalar(1.3);

    // ------------------------------------------------------------------ the machine
    const machine = new THREE.Group(); scene.add(machine);
    stage.floor.position.y = -1.5;

    // cabinet: solid at frame 0, glass after the glass move
    const cabSolid = new THREE.Group(), cabGlass = new THREE.Group();
    machine.add(cabSolid, cabGlass);
    {
      const body = P.box(CAB.w, CAB.h, CAB.d, M.cab, 0.06); cabSolid.add(body);
      const g = P.box(CAB.w + 0.01, CAB.h + 0.01, CAB.d + 0.01, M.cabGlass, 0.06); g.castShadow = false; g.receiveShadow = false; g.renderOrder = 8; cabGlass.add(g);
      const strip = P.box(CAB.w - 0.16, 0.34, 0.05, M.panel, 0.02); strip.position.set(0, 1.18, CAB.d / 2 + 0.01); cabSolid.add(strip);
      const knob = P.cylinder(0.11, 0.08, M.doorRing, { segments: 40 }); knob.rotation.x = Math.PI / 2; knob.position.set(0.72, 1.18, CAB.d / 2 + 0.06); cabSolid.add(knob);
      // door: ring + glass, centred on the tub axis
      const ring = P.mesh(new THREE.TorusGeometry(0.66, 0.05, 20, 96), M.doorRing); ring.position.set(C0.x, C0.y, CAB.d / 2 + 0.04); machine.add(ring);
      const glass = new THREE.Mesh(new THREE.CircleGeometry(0.64, 64), M.doorGlass); glass.position.set(C0.x, C0.y, CAB.d / 2 + 0.035); glass.renderOrder = 9; machine.add(glass);
      // feet
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const f = P.cylinder(0.09, 0.07, M.foot, { segments: 24 }); f.position.set(x * 0.98, -1.465, z * 0.88); machine.add(f); }
      // base plate (damper mounts) and top rails (spring hooks)
      const base = P.box(CAB.w - 0.2, 0.06, CAB.d - 0.2, M.frame, 0.02); base.position.y = -1.37; machine.add(base);
      for (const s of [-1, 1]) { const r = P.box(0.12, 0.08, CAB.d - 0.3, M.frame, 0.02); r.position.set(s * 1.04, 1.36, 0); machine.add(r); }
    }

    // tub (does not rotate; it moves: sags, swings, orbits)
    const tub = new THREE.Group(); machine.add(tub);
    const L_T = ZT1 - ZT0, L_D = ZD1 - ZD0;
    {
      const wall = new THREE.CylinderGeometry(RT, RT, L_T, 120, 1, true); wall.rotateX(Math.PI / 2); wall.translate(0, 0, (ZT0 + ZT1) / 2);
      tub.add(P.mesh(wall, M.tub));
      const shell = new THREE.Mesh(wall, M.tubGlass); shell.renderOrder = 7; tub.add(shell);
      const back = P.mesh(new THREE.CircleGeometry(RT, 96), M.tub.clone()); back.material.side = THREE.FrontSide; back.position.z = ZT0; tub.add(back);
      M.tubBack = back.material;
      const hub = P.cylinder(0.16, 0.12, M.drumDark, { segments: 40 }); hub.rotation.x = Math.PI / 2; hub.position.z = ZT0 + 0.06; tub.add(hub);
      const front = new THREE.Mesh(new THREE.RingGeometry(0.62, RT, 96), M.tubGlass); front.position.z = ZT1; front.renderOrder = 7; tub.add(front);
      for (const z of [ZT0, ZT1]) { const r = P.mesh(new THREE.TorusGeometry(RT, 0.03, 12, 120), M.tubRim); r.position.z = z; tub.add(r); }
      const lip = P.mesh(new THREE.TorusGeometry(0.62, 0.035, 12, 96), M.tubRim); lip.position.z = ZT1; tub.add(lip);
    }

    // concrete counterweights: curved blocks hugging the tub, bolted on (top and underneath)
    const blocks = [];
    const concreteGroup = new THREE.Group(); tub.add(concreteGroup);
    const ghostGroup = new THREE.Group(); tub.add(ghostGroup);
    const blockShape = (a0, a1, r0, r1) => {
      const pts = [];
      const n = 28;
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); pts.push(new THREE.Vector2(Math.cos(a) * r1, Math.sin(a) * r1)); }
      for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n); pts.push(new THREE.Vector2(Math.cos(a) * r0, Math.sin(a) * r0)); }
      return new THREE.Shape(pts);
    };
    const BLOCKS = [{ a: Math.PI / 2, half: 0.62, th: 0.3, z0: -0.25, z1: 0.52 }, { a: -Math.PI / 2, half: 0.42, th: 0.26, z0: -0.05, z1: 0.52 }];
    for (const b of BLOCKS) {
      const geo = new THREE.ExtrudeGeometry(blockShape(b.a - b.half, b.a + b.half, RT + 0.005, RT + b.th), { depth: b.z1 - b.z0, bevelEnabled: true, bevelThickness: 0.02, bevelSize: 0.02, bevelSegments: 2, curveSegments: 24 });
      geo.translate(0, 0, b.z0);
      const sm = P.smoothExtrusion(geo);
      const m = P.mesh(sm, M.concrete); concreteGroup.add(m);
      const gm = new THREE.Mesh(sm, M.concreteGhost); gm.renderOrder = 6; ghostGroup.add(gm);
      // two long bolts through each block into the tub: heads on the outer face
      const heads = [];
      for (const da of [-0.55, 0.55]) for (const z of [b.z0 + 0.2, b.z1 - 0.2]) {
        const a = b.a + da * b.half, r = RT + b.th + 0.02;
        const h = P.cylinder(0.045, 0.05, M.bolt, { segments: 6 });
        h.position.set(Math.cos(a) * r, Math.sin(a) * r, z); h.quaternion.setFromUnitVectors(UP, V3(Math.cos(a), Math.sin(a), 0));
        concreteGroup.add(h); heads.push(h);
      }
      blocks.push({ ...b, mesh: m, heads });
    }
    const boltGlow = blocks.flatMap((b) => b.heads.map((h) => {
      const g = new THREE.Mesh(new THREE.SphereGeometry(0.07, 16, 10), glowMat()); g.material.color.copy(ACC); g.renderOrder = 12;
      g.position.copy(h.position); concreteGroup.add(g); return g;
    }));

    // drum (rotates about the tub axis)
    const drum = new THREE.Group(); tub.add(drum);
    {
      const wall = new THREE.CylinderGeometry(RD, RD, L_D, 120, 1, true); wall.rotateX(Math.PI / 2); wall.translate(0, 0, (ZD0 + ZD1) / 2);
      drum.add(P.mesh(wall, M.drum));
      const back = P.mesh(new THREE.CircleGeometry(RD, 96), mat.metal('#b7bdc7', 0.38)); back.position.z = ZD0; drum.add(back);
      const boss = P.cylinder(0.12, 0.08, M.drumDark, { segments: 32 }); boss.rotation.x = Math.PI / 2; boss.position.z = ZD0 + 0.04; drum.add(boss);
      // three lifters (the ribs that tumble the wash) and three raised ribs on the back wall: they show the turning
      for (let k = 0; k < 3; k++) {
        const a = (k / 3) * Math.PI * 2 + Math.PI / 6;
        const lifter = P.box(0.12, 0.13, L_D - 0.06, M.drumDark, 0.03);
        lifter.position.set(Math.cos(a) * (RD - 0.06), Math.sin(a) * (RD - 0.06), (ZD0 + ZD1) / 2); lifter.rotation.z = a; drum.add(lifter);
        const rib = P.box(RD - 0.18, 0.05, 0.03, M.drumDark, 0.01);
        rib.position.set(Math.cos(a) * (RD / 2 + 0.05), Math.sin(a) * (RD / 2 + 0.05), ZD0 + 0.02); rib.rotation.z = a; drum.add(rib);
      }
      const lipF = P.mesh(new THREE.TorusGeometry(RD, 0.025, 10, 120), M.drum.clone()); lipF.material.side = THREE.FrontSide; lipF.position.z = ZD1; drum.add(lipF);
      // perforations: small dark discs facing the axis (only the far wall's face the camera; the near ones are culled)
      const rows = 7, per = 40, hole = new THREE.CircleGeometry(0.022, 10);
      const inst = new THREE.InstancedMesh(hole, M.hole, rows * per);
      const d = new THREE.Object3D();
      let i = 0;
      for (let r = 0; r < rows; r++) for (let k = 0; k < per; k++) {
        const a = ((k + (r % 2) * 0.5) / per) * Math.PI * 2, z = lerp(ZD0 + 0.12, ZD1 - 0.1, r / (rows - 1));
        d.position.set(Math.cos(a) * (RD - 0.004), Math.sin(a) * (RD - 0.004), z); d.lookAt(0, 0, z); d.updateMatrix(); inst.setMatrixAt(i++, d.matrix);
      }
      inst.frustumCulled = false; drum.add(inst);
    }

    // laundry: wet pieces pinned to the drum wall. Spread evenly (balanced) or bunched on one side (the lump).
    const pieces = [];
    for (let i = 0; i < NL; i++) {
      const g = new THREE.Group();
      const m = P.mesh(new THREE.SphereGeometry(0.15, 28, 16), M.laundry);
      m.scale.set(1.25 + 0.3 * rand(i * 7 + 1), 0.55, 1.1 + 0.35 * rand(i * 7 + 2)); m.rotation.y = rand(i * 7 + 3) * 2;
      g.add(m); drum.add(g);
      const spreadA = (i / NL) * Math.PI * 2 + 0.25 + 0.12 * (rand(i * 7 + 4) - 0.5);
      const bunchA = (i - (NL - 1) / 2) * 0.13 + 0.04 * (rand(i * 7 + 5) - 0.5);
      const zS = lerp(ZD0 + 0.3, ZD1 - 0.3, rand(i * 7 + 6)), zB = lerp(-0.45, 0.15, ((i * 3) % NL) / (NL - 1));
      pieces.push({ g, spreadA, bunchA, zS, zB });
    }
    const R_PIECE = RD - 0.06;
    // how bunched the laundry is: 1 = one lump, 0 = spread evenly
    const bunched = (t) => (t < T.problem ? 1 : ramp(t, tBunch, tBunch + 0.95, 'inOut'));
    const pieceAngle = (p, b) => {
      let da = p.bunchA - p.spreadA; da = Math.atan2(Math.sin(da), Math.cos(da));
      return p.spreadA + da * b;
    };
    // imbalance (drum frame): mean of the unit vectors to the pieces
    const imbalance = (t) => {
      const b = bunched(t); let x = 0, y = 0;
      for (const p of pieces) { const a = pieceAngle(p, b); x += Math.cos(a); y += Math.sin(a); }
      return [x / NL, y / NL];
    };

    // springs (cabinet top -> tub top) and dampers (base -> tub bottom), left and right
    const springs = [], dampers = [];
    for (const s of [-1, 1]) {
      const holder = new THREE.Group(); machine.add(holder);
      const sp = P.spring({ radius: 0.065, wire: 0.016, turns: 10, length: 0.6, material: M.spring }); holder.add(sp);
      const aT = s < 0 ? (2 * Math.PI) / 3 : Math.PI / 3;
      springs.push({ holder, sp, cab: V3(s * 1.02, 1.32, -0.62), tubLocal: V3(Math.cos(aT) * RT, Math.sin(aT) * RT, -0.62) });
      const body = new THREE.Group(), rod = new THREE.Group(); machine.add(body, rod);
      const bodyM = P.cylinder(0.075, 0.5, M.damperBody, { segments: 24 }); bodyM.position.y = 0.25; body.add(bodyM);
      const rodM = P.cylinder(0.03, 0.5, M.damperRod, { segments: 16 }); rodM.position.y = 0.25; rod.add(rodM);
      const aB = s < 0 ? (-3 * Math.PI) / 4 : -Math.PI / 4;
      dampers.push({ body, rod, base: V3(s * 0.8, -1.34, -0.5), tubLocal: V3(Math.cos(aB) * RT, Math.sin(aB) * RT, -0.5) });
    }
    const pointAt = (obj, a, b) => { const d = b.clone().sub(a); obj.position.copy(a); obj.quaternion.setFromUnitVectors(UP, d.clone().normalize()); return d.length(); };

    // annotations (in the machine's frame, on the tub's front face)
    const ZF = ZT1 + 0.12;
    const traceRing = new THREE.Mesh(new THREE.TorusGeometry(1, 0.018, 10, 96), glowMat()); traceRing.renderOrder = 12; machine.add(traceRing);
    const traceDot = new THREE.Mesh(new THREE.SphereGeometry(0.045, 20, 12), glowMat()); traceDot.renderOrder = 13; machine.add(traceDot);
    const forceMat = glowMat(); forceMat.color.copy(HOTG);
    const force = P.arrow(forceMat, { shaft: 0.03, head: 0.085, headLength: 0.18 }); force.traverse((o) => { o.renderOrder = 13; o.castShadow = false; }); machine.add(force);
    const downMat = glowMat(); downMat.color.copy(ACC);
    const down = P.arrow(downMat, { shaft: 0.04, head: 0.11, headLength: 0.22 }); down.traverse((o) => { o.renderOrder = 13; o.castShadow = false; }); machine.add(down);
    const centreDot = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 10), glowMat()); centreDot.renderOrder = 13; machine.add(centreDot);

    // ------------------------------------------------------------------ the state of the machine at time t
    // concrete on (1) or off (0, the "without it" case)
    const cOn = (t) => Math.min(1, Math.max(0, t >= T.loop ? ramp(t, tBack, tBack + 0.4, 'outCubic') : 1 - ramp(t, tWithout + 0.1, tWithout + 0.55, 'inOut')));
    // the machine walking across the floor (twist): one hop per drum turn once the light tub is shaking
    const turnsSince = (t, t0) => Math.max(0, (t - t0) * F);
    const walk = (t) => {
      if (t < tShake || t >= T.loop) return { x: 0, y: 0, rz: 0 };
      const n = turnsSince(t, tShake), k = Math.floor(n), f = n - k;
      const grow = ramp(t, tShake, tShake + 0.5);
      return { x: 0.085 * (k + ease.inOut(f)) * grow, y: 0.03 * Math.sin(Math.PI * f) * grow, rz: -0.025 * Math.sin(2 * Math.PI * n) * grow };
    };
    // the tub's offset from its rest centre
    function tubState(t) {
      const c = cOn(t);
      const [ix, iy] = imbalance(t);
      const p = phi(t), cp = Math.cos(p), sp = Math.sin(p);
      const wx = ix * cp - iy * sp, wy = ix * sp + iy * cp;          // imbalance in the machine frame
      const k = lerp(A_LIGHT, A_HEAVY, c);
      let dx = -k * wx, dy = -k * wy;                                // the tub orbits opposite the lump
      // "free to swing": a push, then a damped swing on the springs
      if (t >= tSwing && t < T.problem) { const u = t - tSwing; dx += 0.13 * Math.sin(2 * Math.PI * 1.5 * u) * Math.exp(-2.2 * u); }
      // "very heavy": the tub dips on its springs and settles
      const dip = 0.05 * (ease.outCubic(ramp(t, tHeavy, tHeavy + 0.25)) - ease.inOut(ramp(t, tHeavy + 0.35, tHeavy + 0.9)));
      return { x: C0.x + dx, y: C0.y - SAG * c + SAG + dy - dip, z: C0.z, c, wx, wy, amp: k * Math.hypot(ix, iy) };
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY IS IT'], ['SO ', ['HEAVY?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:of') + 0.25, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const tubPt = (x, y, z) => () => { machine.updateMatrixWorld(true); return tub.localToWorld(V3(x, y, z)); };
    overlay.label({ text: 'Drum', anchor: tubPt(-0.42, -0.3, ZD0 + 0.05), at: [300, 1150], from: tDrum, to: tSprings - 0.15 });
    overlay.label({ text: 'Tub', color: C.cold, anchor: tubPt(Math.cos(2.4) * RT, Math.sin(2.4) * RT, 0.2), at: [250, 520], from: tTub, to: T.problem - 0.2 });
    overlay.label({ text: 'Spring', anchor: () => { machine.updateMatrixWorld(true); const s = springs[1]; return machine.localToWorld(s.cab.clone().lerp(s.tubLocal.clone().add(tub.position), 0.5)); }, at: [790, 470], from: tSprings, to: T.problem - 0.2 });
    overlay.label({ text: 'Concrete', anchor: tubPt(0.35, RT + 0.25, 0.35), at: [700, 430], from: tConcrete, to: T.mass - 0.25 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0, 0.0, 0.1], width: 4.8, az: -30, el: 14 };
    const FRONT = { center: [0, 0.1, 0.3], width: 3.2, az: -7, el: 5 };
    const shots = [
      [0, OPEN],
      [T.part - 0.2, { center: [0, 0.05, 0.1], width: 4.5, az: -22, el: 13 }, 'linear'],
      ...whipOut(T.part, { center: [0, 0.05, 0.1], width: 4.4, az: -20, el: 13 }, -40),
      ...whipIn(T.part, { center: [0, 0.2, -0.1], width: 4.4, az: -74, el: 17 }, 40),
      [tSprings - 0.25, { center: [0, 0.25, -0.15], width: 4.2, az: -66, el: 18 }, 'linear'],
      [tSprings + 0.55, { center: [0, 0.55, -0.3], width: 3.7, az: -58, el: 22 }, 'inOut'],
      [T.problem - 0.2, { center: [0, 0.5, -0.3], width: 3.8, az: -55, el: 21 }, 'linear'],
      ...whipOut(T.problem, { center: [0, 0.5, -0.3], width: 3.8, az: -53, el: 21 }, 40),
      ...whipIn(T.problem, FRONT, -45),
      [tBunch, { ...FRONT, width: 3.05, az: -5 }, 'linear'],
      [T.yank - 0.1, { ...FRONT, width: 2.9, az: -3, el: 6 }, 'inOut'],
      [tYanking - 0.2, { ...FRONT, width: 2.85, az: 1, el: 6 }, 'linear'],
      [tYanking + 0.6, { ...FRONT, width: 3.3, az: 4, el: 7 }, 'inOut'],
      ...whipOut(T.bolt, { ...FRONT, width: 3.35, az: 6, el: 7 }, 40),
      ...whipIn(T.bolt, { center: [0, 0.45, 0.1], width: 4.4, az: 34, el: 28 }, -45),
      [tHeavy - 0.3, { center: [0, 0.4, 0.1], width: 4.2, az: 24, el: 25 }, 'linear'],
      [tHeavy + 0.4, { center: [0, 0.3, 0.1], width: 4.0, az: 22, el: 22 }, 'inOut'],
      ...whipOut(T.mass, { center: [0, 0.3, 0.1], width: 4.0, az: 20, el: 22 }, -40),
      ...whipIn(T.mass, { ...FRONT, width: 3.3, az: 9, el: 7 }, 45),
      [T.payoff, { ...FRONT, width: 3.0, az: 4, el: 6 }, 'linear'],
      ...whipOut(T.twist, { ...FRONT, width: 2.9, az: 1, el: 6 }, -40),
      ...whipIn(T.twist, { center: [0.15, 0.05, 0.2], width: 4.2, az: -12, el: 8 }, 45),
      [T.loop - 0.2, { center: [0.4, 0.0, 0.2], width: 4.6, az: -7, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [0.4, 0.0, 0.2], width: 4.6, az: -6, el: 8 }, 40),
      ...whipIn(T.loop, { center: [0, 0.05, 0.1], width: 4.6, az: -40, el: 15 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);
    const hops = [];
    { for (let k = 1; k < 20; k++) { const t = tShake + k / F; if (t < T.loop - 0.05) hops.push(t); } }

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      let k = 0; for (const h of hops) k += shake(t, h, 0.03, 0.3);
      k += shake(t, tBack + 0.38, 0.03, 0.3);
      s.center = [s.center[0] + k, s.center[1] + k * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([0.2, 0, 0], 3.2);

      // machine walking
      const w = walk(t);
      machine.position.set(w.x, w.y, 0); machine.rotation.set(0, 0, w.rz);

      // the glass move
      const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.end - 1.0, T.end, 'inOut');
      setOpacity(M.cab, solid); setOpacity(M.panel, solid); cabSolid.visible = solid > 0.004;
      M.cab.depthWrite = false;
      setOpacity(M.doorRing, 0.55 + 0.45 * solid / 0.94);

      // tub
      const st = tubState(t);
      tub.position.set(st.x, st.y, st.z);
      const tubGlow = 0.1 + 0.5 * pulse(t, tTub + 0.2, 0.5) + 0.35 * pulse(t, tYanking + 0.25, 0.4);
      M.tub.emissiveIntensity = tubGlow; M.tubBack.emissiveIntensity = tubGlow; M.tubRim.emissiveIntensity = tubGlow;

      // drum and laundry
      drum.rotation.z = phi(t);
      M.drum.emissive = M.drum.emissive || col('#000');
      const b = bunched(t);
      for (const p of pieces) {
        const a = pieceAngle(p, b), z = lerp(p.zS, p.zB, b);
        p.g.position.set(Math.cos(a) * R_PIECE, Math.sin(a) * R_PIECE, z); p.g.rotation.set(0, 0, a + Math.PI / 2);
      }
      M.laundry.emissiveIntensity = 0.12 + 0.45 * pulse(t, cue('problem:laundry') + 0.1, 0.45) + 0.6 * pulse(t, tSide + 0.25, 0.45) + 0.6 * pulse(t, tLump + 0.15, 0.4);

      // concrete: glows when named; fades to a ghost outline for "without it"
      const c = st.c;
      setOpacity(M.concrete, c); concreteGroup.visible = c > 0.01;
      M.concreteGhost.uniforms.uOpacity.value = 0.05 * (1 - c); M.concreteGhost.uniforms.uRim.value = 0.6 * (1 - c); ghostGroup.visible = c < 0.99;
      M.concrete.emissiveIntensity = 0.55 * pulse(t, tConcrete0 + 0.25, 0.7) + 0.55 * window01(t, tConcrete, T.mass - 0.2, 0.2, 0.3) + 0.4 * pulse(t, tMass + 0.2, 0.5) + 0.3 * pulse(t, tBack + 0.4, 0.5);
      boltGlow.forEach((g, i) => { const a = pulse(t, tBolted + 0.08 + 0.07 * i, 0.3); g.material.opacity = a; g.visible = a > 0.01; });

      // springs and dampers follow the tub
      for (const sp of springs) {
        const a = sp.tubLocal.clone().add(tub.position);
        const L = pointAt(sp.holder, a, sp.cab); sp.sp.setLength(L);
      }
      M.spring.emissiveIntensity = 0.7 * window01(t, tSprings, tSprings + 1.0, 0.15, 0.5);
      for (const d of dampers) {
        const a = d.tubLocal.clone().add(tub.position);
        pointAt(d.body, d.base, a); pointAt(d.rod, a, d.base);
      }

      // annotations: the force from the lump (orange arrow) and the tub's orbit (ring + dot)
      const front = V3(C0.x, C0.y, ZF + C0.z);
      const restY = C0.y - SAG * c + SAG;
      const forceA = (t >= tWhirls && t < T.bolt ? ramp(t, tWhirls, tWhirls + 0.3) * (1 - ramp(t, T.bolt - 0.25, T.bolt)) : 0)
        + (t >= T.mass && t < T.payoff + 0.6 ? window01(t, T.mass + 0.1, T.payoff + 0.6, 0.25, 0.3) : 0)
        + (t >= tShake && t < T.loop ? ramp(t, tShake, tShake + 0.3) : 0);
      if (forceA > 0.01) {
        const n = Math.hypot(st.wx, st.wy) || 1, ux = st.wx / n, uy = st.wy / n;
        const o = V3(tub.position.x, tub.position.y, ZF + C0.z);
        const len = 0.62 * (1 + 0.25 * pulse(t, tYanking + 0.1, 0.4) + 0.25 * pulse(t, tYank2 + 0.1, 0.4));
        force.setFromTo(o, V3(o.x + ux * len, o.y + uy * len, o.z));
        forceMat.opacity = forceA; force.visible = true;
      } else force.visible = false;
      const ringA = t >= tYanking && t < T.loop ? ramp(t, tYanking, tYanking + 0.35) * (t >= T.bolt && t < T.mass ? 0 : 1) : 0;
      traceRing.visible = traceDot.visible = centreDot.visible = ringA > 0.01;
      if (ringA > 0.01) {
        const r = Math.max(0.012, st.amp);
        traceRing.position.set(front.x, restY, front.z);
        const rk = Math.round(r * 500);
        if (traceRing.userData.rk !== rk) { traceRing.geometry.dispose(); traceRing.geometry = new THREE.TorusGeometry(rk / 500, 0.018, 10, 96); traceRing.userData.rk = rk; }
        let colr = ACC;
        if (t >= tBarely && t < tWithout) colr = GO;
        if (t >= tShake) colr = STOP;
        const boost = 1 + 0.8 * pulse(t, tBarely + 0.15, 0.45) + 0.8 * pulse(t, tSteady + 0.1, 0.45) + 0.6 * pulse(t, tShake + 0.3, 0.4);
        traceRing.material.color.copy(colr).multiplyScalar(boost); traceRing.material.opacity = ringA;
        traceDot.position.set(tub.position.x, tub.position.y, front.z + 0.01); traceDot.material.color.copy(WHITE); traceDot.material.opacity = ringA;
        centreDot.position.set(front.x, restY, front.z); centreDot.material.color.copy(colr); centreDot.material.opacity = ringA * 0.7;
      }
      // "very heavy": a downward arrow over the top block
      const downA = window01(t, tHeavy - 0.1, T.mass - 0.1, 0.2, 0.25);
      if (downA > 0.01) {
        const top = V3(tub.position.x, tub.position.y + RT + 1.05, 0.15);
        down.setFromTo(top, V3(top.x, top.y - 0.6 * ramp(t, tHeavy - 0.1, tHeavy + 0.2, 'outCubic'), top.z));
        downMat.opacity = downA;
      } else down.visible = false;
    }
    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    // the lump thumping round: a soft tick each turn while it is bunched (heavy tub), a thunk each turn without the concrete
    for (let n = 1; n < F * T.end; n++) {
      const t = n / F;
      if (t > T.problem && t < tBunch + 0.9) continue;
      if (t >= tShake && t < T.loop) continue;
      S(t, 'tick', -23, { pitch: 0.7 });
    }
    S(tConcrete0 + 0.45, 'thunk', -10);
    cutWhoosh(T.part);
    S(tDrum, 'pop', -11);
    S(tTub, 'pop', -11, { pitch: 0.9 });
    S(tSprings, 'pop', -11, { pitch: 1.1 });
    S(tSwing + 0.05, 'slide', -13, { dur: 0.7 });
    cutWhoosh(T.problem);
    S(tFast, 'turn', -13, { dur: 1.0 });
    S(tBunch + 0.05, 'slide', -12, { dur: 0.9 });
    S(tBunch + 0.95, 'thunk', -11, { pitch: 0.9 });
    S(tSide + 0.3, 'tick', -11, { pitch: 1.2 });
    S(tWhirls + 0.05, 'whoosh', -15, { dur: 0.7 });
    for (let k = 0; k < 4; k++) S(tTwenty + 0.1 + k * 0.14, 'tick', -14, { pitch: 1 + 0.12 * k });
    S(tYanking + 0.2, 'clunk', -10);
    cutWhoosh(T.bolt);
    S(tConcrete + 0.05, 'pop', -11);
    boltGlow.forEach((_, i) => S(tBolted + 0.08 + 0.07 * i, 'click', -13, { pitch: 0.9 + 0.05 * i }));
    S(tHeavy + 0.3, 'thunk', -9);
    cutWhoosh(T.mass);
    S(tYank2 + 0.1, 'whoosh', -16, { dur: 0.5 });
    S(tMass + 0.15, 'pop', -13, { pitch: 0.8 });
    S(cue('mass:shifts') + 0.3, 'ding', -11);
    S(tSteady + 0.35, 'ding', -9, { pitch: 1.19 });
    cutWhoosh(T.twist);
    S(tWithout + 0.15, 'whoosh', -13, { dur: 0.5 });
    S(tShake + 0.25, 'buzz', -12);
    hops.forEach((t, i) => S(t, 'thunk', -12 - (i % 2), { pitch: 0.85 + 0.05 * (i % 3) }));
    S(tAcross, 'slide', -13, { dur: 0.9 });
    cutWhoosh(T.loop);
    S(tBack + 0.38, 'thunk', -9);
    S(T.end - 1.0, 'whoosh', -15, { dur: 0.9 });

    return { update, sounds };
  },
};
