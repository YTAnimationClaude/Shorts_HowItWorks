// Episode 022 — a single-lever mixer tap has no hot valve and no cold valve: one sliding ceramic disc does both.
// Two "sets" share the stage and are joined by whip-pans:
//   tap  — the tap seen from the side, sliced down the middle: chrome body, spout, the lever on top, the
//          two supply hoses (hot, cold) and, inside, the cartridge with its two ceramic discs. Water runs
//          from the hoses through the discs to the spout.
//   disc — the two discs, very large, seen from where you stand at the sink. The bottom disc is fixed and
//          has a hot hole, a cold hole and an outlet. The top disc has one pocket (the "opening") on its
//          underside. The lever slides it toward you (lift) and turns it (swing).
// The open area of each hole is COMPUTED: the pocket outline is moved by the lever and every sample point
// of each hole is tested against it. The same numbers set how much water flows and of which colour, so
// the picture cannot drift from the geometry.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, holes: cue('holes') - 0.08, slide: cue('slide') - 0.08, lift: cue('lift') - 0.08,
      swing: cue('swing') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    // hook: the lever leans to hot, then to cold
    const tHotV = cue('hook:hot') - 0.05, tColdV = cue('hook:cold') - 0.05;
    // part: discs light up, a shine on "polished", the seam on "flat", green on "seal"
    const tCeramic = cue('part:ceramic') - 0.05, tPolished = cue('part:polished') - 0.05, tFlat = cue('part:flat') - 0.05;
    const tSeal = cue('part:seal') - 0.05, tRubber = cue('part:rubber') - 0.05;
    // holes: the top disc lifts away; the bottom disc's rim on "still"; the holes on "hot" / "cold"
    const tStill = cue('holes:still') - 0.05, tHotH = cue('holes:hot') - 0.05, tColdH = cue('holes:cold') - 0.05;
    // slide: the top disc comes down on "lever", slides on "slides", the opening glows on "opening"
    const tLever = cue('slide:lever') - 0.05, tSlides = cue('slide:slides') - 0.05, tOpening = cue('slide:opening') - 0.05, tWater = cue('slide:water') - 0.05;
    // lift: the lever lifts, both holes open wider, stronger flow
    const tLiftW = cue('lift:lift') - 0.05, tBoth = cue('lift:both') - 0.05, tStrong = cue('lift:stronger') - 0.05;
    // swing: the disc turns toward hot
    const tSwingW = cue('swing:swing') - 0.05, tHotS = cue('swing:hot') - 0.05, tColdS = cue('swing:cold') - 0.05;
    // payoff (tap set): the lever moves through heat and flow; the water follows
    const tOneP = cue('payoff:one') - 0.05, tHeatP = cue('payoff:heat') - 0.05, tFlowP = cue('payoff:flow') - 0.05;
    // twist (disc set): push down -> sealed; the washer that is not there
    const tPush = cue('twist:push') - 0.05, tSolid = cue('twist:solid') - 0.05, tSeals = cue('twist:seals') - 0.05;
    const tNo = cue('twist:no') - 0.05, tWasher = cue('twist:washer') - 0.05, tWear = cue('twist:wear') - 0.05;
    // loop: the lever lifts again, water rushes in -> frame 0
    const tPour = cue('loop:pour') - 0.05;

    const setAt = (t) => (t < T.holes ? 'tap' : t < T.payoff ? 'disc' : t < T.twist ? 'tap' : t < T.loop ? 'disc' : 'tap');

    // ------------------------------------------------------------------ the lever (0..1 lift, swing in radians, + = left = hot)
    const L0 = 0.75;
    const Lof = (t) => {
      if (t < T.holes) return L0;
      if (t < T.slide) return 0;
      if (t < T.lift) return 0.55 * ramp(t, tSlides, tSlides + 0.7, 'inOut');
      if (t < T.payoff) return 0.55 + 0.45 * ramp(t, tLiftW, tLiftW + 0.8, 'inOut');
      if (t < T.twist) return 1 - 0.5 * ramp(t, tFlowP, tFlowP + 0.45, 'inOut');
      if (t < T.loop) return 0.5 * (1 - ramp(t, tPush, tPush + 0.55, 'inOut'));
      return L0 * ramp(t, T.loop + 0.05, Math.min(tPour + 0.3, T.end - 0.3), 'inOut');
    };
    const psiOf = (t) => {
      if (t < T.holes) return kf(t, [[tHotV - 0.05, 0], [tHotV + 0.4, 0.24, 'inOut'], [tColdV - 0.05, 0.24], [tColdV + 0.45, -0.24, 'inOut'], [T.part + 0.15, -0.24], [T.part + 0.75, 0, 'inOut']]);
      if (t < T.swing) return 0;
      if (t < T.payoff) return 0.5 * ramp(t, tSwingW, tSwingW + 0.75, 'inOut');
      if (t < T.twist) return 0.5 - 0.85 * ramp(t, tHeatP, tHeatP + 0.5, 'inOut');
      if (t < T.loop) return -0.35 * (1 - ramp(t, tPush, tPush + 0.55, 'inOut'));
      return 0;
    };

    // ------------------------------------------------------------------ disc geometry (disc units; x = your right, z = toward you)
    const DMAX = 0.55;                         // how far the top disc slides toward you at full lift
    const PIV = 1.7, ARM = PIV - 0.25;          // lever pivot height above the discs; its lower arm reaches the top disc's driver
    const HOLE = { hot: [-0.3, 0.44], cold: [0.3, 0.44] }, HR = 0.2;
    const PK = { x0: -0.3, x1: 0.3, z0: -0.78, z1: 0.16, rc: 0.24 };      // the pocket, in the top disc's own frame
    const OUT = { x0: -0.24, x1: 0.24, z0: -0.6, z1: 0.06, rc: 0.16 };    // the outlet, in the bottom disc
    const R_BOT = 1.0, R_TOP = 0.94, TH_B = 0.16, TH_P = 0.09, TH_T = 0.16;
    const sdRR = (px, pz, R) => {
      const cx = (R.x0 + R.x1) / 2, cz = (R.z0 + R.z1) / 2, hx = (R.x1 - R.x0) / 2 - R.rc, hz = (R.z1 - R.z0) / 2 - R.rc;
      const qx = Math.abs(px - cx) - hx, qz = Math.abs(pz - cz) - hz;
      return Math.hypot(Math.max(qx, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, qz), 0) - R.rc;
    };
    // a world (disc-frame) point -> the top disc's frame (rotate back by phi, slide back by d)
    const inPocket = (x, z, d, phi) => {
      const c = Math.cos(-phi), s = Math.sin(-phi);
      const lx = x * c + z * s, lz = -x * s + z * c - d;
      return sdRR(lx, lz, PK) <= 0;
    };
    // sample points of each hole and of the outlet
    const NS = 16, CELL = (2 * HR) / NS;
    const holeSamples = [];
    for (let i = 0; i < NS; i++) for (let j = 0; j < NS; j++) {
      const x = -HR + CELL * (i + 0.5), z = -HR + CELL * (j + 0.5);
      if (x * x + z * z <= HR * HR) holeSamples.push([x, z]);
    }
    const outSamples = [];
    for (let i = 0; i < 12; i++) for (let j = 0; j < 14; j++) {
      const x = OUT.x0 + (OUT.x1 - OUT.x0) * (i + 0.5) / 12, z = OUT.z0 + (OUT.z1 - OUT.z0) * (j + 0.5) / 14;
      if (sdRR(x, z, OUT) <= 0) outSamples.push([x, z]);
    }
    const leverState = (t) => { const d = DMAX * Lof(t), phi = -psiOf(t); return { d, phi, beta: Math.asin(clamp(d / ARM, -1, 1)) }; };
    function openState(t, full = true) {
      const { d, phi, beta } = leverState(t);
      const res = { d, phi, beta, cov: {}, cen: {}, inside: {} };
      for (const k of ['hot', 'cold']) {
        const [hx, hz] = HOLE[k]; let n = 0, sx = 0, sz = 0;
        const ins = full ? new Uint8Array(holeSamples.length) : null;
        holeSamples.forEach(([x, z], i) => { if (inPocket(hx + x, hz + z, d, phi)) { n++; sx += x; sz += z; if (ins) ins[i] = 1; } });
        res.cov[k] = n / holeSamples.length;
        res.cen[k] = n ? [hx + sx / n, hz + sz / n] : [hx, hz];
        res.inside[k] = ins;
      }
      if (full) {
        let n = 0, sx = 0, sz = 0;
        outSamples.forEach(([x, z]) => { if (inPocket(x, z, d, phi)) { n++; sx += x; sz += z; } });
        res.out = n ? [sx / n, sz / n] : [0, -0.27];
      }
      return res;
    }

    // ------------------------------------------------------------------ water: when each stream runs, and how far it has travelled
    const DT = 1 / 60, NT = Math.ceil((duration + 0.5) / DT);
    const covTab = { hot: new Float32Array(NT + 1), cold: new Float32Array(NT + 1) };
    const travelTab = new Float32Array(NT + 1);
    { let acc = 0; for (let i = 0; i <= NT; i++) { const s = openState(i * DT, false); covTab.hot[i] = s.cov.hot; covTab.cold[i] = s.cov.cold; travelTab[i] = acc; acc += DT * (0.35 + 0.65 * clamp(s.cov.hot + s.cov.cold)); } }
    const tabAt = (tab, t) => { const x = clamp(t / DT, 0, NT - 1), i = Math.floor(x); return lerp(tab[i], tab[i + 1], x - i); };
    const TRAVEL_END = tabAt(travelTab, T.end);
    const travel = (t) => (t < 0 ? tabAt(travelTab, t + T.end) - TRAVEL_END : tabAt(travelTab, t));
    const LAYERS = [0.03, 0.3, 0.62];                 // more of a hole open -> more streams of beads
    const intervals = {};
    for (const k of ['hot', 'cold']) {
      intervals[k] = LAYERS.map((thr) => {
        const list = []; let on = null;
        for (let i = 0; i <= NT; i++) {
          const t = i * DT; if (t > T.end) break;
          const o = covTab[k][i] > thr;
          if (o && on === null) on = t;
          if (!o && on !== null) { list.push([on, t]); on = null; }
        }
        if (on !== null) list.push([on, null]);
        // a stream that runs at frame 0 is the one that started at the end of the video (the loop)
        if (list.length && list[0][0] === 0 && list[list.length - 1][1] === null && list.length > 1) list[0][0] = list[list.length - 1][0] - T.end;
        else if (list.length && list[0][0] === 0) list[0][0] = -1e3;
        return list;
      });
    }
    // head / tail of a stream (as distance along its path) at time t
    function streamSpan(k, layer, t, v) {
      const list = intervals[k][layer];
      let cur = null; for (const iv of list) if (iv[0] <= t + 1e-6) cur = iv;
      if (!cur) return null;
      const head = cur[0] < -100 ? 1e9 : v * (travel(t) - travel(cur[0]));
      const tail = cur[1] === null || cur[1] > t ? -1e9 : v * (travel(t) - travel(cur[1]));
      return [head, tail];
    }

    // a bead stream: n glowing beads along a curve; only the part between tail and head is filled with water
    function makeStream(parent, n, size, color) {
      const m = new THREE.MeshBasicMaterial({ color: col(color).multiplyScalar(1.9), toneMapped: false });
      const inst = new THREE.InstancedMesh(new THREE.SphereGeometry(size, 12, 8), m, n);
      inst.frustumCulled = false; inst.renderOrder = 9; parent.add(inst);
      const d = new THREE.Object3D(), p = V3(0, 0, 0);
      inst.place = (curve, len, dist, head, tail, phase) => {
        let any = false;
        for (let i = 0; i < n; i++) {
          const u = (((i / n + phase + dist / len) % 1) + 1) % 1, s = u * len;
          if (s <= head && s >= tail) {
            curve.getPointAt(u, p); d.position.copy(p);
            d.scale.setScalar(Math.max(1e-4, Math.min(u / 0.03, (1 - u) / 0.05, (head - s) / 0.08 + 0.3, 1)));
            any = true;
          } else d.scale.setScalar(1e-4);
          d.updateMatrix(); inst.setMatrixAt(i, d.matrix);
        }
        inst.instanceMatrix.needsUpdate = true; inst.visible = any;
      };
      inst.hide = () => { inst.visible = false; };
      return inst;
    }

    // ------------------------------------------------------------------ materials
    const CERAMIC = '#e9e3d4', CERAMIC_TOP = '#f3f0e8';
    const CHROME = '#b8bfc9';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };

    // ================================================================== THE DISC ASSEMBLY (built twice: big, and inside the tap)
    // frame: the interface between the discs is y = 0; x = your right; z = toward you.
    function makeAssembly(parent, { big }) {
      const A = { root: new THREE.Group() }; parent.add(A.root);
      // bottom disc (fixed): hot hole, cold hole, outlet
      A.botMat = mat.plastic(CERAMIC, 0.3); A.botMat.emissive = col(C.accent); A.botMat.emissiveIntensity = 0;
      const holes = [P.circlePts(HOLE.hot[0], HOLE.hot[1], HR, 48), P.circlePts(HOLE.cold[0], HOLE.cold[1], HR, 48), P.roundRect(OUT.x0, OUT.z0, OUT.x1, OUT.z1, OUT.rc, 8).reverse()];
      const bot = P.extrude(P.circlePts(0, 0, R_BOT, 120, false), TH_B - 0.024, A.botMat, { holes, bevel: 0.012 });
      bot.geometry = P.smoothExtrusion(bot.geometry);
      bot.rotation.x = Math.PI / 2; bot.position.y = -TH_B / 2; A.root.add(bot); A.bot = bot;
      // the top disc: rotates with the swing (rot), slides with the lift (slider)
      A.rot = new THREE.Group(); A.root.add(A.rot);
      A.slider = new THREE.Group(); A.rot.add(A.slider);
      A.topMat = mat.plastic(CERAMIC_TOP, 0.26, { transparent: true }); A.topMat.emissive = col(C.accent); A.topMat.emissiveIntensity = 0;
      const lower = P.extrude(P.circlePts(0, 0, R_TOP, 120, false), TH_P - 0.012, A.topMat, { holes: [P.roundRect(PK.x0, PK.z0, PK.x1, PK.z1, PK.rc, 8).reverse()], bevel: 0.006 });
      lower.geometry = P.smoothExtrusion(lower.geometry);
      lower.rotation.x = Math.PI / 2; lower.position.y = TH_P / 2; A.slider.add(lower);
      const upper = P.extrude(P.circlePts(0, 0, R_TOP, 120, false), TH_T - TH_P - 0.012, A.topMat, { bevel: 0.006 });
      upper.geometry = P.smoothExtrusion(upper.geometry);
      upper.rotation.x = Math.PI / 2; upper.position.y = TH_P + (TH_T - TH_P) / 2; A.slider.add(upper);
      A.topParts = [lower, upper];
      // the driver block the lever pushes
      A.drvMat = mat.plastic('#4a5262', 0.5);
      const drv = big ? P.box(0.26, 0.12, 0.34, A.drvMat, 0.04) : P.box(0.42, 0.14, 0.56, A.drvMat, 0.04); drv.position.y = TH_T + 0.07; A.slider.add(drv);
      // the pocket's outline (annotation)
      A.pocketMat = mat.glow();
      const ppts = P.roundRect(PK.x0, PK.z0, PK.x1, PK.z1, PK.rc, 10).map(([x, z]) => V3(x, 0.012, z));
      const pcurve = new THREE.CatmullRomCurve3(ppts, true, 'catmullrom', 0.1);
      A.pocketLine = new THREE.Mesh(new THREE.TubeGeometry(pcurve, 160, big ? 0.022 : 0.03, 8, true), A.pocketMat); A.pocketLine.renderOrder = 12; A.slider.add(A.pocketLine);
      // the lever: pivot above, lower arm down to the driver (swing about y, then tilt about x)
      A.lever = new THREE.Group(); A.lever.rotation.order = 'YXZ'; A.lever.position.y = PIV; A.root.add(A.lever);
      A.leverMat = mat.metal(CHROME, 0.24);
      { const ar = big ? 0.045 : 0.07; const arm = P.mesh(new THREE.CylinderGeometry(ar, ar, ARM, 24), A.leverMat); arm.position.y = -ARM / 2; A.lever.add(arm);
        const kr = big ? 0.09 : 0.15; const kn = P.mesh(new THREE.CylinderGeometry(kr, kr, big ? 0.22 : 0.34, 32), A.leverMat); kn.rotation.z = Math.PI / 2; A.lever.add(kn); }
      if (!big) {                                      // the handle, outside the tap
        const up = P.mesh(new THREE.CylinderGeometry(0.12, 0.14, 2.1, 32), A.leverMat); up.position.y = 1.05; A.lever.add(up);
        const hL = 4.4, rise = 0.55;
        const h = P.box(0.95, 0.5, hL + 0.3, A.leverMat, 0.22); h.position.set(0, 2.05 + rise / 2, hL / 2); h.rotation.x = -Math.atan2(rise, hL); A.lever.add(h);
        const cap = P.mesh(new THREE.SphereGeometry(0.34, 32, 16), A.leverMat); cap.scale.set(1, 0.75, 1); cap.position.y = 2.05; A.lever.add(cap);
      }
      // supply and outlet below the bottom disc (glass, tinted)
      if (big) {
        A.inHot = P.mesh(new THREE.CylinderGeometry(HR, HR, 1.25, 48, 1, true), mat.ghost(C.hot, 0.05, 0.5)); A.inHot.position.set(HOLE.hot[0], -TH_B - 0.625, HOLE.hot[1]);
        A.inCold = P.mesh(new THREE.CylinderGeometry(HR, HR, 1.25, 48, 1, true), mat.ghost(C.cold, 0.05, 0.5)); A.inCold.position.set(HOLE.cold[0], -TH_B - 0.625, HOLE.cold[1]);
        const og = P.box(OUT.x1 - OUT.x0, 1.25, OUT.z1 - OUT.z0, mat.ghost(C.ghost, 0.03, 0.4), 0.14); og.position.set(0, -TH_B - 0.625, (OUT.z0 + OUT.z1) / 2);
        [A.inHot, A.inCold, og].forEach((m) => { noShadow(m); m.renderOrder = 2; A.root.add(m); });
        // the open part of each hole, lit in its colour (sample cells)
        A.cells = {};
        for (const k of ['hot', 'cold']) {
          const g = new THREE.PlaneGeometry(CELL * 1.02, CELL * 1.02); g.rotateX(-Math.PI / 2);
          const m = new THREE.MeshBasicMaterial({ color: glowCol(C[k], 1.6), transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, toneMapped: false });
          const im = new THREE.InstancedMesh(g, m, holeSamples.length); im.frustumCulled = false; im.renderOrder = 11; A.root.add(im);
          A.cells[k] = { im, m };
        }
        // rim glow of the bottom disc ("stays still") and hole rings
        A.rimMat = mat.glow();
        A.rim = new THREE.Mesh(new THREE.TorusGeometry(R_BOT + 0.02, 0.02, 8, 120), A.rimMat); A.rim.rotation.x = Math.PI / 2; A.rim.position.y = 0.0; A.rim.renderOrder = 12; A.root.add(A.rim);
        A.ringMats = {}; A.rings = {};
        for (const k of ['hot', 'cold']) {
          const m = mat.glow(); const r = new THREE.Mesh(new THREE.TorusGeometry(HR + 0.05, 0.022, 8, 64), m);
          r.rotation.x = Math.PI / 2; r.position.set(HOLE[k][0], 0.005, HOLE[k][1]); r.renderOrder = 13; A.root.add(r);
          A.ringMats[k] = m; A.rings[k] = r;
        }
      }
      // pose from the lever state
      A.pose = (st, lift = 0) => {
        A.rot.rotation.y = st.phi; A.slider.position.set(0, lift, st.d);
        A.lever.rotation.set(-st.beta, st.phi, 0);
        A.lever.position.y = PIV + lift;
      };
      return A;
    }

    // ================================================================== TAP SET
    const tap = new THREE.Group(); scene.add(tap);
    const planes = sectionPlanes();
    const Y0 = 1.12, SC = 0.2;                                     // disc interface height, scale of the cartridge
    const M = {
      body: mat.metal(CHROME, 0.22, { side: THREE.DoubleSide }), bodyFront: mat.metal(CHROME, 0.22, { transparent: true }), bodyCut: mat.cut('#d9dde4'),
      cart: mat.plastic('#3b4252', 0.5, { side: THREE.DoubleSide }), cartCut: mat.cut('#7d8596'),
    };
    const fronts = [M.bodyFront];
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
    const halfLathe = (parent, pts, back, cutM, front, seg = 96) => {
      parent.add(P.latheCut(pts, back, cutM, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: seg }));
      if (front) parent.add(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI), front));
      parent.add(noShadow(P.mesh(new THREE.LatheGeometry(v2([...pts, pts[0]]), seg, -Math.PI / 2, Math.PI), ghost)));
    };
    // body: foot, column, dome (a hollow chrome shell, sliced)
    halfLathe(tap, [[0.27, 0.0], [0.46, 0.0], [0.47, 0.05], [0.36, 0.12], [0.34, 0.2], [0.34, 1.6], [0.3, 1.7], [0.14, 1.77], [0.1, 1.77], [0.1, 1.72], [0.24, 1.66], [0.28, 1.58], [0.28, 0.14]], M.body, M.bodyCut, M.bodyFront);
    // cartridge shell around the discs
    halfLathe(tap, [[0.21, 0.98], [0.245, 0.98], [0.245, 1.62], [0.21, 1.62]], M.cart, M.cartCut, null);
    // spout: a sliced tube from the column to the front
    const spoutPts = [V3(0.3, 0.8, 0), V3(0.62, 0.97, 0), V3(0.98, 1.02, 0), V3(1.26, 0.9, 0), V3(1.37, 0.68, 0), V3(1.385, 0.6, 0)];
    const spoutCurve = new THREE.CatmullRomCurve3(spoutPts, false, 'catmullrom', 0.5);
    const spoutGeo = new THREE.TubeGeometry(spoutCurve, 120, 0.085, 32, false);
    tap.add(P.mesh(spoutGeo, withClip(mat.metal(CHROME, 0.22, { side: THREE.DoubleSide }), planes.back)));
    const spoutFrontMat = withClip(mat.metal(CHROME, 0.22, { transparent: true }), planes.front); fronts.push(spoutFrontMat);
    tap.add(P.mesh(spoutGeo, spoutFrontMat));
    tap.add(noShadow(P.mesh(spoutGeo, ghost)));
    { const ring = P.mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 40), mat.metal('#8d949f', 0.4)); ring.position.set(1.385, 0.6, 0); tap.add(ring); }
    // the hoses below the foot and the passages inside the body (glass, tinted)
    const HOSE = { hot: [0.12, 0.1], cold: [0.12, -0.1] };
    const hoseMats = { hot: mat.ghost(C.hot, 0.06, 0.6), cold: mat.ghost(C.cold, 0.06, 0.6) };
    for (const k of ['hot', 'cold']) {
      const [hx, hz] = HOSE[k];
      const h = P.tube([[hx, -0.6, hz], [hx, -0.2, hz], [hx, 0.0, hz]], 0.05, hoseMats[k]); noShadow(h); h.renderOrder = 3; tap.add(h);
      const nut = P.mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.08, 24), mat.metal('#9aa1ab', 0.35)); nut.position.set(hx, -0.04, hz); tap.add(nut);
    }
    // the cartridge assembly, small, turned so "toward you" points along the spout (+x)
    const small = makeAssembly(tap, { big: false });
    small.root.position.set(0, Y0, 0); small.root.rotation.y = Math.PI / 2; small.root.scale.setScalar(SC);
    const toTap = (x, y, z) => V3(SC * z, Y0 + SC * y, -SC * x);      // disc frame -> tap frame
    // seam ring between the small discs (part line)
    const seamMat = mat.glow();
    const seam = new THREE.Mesh(new THREE.TorusGeometry(SC * R_BOT + 0.012, 0.009, 8, 96), seamMat); seam.rotation.x = Math.PI / 2; seam.position.y = Y0; seam.renderOrder = 13; tap.add(seam);
    const shineMat = mat.glow();
    const shine = new THREE.Mesh(new THREE.BoxGeometry(0.035, SC * 0.34, 2 * SC * R_BOT + 0.02), shineMat); shine.renderOrder = 13; tap.add(shine);
    // water: hot and cold beads from the hoses through the discs to the spout, and the falling stream
    const tapPaths = { hot: new THREE.CatmullRomCurve3(Array.from({ length: 17 }, () => V3(0, 0, 0)), false, 'catmullrom', 0.3), cold: null };
    tapPaths.cold = new THREE.CatmullRomCurve3(Array.from({ length: 17 }, () => V3(0, 0, 0)), false, 'catmullrom', 0.3);
    const fallTop = V3(1.385, 0.57, 0);
    function tapPathPts(k, st) {
      const [hx, hz] = HOSE[k], hole = HOLE[k], cen = st.cen[k], out = st.out;
      return [
        V3(hx, -0.62, hz), V3(hx, -0.3, hz), V3(hx, 0.05, hz), V3(0.1, 0.5, hz * 0.7),
        toTap(hole[0], -2.4, hole[1]), toTap(hole[0], -0.6, hole[1]), toTap(cen[0], 0.05, cen[1]),
        toTap(out[0], 0.05, out[1]), toTap(out[0], -0.7, out[1]), V3(-0.08, 0.92, 0), V3(0.05, 0.82, 0),
        V3(0.3, 0.8, 0), V3(0.62, 0.97, 0), V3(0.98, 1.02, 0), V3(1.26, 0.9, 0), fallTop, V3(1.39, -0.55, 0),
      ];
    }
    const setCurve = (curve, pts) => { pts.forEach((p, i) => curve.points[i].copy(p)); curve.updateArcLengths(); };
    const fallMat = mat.liquid('#cfe8ff', 0.0); fallMat.depthWrite = false;
    const fall = P.mesh(new THREE.CylinderGeometry(1, 1, 1, 24, 1, true), fallMat); noShadow(fall); fall.renderOrder = 7; tap.add(fall);
    const tapStreams = { hot: [], cold: [] };
    for (const k of ['hot', 'cold']) for (let l = 0; l < LAYERS.length; l++) tapStreams[k].push(makeStream(tap, 34, 0.026, C[k]));
    // reference path lengths, and speeds chosen so the beads loop exactly
    let LEN_TAP; { const s0 = openState(0); setCurve(tapPaths.hot, tapPathPts('hot', s0)); LEN_TAP = tapPaths.hot.getLength(); }
    const V_TAP = (LEN_TAP * Math.max(1, Math.round(2.0 * TRAVEL_END / LEN_TAP))) / TRAVEL_END;

    // ================================================================== DISC SET
    const disc = new THREE.Group(); scene.add(disc);
    const big = makeAssembly(disc, { big: true });
    const discPaths = {
      hot: new THREE.CatmullRomCurve3(Array.from({ length: 8 }, () => V3(0, 0, 0)), false, 'catmullrom', 0.3),
      cold: new THREE.CatmullRomCurve3(Array.from({ length: 8 }, () => V3(0, 0, 0)), false, 'catmullrom', 0.3),
    };
    function discPathPts(k, st) {
      const hole = HOLE[k], cen = st.cen[k], out = st.out;
      return [
        V3(hole[0], -1.4, hole[1]), V3(hole[0], -0.75, hole[1]), V3(hole[0], -0.25, hole[1]), V3(cen[0], 0.045, cen[1]),
        V3(out[0], 0.045, out[1]), V3(out[0], -0.3, out[1]), V3(0, -0.8, (OUT.z0 + OUT.z1) / 2), V3(0, -1.4, (OUT.z0 + OUT.z1) / 2),
      ];
    }
    const discStreams = { hot: [], cold: [] };
    for (const k of ['hot', 'cold']) for (let l = 0; l < LAYERS.length; l++) discStreams[k].push(makeStream(disc, 26, 0.045, C[k]));
    let LEN_DISC; { const s1 = openState(cue('lift:both')); setCurve(discPaths.hot, discPathPts('hot', s1)); LEN_DISC = discPaths.hot.getLength(); }
    const V_DISC = 0.9;
    // the washer that is not there (twist), with a red cross
    const washer = new THREE.Group(); disc.add(washer);
    { const w = P.mesh(new THREE.TorusGeometry(0.3, 0.09, 24, 64), mat.rubber('#4a505b')); w.rotation.x = Math.PI / 2; washer.add(w); }
    const xMat = mat.glow(), xCore = mat.glow();
    const xMark = new THREE.Group(); washer.add(xMark);
    for (const a of [Math.PI / 4, -Math.PI / 4]) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.1, 0.03), xMat); b.rotation.z = a; b.renderOrder = 14; xMark.add(b);
      const c = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.034, 0.035), xCore); c.rotation.z = a; c.renderOrder = 15; xMark.add(c);
    }
    const WASH = V3(0.98, 0.5, 0.75);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['ONE LEVER,'], ['TWO ', ['JOBS', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:valve#2') + 0.25, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    overlay.label({ text: 'Ceramic discs', anchor: () => toTap(-0.9, 0, 0.0).add(V3(0, 0, 0)), at: [310, 480], from: tCeramic, to: T.holes - 0.15 });
    overlay.label({ text: 'Hot', color: C.hot, anchor: () => V3(HOLE.hot[0] - 0.15, 0, HOLE.hot[1] + 0.12), at: [130, 1090], from: tHotH, to: T.slide - 0.1 });
    overlay.label({ text: 'Cold', color: C.cold, anchor: () => V3(HOLE.cold[0] + 0.15, 0, HOLE.cold[1] + 0.12), at: [690, 1090], from: tColdH, to: T.slide - 0.1 });
    overlay.label({ text: 'Opening', anchor: () => { big.slider.updateMatrixWorld(true); return big.slider.localToWorld(V3(0.28, 0.1, PK.z0 + 0.25)); }, at: [600, 420], from: tOpening, to: T.lift - 0.1 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.55, 0.7, 0], width: 3.45, az: -18, el: 9 };
    const DS = (az, el, w, c = [0, 0.1, 0.05]) => ({ center: c, width: w, az, el });
    const shots = [
      [0, OPEN],
      [T.part, { center: [0.5, 0.78, 0], width: 3.15, az: -10, el: 11 }, 'inOut'],
      [tCeramic + 0.35, { center: [0.14, 1.22, 0], width: 1.5, az: -22, el: 15 }, 'inOut'],
      [tSeal, { center: [0.1, 1.18, 0], width: 1.3, az: -30, el: 12 }, 'inOut'],
      ...whipOut(T.holes, { center: [0.1, 1.17, 0], width: 1.26, az: -33, el: 12 }, 40),
      ...whipIn(T.holes, DS(14, 30, 3.7, [0, 0.45, 0]), -45),
      [tStill + 0.2, DS(6, 33, 3.55, [0, 0.4, 0])],
      [T.slide, DS(-4, 38, 3.4, [0, 0.3, 0.05]), 'inOut'],
      [tSlides + 0.3, DS(-2, 50, 3.15, [0, 0.08, 0.1]), 'inOut'],
      [tOpening + 0.4, DS(5, 55, 3.0, [0, 0.05, 0.1]), 'inOut'],
      [T.lift + 0.1, DS(6, 56, 2.95, [0, 0.05, 0.12]), 'linear'],
      [tBoth + 0.3, DS(-6, 60, 2.85, [0, 0.05, 0.16]), 'inOut'],
      [T.swing + 0.1, DS(-7, 60, 2.85, [0, 0.05, 0.16]), 'linear'],
      [tHotS + 0.3, DS(-14, 62, 2.75, [-0.08, 0.05, 0.2]), 'inOut'],
      ...whipOut(T.payoff, DS(-16, 62, 2.75, [-0.08, 0.05, 0.2]), 40),
      ...whipIn(T.payoff, { center: [0.42, 1.0, 0], width: 2.75, az: -32, el: 20 }, -45),
      [T.twist - 0.22, { center: [0.45, 0.98, 0], width: 2.6, az: -20, el: 17 }, 'inOut'],
      ...whipOut(T.twist, { center: [0.45, 0.98, 0], width: 2.6, az: -18, el: 17 }, -40),
      ...whipIn(T.twist, DS(12, 54, 3.0, [0, 0.05, 0.1]), 45),
      [tSeals + 0.3, DS(4, 58, 2.95, [0, 0.05, 0.12]), 'inOut'],
      [tWasher + 0.2, DS(0, 48, 3.5, [0.3, 0.15, 0.15]), 'inOut'],
      [T.loop - 0.2, DS(-3, 47, 3.55, [0.3, 0.15, 0.15]), 'linear'],
      ...whipOut(T.loop, DS(-4, 47, 3.55, [0.3, 0.15, 0.15]), 40),
      ...whipIn(T.loop, { center: [0.5, 0.75, 0], width: 3.3, az: -30, el: 10 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      const set = setAt(t);
      tap.visible = set === 'tap'; disc.visible = set === 'disc';
      stage.floor.position.y = set === 'tap' ? -0.66 : -1.5;

      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tLever + 0.35, 0.025, 0.3) + shake(t, tPush + 0.55, 0.03, 0.35);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      const st = openState(t);
      const dist = travel(t);

      if (set === 'tap') {
        stage.aimKey([0.5, 0.7, 0], 2.3, [3.5, 7.5, 5.5]);
        // the glass move
        const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
        fronts.forEach((m) => setOpacity(m, solid));
        small.pose(st);
        setOpacity(small.topMat, 1);
        // part line: the discs light up, a shine sweeps across, the seam glows and turns green
        const lit = t < T.holes ? window01(t, tCeramic - 0.05, T.holes, 0.25, 0.3) : (t >= T.payoff && t < T.twist ? 0.6 * pulse(t, tOneP + 0.25, 0.7) : 0);
        small.botMat.emissiveIntensity = 0.28 * lit; small.topMat.emissiveIntensity = 0.28 * lit;
        const sw = t >= T.part && t < T.holes ? ramp(t, tPolished, tFlat + 0.1, 'inOut') : -1;
        shine.visible = sw > 0 && sw < 1; shineMat.color.set('#ffffff').multiplyScalar(1.6); shineMat.opacity = 0.75 * Math.sin(Math.PI * clamp(sw));
        shine.position.set(lerp(-SC * R_BOT, SC * R_BOT, clamp(sw)), Y0 + 0.0, 0.02);
        const sm = t >= T.part && t < T.holes ? window01(t, tFlat, T.holes - 0.1, 0.2, 0.2) : 0;
        seamMat.color.copy(YEL).lerp(GREEN, ramp(t, tSeal, tSeal + 0.25)); seamMat.opacity = sm * (0.75 + 0.25 * pulse(t, tSeal + 0.15, 0.5)); seam.visible = sm > 0.01;
        seam.scale.setScalar(1 + 0.12 * pulse(t, tSeal + 0.15, 0.5));
        // hoses glow when their water is chosen (hook)
        hoseMats.hot.uniforms.uRim.value = 0.6 + 0.9 * pulse(t, tHotV + 0.3, 0.7);
        hoseMats.cold.uniforms.uRim.value = 0.6 + 0.9 * pulse(t, tColdV + 0.3, 0.7);
        // water
        for (const k of ['hot', 'cold']) {
          setCurve(tapPaths[k], tapPathPts(k, st));
          const len = tapPaths[k].getLength();
          tapStreams[k].forEach((sm2, l) => {
            const span = streamSpan(k, l, t, V_TAP);
            if (!span) { sm2.hide(); return; }
            sm2.place(tapPaths[k], len, V_TAP * dist * (len / LEN_TAP), span[0], span[1], l / LAYERS.length / 34 + (k === 'hot' ? 0 : 0.5 / 34));
          });
        }
        // the falling column: as wide as the flow reaching the spout (delayed by the path)
        const reach = (k) => {
          let w = 0; for (let l = 0; l < LAYERS.length; l++) { const sp = streamSpan(k, l, t, V_TAP); if (sp && sp[0] > LEN_TAP * 0.86 && sp[1] < LEN_TAP) w += 1; } return w;
        };
        const flowNow = reach('hot') + reach('cold');
        const fw = 0.012 + 0.011 * flowNow;
        fall.visible = flowNow > 0; fall.scale.set(fw, 1.12, fw); fall.position.set(1.388, 0.57 - 0.56, 0);
        setOpacity(fallMat, flowNow > 0 ? 0.3 : 0); fallMat.depthWrite = false;
      } else {
        stage.aimKey([0, 0, 0], 2.0, [3.0, 7.5, 6.5]);
        // holes line: the top disc is lifted away; it comes back down on "lever"
        const away = t < T.slide ? ramp(t, T.holes + 0.05, T.holes + 0.7, 'outCubic') : (t < T.lift ? 1 - ramp(t, tLever, tLever + 0.4, 'inQuad') : 0);
        big.pose(st, 1.15 * away);
        // the top disc: solid ceramic while lifted, see-through once seated
        const see = t < T.payoff ? ramp(t, tLever + 0.35, tOpening, 'inOut') : 1;
        setOpacity(big.topMat, 1 - 0.8 * see);
        big.topParts.forEach((m) => { m.castShadow = see < 0.5; });
        big.topMat.emissiveIntensity = 0.3 * pulse(t, tSolid + 0.2, 0.7) * (t >= T.twist ? 1 : 0);
        // "stays still": the bottom disc's rim
        const rim = t < T.slide ? pulse(t, tStill + 0.15, 0.7) : 0;
        big.rimMat.color.copy(YEL); big.rimMat.opacity = rim; big.rim.visible = rim > 0.02;
        big.botMat.emissiveIntensity = 0.12 * rim;
        // the pocket outline
        const pk = t < T.twist ? (t >= T.slide ? window01(t, tOpening - 0.05, T.payoff, 0.25, 0.2) * (0.55 + 0.45 * pulse(t, tOpening + 0.2, 0.6)) : 0) : 0.45 * (1 - ramp(t, tSeals, tSeals + 0.4));
        big.pocketMat.color.copy(YEL); big.pocketMat.opacity = Math.max(pk, 0.25 * (t >= T.slide ? 1 : 0));
        big.pocketLine.visible = t >= T.slide || t >= T.twist;
        // the open area of each hole, lit in its colour
        const d0 = new THREE.Object3D();
        for (const k of ['hot', 'cold']) {
          const { im, m } = big.cells[k];
          const [hx, hz] = HOLE[k];
          const showAll = t < T.slide ? window01(t, k === 'hot' ? tHotH : tColdH, T.slide - 0.05, 0.15, 0.2) : 0;
          const word = k === 'hot' ? pulse(t, tHotS + 0.2, 0.6) : 0;
          const both = pulse(t, tBoth + 0.2, 0.6);
          holeSamples.forEach(([x, z], i) => {
            const on = t < T.slide ? showAll > 0.01 : st.inside[k][i] === 1;
            d0.position.set(hx + x, 0.006, hz + z); d0.scale.setScalar(on ? 1 : 1e-4); d0.updateMatrix(); im.setMatrixAt(i, d0.matrix);
          });
          im.instanceMatrix.needsUpdate = true;
          m.opacity = t < T.slide ? 0.85 * showAll : 0.85;
          m.color.copy(glowCol(C[k], 1.5 + 0.8 * Math.max(word, both) + (t < T.slide ? 0.8 * pulse(t, (k === 'hot' ? tHotH : tColdH) + 0.15, 0.6) : 0)));
          // rings: the hole words (holes line) and the seal (twist)
          const ringOn = t < T.slide ? pulse(t, (k === 'hot' ? tHotH : tColdH) + 0.15, 0.6) : (t >= T.twist ? window01(t, tSeals, tNo + 0.2, 0.15, 0.3) : 0);
          big.ringMats[k].color.copy(t >= T.twist ? GREEN : glowCol(C[k], 2.0)); big.ringMats[k].opacity = ringOn; big.rings[k].visible = ringOn > 0.02;
          big.rings[k].position.y = t >= T.twist ? TH_T + 0.01 : 0.005;
          big.rings[k].scale.setScalar(1 + 0.25 * (1 - ringOn));
        }
        // water beads
        for (const k of ['hot', 'cold']) {
          setCurve(discPaths[k], discPathPts(k, st));
          const len = discPaths[k].getLength();
          discStreams[k].forEach((sm2, l) => {
            const span = t >= T.slide ? streamSpan(k, l, t, V_DISC) : null;
            if (!span) { sm2.hide(); return; }
            sm2.place(discPaths[k], len, V_DISC * dist * (len / LEN_DISC), span[0], span[1], l / LAYERS.length / 26 + (k === 'hot' ? 0 : 0.5 / 26));
          });
        }
        // the washer that is not there
        const wIn = t >= T.twist ? ramp(t, tNo - 0.1, tNo + 0.35, 'outBack') : 0;
        const wOut = t >= T.twist ? ramp(t, tWear + 0.25, T.loop - 0.05, 'inOut') : 0;
        washer.visible = wIn > 0.01 && wOut < 0.99;
        washer.position.copy(WASH).add(V3(0, 0.9 * (1 - wIn) - 0.2 * wOut, 0));
        washer.scale.setScalar(Math.max(0.01, (1 - wOut)));
        washer.quaternion.copy(camera.quaternion);
        washer.children[0].rotation.x = Math.PI / 2 - 0.9;
        const xm = t >= T.twist ? ramp(t, tWasher + 0.15, tWasher + 0.3, 'outBack') * (1 - wOut) : 0;
        xMat.color.copy(RED); xMat.opacity = xm; xCore.color.set('#ffffff').multiplyScalar(1.2); xCore.opacity = xm; xMark.visible = xm > 0.01;
        xMark.position.z = 0.15;
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(tHotV + 0.05, 'turn', -15, { dur: 0.35 });
    SND(tColdV + 0.05, 'turn', -15, { dur: 0.4 });
    SND(tCeramic + 0.1, 'pop', -12, { pitch: 1.05 });
    SND(tPolished + 0.05, 'shimmer', -16);
    SND(tSeal + 0.15, 'click', -13, { pitch: 1.3 });
    cutWhoosh(T.holes);
    SND(T.holes + 0.1, 'slide', -16, { dur: 0.6 });
    SND(tStill + 0.15, 'tick', -13, { pitch: 1.0 });
    SND(tHotH + 0.1, 'pop', -12, { pitch: 1.0 });
    SND(tColdH + 0.1, 'pop', -12, { pitch: 1.2 });
    SND(tLever + 0.38, 'clunk', -13, { pitch: 1.2 });
    SND(tSlides + 0.05, 'slide', -15, { dur: 0.6 });
    SND(tOpening + 0.15, 'pop', -12, { pitch: 1.3 });
    SND(tWater + 0.1, 'tick', -15, { pitch: 1.4 });
    SND(tLiftW + 0.05, 'slide', -14, { dur: 0.75 });
    SND(tBoth + 0.2, 'tick', -13, { pitch: 1.25 });
    SND(tStrong + 0.1, 'whoosh', -16, { dur: 0.6 });
    SND(tSwingW + 0.05, 'turn', -14, { dur: 0.7 });
    SND(tHotS + 0.2, 'tick', -13, { pitch: 1.15 });
    cutWhoosh(T.payoff);
    SND(tOneP + 0.25, 'ding', -12, { pitch: 1.2 });
    SND(tHeatP + 0.05, 'turn', -15, { dur: 0.45 });
    SND(tFlowP + 0.05, 'slide', -16, { dur: 0.4 });
    cutWhoosh(T.twist);
    SND(tPush + 0.05, 'slide', -15, { dur: 0.5 });
    SND(tPush + 0.55, 'thunk', -12, { pitch: 1.0 });
    SND(tSeals + 0.15, 'click', -12, { pitch: 1.35 });
    SND(tNo + 0.25, 'pop', -14, { pitch: 0.8 });
    SND(tWasher + 0.2, 'buzz', -14, { pitch: 1.0 });
    cutWhoosh(T.loop);
    SND(T.loop + 0.1, 'turn', -16, { dur: 0.5 });
    SND(T.end - 0.5, 'shimmer', -15);
    return { update, sounds };
  },
};
