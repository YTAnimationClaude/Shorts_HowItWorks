// Episode 026 — why cutting a safe's hinges does not open it.
// One model of a safe door in its frame, hung on two outside hinges on the left. Inside the door: the handle's crank
// drives a bolt bar whose three live bolts (orange) shoot out of the right edge into holes in the frame; on the hinge
// side, three steel bars (blue) are fixed to the door's edge and swing into holes in the left side of the frame every
// time the door shuts. Two views joined by whip-pans: from the front through the glass front plate (A), and a
// horizontal section through the top row of bolts seen from above (B). The hinges are cut off and fall; the door,
// pulled, does not move: it is held by the bars on one side and the bolts on the other.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), bolts: cue('bolts') - 0.05, bars: cue('bars') - 0.05, shut: cue('shut'), cut: cue('cut') - 0.05,
      payoff: cue('payoff'), twist: cue('twist') - 0.05, loop: cue('loop') - 0.05, end: duration,
    };
    const tHookHinges = cue('hook:hinges');
    const tDesigned = cue('hook:designed');
    const tHinges = cue('part:hinges');
    const tSwing = cue('part:swing') - 0.05;
    const tDoorW = cue('part:door');
    const tDont = cue("part:don't");
    const tShutW = cue('part:shut');
    const tHandle = cue('bolts:handle') - 0.05;
    const tBoltsW = cue('bolts:bolts');
    const tShoot = cue('bolts:shoot');
    const tFrame = cue('bolts:frame');
    const tBarsW = cue('bars:bars') - 0.05;
    const tFixed = cue('bars:fixed');
    const tEdge = cue('bars:edge');
    const tShuts = cue('shut:shuts');
    const tHoles = cue('shut:holes');
    const tFrame2 = cue('shut:frame');
    const tCutW = cue('cut:cut');
    const tBoth = cue('cut:both');
    const tCutHinges = cue('cut:hinges');
    const tPull = cue('payoff:pull');
    const tMove = cue('payoff:move');
    const tNot = cue("payoff:doesn't");
    const tTwBars = cue('twist:bars');
    const tTwBolts = cue('twist:bolts');
    const tTrapped = cue('twist:trapped');
    const tLoopHinges = cue('loop:hinges');
    const tWeak = cue('loop:weak');

    // which view: B (the section from above) for "bars" and "shut", and for the twist
    const inB = (t) => (t >= T.bars && t < T.cut) || (t >= T.twist && t < T.loop);

    // ------------------------------------------------------------------ dimensions
    const DW = 1.1, DH = 1.2;                 // door half width / half height
    const ZF0 = 0.10, ZF1 = 0.16;             // front plate
    const ZB0 = -0.16, ZB1 = -0.12;           // back cover
    const BAR = { x0: 0.5, x1: 0.62, y0: -0.75, y1: 0.75, z0: -0.07, z1: 0.03 };
    const ZM = (BAR.z0 + BAR.z1) / 2;         // mid-plane of the boltwork
    const ROWS = [0.55, 0, -0.55];            // heights of the bolts and of the fixed bars
    const BOLT_X1 = 1.34, BOLT_R = 0.05;      // live bolt tip when thrown, radius
    const DB = { root: -DW + 0.13, tip: -DW - 0.22, r: 0.05 };   // fixed bars (dead bars) on the hinge edge
    const HANDLE = [0.3, -0.55], CRANK = 0.26;
    const RETRACT_ANG = 88 * DEG;
    const HX = -DW - 0.1, HZ = ZF1 + 0.07;    // hinge axis (outside hinges, front left)
    const HY = [0.78, -0.78], HLEN = 0.36, HR = 0.065;
    const JX = DW + 0.02;                     // inner face of the frame
    const OW = 1.55;                          // outer half size of the front frame
    const YC = 0.72, YL = 0.3;                // the section slab of view B (top row only)
    const OPEN_B = 40 * DEG;                  // how far the door stands open in view B before it shuts

    // ------------------------------------------------------------------ states (pure functions of t)
    const live = (t) => t < T.loop;
    // door angle (rad), opening toward the viewer about the hinge axis
    const doorAng = (t) => {
      if (t < T.part) return 0;
      if (t < T.bolts) return (46 * DEG) * (ramp(t, tSwing, tDoorW + 0.45, 'inOut') - ramp(t, tDont - 0.05, tShutW + 0.1, 'inOut'));
      if (t < T.bars) return 0;
      if (t < T.shut) return OPEN_B;
      if (t < T.cut) return OPEN_B * (1 - ramp(t, T.shut + 0.05, tHoles + 0.05, 'inOut'));
      return 0;
    };
    // handle angle (rad): 0 = locked (bolts out), RETRACT_ANG = open (bolts drawn in)
    const handleAng = (t) => {
      if (t < T.part) return RETRACT_ANG * ramp(t, 0.15, 1.35, 'inOut');
      if (t < T.bolts) return RETRACT_ANG;
      if (t < T.bars) return RETRACT_ANG * (1 - ramp(t, tHandle, tShoot + 0.12, 'inOut'));
      if (t < T.cut) return RETRACT_ANG * (1 - ramp(t, tFrame2 - 0.1, tFrame2 + 0.3, 'inOut'));
      return 0;
    };
    // bolt bar travel: the crank pin in the bar's slot
    const barDx = (t) => CRANK * (Math.cos(handleAng(t)) - 1);
    // the bolts snap out fast at the end of the handle's turn: drawn from the same angle
    // hinges: on until "hinges" in the cut line, then fallen until the loop's whip-pan
    const cutDone = tCutHinges + 0.1;
    const hingesOff = (t) => t >= cutDone && live(t);
    // the pull in the payoff: a tiny jerk of the door toward the viewer, then nothing
    const jerk = (t) => (t >= tPull && t < T.twist ? 0.008 * Math.sin(Math.PI * clamp((t - tPull - 0.25) / 0.22)) : 0);

    // ------------------------------------------------------------------ materials
    const M = {
      body: mat.metal('#3a404c', 0.42),
      jamb: mat.metal('#4a505c', 0.4, { transparent: true }),
      frontSolid: mat.metal('#5a6170', 0.36, { transparent: true }),
      ringFront: mat.metal('#5a6170', 0.36, { transparent: true }),
      backSolid: mat.metal('#2e333d', 0.5, { transparent: true }),
      ghost: mat.ghost(C.ghost, 0.05, 0.5),
      ringGhost: mat.ghost(C.ghost, 0.06, 0.55),
      edge: mat.darkSteel(),
      lock: mat.brass(),
      dial: mat.metal('#2b2f38', 0.3),
      dialRing: mat.steel(),
      handle: mat.metal('#d9dde3', 0.25),
      bar: mat.metal('#aab2be', 0.3),
      slot: mat.metal('#1d2129', 0.6),
      bolt: mat.signal(C.hot, 0.08),
      dead: mat.signal(C.cold, 0.08),
      bracket: mat.darkSteel(),
      hinge: mat.metal('#8d95a3', 0.32),
      leaf: mat.metal('#6f7785', 0.36),
      hole: mat.metal('#0b0e14', 0.85),
      cap: mat.cut('#b9c0cc'),
      capHot: mat.cut('#ffc08a'),
      capCold: mat.cut('#9fd4ff'),
    };
    const mk = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.008) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const noShadow = (o) => { o.traverse((c) => { c.castShadow = false; c.receiveShadow = false; }); return o; };

    // ---- view B's section: a horizontal slab through the top row. The planes are always attached (no shader
    // recompiles); in view A they are moved far away so nothing is clipped.
    const clipTop = new THREE.Plane(V3(0, -1, 0), 1e4);
    const clipBot = new THREE.Plane(V3(0, 1, 0), 1e4);
    const CLIP = [clipTop, clipBot];
    const clipMats = [M.body, M.jamb, M.frontSolid, M.ringFront, M.backSolid, M.ghost, M.ringGhost, M.edge, M.lock, M.dial, M.dialRing, M.handle, M.bar, M.slot, M.bracket, M.hinge, M.leaf, M.hole, M.bolt, M.dead];
    for (const m of clipMats) { m.clippingPlanes = CLIP; m.clipShadows = true; }
    // flat cut faces where the slab's top plane slices a solid part (shown in B only)
    const caps = [];
    const capRect = (parent, x0, x1, z0, z1, m = M.cap) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2);
      const o = new THREE.Mesh(g, m); o.receiveShadow = false; o.castShadow = false; o.position.set((x0 + x1) / 2, YC - 0.001, (z0 + z1) / 2); parent.add(o); caps.push(o); return o;
    };
    const capDisc = (parent, x, z, r, m = M.cap) => {
      const g = new THREE.CircleGeometry(r, 40); g.rotateX(-Math.PI / 2);
      const o = new THREE.Mesh(g, m); o.receiveShadow = false; o.castShadow = false; o.position.set(x, YC - 0.001, z); parent.add(o); caps.push(o); return o;
    };

    stage.floor.position.y = -1.56;

    // ================================================================== THE SAFE BODY AND FRAME (fixed)
    const body = new THREE.Group(); scene.add(body);
    mk(body, -OW, OW, -OW, -OW + 0.14, -2.4, ZB0, M.body, 0.03);
    mk(body, -OW, OW, OW - 0.14, OW, -2.4, ZB0, M.body, 0.03);
    mk(body, -OW, -OW + 0.14, -OW, OW, -2.4, ZB0, M.body, 0.03);
    mk(body, OW - 0.14, OW, -OW, OW, -2.4, ZB0, M.body, 0.03);
    mk(body, -OW, OW, -OW, OW, -2.4, -2.26, M.body, 0.03);
    // the front frame: a solid back part and a front part that turns to glass with the door's front plate
    const ringOutline = [[-OW, -OW], [OW, -OW], [OW, OW], [-OW, OW]];
    const ringHole = [[-JX, -DH - 0.02], [-JX, DH + 0.02], [JX, DH + 0.02], [JX, -DH - 0.02]];
    const ring = (z0, z1, m) => { const e = P.extrude(ringOutline, z1 - z0, m, { holes: [ringHole], bevel: 0, center: false }); e.position.z = z0; scene.add(e); return e; };
    ring(ZB0, -0.08, M.jamb);
    ring(-0.08, ZF1, M.ringFront);
    noShadow(ring(ZB0, ZF1, M.ringGhost));
    // the holes in the frame: a dark slot (floor, roof, back wall) for every bar and every bolt
    const pocketRoofs = [];
    const pockets = [];
    for (const y of ROWS) {
      for (const side of [-1, 1]) {
        const xin = side * JX, xout = side * (side < 0 ? 1.37 : 1.4);
        const [xa, xb] = side < 0 ? [xout, xin] : [xin, xout];
        const [za, zb] = side < 0 ? [ZM - 0.11, ZM + 0.1] : [ZM - 0.075, ZM + 0.075];
        const g = new THREE.Group(); scene.add(g);
        mk(g, xa, xb, y - 0.085, y - 0.07, za, zb, M.hole, 0.003);
        const roof = mk(g, xa, xb, y + 0.07, y + 0.085, za, zb, M.hole, 0.003); pocketRoofs.push(roof);
        if (side < 0) mk(g, xa - 0.015, xa, y - 0.085, y + 0.085, za, zb, M.hole, 0.003);
        else mk(g, xb, xb + 0.015, y - 0.085, y + 0.085, za, zb, M.hole, 0.003);
        pockets.push({ side, y, x: (xa + xb) / 2, z: (za + zb) / 2, w: xb - xa, d: zb - za });
      }
    }
    // cut face of the frame in view B (a faint ring section, holes left open)
    const frameCap = [];
    for (const side of [-1, 1]) {
      const x0 = side < 0 ? -OW : JX, x1 = side < 0 ? -JX : OW;
      const m = mat.cut('#7b8494'); m.transparent = true; m.opacity = 0.55; m.depthWrite = false;
      frameCap.push(capRect(scene, x0, x1, ZB0, ZF1, m));
    }

    // ================================================================== THE DOOR (pivots about the hinge axis)
    const doorPivot = new THREE.Group(); doorPivot.position.set(HX, 0, HZ); scene.add(doorPivot);
    const D = new THREE.Group(); D.position.set(-HX, 0, -HZ); doorPivot.add(D);
    mk(D, -DW, DW, -DH, DH, ZF0, ZF1, M.frontSolid, 0.01);
    noShadow(mk(D, -DW, DW, -DH, DH, ZF0, ZF1, M.ghost, 0.01));
    mk(D, -DW, DW, -DH, DH, ZB0, ZB1, M.backSolid, 0.01);
    noShadow(mk(D, -DW, DW, -DH, DH, ZB0, ZB1, M.ghost, 0.01));
    // edge strips (top, bottom, hinge side; the bolt side is open so the bolts can pass)
    mk(D, -DW, DW, DH - 0.03, DH, ZB1, ZF0, M.edge, 0.004);
    mk(D, -DW, DW, -DH, -DH + 0.03, ZB1, ZF0, M.edge, 0.004);
    mk(D, -DW, -DW + 0.03, -DH, DH, ZB1, ZF0, M.edge, 0.004); capRect(D, -DW, -DW + 0.03, ZB1, ZF0);
    // dial and lock case (still; they are not the story)
    const DIAL = [-0.25, 0.05];
    {
      const r = P.cylinder(0.2, 0.025, M.dialRing, { segments: 64 }); r.rotation.x = Math.PI / 2; r.position.set(DIAL[0], DIAL[1], ZF1 + 0.0125); D.add(r);
      const d = P.cylinder(0.16, 0.06, M.dial, { segments: 64 }); d.rotation.x = Math.PI / 2; d.position.set(DIAL[0], DIAL[1], ZF1 + 0.055); D.add(d);
      for (let k = 0; k < 10; k++) {
        const a = (k / 10) * Math.PI * 2;
        const m = mk(D, -0.004, 0.004, -0.02, 0.02, 0.084, 0.088, M.dialRing, 0.002); m.position.set(DIAL[0] + Math.cos(a) * 0.12, DIAL[1] + Math.sin(a) * 0.12, ZF1 + 0.086); m.rotation.z = a + Math.PI / 2;
      }
      mk(D, -0.5, 0.0, -0.2, 0.24, -0.075, 0.09, M.lock, 0.02);
    }
    // handle on the front, crank behind it
    const handle = new THREE.Group(); handle.position.set(HANDLE[0], HANDLE[1], ZF1); D.add(handle);
    {
      const hub = P.cylinder(0.08, 0.07, M.handle); hub.rotation.x = Math.PI / 2; hub.position.z = 0.035; handle.add(hub);
      mk(handle, -0.03, 0.4, -0.032, 0.032, 0.045, 0.1, M.handle, 0.025);
      const knob = P.sphere(0.05, M.handle); knob.position.set(0.4, 0, 0.075); handle.add(knob);
    }
    const crank = new THREE.Group(); crank.position.set(HANDLE[0], HANDLE[1], 0); D.add(crank);
    {
      const sp = P.cylinder(0.03, ZF0 - 0.035, M.handle); sp.rotation.x = Math.PI / 2; sp.position.z = (ZF0 + 0.035) / 2; crank.add(sp);
      mk(crank, -0.04, CRANK + 0.03, -0.035, 0.035, 0.036, 0.062, M.handle, 0.012);
      const pinM = P.cylinder(0.02, 0.07, M.handle); pinM.rotation.x = Math.PI / 2; pinM.position.set(CRANK, 0, 0.03); crank.add(pinM);
    }
    // bolt bar with the three live bolts (orange)
    const bar = new THREE.Group(); D.add(bar);
    mk(bar, BAR.x0, BAR.x1, BAR.y0, BAR.y1, BAR.z0, BAR.z1, M.bar, 0.012); capRect(bar, BAR.x0, BAR.x1, BAR.z0, BAR.z1);
    mk(bar, (BAR.x0 + BAR.x1) / 2 - 0.028, (BAR.x0 + BAR.x1) / 2 + 0.028, HANDLE[1] - 0.07, HANDLE[1] + 0.3, BAR.z1, BAR.z1 + 0.004, M.slot, 0.002);
    const boltMeshes = [];
    for (const y of ROWS) { const b = P.axisCylinder(BOLT_R, BAR.x1 - 0.02, BOLT_X1, M.bolt, { seg: 40 }); b.position.y = y; b.position.z = ZM; bar.add(b); boltMeshes.push(b); }
    // the fixed bars (blue) on the hinge edge, held in a steel block
    mk(D, -DW + 0.03, -DW + 0.17, -0.68, 0.68, ZM - 0.075, ZM + 0.075, M.bracket, 0.01);
    const deadMeshes = [];
    for (const y of ROWS) { const b = P.axisCylinder(DB.r, DB.tip, DB.root, M.dead, { seg: 40 }); b.position.y = y; b.position.z = ZM; D.add(b); deadMeshes.push(b); }
    // label anchors that ride with the door
    const anchorDead = new THREE.Object3D(); anchorDead.position.set(DB.tip + 0.06, ROWS[0], ZM + DB.r); D.add(anchorDead);
    const anchorDeadB = new THREE.Object3D(); anchorDeadB.position.set(DB.tip + 0.08, ROWS[0] + DB.r, ZM); D.add(anchorDeadB);
    const anchorBolt = new THREE.Object3D(); anchorBolt.position.set(1.0, ROWS[0], ZM + BOLT_R); bar.add(anchorBolt);

    // ================================================================== THE HINGES
    // Each hinge: a leaf screwed to the frame, a leaf screwed to the door, and the barrel (two knuckles on one pin).
    // The cut pieces (barrel and the leaves' inner ends) fall off as one piece; the leaf stubs stay.
    const hinges = HY.map((y, i) => {
      const fixedStub = new THREE.Group(); scene.add(fixedStub);
      mk(fixedStub, -1.5, -1.36, y - 0.13, y + 0.13, ZF1, ZF1 + 0.035, M.leaf, 0.006);
      const doorStub = new THREE.Group(); D.add(doorStub);
      mk(doorStub, -0.98, -0.82, y - 0.13, y + 0.13, ZF1, ZF1 + 0.035, M.leaf, 0.006);
      if (y - 0.13 < YC && y + 0.13 > YC) { capRect(fixedStub, -1.5, -1.36, ZF1, ZF1 + 0.035); capRect(doorStub, -0.98, -0.82, ZF1, ZF1 + 0.035); }
      // the piece that is cut off: built around the hinge axis, local origin = the axis at the hinge's centre
      const piece = new THREE.Group(); scene.add(piece);
      const frameKnuckle = new THREE.Group(); piece.add(frameKnuckle);
      const doorKnuckle = new THREE.Group(); piece.add(doorKnuckle);
      { const c = P.cylinder(HR, HLEN / 2 - 0.006, M.hinge, { segments: 40 }); c.position.y = HLEN / 4 + 0.003; frameKnuckle.add(c); }
      { const c = P.cylinder(HR, HLEN / 2 - 0.006, M.hinge, { segments: 40 }); c.position.y = -HLEN / 4 - 0.003; doorKnuckle.add(c); }
      { const c = P.cylinder(HR * 0.55, 0.02, M.hinge, { segments: 24 }); c.position.y = HLEN / 2 + 0.01; frameKnuckle.add(c); }
      // leaf ends joined to the knuckles
      mk(frameKnuckle, -1.36 - HX, -0.03, -0.13, 0.13, ZF1 - HZ, ZF1 - HZ + 0.035, M.leaf, 0.006);
      mk(doorKnuckle, 0.03, -0.98 - HX, -0.13, 0.13, ZF1 - HZ, ZF1 - HZ + 0.035, M.leaf, 0.006);
      // screws on the leaves
      for (const sx of [-1.43, -0.9]) for (const sy of [-0.07, 0.07]) {
        const s = P.cylinder(0.018, 0.012, M.edge, { segments: 16 }); s.rotation.x = Math.PI / 2;
        s.position.set(sx, y + sy, ZF1 + 0.04); (sx < -1.2 ? fixedStub : doorStub).add(s);
      }
      const capB = (y - HLEN / 2 < YC && y + HLEN / 2 > YC) ? capDisc(scene, HX, HZ, HR) : null;
      return { y, i, piece, frameKnuckle, doorKnuckle, fixedStub, doorStub, capB };
    });
    // the falling motion of a cut hinge piece (pure function of t)
    const G = 6.5;
    const fallOf = (h, t) => {
      const t0 = cutDone + 0.12 * h.i;
      if (!hingesOff(t) || t < t0) return { y: 0, rx: 0, rz: 0, x: 0, z: 0, landed: false };
      const u = t - t0;
      const drop = h.y + 0.06 - (-1.56 + HR);          // distance to the floor
      const yy = Math.min(drop, 0.5 * G * u * u);
      const tl = Math.sqrt(2 * drop / G);
      const k = clamp(u / tl);
      const after = Math.max(0, u - tl);
      const settle = 1 - Math.exp(-6 * after);
      return {
        y: -yy, x: -0.12 * k - 0.03 * settle, z: 0.12 * k + 0.04 * settle,
        rx: 0.15 * k + (Math.PI / 2 - 0.15) * settle, rz: (0.4 + 0.2 * h.i) * k + 0.25 * settle, landed: u >= tl, tl: t0 + tl,
      };
    };

    // ================================================================== ANNOTATIONS
    const glowBox = (w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.glow()); o.renderOrder = 10; scene.add(o); return o; };
    const glowRing = (r, tube) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), mat.glow()); o.renderOrder = 10; scene.add(o); return o; };
    // glowing outline round each hinge barrel (look here)
    const hingeGlow = hinges.map(() => { const o = new THREE.Mesh(new THREE.CylinderGeometry(HR + 0.025, HR + 0.025, HLEN + 0.05, 40, 1, true), mat.glow()); o.renderOrder = 10; scene.add(o); return o; });
    // cut lines: a bright line across each leaf on both sides of the barrel
    const cutLines = hinges.map(() => [glowBox(0.012, 0.3, 0.05), glowBox(0.012, 0.3, 0.05)]);
    const sparks = hinges.map((h) => Array.from({ length: 10 }, (_, k) => { const o = glowBox(0.03, 0.008, 0.008); o.userData.seed = 400 + h.i * 20 + k; return o; }));
    // holes in the frame glow (look here)
    const holeGlow = pockets.map(() => glowBox(1, 1, 1));
    // red "blocked" rings round the bars and the bolts where they enter the frame
    const blockRings = pockets.map(() => { const r = glowRing(0.085, 0.012), c = glowRing(0.085, 0.0038); c.renderOrder = 11; return [r, c]; });
    // red bars along both edges of the door for "trapped"
    const edgeBars = [-1, 1].map(() => { const b = glowBox(0.05, 0.05, 0.05), c = glowBox(0.014, 0.014, 0.014); c.renderOrder = 11; return [b, c]; });
    // green arrow: the pull
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mPull = arrowMat(C.go);
    const aPull = P.arrow(mPull, { shaft: 0.03, head: 0.085, headLength: 0.16 }); scene.add(aPull);
    aPull.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["IT DOESN'T"], ['NEED ', ['HINGES', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    const hingeAnchor = new THREE.Object3D(); hingeAnchor.position.set(HX - HR, HY[0] + 0.1, HZ); scene.add(hingeAnchor);
    overlay.label({ text: 'Hinges', color: C.accent, anchor: hingeAnchor, at: [250, 470], from: tHinges, to: T.bolts - 0.15 });
    overlay.label({ text: 'Bolts', color: C.hot, anchor: anchorBolt, at: [720, 470], from: tBoltsW, to: T.bars - 0.1 });
    overlay.label({ text: 'Fixed bars', color: C.cold, anchor: anchorDeadB, at: [330, 1130], from: tBarsW, to: T.shut + 0.6 });
    const holeAnchor = new THREE.Object3D(); holeAnchor.position.set(-1.3, ROWS[0], ZM + 0.1); scene.add(holeAnchor);
    overlay.label({ text: 'Frame holes', color: C.accent, anchor: holeAnchor, at: [300, 1130], from: tHoles, to: T.cut - 0.1 });
    void anchorDead;

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [-0.1, -0.05, 0.0], width: 4.3, az: -28, el: 12 };
    const A_HOOK = { center: [-0.35, 0.05, 0.1], width: 3.7, az: -38, el: 13 };
    const A_SWING = { center: [-0.05, 0.0, 0.5], width: 4.4, az: -44, el: 16 };
    const A_BOLT = { center: [0.55, 0.05, 0.0], width: 2.6, az: 16, el: 9 };
    const B_IN = { center: [-0.75, 0.55, 0.45], width: 2.3, az: -6, el: 60 };
    const B_BARS = { center: [-1.05, 0.55, 0.25], width: 1.55, az: -10, el: 58 };
    const B_SHUT = { center: [-0.1, 0.55, 0.1], width: 3.5, az: 0, el: 64 };
    const A_CUT = { center: [-0.95, -0.15, 0.2], width: 3.4, az: -52, el: 10 };
    const A_PULL = { center: [-0.55, -0.05, 0.3], width: 3.5, az: 36, el: 12 };
    const B_TW = { center: [-1.05, 0.55, 0.05], width: 1.7, az: -6, el: 62 };
    const B_TW2 = { center: [1.05, 0.55, 0.05], width: 1.7, az: 6, el: 62 };
    const B_TW3 = { center: [0.0, 0.55, 0.05], width: 3.45, az: 0, el: 66 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.2, A_HOOK, 'inOut'],
      [tSwing, { ...A_HOOK, az: -40 }, 'linear'],
      [tDoorW + 0.4, A_SWING, 'inOut'],
      [tShutW, { ...A_SWING, az: -40, width: 4.2 }, 'inOut'],
      [T.bolts + 0.55, A_BOLT, 'inOut'],
      [tFrame, { ...A_BOLT, width: 2.75, az: 22 }, 'inOut'],
      [T.bars - 0.2, { ...A_BOLT, width: 2.8, az: 24 }, 'linear'],
      ...whipOut(T.bars, { ...A_BOLT, width: 2.8, az: 24 }, 40),
      ...whipIn(T.bars, B_IN, -45),
      [tBarsW - 0.1, { ...B_IN, center: [-0.95, 0.55, 0.35], width: 1.9 }, 'inOut'],
      [tFixed, B_BARS, 'inOut'],
      [T.shut + 0.2, { ...B_BARS, width: 1.6, az: -8 }, 'inOut'],
      [tHoles - 0.2, { ...B_BARS, center: [-1.1, 0.55, 0.1], width: 1.45, az: -4, el: 60 }, 'inOut'],
      [tFrame2 + 0.05, B_SHUT, 'inOut'],
      [T.cut - 0.2, { ...B_SHUT, az: 4 }, 'linear'],
      ...whipOut(T.cut, { ...B_SHUT, az: 4 }, -40),
      ...whipIn(T.cut, A_CUT, 45),
      [tCutHinges + 0.2, { ...A_CUT, width: 3.5, az: -50 }, 'inOut'],
      [T.payoff + 0.15, A_PULL, 'inOut'],
      [T.twist - 0.2, { ...A_PULL, az: 32, width: 3.4 }, 'linear'],
      ...whipOut(T.twist, { ...A_PULL, az: 32, width: 3.4 }, -40),
      ...whipIn(T.twist, B_TW, 45),
      [tTwBolts - 0.35, { ...B_TW, width: 1.65, az: -4 }, 'inOut'],
      [tTwBolts + 0.25, B_TW2, 'inOut'],
      [tTrapped - 0.3, { ...B_TW2, width: 1.75, az: 4 }, 'inOut'],
      [tTrapped + 0.25, B_TW3, 'inOut'],
      [T.loop - 0.16, { ...B_TW3, width: 3.4, az: -3, el: 67 }, 'linear'],
      ...whipOut(T.loop, { ...B_TW3, width: 3.4, az: -3, el: 67 }, 40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -36, width: 4.0 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const tmpV = V3(0, 0, 0);

    function update(t) {
      const B = inB(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tShutW + 0.1, 0.02, 0.3) + shake(t, cutDone + 0.05, 0.02, 0.3) + shake(t, tPull + 0.3, 0.035, 0.38) + shake(t, tTrapped + 0.05, 0.03, 0.35);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.2, sh.width * 0.9), [3.4, 7.5, 7]);

      // section planes: active in B only
      clipTop.constant = B ? YC : 1e4;
      clipBot.constant = B ? -YL : 1e4;
      for (const c of caps) c.visible = B;
      body.visible = !B;
      for (const r of pocketRoofs) r.visible = !B;

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      setOpacity(M.frontSolid, B ? 0 : frontA); M.frontSolid.depthWrite = false;
      setOpacity(M.ringFront, B ? 0 : frontA); M.ringFront.depthWrite = false;
      setOpacity(M.jamb, B ? 0 : 1);
      setOpacity(M.backSolid, B ? 0 : 1);

      // door, handle, bolts
      const th = doorAng(t);
      doorPivot.rotation.y = -th;
      doorPivot.position.set(HX, 0, HZ + jerk(t));
      const ha = handleAng(t);
      handle.rotation.z = ha; crank.rotation.z = ha;
      bar.position.x = barDx(t);

      // hinges: the door knuckle and its leaf turn with the door; cut pieces fall
      hinges.forEach((h, i) => {
        const f = fallOf(h, t);
        h.piece.position.set(HX + f.x, h.y + f.y, HZ + f.z);
        h.piece.rotation.set(f.rx, 0, f.rz);
        h.doorKnuckle.rotation.y = hingesOff(t) ? 0 : -th;
        h.piece.visible = !(B && hingesOff(t));
        if (h.capB) h.capB.visible = B && !hingesOff(t);
        // glow round the barrel: hook ("hinges", "designed"), part ("hinges", "swing"), loop ("hinges", "weak spot")
        const ga = hingesOff(t) ? 0 : Math.max(
          window01(t, tHookHinges - 0.05, tDesigned + 0.7, 0.15, 0.3),
          window01(t, tHinges - 0.05, tShutW + 0.2, 0.15, 0.3),
          window01(t, cue('cut:cut') - 0.1, tCutHinges + 0.1, 0.1, 0.05),
          t >= T.loop ? window01(t, tLoopHinges - 0.05, T.end - 0.3, 0.15, 0.3) : 0,
        );
        const g = hingeGlow[i];
        show(g, 0.4 * ga * (B ? 0 : 1));
        g.position.set(HX, h.y, HZ);
        g.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, tHookHinges + 0.1, 0.4) + 0.6 * pulse(t, tDesigned + 0.1, 0.4) + 0.6 * pulse(t, tHinges + 0.1, 0.4) + 0.6 * pulse(t, tLoopHinges + 0.1, 0.4) + 0.6 * pulse(t, tWeak + 0.1, 0.4));
        // cut lines and sparks: top hinge on "cut", bottom hinge on "both"
        const tc = i === 0 ? tCutW : tBoth;
        const ca = t >= tc && t < cutDone + 0.05 ? window01(t, tc, cutDone + 0.05, 0.05, 0.08) : 0;
        const prog = ramp(t, tc, tc + 0.35, 'linear');
        cutLines[i].forEach((o, j) => {
          show(o, 0.95 * ca);
          const x = j === 0 ? HX - HR - 0.04 : HX + HR + 0.04;
          o.position.set(x, h.y + 0.13 - 0.13 * prog, ZF1 + 0.02);
          o.scale.set(1, Math.max(0.02, prog), 1);
          o.material.color.copy(YEL).multiplyScalar(1.2);
        });
        sparks[i].forEach((o) => {
          const s = o.userData.seed;
          const u = ((t - tc) * 3 + rand(s)) % 1;
          const a = ca > 0.05 && t < tc + 0.5 ? ca : 0;
          show(o, 0.9 * a * (1 - u));
          const ang = -0.3 - 1.2 * rand(s + 1);
          const L = 0.06 + 0.3 * u;
          o.position.set(HX + (rand(s + 2) < 0.5 ? -1 : 1) * (HR + 0.04) + Math.cos(ang) * L * 0.3, h.y + 0.13 - 0.26 * prog + Math.sin(ang) * L, ZF1 + 0.04 + L * 0.6);
          o.rotation.z = ang;
          o.material.color.copy(YEL).multiplyScalar(1.4);
        });
      });

      // highlights on the parts
      M.bolt.emissiveIntensity = 0.08 + 0.9 * pulse(t, tBoltsW + 0.15, 0.5) + 0.3 * window01(t, tBoltsW, T.bars, 0.2, 0.2) + 0.7 * pulse(t, tShoot + 0.25, 0.4) + 0.7 * pulse(t, tTwBolts + 0.15, 0.5) + 0.5 * pulse(t, tFrame2 + 0.35, 0.4);
      M.dead.emissiveIntensity = 0.08 + 0.9 * pulse(t, tBarsW + 0.15, 0.5) + 0.35 * window01(t, tBarsW, T.cut, 0.2, 0.2) + 0.6 * pulse(t, tHoles + 0.1, 0.4) + 0.9 * pulse(t, tTwBars + 0.15, 0.5) + 0.5 * pulse(t, tMove, 0.4);
      M.bracket.emissive = col(C.accent); M.bracket.emissiveIntensity = 0.45 * pulse(t, tFixed + 0.15, 0.5) + 0.25 * pulse(t, tEdge + 0.1, 0.4);

      // holes in the frame: glow on "frame" (bolt side) and "holes" (bar side)
      const doorM = new THREE.Matrix4();
      pockets.forEach((p, i) => {
        const a = p.side > 0
          ? Math.max(window01(t, tFrame - 0.05, T.bars - 0.05, 0.12, 0.2), t >= T.cut && t < T.loop ? 0 : 0)
          : window01(t, tHoles - 0.1, T.cut - 0.05, 0.12, 0.2);
        const o = holeGlow[i];
        const vis = B ? (p.y === ROWS[0] ? 1 : 0) : 1;
        show(o, 0.35 * a * vis);
        o.scale.set(p.w, 0.012, p.d);
        o.position.set(p.x, p.y - 0.07, p.z);
        o.material.color.copy(YEL).multiplyScalar(1 + 0.6 * pulse(t, (p.side > 0 ? tFrame : tHoles) + 0.1, 0.4));
        // blocked rings: bar side on "doesn't move" and "bars"; bolt side on "bolts"; both on "trapped"
        const ra = !live(t) ? 0 : p.side < 0
          ? Math.max(window01(t, tNot - 0.05, T.twist, 0.12, 0.05), window01(t, tTwBars - 0.05, T.loop, 0.12, 0.15))
          : Math.max(window01(t, tTwBolts - 0.05, T.loop, 0.12, 0.15));
        const [r, c] = blockRings[i];
        const rv = (B ? (p.y === ROWS[0] ? 1 : 0) : 1) * ra;
        show(r, 0.9 * rv); show(c, 0.85 * rv);
        const xr = p.side * (JX + 0.005);
        r.position.set(xr, p.y, ZM); c.position.set(xr, p.y, ZM);
        r.rotation.set(0, Math.PI / 2, 0); c.rotation.set(0, Math.PI / 2, 0);
        r.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tNot + 0.1, 0.4) + 0.8 * pulse(t, (p.side < 0 ? tTwBars : tTwBolts) + 0.1, 0.4) + 0.6 * pulse(t, tTrapped + 0.05, 0.4));
        c.material.color.copy(WHITE);
      });
      void doorM;

      // "trapped": red bars along both edges of the door (in the section view: short bars across the slab)
      const ea = live(t) ? window01(t, tTrapped - 0.05, T.loop, 0.12, 0.15) : 0;
      edgeBars.forEach(([b, c], j) => {
        const side = j === 0 ? -1 : 1;
        show(b, 0.9 * ea); show(c, 0.85 * ea);
        b.scale.set(1, 1, 7.0); c.scale.set(1, 1, 24.5);
        b.position.set(side * (JX + 0.06), ROWS[0] + 0.1, ZM); c.position.copy(b.position);
        b.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tTrapped + 0.05, 0.4)); c.material.color.copy(WHITE);
      });

      // the pull: a green arrow from the door's hinge edge toward the viewer; it stops short on "doesn't move"
      const pa = window01(t, tPull - 0.05, tNot + 0.2, 0.12, 0.2);
      mPull.opacity = pa; aPull.visible = pa > 0.01;
      if (pa > 0.01) {
        const grow = ramp(t, tPull - 0.05, tPull + 0.3, 'outCubic');
        aPull.setFromTo([-0.95, 0.3, ZF1 + 0.1], [-0.95, 0.3, ZF1 + 1.05], grow);
        mPull.color.copy(GREEN).lerp(RED, ramp(t, tNot - 0.05, tNot + 0.15, 'linear'));
      }

      void tmpV;
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.15, 'turn', -15, { dur: 1.2 });
    SND(1.38, 'clunk', -13);
    SND(tHookHinges + 0.1, 'pop', -14, { pitch: 1.1 });
    SND(tDesigned + 0.1, 'tick', -15, { pitch: 1.2 });
    SND(tHinges, 'pop', -11);
    SND(tSwing, 'slide', -16, { dur: tDoorW + 0.45 - tSwing, pitch: 0.7 });
    SND(tDont - 0.05, 'slide', -16, { dur: tShutW + 0.1 - tDont, pitch: 0.7 });
    SND(tShutW + 0.12, 'thunk', -10);
    SND(tHandle, 'turn', -13, { dur: tShoot + 0.12 - tHandle });
    SND(tBoltsW, 'pop', -12, { pitch: 0.95 });
    SND(tShoot + 0.14, 'clunk', -9);
    SND(tFrame + 0.1, 'tick', -14, { pitch: 1.2 });
    cutWhoosh(T.bars);
    SND(tBarsW, 'pop', -11, { pitch: 1.05 });
    SND(tFixed + 0.1, 'click', -13, { pitch: 0.9 });
    SND(T.shut + 0.05, 'slide', -16, { dur: tHoles - T.shut, pitch: 0.7 });
    SND(tHoles + 0.07, 'thunk', -10);
    SND(tHoles + 0.12, 'pop', -14, { pitch: 1.2 });
    SND(tFrame2 - 0.1, 'turn', -15, { dur: 0.4 });
    SND(tFrame2 + 0.32, 'clunk', -10);
    cutWhoosh(T.cut);
    SND(tCutW, 'slide', -12, { dur: 0.4, pitch: 2.2 });
    SND(tBoth, 'slide', -12, { dur: 0.4, pitch: 2.2 });
    SND(cutDone, 'click', -11, { pitch: 1.4 });
    hinges.forEach((h) => { const f = fallOf(h, T.payoff); SND(f.tl ?? cutDone + 0.6, 'thunk', -12, { pitch: 1.2 + 0.1 * h.i }); });
    SND(tPull + 0.05, 'slide', -15, { dur: 0.25, pitch: 0.8 });
    SND(tPull + 0.3, 'thunk', -9, { pitch: 0.85 });
    SND(tMove + 0.2, 'buzz', -14);
    cutWhoosh(T.twist);
    SND(tTwBars + 0.1, 'click', -11, { pitch: 1.1 });
    SND(tTwBolts + 0.1, 'click', -11, { pitch: 0.95 });
    SND(tTrapped + 0.1, 'clunk', -10);
    SND(tTrapped + 0.15, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(tLoopHinges + 0.1, 'pop', -14, { pitch: 1.1 });
    SND(tWeak + 0.1, 'tick', -15, { pitch: 1.2 });

    return { update, sounds };
  },
};
