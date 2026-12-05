// Episode 003 — the click pen's rotating cam.
// Two "sets" share the stage and are cut between with a whip-pan:
//   pen — the whole pen sliced lengthwise: button, cam, ink tube, spring, tip
//   cam — close-up of the cam inside the barrel (barrel glass, its ribs solid): the cam's lugs stepping
//         round under the button's angled teeth, onto the short ledge, into the long slot
// One mechanical state (lug angle c and lug height y) drives both sets, so they always agree.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, clamp, lerp, invLerp, ease, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const QUARTER = Math.PI / 2;

    // ------------------------------------------------------------------ cam track (CAM units)
    // Unrolled coordinates: s = angle / 90 deg (one period per lug, four lugs), y = height.
    // Each barrel rib hangs down between two long slots; its underside is two ramps rising in +s, the
    // first ending in a short ledge (a pocket closed by a wall), the second leading into the next slot.
    const M = 0.42;                          // slope of every ramp and tooth (y per s)
    const HW = 0.09, HL = 0.28;              // lug half-width (s), lug height
    const CH = 0.11;                         // slot half-width (s)
    const S_WALL = 0.59, S_R2 = 0.89;        // ledge wall, end of the second ramp
    const RIB_TOP = 1.05;
    const ramp1 = (s) => M * (s - CH);       // s in [0.11, 0.59] (mod 1)
    const ramp2 = (s) => M * (s - S_WALL);   // s in [0.59, 0.89]
    const Y_SLOT = 0.764;                    // lug top, up in the long slot (tip in)
    const Y_LEDGE = ramp1(0.5);              // lug top, on the ledge (tip out)
    const Y_LOW = -0.1;                      // lug top, button pressed: below every rib
    const R_CORE = 0.36, R_LUG0 = 0.3, R_LUG1 = 0.6, R_RIB0 = 0.49, R_RIB1 = 0.645, R_WALL = 0.64, R_OUT = 0.74;
    const R_PL = 0.46, PL_LEN = 2.3;         // plunger (the button's inner end)
    const CORE_DROP = 0.75;                  // cam body bottom below the lug top: the ink tube sits there

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      spring: cue('spring') - 0.06, cam: cue('cam') - 0.08, teeth: cue('teeth') - 0.06, ledge: cue('ledge') - 0.06,
      hold: cue('ledge:tip') - 0.12, twist2: cue('slot:the') - 0.12, home: cue('home') - 0.08, push: cue('push') - 0.1,
      ledge2: cue('push:ledge') - 0.28, loop: cue('loop') - 0.08, end: duration,
    };
    // the clicks: press (tp -> tb), twist (r0 -> r1, still pressed), release (rel, for dur seconds)
    const CL = [
      { tp: 0.02, tb: 0.24, r0: 0.18, r1: 0.34, rel: 0.4, dur: 0.38 },                                     // hook: tip out
      { tp: cue('spring:pushes') - 0.42, tb: cue('spring:pushes') - 0.2, r0: cue('spring:pushes') - 0.24, r1: cue('spring:pushes') - 0.06, rel: cue('spring:pushes') + 0.12, dur: 0.8 },
      { tp: cue('teeth:click') - 0.04, tb: cue('teeth:click') + 0.5, r0: cue('teeth:twist'), r1: cue('teeth:twist') + 0.6, rel: cue('ledge:go') + 0.05, dur: 0.5 },
      { tp: cue('slot:again') - 0.02, tb: cue('slot:again') + 0.5, r0: cue('slot:twist'), r1: cue('slot:twist') + 0.56, rel: cue('home:shoves') - 0.05, dur: 1.2 },
      { tp: T.push - 0.22, tb: T.push - 0.04, r0: T.push - 0.08, r1: T.push + 0.06, rel: T.push + 0.1, dur: 0.38 },
      { tp: T.loop + 0.1, tb: T.loop + 0.3, r0: T.loop + 0.25, r1: T.loop + 0.4, rel: T.loop + 0.44, dur: 0.5 },
    ];
    const NUDGE = { tp: cue('cam:presses') - 0.04, tm: cue('cam:presses') + 0.22, te: cue('cam:presses') + 0.5, depth: 0.3 };
    const S_SCALE = 0.86;                    // one s unit as a length (for even speed along a path)

    function pathAt(pts, u) {
      const seg = [];
      let total = 0;
      for (let i = 1; i < pts.length; i++) { const L = Math.hypot((pts[i][0] - pts[i - 1][0]) * S_SCALE, pts[i][1] - pts[i - 1][1]); seg.push(L); total += L; }
      let d = clamp(u) * total;
      for (let i = 0; i < seg.length; i++) {
        if (d <= seg[i] || i === seg.length - 1) { const f = seg[i] > 0 ? clamp(d / seg[i]) : 1; return { c: lerp(pts[i][0], pts[i + 1][0], f), y: lerp(pts[i][1], pts[i + 1][1], f) }; }
        d -= seg[i];
      }
      return { c: pts[pts.length - 1][0], y: pts[pts.length - 1][1] };
    }
    const releasePath = (c0, toLedge) => (toLedge
      ? [[c0, Y_LOW], [c0, ramp1(0.25)], [c0 + 0.25, Y_LEDGE]]
      : [[c0, Y_LOW], [c0, ramp2(0.75)], [c0 + 0.23, ramp2(0.98)], [c0 + 0.25, ramp2(0.98) + 0.1], [c0 + 0.25, Y_SLOT]]);

    /** The whole mechanism's state: lug angle c (in periods) and lug-top height y. */
    function mech(t) {
      for (let i = 0; i < CL.length; i++) {
        const k = CL[i], c0 = i * 0.5, toLedge = i % 2 === 0, yStart = toLedge ? Y_SLOT : Y_LEDGE;
        if (t < k.tp) {
          let y = yStart;
          if (t > NUDGE.tp && t < NUDGE.te) y -= NUDGE.depth * (t < NUDGE.tm ? ramp(t, NUDGE.tp, NUDGE.tm, 'inOut') : 1 - ramp(t, NUDGE.tm, NUDGE.te, 'outCubic'));
          return { c: c0, y };
        }
        if (t < k.rel) return { c: c0 + 0.25 * ramp(t, k.r0, k.r1, 'inOut'), y: tween(t, k.tp, k.tb, yStart, Y_LOW, 'inOut') };
        if (t < k.rel + k.dur) return pathAt(releasePath(c0 + 0.25, toLedge), ramp(t, k.rel, k.rel + k.dur, 'inOutSine'));
      }
      return { c: CL.length * 0.5, y: CL.length % 2 ? Y_LEDGE : Y_SLOT };
    }
    /** The plunger rests on the lug tops: its sawtooth (fixed in s) sits on the highest point of contact. */
    const smod = (s) => ((s % 0.5) + 0.5) % 0.5;
    function plungerY({ c, y }) {
      let best = -Infinity;
      for (let j = 0; j <= 18; j++) { const s = c - HW + (2 * HW * j) / 18; best = Math.max(best, y + M * (s - c) - M * smod(s)); }
      return best;
    }

    // ------------------------------------------------------------------ geometry helper: solids wrapped round the axis
    // cols: [[s, yBottom, yTop], ...] with s increasing (repeat an s to make a vertical step); r0..r1 radially.
    const P3 = (s, r, y) => { const a = s * QUARTER; return [r * Math.sin(a), y, r * Math.cos(a)]; };
    function wrapSolid(cols, r0, r1, nY = 4) {
      const pos = [];
      const quad = (a, b, c, d) => pos.push(...a, ...b, ...c, ...a, ...c, ...d);
      for (let i = 0; i + 1 < cols.length; i++) {
        const [sa, ba, ta] = cols[i], [sb, bb, tb] = cols[i + 1];
        if (sb > sa + 1e-9) {
          for (let j = 0; j < nY; j++) {
            const ya0 = lerp(ba, ta, j / nY), ya1 = lerp(ba, ta, (j + 1) / nY), yb0 = lerp(bb, tb, j / nY), yb1 = lerp(bb, tb, (j + 1) / nY);
            quad(P3(sa, r1, ya0), P3(sb, r1, yb0), P3(sb, r1, yb1), P3(sa, r1, ya1));
            if (r0 > 0) quad(P3(sa, r0, ya0), P3(sa, r0, ya1), P3(sb, r0, yb1), P3(sb, r0, yb0));
          }
          quad(P3(sa, r0, ta), P3(sa, r1, ta), P3(sb, r1, tb), P3(sb, r0, tb));
        }
        if (Math.abs(bb - ba) > 1e-9 || sb > sa + 1e-9) quad(P3(sa, r0, ba), P3(sb, r0, bb), P3(sb, r1, bb), P3(sa, r1, ba));
      }
      const [s0, b0, t0] = cols[0], [s1, b1, t1] = cols[cols.length - 1];
      quad(P3(s0, r0, b0), P3(s0, r1, b0), P3(s0, r1, t0), P3(s0, r0, t0));
      quad(P3(s1, r0, b1), P3(s1, r0, t1), P3(s1, r1, t1), P3(s1, r1, b1));
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.computeVertexNormals();
      return P.smoothExtrusion(g, Math.PI / 5);
    }
    function ribCols(k) {
      const cols = [];
      for (let i = 0; i <= 24; i++) { const s = CH + ((S_WALL - CH) * i) / 24; cols.push([k + s, ramp1(s), RIB_TOP]); }
      for (let i = 0; i <= 14; i++) { const s = S_WALL + ((S_R2 - S_WALL) * i) / 14; cols.push([k + s, ramp2(s), RIB_TOP]); }
      return cols;
    }
    function lugCols(k) {
      const cols = [];
      for (let i = 0; i <= 8; i++) { const s = -HW + (2 * HW * i) / 8; cols.push([k + s, -HL, M * s]); }
      return cols;
    }
    function plungerCols() {
      const cols = [];
      for (let n = 0; n < 8; n++) for (let i = 0; i <= 10; i++) { const s = (i / 10) * 0.5; cols.push([n * 0.5 + s, M * s, PL_LEN]); }
      return cols;
    }

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const BARREL = '#5c6474', BARREL_CUT = '#8b95a8', RIB = '#8d97aa', PLUNGER = '#a9b1be', INK = '#283252';
    const camMat = () => mat.signal(C.hot, 0.18);
    const plMat = () => { const m = mat.plastic(PLUNGER, 0.42); m.emissive = col(C.accent); m.emissiveIntensity = 0; return m; };
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });

    /** Cam body (orange): core + four lugs, lug top centre at local y = 0. */
    function makeCam(material) {
      const g = new THREE.Group();
      const core = P.cylinder(R_CORE, CORE_DROP - 0.04, material); core.position.y = -(CORE_DROP + 0.04) / 2; g.add(core);
      for (let k = 0; k < 4; k++) g.add(P.mesh(wrapSolid(lugCols(k), R_LUG0, R_LUG1, 2), material));
      return g;
    }
    function makePlunger(material, button) {
      const g = new THREE.Group();
      g.add(P.mesh(wrapSolid(plungerCols(), 0, R_PL, 3), material));
      if (button) {
        const pts = []; for (let i = 0; i <= 12; i++) { const a = (i / 12) * QUARTER; pts.push(new THREE.Vector2(Math.cos(a) * R_PL, PL_LEN + Math.sin(a) * 0.32)); }
        pts.push(new THREE.Vector2(0, PL_LEN + 0.32));
        pts.unshift(new THREE.Vector2(0, PL_LEN));
        g.add(P.mesh(new THREE.LatheGeometry(pts, 64), material));
      }
      return g;
    }
    const ribsGeo = [0, 1, 2, 3].map((k) => wrapSolid(ribCols(k), R_RIB0, R_RIB1, 6));

    // =================================================================== PEN SET (pen units; axis = Y)
    const SP = 0.24, Y_C0 = 0.77;                         // cam units -> pen units, cam origin height in the pen
    const REF_COLLAR = -1.723, REF_TIP = -2.12, REF_LEN = 2.233;   // ink tube, measured down from its top
    const SEAT = -1.4, NOSE_Y = -1.5;
    const penRefTop = (m) => Y_C0 + SP * (m.y - CORE_DROP);
    const pen = new THREE.Group(); scene.add(pen);
    const PN = {};
    {
      const prof = [[0.125, 1.2], [0.125, 1.16], [0.154, 1.16], [0.154, -1.15], [0.036, -1.47], [0.036, NOSE_Y], [0.062, NOSE_Y], [0.178, -1.12], [0.178, 1.2]];
      const body = P.latheCut(prof, withClip(mat.plastic(BARREL, 0.4), clipBack), mat.cut(BARREL_CUT), { phiStart: QUARTER, phiLength: Math.PI });
      pen.add(body);
      const lathe = new THREE.LatheGeometry([...prof, prof[0]].map(([r, y]) => new THREE.Vector2(r, y)), 96, -QUARTER, Math.PI);
      PN.skinMat = mat.plastic(BARREL, 0.4, { transparent: true, side: THREE.DoubleSide });
      PN.skin = P.mesh(lathe, PN.skinMat); pen.add(PN.skin);
      const glass = new THREE.Mesh(lathe, mat.ghost(C.ghost, 0.035, 0.42)); noShadow(glass); pen.add(glass);
      // the cam parts, scaled into the pen
      const camP = new THREE.Group(); camP.position.y = Y_C0; camP.scale.setScalar(SP); pen.add(camP);
      const ribMatP = withClip(mat.plastic(RIB, 0.5), clipBack);
      ribsGeo.forEach((g) => camP.add(P.mesh(g, ribMatP)));
      PN.camMat = camMat(); PN.cam = makeCam(PN.camMat); camP.add(PN.cam);
      PN.plMat = plMat(); PN.plunger = makePlunger(PN.plMat, true); camP.add(PN.plunger);
      // ink tube (moves as one piece; its top rests on the cam)
      const ref = new THREE.Group(); pen.add(ref); PN.ref = ref;
      const tube = P.mesh(new THREE.CylinderGeometry(0.055, 0.055, -REF_COLLAR, 40), mat.glass('#e6eef8', 0.5)); tube.position.y = REF_COLLAR / 2; tube.castShadow = false; ref.add(tube);
      const ink = P.cylinder(0.038, 1.35, mat.plastic(INK, 0.5)); ink.position.y = -0.98; ref.add(ink);
      const capTop = P.cylinder(0.055, 0.03, mat.plastic('#eef1f5', 0.4)); capTop.position.y = -0.015; ref.add(capTop);
      const collar = P.cylinder(0.064, 0.03, mat.plastic('#eef1f5', 0.4)); collar.position.y = REF_COLLAR + 0.015; ref.add(collar);
      const thin = P.cylinder(0.026, REF_COLLAR - REF_TIP, mat.steel()); thin.position.y = (REF_COLLAR + REF_TIP) / 2; ref.add(thin);
      const cone = P.cylinder(0.012, 0.095, mat.brass(), { rTop: 0.026 }); cone.position.y = REF_TIP - 0.0475; ref.add(cone);
      const ball = P.sphere(0.012, mat.steel(), 20); ball.position.y = -REF_LEN + 0.012; ref.add(ball);
      PN.springMat = mat.signal(C.cold, 0.15);
      PN.spring = P.spring({ radius: 0.052, wire: 0.011, turns: 9, length: 0.45, material: PN.springMat }); PN.spring.position.y = SEAT; pen.add(PN.spring);
      PN.springLen = 0.45;
      // annotations: the thumb's push, the spring's push, the push on the tip, a ring at the tip
      PN.thumbMat = mat.emissive(C.accent, 2.0); PN.thumbMat.transparent = true;
      PN.thumb = P.arrow(PN.thumbMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); PN.thumb.renderOrder = 12; pen.add(PN.thumb);
      PN.upMat = mat.emissive(C.cold, 2.0); PN.upMat.transparent = true;
      PN.up = P.arrow(PN.upMat, { shaft: 0.022, head: 0.06, headLength: 0.12 }); PN.up.renderOrder = 12; pen.add(PN.up);
      PN.pushMat = mat.emissive(C.accent, 2.0); PN.pushMat.transparent = true;
      PN.push = P.arrow(PN.pushMat, { shaft: 0.026, head: 0.07, headLength: 0.14 }); PN.push.renderOrder = 12; pen.add(PN.push);
      PN.ringMat = mat.glow(); PN.ring = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.011, 10, 64), PN.ringMat);
      PN.ring.rotation.x = QUARTER; PN.ring.position.y = NOSE_Y - 0.01; PN.ring.renderOrder = 10; pen.add(PN.ring);
      PN.coreMat = mat.glow(); PN.core = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.0045, 8, 64), PN.coreMat);
      PN.core.rotation.x = QUARTER; PN.core.position.y = NOSE_Y - 0.01; PN.core.renderOrder = 11; pen.add(PN.core);
      PN.coreMat.color.setScalar(1.6);
    }

    // =================================================================== CAM SET (CAM units; axis = Y)
    const camSet = new THREE.Group(); scene.add(camSet);
    const CM = {};
    {
      const prof = [[R_WALL, -3.2], [R_OUT, -3.2], [R_OUT, 2.6], [R_WALL, 2.6]];
      // the close-up orbits the barrel, so the whole barrel is glass here (its ribs stay solid)
      const glass = new THREE.Mesh(new THREE.LatheGeometry([...prof, prof[0]].map(([r, y]) => new THREE.Vector2(r, y)), 128), mat.ghost(C.ghost, 0.03, 0.4));
      noShadow(glass); camSet.add(glass);
      CM.ribMat = mat.plastic(RIB, 0.5, { transparent: true });   // always flagged transparent: the flag is compiled into the shader
      ribsGeo.forEach((g) => camSet.add(P.mesh(g, CM.ribMat)));
      CM.camMat = camMat(); CM.cam = makeCam(CM.camMat); camSet.add(CM.cam);
      CM.plMat = plMat(); CM.plunger = makePlunger(CM.plMat, false); camSet.add(CM.plunger);
      CM.ref = new THREE.Group(); camSet.add(CM.ref);
      const tube = P.mesh(new THREE.CylinderGeometry(0.23, 0.23, 3.4, 48), mat.glass('#e6eef8', 0.5)); tube.position.y = -1.7; tube.castShadow = false; CM.ref.add(tube);
      const ink = P.cylinder(0.16, 3.2, mat.plastic(INK, 0.5)); ink.position.y = -1.75; CM.ref.add(ink);
      const capTop = P.cylinder(0.23, 0.08, mat.plastic('#eef1f5', 0.4)); capTop.position.y = -0.04; CM.ref.add(capTop);

      // annotations: ledge (period 0), long slot (period 1), blocked bar, twist arc, the path into the slot
      const RG = 0.655;
      const pts = (list) => list.map(([s, y]) => new THREE.Vector3(...P3(s, RG, y)));
      const glowTube = (list, r) => { const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts(list), false, 'catmullrom', 0.1), 80, r, 8, false), mat.glow()); m.renderOrder = 10; camSet.add(m); return m; };
      const ledgeList = []; for (let i = 0; i <= 10; i++) { const s = 0.4 + (0.19 * i) / 10; ledgeList.push([s, ramp1(s) + 0.004]); }
      for (let i = 1; i <= 6; i++) ledgeList.push([S_WALL + 0.004, ramp1(S_WALL) * (1 - i / 6)]);
      CM.ledge = glowTube(ledgeList, 0.017);
      const vline = (s, y0) => { const l = []; for (let i = 0; i <= 8; i++) l.push([s, lerp(y0, RIB_TOP - 0.02, i / 8)]); return l; };
      CM.slotA = glowTube(vline(S_R2 - 0.004, ramp2(S_R2)), 0.015);
      CM.slotB = glowTube(vline(1 + CH + 0.004, 0.0), 0.015);
      const blockList = []; for (let i = 0; i <= 8; i++) { const s = 0.42 + (0.165 * i) / 8; blockList.push([s, ramp1(s) + 0.006]); }
      CM.block = glowTube(blockList, 0.03); CM.blockCore = glowTube(blockList, 0.012); CM.blockCore.renderOrder = 11;
      CM.blockCore.material.color.setScalar(1.6);
      // twist arc (in the horizontal plane, below the lugs)
      CM.arcMat = mat.glow(); CM.arcMat.color.copy(col(C.accent).multiplyScalar(2.0));
      CM.arcG = new THREE.Group(); camSet.add(CM.arcG);
      CM.arc = new THREE.Mesh(new THREE.BufferGeometry(), CM.arcMat); CM.arc.rotation.x = QUARTER; CM.arc.renderOrder = 11; CM.arcG.add(CM.arc);
      CM.arcHead = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.15, 20), CM.arcMat); CM.arcHead.renderOrder = 11; camSet.add(CM.arcHead);
      // the route into the long slot: beads of light along it
      const route = [];
      route.push(...[[0.75, -0.24], [0.75, -0.05]]);
      for (let i = 0; i <= 6; i++) { const s = 0.75 + (0.23 * i) / 6; route.push([s, ramp2(s) - 0.12]); }
      route.push([1.0, 0.2], [1.0, 0.45], [1.0, 0.7]);
      CM.routeCurve = new THREE.CatmullRomCurve3(route.map(([s, y]) => new THREE.Vector3(...P3(s, 0.62, y))), false, 'catmullrom', 0.3);
      CM.route = P.flow(CM.routeCurve, { count: 22, size: 0.024, color: C.accent, intensity: 2.2 }); CM.route.renderOrder = 12; camSet.add(CM.route);
      // the push on the ink tube (twist line of the push sentence)
      CM.upMat = mat.emissive(C.accent, 2.0); CM.upMat.transparent = true;
      CM.up = P.arrow(CM.upMat, { shaft: 0.035, head: 0.09, headLength: 0.18 }); CM.up.renderOrder = 12; camSet.add(CM.up);
    }
    function setArc(phi0, phi1, alpha, y) {
      const L = phi1 - phi0;
      CM.arcG.visible = CM.arcHead.visible = alpha > 0.01 && L > 0.02;
      if (!CM.arcG.visible) return;
      CM.arcMat.opacity = alpha;
      const R = 0.86;
      CM.arc.geometry.dispose();
      CM.arc.geometry = new THREE.TorusGeometry(R, 0.02, 10, 40, L);
      CM.arcG.rotation.y = phi1 - QUARTER; CM.arcG.position.y = y;
      CM.arcHead.position.set(R * Math.sin(phi1), y, R * Math.cos(phi1));
      CM.arcHead.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(Math.cos(phi1), 0, -Math.sin(phi1)));
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT ', ['HOLDS', 'accent']], ['THE TIP OUT?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 100, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 100 });
    const springMid = () => new THREE.Vector3(-0.05, PN.spring.position.y + 0.55 * PN.springLen, 0.03);
    overlay.label({ text: 'Spring', color: C.cold, anchor: () => springMid(), at: [250, 560], from: cue('spring:spring') - 0.1, to: T.cam - 0.3 });
    const camFront = () => new THREE.Vector3(R_CORE * Math.sin(0.25), CM.cam.position.y - 0.45, R_CORE * Math.cos(0.25));
    overlay.label({ text: 'Cam', color: C.hot, anchor: camFront, at: [250, 1050], from: cue('cam:cam') - 0.1, to: T.teeth + 0.9 });
    overlay.label({ text: 'Ledge', color: C.accent, anchor: new THREE.Vector3(...P3(0.5, 0.655, ramp1(0.5) + 0.02)), at: [800, 420], from: cue('ledge:ledge') - 0.1, to: T.hold - 0.15 });
    overlay.label({ text: 'Long slot', color: C.accent, anchor: new THREE.Vector3(...P3(1.0, 0.655, 0.85)), at: [760, 390], from: cue('slot:long') - 0.1, to: T.home - 0.15 });

    // ------------------------------------------------------------------ camera
    const PEN0 = { center: [0, 0.2, 0], width: 4.8, az: -22, el: 10 };
    const shots = [
      [0, PEN0],
      [1.6, { center: [0, 0.15, 0], width: 4.5, az: -10, el: 8 }, 'outCubic'],
      [T.spring - 0.2, { center: [0, 0.05, 0], width: 4.25, az: -6, el: 8 }, 'linear'],
      [T.spring + 0.6, { center: [0, -1.1, 0], width: 1.55, az: -16, el: 7 }, 'inOut'],
      ...whipOut(T.cam, { center: [0, -1.12, 0], width: 1.45, az: 2, el: 6 }, 40),
      ...whipIn(T.cam, { center: [0, 0.2, 0], width: 2.75, az: 6, el: 10 }, -45),
      [T.teeth, { center: [0, 0.15, 0], width: 2.6, az: 12, el: 9 }, 'linear'],
      [cue('teeth:twist') + 0.2, { center: [0, 0.05, 0], width: 2.45, az: 20, el: 8 }, 'inOut'],
      [T.ledge + 0.2, { center: [0, 0.08, 0], width: 2.45, az: 28, el: 9 }, 'inOut'],
      ...whipOut(T.hold, { center: [0, 0.12, 0], width: 2.5, az: 36, el: 9 }, 40),
      ...whipIn(T.hold, { center: [0, 0.0, 0], width: 4.25, az: -18, el: 9 }, -45),
      ...whipOut(T.twist2, { center: [0, 0.0, 0], width: 4.1, az: -8, el: 8 }, 40),
      ...whipIn(T.twist2, { center: [0, 0.05, 0], width: 2.5, az: 46, el: 9 }, -45),
      [cue('slot:long') - 0.3, { center: [0, 0.25, 0], width: 2.7, az: 60, el: 10 }, 'inOut'],
      ...whipOut(T.home, { center: [0, 0.3, 0], width: 2.75, az: 64, el: 10 }, 40),
      ...whipIn(T.home, { center: [0, 0.0, 0], width: 4.25, az: 16, el: 9 }, -45),
      [T.push + 0.3, { center: [0, 0.0, 0], width: 4.1, az: 8, el: 8 }, 'linear'],
      [T.push + 0.85, { center: [0, -1.4, 0], width: 1.8, az: -10, el: 6 }, 'inOut'],
      ...whipOut(T.ledge2, { center: [0, -1.4, 0], width: 1.75, az: -4, el: 6 }, 40),
      ...whipIn(T.ledge2, { center: [0, 0.15, 0], width: 2.6, az: 28, el: 9 }, -45),
      ...whipOut(T.loop, { center: [0, 0.15, 0], width: 2.5, az: 36, el: 9 }, 40, 0.16),
      ...whipIn(T.loop, { center: [0, 0.1, 0], width: 4.4, az: -8, el: 8 }, -45),
      [T.end, PEN0, 'inOut'],
    ];
    assertShotOrder(shots);
    const inPen = (t) => t < T.cam || (t >= T.hold && t < T.twist2) || (t >= T.home && t < T.ledge2) || t >= T.loop;

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.3), RED = col(C.stop).multiplyScalar(2.4), ACC = col(C.accent).multiplyScalar(2.1);
    const tBlock = cue('push:budge') + 0.32, tHolds = cue('push:holds') + 0.42;
    const tLedgeGlow = cue('ledge:ledge') - 0.05, tSlotGlow = cue('slot:long') - 0.1;
    const tTeeth = cue('teeth:angled') + 0.05;

    function update(t) {
      const penOn = inPen(t);
      pen.visible = penOn; camSet.visible = !penOn;
      const m = mech(t), pY = plungerY(m);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tBlock - 0.02, 0.03) + shake(t, tHolds - 0.02, 0.03);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (penOn) {
        stage.floor.visible = true; stage.floor.position.y = -1.9;
        stage.aimKey([0, -0.1, 0], 2.0, [3.0, 7.5, 7]);
        // the glass move
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.end - 0.9, T.end, 'inOut');
        setOpacity(PN.skinMat, solid); PN.skin.visible = solid > 0.004; PN.skinMat.depthWrite = false;
        // mechanism
        PN.cam.position.y = m.y; PN.cam.rotation.y = m.c * QUARTER;
        PN.plunger.position.y = pY;
        const refTop = penRefTop(m);
        PN.ref.position.y = refTop;
        PN.springLen = refTop + REF_COLLAR - SEAT;
        PN.spring.setLength(PN.springLen);
        const buttonTop = Y_C0 + SP * (pY + PL_LEN + 0.32);
        // glows
        PN.springMat.emissiveIntensity = 0.15 + 1.0 * pulse(t, cue('hook:spring') + 0.12, 0.45) + 1.1 * pulse(t, cue('spring:spring') + 0.12, 0.5)
          + 0.6 * window01(t, CL[1].rel, CL[1].rel + CL[1].dur, 0.1, 0.3) + 1.0 * pulse(t, cue('home:spring') + 0.12, 0.5) + 0.6 * window01(t, CL[3].rel, CL[3].rel + CL[3].dur, 0.1, 0.3);
        PN.camMat.emissiveIntensity = 0.18;
        PN.plMat.emissiveIntensity = 0.5 * pulse(t, cue('hook:thumb') + 0.1, 0.5);
        // thumb arrow on the button
        let ta = 0, gap = 0.03;
        ta = Math.max(ta, window01(t, -1, 0.75, 0.01, 0.3));
        { const w = window01(t, cue('hook:thumb') - 0.1, cue('hook.end') + 0.35, 0.15, 0.25); if (w > ta) { ta = w; gap = 0.09 - 0.05 * pulse(t, cue('hook:thumb') + 0.15, 0.35); } }
        ta = Math.max(ta, window01(t, CL[3].tp - 0.45, CL[3].tb + 0.25, 0.2, 0.25));
        ta = Math.max(ta, window01(t, CL[4].tp - 0.4, CL[4].rel + 0.25, 0.2, 0.25));
        ta = Math.max(ta, window01(t, CL[5].tp - 0.35, CL[5].rel + 0.2, 0.15, 0.2));
        { const w = ramp(t, T.end - 0.5, T.end - 0.15); if (w > ta) { ta = w; gap = lerp(0.12, 0.03, ramp(t, T.end - 0.5, T.end, 'inOut')); } }
        PN.thumb.setFromTo([0, buttonTop + gap + 0.4, 0], [0, buttonTop + gap, 0], 1);
        PN.thumbMat.opacity = ta; PN.thumb.visible = ta > 0.01;
        // the spring's push (blue, up the ink tube)
        const w1 = window01(t, CL[1].rel - 0.1, CL[1].rel + CL[1].dur + 0.35, 0.15, 0.25);
        const w2 = window01(t, cue('home:shoves') - 0.15, CL[3].rel + CL[3].dur + 0.25, 0.15, 0.25);
        if (w1 >= w2) PN.up.setFromTo([0.21, -1.37, 0], [0.21, -0.97, 0], ramp(t, CL[1].rel - 0.1, CL[1].rel + 0.25, 'outCubic'));
        else PN.up.setFromTo([0.3, -1.3, 0], [0.3, -0.5, 0], ramp(t, cue('home:shoves') - 0.15, cue('home:shoves') + 0.25, 'outCubic'));
        const ua = Math.max(w1, w2);
        PN.upMat.opacity = ua; PN.up.visible = ua > 0.01;
        // the push on the tip
        const pa = window01(t, cue('push:tip') - 0.05, T.ledge2 + 0.1, 0.2, 0.1);
        const jab = 0.05 * (pulse(t, cue('push:tip') + 0.3, 0.3) + pulse(t, cue('push:budge') + 0.25, 0.3));
        const tipY = refTop - REF_LEN;
        PN.push.setFromTo([0, tipY - 0.4 + jab, 0], [0, tipY - 0.02 + jab * 0.2, 0], 1);
        PN.pushMat.opacity = pa; PN.push.visible = pa > 0.01;
        // ring at the tip: yellow "the tip", green "out", red "won't budge"
        let rc = ACC, ra = 0, red = false;
        ra = Math.max(ra, window01(t, cue('hook:tip') - 0.1, cue('hook:out') + 0.6, 0.15, 0.3));
        { const w = window01(t, T.hold + 0.1, T.twist2 - 0.05, 0.15, 0.1); if (w > 0.01) { rc = GREEN; ra = w; } }
        { const w = window01(t, tBlock - 0.06, T.ledge2 + 0.05, 0.08, 0.1); if (w > 0.01) { rc = RED; ra = w; red = true; } }
        const boost = 1 + 0.6 * pulse(t, tBlock + 0.05, 0.4);
        PN.ringMat.color.copy(rc).multiplyScalar(boost); PN.ringMat.opacity = ra; PN.ring.visible = ra > 0.01;
        PN.ring.scale.setScalar(red ? 1.25 : 1); PN.core.scale.setScalar(1.25);
        PN.core.visible = red && ra > 0.01; PN.coreMat.opacity = ra;
      } else {
        stage.floor.visible = false;
        stage.aimKey([0, 0.2, 0], 2.2, [3.2, 7.5, 7]);
        CM.cam.position.y = m.y; CM.cam.rotation.y = m.c * QUARTER;
        // while the cam is introduced the ribs in front of it turn to glass for a moment
        { const o = 1 - 0.68 * window01(t, T.cam + 0.25, T.teeth + 0.15, 0.4, 0.45); CM.ribMat.opacity = o; CM.ribMat.depthWrite = o > 0.9; }
        CM.plunger.position.y = pY;
        CM.ref.position.y = m.y - CORE_DROP;
        CM.camMat.emissiveIntensity = 0.18 + 0.7 * pulse(t, cue('cam:toothed') + 0.15, 0.5) + 0.9 * pulse(t, cue('cam:cam') + 0.12, 0.5);
        // angled teeth: a sweep of light round the crown, then held while they twist the cam
        CM.plMat.emissiveIntensity = 0.75 * window01(t, tTeeth, CL[2].r1 + 0.2, 0.12, 0.3) + 0.35 * pulse(t, cue('cam:presses') + 0.1, 0.4);
        // twist arc
        const arcOf = (k) => {                       // the arc follows the lug nearest the camera
          const c0 = k * 0.5 - Math.floor(k * 0.5);
          return { phiA: (c0 - 0.06) * QUARTER, phiB: (c0 + 0.25 + 0.06) * QUARTER };
        };
        let arcA = 0, arcU = 0, arcK = 2;
        { const w = window01(t, CL[2].r0 - 0.15, CL[2].r1 + 0.7, 0.15, 0.3); if (w > arcA) { arcA = w; arcU = ramp(t, CL[2].r0 - 0.15, CL[2].r1, 'inOut'); arcK = 2; } }
        { const w = window01(t, CL[3].r0 - 0.15, CL[3].r1 + 0.5, 0.15, 0.3); if (w > arcA) { arcA = w; arcU = ramp(t, CL[3].r0 - 0.15, CL[3].r1, 'inOut'); arcK = 3; } }
        { const a = arcOf(arcK); setArc(a.phiA, lerp(a.phiA, a.phiB, arcU), arcA, Y_LOW - HL - 0.2); }
        // ledge and slot glows
        const la = Math.max(window01(t, tLedgeGlow, T.hold + 0.1, 0.12, 0.2), window01(t, T.ledge2, T.loop + 0.1, 0.1, 0.1));
        CM.ledge.material.color.copy(ACC).multiplyScalar(1 + 0.8 * pulse(t, tLedgeGlow + 0.15, 0.4));
        CM.ledge.material.opacity = la; CM.ledge.visible = la > 0.01;
        const sa = window01(t, tSlotGlow, T.home + 0.1, 0.12, 0.2);
        for (const g of [CM.slotA, CM.slotB]) { g.material.color.copy(ACC).multiplyScalar(1 + 0.8 * pulse(t, tSlotGlow + 0.15, 0.4)); g.material.opacity = sa; g.visible = sa > 0.01; }
        CM.route.update(t, { speed: 0.55, amount: ramp(t, tSlotGlow - 0.3, tSlotGlow + 0.5) * (1 - ramp(t, T.home - 0.25, T.home)) });
        // blocked: the push lands on the ledge
        const ba = window01(t, T.ledge2 + 0.1, T.loop + 0.1, 0.12, 0.1);
        CM.block.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tHolds + 0.02, 0.4));
        CM.block.material.opacity = ba; CM.block.visible = ba > 0.01;
        CM.blockCore.material.opacity = ba; CM.blockCore.visible = ba > 0.01;
        const ua = window01(t, T.ledge2 + 0.05, T.loop + 0.1, 0.15, 0.1);
        const jab = 0.06 * pulse(t, tHolds - 0.1, 0.3);
        const a = 0.5 * QUARTER, yr = m.y - CORE_DROP;
        CM.up.setFromTo([0.36 * Math.sin(a), yr - 0.75 + jab, 0.36 * Math.cos(a)], [0.36 * Math.sin(a), yr - 0.12 + jab, 0.36 * Math.cos(a)], 1);
        CM.upMat.opacity = ua; CM.up.visible = ua > 0.01;
      }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    CL.forEach((k, i) => {
      const toLedge = i % 2 === 0;
      S(k.tb - 0.02, 'click', -9, { pitch: 1.1 });                        // the press bottoms out
      if (k.r1 - k.r0 > 0.3) S(k.r0, 'turn', -11, { dur: k.r1 - k.r0 });   // a slow-motion twist, on screen
      if (toLedge) S(k.rel + k.dur - 0.04, 'click', -7, { pitch: 0.9 });    // seats on the ledge
      else { S(k.rel + 0.05, 'slide', -13, { dur: k.dur * 0.8 }); S(k.rel + k.dur - 0.03, 'thunk', -11); }
    });
    S(cue('hook:spring') + 0.1, 'tick', -14, { pitch: 0.8 });
    S(cue('hook:tip') + 0.05, 'pop', -14, { pitch: 1.2 });
    S(cue('hook:thumb') + 0.1, 'pop', -13);
    S(T.spring + 0.1, 'whoosh', -15, { dur: 0.6 });
    S(cue('spring:spring') - 0.1, 'pop', -12);
    cutWhoosh(T.cam);
    S(NUDGE.tm - 0.02, 'click', -15, { pitch: 1.3 });
    S(cue('cam:cam') - 0.1, 'pop', -12);
    for (let i = 0; i < 8; i++) S(tTeeth + i * 0.05, 'tick', -14, { pitch: 1 + i * 0.08 });
    S(tLedgeGlow + 0.35, 'ding', -11);
    cutWhoosh(T.hold);
    cutWhoosh(T.twist2);
    S(cue('slot:long') - 0.1, 'pop', -12);
    cutWhoosh(T.home);
    S(cue('home.end') + 0.02, 'ding', -11, { pitch: 1.19 });
    S(T.push + 0.95, 'whoosh', -15, { dur: 0.5 });
    S(tBlock, 'thunk', -8); S(tBlock, 'buzz', -14);
    cutWhoosh(T.ledge2);
    S(tHolds, 'thunk', -11); S(tHolds, 'buzz', -16);
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
