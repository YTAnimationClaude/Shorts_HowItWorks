// Episode 024 — the metal plate under a stapler (the anvil) hides a second pair of grooves: turned round, it
// bends the staple's legs outward instead of inward, so the staple pulls straight out by hand ("pinning").
// Two "sets" share the stage and are joined by whip-pans:
//   side — the whole stapler in 3D: base, the anvil plate (it turns about its rivet), the head on its hinge
//          (it turns to glass in the first 0.6 s, showing the staple strip inside) and, late on, the sheets.
//          The stapler's long axis is x (front at +x); a staple's crown runs across it, along z.
//   end  — a true cross-section through the staple's plane, seen from the front: the base, the anvil's cut
//          with its two cups, the sheets, the head's nose with the driver, and the staple, whole.
// The staple's legs are COMPUTED from the driver's travel: each leg goes straight down until it leaves the
// paper, then its tip rides the cup's floor, so the leg bends exactly as the groove forces it.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, press: cue('part:press') - 0.1, grooves: cue('grooves') - 0.08, inward: cue('inward') - 0.08,
      spin: cue('spin') - 0.08, outward: cue('outward') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const c = (k) => cue(k) - 0.05;
    const tPlate = c('hook:plate'), tSecret = c('hook:secret'), tSetting = c('hook:setting');
    const tAnvil = c('part:anvil'), tPress = c('part:press'), tLegs = c('part:legs'), tPunch = c('part:punch'), tPaper = c('part:paper');
    const tSlam = c('grooves:slam'), tCurved = c('grooves:curved'), tGrooves = c('grooves:grooves');
    const tBends = c('inward:bends'), tInward = c('inward:inward'), tLock = c('inward:lock'), tFlat = c('inward:flat'), tUnder = c('inward:under');
    const tTwist = c('spin:twist'), tHalfway = c('spin:halfway'), tAround = c('spin:around');
    const tSecond = c('outward:second'), tSlides = c('outward:slides'), tAnd = c('outward:and'), tLegs2 = c('outward:legs');
    const tCurl = c('outward:curl'), tOutward = c('outward:outward'), tInstead = c('outward:instead');
    const tStill = c('payoff:still'), tHolds = c('payoff:holds'), tPulls = c('payoff:pulls'), tHand = c('payoff:hand');
    const tRemover = c('twist:remover'), tTorn = c('twist:torn'), tSplit = c('twist:split'), tLater = c('twist:later');
    const tElse = c('loop:else');

    const setAt = (t) => (t < T.press ? 'side' : t < T.spin ? 'end' : t < T.outward ? 'side' : t < T.twist ? 'end' : 'side');

    // ------------------------------------------------------------------ the staple and the cups (scene units)
    const R = 0.013;                    // staple wire radius
    const CU = 0.15;                    // half the crown: legs at u = +-CU
    const H = 0.06;                     // the paper stack (four sheets)
    const Wc = 0.11, Dc = 0.04;         // a cup's reach along the crown and its depth (tip path)
    const L = H + 2 * R + Wc;           // leg length: a fully bent leg lies flat under the paper
    // the tip path below the paper, x' measured from the leg in the cup's direction
    const floorY = (x) => -Dc * (1 - (x * x) / (Wc * Wc));
    // where the tip is when e of the leg has passed the bend (relative to the bend point)
    function curl(e) {
      if (e <= 1e-6) return [0, 0];
      if (e <= Dc) return [0, -e];
      if (e >= Wc) return [Wc + (e - Wc), 0];
      let a = 0, b = Wc;
      for (let i = 0; i < 32; i++) { const m = (a + b) / 2; if (Math.hypot(m, floorY(m)) < e) a = m; else b = m; }
      const x = (a + b) / 2; return [x, floorY(x)];
    }
    const SG = { A: [1, -1], B: [-1, 1] };   // the direction each leg (left, right) bends: A inward, B outward

    // ------------------------------------------------------------------ materials
    const ANV = C.cold, ANV_CUT = '#9bd4ff';
    const glowCol = (cc, k) => col(cc).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), WHITE = col('#ffffff').multiplyScalar(1.3);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const M = {
      base: mat.plastic('#2c323c', 0.6, { clearcoat: 0.2 }), baseCut: mat.cut('#4b535f'),
      anvil: mat.metal(ANV, 0.32), anvilCut: mat.cut(ANV_CUT),
      head: mat.plastic('#3a4250', 0.5, { transparent: true, clearcoat: 0.3 }), headCut: mat.cut('#5f6878'), headDark: mat.plastic('#2a303a', 0.55),
      staple: mat.metal(C.hot, 0.3), stapleE: mat.metal(C.hot, 0.3), stapleCut: mat.cut('#ffb877'),
      steel: mat.steel(), steelCut: mat.cut('#9aa3b0'),
      paper: mat.plastic('#e9e6de', 0.85, { clearcoat: 0 }), paperCut: mat.cut('#c9c2b2'),
      slot: mat.metal('#1d3c5c', 0.5),
    };
    M.anvil.emissive = col(ANV); M.anvil.emissiveIntensity = 0;
    M.stapleE.emissive = col(C.hot); M.stapleE.emissiveIntensity = 0;
    const ghost = mat.ghost(C.ghost, 0.03, 0.45);
    const paperGhost = mat.ghost('#e9e6de', 0.05, 0.35);

    // ================================================================== SIDE SET (whole stapler)
    const sideSet = new THREE.Group(); scene.add(sideSet);
    const XD = 1.1, AC = XD - 0.16;                         // the driver's x; the anvil's rivet
    const HX = -1.4, HY = 0.26;                              // the head's hinge
    const HLEN = XD + 0.14 - HX;                             // head length from the hinge
    const stapler = new THREE.Group(); sideSet.add(stapler);
    // base: a long rounded block, a hinge post at the back
    { const b = P.box(3.05, 0.16, 0.72, M.base, 0.05); b.position.set(-0.04, -0.08, 0); stapler.add(b);
      const post = P.box(0.3, 0.32, 0.5, M.base, 0.05); post.position.set(-1.4, 0.12, 0); stapler.add(post);
      const pin = P.cylinder(0.05, 0.56, M.steel); pin.rotation.x = Math.PI / 2; pin.position.set(HX, HY, 0); stapler.add(pin); }
    // the anvil plate: turns about its rivet (y axis through x = AC); two pairs of grooves, one at each end
    const anvil = new THREE.Group(); anvil.position.set(AC, 0, 0); stapler.add(anvil);
    { const p = P.box(0.58, 0.04, 0.64, M.anvil, 0.015); p.position.y = 0.012; anvil.add(p);
      const rv = P.cylinder(0.05, 0.03, M.steel); rv.position.set(0, 0.04, 0); anvil.add(rv); }
    // groove slots, and a glow over each (pair A at local +x: bends in; pair B at local -x: bends out)
    const slotGlow = { A: mat.glow(), B: mat.glow() };
    const slotSpec = { A: { x: 0.16, z0: CU - Wc - 0.005, z1: CU + 0.03 }, B: { x: -0.16, z0: CU - 0.03, z1: CU + Wc + 0.005 } };
    const slotGlows = { A: [], B: [] };
    for (const k of ['A', 'B']) for (const s of [1, -1]) {
      const { x, z0, z1 } = slotSpec[k];
      const sl = P.box(0.05, 0.012, z1 - z0, M.slot, 0.004); sl.position.set(x, 0.029, s * (z0 + z1) / 2); anvil.add(sl);
      const g = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.008, z1 - z0 + 0.02), slotGlow[k]); g.position.set(x, 0.04, s * (z0 + z1) / 2); g.renderOrder = 12; anvil.add(g);
      slotGlows[k].push(g);
    }
    // the head: a shell that turns to glass, with the staple strip, its pusher and spring inside
    const head = new THREE.Group(); head.position.set(HX, HY, 0); stapler.add(head);
    const headShell = (m) => { const b = P.box(HLEN, 0.4, 0.5, m, 0.07); b.position.set(HLEN / 2, 0, 0); return b; };
    const headSolid = headShell(M.head); head.add(headSolid);
    const headGhost = noShadow(headShell(ghost)); head.add(headGhost);
    const uPoly = (cu, l, r) => [[-cu - r, -l], [-cu + r, -l], [-cu + r, -r], [cu - r, -r], [cu - r, -l], [cu + r, -l], [cu + r, r], [-cu - r, r]];
    { const strip = P.extrude(uPoly(CU, L, R), HLEN - 0.75, M.staple, { bevel: 0, center: false });
      strip.rotation.y = Math.PI / 2; strip.position.set(0.6, -0.19 + L, 0); head.add(strip);
      const pusher = P.box(0.12, 0.16, 0.26, M.steel, 0.02); pusher.position.set(0.53, -0.1, 0); head.add(pusher);
      const spr = P.spring({ radius: 0.055, wire: 0.011, turns: 8, length: 0.36, material: M.steel }); spr.rotation.z = -Math.PI / 2; spr.position.set(0.1, -0.1, 0); head.add(spr);
      const drv = P.box(0.03, 0.34, 0.33, M.steel, 0.005); drv.position.set(HLEN - 0.14, -0.03, 0); head.add(drv); }
    // the sheets (twist): four sheets that fan apart about their back edge; the staple's holes glow green
    const sheets = [];
    const holeGlow = mat.glow();
    for (let i = 0; i < 4; i++) {
      const g = new THREE.Group(); g.position.set(XD - 1.0, 0.1 + i * 0.016, 0); sideSet.add(g);
      const s = P.box(1.5, 0.012, 1.15, M.paper, 0.004); s.position.set(0.75, 0, -0.05); g.add(s);
      for (const z of [CU, -CU]) {
        const d = new THREE.Mesh(new THREE.CircleGeometry(0.02, 20), mat.plastic('#6b665c', 0.8)); d.rotation.x = -Math.PI / 2; d.position.set(1.0, 0.0065, z); g.add(d);
        const r = new THREE.Mesh(new THREE.TorusGeometry(0.04, 0.009, 8, 40), holeGlow); r.rotation.x = Math.PI / 2; r.position.set(1.0, 0.012, z); r.renderOrder = 12; g.add(r);
      }
      sheets.push(g);
    }
    // the pulled staple, floating away (twist)
    const looseStaple = new THREE.Group(); sideSet.add(looseStaple);
    { const pts = [[0, -L * 0.8, -CU + 0.03], [0, -0.02, -CU], [0, 0, -CU + 0.03], [0, 0, CU - 0.03], [0, -0.02, CU], [0, -L * 0.8, CU - 0.03]];
      looseStaple.add(P.tube(pts, R * 0.9, M.staple, { tension: 0.1, segments: 80 })); }

    // ================================================================== END SET (section through the staple's plane)
    // local axes: x = along the crown (u), y = up, z = toward the camera (the stapler's +x); the cut is z = 0
    const endSet = new THREE.Group(); scene.add(endSet);
    const capSide = (cap, side) => [cap, side];
    const ext = (pts, z0, z1, mats) => { const m = P.extrude(pts, z1 - z0, mats, { bevel: 0, center: false }); m.position.z = z0; return m; };
    // base with the anvil's recess
    const basePts = [[-0.36, -0.2], [0.36, -0.2], [0.36, 0], [0.31, 0], [0.31, -0.09], [-0.31, -0.09], [-0.31, 0], [-0.36, 0]];
    endSet.add(ext(basePts, -1.0, 0, capSide(M.baseCut, M.base)));
    endSet.add(noShadow(ext(basePts, 0, 0.38, ghost)));
    // anvil: a body behind, a thin channel strip at the cut that carries the cup profile
    endSet.add(ext([[-0.31, -0.09], [0.31, -0.09], [0.31, 0], [-0.31, 0]], -0.44, -0.035, capSide(M.anvilCut, M.anvil)));
    endSet.add(noShadow(ext([[-0.31, -0.09], [0.31, -0.09], [0.31, 0], [-0.31, 0]], 0, 0.12, ghost)));
    const cupPoints = (u0, sg) => {
      const xs = [[-0.035, 0], [-0.022, -2 * R - 0.55 * Dc], [-0.01, -2 * R - 0.93 * Dc]];
      for (let i = 0; i <= 24; i++) { const x = (Wc * i) / 24; xs.push([x, -2 * R + floorY(x)]); }
      xs.push([Wc + 0.012, -R], [Wc + 0.024, 0]);
      return xs.map(([x, y]) => [u0 + sg * x, y]);
    };
    function channelProfile(mode) {
      const [sl, sr] = SG[mode];
      const cups = [...cupPoints(-CU, sl), ...cupPoints(CU, sr)].sort((a, b) => a[0] - b[0]);
      return [[-0.31, -0.09], [0.31, -0.09], [0.31, 0], ...cups.reverse(), [-0.31, 0]];
    }
    const channel = {};
    for (const mode of ['A', 'B']) {
      const m = ext(channelProfile(mode), -0.035, 0, capSide(M.anvilCut, M.anvil));
      m.material = [M.anvilCut, M.anvil];
      endSet.add(m); channel[mode] = m;
    }
    // the cups' glow lines (look here) for each mode
    const cupGlow = { A: mat.glow(), B: mat.glow() };
    const cupLines = { A: [], B: [] };
    for (const mode of ['A', 'B']) SG[mode].forEach((sg, i) => {
      const u0 = i === 0 ? -CU : CU; const pts = [];
      for (let k = 0; k <= 16; k++) { const x = -0.012 + ((Wc + 0.01) * k) / 16; pts.push([u0 + sg * x, -2 * R + floorY(clamp(x, 0, Wc)) + 0.004, 0.012]); }
      const tb = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => V3(...p))), 48, 0.009, 8, false), cupGlow[mode]);
      tb.renderOrder = 12; endSet.add(tb); cupLines[mode].push(tb);
    });
    // the sheets (they lift with the staple)
    const paperE = new THREE.Group(); endSet.add(paperE);
    for (let i = 0; i < 4; i++) { const y0 = i * 0.016; paperE.add(ext([[-0.78, y0], [0.62, y0], [0.62, y0 + 0.012], [-0.78, y0 + 0.012]], -1.1, -0.014, capSide(M.paperCut, M.paper))); }
    paperE.add(noShadow(ext([[-0.78, 0], [0.62, 0], [0.62, H], [-0.78, H]], 0.02, 0.5, paperGhost)));
    // the head's nose (an inverted U), the driver blade, the staple strip behind
    const headE = new THREE.Group(); endSet.add(headE);
    const nose = [[-0.21, 0], [-0.17, 0], [-0.17, 0.62], [0.17, 0.62], [0.17, 0], [0.21, 0], [0.21, 0.66], [-0.21, 0.66]];
    headE.add(ext(nose, -1.3, 0, capSide(M.headCut, M.headDark)));
    headE.add(noShadow(ext(nose, 0, 0.1, ghost)));
    const stripE = ext(uPoly(CU, L, R), -1.0, -0.035, [M.staple, M.staple]); stripE.position.y = L; headE.add(stripE);
    const driver = ext([[-CU - R + 0.004, 0], [CU + R - 0.004, 0], [CU + R - 0.004, 0.4], [-CU - R + 0.004, 0.4]], -0.03, 0, capSide(M.steelCut, M.steel)); endSet.add(driver);
    // the staple: crown, corners, legs (upper straight part, bend, lower part), computed per frame
    const stapleE = new THREE.Group(); endSet.add(stapleE);
    const cylG = new THREE.CylinderGeometry(R, R, 1, 18), sphG = new THREE.SphereGeometry(R, 18, 12);
    const segM = () => { const m = P.mesh(cylG, M.stapleE); stapleE.add(m); return m; };
    const jM = () => { const m = P.mesh(sphG, M.stapleE); stapleE.add(m); return m; };
    const SP = { crown: segM(), up: [segM(), segM()], low: [segM(), segM()], corner: [jM(), jM()], bend: [jM(), jM()], tip: [jM(), jM()] };
    const Y = V3(0, 1, 0);
    const placeSeg = (m, a, b) => {
      const A = V3(...a), B = V3(...b), d = B.clone().sub(A), len = d.length();
      m.visible = len > 1e-4; if (!m.visible) return;
      m.position.copy(A).add(B).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Y, d.normalize()); m.scale.set(1, len, 1);
    };
    // pose the staple: crown centre at yc, legs bend at y0 (just under the paper), mode A or B
    function poseStaple(yc, y0, mode) {
      const a = clamp(yc - y0, 0, L), e = L - a;
      placeSeg(SP.crown, [-CU, yc, 0], [CU, yc, 0]);
      [-CU, CU].forEach((u, i) => {
        const sg = SG[mode][i];
        const [dx, dy] = curl(e);
        const bend = [u, yc - a, 0], tip = [u + sg * dx, yc - a + dy, 0];
        SP.corner[i].position.set(u, yc, 0);
        placeSeg(SP.up[i], [u, yc, 0], bend);
        SP.bend[i].position.set(...bend);
        placeSeg(SP.low[i], bend, tip);
        SP.tip[i].position.set(...tip);
      });
    }
    // annotation: arrows along the bent legs (in = yellow, out = green), an up arrow for the pull
    const arrowMat = mat.glow();
    const legArrows = [0, 1].map(() => { const ar = P.arrow(arrowMat, { shaft: 0.012, head: 0.032, headLength: 0.06 }); ar.traverse((m) => { m.renderOrder = 13; }); endSet.add(ar); return ar; });
    const upMat = mat.glow();
    const upArrow = P.arrow(upMat, { shaft: 0.016, head: 0.045, headLength: 0.085 }); upArrow.traverse((m) => { m.renderOrder = 13; }); endSet.add(upArrow);
    // the flat legs, outlined (lock flat)
    const flatMat = mat.glow();
    const flatBars = [0, 1].map(() => { const m = new THREE.Mesh(new THREE.BoxGeometry(Wc + 0.02, 0.008, 0.01), flatMat); m.renderOrder = 12; endSet.add(m); return m; });

    // ------------------------------------------------------------------ END SET state per time
    // head (magazine bottom) height, driver travel p, paper lift, staple pull
    const UP = H + 0.34;
    const pIn = H + R + 0.006, pSlam = H + R + Dc + 0.004, pEnd = L - R;
    function endState(t) {
      const mode = t < T.spin ? 'A' : 'B';
      let yM, p, released, lift = 0, pull = 0, newStaple = true;
      if (mode === 'A') {
        const down = ramp(t, tPress - 0.02, tPress + 0.28, 'inOut');
        const up = ramp(t, tInward + 0.35, tLock + 0.15, 'inOut');
        yM = lerp(UP, H, down) + (UP - H) * up;
        p = pIn * ramp(t, tPunch - 0.05, tPaper + 0.1, 'inOut') + (pSlam - pIn) * ramp(t, tSlam, tSlam + 0.12, 'inQuad') + (pEnd - pSlam) * ramp(t, tBends - 0.05, tInward + 0.2, 'inOut');
        released = t >= tInward + 0.35;
        lift = 0.13 * ramp(t, tLock - 0.05, tFlat + 0.25, 'inOut');
      } else {
        const down = ramp(t, tAnd - 0.25, tAnd + 0.05, 'inOut');
        const up = ramp(t, T.payoff - 0.05, tStill + 0.1, 'inOut');
        yM = lerp(UP, H, down) + (UP - H + 1.2) * up;
        p = pSlam * ramp(t, tLegs2 - 0.08, tLegs2 + 0.25, 'inOut') + (pEnd - pSlam) * ramp(t, tCurl - 0.05, tOutward + 0.2, 'inOut');
        released = t >= T.payoff - 0.05;
        lift = 0.16 * ramp(t, tStill, tHolds + 0.1, 'inOut');
        pull = (L + 0.12) * ramp(t, tPulls, tHand + 0.25, 'inOut');
      }
      const yc = released ? H + R + lift + pull : yM + L - p;
      const drvBottom = released ? yM + L + R : yc + R;
      return { mode, yM, p, yc, y0: -R + lift, lift, pull, drvBottom, newStaple };
    }

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['THE SETTING'], [['NOBODY', 'accent'], ' USES']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:setting') + 0.45, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Anvil', color: C.cold, anchor: () => { anvil.updateMatrixWorld(true); return anvil.localToWorld(V3(0.12, 0.035, 0.22)); }, at: [690, 1140], from: tAnvil + 0.05, to: T.press - 0.05 });
    overlay.label({ text: 'Legs', color: C.hot, anchor: () => V3(CU, endState(tLegs + 0.6).yc - 0.12, 0.02), at: [790, 520], from: tLegs + 0.05, to: T.grooves - 0.1 });
    overlay.label({ text: 'Grooves', anchor: () => V3(CU - 0.07, -2 * R - Dc * 0.6, 0.02), at: [780, 1150], from: tGrooves + 0.05, to: tLock - 0.1 });
    overlay.label({ text: 'Second pair', anchor: () => V3(CU + 0.07, -2 * R - Dc * 0.6, 0.02), at: [700, 1150], from: tSecond + 0.05, to: tCurl - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.1, 0.16, 0], width: 3.55, az: 32, el: 14 };
    const shots = [
      [0, OPEN],
      [T.part - 0.2, { center: [0.45, 0.12, 0], width: 3.0, az: 38, el: 16 }, 'inOut'],
      [tAnvil + 0.15, { center: [AC, 0.08, 0], width: 1.95, az: 46, el: 20 }, 'inOut'],
      ...whipOut(T.press, { center: [AC, 0.08, 0], width: 1.9, az: 48, el: 20 }, 40),
      ...whipIn(T.press, { center: [0, 0.24, 0], width: 1.5, az: -8, el: 8 }, -45),
      [tPaper, { center: [0, 0.1, 0], width: 1.25, az: 3, el: 6 }, 'inOut'],
      [tSlam + 0.1, { center: [0, 0.0, 0], width: 1.0, az: 8, el: 5 }, 'inOut'],
      [tGrooves + 0.4, { center: [0.05, -0.02, 0], width: 0.9, az: 13, el: 6 }, 'inOut'],
      [tInward, { center: [0, -0.01, 0], width: 0.98, az: 6, el: 5 }, 'inOut'],
      [tFlat + 0.35, { center: [0, 0.08, 0], width: 1.1, az: -6, el: 1 }, 'inOut'],
      [T.spin - 0.22, { center: [0, 0.08, 0], width: 1.12, az: -8, el: 1 }, 'linear'],
      ...whipOut(T.spin, { center: [0, 0.08, 0], width: 1.12, az: -10, el: 1 }, -40),
      ...whipIn(T.spin, { center: [AC - 0.05, 0.02, 0], width: 2.0, az: 18, el: 62 }, 45),
      [tAround + 0.35, { center: [AC - 0.05, 0.02, 0], width: 1.85, az: 32, el: 58 }, 'inOut'],
      [T.outward - 0.2, { center: [AC - 0.05, 0.02, 0], width: 1.83, az: 34, el: 57 }, 'linear'],
      ...whipOut(T.outward, { center: [AC - 0.05, 0.02, 0], width: 1.83, az: 36, el: 57 }, 40),
      ...whipIn(T.outward, { center: [0, 0.16, 0], width: 1.35, az: 10, el: 8 }, -45),
      [tSlides + 0.1, { center: [0, 0.0, 0], width: 1.05, az: 4, el: 6 }, 'inOut'],
      [tOutward + 0.1, { center: [0, -0.01, 0], width: 1.0, az: -6, el: 5 }, 'inOut'],
      [T.payoff, { center: [0, 0.02, 0], width: 1.05, az: -8, el: 5 }, 'inOut'],
      [tHolds + 0.2, { center: [0, 0.18, 0], width: 1.3, az: -10, el: 7 }, 'inOut'],
      [tHand + 0.35, { center: [0, 0.3, 0], width: 1.5, az: -14, el: 8 }, 'inOut'],
      [T.twist - 0.2, { center: [0, 0.3, 0], width: 1.52, az: -15, el: 8 }, 'linear'],
      ...whipOut(T.twist, { center: [0, 0.3, 0], width: 1.52, az: -17, el: 8 }, -40),
      ...whipIn(T.twist, { center: [XD - 0.25, 0.3, 0], width: 2.3, az: 38, el: 24 }, 45),
      [tTorn + 0.1, { center: [XD - 0.25, 0.32, 0], width: 2.1, az: 28, el: 28 }, 'inOut'],
      [T.loop - 0.2, { center: [XD - 0.3, 0.35, 0], width: 2.2, az: 20, el: 26 }, 'linear'],
      ...whipOut(T.loop, { center: [XD - 0.3, 0.35, 0], width: 2.2, az: 18, el: 26 }, -40),
      ...whipIn(T.loop, { center: [0.2, 0.16, 0], width: 3.4, az: 12, el: 13 }, 45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ side set state per time
    // the head's opening angle (degrees): closing slowly in the hook, open for the turn and the sheets, and
    // closing again through the loop so the last frame meets the first
    const headAngle = (t) => {
      if (t < T.press) return lerp(16, 7, ramp(t, 0, T.press, 'outQuad'));
      if (t < T.outward) return lerp(30, 36, ramp(t, T.spin, tTwist, 'outCubic'));
      if (t < T.loop) return lerp(40, 38, ramp(t, T.twist, T.loop, 'linear'));
      return lerp(21, 16, ramp(t, T.loop, T.end, 'linear'));
    };
    const anvilTurn = (t) => (t >= T.spin && t < T.loop ? Math.PI * ramp(t, tTwist, tAround + 0.2, 'inOut') : 0);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t);
      sideSet.visible = set === 'side'; endSet.visible = set === 'end';
      stage.floor.position.y = set === 'side' ? -0.34 : -0.38;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tSlam + 0.12, 0.025, 0.32) + shake(t, tAround + 0.2, 0.02, 0.3) + shake(t, tLegs2 + 0.25, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      if (set === 'side') {
        stage.aimKey([0.2, 0, 0], 2.4, [3.0, 7.5, 6.5]);
        // the glass move (the head's shell)
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut') : 0;
        setOpacity(M.head, solid); headSolid.visible = solid > 0.01;
        head.rotation.z = headAngle(t) * DEG;
        anvil.rotation.y = anvilTurn(t);
        // the plate glows on "plate" and "anvil"; the hidden pair on "secret"; the pairs during the turn
        M.anvil.emissiveIntensity = t < T.press ? 0.35 * (pulse(t, tPlate + 0.15, 0.7) + window01(t, tAnvil, T.press, 0.15, 0.1)) : 0;
        const aOp = t < T.press ? 0 : t < T.outward ? window01(t, T.spin, tTwist + 0.2, 0.1, 0.2) : 0;
        const bOp = t < T.press ? pulse(t, tSecret + 0.2, 0.9) : t < T.outward ? window01(t, tTwist - 0.1, T.outward, 0.2, 0.1) * (0.75 + 0.25 * pulse(t, tAround + 0.25, 0.5)) : 0;
        slotGlow.A.color.copy(YEL); slotGlow.A.opacity = aOp; slotGlows.A.forEach((m) => { m.visible = aOp > 0.01; });
        slotGlow.B.color.copy(YEL); slotGlow.B.opacity = bOp; slotGlows.B.forEach((m) => { m.visible = bOp > 0.01; });
        // sheets and the loose staple: the twist only
        const tw = t >= T.twist && t < T.loop;
        stapler.visible = !tw;
        sheets.forEach((g, i) => {
          g.visible = tw;
          const fan = ramp(t, tTorn + 0.3, tLater + 0.2, 'inOut');
          g.rotation.z = (3 - i) * 10 * DEG * fan;
          g.position.y = 0.1 + i * (0.016 + 0.06 * fan);
        });
        holeGlow.color.copy(GREEN); holeGlow.opacity = tw ? window01(t, tTorn - 0.05, T.loop, 0.2, 0.2) * (0.8 + 0.2 * pulse(t, tTorn + 0.2, 0.6)) : 0;
        looseStaple.visible = tw && t < tTorn + 0.4;
        looseStaple.position.set(XD, lerp(0.5, 1.4, ramp(t, T.twist, tTorn + 0.4, 'inQuad')), 0);
        looseStaple.rotation.set(0.25 * ramp(t, T.twist, tTorn, 'linear'), 0, -0.3 * ramp(t, T.twist, tTorn, 'linear'));
      } else {
        stage.aimKey([0, 0.1, 0], 1.4, [2.5, 6.5, 7.5]);
        const st = endState(t);
        channel.A.visible = st.mode === 'A'; channel.B.visible = st.mode === 'B';
        headE.position.y = st.yM;
        driver.position.y = st.drvBottom;
        paperE.position.y = st.lift + st.pull * 0;
        poseStaple(st.yc, st.y0, st.mode);
        // the staple glows a little when named (legs) and when it holds (payoff)
        M.stapleE.emissiveIntensity = 0.3 * (st.mode === 'A' ? window01(t, tLegs, T.grooves, 0.15, 0.3) : 0) + 0.35 * (st.mode === 'B' ? pulse(t, tHolds + 0.15, 0.7) : 0);
        // cup glow lines
        const gA = st.mode === 'A' ? window01(t, tCurved - 0.05, tInward + 0.4, 0.15, 0.3) : 0;
        const gB = st.mode === 'B' ? window01(t, tSecond - 0.05, tOutward + 0.4, 0.15, 0.3) : 0;
        cupGlow.A.color.copy(YEL); cupGlow.A.opacity = gA; cupLines.A.forEach((m) => { m.visible = gA > 0.01; });
        cupGlow.B.color.copy(YEL); cupGlow.B.opacity = gB; cupLines.B.forEach((m) => { m.visible = gB > 0.01; });
        // arrows along the bend: yellow inward (A), green outward (B)
        const arA = st.mode === 'A' ? window01(t, tInward - 0.1, tLock, 0.15, 0.2) : 0;
        const arB = st.mode === 'B' ? window01(t, tOutward - 0.1, T.payoff, 0.15, 0.2) : 0;
        const arOp = Math.max(arA, arB);
        arrowMat.color.copy(st.mode === 'A' ? YEL : GREEN); arrowMat.opacity = arOp;
        legArrows.forEach((ar, i) => {
          const u = i === 0 ? -CU : CU, sg = SG[st.mode][i], yy = -0.115;
          ar.setFromTo([u - sg * 0.02, yy, 0.03], [u + sg * (Wc + 0.01), yy, 0.03], arOp > 0.01 ? ramp(arOp, 0, 1) : 0);
        });
        // flat legs under the paper (lock flat): yellow bars under each leg
        const fl = st.mode === 'A' ? window01(t, tFlat - 0.05, T.spin, 0.2, 0.1) : 0;
        flatMat.color.copy(YEL).lerp(WHITE, 0.3 * pulse(t, tFlat + 0.2, 0.5)); flatMat.opacity = fl;
        flatBars.forEach((m, i) => { const u = i === 0 ? -CU : CU, sg = SG.A[i]; m.visible = fl > 0.01; m.position.set(u + sg * (Wc / 2), st.y0 - R - 0.008, 0.02); });
        // the pull: a green arrow above the crown
        const uOp = st.mode === 'B' ? window01(t, tPulls - 0.1, T.twist, 0.15, 0.15) : 0;
        upMat.color.copy(GREEN); upMat.opacity = uOp;
        upArrow.setFromTo([0, st.yc + 0.04, 0.03], [0, st.yc + 0.24, 0.03], uOp > 0.01 ? 1 : 0);
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.1, 'slide', -17, { dur: 1.6 });
    SND(tPlate + 0.2, 'pop', -14, { pitch: 0.95 });
    SND(tSecret + 0.25, 'tick', -13, { pitch: 1.3 });
    SND(tAnvil + 0.15, 'pop', -12, { pitch: 1.05 });
    cutWhoosh(T.press);
    SND(tPress + 0.2, 'thunk', -14, { pitch: 1.2 });
    SND(tLegs + 0.15, 'pop', -13, { pitch: 1.15 });
    SND(tPunch + 0.1, 'slide', -15, { dur: 0.4 });
    SND(tPaper + 0.15, 'click', -13, { pitch: 1.2 });
    SND(tSlam + 0.12, 'thunk', -11, { pitch: 0.9 });
    SND(tGrooves + 0.15, 'pop', -12, { pitch: 1.1 });
    SND(tBends, 'slide', -15, { dur: 0.6 });
    SND(tInward + 0.22, 'clunk', -12, { pitch: 1.1 });
    SND(tLock + 0.15, 'slide', -16, { dur: 0.4 });
    SND(tFlat + 0.3, 'click', -13, { pitch: 1.0 });
    cutWhoosh(T.spin);
    SND(tTwist + 0.05, 'turn', -13, { dur: 1.0 });
    SND(tAround + 0.22, 'click', -11, { pitch: 0.9 });
    cutWhoosh(T.outward);
    SND(tSecond + 0.15, 'pop', -12, { pitch: 1.05 });
    SND(tAnd + 0.05, 'thunk', -14, { pitch: 1.2 });
    SND(tLegs2 + 0.25, 'thunk', -12, { pitch: 0.95 });
    SND(tCurl, 'slide', -15, { dur: 0.5 });
    SND(tOutward + 0.22, 'clunk', -12, { pitch: 1.15 });
    SND(tStill + 0.1, 'slide', -16, { dur: 0.4 });
    SND(tHolds + 0.3, 'ding', -12, { pitch: 1.2 });
    SND(tPulls + 0.05, 'slide', -13, { dur: 0.7 });
    SND(tHand + 0.3, 'tick', -12, { pitch: 1.4 });
    cutWhoosh(T.twist);
    SND(tTorn + 0.2, 'ding', -14, { pitch: 1.35 });
    SND(tSplit + 0.05, 'slide', -15, { dur: 0.7 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.2, 'slide', -17, { dur: 1.4 });
    SND(T.end - 0.5, 'shimmer', -15);
    sounds.sort((a, b) => a.t - b.t);
    return { update, sounds };
  },
};
