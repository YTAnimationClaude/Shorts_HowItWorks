// Episode 013 — the carbon pill under a TV remote's rubber button.
// One model, two "sets" cut between with a whip-pan:
//   over — the top of the remote seen from above its front end: the case turns to glass, the rubber keypad,
//          the board with its copper tracks and the chip; used for the hook, the part, "the remote knows"
//          and the loop
//   side — the hero button alone, sliced through its middle and seen from the front, so the rubber dome's
//          skirt, the black pill and the two copper pads read in section
// One mechanical state drives everything: the button's travel d(t). The skirt's shape is solved from it
// (a wall of fixed length between the plunger and the sheet, bowing out as the plunger comes down), the
// pill rides the plunger, and contact (pill on both pads) is found by scanning the same function, so the
// current, the clicks and the shakes cannot drift from the picture.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, kf, window01, lerp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ geometry (button units)
    const YT = 0.015;                  // top of the copper tracks (the board's top is y = 0)
    const RPAD = 0.24, GAPX = 0.06;    // contact pads: two half discs, gap 2*GAPX between them
    const RPL = 0.24, HPL = 0.1;       // the carbon pill: radius, thickness
    const GAP0 = 0.2;                  // pill bottom above the tracks at rest
    const RP = 0.3, HP = 0.4;          // the plunger (the button you touch): radius, height
    const R0 = 0.56;                   // where the skirt meets the rubber sheet
    const SB0 = 0.03, SB1 = 0.11;      // rubber sheet: bottom, top
    const SK = 0.035;                  // skirt wall thickness
    const PB_REST = YT + GAP0 + HPL;   // plunger bottom at rest
    const D = GAP0;                    // travel until the pill sits on the pads
    const DW = GAP0 + HPL;             // travel with no pill (the "what if"): rubber on the pads
    const CASE0 = 0.5, CASE1 = 0.58;   // case top plate
    const PITCH = 1.3;
    const KEYS = [];
    for (const z of [-PITCH, 0, PITCH, 2 * PITCH]) for (const x of [-PITCH, 0, PITCH]) if (x || z) KEYS.push([x, z]);
    const CHIP = [0, -2.25];
    // skirt: a wall of fixed length from the plunger to the sheet
    const FOOT = [R0, (SB0 + SB1) / 2];
    const attach = (pb) => [RP - 0.004, pb + 0.1];
    const S_SKIRT = 1.02 * Math.hypot(FOOT[0] - attach(PB_REST)[0], FOOT[1] - attach(PB_REST)[1]);

    /** Closed (r, y) outline of the rubber button (plunger + skirt) for a travel d. */
    function rubberPts(d) {
      const pb = PB_REST - d, pt = pb + HP;
      const a = attach(pb), b = FOOT;
      const dx = b[0] - a[0], dy = b[1] - a[1], c = Math.hypot(dx, dy);
      const nx = -dy / c, ny = dx / c;                          // outward-up normal of the chord
      const bulge = Math.sqrt(Math.max(0, (3 * c * (S_SKIRT - c)) / 8));
      const cx = (a[0] + b[0]) / 2 + 2 * bulge * nx, cy = (a[1] + b[1]) / 2 + 2 * bulge * ny;
      const N = 18, mid = [], nrm = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N, v = 1 - u;
        mid.push([v * v * a[0] + 2 * v * u * cx + u * u * b[0], v * v * a[1] + 2 * v * u * cy + u * u * b[1]]);
        const tx = 2 * v * (cx - a[0]) + 2 * u * (b[0] - cx), ty = 2 * v * (cy - a[1]) + 2 * u * (b[1] - cy), tl = Math.hypot(tx, ty);
        nrm.push([-ty / tl, tx / tl]);
      }
      const h = SK / 2, clampR = (x) => Math.min(R0, x);
      const pts = [[0, pb], [RP - 0.025, pb], [RP, pb + 0.025], [RP, a[1] - 0.022]];
      for (let i = 1; i <= N; i++) pts.push([clampR(mid[i][0] - nrm[i][0] * h), mid[i][1] - nrm[i][1] * h]);
      pts.push([R0, SB0 + 0.006], [R0, SB1 - 0.006]);
      for (let i = N; i >= 1; i--) pts.push([clampR(mid[i][0] + nrm[i][0] * h), mid[i][1] + nrm[i][1] * h]);
      pts.push([RP, a[1] + 0.03], [RP, pt - 0.04], [RP - 0.04, pt], [0, pt]);
      return pts.map(([x, y]) => new THREE.Vector2(x, y));
    }

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      problem: cue('problem') - 0.08, over2: cue('payoff:the') - 0.1, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.08, end: duration,
    };
    const dKeys = [
      [0, 0], [0.35, 0], [0.85, D, 'inQuad'], [cue('hook:under'), D], [cue('hook:under') + 0.35, 0, 'outCubic'],
      [cue('hook:button') - 0.05, 0], [cue('hook:button') + 0.35, D, 'inQuad'], [cue('part') + 0.15, D], [cue('part') + 0.55, 0, 'outCubic'],
      [cue("problem:can't"), 0], [cue('problem:carry') + 0.05, DW, 'inQuad'], [cue('pill') + 0.05, DW], [cue('pill:hides') + 0.15, 0, 'outCubic'],
      [cue('press') + 0.1, 0], [cue('press:down') + 0.3, 0.8 * D, 'inOutSine'], [cue('bridge:lands') + 0.05, D, 'inQuad'],
      [cue('payoff:pressed') + 0.15, D], [cue('payoff:pressed') + 0.55, 0, 'outCubic'],
      [cue('twist:often'), 0], [cue('twist:means') + 0.1, D, 'inQuad'], [cue('twist.end') + 0.1, D], [cue('loop:every') + 0.1, 0, 'outCubic'],
      [T.end, 0],
    ];
    const dAt = (t) => kf(t, dKeys);
    // the "what if" of the problem line: no pill, so the rubber itself lands on the pads
    const pillAlphaAt = (t) => 1 - window01(t, T.problem - 0.02, cue('pill:black') + 0.05, 0.3, 0.5);
    const dirtAt = (t) => window01(t, cue('twist:dead') - 0.1, T.loop + 0.35, 0.3, 0.3);
    // landings and contact, found by scanning the same function that moves the button
    const lands = [], contacts = [];
    { let down = false, downW = false, c0 = -1;
      for (let i = 0; i * 0.002 <= T.end + 1e-9; i++) {
        const t = i * 0.002, d = dAt(t);
        if (!down && d > D - 0.004) { down = true; if (pillAlphaAt(t) > 0.5) lands.push({ t, whatIf: false, dirty: dirtAt(t) > 0.5 }); }
        else if (down && d < D - 0.03) down = false;
        if (!downW && d > DW - 0.004) { downW = true; lands.push({ t, whatIf: true, dirty: false }); }
        else if (downW && d < DW - 0.03) downW = false;
        const touching = d > D - 0.004 && pillAlphaAt(t) > 0.5 && dirtAt(t) < 0.5;
        if (touching && c0 < 0) c0 = t;
        if (!touching && c0 >= 0) { contacts.push([c0, t]); c0 = -1; }
      }
      if (c0 >= 0) contacts.push([c0, T.end]); }
    // when the current starts to cross: at once in the hook, on "current" in the payoff
    const fillStart = (t0) => (t0 > cue('press') && t0 < cue('payoff') ? cue('payoff') - 0.05 : t0);
    const fillAt = (t, a) => { const s = fillStart(a); return t < s ? 0 : ramp(t, s, s + 0.9, 'linear'); };
    const currentAt = (t) => {
      for (const [a, b] of contacts) {
        if (t >= a && t < b) return fillAt(t, a);
        if (t >= b && t < b + 0.3) return fillAt(b, a) * (1 - ramp(t, b, b + 0.3, 'linear'));
      }
      return 0;
    };
    const blockedAt = (t) => { const w = lands.find((l) => (l.whatIf || l.dirty) && t >= l.t - 0.1 && t < l.t + 2.4); return w ? w : null; };
    const liftAt = (t) => 0.32 * window01(t, cue('part:one') - 0.15, T.problem - 0.02, 0.45, 0.32);

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const flat = (shapePts, depth, material, holes = []) => {                    // a flat plate: shape in (x, -z), depth up
      const s = new THREE.Shape(shapePts.map(([x, z]) => new THREE.Vector2(x, -z)));
      holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))));
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 24 });
      const m = P.mesh(g, material); m.rotation.x = -Math.PI / 2; return m;
    };
    const circle = (cx, cz, r, n = 40) => { const a = []; for (let i = 0; i < n; i++) { const th = (i / n) * Math.PI * 2; a.push([cx + r * Math.cos(th), cz + r * Math.sin(th)]); } return a; };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; return g; };
    const polyCurve = (pts) => { const cp = new THREE.CurvePath(); for (let i = 1; i < pts.length; i++) cp.add(new THREE.LineCurve3(new THREE.Vector3(...pts[i - 1]), new THREE.Vector3(...pts[i]))); return cp; };

    // ------------------------------------------------------------------ materials
    const boardMat = mat.plastic('#253040', 0.6);
    const copperMat = mat.metal(C.copper, 0.35, { emissive: col(C.hot), emissiveIntensity: 0 });
    const padMatOther = mat.metal(C.copper, 0.4);
    const sheetMat = mat.plastic('#3a414e', 0.8, { emissive: col(C.cold), emissiveIntensity: 0 });
    const sheetCut = mat.cut('#5d6676');
    const heroMat = mat.signal(C.cold, 0.06); heroMat.roughness = 0.75; heroMat.clearcoat = 0; heroMat.side = THREE.DoubleSide;
    const heroCut = mat.cut('#6f9bc8');
    const heroFrontMat = mat.signal(C.cold, 0.06); heroFrontMat.roughness = 0.75; heroFrontMat.clearcoat = 0; heroFrontMat.transparent = true;
    const pillMat = mat.plastic('#16181d', 0.72, { transparent: true }); pillMat.clearcoat = 0.1;
    const caseMat = mat.plastic('#232832', 0.5, { transparent: true });
    const caseBottomMat = mat.plastic('#1d2129', 0.55);
    const chipMat = mat.plastic('#121418', 0.5);

    // =================================================================== the board
    const board = P.box(4.0, 0.08, 6.05, boardMat, 0.02); board.position.set(0, -0.04, 0.27); scene.add(board);
    const padShape = (s) => {                                    // half disc on side s (-1 left, +1 right)
      const th = Math.acos(GAPX / RPAD), pts = [];
      for (let i = 0; i <= 24; i++) { const a = -th + (2 * th * i) / 24; pts.push([s * RPAD * Math.cos(a), RPAD * Math.sin(a)]); }
      return pts;
    };
    const pads = (x, z, material) => [-1, 1].map((s) => { const m = flat(padShape(s).map(([px, pz]) => [x + px, z + pz]), YT, material); return m; });
    const heroPads = pads(0, 0, copperMat); heroPads.forEach((m) => scene.add(m));
    // the two tracks from the hero's pads to the chip (flat copper strips with round joints)
    const yTr = 0.004;
    const trackA = [[-0.2, 0], [-0.45, 0], [-0.65, -0.25], [-0.65, -1.95], [-0.36, -2.22]];
    const trackB = trackA.map(([x, z]) => [-x, z]);
    const trackGroup = new THREE.Group(); scene.add(trackGroup);
    [trackA, trackB].forEach((tr) => {
      for (let i = 1; i < tr.length; i++) {
        const [x0, z0] = tr[i - 1], [x1, z1] = tr[i], len = Math.hypot(x1 - x0, z1 - z0);
        const m = P.box(0.05, 0.012, len, copperMat, 0.004); m.position.set((x0 + x1) / 2, yTr + 0.006 - 0.004, (z0 + z1) / 2);
        m.rotation.y = Math.atan2(x1 - x0, z1 - z0); trackGroup.add(m);
        const j = P.cylinder(0.025, 0.012, copperMat, { segments: 16 }); j.position.set(x1, yTr + 0.002, z1); trackGroup.add(j);
      }
    });
    // the other buttons' pads (no tracks drawn: they leave the frame)
    const otherPads = new THREE.Group(); scene.add(otherPads);
    KEYS.forEach(([x, z]) => pads(x, z, padMatOther).forEach((m) => otherPads.add(m)));
    // the chip
    const chip = P.box(0.56, 0.09, 0.56, chipMat, 0.02); chip.position.set(CHIP[0], 0.045, CHIP[1]); scene.add(chip);
    const legMat = mat.steel();
    for (let i = 0; i < 5; i++) for (const s of [-1, 1]) {
      const leg = P.box(0.09, 0.03, 0.05, legMat, 0.006); leg.position.set(s * 0.32, 0.015, CHIP[1] - 0.2 + i * 0.1); scene.add(leg);
    }

    // =================================================================== the rubber keypad (lifts in the part line)
    const rubberG = new THREE.Group(); scene.add(rubberG);
    // overview sheet: the whole keypad, cut away in front of the hero button
    const R0h = R0 + 0.002;
    const heroHoleOver = [[-0.62, 0.62], [-0.62, 0], [-R0h, 0]];
    for (let i = 1; i < 24; i++) { const a = Math.PI + (Math.PI * i) / 24; heroHoleOver.push([R0h * Math.cos(a), R0h * Math.sin(a)]); }
    heroHoleOver.push([R0h, 0], [0.62, 0], [0.62, 0.62]);
    const sheetOver = flat(P.roundRect(-1.9, -1.95, 1.9, 3.3, 0.35).map(([x, z]) => [x, z]), SB1 - SB0, [sheetMat, sheetCut],
      [heroHoleOver.reverse(), ...KEYS.map(([x, z]) => circle(x, z, R0h))]);
    sheetOver.position.y = SB0; rubberG.add(sheetOver);
    // side-set sheet: only the strip behind the cut
    const sideOutline = [[-1.6, 0], [-R0h, 0]];
    for (let i = 1; i < 24; i++) { const a = Math.PI + (Math.PI * i) / 24; sideOutline.push([R0h * Math.cos(a), R0h * Math.sin(a)]); }
    sideOutline.push([R0h, 0], [1.6, 0], [1.6, -1.1], [-1.6, -1.1]);
    const sheetSide = flat(sideOutline, SB1 - SB0, [sheetMat, sheetCut]); sheetSide.position.y = SB0; rubberG.add(sheetSide);
    // the other buttons: whole rubber domes (at rest) with their pills
    const otherMats = KEYS.map(() => mat.plastic('#3a414e', 0.8, { emissive: col(C.cold), emissiveIntensity: 0 }));
    const restOutline = rubberPts(0);
    const otherGeo = new THREE.LatheGeometry([...restOutline, restOutline[0]], 48);
    const pillGeo = new THREE.CylinderGeometry(RPL, RPL, HPL, 40);
    const otherPillMat = mat.plastic('#16181d', 0.72);
    const others = KEYS.map(([x, z], i) => {
      const g = new THREE.Group(); g.position.set(x, 0, z);
      g.add(P.mesh(otherGeo, otherMats[i]));
      const p = P.mesh(pillGeo, otherPillMat); p.position.y = PB_REST - HPL / 2; g.add(p);
      rubberG.add(g); return g;
    });
    // the hero button: back half solid with cut faces, front half solid (glass move) and ghost
    const hero = {
      back: P.mesh(new THREE.BufferGeometry(), heroMat),
      capR: P.mesh(new THREE.BufferGeometry(), heroCut, { cast: false }),
      capL: P.mesh(new THREE.BufferGeometry(), heroCut, { cast: false }),
      front: P.mesh(new THREE.BufferGeometry(), heroFrontMat),
      ghost: new THREE.Mesh(new THREE.BufferGeometry(), mat.ghost(C.ghost, 0.025, 0.32)),
      d: -1,
    };
    hero.capL.rotation.y = Math.PI;
    noShadow(hero.ghost);
    Object.values(hero).forEach((m) => m && m.isObject3D && rubberG.add(m));
    function setHero(d) {
      if (Math.abs(d - hero.d) < 1e-6) return;
      const pts = rubberPts(d), closed = [...pts, pts[0]];
      const swap = (m, g) => { m.geometry.dispose(); m.geometry = g; };
      swap(hero.back, new THREE.LatheGeometry(closed, 64, Math.PI / 2, Math.PI));
      const capGeo = new THREE.ShapeGeometry(new THREE.Shape(pts));
      swap(hero.capR, capGeo); hero.capL.geometry = capGeo;
      swap(hero.front, new THREE.LatheGeometry(closed, 64, -Math.PI / 2, Math.PI));
      hero.ghost.geometry = hero.front.geometry;
      hero.d = d;
    }
    // the hero pill: whole (moving parts are never sliced), with its carbon grains and the "worn/dirty" layer
    const pillG = new THREE.Group(); rubberG.add(pillG);
    const pill = P.mesh(pillGeo, pillMat); pillG.add(pill);
    const grainMat = new THREE.MeshBasicMaterial({ color: col(C.accent).multiplyScalar(1.6), toneMapped: false, transparent: true, opacity: 0 });
    const grains = new THREE.InstancedMesh(new THREE.SphereGeometry(0.009, 10, 8), grainMat, 34);
    { const o = new THREE.Object3D();
      for (let i = 0; i < 34; i++) {
        const a = (-1.25 + 2.5 * anim.rand(i * 7 + 1)), y = (-0.42 + 0.84 * anim.rand(i * 7 + 2)) * HPL;
        o.position.set(Math.sin(a) * (RPL + 0.002), y, Math.cos(a) * (RPL + 0.002)); o.updateMatrix(); grains.setMatrixAt(i, o.matrix);
      } }
    grains.renderOrder = 12; grains.frustumCulled = false; pillG.add(grains);
    const dirtMat = mat.plastic('#8b8172', 0.95, { transparent: true });
    const dirt = P.mesh(new THREE.CylinderGeometry(RPL * 0.97, RPL * 0.97, 0.018, 40), dirtMat); dirt.position.y = -HPL / 2 - 0.006; pillG.add(dirt);
    const dirtSpots = [];
    for (let i = 0; i < 9; i++) {
      const a = anim.rand(i * 5 + 3) * 2.2 - 1.1, r = RPL * (0.4 + 0.55 * anim.rand(i * 5 + 4));
      const s = P.mesh(new THREE.SphereGeometry(0.03 + 0.02 * anim.rand(i * 5 + 5), 12, 8), dirtMat);
      s.scale.y = 0.45; s.position.set(Math.sin(a) * r, -HPL / 2 - 0.012, Math.cos(a) * r); pillG.add(s); dirtSpots.push(s);
    }

    // =================================================================== the case (lifts higher in the part line)
    const caseG = new THREE.Group(); scene.add(caseG);
    const caseOutline = P.roundRect(-2.05, -2.9, 2.05, 3.45, 0.55);
    const caseHoles = [[0, 0], ...KEYS].map(([x, z]) => circle(x, z, RP + 0.045));
    const casePlate = flat(caseOutline, CASE1 - CASE0, caseMat, caseHoles); casePlate.position.y = CASE0; caseG.add(casePlate);
    const casePlateGhost = flat(caseOutline, CASE1 - CASE0, mat.ghost(C.ghost, 0.035, 0.45), caseHoles); casePlateGhost.position.y = CASE0; noShadow(casePlateGhost); caseG.add(casePlateGhost);
    const inner = P.roundRect(-1.97, -2.82, 1.97, 3.37, 0.48).reverse();
    const wallH = CASE0 + 0.36;
    const caseWall = flat(caseOutline, wallH, caseMat, [inner]); caseWall.position.y = -0.36; caseG.add(caseWall);
    const caseWallGhost = flat(caseOutline, wallH, mat.ghost(C.ghost, 0.035, 0.45), [inner]); caseWallGhost.position.y = -0.36; noShadow(caseWallGhost); caseG.add(caseWallGhost);
    const caseBottom = flat(caseOutline, 0.08, caseBottomMat); caseBottom.position.y = -0.36; scene.add(caseBottom);

    // =================================================================== annotations
    const pressMat = mat.emissive(C.accent, 2.0); pressMat.transparent = true;
    const press = P.arrow(pressMat, { shaft: 0.03, head: 0.08, headLength: 0.16 }); press.renderOrder = 12; scene.add(press);
    // current: beads along track A, through the pill, back along track B
    const yb = YT + 0.012, yp = YT + 0.05;
    const pathAll = [[-0.3, yb, CHIP[1] + 0.03], ...trackA.slice().reverse().map(([x, z]) => [x, yb, z]), [-0.12, yb, 0], [-0.09, yp, 0], [0.09, yp, 0], [0.12, yb, 0], ...trackB.map(([x, z]) => [x, yb, z]), [0.3, yb, CHIP[1] + 0.03]];
    const flowAll = P.flow(polyCurve(pathAll), { count: 46, size: 0.024, color: C.go, intensity: 2.3 });
    flowAll.material.depthTest = false; flowAll.renderOrder = 13; scene.add(flowAll);
    const pathA = [[-0.3, yb, CHIP[1] + 0.03], ...trackA.slice().reverse().map(([x, z]) => [x, yb, z]), [-GAPX - 0.005, yb, 0]];
    const flowA = P.flow(polyCurve(pathA), { count: 26, size: 0.024, color: C.go, intensity: 2.3 });
    flowA.material.depthTest = false; flowA.renderOrder = 13; scene.add(flowA);
    const pillY = (d) => PB_REST - d - HPL / 2;
    const flowPill = P.flow(polyCurve([[-RPL + 0.02, pillY(0), 0.05], [RPL - 0.02, pillY(0), 0.05]]), { count: 7, size: 0.02, color: C.go, intensity: 2.3 });
    flowPill.material.depthTest = false; flowPill.renderOrder = 13; scene.add(flowPill);
    // blocked: a red ring with a white core in front of the gap
    const blockMat = glowMat(C.stop, 2.2);
    const blockRing = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 10, 48), blockMat); blockRing.renderOrder = 14; scene.add(blockRing);
    const blockCoreMat = glowMat('#ffffff', 1.4);
    const blockCore = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 8), blockCoreMat); blockCore.renderOrder = 14; scene.add(blockCore);
    // the gap: a yellow bar along it
    const gapMat = glowMat(C.accent, 2.0), gapBar = glowBar(gapMat, 0.013); scene.add(gapBar);
    placeBar(gapBar, [0, YT + 0.006, -RPAD + 0.02], [0, YT + 0.006, RPAD - 0.02]);
    // the pill ring (where the pill appears), the bridge ("plank") and the contact dots
    const pillRingMat = glowMat(C.accent, 2.1);
    const pillRing = new THREE.Mesh(new THREE.TorusGeometry(RPL + 0.06, 0.012, 10, 64), pillRingMat); pillRing.rotation.x = Math.PI / 2; pillRing.renderOrder = 12; scene.add(pillRing);
    const plankMat = glowMat(C.go, 2.0), plank = glowBar(plankMat, 0.016); plank.renderOrder = 13; scene.add(plank);
    const dotMat = glowMat(C.go, 2.3);
    const dots = [-1, 1].map((s) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 12), dotMat); m.position.set(s * 0.13, YT + 0.01, 0.17); m.renderOrder = 13; scene.add(m); return m; });
    // the chip "knows": a green ring round it
    const chipRingMat = glowMat(C.go, 2.2);
    const chipRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.014, 10, 64), chipRingMat); chipRing.rotation.x = Math.PI / 2; chipRing.position.set(CHIP[0], 0.1, CHIP[1]); chipRing.renderOrder = 12; scene.add(chipRing);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHAT'S UNDER"], ['THE ', ['RUBBER?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 96, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 96 });
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    overlay.label({ text: 'Rubber', color: C.cold, anchor: () => rubberG.localToWorld(v3(-1.0, SB1, 0.95)), at: [250, 1110], from: cue('part:rubber') - 0.1, to: T.problem - 0.12 });
    overlay.label({ text: 'Carbon pill', anchor: () => pillG.localToWorld(v3(-0.12, 0.02, RPL)), at: [330, 470], from: cue('pill:black') - 0.1, to: cue('tracks:copper') - 0.2 });
    overlay.label({ text: 'Copper tracks', color: C.hot, anchor: v3(-0.5, YT, 0.03), at: [330, 1110], from: cue('tracks:copper') - 0.1, to: cue('press') - 0.1 });
    overlay.label({ text: 'Chip', color: C.go, anchor: v3(CHIP[0] + 0.2, 0.09, CHIP[1] + 0.15), at: [800, 420], from: cue('payoff:knows') - 0.1, to: T.twist - 0.12 });

    // ------------------------------------------------------------------ camera
    const O0 = { center: [0, 0.3, -0.15], width: 3.5, az: -22, el: 36 };
    const shots = [
      [0, O0],
      [cue('hook.end'), { center: [0, 0.3, -0.2], width: 3.3, az: -18, el: 34 }, 'linear'],
      [cue('part:one'), { center: [0, 0.45, 0.1], width: 3.9, az: -26, el: 24 }, 'inOut'],
      [cue('part:rubber'), { center: [0, 0.45, 0.1], width: 3.8, az: -30, el: 23 }, 'linear'],
      ...whipOut(T.problem, { center: [0, 0.45, 0.1], width: 3.75, az: -31, el: 23 }, 40),
      ...whipIn(T.problem, { center: [0, 0.3, 0], width: 2.4, az: -5, el: 8 }, -45),
      [cue('problem.end'), { center: [0, 0.28, 0], width: 2.25, az: 3, el: 8 }, 'linear'],
      [cue('pill:black'), { center: [0, 0.27, 0], width: 1.8, az: 6, el: 9 }, 'inOut'],
      [cue('carbon:mixed'), { center: [0, 0.27, 0.05], width: 1.3, az: 3, el: 8 }, 'inOut'],
      [cue('carbon.end'), { center: [0, 0.27, 0.05], width: 1.25, az: -4, el: 8 }, 'linear'],
      [cue('tracks:copper'), { center: [0, 0.14, 0.05], width: 1.9, az: -10, el: 28 }, 'inOut'],
      [cue('tracks.end'), { center: [0, 0.14, 0.05], width: 1.85, az: -4, el: 26 }, 'linear'],
      [cue('press:bump'), { center: [0, 0.3, 0], width: 2.2, az: -6, el: 10 }, 'inOut'],
      [cue('bridge:both'), { center: [0, 0.16, 0.05], width: 1.6, az: 4, el: 12 }, 'inOut'],
      [cue('payoff'), { center: [0, 0.17, 0.05], width: 1.7, az: 8, el: 12 }, 'linear'],
      ...whipOut(T.over2, { center: [0, 0.17, 0.05], width: 1.72, az: 9, el: 12 }, -40),
      ...whipIn(T.over2, { center: [0, 0.25, -0.95], width: 3.9, az: -20, el: 42 }, 45),
      [cue('payoff:pressed'), { center: [0, 0.25, -0.95], width: 3.8, az: -14, el: 42 }, 'linear'],
      ...whipOut(T.twist, { center: [0, 0.25, -0.95], width: 3.78, az: -13, el: 42 }, 40),
      ...whipIn(T.twist, { center: [0, 0.2, 0.05], width: 1.8, az: -6, el: 11 }, -45),
      [cue('twist:pill'), { center: [0, 0.2, 0.05], width: 1.65, az: 2, el: 11 }, 'linear'],
      ...whipOut(T.loop, { center: [0, 0.2, 0.05], width: 1.64, az: 3, el: 11 }, -40),
      ...whipIn(T.loop, { center: [0, 0.3, -0.2], width: 3.35, az: -16, el: 33 }, 45),
      [T.end, O0, 'inOut'],
    ];
    assertShotOrder(shots);
    const inOver = (t) => t < T.problem || (t >= T.over2 && t < T.twist) || t >= T.loop;

    // ------------------------------------------------------------------ the finger's press arrow
    const gapKeys = [
      [0, 0.45], [0.35, 0, 'outCubic'], [cue('hook:under'), 0], [cue('hook:under') + 0.3, 0.22, 'outCubic'], [cue('hook:button') - 0.05, 0, 'inQuad'],
      [cue('part') + 0.15, 0], [cue('part') + 0.6, 0.45, 'outCubic'],
      [cue("problem:can't") - 0.45, 0.45], [cue("problem:can't"), 0, 'outCubic'], [cue('pill') + 0.05, 0], [cue('pill:hides') + 0.2, 0.45, 'outCubic'],
      [cue('press') - 0.35, 0.45], [cue('press') + 0.1, 0, 'outCubic'], [cue('payoff:pressed') + 0.15, 0], [cue('payoff:pressed') + 0.5, 0.45, 'outCubic'],
      [cue('twist:often') - 0.4, 0.45], [cue('twist:often'), 0, 'outCubic'], [cue('twist.end') + 0.1, 0], [cue('loop:every') + 0.15, 0.45, 'outCubic'],
      [T.end - 0.8, 0.85], [T.end, 0.45, 'outCubic'],
    ];
    const pressAlphaAt = (t) => Math.max(
      1 - ramp(t, cue('part') + 0.3, cue('part') + 0.65),
      window01(t, cue("problem:can't") - 0.45, cue('pill:hides') + 0.25, 0.2, 0.3),
      window01(t, cue('press') - 0.35, cue('payoff:pressed') + 0.55, 0.2, 0.3),
      window01(t, cue('twist:often') - 0.4, cue('loop:every') + 0.25, 0.2, 0.3),
      ramp(t, T.end - 0.8, T.end - 0.2));

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.2), ACC = col(C.accent).multiplyScalar(2.1);

    function update(t) {
      const over = inOver(t);
      const d = dAt(t), lift = liftAt(t);
      setHero(d);
      rubberG.position.y = lift; caseG.position.y = 2.2 * lift;
      [casePlate, casePlateGhost, caseWall, caseWallGhost, caseBottom, sheetOver, otherPads, ...others].forEach((m) => (m.visible = over));
      sheetSide.visible = !over;
      pillG.position.set(0, pillY(d), 0);
      rubberG.updateMatrixWorld(true);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = lands.reduce((m, l) => m + shake(t, l.t, l.whatIf || l.dirty ? 0.025 : 0.01, 0.28), 0);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = -0.37;
      if (over) stage.aimKey([0, 0.1, -0.4], 4.2, [3.0, 7.5, 6]);
      else stage.aimKey([0, 0.25, 0], 2.0, [3.0, 7.5, 7]);

      // the glass move: case and the hero's front half solid at the ends, glass in between
      const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
      setOpacity(caseMat, solid); caseMat.depthWrite = false;
      casePlate.visible = casePlate.visible && solid > 0.004; caseWall.visible = caseWall.visible && solid > 0.004;
      setOpacity(heroFrontMat, solid); hero.front.visible = solid > 0.004;

      // the pill: gone in the "what if", back with a yellow ring
      const pa = pillAlphaAt(t);
      setOpacity(pillMat, pa); pill.visible = pa > 0.004;
      { const a = window01(t, cue('pill:tiny') - 0.1, cue('carbon') + 0.1, 0.2, 0.3);
        pillRing.position.set(0, pillY(d) - HPL / 2 + lift, 0);
        pillRingMat.opacity = a; pillRing.visible = a > 0.01;
        pillRingMat.color.copy(ACC).multiplyScalar(1 + 0.6 * pulse(t, cue('pill:black') + 0.15, 0.4)); }
      // carbon grains: yellow on "carbon", green on "carries"
      { const a = window01(t, cue('carbon:carbon') - 0.1, cue('tracks') + 0.1, 0.2, 0.35) * pa;
        grainMat.opacity = a; grains.visible = a > 0.01;
        const g = ramp(t, cue('carbon:carries') - 0.05, cue('carbon:carries') + 0.25);
        grainMat.color.copy(col(C.accent).multiplyScalar(1.6)).lerp(col(C.go).multiplyScalar(1.8), g);
        flowPill.position.y = pillY(d) - pillY(0) + lift;
        flowPill.update(t, { speed: 0.55, amount: window01(t, cue('carbon:carries'), cue('tracks') + 0.05, 0.4, 0.25) }); }
      // worn / dirty layer (twist)
      { const a = dirtAt(t);
        pillMat.color.copy(col('#16181d')).lerp(col('#6e6457'), 0.75 * a);
        setOpacity(dirtMat, a); dirt.visible = a > 0.004; dirtSpots.forEach((m) => (m.visible = a > 0.004)); }

      // glows on the parts
      const ripple = (i) => { const [x, z] = KEYS[i]; return pulse(t, cue('part:every') + 0.12 + 0.11 * Math.hypot(x, z) / PITCH, 0.45); };
      const sheetGlow = 0.35 * window01(t, cue('part:sheet') - 0.1, T.problem - 0.05, 0.2, 0.3);
      sheetMat.emissiveIntensity = sheetGlow;
      otherMats.forEach((m, i) => (m.emissiveIntensity = 0.45 * ripple(i) + sheetGlow));
      const heroGlow = 0.06 + 0.7 * pulse(t, cue('part:every') + 0.12, 0.45) + 0.8 * pulse(t, cue('part:bump') + 0.15, 0.5) + sheetGlow
        + 0.5 * window01(t, cue('press:squashes') - 0.05, cue('bridge:lands') + 0.2, 0.2, 0.3);
      heroMat.emissiveIntensity = heroGlow; heroFrontMat.emissiveIntensity = heroGlow;
      copperMat.emissiveIntensity = 0.55 * pulse(t, cue('tracks:copper') + 0.1, 0.5) + 0.55 * pulse(t, cue('tracks:tracks') + 0.1, 0.5)
        + 0.25 * window01(t, cue('tracks:copper'), cue('press') - 0.05, 0.2, 0.3);

      // the press arrow
      { const a = pressAlphaAt(t), gap = kf(t, gapKeys);
        const top = PB_REST - d + HP + lift;
        press.setFromTo([0, top + gap + 0.55, 0], [0, top + gap + 0.01, 0], 1);
        pressMat.opacity = a; press.visible = a > 0.01; }

      // current through the pill (closed contact) and current stopped at the gap (blocked)
      { const cur = currentAt(t);
        flowAll.update(t, { speed: 0.16, amount: cur });
        const bl = blockedAt(t);
        const ba = !bl ? 0 : bl.whatIf ? window01(t, bl.t - 0.05, cue('pill:hides') + 0.1, 0.1, 0.4) : window01(t, bl.t - 0.05, T.loop, 0.1, 0.25);
        flowA.update(t, { speed: 0.2, amount: ba });
        blockRing.position.set(0, YT + 0.04, RPL + 0.06); blockCore.position.copy(blockRing.position);
        const ra = bl ? window01(t, bl.t + 0.05, bl.t + 2.4, 0.08, 0.3) * (bl.whatIf ? 1 - ramp(t, cue('pill') + 0.05, cue('pill') + 0.35) : 1 - ramp(t, T.loop - 0.25, T.loop)) : 0;
        blockMat.opacity = ra; blockCoreMat.opacity = ra; blockRing.visible = blockCore.visible = ra > 0.01;
        if (bl) blockMat.color.copy(col(C.stop).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, bl.t + 0.15, 0.4) + 0.5 * pulse(t, cue('twist:worn') + 0.1, 0.4) + 0.5 * pulse(t, cue('twist:dirty') + 0.1, 0.4)))); }

      // the gap (tracks line)
      { const a = window01(t, cue('tracks:gap') - 0.1, cue('press') + 0.1, 0.15, 0.3);
        gapMat.opacity = a; gapBar.visible = a > 0.01;
        gapMat.color.copy(ACC).multiplyScalar(1 + 0.6 * pulse(t, cue('tracks:gap') + 0.15, 0.4)); }

      // the bridge: contact dots on "both", the plank across the gap on "plank"
      { const da = window01(t, cue('bridge:both') - 0.1, cue('payoff') + 0.2, 0.15, 0.3);
        dotMat.opacity = da; dots.forEach((m) => { m.visible = da > 0.01; m.scale.setScalar(1 + 0.5 * pulse(t, cue('bridge:both') + 0.12, 0.35)); });
        const u = ramp(t, cue('bridge:plank') - 0.1, cue('bridge:across') + 0.1, 'inOut');
        const pa2 = window01(t, cue('bridge:plank') - 0.15, cue('payoff') + 0.4, 0.1, 0.3);
        placeBar(plank, [-0.16, YT + 0.012, RPL + 0.03], [lerp(-0.16, 0.16, Math.max(0.02, u)), YT + 0.012, RPL + 0.03]);
        plankMat.opacity = pa2; plank.visible = pa2 > 0.01;
        plankMat.color.copy(GREEN).multiplyScalar(1 + 0.4 * pulse(t, cue('bridge:stream') + 0.2, 0.4)); }

      // the chip knows
      { const a = window01(t, cue('payoff:knows') - 0.1, T.twist, 0.15, 0.1);
        chipRingMat.opacity = a; chipRing.visible = a > 0.01;
        chipRingMat.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, cue('payoff:knows') + 0.15, 0.4)); }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    lands.forEach((l) => {
      if (l.whatIf) { S(l.t, 'thunk', -7); S(l.t + 0.06, 'buzz', -12, { dur: 0.3 }); }
      else if (l.dirty) { S(l.t, 'click', -7, { pitch: 0.85 }); S(cue('twist:means') + 0.35, 'buzz', -12, { dur: 0.3 }); }
      else { S(l.t, 'click', -6, { pitch: 0.95 }); S(l.t + 0.012, 'tick', -14, { pitch: 1.15 }); }
    });
    KEYS.forEach(([x, z], i) => { if (i % 2 === 0) S(cue('part:every') + 0.12 + 0.11 * Math.hypot(x, z) / PITCH, 'tick', -17, { pitch: 1.0 + 0.05 * i }); });
    S(cue('part:bump') + 0.1, 'pop', -13);
    S(cue('part:one') - 0.1, 'slide', -16, { dur: 0.5 });
    S(cue('part:rubber') - 0.1, 'pop', -12);
    S(T.problem + 0.6, 'slide', -18, { dur: 0.35 });
    cutWhoosh(T.problem);
    S(cue('pill:black') - 0.1, 'pop', -12);
    S(cue('pill:black') + 0.2, 'tick', -13, { pitch: 1.3 });
    S(cue('carbon:carbon') + 0.05, 'tick', -14, { pitch: 1.4 });
    S(cue('carbon:carries') + 0.3, 'ding', -14, { pitch: 1.19 });
    S(cue('tracks:copper') - 0.1, 'pop', -12);
    S(cue('tracks:copper') + 0.12, 'tick', -14, { pitch: 1.0 });
    S(cue('tracks:tracks') + 0.12, 'tick', -14, { pitch: 1.2 });
    S(cue('tracks:gap') + 0.15, 'tick', -13, { pitch: 1.4 });
    S(cue('press') + 0.15, 'slide', -17, { dur: cue('press:down') + 0.3 - cue('press') - 0.15 });
    S(cue('bridge:both') + 0.12, 'tick', -13, { pitch: 1.25 });
    S(cue('bridge:plank') + 0.1, 'slide', -19, { dur: 0.35 });
    S(cue('bridge:stream') + 0.3, 'tick', -13, { pitch: 1.4 });
    S(cue('payoff:crosses') + 0.45, 'ding', -11, { pitch: 1.0 });
    cutWhoosh(T.over2);
    S(cue('payoff:knows') - 0.1, 'pop', -12);
    S(cue('payoff:knows') + 0.3, 'ding', -13, { pitch: 1.33 });
    cutWhoosh(T.twist);
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
