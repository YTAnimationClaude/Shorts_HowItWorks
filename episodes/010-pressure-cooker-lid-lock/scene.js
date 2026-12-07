// Episode 010 — the pressure cooker's lid lock.
// One model of a stovetop pressure cooker, sliced through the handles (plane z = 0): the pot (steel) with six
// tabs round its rim, a long pot handle with a lock bracket that reaches over the lid's edge and has a notch above
// the pin, and the lid (steel) with six tabs of its own (a bayonet: they drop through the gaps and twist under the
// pot's tabs), a long lid handle, the pressure regulator, and the locking pin (orange) sitting loose in a hole near
// the rim. Water (blue) and steam (teal) inside. Steam pressure lifts the pin into the notch, so the lid cannot be
// twisted; let the steam out and the pin drops, and the lid turns free.
// Two views joined by whip-pans: from the front, through the glass front half (A), and from above (B).
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, invLerp, ease } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), pin: cue('pin'), rise: cue('rise'), lock: cue('lock'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tJ1 = cue('hook:twist') + 0.12;
    const tJ2 = cue("hook:won't") + 0.08;
    const tTwists = cue('part:twists');
    const tTabs = cue('part:tabs');
    const tTabs2 = cue('part:tabs#2');
    const tPot = cue('part:pot');
    const tSteamP = cue('problem:steam');
    const tBlast = cue('problem:blast');
    const tPinW = cue('pin:pin');
    const tLoose = cue('pin:loose');
    const tHole = cue('pin:hole');
    const tRim = cue('pin:rim');
    const tBuilds = cue('rise:builds');
    const tPushes = cue('rise:pushes');
    const tPinR = cue('rise:pin');
    const tUp = cue('rise:up');
    const tNotch = cue('lock:notch');
    const tHandle = cue('lock:handle');
    const tJ3 = cue("lock:can't") + 0.08;
    const tLocks = cue('payoff:locks');
    const tJ4 = tLocks + 0.06;
    const tItself = cue('payoff:itself');
    const tSteamT = cue('twist:steam');
    const tDrops = cue('twist:drops') + 0.05;
    const tTurns = cue('twist:turns');
    const tFree = cue('twist:free');

    // ------------------------------------------------------------------ dimensions
    const R = 1.0, RI = 0.965;                 // pot wall outer / inner radius
    const YB = -0.65, YRIM = 0.35;             // pot base / rim top
    const PL = { r0: 0.88, y0: 0.30, y1: YRIM, half: 14 * DEG };   // pot tabs (inward, under the rim)
    const LR = 0.86, LT = 0.03;                // lid radius, shell thickness
    const lidTop = (r) => 0.29 + 0.16 * (1 - (r / LR) ** 2);
    const LL = { r0: 0.84, r1: 0.952, y0: 0.24, y1: 0.29, half: 14 * DEG };  // lid tabs (outward)
    const XP = 0.72;                           // the pin's radius (on the lid's handle line)
    const PIN = { r: 0.026, y0: 0.21, y1: 0.41, travel: 0.07 };              // pin, resting (down)
    const BR = { x0: 0.66, x1: 1.045, y0: 0.42, y1: 0.46, z: 0.09, nx1: 0.78, nz: 0.045, vx0: 1.005 };  // lock bracket + notch
    const WATER = { y0: YB + 0.035, y1: -0.3 };
    const OPEN = -30 * DEG;                    // lid angle when it is open (tabs in the gaps)
    const SLACK = -1.6 * DEG;                  // how far the lid moves before the pin hits the notch

    // ------------------------------------------------------------------ states (pure functions of t)
    const jerk = (t, t0) => { const u = t - t0; return u < 0 || u > 0.6 ? 0 : Math.min(ramp(u, 0, 0.07, 'outQuad'), 1 - ramp(u, 0.2, 0.55, 'inOut')); };
    const lidPhi = (t) => {
      if (t < T.part) return SLACK * (jerk(t, tJ1) + jerk(t, tJ2));
      if (t < T.problem) return OPEN * (1 - ramp(t, tTabs - 0.35, tPot + 0.1, 'inOut'));
      if (t < T.twist) return SLACK * (jerk(t, tJ3) + jerk(t, tJ4));
      if (t < T.loop) return OPEN * ramp(t, tTurns - 0.05, tFree + 0.35, 'inOut');
      return 0;
    };
    const lidLift = (t) => (t >= T.part && t < T.problem ? 0.45 * (1 - ramp(t, T.part, tTwists + 0.3, 'inOut')) : 0);
    // pin height 0..1 (1 = up in the notch)
    const pinUp = (t) => {
      if (t < T.part) return 1;
      if (t < T.rise) return t >= T.pin ? 0.16 * (pulse(t, tLoose + 0.06, 0.1) + 0.6 * pulse(t, tLoose + 0.3, 0.08)) : 0;
      if (t < T.twist) return ramp(t, tPinR - 0.1, tUp + 0.2, 'inOut');
      if (t < T.loop) return 1 - ease.bounce(invLerp(tDrops - 0.12, tDrops + 0.22, t));
      return 1;
    };
    // how much steam is in the pot, 0..1
    const steam = (t) => {
      if (t < T.part) return 1;
      if (t < T.problem) return 0;
      if (t < T.pin) return ramp(t, T.problem, tBlast, 'inOut');
      if (t < T.twist) return 1;
      if (t < T.loop) return 1 - ramp(t, tSteamT, tDrops + 0.1, 'inOut');
      return 1;
    };
    const vent = (t) => (t >= T.twist && t < T.loop ? window01(t, tSteamT - 0.15, tDrops + 0.5, 0.15, 0.4) : 0);

    // ------------------------------------------------------------------ materials
    const POT = '#b4bbc6', POT_CUT = '#dde1e8', LID = '#c6ccd5', LID_CUT = '#e4e7ec';
    const ghost = mat.ghost(C.ghost, 0.04, 0.45);
    const M = {
      pot: mat.metal(POT, 0.3), potFront: mat.metal(POT, 0.3, { transparent: true }), potCut: mat.cut(POT_CUT),
      lid: mat.metal(LID, 0.28), lidFront: mat.metal(LID, 0.28, { transparent: true }), lidCut: mat.cut(LID_CUT),
      handle: mat.plastic('#23272f', 0.55), potHandle: mat.plastic('#23272f', 0.55), bracket: mat.metal('#9aa2ae', 0.32), bracketCut: mat.cut('#d3d8df'),
      reg: mat.darkSteel(), regPipe: mat.steel(),
      pin: mat.signal(C.hot, 0.1), seal: mat.rubber('#2a2e36'),
    };
    M.potHandle.emissive = col(C.accent); M.potHandle.emissiveIntensity = 0;
    M.bracket.emissive = col(C.accent); M.bracket.emissiveIntensity = 0;
    const fronts = [M.potFront, M.lidFront];
    const water = mat.liquid(C.cold, 0.62);
    const planes = sectionPlanes();
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    const crease = (g) => toCreasedNormals(g, Math.PI / 4);
    // back half (solid), front half (solid skin that fades in the glass move, plus the glass)
    const lathe = (pts, m, phiStart, seg = 128) => P.mesh(crease(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, phiStart, Math.PI)), m);
    const halfLathe = (parent, pts, back, front) => {
      parent.add(lathe(pts, back, Math.PI / 2));
      parent.add(lathe(pts, front, -Math.PI / 2));
      parent.add(noShadow(lathe(pts, ghost, -Math.PI / 2)));
    };
    // flat cut face from polygons [[x, y], ...] in the plane z = 0
    const polyFace = (polys, m) => {
      const shapes = polys.map((p) => new THREE.Shape(v2(p)));
      return P.mesh(new THREE.ShapeGeometry(shapes), m, { cast: false });
    };
    // an annular sector (a tab) lying flat: radius r0..r1, angles a0..a1 (from +x toward -z), y0..y1
    const sectorGeo = (r0, r1, a0, a1, y0, y1) => {
      const s = new THREE.Shape(), n = 16;
      for (let i = 0; i <= n; i++) { const a = lerp(a0, a1, i / n); const p = [Math.cos(a) * r1, Math.sin(a) * r1]; i ? s.lineTo(...p) : s.moveTo(...p); }
      for (let i = n; i >= 0; i--) { const a = lerp(a0, a1, i / n); s.lineTo(Math.cos(a) * r0, Math.sin(a) * r0); }
      const g = new THREE.ExtrudeGeometry(s, { depth: y1 - y0, bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.004, bevelSegments: 1, curveSegments: 16 });
      g.rotateX(-Math.PI / 2); g.translate(0, y0, 0);
      return g;
    };

    stage.floor.position.y = YB - 0.005;

    // ================================================================== THE POT
    const pot = new THREE.Group(); scene.add(pot);
    halfLathe(pot, [[0, YB], [R, YB], [R, YRIM], [RI, YRIM], [RI, YB + 0.035], [0, YB + 0.035]], M.pot, M.potFront);
    pot.add(polyFace([[[RI, YB], [R, YB], [R, YRIM], [RI, YRIM]], [[-RI, YB], [-R, YB], [-R, YRIM], [-RI, YRIM]], [[-RI, YB], [RI, YB], [RI, YB + 0.035], [-RI, YB + 0.035]]], M.potCut));
    // the pot's six tabs (at 30° + k·60°): back ones solid, front ones glass (with a solid skin for the glass move)
    const potTabs = [];
    for (let k = 0; k < 6; k++) {
      const a = (30 + 60 * k) * DEG;
      const g = sectorGeo(PL.r0, RI + 0.002, a - PL.half, a + PL.half, PL.y0, PL.y1);
      const back = Math.sin(a) > 0;   // angle measured toward -z
      if (back) { pot.add(P.mesh(g, M.pot)); }
      else { pot.add(P.mesh(g, M.potFront)); pot.add(noShadow(P.mesh(g, ghost))); }
      const gl = new THREE.Mesh(sectorGeo(PL.r0 - 0.006, RI + 0.004, a - PL.half - 0.01, a + PL.half + 0.01, PL.y1 - 0.004, PL.y1 + 0.004), mat.glow());
      gl.material.depthTest = true; gl.renderOrder = 9; scene.add(gl);
      potTabs.push(gl);
    }
    // water (sliced: back half and its cut face)
    {
      const pts = [[0, WATER.y0], [RI - 0.003, WATER.y0], [RI - 0.003, WATER.y1], [0, WATER.y1]];
      pot.add(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), 96, Math.PI / 2, Math.PI), water));
      const f = polyFace([[[-RI + 0.003, WATER.y0], [RI - 0.003, WATER.y0], [RI - 0.003, WATER.y1], [-RI + 0.003, WATER.y1]]], water); f.position.z = 0.001; pot.add(f);
    }
    // pot handle (long, +x) and the lock bracket on it, reaching over the lid's edge
    {
      const h = P.box(1.0, 0.12, 0.2, M.potHandle, 0.05); h.position.set(1.52, 0.16, 0); pot.add(h);
      const st = P.box(0.12, 0.14, 0.16, M.bracket, 0.02); st.position.set(1.05, 0.16, 0); pot.add(st);
      // vertical plate + top plate, sliced at z = 0; the notch's two prongs either side (back solid, front glass)
      const bk = withClip(M.bracket, planes.back);
      const vp = P.box(BR.x1 - BR.vx0, BR.y1 - 0.2, 2 * BR.z, bk, 0.008); vp.position.set((BR.vx0 + BR.x1) / 2, (BR.y1 + 0.2) / 2, 0); pot.add(vp);
      const tp = P.box(BR.x1 - BR.nx1, BR.y1 - BR.y0, 2 * BR.z, bk, 0.008); tp.position.set((BR.nx1 + BR.x1) / 2, (BR.y0 + BR.y1) / 2, 0); pot.add(tp);
      const pb = P.box(BR.nx1 - BR.x0 + 0.02, BR.y1 - BR.y0, BR.z - BR.nz, bk, 0.008); pb.position.set((BR.x0 + BR.nx1 + 0.02) / 2, (BR.y0 + BR.y1) / 2, -(BR.z + BR.nz) / 2); pot.add(pb);
      const gh = withClip(mat.ghost(C.ghost, 0.06, 0.5), planes.front);
      const vg = P.box(BR.x1 - BR.vx0, BR.y1 - 0.2, 2 * BR.z, gh, 0.008); vg.position.copy(vp.position); pot.add(noShadow(vg));
      const tg = P.box(BR.x1 - BR.nx1, BR.y1 - BR.y0, 2 * BR.z, gh, 0.008); tg.position.copy(tp.position); pot.add(noShadow(tg));
      const pf = P.box(BR.nx1 - BR.x0 + 0.02, BR.y1 - BR.y0, BR.z - BR.nz, gh, 0.008); pf.position.set(pb.position.x, pb.position.y, (BR.z + BR.nz) / 2); pot.add(noShadow(pf));
      const pfs = P.box(BR.nx1 - BR.x0 + 0.02, BR.y1 - BR.y0, BR.z - BR.nz, M.bracket, 0.008); pfs.position.copy(pf.position); pfs.material = mat.metal('#9aa2ae', 0.32, { transparent: true }); pot.add(pfs);
      fronts.push(pfs.material);
      pot.add(polyFace([[[BR.nx1, BR.y0], [BR.x1, BR.y0], [BR.x1, BR.y1], [BR.nx1, BR.y1]], [[BR.vx0, 0.2], [BR.x1, 0.2], [BR.x1, BR.y0], [BR.vx0, BR.y0]]], M.bracketCut));
    }

    // ================================================================== THE LID
    const lidLiftG = new THREE.Group(); scene.add(lidLiftG);       // moves up/down only (sliced body)
    const lidRot = new THREE.Group(); lidLiftG.add(lidRot);         // turns with the lid (tabs, handle, pin)
    const N = 40;
    const lidProfile = [];
    for (let i = 0; i <= N; i++) { const r = (LR * i) / N; lidProfile.push([r, lidTop(r)]); }
    lidProfile.push([LR, 0.22], [LR - 0.03, 0.22]);
    for (let i = N; i >= 0; i--) { const r = ((LR - 0.03) * i) / N; lidProfile.push([r, lidTop(r) - LT]); }
    halfLathe(lidLiftG, lidProfile, M.lid, M.lidFront);
    // cut faces of the lid: with a gap at the pin's hole (lid closed), and without (lid turned away)
    const shellPoly = (r0, r1, sgn) => {
      const pts = [];
      const rr1 = Math.min(r1, LR - 0.03);
      for (let i = 0; i <= 20; i++) { const r = lerp(r0, r1, i / 20); pts.push([sgn * r, lidTop(r)]); }
      if (r1 >= LR) pts.push([sgn * LR, 0.22], [sgn * (LR - 0.03), 0.22]);
      for (let i = 20; i >= 0; i--) { const r = lerp(r0, rr1, i / 20); pts.push([sgn * r, lidTop(r) - LT]); }
      return pts;
    };
    const HOLE = 0.03;
    const lidCutGap = polyFace([shellPoly(0, LR, -1), shellPoly(0, XP - HOLE, 1), shellPoly(XP + HOLE, LR, 1)], M.lidCut);
    const lidCutFull = polyFace([shellPoly(0, LR, -1), shellPoly(0, LR, 1)], M.lidCut);
    lidLiftG.add(lidCutGap, lidCutFull);
    // the lid's six tabs (at 30° + k·60° when closed): sliced by the plane as they turn
    const lidTabMat = withClip(mat.metal(LID, 0.28), planes.back);
    const lidTabGhost = withClip(mat.ghost(C.ghost, 0.05, 0.5), planes.front);
    const lidTabs = [];
    for (let k = 0; k < 6; k++) {
      const a = (30 + 60 * k) * DEG;
      const g = sectorGeo(LL.r0, LL.r1, a - LL.half, a + LL.half, LL.y0, LL.y1);
      lidRot.add(P.mesh(g, lidTabMat)); lidRot.add(noShadow(P.mesh(g, lidTabGhost)));
      const gl = new THREE.Mesh(sectorGeo(LL.r0 + 0.02, LL.r1 + 0.006, a - LL.half - 0.01, a + LL.half + 0.01, LL.y0 - 0.004, LL.y1 + 0.004), mat.glow());
      gl.material.depthTest = true; gl.renderOrder = 9; lidRot.add(gl);
      lidTabs.push(gl);
    }
    // lid handle (long, +x, above the pot handle) on a post; pressure regulator on its vent pipe
    {
      const post = P.cylinder(0.05, 0.22, M.handle, { segments: 32 }); post.position.set(0.3, 0.52, 0); lidRot.add(post);
      const bar = P.box(1.7, 0.08, 0.15, M.handle, 0.035); bar.position.set(1.12, 0.64, 0); lidRot.add(bar);
      const pipe = P.cylinder(0.022, 0.12, M.regPipe, { segments: 24 }); pipe.position.set(-0.4, lidTop(0.4) + 0.05, 0); lidRot.add(pipe);
      const w = P.cylinder(0.07, 0.09, M.reg, { segments: 40, rTop: 0.055 }); w.position.set(-0.4, lidTop(0.4) + 0.13, 0); lidRot.add(w);
    }
    // the locking pin (whole, in front of the cut): pin + rubber seal collar at its foot
    const pinG = new THREE.Group(); pinG.position.x = XP; lidRot.add(pinG);
    {
      const body = P.pin(PIN.r, PIN.y1 - PIN.y0, M.pin, { chamfer: 0.5 }); body.position.y = (PIN.y0 + PIN.y1) / 2; pinG.add(body);
      const collar = P.cylinder(0.042, 0.016, M.seal, { segments: 32 }); collar.position.y = PIN.y0 + 0.02; pinG.add(collar);
    }

    // ================================================================== STEAM
    const AIR = C.air;
    const streams = [
      [[-0.62, -0.3, -0.25], [-0.55, -0.05, -0.2], [-0.68, 0.12, -0.15], [-0.45, 0.24, -0.1]],
      [[-0.25, -0.3, -0.35], [-0.3, -0.02, -0.3], [-0.15, 0.15, -0.25], [-0.38, 0.3, -0.15]],
      [[0.1, -0.3, -0.15], [0.05, 0.0, -0.12], [0.18, 0.18, -0.1], [0.0, 0.33, -0.05]],
      [[0.4, -0.3, -0.3], [0.45, -0.02, -0.28], [0.32, 0.15, -0.22], [0.5, 0.28, -0.15]],
      [[0.75, -0.3, -0.2], [0.7, -0.05, -0.18], [0.8, 0.1, -0.12], [0.65, 0.22, -0.08]],
      [[-0.4, -0.3, 0.05], [-0.45, 0.0, 0.02], [-0.3, 0.16, 0.0], [-0.5, 0.26, 0.0]],
    ].map((pts) => P.flow(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), { count: 14, size: 0.022, color: AIR, intensity: 2.0 }));
    streams.forEach((s) => scene.add(s));
    const pinStream = P.flow(new THREE.CatmullRomCurve3([V3(0.5, -0.3, -0.04), V3(0.6, -0.08, -0.02), V3(0.69, 0.08, 0.0), V3(XP, 0.19, 0.0)]), { count: 16, size: 0.022, color: AIR, intensity: 2.2 });
    scene.add(pinStream);
    const ventStream = P.flow(new THREE.CatmullRomCurve3([V3(-0.4, lidTop(0.4) + 0.2, 0), V3(-0.42, 0.95, 0.0), V3(-0.33, 1.25, 0.05), V3(-0.2, 1.55, 0.1)]), { count: 22, size: 0.03, color: AIR, intensity: 2.0 });
    scene.add(ventStream);

    // ================================================================== ANNOTATIONS
    const glowRing = (r, tube) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), mat.glow()); o.renderOrder = 10; o.rotation.x = Math.PI / 2; scene.add(o); return o; };
    const notchRing = glowRing(0.06, 0.009), notchCore = glowRing(0.06, 0.003); notchCore.renderOrder = 11;
    const holeRing = glowRing(0.048, 0.007);
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mUp = arrowMat(AIR);
    const pArrows = [-0.45, 0.0, 0.45].map(() => { const a = P.arrow(mUp, { shaft: 0.016, head: 0.045, headLength: 0.09 }); a.traverse((o) => { o.renderOrder = 12; }); scene.add(a); return a; });
    const mPush = arrowMat(AIR);
    const pinArrow = P.arrow(mPush, { shaft: 0.012, head: 0.034, headLength: 0.07 }); pinArrow.traverse((o) => { o.renderOrder = 12; }); scene.add(pinArrow);
    // curved twist arrow round the lid handle: the way you twist to open
    const twistArrow = new THREE.Group(); scene.add(twistArrow);
    const TA = { r: 1.16, y: 0.5, a0: 52 * DEG, len: 56 * DEG };
    const taMat = mat.glow();
    {
      const arc = new THREE.Mesh(new THREE.TorusGeometry(TA.r, 0.016, 10, 60, TA.len), taMat); arc.rotation.x = Math.PI / 2; arc.renderOrder = 12;
      const arcG = new THREE.Group(); arcG.rotation.y = -TA.a0; arcG.add(arc); twistArrow.add(arcG);
      const e = TA.a0 + TA.len;
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.12, 24), taMat); head.renderOrder = 12;
      head.position.set(Math.cos(e) * TA.r, 0, Math.sin(e) * TA.r);
      head.quaternion.setFromUnitVectors(V3(0, 1, 0), V3(-Math.sin(e), 0, Math.cos(e)));
      twistArrow.add(head);
      twistArrow.position.y = TA.y;
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHAT'S HOLDING"], ['IT ', ['SHUT', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Tabs', color: C.accent, anchor: () => V3(Math.cos(90 * DEG) * 0.92, YRIM, -Math.sin(90 * DEG) * 0.92), at: [250, 470], from: tTabs, to: T.problem - 0.1 });
    overlay.label({ text: 'Steam', color: AIR, anchor: () => V3(-0.42, 0.02, 0.02), at: [230, 1120], from: tSteamP - 0.05, to: T.pin - 0.1 });
    overlay.label({ text: 'Pin', color: C.hot, anchor: () => V3(XP - 0.01, PIN.y1 - 0.02, 0.03), at: [270, 300], from: tPinW, to: T.rise - 0.1 });
    overlay.label({ text: 'Notch', color: C.accent, anchor: () => V3(BR.nx1 + 0.04, BR.y1, -0.05), at: [780, 520], from: tNotch, to: T.payoff - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0.5, 0.05, 0.0], width: 3.6, az: -24, el: 24 };
    const A_HOOK = { center: [0.6, 0.15, 0.0], width: 3.2, az: -12, el: 22 };
    const B_TOP = { center: [0.15, 0.3, 0.05], width: 3.0, az: 12, el: 62 };
    const B_TABS = { center: [0.25, 0.3, 0.1], width: 2.5, az: 18, el: 58 };
    const A_PROB = { center: [0.15, 0.0, 0.0], width: 2.9, az: 14, el: 10 };
    const A_PIN = { center: [XP, 0.34, 0.0], width: 0.95, az: -8, el: 9 };
    const A_RIM = { center: [0.66, 0.32, 0.0], width: 1.3, az: -16, el: 12 };
    const A_RISE = { center: [XP, 0.33, 0.0], width: 1.05, az: 24, el: 6 };
    const B_NOTCH = { center: [0.78, 0.42, 0.0], width: 1.3, az: 20, el: 50 };
    const B_HANDLE = { center: [1.0, 0.36, 0.0], width: 2.0, az: 14, el: 46 };
    const B_WIDE = { center: [0.45, 0.25, 0.0], width: 3.1, az: 8, el: 55 };
    const A_TW = { center: [0.2, 0.32, 0.0], width: 2.7, az: -14, el: 20 };
    const A_FREE = { center: [0.45, 0.25, 0.0], width: 3.1, az: -6, el: 30 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.2, A_HOOK, 'inOut'],
      ...whipOut(T.part, A_HOOK, 40),
      ...whipIn(T.part, B_TOP, -45),
      [tTabs - 0.1, B_TABS, 'inOut'],
      [T.problem - 0.2, { ...B_TABS, az: 24, width: 2.4 }, 'linear'],
      ...whipOut(T.problem, { ...B_TABS, az: 24, width: 2.4 }, 40),
      ...whipIn(T.problem, A_PROB, -45),
      [tBlast, { ...A_PROB, az: 6, width: 2.7 }, 'inOut'],
      [T.pin + 0.15, { ...A_PROB, az: 4, width: 2.65 }, 'linear'],
      [tPinW + 0.1, A_PIN, 'inOut'],
      [tRim + 0.2, A_RIM, 'inOut'],
      [T.rise - 0.2, { ...A_RIM, az: -16 }, 'linear'],
      ...whipOut(T.rise, { ...A_RIM, az: -16 }, -40),
      ...whipIn(T.rise, A_RISE, 45),
      [tPushes, { ...A_RISE, az: 20, width: 1.2 }, 'inOut'],
      [T.lock - 0.2, { ...A_RISE, az: 16, width: 1.15 }, 'linear'],
      ...whipOut(T.lock, { ...A_RISE, az: 16, width: 1.15 }, 40),
      ...whipIn(T.lock, B_NOTCH, -45),
      [tNotch + 0.3, { ...B_NOTCH, az: 16, width: 1.25 }, 'inOut'],
      [tHandle + 0.3, B_HANDLE, 'inOut'],
      [T.payoff, { ...B_HANDLE, az: 10, width: 2.1 }, 'inOut'],
      [tItself, B_WIDE, 'inOut'],
      [T.twist - 0.2, { ...B_WIDE, az: 4 }, 'linear'],
      ...whipOut(T.twist, { ...B_WIDE, az: 4 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tDrops + 0.3, { ...A_TW, az: -10, width: 2.6 }, 'inOut'],
      [tFree + 0.35, A_FREE, 'inOut'],
      [T.loop - 0.16, { ...A_FREE, az: -2 }, 'linear'],
      ...whipOut(T.loop, { ...A_FREE, az: -2 }, 40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -30, width: 4.1 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);
    const inB = (t) => (t >= T.part && t < T.problem) || (t >= T.lock && t < T.twist);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const blockedAt = [tJ1, tJ2, tJ3, tJ4];

    function update(t) {
      const B = inB(t);
      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = blockedAt.reduce((s, tb) => s + shake(t, tb + 0.05, 0.022, 0.32), 0) + shake(t, tDrops + 0.02, 0.012, 0.25);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.0, sh.width * 0.9), [3.0, 7.5, 6.5]);

      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      for (const m of fronts) { setOpacity(m, frontA); m.depthWrite = false; }

      // lid
      const phi = lidPhi(t);
      lidLiftG.position.y = lidLift(t);
      lidRot.rotation.y = phi;
      const closed = Math.abs(phi) < 3 * DEG && lidLift(t) < 0.01;
      lidCutGap.visible = closed; lidCutFull.visible = !closed;
      const up = pinUp(t);
      pinG.position.y = PIN.travel * up;

      // steam
      const s = steam(t);
      const boost = t >= T.rise && t < T.lock ? 0.35 * window01(t, tBuilds - 0.2, tUp + 0.3, 0.3, 0.3) : 0;
      streams.forEach((st, i) => st.update(t, { speed: 0.32 + 0.04 * (i % 3) + boost * 0.4, amount: s, phase: i * 0.37 }));
      // the stream that reaches the pin: always with the steam, brighter while it pushes the pin up
      pinStream.update(t, { speed: 0.42 + boost, amount: s * (closed ? 1 : 0) });
      pinStream.material.color.copy(col(AIR)).multiplyScalar(2.2 * (1 + 0.6 * window01(t, tPushes - 0.3, tUp + 0.3, 0.2, 0.3) * (t >= T.rise && t < T.lock ? 1 : 0)));
      const v = vent(t);
      ventStream.update(t, { speed: 0.9, amount: v });

      // pressure arrows under the lid: "steam inside would blast out", and "as pressure builds"
      const pa = Math.max(t >= T.problem && t < T.pin ? window01(t, tSteamP - 0.1, T.pin + 0.05, 0.2, 0.2) : 0, t >= T.rise && t < T.lock ? window01(t, T.rise, tPushes + 0.1, 0.2, 0.25) : 0);
      const big = 1 + 0.35 * pulse(t, tBlast + 0.15, 0.45);
      pArrows.forEach((a, i) => { const x = [-0.45, 0.0, 0.45][i]; a.setFromTo([x, -0.12, 0.05], [x, -0.12 + 0.3 * big, 0.05], pa > 0.01 ? ramp(t, (t < T.pin ? tSteamP : T.rise) - 0.1 + i * 0.06, (t < T.pin ? tSteamP : T.rise) + 0.3 + i * 0.06, 'outCubic') : 0); });
      mUp.opacity = pa; mUp.color.copy(col(AIR)).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, tBlast + 0.15, 0.45) + 0.4 * pulse(t, tBuilds + 0.1, 0.4)));
      // the push on the pin
      const pp = t >= T.rise && t < T.lock ? window01(t, tPushes - 0.1, tUp + 0.45, 0.15, 0.25) : 0;
      mPush.opacity = pp;
      const yFoot = PIN.y0 + PIN.travel * up - 0.012;
      pinArrow.setFromTo([XP, yFoot - 0.2, 0.05], [XP, yFoot, 0.05], pp > 0.01 ? ramp(t, tPushes - 0.1, tPushes + 0.25, 'outCubic') : 0);

      // hole highlight ("a hole near the rim")
      const ha = t >= T.pin && t < T.rise ? window01(t, tHole - 0.05, T.rise - 0.1, 0.12, 0.25) : 0;
      show(holeRing, 0.9 * ha); holeRing.position.set(XP, lidTop(XP) + 0.006, 0);
      holeRing.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tHole + 0.1, 0.4));

      // notch ring: yellow on "notch"; red with a white core when the lid is blocked; green when it turns free
      let na = 0, nc = YEL, core = 0;
      const blockA = blockedAt.reduce((m, tb) => Math.max(m, window01(t, tb - 0.02, tb + 0.75, 0.06, 0.3)), 0);
      if (t >= T.lock && t < T.twist) {
        const ya = window01(t, tNotch - 0.05, tJ3 - 0.05, 0.12, 0.08);
        if (blockA > 0.01) { na = blockA; nc = RED; core = blockA; } else { na = ya; }
        if (t >= tLocks - 0.05) { na = Math.max(blockA, window01(t, tLocks - 0.05, T.twist, 0.08, 0.2)); nc = RED; core = na; }
      } else if (blockA > 0.01) { na = blockA; nc = RED; core = blockA; }
      if (t >= T.twist && t < T.loop) { const ga = window01(t, tTurns - 0.05, T.loop, 0.12, 0.15); if (ga > 0.01) { na = ga; nc = GREEN; core = 0; } }
      show(notchRing, 0.9 * na); show(notchCore, 0.85 * core);
      const ny = BR.y1 + 0.01;
      notchRing.position.set(XP, ny, 0); notchCore.position.set(XP, ny, 0);
      notchRing.material.color.copy(nc).multiplyScalar(1 + 0.7 * blockedAt.reduce((m, tb) => m + pulse(t, tb + 0.04, 0.35), 0) + 0.5 * pulse(t, tNotch + 0.1, 0.4));
      notchCore.material.color.copy(WHITE);

      // twist arrow: yellow (you twist), red while blocked, green when the lid turns free
      let aa = 0, ac = YEL;
      if (t < T.part) aa = window01(t, tJ1 - 0.35, T.part - 0.05, 0.15, 0.2);
      else if (t >= T.lock && t < T.twist) aa = Math.max(window01(t, tJ3 - 0.4, tJ3 + 0.8, 0.15, 0.25), window01(t, tJ4 - 0.35, tItself + 0.3, 0.12, 0.25));
      else if (t >= T.twist && t < T.loop) { aa = window01(t, tTurns - 0.15, T.loop, 0.12, 0.15); ac = GREEN; }
      if (blockA > 0.3 && ac !== GREEN) ac = RED;
      twistArrow.visible = aa > 0.01; taMat.opacity = 0.95 * aa; taMat.color.copy(ac);
      twistArrow.rotation.y = phi;

      // tab glow: the lid's tabs on "tabs", the pot's on "tabs" (second); slide under
      const lt = t >= T.part && t < T.problem ? window01(t, tTabs - 0.05, T.problem - 0.05, 0.12, 0.2) : 0;
      lidTabs.forEach((g) => { show(g, 0.55 * lt); g.material.color.copy(YEL).multiplyScalar(0.9 + 0.5 * pulse(t, tTabs + 0.1, 0.4)); });
      const ptA = t >= T.part && t < T.problem ? window01(t, tTabs2 - 0.05, T.problem - 0.05, 0.12, 0.2) : 0;
      potTabs.forEach((g) => { show(g, 0.6 * ptA); g.material.color.copy(YEL).multiplyScalar(0.9 + 0.5 * pulse(t, tTabs2 + 0.1, 0.4)); });

      // part glows
      M.pin.emissiveIntensity = 0.1 + 0.8 * pulse(t, tPinW + 0.12, 0.5) + 0.35 * (t >= T.pin && t < T.rise ? window01(t, tPinW, T.rise, 0.2, 0.3) : 0) + 0.7 * pulse(t, tUp + 0.2, 0.45) + 0.6 * pulse(t, tDrops + 0.1, 0.4);
      M.bracket.emissiveIntensity = 0.35 * pulse(t, tHandle + 0.15, 0.5) + 0.2 * pulse(t, tNotch + 0.1, 0.4);
      M.potHandle.emissiveIntensity = 0.12 * pulse(t, tHandle + 0.15, 0.5);
      water.emissiveIntensity = 0.12;

      void B;
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    const blocked = (tb) => { SND(tb + 0.06, 'thunk', -10, { pitch: 1.1 }); SND(tb + 0.1, 'buzz', -15); };
    SND(0.0, 'shimmer', -8);
    SND(tJ1 - 0.1, 'turn', -17, { dur: 0.2 }); blocked(tJ1);
    SND(tJ2 - 0.1, 'turn', -17, { dur: 0.2 }); blocked(tJ2);
    cutWhoosh(T.part);
    SND(T.part + 0.05, 'slide', -16, { dur: 0.5 });
    SND(tTwists + 0.3, 'click', -11, { pitch: 0.9 });
    SND(tTabs - 0.35, 'turn', -14, { dur: tPot + 0.45 - tTabs });
    SND(tTabs + 0.05, 'pop', -12);
    SND(tTabs2 + 0.05, 'tick', -13, { pitch: 1.2 });
    SND(tPot + 0.15, 'clunk', -11);
    cutWhoosh(T.problem);
    SND(tSteamP - 0.05, 'pop', -12, { pitch: 0.9 });
    SND(tBlast + 0.05, 'whoosh', -17, { dur: 0.6 });
    SND(tPinW + 0.05, 'pop', -11, { pitch: 1.1 });
    SND(tLoose + 0.08, 'tick', -16, { pitch: 1.5 });
    SND(tLoose + 0.32, 'tick', -18, { pitch: 1.6 });
    SND(tHole + 0.05, 'tick', -14, { pitch: 1.2 });
    cutWhoosh(T.rise);
    SND(tBuilds, 'slide', -18, { dur: 0.6 });
    SND(tPinR - 0.1, 'slide', -14, { dur: tUp + 0.2 - (tPinR - 0.1) });
    SND(tUp + 0.22, 'click', -9, { pitch: 1.1 });
    cutWhoosh(T.lock);
    SND(tNotch + 0.05, 'pop', -11);
    SND(tHandle + 0.1, 'tick', -14, { pitch: 1.1 });
    SND(tJ3 - 0.1, 'turn', -17, { dur: 0.2 }); blocked(tJ3);
    blocked(tJ4);
    SND(tItself + 0.25, 'clunk', -12);
    cutWhoosh(T.twist);
    SND(tSteamT - 0.1, 'whoosh', -15, { dur: tDrops - tSteamT + 0.4 });
    // the pin's bounces as it drops (found from the same bounce curve)
    { let prev = 1; let falling = true; for (let t = tDrops - 0.12; t < tDrops + 0.25; t += 1 / 240) { const y = pinUp(t); if (falling && y > prev + 1e-5) { SND(t, 'tick', -13 + (t > tDrops + 0.05 ? -5 : 0), { pitch: 1.4 }); falling = false; } if (!falling && y < prev - 1e-5) falling = true; prev = y; } }
    SND(tTurns - 0.05, 'turn', -13, { dur: tFree + 0.4 - tTurns });
    SND(tFree + 0.4, 'ding', -12);
    cutWhoosh(T.loop);
    SND(T.end - 0.35, 'slide', -17, { dur: 0.35 });

    return { update, sounds };
  },
};
