// Episode 023 — a dishwasher's spray arm has no motor: its tilted water jets push it round.
// Two "sets" share the stage and are joined by whip-pans:
//   tub — the bottom of a dishwasher, sliced down the middle: steel tub, a rack of plates, the spray arm on
//         its post, the sump and, under it, the pump (orange) that shoves water up the post into the arm.
//   arm — the spray arm alone, very large and drawn in glass, on its post. Water fills it from the middle,
//         races to both ends and leaves through tilted holes; the jets' kick turns it.
// The arm's angle is COMPUTED by integrating its spin speed over time (so it can speed up and slow down
// without ever jumping), and in the tub set the total turn is rounded to whole half-turns so the loop
// closes. Every jet points up and a little sideways; at +x it leans to -z, at -x to +z, so the kick on
// the arm (opposite to the jet) turns it the same way at both ends — the way the arm actually turns.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9), BLUE = glowCol(C.cold, 2.0);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, ends: cue('ends') - 0.08, tilt: cue('tilt') - 0.08,
      kick: cue('kick') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tSpinH = cue('hook:spinning') - 0.05, tNever = cue('hook:never') - 0.05, tMotor = cue('hook:motor') - 0.05;
    const tHollow = cue('part:hollow') - 0.05, tPump = cue('part:pump') - 0.05, tShoves = cue('part:shoves') - 0.05, tMiddle = cue('part:middle') - 0.05;
    const tGrabs = cue('problem:grabs') - 0.05, tTurn = cue('problem:turn') - 0.05, tGears = cue('problem:gears') - 0.05, tBelt = cue('problem:belt') - 0.05;
    const tRaces = cue('ends:races') - 0.05, tBothEnds = cue('ends:ends') - 0.05, tSprays = cue('ends:sprays') - 0.05, tHoles = cue('ends:holes') - 0.05;
    const tStraight = cue('tilt:straight') - 0.05, tTilted = cue('tilt:tilted') - 0.05, tSide = cue('tilt:side') - 0.05;
    const tKicks = cue('kick:kicks') - 0.05, tWaterK = cue('kick:water') - 0.05, tArmK = cue('kick:arm') - 0.05, tBack = cue('kick:back') - 0.05;
    const tSpins = cue('payoff:spins') - 0.05, tSprinkler = cue('payoff:sprinkler') - 0.05;
    const tFood = cue('twist:food') - 0.05, tFades = cue('twist:fades') - 0.05, tSlows = cue('twist:slows') - 0.05;
    const tDishes = cue('twist:dishes') - 0.05, tDirty = cue('twist:dirty') - 0.05;
    const tTwistTub = cue('twist:the#3') - 0.08;                    // "The arm slows" -> back to the tub
    const tWhirls = cue('loop:whirls') - 0.05;

    const setAt = (t) => (t < T.ends ? 'tub' : t < T.payoff ? 'arm' : t < T.twist ? 'tub' : t < tTwistTub ? 'arm' : 'tub');

    // ------------------------------------------------------------------ spin: speed tables, integrated
    const W0 = 2.0;                                                   // the tub arm's spin at frame 0 (rad/s)
    const omegaA = (t) => {
      if (t < T.payoff) return W0;
      if (t < T.twist) return lerp(1.1, 3.2, ramp(t, tSpins - 0.15, tSpins + 0.9, 'inOut'));
      if (t < T.loop) return lerp(3.2, 1.1, ramp(t, T.twist + 0.3, tTwistTub, 'inOut')) - 0.8 * ramp(t, tSlows - 0.05, tSlows + 0.8, 'inOut');
      return lerp(0.3, W0, ramp(t, T.loop + 0.15, T.end - 0.35, 'inOut'));
    };
    const omegaB = (t) => {
      if (t < tSprays) return 0;
      if (t < T.payoff) return 0.45 * ramp(t, tSprays + 0.2, tSprays + 1.6, 'inOut') + 1.0 * ramp(t, tArmK, tArmK + 0.9, 'inOut');
      if (t < T.twist) return 1.45;
      return 1.45 - 1.15 * ramp(t, tFades, tFades + 1.0, 'inOut');
    };
    const DT = 1 / 120, NT = Math.ceil((duration + 0.2) / DT);
    const angA = new Float64Array(NT + 2), angB = new Float64Array(NT + 2);
    for (let i = 1; i <= NT + 1; i++) {
      const tm = (i - 0.5) * DT;
      angA[i] = angA[i - 1] + omegaA(tm) * DT; angB[i] = angB[i - 1] + omegaB(tm) * DT;
    }
    const tab = (a, t) => { const x = clamp(t / DT, 0, NT), i = Math.floor(x); return lerp(a[i], a[Math.min(i + 1, NT + 1)], x - i); };
    const A_END = tab(angA, T.end), KA = (Math.max(1, Math.round(A_END / Math.PI)) * Math.PI) / A_END;
    const thetaA = (t) => -KA * tab(angA, t);                          // negative: the jets' kick turns it this way
    const thetaB = (t) => -tab(angB, t);

    // ------------------------------------------------------------------ materials
    const TUB = '#aab2bd', ARM_GREY = '#8d96a6';
    const M = {
      tub: mat.metal(TUB, 0.38, { side: THREE.DoubleSide }), tubFront: mat.metal(TUB, 0.38, { transparent: true, side: THREE.DoubleSide }), tubCut: mat.cut('#d6dbe2'),
      pump: mat.plastic(C.hot, 0.45, { side: THREE.DoubleSide }), pumpCut: mat.cut('#ffc08a'),
      plate: mat.plastic('#eef1f4', 0.3), wire: mat.metal('#c9ced6', 0.3), dirt: mat.rubber('#7a5634'),
      post: mat.metal('#9aa2ad', 0.3), impeller: mat.metal('#59616e', 0.4),
    };
    M.pump.emissive = col(C.hot); M.pump.emissiveIntensity = 0;
    const fronts = [M.tubFront];
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const planes = sectionPlanes();

    // ------------------------------------------------------------------ the spray arm (built twice)
    // local frame: the arm runs along x, its post along y; the arm's centre line is y = 0.
    function makeArm(parent, { half, wide, high, boss, holes, jetLen, bead, big }) {
      const A = { root: new THREE.Group(), half, holes, jetLen };
      parent.add(A.root);
      A.spin = new THREE.Group(); A.root.add(A.spin);
      A.mat = mat.plastic(ARM_GREY, 0.42, { transparent: true }); A.mat.emissive = col(C.accent); A.mat.emissiveIntensity = 0;
      // body: a flat bar with rounded ends, tapering a little toward the tips
      const pts = [];
      for (let i = 0; i <= 24; i++) { const a = -Math.PI / 2 + (Math.PI * i) / 24; pts.push([half - wide * 0.38 + Math.cos(a) * wide * 0.38, Math.sin(a) * wide * 0.38]); }
      for (let i = 0; i <= 24; i++) { const a = Math.PI / 2 + (Math.PI * i) / 24; pts.push([-half + wide * 0.38 + Math.cos(a) * wide * 0.38, Math.sin(a) * wide * 0.38]); }
      const shape = pts.map(([x, z]) => [x, z * (1 - 0.18 * Math.abs(x) / half) / 0.76 * 0.76]);
      const body = P.extrude(shape, high, A.mat, { bevel: high * 0.28 });
      body.geometry = P.smoothExtrusion(body.geometry);
      body.rotation.x = Math.PI / 2; A.spin.add(body);
      const hub = P.mesh(new THREE.CylinderGeometry(boss, boss * 1.08, high * 1.5, 48), A.mat); hub.position.y = -high * 0.1; A.spin.add(hub);
      A.body = [body, hub];
      // the glass shell (shown while the arm is "see-through")
      A.shellMat = mat.ghost(C.ghost, 0.04, 0.5);
      const shell = P.mesh(body.geometry, A.shellMat); shell.rotation.x = Math.PI / 2; noShadow(shell); shell.renderOrder = 6; A.spin.add(shell);
      A.shell = shell;
      // holes on the top face
      A.holeMat = mat.plastic('#2a2f38', 0.6);
      A.holeMeshes = holes.map((x) => { const h = P.mesh(new THREE.CylinderGeometry(wide * 0.12, wide * 0.12, 0.01, 20), A.holeMat); h.position.set(x, high / 2 + high * 0.28 + 0.002, 0); A.spin.add(h); return h; });
      A.top = high / 2 + high * 0.28;
      // the jet direction from each hole: up, leaning sideways (+x end leans to -z)
      const TILT = 0.5;
      A.dir = holes.map((x) => V3(0, Math.cos(TILT), -Math.sign(x) * Math.sin(TILT)));
      A.TILT = TILT;
      // water beads: jets, the inside of the arm, and (outside the spinning group) the post
      const bMat = new THREE.MeshBasicMaterial({ color: BLUE.clone().multiplyScalar(0.95), toneMapped: false });
      const NJ = big ? 12 : 10;
      A.NJ = NJ;
      A.jets = new THREE.InstancedMesh(new THREE.SphereGeometry(bead, 10, 8), bMat, holes.length * NJ);
      A.jets.frustumCulled = false; A.jets.renderOrder = 9; A.spin.add(A.jets);
      const NI = big ? 16 : 12; A.NI = NI;
      A.inside = new THREE.InstancedMesh(new THREE.SphereGeometry(bead * 1.05, 10, 8), bMat, 2 * NI);
      A.inside.frustumCulled = false; A.inside.renderOrder = 8; A.spin.add(A.inside);
      // a jitter per bead so a jet reads as spray, not as a string of pearls
      A.jit = []; for (let i = 0; i < holes.length * NJ; i++) A.jit.push([rand(i * 3 + 1) - 0.5, rand(i * 3 + 2) - 0.5, rand(i * 3 + 3)]);
      // clogs (twist): a lump of food on each hole except the innermost pair
      A.clogs = holes.map((x, k) => {
        const g = P.mesh(new THREE.SphereGeometry(wide * 0.2, 16, 12), M.dirt); g.scale.set(1.25, 0.65, 1.0); g.visible = false; A.spin.add(g); return g;
      });
      A.clogRingMat = mat.glow();
      A.clogRings = holes.map((x) => { const r = new THREE.Mesh(new THREE.TorusGeometry(wide * 0.26, wide * (big ? 0.045 : 0.05), 8, 40), A.clogRingMat); r.rotation.x = Math.PI / 2; r.position.set(x, A.top + 0.01, 0); r.renderOrder = 14; r.visible = false; A.spin.add(r); return r; });
      const dummy = new THREE.Object3D();
      // jet(k, t) = how much of jet k is running (0..1, the head of the jet from the hole)
      A.placeWater = (t, jetAmt, insideHead, flowCycles) => {
        let n = 0;
        holes.forEach((x, k) => {
          const amt = jetAmt(k);
          const d = A.dir[k];
          const side = V3(0, d.z, -d.y).multiplyScalar(1);            // perpendicular in the jet's plane
          for (let i = 0; i < NJ; i++, n++) {
            const [jx, jz, jp] = A.jit[n];
            const u = (((i / NJ + jp * 0.35 / NJ + flowCycles.jet * t / T.end + k * 0.137) % 1) + 1) % 1;
            if (u > amt || amt < 0.02) { dummy.position.set(0, -50, 0); dummy.scale.setScalar(1e-4); }
            else {
              const s = u * jetLen;
              dummy.position.set(x + jx * 0.16 * s * 0.35, A.top, 0).addScaledVector(d, s).addScaledVector(side, jz * 0.14 * s * 0.5);
              dummy.scale.setScalar(Math.max(1e-4, Math.min(u / 0.06, 1) * (1 - 0.55 * u) * Math.min(1, (amt - u) / 0.05 + 0.4)));
            }
            dummy.updateMatrix(); A.jets.setMatrixAt(n, dummy.matrix);
          }
        });
        A.jets.instanceMatrix.needsUpdate = true;
        // inside: from the middle out to both ends
        for (let s = 0; s < 2; s++) for (let i = 0; i < NI; i++) {
          const u = (((i / NI + flowCycles.inside * t / T.end + s * 0.5 / NI) % 1) + 1) % 1;
          const vis = u <= insideHead && insideHead > 0.01;
          dummy.position.set((s ? -1 : 1) * u * (half - wide * 0.3), 0, 0);
          dummy.scale.setScalar(vis ? Math.min(1, u / 0.05 + 0.2) : 1e-4);
          dummy.updateMatrix(); A.inside.setMatrixAt(s * NI + i, dummy.matrix);
        }
        A.inside.instanceMatrix.needsUpdate = true;
      };
      return A;
    }
    // per-stream bead speeds chosen as whole cycles over the video, so the water loops exactly
    const cycles = (len, speed) => Math.max(1, Math.round((speed * T.end) / len));

    // ================================================================== TUB SET
    const tub = new THREE.Group(); scene.add(tub);
    const TW = 1.3, TD = 1.1, TH = 1.75, WT = 0.06;
    // walls: back half solid (clipped), front half as glass (and solid at the start and end of the loop)
    const wall = (w, h, d, x, y, z) => {
      const back = P.box(w, h, d, withClip(mat.metal(TUB, 0.38, { side: THREE.DoubleSide }), planes.back), 0.01); back.position.set(x, y, z); tub.add(back);
      const front = P.box(w, h, d, withClip(M.tubFront, planes.front), 0.01); front.position.set(x, y, z); tub.add(front);
      const g = noShadow(P.box(w, h, d, ghost, 0.01)); g.position.set(x, y, z); g.renderOrder = 2;
      tub.add(g);
    };
    { // back wall (no front copy needed beyond the door) and the door
      const b = P.box(2 * TW + 2 * WT, TH + WT, WT, M.tub, 0.01); b.position.set(0, (TH - WT) / 2, -TD - WT / 2); tub.add(b);
      const door = P.box(2 * TW + 2 * WT, TH + WT, WT, M.tubFront, 0.01); door.position.set(0, (TH - WT) / 2, TD + WT / 2); tub.add(door);
      const dg = noShadow(P.box(2 * TW + 2 * WT, TH + WT, WT, ghost, 0.01)); dg.position.copy(door.position); dg.renderOrder = 2; tub.add(dg);
    }
    wall(WT, TH + WT, 2 * TD + 2 * WT, -TW - WT / 2, (TH - WT) / 2, 0);
    wall(WT, TH + WT, 2 * TD + 2 * WT, TW + WT / 2, (TH - WT) / 2, 0);
    // floor with the sump opening
    const SR = 0.27;
    {
      const outline = P.roundRect(-TW - WT, -TD - WT, TW + WT, TD + WT, 0.02, 2);
      const mk = (m) => { const f = P.extrude(outline, WT, m, { holes: [P.circlePts(0, 0, SR + 0.05, 64)], bevel: 0.005 }); f.rotation.x = Math.PI / 2; f.position.y = -WT / 2; return f; };
      tub.add(mk(withClip(mat.metal(TUB, 0.38, { side: THREE.DoubleSide }), planes.back)));
      tub.add(mk(withClip(M.tubFront, planes.front)));
      const g = noShadow(mk(ghost)); g.renderOrder = 2; tub.add(g);
    }
    // cut faces of the sliced walls and floor (z = 0)
    tub.add(P.cutFace([[-TW - WT, -WT, -TW, TH], [TW, -WT, TW + WT, TH], [-TW, -WT, -SR - 0.05, 0], [SR + 0.05, -WT, TW, 0]], M.tubCut, 0.001));
    // the sump (a bowl in the floor) and the pump under it, sliced
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    const halfLathe = (parent, pts, back, cutM, front, seg = 96) => {
      parent.add(P.latheCut(pts, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: seg }));
      if (front) { const f = P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI), front); parent.add(f); }
      const g = noShadow(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI), ghost)); g.renderOrder = 2; parent.add(g);
    };
    halfLathe(tub, [[SR + 0.03, 0.0], [SR + 0.07, 0.0], [SR + 0.07, -0.37], [SR + 0.03, -0.37]], mat.metal(TUB, 0.62, { side: THREE.DoubleSide }), M.tubCut, M.tubFront);
    const pumpFront = mat.plastic(C.hot, 0.45, { transparent: true, side: THREE.DoubleSide }); fronts.push(pumpFront);
    halfLathe(tub, [[0.1, -0.36], [0.46, -0.36], [0.5, -0.4], [0.5, -0.8], [0.46, -0.84], [0.0, -0.84], [0.0, -0.78], [0.42, -0.78], [0.44, -0.76], [0.44, -0.44], [0.42, -0.42], [0.1, -0.42]], M.pump, M.pumpCut, pumpFront);
    // pipe from the pump up to the arm (glass, tinted with the water's colour)
    const pipeMat = mat.ghost(C.cold, 0.05, 0.55);
    { const p = P.mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.72, 32, 1, true), pipeMat); p.position.y = -0.36 + 0.36 - 0.0; p.position.y = -0.06; noShadow(p); p.renderOrder = 3; tub.add(p); }
    // impeller (spins fast; whole, in front of the cut)
    const impeller = new THREE.Group(); impeller.position.y = -0.62; tub.add(impeller);
    { impeller.add(P.mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.3, 24), M.impeller));
      for (let i = 0; i < 6; i++) { const b = P.box(0.3, 0.26, 0.035, M.impeller, 0.01); const a = (i / 6) * Math.PI * 2; b.position.set(Math.cos(a) * 0.2, 0, -Math.sin(a) * 0.2); b.rotation.y = a; impeller.add(b); } }
    // the post and its collar (fixed)
    const ARM_Y = 0.32;
    { const c = P.mesh(new THREE.CylinderGeometry(0.11, 0.13, 0.12, 40), M.post); c.position.y = ARM_Y - 0.15; tub.add(c); }
    // rack and plates
    for (const z of [-0.12, -0.62]) { const r = P.tube([[-1.15, 0.74, z], [1.15, 0.74, z]], 0.018, M.wire); tub.add(r); }
    const plates = [];
    const PL = [-0.78, -0.26, 0.26, 0.78];
    PL.forEach((x, i) => {
      const g = new THREE.Group(); g.position.set(x, 1.18, -0.37); g.rotation.z = Math.PI / 2 + 0.08 * (i % 2 ? 1 : -1); tub.add(g);
      const p = P.mesh(new THREE.CylinderGeometry(0.42, 0.33, 0.035, 56), M.plate); g.add(p);
      const spots = [];
      for (let j = 0; j < 4; j++) {
        const sp = P.mesh(new THREE.SphereGeometry(0.045 + 0.02 * rand(i * 9 + j), 12, 8), M.dirt); sp.scale.set(1, 0.35, 1);
        const a = rand(i * 17 + j * 5) * Math.PI * 2, r = 0.08 + 0.2 * rand(i * 13 + j * 7);
        sp.position.set(Math.cos(a) * r, 0.022, Math.sin(a) * r); g.add(sp); spots.push(sp);
      }
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.43, 0.018, 8, 64), mat.glow()); rim.rotation.x = Math.PI / 2; rim.renderOrder = 13; g.add(rim);
      plates.push({ g, spots, rim });
    });
    // the arm
    const HOLES_A = [-1.0, -0.8, -0.6, -0.4, 0.4, 0.6, 0.8, 1.0];
    const armA = makeArm(tub, { half: 1.12, wide: 0.22, high: 0.07, boss: 0.15, holes: HOLES_A, jetLen: 0.86, bead: 0.022, big: false });
    armA.root.position.y = ARM_Y;
    // the post's water (world, fixed): from the pump up to the arm's middle
    const postBeads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.03, 10, 8), new THREE.MeshBasicMaterial({ color: BLUE.clone(), toneMapped: false }), 12);
    postBeads.frustumCulled = false; postBeads.renderOrder = 8; tub.add(postBeads);
    const POST_Y0 = -0.6, POST_Y1 = ARM_Y;
    // annotations in the tub set
    const pulseRingMat = mat.glow();
    const pulseRing = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.022, 8, 48), pulseRingMat); pulseRing.rotation.x = Math.PI / 2; pulseRing.renderOrder = 14; tub.add(pulseRing);
    const jointMat = mat.glow();
    const joint = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.016, 8, 64), jointMat); joint.rotation.x = Math.PI / 2; joint.position.y = ARM_Y - 0.085; joint.renderOrder = 14; tub.add(joint);
    // things that are NOT there: a motor (hook), gears and a belt (problem) — each crossed out in red
    const xMark = (size) => {
      const g = new THREE.Group(); const m1 = mat.glow(), m2 = mat.glow();
      for (const a of [Math.PI / 4, -Math.PI / 4]) {
        const b = new THREE.Mesh(new THREE.BoxGeometry(size, size * 0.13, 0.02), m1); b.rotation.z = a; b.renderOrder = 15; g.add(b);
        const c = new THREE.Mesh(new THREE.BoxGeometry(size * 0.85, size * 0.045, 0.025), m2); c.rotation.z = a; c.renderOrder = 16; g.add(c);
      }
      g.set = (o) => { m1.color.copy(RED); m1.opacity = o; m2.color.set('#ffffff').multiplyScalar(1.2); m2.opacity = o; g.visible = o > 0.01; };
      return g;
    };
    const notMat = mat.ghost('#dfe6f0', 0.32, 0.8);
    const motor = new THREE.Group(); tub.add(motor);
    { const body = P.mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 40), notMat); motor.add(body);
      const sh = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.22, 16), notMat); sh.position.y = 0.28; motor.add(sh);
      for (let i = 0; i < 6; i++) { const f = P.box(0.02, 0.3, 0.08, notMat, 0.005); const a = (i / 6) * Math.PI * 2; f.position.set(Math.cos(a) * 0.2, 0, Math.sin(a) * 0.2); f.rotation.y = -a; motor.add(f); }
      noShadow(motor); }
    const motorX = xMark(0.62); motor.add(motorX); motorX.position.z = 0.25;
    const gear = new THREE.Group(); tub.add(gear);
    const gearSpin = new THREE.Group(); gear.add(gearSpin);
    { const gp = P.gearPts({ teeth: 12, rOuter: 0.22, rRoot: 0.18, toothFrac: 0.5 }); const g = P.extrude(gp, 0.05, notMat, { holes: [P.circlePts(0, 0, 0.06, 24)], bevel: 0.005 }); gearSpin.add(noShadow(g)); }
    const gearX = xMark(0.5); gear.add(gearX); gearX.position.z = 0.06;
    const belt = new THREE.Group(); tub.add(belt);
    { const pts = []; for (let i = 0; i <= 48; i++) { const a = (i / 48) * Math.PI * 2; pts.push(V3(Math.cos(a) * 0.3, Math.sin(a) * 0.12, 0)); }
      const b = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, true), 96, 0.022, 8, true), notMat); belt.add(noShadow(b));
      for (const x of [-0.24, 0.24]) { const w = P.mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.05, 32), notMat); w.rotation.x = Math.PI / 2; w.position.x = x * 0.75; belt.add(noShadow(w)); } }
    const beltX = xMark(0.5); belt.add(beltX); beltX.position.z = 0.06;
    // green "it spins itself" ring with arrowheads (payoff), red "slows" ring (twist)
    const spinRingMat = mat.glow();
    const spinRing = new THREE.Group(); spinRing.position.y = ARM_Y + 0.02; tub.add(spinRing);
    { const R = 1.22;
      for (let s = 0; s < 2; s++) {
        const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.022, 8, 96, Math.PI * 0.62), spinRingMat); arc.rotation.x = Math.PI / 2; arc.rotation.z = s * Math.PI; arc.renderOrder = 14; spinRing.add(arc);
        // arrowhead at the arc's leading end, pointing the way the arm turns
        const ae = s * Math.PI + Math.PI * 0.62;                       // the arc's leading end (it runs from s*pi for 0.62 pi)
        const head = new THREE.Mesh(new THREE.ConeGeometry(0.075, 0.2, 20), spinRingMat); head.renderOrder = 14;
        // after rotation.x = pi/2 the arc's (cos a, sin a) is (x, z); the arm turns so that +x moves toward +z (a grows)
        const p = V3(Math.cos(ae) * R, 0, Math.sin(ae) * R), tng = V3(-Math.sin(ae), 0, Math.cos(ae));
        head.position.copy(p).addScaledVector(tng, 0.05); head.quaternion.setFromUnitVectors(V3(0, 1, 0), tng); spinRing.add(head);
      } }
    const slowRingMat = mat.glow();
    const slowRing = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.026, 8, 128), slowRingMat); slowRing.rotation.x = Math.PI / 2; slowRing.position.y = ARM_Y + 0.02; slowRing.renderOrder = 14; tub.add(slowRing);

    const jetSpeedA = cycles(armA.jetLen, 1.6), insideSpeedA = cycles(1.1, 1.2);
    const POST_CYC = cycles(POST_Y1 - POST_Y0, 1.0);

    // ================================================================== ARM SET
    const armSet = new THREE.Group(); scene.add(armSet);
    const HOLES_B = [-1.48, -1.18, -0.88, -0.58, 0.58, 0.88, 1.18, 1.48];
    const armB = makeArm(armSet, { half: 1.62, wide: 0.34, high: 0.11, boss: 0.24, holes: HOLES_B, jetLen: 1.15, bead: 0.034, big: true });
    { const p = P.mesh(new THREE.CylinderGeometry(0.13, 0.15, 1.2, 40), M.post); p.position.y = -0.78; armSet.add(p);
      const c = P.mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.1, 40), M.post); c.position.y = -0.2; armSet.add(c); }
    const jetSpeedB = cycles(armB.jetLen, 1.1), insideSpeedB = cycles(1.6, 1.0);
    // "straight up" (a dashed white line), the tilt angle (yellow arc), "to the side" (yellow arrow) at the +x end hole
    const KH = 7;                                                      // index of the +1.48 hole
    const hb = V3(HOLES_B[KH], armB.top, 0);
    const dashMat = mat.glow();
    const dash = new THREE.Group(); armB.spin.add(dash);
    for (let i = 0; i < 6; i++) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 10), dashMat); s.position.set(hb.x, hb.y + 0.12 + i * 0.17, 0); s.renderOrder = 15; dash.add(s); }
    const arcMat = mat.glow();
    const tiltArc = new THREE.Mesh(new THREE.TorusGeometry(0.55, 0.02, 8, 48, armB.TILT), arcMat);
    // arc in the y-z plane at the hole, from straight up (+y) to the jet (leaning to -z): in its own plane it
    // spans [pi/2 - tilt, pi/2]; then its x axis is turned onto -z
    tiltArc.rotation.set(0, Math.PI / 2, Math.PI / 2 - armB.TILT); tiltArc.position.copy(hb); tiltArc.renderOrder = 15; armB.spin.add(tiltArc);
    const sideArrowMat = mat.glow();
    const sideArrow = P.arrow(sideArrowMat, { shaft: 0.022, head: 0.07, headLength: 0.16 }); sideArrow.traverse((m) => { m.renderOrder = 15; }); armB.spin.add(sideArrow);
    // kick arrows: the water's way (blue, along the end jets), the arm's way (yellow, the opposite side)
    const waterArrowMat = mat.glow(), armArrowMat = mat.glow();
    const waterArrows = [0, 7].map(() => { const a = P.arrow(waterArrowMat, { shaft: 0.03, head: 0.09, headLength: 0.2 }); a.traverse((m) => { m.renderOrder = 15; }); armB.spin.add(a); return a; });
    const armArrows = [0, 7].map(() => { const a = P.arrow(armArrowMat, { shaft: 0.04, head: 0.11, headLength: 0.24 }); a.traverse((m) => { m.renderOrder = 15; }); armB.spin.add(a); return a; });
    // fill of the arm's two ends (glow when the water reaches them)
    const endMat = mat.glow();
    const endRings = [-1, 1].map((s) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.025, 8, 40), endMat); r.position.set(s * 1.45, 0, 0); r.rotation.y = Math.PI / 2; r.renderOrder = 14; armB.spin.add(r); return r; });
    const holeRingMat = mat.glow();
    const holeRings = HOLES_B.map((x) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.016, 8, 32), holeRingMat); r.rotation.x = Math.PI / 2; r.position.set(x, armB.top + 0.012, 0); r.renderOrder = 14; armB.spin.add(r); return r; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['NO MOTOR.'], ['NO ', ['GEARS.', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:motor') + 0.3, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Pump', color: C.hot, anchor: () => V3(0.42, -0.62, 0.12), at: [800, 1150], from: tPump, to: T.problem - 0.1 });
    overlay.label({ text: 'Holes', anchor: () => { armB.spin.updateMatrixWorld(true); return armB.spin.localToWorld(V3(HOLES_B[6], armB.top, 0)); }, at: [760, 470], from: tHoles, to: T.tilt + 0.5 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0, 0.48, 0], width: 3.75, az: -22, el: 16 };
    const shots = [
      [0, OPEN],
      [tSpinH + 0.2, { center: [0, 0.45, 0], width: 3.6, az: -16, el: 18 }, 'inOut'],
      [T.part, { center: [0, 0.42, 0], width: 3.5, az: -12, el: 19 }, 'inOut'],
      [tHollow + 0.4, { center: [0, 0.28, 0], width: 2.85, az: -18, el: 24 }, 'inOut'],
      [tPump + 0.2, { center: [0.05, -0.05, 0], width: 2.9, az: -24, el: 14 }, 'inOut'],
      [tMiddle + 0.1, { center: [0.05, 0.1, 0], width: 2.9, az: -20, el: 18 }, 'inOut'],
      [tGrabs + 0.3, { center: [0, 0.22, 0], width: 2.4, az: -10, el: 22 }, 'inOut'],
      [tGears, { center: [0, 0.2, 0], width: 2.5, az: -4, el: 20 }, 'inOut'],
      ...whipOut(T.ends, { center: [0, 0.2, 0], width: 2.55, az: -2, el: 20 }, 40),
      ...whipIn(T.ends, { center: [0, 0.05, 0], width: 3.9, az: -30, el: 36 }, -45),
      [tSprays, { center: [0.15, 0.25, 0], width: 3.7, az: -22, el: 30 }, 'inOut'],
      [tHoles + 0.2, { center: [0.55, 0.38, 0], width: 3.3, az: -8, el: 26 }, 'inOut'],
      [T.tilt + 0.2, { center: [0.7, 0.42, 0], width: 3.2, az: -2, el: 24 }, 'inOut'],
      [tStraight + 0.1, { center: [1.48, 0.62, 0], width: 2.3, az: 70, el: 10 }, 'inOut'],
      [tTilted + 0.1, { center: [1.48, 0.6, 0], width: 2.05, az: 76, el: 9 }, 'inOut'],
      [T.kick, { center: [1.4, 0.58, 0], width: 2.1, az: 74, el: 10 }, 'inOut'],
      [tWaterK + 0.3, { center: [0, 0.35, 0], width: 4.4, az: 20, el: 40 }, 'inOut'],
      [tArmK + 0.6, { center: [0, 0.25, 0], width: 4.5, az: 8, el: 52 }, 'inOut'],
      ...whipOut(T.payoff, { center: [0, 0.25, 0], width: 4.5, az: 6, el: 54 }, -40),
      ...whipIn(T.payoff, { center: [0, 0.5, 0], width: 3.6, az: -14, el: 22 }, 45),
      [tSpins + 0.5, { center: [0, 0.48, 0], width: 3.45, az: -8, el: 34 }, 'inOut'],
      [tSprinkler + 0.3, { center: [0, 0.55, -0.05], width: 3.4, az: -4, el: 50 }, 'inOut'],
      ...whipOut(T.twist, { center: [0, 0.55, -0.05], width: 3.4, az: -3, el: 51 }, 40),
      ...whipIn(T.twist, { center: [0, 0.2, 0], width: 4.2, az: -10, el: 48 }, -45),
      [tFood + 0.4, { center: [0.2, 0.2, 0], width: 3.7, az: -14, el: 44 }, 'inOut'],
      ...whipOut(tTwistTub, { center: [0.2, 0.2, 0], width: 3.6, az: -16, el: 43 }, -40),
      ...whipIn(tTwistTub, { center: [0, 0.35, 0], width: 3.2, az: -10, el: 26 }, 45),
      [tDishes, { center: [0, 0.75, -0.2], width: 3.2, az: -18, el: 22 }, 'inOut'],
      [tDirty + 0.2, { center: [0, 0.95, -0.3], width: 2.9, az: -22, el: 18 }, 'inOut'],
      [T.loop + 0.2, { center: [0, 0.8, -0.2], width: 3.2, az: -22, el: 17 }, 'inOut'],
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);
    // in the arm set the camera turns with the arm until the kick, so the close-ups hold still
    const follow = (t) => (t < T.payoff ? 1 - ramp(t, tArmK - 0.1, tArmK + 0.7, 'inOut') : 0);

    // ------------------------------------------------------------------ per-frame
    const dummy = new THREE.Object3D();
    function update(t) {
      const set = setAt(t);
      tub.visible = set === 'tub'; armSet.visible = set === 'arm';
      stage.floor.position.y = set === 'tub' ? -0.9 : -1.4;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      if (set === 'arm') {                                             // turn the shot with the arm (shot keys are in the arm's frame)
        const f = follow(t) * thetaB(t), c = Math.cos(f), sn = Math.sin(f), [cx, cy, cz] = s.center;
        s.az += f * 180 / Math.PI; s.center = [cx * c + cz * sn, cy, -cx * sn + cz * c];
      }
      const sh = shake(t, tGears + 0.25, 0.02, 0.3) + shake(t, tBelt + 0.25, 0.02, 0.3) + shake(t, tFood + 0.3, 0.025, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (set === 'tub') {
        stage.aimKey([0, 0.4, 0], 2.4, [3.5, 7.5, 5.5]);
        // the glass move
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
        fronts.forEach((m) => setOpacity(m, solid));
        impeller.rotation.y = -t * 14;
        // the arm: spins; see-through from "hollow" until the cut
        armA.spin.rotation.y = thetaA(t);
        const see = t < T.ends ? ramp(t, tHollow - 0.05, tHollow + 0.4, 'inOut') : 0;
        setOpacity(armA.mat, 1 - 0.72 * see); armA.shellMat.uniforms.uOpacity.value = 0.04 * see; armA.shellMat.uniforms.uRim.value = 0.5 * see; armA.shell.visible = see > 0.01;
        armA.mat.emissive.copy(col(C.cold)); armA.mat.emissiveIntensity = 0.35 * pulse(t, tMiddle + 0.15, 0.6);
        // clogs (twist, after the cut back): the lumps are already on the outer holes; they fly off on the loop
        const clogOn = t >= tTwistTub ? 1 - ramp(t, T.loop + 0.05, T.loop + 0.45, 'inQuad') : 0;
        const clogged = (k) => k !== 3 && k !== 4;
        armA.holes.forEach((x, k) => {
          const c = armA.clogs[k], on = clogged(k) ? clogOn : 0;
          c.visible = on > 0.01; c.position.set(x, armA.top + 0.01 + 0.5 * (1 - on), 0); c.scale.set(1.25 * on + 1e-3, 0.65 * on + 1e-3, on + 1e-3);
          const r = armA.clogRings[k]; r.visible = on > 0.01; r.scale.setScalar(1 + 0.3 * pulse(t, tSlows + 0.15, 0.6));
        });
        armA.clogRingMat.color.copy(RED); armA.clogRingMat.opacity = 0.85 * clogOn;
        const jetAmt = (k) => {
          if (t >= tTwistTub && t < T.loop + 0.2) return clogged(k) ? 0 : 1;
          if (t >= T.loop) return clogged(k) ? ramp(t, T.loop + 0.25, T.loop + 0.75, 'linear') : 1;
          return 1;
        };
        armA.placeWater(t, jetAmt, see > 0.01 ? 1 : 0, { jet: jetSpeedA, inside: insideSpeedA });
        armA.inside.visible = see > 0.01;
        // the post's water
        for (let i = 0; i < 12; i++) {
          const u = (((i / 12 + POST_CYC * t / T.end) % 1) + 1) % 1;
          dummy.position.set(0, lerp(POST_Y0, POST_Y1 - 0.05, u), 0); dummy.scale.setScalar(Math.min(1, u / 0.08 + 0.2, (1 - u) / 0.08 + 0.2));
          dummy.updateMatrix(); postBeads.setMatrixAt(i, dummy.matrix);
        }
        postBeads.instanceMatrix.needsUpdate = true;
        // pump: glows on "pump"; a ring of water travels up the post on "shoves ... middle"
        M.pump.emissiveIntensity = 0.45 * (t < T.ends ? window01(t, tPump - 0.05, T.problem, 0.2, 0.4) : 0);
        pumpFront.color.copy(col(C.hot));
        const up = t < T.ends ? ramp(t, tShoves, tMiddle + 0.1, 'inOut') : -1;
        pulseRing.visible = up > 0 && up < 1; pulseRingMat.color.copy(BLUE); pulseRingMat.opacity = Math.sin(Math.PI * clamp(up)) * 0.95 + 0.0;
        pulseRing.position.y = lerp(-0.42, ARM_Y, clamp(up)); pulseRing.scale.setScalar(1 + 0.4 * Math.sin(Math.PI * clamp(up)));
        // the joint: nothing grabs the arm, it just sits on the post
        const j = t < T.ends ? window01(t, tGrabs - 0.05, tGears - 0.15, 0.2, 0.3) : 0;
        jointMat.color.copy(YEL); jointMat.opacity = j * (0.7 + 0.3 * pulse(t, tGrabs + 0.2, 0.5)); joint.visible = j > 0.01;
        // the motor, gears and belt that are not there
        const mIn = t < T.part + 0.9 ? window01(t, tNever - 0.05, T.part + 0.8, 0.25, 0.4) : 0;
        motor.visible = mIn > 0.01; motor.position.set(0.0, 0.78 - 0.4 * (1 - ramp(t, tNever - 0.05, tNever + 0.4, 'outBack')), 0.62);
        motor.scale.setScalar(Math.max(0.01, mIn));
        motorX.set(t < T.part + 0.9 ? ramp(t, tMotor + 0.15, tMotor + 0.3, 'outBack') * mIn : 0);
        motorX.quaternion.copy(camera.quaternion);
        const gIn = t < T.ends ? window01(t, tGears - 0.05, T.ends - 0.05, 0.2, 0.25) : 0;
        gear.visible = gIn > 0.01; gear.position.set(0.6, 0.78, 0.6); gear.scale.setScalar(Math.max(0.01, gIn)); gear.quaternion.copy(camera.quaternion);
        gearSpin.rotation.z = 0.6 * ramp(t, tGears, tGears + 0.4, 'outCubic');
        gearX.set(gIn * ramp(t, tGears + 0.2, tGears + 0.35, 'outBack'));
        const bIn = t < T.ends ? window01(t, tBelt - 0.05, T.ends - 0.05, 0.2, 0.25) : 0;
        belt.visible = bIn > 0.01; belt.position.set(-0.6, 0.78, 0.6); belt.scale.setScalar(Math.max(0.01, bIn)); belt.quaternion.copy(camera.quaternion);
        beltX.set(bIn * ramp(t, tBelt + 0.2, tBelt + 0.35, 'outBack'));
        // payoff: the green ring; twist: the red ring
        const g = t >= T.payoff && t < T.twist ? window01(t, tSpins - 0.05, T.twist, 0.25, 0.2) : 0;
        spinRingMat.color.copy(GREEN); spinRingMat.opacity = g * (0.75 + 0.25 * pulse(t, tSpins + 0.25, 0.6)); spinRing.visible = g > 0.01;
        spinRing.rotation.y = thetaA(t) * 0.35;
        const r = t >= tTwistTub && t < T.loop ? window01(t, tSlows - 0.05, T.loop, 0.2, 0.3) : 0;
        slowRingMat.color.copy(RED); slowRingMat.opacity = r * (0.6 + 0.4 * pulse(t, tSlows + 0.2, 0.6)); slowRing.visible = r > 0.01;
        // the plates: dirt shows on "dishes", the rims turn red on "dirty"; all clean again on the loop
        const dirt = t >= tTwistTub ? ramp(t, tDishes - 0.1, tDishes + 0.35, 'outBack') * (1 - ramp(t, T.loop + 0.3, T.loop + 1.1, 'inOut')) : 0;
        const rimO = t >= tTwistTub ? window01(t, tDirty - 0.05, T.loop + 0.4, 0.2, 0.3) : 0;
        plates.forEach((p, i) => {
          p.spots.forEach((sp, j) => { const d = clamp(dirt * 1.3 - 0.1 * j); sp.visible = d > 0.01; sp.scale.set(d, 0.35 * d + 1e-3, d); });
          p.rim.material.color.copy(RED); p.rim.material.opacity = rimO * (0.75 + 0.25 * pulse(t, tDirty + 0.15 + 0.06 * i, 0.5)); p.rim.visible = rimO > 0.01;
        });
      } else {
        stage.aimKey([0, 0, 0], 2.4, [3.0, 7.5, 6.0]);
        armB.spin.rotation.y = thetaB(t);
        setOpacity(armB.mat, 0.3); armB.shellMat.uniforms.uOpacity.value = 0.05; armB.shellMat.uniforms.uRim.value = 0.55; armB.shell.visible = true;
        armB.mat.emissive.copy(col(C.accent)); armB.mat.emissiveIntensity = 0;
        // water: the arm fills from the middle on "races", the jets start on "sprays" (from the middle out)
        const inHead = t < T.payoff ? ramp(t, tRaces - 0.1, tBothEnds + 0.15, 'inOut') : 1;
        const clogged = (k) => k !== 3 && k !== 4;
        const landAt = (k) => tFood + 0.06 * Math.abs(k - 3.5);
        const jetAmt = (k) => {
          if (t < T.payoff) { const st = tSprays + 0.09 * (Math.abs(HOLES_B[k]) - 0.58) / 0.3; return ramp(t, st, st + 0.5, 'linear'); }
          if (!clogged(k)) return 1;
          return 1 - ramp(t, landAt(k) + 0.25, landAt(k) + 0.55, 'inOut');
        };
        armB.placeWater(t, jetAmt, inHead, { jet: jetSpeedB, inside: insideSpeedB });
        armB.inside.visible = true;
        // the ends light up when the water gets there
        const e = t < T.payoff ? pulse(t, tBothEnds + 0.2, 0.7) : 0;
        endMat.color.copy(BLUE); endMat.opacity = e; endRings.forEach((r) => { r.visible = e > 0.02; r.scale.setScalar(1 + 0.3 * (1 - e)); });
        // "rows of holes"
        const h = t < T.payoff ? window01(t, tHoles - 0.05, T.tilt + 0.4, 0.15, 0.3) : 0;
        holeRingMat.color.copy(YEL); holeRingMat.opacity = h * (0.7 + 0.3 * pulse(t, tHoles + 0.15, 0.5));
        holeRings.forEach((r, k) => { r.visible = h > 0.01; r.scale.setScalar(1 + 0.5 * pulse(t, tHoles + 0.05 + 0.04 * Math.abs(k - 3.5), 0.4)); });
        // straight up (white dashes), the tilt (yellow arc), to the side (yellow arrow)
        const sU = t < T.payoff ? window01(t, tStraight - 0.05, T.kick - 0.1, 0.2, 0.25) : 0;
        dashMat.color.set('#ffffff').multiplyScalar(1.3); dashMat.opacity = sU * (1 - 0.4 * ramp(t, tTilted, tTilted + 0.3)); dash.visible = sU > 0.01;
        const tA = t < T.payoff ? window01(t, tTilted - 0.05, T.kick - 0.1, 0.15, 0.25) : 0;
        arcMat.color.copy(YEL); arcMat.opacity = tA; tiltArc.visible = tA > 0.01;
        tiltArc.scale.setScalar(0.4 + 0.6 * ramp(t, tTilted - 0.05, tTilted + 0.3, 'outCubic'));
        const sA = t < T.payoff ? window01(t, tSide - 0.05, T.kick - 0.1, 0.15, 0.25) : 0;
        sideArrowMat.color.copy(YEL); sideArrowMat.opacity = sA;
        { const top = hb.clone().addScaledVector(armB.dir[KH], 0.85); sideArrow.setFromTo(top, top.clone().add(V3(0, 0, -0.42)), Math.max(0.02, ramp(t, tSide - 0.05, tSide + 0.3, 'outCubic'))); sideArrow.visible = sA > 0.01; }
        // the kick: the water's way (blue) along the end jets, the arm's way (yellow) opposite
        const wA = t < T.payoff ? window01(t, tWaterK - 0.1, T.payoff, 0.2, 0.2) : 0;
        waterArrowMat.color.copy(BLUE.clone().multiplyScalar(1.05)); waterArrowMat.opacity = wA;
        [0, 7].forEach((k, i) => {
          const p0 = V3(HOLES_B[k], armB.top, 0).addScaledVector(armB.dir[k], 0.25);
          waterArrows[i].setFromTo(p0, p0.clone().addScaledVector(armB.dir[k], 0.85), Math.max(0.02, ramp(t, tWaterK - 0.1, tWaterK + 0.35, 'outCubic'))); waterArrows[i].visible = wA > 0.01;
        });
        const aK = t < T.payoff ? window01(t, tArmK - 0.1, T.payoff, 0.2, 0.2) : (t >= T.twist ? window01(t, T.twist + 0.25, tTwistTub, 0.2, 0.15) : 0);
        const aLen = t < T.payoff ? ramp(t, tArmK - 0.1, tBack + 0.2, 'outCubic') : (1 - 0.7 * ramp(t, tFades - 0.05, tFades + 0.6, 'inOut'));
        armArrowMat.color.copy(YEL); armArrowMat.opacity = aK * (t >= T.twist ? 1 - 0.6 * ramp(t, tFades, tFades + 0.6) : 1);
        [0, 7].forEach((k, i) => {
          const sx = Math.sign(HOLES_B[k]);
          const p0 = V3(sx * 1.45, 0, sx * 0.3);
          armArrows[i].setFromTo(p0, p0.clone().add(V3(0, 0, sx * 0.75)), Math.max(0.02, aLen)); armArrows[i].visible = aK > 0.01;
        });
        // twist: food falls onto the outer holes and clogs them (red rings)
        let clogRing = 0;
        armB.holes.forEach((x, k) => {
          const c = armB.clogs[k];
          if (t < T.twist || !clogged(k)) { c.visible = false; armB.clogRings[k].visible = false; return; }
          const f = ramp(t, landAt(k) - 0.35, landAt(k), 'inQuad');
          c.visible = f > 0.001; c.position.set(x, armB.top + 0.02 + 1.4 * (1 - f), 0);
          const sq = 1 + 0.25 * pulse(t, landAt(k) + 0.05, 0.25);
          c.scale.set(1.25 * sq, 0.65 / sq, 1.0 * sq);
          const r = ramp(t, landAt(k), landAt(k) + 0.15, 'outBack'); armB.clogRings[k].visible = r > 0.01; armB.clogRings[k].scale.setScalar(Math.max(0.01, r)); clogRing = 1;
        });
        armB.clogRingMat.color.copy(RED); armB.clogRingMat.opacity = 0.9 * clogRing;
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tSpinH + 0.05, 'whoosh', -17, { dur: 0.5 });
    SND(tNever + 0.2, 'pop', -13, { pitch: 0.9 });
    SND(tMotor + 0.25, 'buzz', -14, { pitch: 1.0 });
    SND(tHollow + 0.1, 'shimmer', -16);
    SND(tPump + 0.1, 'pop', -12, { pitch: 1.0 });
    SND(tShoves + 0.05, 'slide', -15, { dur: 0.8 });
    SND(tMiddle + 0.2, 'tick', -13, { pitch: 1.3 });
    SND(tGrabs + 0.2, 'tick', -14, { pitch: 1.0 });
    SND(tGears + 0.3, 'buzz', -14, { pitch: 1.0 });
    SND(tBelt + 0.3, 'buzz', -14, { pitch: 1.1 });
    cutWhoosh(T.ends);
    SND(tRaces + 0.05, 'slide', -15, { dur: 0.9 });
    SND(tBothEnds + 0.2, 'click', -13, { pitch: 1.2 });
    SND(tSprays + 0.05, 'whoosh', -15, { dur: 0.6 });
    SND(tHoles + 0.1, 'pop', -12, { pitch: 1.2 });
    SND(tStraight + 0.1, 'tick', -14, { pitch: 1.0 });
    SND(tTilted + 0.1, 'tick', -13, { pitch: 1.3 });
    SND(tSide + 0.1, 'slide', -16, { dur: 0.35 });
    SND(tWaterK + 0.05, 'whoosh', -16, { dur: 0.45 });
    SND(tArmK + 0.1, 'thunk', -13, { pitch: 1.1 });
    SND(tBack + 0.2, 'turn', -15, { dur: 0.7 });
    cutWhoosh(T.payoff);
    SND(tSpins + 0.15, 'ding', -12, { pitch: 1.2 });
    SND(tSpins + 0.2, 'turn', -16, { dur: 0.9 });
    SND(tSprinkler + 0.1, 'shimmer', -15);
    cutWhoosh(T.twist);
    for (const k of [0, 7, 1, 6, 2, 5]) SND(tFood + 0.06 * Math.abs(k - 3.5) + 0.01, 'click', -15, { pitch: 0.8 + 0.05 * (k % 3) });
    SND(tFades + 0.1, 'slide', -16, { dur: 0.6 });
    cutWhoosh(tTwistTub);
    SND(tSlows + 0.2, 'buzz', -14, { pitch: 0.9 });
    SND(tDirty + 0.2, 'buzz', -14, { pitch: 1.0 });
    SND(T.loop + 0.15, 'pop', -14, { pitch: 1.2 });
    SND(tWhirls + 0.1, 'whoosh', -16, { dur: 0.5 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
