// Episode 023 — the railroad crossing gate: the motor only lifts the arm, an electric magnet holds it up, and
// the arm's own weight (it is left a little heavier than its counterweight) brings it down when the power is cut.
// One set: the mast with its flashing lights, the gate mechanism housing sliced through its middle (plane z = 0:
// back half solid with matte cut faces, front half glass), and in front of the housing the arm assembly on the
// main shaft: the striped arm, its support and the counterweight. Inside the housing: the big gear on the shaft,
// the motor's pinion meshing it, the iron armature on the shaft and the electric magnet under its tip, and the
// cable that powers the magnet.
// One mechanical state drives everything: the arm angle u(t) (0 = straight up, 1 = down, level). The gear, the
// armature and the counterweight turn with it; the pinion turns with the gear. Pure functions of time; narration
// cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), heavy: cue('heavy'), cut: cue('cut'), fall: cue('fall'), brake: cue('brake'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const W1 = T.part - 0.08;      // falling gate -> lift (motor, magnet)
    const W2 = T.problem - 0.08;   // -> balance (counterweight)
    const W3 = T.cut - 0.08;       // -> lights and the magnet's cable
    const W4 = T.fall - 0.08;      // -> whole gate falling
    const W5 = T.brake - 0.08;     // -> mechanism (motor as a brake)
    const W6 = T.payoff - 0.08;    // -> whole gate, down
    const W7 = T.twist - 0.08;     // -> whole gate, power fails
    const W8 = T.loop - 0.08;      // -> the opening view

    const tNever = cue('hook:never'), tClosesH = cue('hook:closes');
    const tMotor = cue('part:motor'), tLifts = cue('part:lifts'), tArmP = cue('part:arm'), tThen = cue('part:then'), tElec = cue('part:electric'), tMag = cue('part:magnet'), tHolds = cue('part:holds'), tUpP = cue('part:up');
    const tCw = cue('problem:counterweight'), tBal = cue('problem:balances'), tNot = cue('problem:not'), tQuite = cue('problem:quite');
    const tLittle = cue('heavy:little'), tHeavier = cue('heavy:heavier'), tPurpose = cue('heavy:purpose');
    const tTrain = cue('cut:train'), tPower = cue('cut:power'), tMagC = cue('cut:magnet'), tCutC = cue('cut:cut');
    const tLets = cue('fall:lets'), tGo = cue('fall:go'), tOwn = cue('fall:own'), tWeight = cue('fall:weight'), tSwings = cue('fall:swings'), tDownF = cue('fall:down');
    const tMotorB = cue('brake:motor'), tBrakeW = cue('brake:brake'), tLands = cue('brake:lands'), tGently = cue('brake:gently');
    const tGravity = cue('payoff:gravity'), tCloses = cue('payoff:closes'), tGateP = cue('payoff:gate');
    const tPowerT = cue('twist:power'), tFails = cue('twist:fails'), tStill = cue('twist:still'), tDownT = cue('twist:down');
    const tLights = cue('loop:lights'), tFlashing = cue('loop:flashing');

    // ------------------------------------------------------------------ the arm angle (0 up, 1 down)
    // a braked fall: speeds up, runs at a steady (braked) speed, settles gently
    const trap = (s, p, q) => {
      s = clamp(s);
      const v = 1 / (1 - p / 2 - q / 2);
      if (s < p) return v * s * s / (2 * p);
      if (s < 1 - q) return v * (p / 2 + (s - p));
      const r = 1 - s; return 1 - v * r * r / (2 * q);
    };
    const tR0 = T.end - 0.95, DL = 2.9;                        // the loop's fall: starts at the end, lands in the hook
    const fallLoop = (t) => trap((t >= tR0 ? t - tR0 : t + T.end - tR0) / DL, 0.35, 0.3);
    const tLandH = DL - (T.end - tR0);
    const lift = [tLifts - 0.02, Math.min(tArmP + 0.75, tThen - 0.05)];
    const tRel = Math.min(tGo + 0.14, tOwn - 0.25);            // the magnet lets go
    const tLand = Math.min(tGently + 0.3, T.payoff - 0.05);    // ... and the arm lands gently
    const tRel2 = tFails + 0.18;
    const tLand2 = Math.min(Math.max(tDownT + 0.25, tRel2 + 1.6), W8 - 0.05);
    const tremble = (t) => (t >= W2 && t < W3 ? 0.006 * (window01(t, tNot - 0.1, tQuite + 0.4, 0.1, 0.3) + window01(t, tHeavier - 0.05, tPurpose + 0.2, 0.1, 0.3)) * Math.sin(t * 46) : 0);
    const armU = (t) => {
      if (t < W1) return Math.min(1, fallLoop(t));
      if (t < W2) return 1 - ramp(t, lift[0], lift[1], 'inOut');
      if (t < W4) return 0;
      if (t < W7) return t < tRel ? 0 : trap((t - tRel) / (tLand - tRel), 0.22, 0.3);
      if (t < W8) return t < tRel2 ? 0 : trap((t - tRel2) / (tLand2 - tRel2), 0.3, 0.28);
      return t < tR0 ? 0 : fallLoop(t);
    };
    // the magnet's power (0..1)
    const magPower = (t) => {
      if (t < W1) return 0;
      if (t < W3) return ramp(t, tElec - 0.1, tMag + 0.2, 'linear');
      if (t < W4) return 1 - ramp(t, tCutC, tCutC + 0.25, 'linear');
      if (t < W7) return 0;
      if (t < W8) return 1 - ramp(t, tFails - 0.05, tFails + 0.15, 'linear');
      return 1 - ramp(t, tR0 - 0.15, tR0, 'linear');
    };
    // the flashing lights: on through the hook (they continue from the loop), from "train" to the twist, and in the loop
    const NP = Math.max(1, Math.round(T.end / 1.0)), PER = T.end / NP;   // a whole number of flash cycles: loops cleanly
    const lightsOn = (t) => {
      if (t < W1) return 1;
      if (t >= W3 && t < W7) return t >= tTrain - 0.05 ? 1 : 0;
      if (t >= W8) return t >= tLights - 0.05 ? 1 : 0;
      return 0;
    };
    const flash = (t, side) => { const ph = ((t / PER) % 1 + 1) % 1; const x = side ? ph : (ph + 0.5) % 1; return x < 0.5 ? Math.min(1, x / 0.05, (0.5 - x) / 0.05) : 0; };

    // ------------------------------------------------------------------ dimensions
    const ZA = 0.34;                                           // plane of the arm assembly (in front of the housing)
    const ARM = { y0: 0.22, y1: 1.75, w: 0.085 };
    const HB = { x0: -0.32, x1: 0.84, y0: -0.52, y1: 0.36, z0: -0.46, z1: 0.22 };   // the mechanism housing
    const WT = 0.035;
    const GR = 0.25, PR = 0.075;                               // gear and pinion pitch radii
    const PA = 36 * DEG;                                       // where the pinion sits round the gear
    const PIN = [Math.cos(PA) * (GR + PR), Math.sin(PA) * (GR + PR)];
    const MAG = { x: 0.47, r: 0.072, top: -0.024 };            // electric magnet under the armature's tip
    const MAST = { x: 0.62, z: -0.62, y0: -1.45, y1: 1.32 };
    const LAMP_Y = 1.1, LAMPS = [0.3, 0.94];

    // =================================================================== THE GATE
    const planes = sectionPlanes();
    const BODY = '#9aa4b1', BODY_CUT = '#d6dbe2';
    const fronts = [];
    const S = {};
    const g = new THREE.Group(); scene.add(g);
    const boxAt = (x0, y0, z0, x1, y1, z1, m, r = 0.012) => { const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, r); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b; };
    const zCyl = (r, z0, z1, m, seg = 48) => { const c = P.cylinder(r, z1 - z0, m, { segments: seg }); c.rotation.x = Math.PI / 2; c.position.z = (z0 + z1) / 2; return c; };
    const glowMesh = (geo, parent = g) => { const m = mat.glow(); m.opacity = 0; const o = new THREE.Mesh(geo, m); o.renderOrder = 10; o.visible = false; parent.add(o); return o; };
    {
      // ---- the mast, the lights and the crossbuck
      const mastM = mat.metal('#aeb6c0', 0.38);
      const mast = P.cylinder(0.055, MAST.y1 - MAST.y0, mastM); mast.position.set(MAST.x, (MAST.y0 + MAST.y1) / 2, MAST.z); g.add(mast);
      g.add(boxAt(MAST.x - 0.2, MAST.y0, MAST.z - 0.2, MAST.x + 0.2, MAST.y0 + 0.05, MAST.z + 0.2, mat.metal(C.darkSteel, 0.45), 0.01));
      // crossbuck: two white boards crossed at the top
      const boardM = mat.plastic('#e9ecf1', 0.5);
      for (const a of [32, -32]) { const b = P.box(0.86, 0.13, 0.02, boardM, 0.01); b.position.set(MAST.x, MAST.y1 + 0.02, MAST.z + 0.07); b.rotation.z = a * DEG; g.add(b); }
      // lights: a cross bar, two black backplates, two hooded red lenses
      g.add(boxAt(LAMPS[0], LAMP_Y - 0.025, MAST.z + 0.04, LAMPS[1], LAMP_Y + 0.025, MAST.z + 0.09, mat.metal(C.darkSteel, 0.45), 0.01));
      S.lens = []; S.lensGlow = [];
      for (const x of LAMPS) {
        const plate = zCyl(0.19, MAST.z + 0.09, MAST.z + 0.11, mat.plastic('#15181e', 0.6)); plate.position.x = x; plate.position.y = LAMP_Y; g.add(plate);
        const hood = zCyl(0.12, MAST.z + 0.11, MAST.z + 0.24, mat.plastic('#15181e', 0.6), 40); hood.position.x = x; hood.position.y = LAMP_Y; g.add(hood);
        const lm = mat.plastic('#3b1216', 0.3); lm.emissive = col(C.stop); lm.emissiveIntensity = 0;
        const lens = zCyl(0.095, MAST.z + 0.2, MAST.z + 0.25, lm, 40); lens.position.x = x; lens.position.y = LAMP_Y; g.add(lens);
        S.lens.push(lm);
        const gl = glowMesh(new THREE.CircleGeometry(0.13, 40)); gl.position.set(x, LAMP_Y, MAST.z + 0.27); S.lensGlow.push(gl);
      }

      // ---- the housing: walls as boxes. Back half solid (clipped to z < 0), front half a fading skin + glass.
      const backM = withClip(mat.metal(BODY, 0.36), planes.back);
      const frontM = withClip(mat.metal(BODY, 0.36, { transparent: true }), planes.front); fronts.push(frontM);
      const ghostM = withClip(mat.ghost(C.ghost, 0.035, 0.5), planes.front);
      const { x0, x1, y0, y1, z0, z1 } = HB;
      const walls = [
        [x0, y0, z0, x0 + WT, y1, z1], [x1 - WT, y0, z0, x1, y1, z1],          // left, right
        [x0, y0, z0, x1, y0 + WT, z1], [x0, y1 - WT, z0, x1, y1, z1],          // bottom, top
      ];
      for (const w of walls) {
        g.add(boxAt(...w, backM, 0.01));
        g.add(boxAt(...w, frontM, 0.01)); g.add(noShadow(boxAt(...w, ghostM, 0.01)));
      }
      g.add(boxAt(x0, y0, z0, x1, y1, z0 + WT, mat.metal(BODY, 0.36), 0.02));                 // back wall
      g.add(boxAt(x0, y0, z1 - WT, x1, y1, z1, frontM, 0.02)); g.add(noShadow(boxAt(x0, y0, z1 - WT, x1, y1, z1, ghostM, 0.02)));
      g.add(P.cutFace([[x0, y0, x0 + WT, y1], [x1 - WT, y0, x1, y1], [x0, y0, x1, y0 + WT], [x0, y1 - WT, x1, y1]], mat.cut(BODY_CUT), 0.002));
      // bracket to the mast
      g.add(boxAt(MAST.x - 0.09, -0.2, MAST.z + 0.03, MAST.x + 0.09, 0.1, z0, mat.metal(C.darkSteel, 0.45), 0.01));

      // ---- the main shaft (through the housing to the arm assembly) and its bearing on the back wall
      const shaft = zCyl(0.035, z0 + WT, ZA + 0.06, mat.steel()); g.add(shaft);
      const brg = zCyl(0.07, z0 + WT, z0 + 0.1, mat.metal(C.darkSteel, 0.4)); g.add(brg);

      // ---- the big gear on the shaft (turns with the arm)
      S.gear = new THREE.Group(); S.gear.position.set(0, 0, -0.13); g.add(S.gear);
      const gearM = mat.brass();
      const NG = 32;
      const gg = P.extrude(P.gearPts({ teeth: NG, rOuter: GR + 0.018, rRoot: GR - 0.018, toothFrac: 0.5 }), 0.045, gearM, { bevel: 0.004, holes: [P.circlePts(0.12, 0.12, 0.045), P.circlePts(-0.12, 0.12, 0.045), P.circlePts(-0.12, -0.12, 0.045), P.circlePts(0.12, -0.12, 0.045)] });
      S.gear.add(gg);
      const ghub = zCyl(0.06, -0.04, 0.04, mat.metal(C.darkSteel, 0.4)); S.gear.add(ghub);

      // ---- the motor: body behind the gear, pinion meshing it
      S.motorMat = mat.signal(C.air, 0.12);
      const mb = zCyl(0.12, z0 + 0.06, -0.19, S.motorMat); mb.position.x = PIN[0]; mb.position.y = PIN[1]; g.add(mb);
      const mcap = zCyl(0.085, -0.2, -0.17, mat.metal(C.darkSteel, 0.4)); mcap.position.x = PIN[0]; mcap.position.y = PIN[1]; g.add(mcap);
      // mounting foot
      g.add(boxAt(PIN[0] - 0.05, PIN[1] + 0.1, z0 + 0.08, PIN[0] + 0.05, y1 - WT, -0.24, mat.metal(C.darkSteel, 0.45), 0.008));
      S.pinion = new THREE.Group(); S.pinion.position.set(PIN[0], PIN[1], -0.13); g.add(S.pinion);
      const NPn = 10;
      const pg = P.extrude(P.gearPts({ teeth: NPn, rOuter: PR + 0.018, rRoot: PR - 0.018, toothFrac: 0.5 }), 0.05, mat.steel(), { bevel: 0.003 });
      S.pinion.add(pg);
      const pshaft = zCyl(0.02, -0.08, 0.03, mat.steel()); S.pinion.add(pshaft);
      S.pinPhase = Math.PI / NPn;            // offset so the teeth mesh

      // ---- the armature: an iron bar on the shaft whose tip rests on the magnet when the arm is up
      S.arma = new THREE.Group(); S.arma.position.set(0, 0, -0.04); g.add(S.arma);
      S.armaMat = mat.metal('#8e97a4', 0.32);
      S.arma.add(boxAt(0.02, -0.02, -0.025, MAG.x + 0.1, 0.02, 0.025, S.armaMat, 0.006));
      const ahub = zCyl(0.05, -0.03, 0.03, mat.metal(C.darkSteel, 0.4)); S.arma.add(ahub);
      // ---- the electric magnet: blue coil round an iron core, on a post from the floor
      S.magMat = mat.signal(C.cold, 0.15);
      const coil = P.cylinder(MAG.r, 0.13, S.magMat); coil.position.set(MAG.x, MAG.top - 0.075, -0.04); g.add(coil);
      for (let i = 0; i < 5; i++) { const ring = new THREE.Mesh(new THREE.TorusGeometry(MAG.r + 0.002, 0.005, 8, 48), S.magMat); ring.rotation.x = Math.PI / 2; ring.position.set(MAG.x, MAG.top - 0.13 + i * 0.024, -0.04); g.add(ring); }
      const core = P.cylinder(0.035, 0.15, mat.metal('#a7afba', 0.3)); core.position.set(MAG.x, MAG.top - 0.075, -0.04); g.add(core);
      g.add(boxAt(MAG.x - 0.05, y0 + WT, -0.09, MAG.x + 0.05, MAG.top - 0.14, 0.01, mat.metal(C.darkSteel, 0.45), 0.008));
      // ---- the magnet's cable: down the mast, into the housing, to the coil
      const cablePts = [[MAST.x + 0.07, 0.92, MAST.z + 0.04], [MAST.x + 0.08, 0.6, MAST.z + 0.06], [0.74, 0.45, -0.3], [0.75, 0.28, -0.2], [0.76, 0.0, -0.12], [0.7, -0.12, -0.06], [MAG.x + 0.07, -0.1, -0.04]];
      const cable = P.tube(cablePts, 0.011, mat.plastic('#2c313b', 0.5), { segments: 160 }); g.add(cable);
      S.cableCurve = cable.userData.curve;
      S.cableFlow = P.flow(S.cableCurve, { count: 16, size: 0.016, color: C.cold, intensity: 2.2 }); S.cableFlow.renderOrder = 12; g.add(S.cableFlow);

      // ---- the arm assembly (turns about the shaft, z axis): support, arm, counterweight
      S.armG = new THREE.Group(); S.armG.position.set(0, 0, ZA); g.add(S.armG);
      const supM = mat.metal(C.darkSteel, 0.42);
      S.armG.add(boxAt(-0.07, -0.42, -0.03, 0.07, 0.36, 0.03, supM, 0.012));
      const hub = zCyl(0.085, -0.05, 0.05, supM); S.armG.add(hub);
      const nut = zCyl(0.04, 0.05, 0.08, mat.steel(), 6); S.armG.add(nut);
      // the arm: white with dark stripes (kept neutral: red and green mean states on this channel)
      const armM = mat.plastic('#eef1f5', 0.45);
      S.armG.add(boxAt(-ARM.w / 2, ARM.y0, 0.03, ARM.w / 2, ARM.y1, 0.09, armM, 0.02));
      const stripeM = mat.plastic('#2a2f38', 0.5);
      for (let y = ARM.y0 + 0.28; y < ARM.y1 - 0.1; y += 0.38) S.armG.add(boxAt(-ARM.w / 2 - 0.004, y, 0.026, ARM.w / 2 + 0.004, y + 0.16, 0.094, stripeM, 0.006));
      // clamp plates holding the arm to the support
      S.armG.add(boxAt(-0.08, 0.16, 0.0, 0.08, 0.42, 0.12, supM, 0.01));
      // the counterweight: three heavy plates on the short end
      S.cwMat = mat.signal(C.hot, 0.1); S.cwMat.metalness = 0.25;
      for (let i = 0; i < 3; i++) S.armG.add(boxAt(-0.17, -0.58 + i * 0.075, -0.07, 0.17, -0.515 + i * 0.075, 0.09, S.cwMat, 0.012));

      // ---- annotations
      // glow line along the arm (yellow: the heavier arm; green: closed)
      S.armLine = glowMesh(new THREE.BoxGeometry(0.03, ARM.y1 - ARM.y0 - 0.08, 0.02), S.armG); S.armLine.position.set(0, (ARM.y0 + ARM.y1) / 2, 0.11);
      S.armCore = glowMesh(new THREE.BoxGeometry(0.01, ARM.y1 - ARM.y0 - 0.1, 0.024), S.armG); S.armCore.position.copy(S.armLine.position);
      // magnet: ring at its top (held) / where the armature leaves it (released)
      S.magRing = glowMesh(new THREE.TorusGeometry(0.11, 0.01, 12, 64)); S.magRing.rotation.x = Math.PI / 2; S.magRing.position.set(MAG.x, MAG.top, -0.04);
      // motor: ring round its body (lifting / braking)
      S.motRing = glowMesh(new THREE.TorusGeometry(0.155, 0.011, 12, 64)); S.motRing.position.set(PIN[0], PIN[1], -0.24);
      // the hook's "never": a stop bar across the motor
      S.stopBar = glowMesh(new THREE.BoxGeometry(0.36, 0.05, 0.03)); S.stopBar.position.set(PIN[0], PIN[1], 0.05); S.stopBar.rotation.z = 0.7;
      S.stopCore = glowMesh(new THREE.BoxGeometry(0.34, 0.016, 0.034)); S.stopCore.position.copy(S.stopBar.position); S.stopCore.rotation.z = 0.7;
      // cut bars on the cable: "the power to the magnet is cut" (inside) and "all the power fails" (on the mast)
      const mkCut = (u, rot) => {
        const p = S.cableCurve.getPointAt(u);
        const bar = glowMesh(new THREE.BoxGeometry(0.24, 0.045, 0.03)); bar.position.set(p.x, p.y, p.z + 0.04); bar.rotation.z = rot;
        const core2 = glowMesh(new THREE.BoxGeometry(0.22, 0.015, 0.034)); core2.position.copy(bar.position); core2.rotation.z = rot;
        return [bar, core2];
      };
      S.cut1 = mkCut(0.62, 0.5);
      S.cut2 = mkCut(0.3, 0.5);
      // turning tendencies round the shaft: the arm (yellow, toward down) against the counterweight (orange)
      const arcArrow = (r, a0, a1, color) => {
        const grp = new THREE.Group(); grp.position.set(0, 0, ZA + 0.13); g.add(grp);
        const pts = []; const N = 40;
        for (let i = 0; i <= N; i++) { const a = lerp(a0, a1, i / N) * DEG; pts.push(V3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
        const curve = new THREE.CatmullRomCurve3(pts);
        const body = glowMesh(new THREE.TubeGeometry(curve, 60, 0.018, 8, false), grp);
        const head = glowMesh(new THREE.ConeGeometry(0.05, 0.12, 20), grp);
        const ae = a1 * DEG, dir = Math.sign(a1 - a0);
        head.position.set(Math.cos(ae) * r, Math.sin(ae) * r, 0);
        head.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(-Math.sin(ae) * dir, Math.cos(ae) * dir, 0));
        return { grp, parts: [body, head], color: col(color) };
      };
      S.arcArm = arcArrow(0.72, 100, 152, C.accent);
      S.arcCw = arcArrow(0.72, -20, -68, C.hot);
      // the arm's weight: a yellow arrow pointing down from the arm
      S.wMat = mat.emissive(C.accent, 2.0); S.wMat.transparent = true; S.wMat.opacity = 0;
      S.wArrow = P.arrow(S.wMat, { shaft: 0.03, head: 0.08, headLength: 0.17 }); S.wArrow.renderOrder = 12; g.add(S.wArrow);
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [[['NO', 'accent'], ' MOTOR'], ['CLOSES IT']];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Motor', color: C.air, anchor: () => V3(PIN[0] + 0.08, PIN[1] + 0.06, -0.19), at: [800, 560], from: tMotor - 0.1, to: tElec - 0.15 });
    overlay.label({ text: 'Electric magnet', color: C.cold, anchor: () => V3(MAG.x + 0.06, MAG.top - 0.08, -0.0), at: [640, 1110], from: tElec - 0.1, to: W2 - 0.12 });
    overlay.label({ text: 'Counterweight', color: C.hot, anchor: () => V3(0.12, -0.5, ZA + 0.09), at: [310, 1180], from: tCw - 0.1, to: W3 - 0.12 });

    // ------------------------------------------------------------------ camera
    const M0 = { center: [-0.35, 0.5, 0], width: 3.1, az: 14, el: 8 };
    const LIFT = { center: [0.05, 0.55, 0], width: 2.7, az: 22, el: 6 };
    const MAGV = { center: [0.32, -0.02, 0], width: 1.65, az: 20, el: 9 };
    const BAL = { center: [0.05, -0.12, 0.1], width: 2.2, az: -16, el: 7 };
    const LT = { center: [0.48, 0.42, 0], width: 2.35, az: 26, el: 5 };
    const FALLV = { center: [0.05, 0.3, 0], width: 2.4, az: -10, el: 8 };
    const MECH = { center: [0.22, 0.02, 0], width: 1.75, az: 16, el: 7 };
    const PAY = { center: [-0.55, 0.2, 0], width: 3.15, az: 24, el: 13 };
    const TW = { center: [0.1, 0.45, 0], width: 2.5, az: -22, el: 10 };
    const shots = [
      [0, M0],
      [W1 - 0.2, { ...M0, center: [-0.4, 0.45, 0], width: 3.0, az: 10 }, 'linear'],
      ...whipOut(W1, { ...M0, center: [-0.4, 0.45, 0], width: 2.95, az: 8 }, 40),
      ...whipIn(W1, LIFT, -45),
      [lift[1], { ...LIFT, center: [0.1, 0.45, 0], width: 2.5, az: 24 }, 'inOut'],
      [tMag + 0.1, MAGV, 'inOut'],
      [W2 - 0.2, { ...MAGV, width: 1.55, az: 25 }, 'linear'],
      ...whipOut(W2, { ...MAGV, width: 1.55, az: 27 }, 40),
      ...whipIn(W2, BAL, -45),
      [tBal - 0.1, { ...BAL, width: 2.25, az: -12 }, 'inOut'],
      [T.heavy + 0.2, { ...BAL, center: [-0.1, 0.4, 0.1], width: 2.9, az: -6, el: 8 }, 'inOut'],
      [W3 - 0.2, { ...BAL, center: [-0.1, 0.4, 0.1], width: 2.95, az: -3, el: 8 }, 'linear'],
      ...whipOut(W3, { ...BAL, center: [-0.1, 0.4, 0.1], width: 2.95, az: -1, el: 8 }, -40),
      ...whipIn(W3, LT, 45),
      [tPower - 0.1, { ...LT, center: [0.45, 0.25, 0], width: 2.2, az: 22 }, 'inOut'],
      [W4 - 0.2, { ...LT, center: [0.42, 0.1, 0], width: 2.0, az: 20 }, 'linear'],
      ...whipOut(W4, { ...LT, center: [0.42, 0.1, 0], width: 2.0, az: 18 }, -40),
      ...whipIn(W4, FALLV, 45),
      [tDownF, { ...FALLV, center: [-0.5, 0.35, 0], width: 3.2, az: -4 }, 'inOut'],
      [W5 - 0.2, { ...FALLV, center: [-0.55, 0.3, 0], width: 3.15, az: -2 }, 'linear'],
      ...whipOut(W5, { ...FALLV, center: [-0.55, 0.3, 0], width: 3.15, az: 0 }, 40),
      ...whipIn(W5, MECH, -45),
      [tBrakeW, { ...MECH, width: 1.6, az: 20 }, 'inOut'],
      [W6 - 0.2, { ...MECH, center: [0.18, 0.0, 0], width: 1.55, az: 23 }, 'linear'],
      ...whipOut(W6, { ...MECH, center: [0.18, 0.0, 0], width: 1.55, az: 25 }, 40),
      ...whipIn(W6, PAY, -45),
      [W7 - 0.2, { ...PAY, center: [-0.6, 0.15, 0], width: 3.0, az: 18 }, 'linear'],
      ...whipOut(W7, { ...PAY, center: [-0.6, 0.15, 0], width: 3.0, az: 16 }, -40),
      ...whipIn(W7, TW, 45),
      [tStill, { ...TW, center: [-0.45, 0.4, 0], width: 3.2, az: -14 }, 'inOut'],
      [W8 - 0.2, { ...TW, center: [-0.5, 0.35, 0], width: 3.15, az: -10 }, 'linear'],
      ...whipOut(W8, { ...TW, center: [-0.5, 0.35, 0], width: 3.15, az: -8 }, 40),
      ...whipIn(W8, { ...M0, center: [-0.3, 0.55, 0], width: 3.2, az: 18 }, -45),
      [T.end, M0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const COLD = col(C.cold), HOT = col(C.hot), ACC = col(C.accent), RED = col(C.stop), GREEN = col(C.go), WHITE = col('#ffffff'), AIR = col(C.air);
    const show = (o, a) => { o.material.opacity = a; o.visible = a > 0.01; };

    function update(t) {
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tLandH, 0.02) + shake(t, lift[1], 0.015) + shake(t, tLand, 0.015) + shake(t, tLand2, 0.02);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = MAST.y0 - 0.01;
      stage.aimKey([-0.3, 0.3, 0], 2.8, [3.0, 7.5, 6.5]);

      // the glass move
      const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
      for (const m of fronts) setOpacity(m, solid);

      // the one state: the arm angle
      const u = armU(t);
      const th = u * Math.PI / 2 + tremble(t);
      S.armG.rotation.z = th;
      S.gear.rotation.z = th;
      S.arma.rotation.z = th;
      S.pinion.rotation.z = -th * (GR / PR) + S.pinPhase;

      // lights
      const lo = lightsOn(t);
      for (let i = 0; i < 2; i++) {
        const f = lo * flash(t, i);
        S.lens[i].emissiveIntensity = 1.6 * f;
        S.lensGlow[i].material.color.copy(RED).multiplyScalar(1.8); show(S.lensGlow[i], 0.75 * f);
      }

      // motor: lifting (part), braking (brake); stop bar in the hook
      const mLift = t >= W1 && t < W2 ? window01(t, tMotor - 0.1, lift[1] + 0.3, 0.12, 0.3) : 0;
      const mBrake = t >= W5 && t < W6 ? window01(t, tMotorB - 0.1, W6, 0.12, 0.05) : 0;
      S.motorMat.emissiveIntensity = 0.12 + 0.55 * Math.max(mLift, mBrake) + 0.5 * pulse(t, tMotor + 0.1, 0.45) * (t < W2 ? 1 : 0) + 0.5 * pulse(t, tBrakeW + 0.05, 0.45) * (t >= W5 && t < W6 ? 1 : 0);
      S.motRing.material.color.copy(AIR).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, tLifts + 0.05, 0.4) + 0.6 * pulse(t, tBrakeW + 0.05, 0.4)));
      show(S.motRing, 0.85 * Math.max(mLift * (t >= tLifts - 0.15 ? 1 : 0), mBrake));
      const sb = t < W1 ? window01(t, tNever - 0.08, W1, 0.1, 0.05) : 0;
      S.stopBar.material.color.copy(RED).multiplyScalar(2.1 * (1 + 0.4 * pulse(t, tClosesH + 0.05, 0.4))); show(S.stopBar, 0.95 * sb);
      S.stopCore.material.color.copy(WHITE); show(S.stopCore, 0.9 * sb);

      // magnet
      const mp = magPower(t);
      S.magMat.emissiveIntensity = 0.15 + 0.6 * mp + 0.5 * pulse(t, tMag + 0.1, 0.5) + 0.4 * (t >= W3 && t < W4 ? pulse(t, tMagC + 0.1, 0.5) : 0);
      let mra = 0, mrc = COLD;
      if (t >= W1 && t < W2) mra = window01(t, tHolds - 0.1, W2, 0.12, 0.05);
      else if (t >= W2 && t < W3) mra = window01(t, tPurpose - 0.1, W3, 0.12, 0.05) * 0.8;
      else if (t >= W3 && t < W4) mra = 0.9 * mp * window01(t, tMagC - 0.1, W4, 0.1, 0.05);
      else if (t >= W4 && t < W5) { mra = window01(t, tLets - 0.05, tSwings, 0.1, 0.3); mrc = GREEN; }
      const lift01 = clamp(Math.sin(th) * 6);
      S.magRing.position.y = MAG.top + (mrc === GREEN ? 0.05 * lift01 : 0);
      S.magRing.material.color.copy(mrc).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, tHolds + 0.1, 0.4) + 0.5 * pulse(t, tPurpose + 0.05, 0.4) + 0.6 * pulse(t, tGo + 0.05, 0.4)));
      show(S.magRing, 0.9 * mra);
      S.cableFlow.update(t, { speed: 0.4, amount: mp });

      // cut bars
      const c1 = t >= W3 && t < W4 ? window01(t, tCutC - 0.05, W4, 0.1, 0.05) : 0;
      S.cut1[0].material.color.copy(RED).multiplyScalar(2.1); show(S.cut1[0], 0.95 * c1);
      S.cut1[1].material.color.copy(WHITE); show(S.cut1[1], 0.9 * c1);
      const c2 = t >= W7 && t < W8 ? window01(t, tFails - 0.08, W8, 0.1, 0.05) : 0;
      S.cut2[0].material.color.copy(RED).multiplyScalar(2.1 * (1 + 0.3 * pulse(t, tFails + 0.05, 0.4))); show(S.cut2[0], 0.95 * c2);
      S.cut2[1].material.color.copy(WHITE); show(S.cut2[1], 0.9 * c2);

      // counterweight and the balance arcs
      const cw = t >= W2 && t < W3 ? window01(t, tCw - 0.1, W3, 0.12, 0.05) : 0;
      S.cwMat.emissiveIntensity = 0.1 + 0.45 * cw + 0.5 * pulse(t, tCw + 0.1, 0.5) * (t >= W2 && t < W3 ? 1 : 0);
      const arcA = t >= W2 && t < W3 ? window01(t, tBal - 0.15, W3, 0.15, 0.05) : 0;
      const grow = 1 + 0.12 * ramp(t, tNot - 0.05, tQuite + 0.2, 'inOut') + 0.14 * ramp(t, tHeavier - 0.05, tHeavier + 0.35, 'outCubic');
      S.arcArm.grp.scale.setScalar(grow); S.arcCw.grp.scale.setScalar(1);
      for (const [a, k] of [[S.arcArm, 1 + 0.5 * pulse(t, tHeavier + 0.1, 0.4) + 0.3 * pulse(t, tQuite + 0.05, 0.4)], [S.arcCw, 1 + 0.4 * pulse(t, tCw + 0.1, 0.4)]]) {
        for (const p of a.parts) { p.material.color.copy(a.color).multiplyScalar(2.0 * k); show(p, 0.9 * arcA); }
      }
      // glow line along the arm: yellow on "heavier", green when closed ("closes", "still comes down")
      let la = 0, lc = ACC, core = 0;
      if (t >= W2 && t < W3) la = window01(t, tHeavier - 0.1, W3, 0.12, 0.05);
      else if (t >= W6 && t < W7) { la = window01(t, tCloses - 0.08, W7, 0.12, 0.05); lc = GREEN; core = la; }
      else if (t >= W7 && t < W8) { la = window01(t, tLand2 - 0.15, W8, 0.12, 0.05); lc = GREEN; core = la; }
      S.armLine.material.color.copy(lc).multiplyScalar(1.9 * (1 + 0.4 * pulse(t, tHeavier + 0.1, 0.4) + 0.4 * pulse(t, tGateP + 0.05, 0.4)));
      show(S.armLine, 0.85 * la);
      S.armCore.material.color.copy(WHITE); show(S.armCore, 0.7 * core);
      // the weight arrow: "the arm's own weight" (fall) and "gravity" (payoff)
      let wa = 0, wl = 0.55, wd = 1.0;
      if (t >= W4 && t < W5) { wa = window01(t, tOwn - 0.12, W5, 0.12, 0.05); }
      else if (t >= W6 && t < W7) { wa = window01(t, tGravity - 0.1, W7, 0.1, 0.05); wl = 0.62; wd = 1.15; }
      const ang = th;
      const M = [-Math.sin(ang) * wd, Math.cos(ang) * wd, ZA + 0.14];
      const off = Math.cos(ang) * 0.12;                          // keep the arrow beside the arm while it is steep
      const gw = ramp(t, t >= W6 ? tGravity - 0.1 : tOwn - 0.12, (t >= W6 ? tGravity : tWeight) + 0.3, 'outCubic');
      S.wArrow.setFromTo([M[0] - off, M[1] + (t >= W6 ? wl + 0.12 : 0), M[2]], [M[0] - off, M[1] + (t >= W6 ? 0.12 : -wl), M[2]], gw);
      S.wMat.opacity = wa; S.wArrow.visible = S.wArrow.visible && wa > 0.01;
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    [W1, W2, W3, W4, W5, W6, W7, W8].forEach(cutWhoosh);
    // falls and landings
    SND(0.05, 'slide', -19, { dur: Math.max(0.3, tLandH - 0.1) });
    SND(tLandH, 'thunk', -13, { pitch: 1.3 });
    SND(tNever - 0.02, 'buzz', -16);
    // lift
    SND(tMotor - 0.1, 'pop', -12);
    SND(lift[0], 'turn', -13, { dur: lift[1] - lift[0] });
    SND(lift[1], 'clunk', -10, { pitch: 1.2 });
    SND(tElec - 0.1, 'pop', -12);
    SND(tHolds + 0.1, 'click', -10, { pitch: 1.1 });
    // balance
    SND(tCw - 0.1, 'pop', -12);
    SND(tBal, 'slide', -20, { dur: 0.5 });
    for (let i = 0; i < 4; i++) SND(tNot + i * 0.11, 'tick', -19, { pitch: 0.8 + 0.05 * i });
    SND(tHeavier + 0.05, 'tick', -14, { pitch: 1.4 });
    SND(tPurpose + 0.1, 'click', -14, { pitch: 1.0 });
    // the lights: a soft tick for each flash while they are on
    for (let k = 0; k < NP * 2; k++) {
      const tt = (k + 0.5) * PER / 2;
      if (lightsOn(tt) > 0 && tt < T.end - 0.15) SND(tt, 'tick', -24, { pitch: k % 2 ? 1.6 : 1.45 });
    }
    SND(tCutC + 0.05, 'buzz', -12);
    // the release and the fall
    SND(tRel, 'click', -7, { pitch: 1.0 });
    SND(tRel + 0.15, 'slide', -17, { dur: Math.max(0.5, tLand - tRel - 0.4) });
    SND(tOwn - 0.1, 'pop', -14);
    SND(tBrakeW, 'turn', -15, { dur: 0.7 });
    SND(tLand, 'thunk', -15, { pitch: 1.5 });
    SND(cue('payoff.end') + 0.06, 'ding', -11, { pitch: 1.12 });
    // the twist: everything goes dark, the arm still comes down
    SND(tFails + 0.02, 'buzz', -12);
    SND(tRel2, 'click', -8, { pitch: 0.95 });
    SND(tRel2 + 0.1, 'slide', -17, { dur: Math.max(0.4, tLand2 - tRel2 - 0.2) });
    SND(tLand2, 'clunk', -11, { pitch: 1.2 });
    SND(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });
    SND(tR0, 'click', -11, { pitch: 1.0 });

    return { update, sounds };
  },
};
