// Episode 016 — the zipper: the teeth hold themselves; the slider only bends the rows.
// Two sets, joined by whip-pans:
//   A (the slider, at the origin): the two rows of teeth (blue left, orange right) run through a Y-shaped slider. In
//     the slider's frame the rows follow fixed curves: straight and meshed below the slider, bent in a smooth fan
//     inside it, straight again (at an angle) above it. The teeth flow along those curves (down when zipping, up
//     when unzipping). Each tooth is rigid and set square to its tape edge, so where the tape edge bends, the gaps
//     between the heads open (like fanning a deck of cards) and a tooth from the other row fits in; where the edge is
//     straight the gaps are exactly one tooth wide and every bump sits trapped in the dip of the tooth above it.
//     The bend was checked numerically: no tooth overlaps another at any flow position.
//   B (a straight piece of zipper, at x = BX): the rows apart (bump and dip), pushed together straight (they jam on
//     the bumps), and meshed (a tug on the sides moves nothing).
// Everything is a pure function of time; narration cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01 } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), bend: cue('bend'), enter: cue('enter'), lock: cue('lock'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tTeeth = cue('part:teeth'), tEach = cue('part:each'), tBump = cue('part:bump'), tDip = cue('part:dip');
    const tStraight = cue('problem:straight'), tGaps = cue('problem:gaps'), tTight = cue('problem:tight'), tLet = cue('problem:let');
    const tSlider = cue('bend:slider'), tBends = cue('bend:bends'), tFanning = cue('bend:fanning'), tCards = cue('bend:cards');
    const tOpen = cue('enter:open'), tSlips = cue('enter:slips'), tOther = cue('enter:other');
    const tComing = cue('lock:coming'), tShrink = cue('lock:shrink'), tTrapped = cue('lock:trapped'), tDipL = cue('lock:dip');
    const tTug = cue('payoff:tug'), tSides = cue('payoff:sides'), tNothing = cue('payoff:nothing'), tGives = cue('payoff:gives');
    const tWedge = cue('twist:wedge'), tBendsT = cue('twist:bends'), tPop = cue('twist:pop'), tApart = cue('twist:apart');

    // ------------------------------------------------------------------ dimensions (x across, y along the zipper, z toward the viewer)
    const p = 0.30, h = 0.15;                 // pitch along one row; tooth thickness (= the gap in a straight row)
    const XE = 0.42;                          // tape edge, distance from the centre line when meshed
    const BXL = 0.42, TIP = 0.62, GRIP = -0.12; // along the tooth from its tape edge: bump/dip, tip, back of the grip
    const BUMP = 0.045, BW = 0.065;           // bump height and half-width (the dip is the same shape, a hair larger)
    const TZ = 0.11, BEV = 0.012;             // tooth depth and bevel
    const TH = 34 * DEG, LB = 1.0;            // the bend inside the slider: final angle, length over which it bends
    const SMIN = -4.5, NT = 30, SPAN = NT * p; // the pool of teeth per row in set A, wrapped over SPAN
    const BX = 14;                            // set B sits here
    const JAM = 0.30;                         // straight rows pushed together jam at this separation (computed: bumps hit)

    // ------------------------------------------------------------------ the bend (left row's tape edge; the right row is its mirror)
    const ss = (u) => { const v = clamp(u); return v * v * (3 - 2 * v); };
    const DS = 0.005, ctab = [[0, 0, 0]];
    { let X = 0, Y = 0; for (let i = 1; i * DS <= 6; i++) { const ph = TH * ss((i - 0.5) * DS / LB); X += Math.sin(ph) * DS; Y += Math.cos(ph) * DS; ctab.push([X, Y, TH * ss(i * DS / LB)]); } }
    const curve = (sig) => {
      if (sig <= 0) return [-XE, sig, 0];
      const f = sig / DS, i = Math.min(Math.floor(f), ctab.length - 2), u = f - i, a = ctab[i], b = ctab[i + 1];
      return [-XE - lerp(a[0], b[0], u), lerp(a[1], b[1], u), lerp(a[2], b[2], u)];
    };
    // pose of a point given in tooth-local coordinates (lx toward the centre, ly along the row), side -1 left / +1 right
    const poseAt = (sig, side, lx, ly) => {
      const [x0, y0, ph0] = curve(sig);
      const x = side < 0 ? x0 : -x0, ph = side < 0 ? ph0 : -ph0, c = Math.cos(ph), s = Math.sin(ph), l = lx * -side;
      return [x + l * c - ly * s, y0 + l * s + ly * c, ph];
    };

    // ------------------------------------------------------------------ the flow (how far the teeth have moved through the slider)
    const SPEED = [ // [from, to, speed]: plateaus, eased between
      [0, T.part, 0.9], [T.bend, T.enter, 0.34], [T.enter, T.lock, 0.24], [T.lock, T.payoff, 0.42],
      [tWedge - 0.2, T.loop, -0.75], [T.loop + 0.45, T.end + 1, 0.9],
    ];
    const speed = (t) => {
      let v = 0;
      for (const [a, b, s] of SPEED) v += s * Math.min(ramp(t, a - 0.25, a + 0.25, 'inOut'), 1 - ramp(t, b - 0.25, b + 0.25, 'inOut'));
      if (t < 0.25) v = 0.9; // the video opens mid-zip
      return v;
    };
    const DT = 1 / 600, NF = Math.ceil((T.end + 0.1) / DT) + 2, Ftab = new Float64Array(NF);
    for (let i = 1; i < NF; i++) Ftab[i] = Ftab[i - 1] + speed((i - 0.5) * DT) * DT;
    const Fraw = (t) => { const f = clamp(t, 0, (NF - 2) * DT) / DT, i = Math.floor(f); return lerp(Ftab[i], Ftab[i + 1], f - i); };
    const resid = (() => { let r = Fraw(T.end) % p; if (r > p / 2) r -= p; if (r < -p / 2) r += p; return r; })();
    const F = (t) => Fraw(t) - resid * ramp(t, T.loop + 0.5, T.end, 'linear'); // ends a whole number of teeth on: the loop closes
    const wrap = (s) => SMIN + ((((s - SMIN) % SPAN) + SPAN) % SPAN);
    const sigL = (i, t) => wrap(i * p - F(t));
    const sigR = (i, t) => wrap(i * p + p / 2 - F(t));

    // ------------------------------------------------------------------ materials
    const M = {
      left: mat.signal(C.cold, 0.06), right: mat.signal(C.hot, 0.06),
      tape: mat.plastic('#454c5b', 0.8, { side: THREE.DoubleSide }),
      back: mat.darkSteel(), skin: mat.steel({ transparent: true }), ghost: mat.ghost(C.ghost, 0.035, 0.5),
      wedge: mat.darkSteel(),
    };
    M.wedge.emissive = col(C.accent); M.wedge.emissiveIntensity = 0;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const glowMat = (c = C.accent) => { const m = mat.glow(); m.color.copy(col(c)).multiplyScalar(2); m.opacity = 0; return m; };

    stage.floor.position.y = -5.2;

    // ------------------------------------------------------------------ tooth geometry (left tooth; the right one is its mirror)
    const outlineL = (() => {
      const pts = [[GRIP, -h / 2]];
      for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; pts.push([BXL - (BW + 0.004) * Math.cos(a), -h / 2 + (BUMP + 0.004) * Math.sin(a)]); }
      pts.push([TIP - 0.06, -h / 2]);
      for (let k = 1; k <= 7; k++) { const a = -Math.PI / 2 + Math.PI * k / 8; pts.push([TIP - 0.075 + 0.06 * Math.cos(a), 0.075 * Math.sin(a)]); }
      pts.push([TIP - 0.06, h / 2]);
      for (let k = 0; k <= 8; k++) { const a = Math.PI * k / 8; pts.push([BXL + BW * Math.cos(a), h / 2 + BUMP * Math.sin(a)]); }
      pts.push([GRIP, h / 2]);
      return pts;
    })();
    const shapeOf = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const toothGeo = (side) => {
      const pts = side < 0 ? outlineL : outlineL.map(([x, y]) => [-x, y]).reverse();
      const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: TZ, bevelEnabled: true, bevelThickness: BEV, bevelSize: 0.009, bevelOffset: -0.009, bevelSegments: 2, curveSegments: 8 });
      g.translate(0, 0, -TZ / 2);
      return P.smoothExtrusion(g);
    };
    const GEO = { L: toothGeo(-1), R: toothGeo(1) };
    // the glow over a bump (and over a dip), flat, in front of the tooth
    const capGeo = (side, top) => {
      const pts = [];
      for (let k = 0; k <= 12; k++) { const a = Math.PI * k / 12; pts.push([(BXL + (BW + 0.01) * Math.cos(a)) * -side, (top ? h / 2 - 0.012 : -h / 2 - 0.012) + (BUMP + 0.022) * Math.sin(a)]); }
      return new THREE.ShapeGeometry(shapeOf(side < 0 ? pts.reverse() : pts));
    };
    const makeTooth = (side, parent, { featured = false, dip = false } = {}) => {
      const g = new THREE.Group(); parent.add(g);
      const m = featured ? mat.signal(side < 0 ? C.cold : C.hot, 0.06) : (side < 0 ? M.left : M.right);
      g.add(P.mesh(side < 0 ? GEO.L : GEO.R, m));
      const bump = new THREE.Mesh(capGeo(side, true), glowMat()); bump.position.z = TZ / 2 + BEV + 0.01; bump.renderOrder = 11; g.add(bump);
      g.userData = { mat: m, bump };
      if (dip) { const d = new THREE.Mesh(capGeo(side, false), glowMat()); d.position.z = TZ / 2 + BEV + 0.01; d.renderOrder = 11; g.add(d); g.userData.dip = d; }
      return g;
    };

    // ------------------------------------------------------------------ tapes
    const ribbon = (pts) => { // pts: [[ax, ay, bx, by], ...] inner and outer edge
      const pos = [], idx = [];
      pts.forEach(([ax, ay, bx, by], i) => { pos.push(ax, ay, 0, bx, by, 0); if (i) { const k = 2 * i; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); } });
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      return P.mesh(g, M.tape, { cast: false });
    };
    const TAPE_IN = -0.05, TAPE_OUT = -0.95;

    // ================================================================== SET A: the slider
    const setA = new THREE.Group(); scene.add(setA);
    for (const side of [-1, 1]) {
      const pts = [];
      for (let s = SMIN - 0.3; s <= -SMIN + 0.3; s += 0.04) {
        const a = poseAt(s, side, TAPE_IN, 0), b = poseAt(s, side, TAPE_OUT, 0); pts.push([a[0], a[1], b[0], b[1]]);
      }
      setA.add(ribbon(pts));
    }
    const teethA = { L: [], R: [] };
    const SIG_FEAT = 0.42;                    // the tooth that is followed as it slips in
    const kFeat = (() => { const k = Math.round((SIG_FEAT + Fraw(tSlips) - p / 2) / p); return ((k % NT) + NT) % NT; })();
    for (let i = 0; i < NT; i++) { teethA.L.push(makeTooth(-1, setA)); teethA.R.push(makeTooth(1, setA, { featured: i === kFeat })); }

    // the slider body: two plates that follow the rows, joined by the wedge
    const PL = { s0: -0.42, s1: 1.86, out: 0.2, zf: 0.105, zb: -0.105, th: 0.035 };
    const plateOutline = (() => {
      const left = [];
      for (let s = PL.s0; s <= PL.s1 + 1e-6; s += 0.05) { const q = poseAt(s, -1, GRIP - PL.out + 0.12, 0); left.push([q[0], q[1]]); }
      const yTop = left[left.length - 1][1];
      left[left.length - 1][1] = yTop;
      const right = left.map(([x, y]) => [-x, y]).reverse();
      const yb = left[0][1];
      return [[left[0][0] + 0.06, yb - 0.04], [-left[0][0] - 0.06, yb - 0.04], ...right, ...left];
    })();
    const plateGeo = (() => { const g = new THREE.ExtrudeGeometry(shapeOf(plateOutline), { depth: PL.th, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.03, bevelSegments: 3, curveSegments: 8 }); return P.smoothExtrusion(g); })();
    const backPlate = P.mesh(plateGeo, M.back); backPlate.position.z = PL.zb - PL.th; setA.add(backPlate);
    const frontSkin = P.mesh(plateGeo, M.skin); frontSkin.position.z = PL.zf; frontSkin.castShadow = false; setA.add(frontSkin);
    const frontGhost = noShadow(P.mesh(plateGeo, M.ghost)); frontGhost.position.z = PL.zf; setA.add(frontGhost);
    const yTopPlate = plateOutline[plateOutline.length - 1][1];
    // the wedge (the post between the plates, where the rows part)
    const WED = { y0: 1.15, y1: yTopPlate - 0.02, w: 0.31 };
    const wedgeGeo = (() => {
      const pts = [[0, WED.y0], [WED.w, WED.y1], [-WED.w, WED.y1]];
      const g = new THREE.ExtrudeGeometry(shapeOf(pts), { depth: PL.zf - PL.zb - 0.02, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.025, bevelOffset: -0.025, bevelSegments: 2 });
      g.translate(0, 0, PL.zb + 0.01); return g;
    })();
    const wedge = P.mesh(wedgeGeo, M.wedge); setA.add(wedge);
    const wedgeGlow = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf([[0, WED.y0 - 0.03], [WED.w + 0.04, WED.y1 + 0.02], [-WED.w - 0.04, WED.y1 + 0.02]])), glowMat(C.accent));
    wedgeGlow.position.z = PL.zf + PL.th + 0.03; wedgeGlow.renderOrder = 9; setA.add(wedgeGlow);
    // the pull: a bridge on the front plate and the tab hanging from it
    const pull = new THREE.Group(); setA.add(pull);
    const bridgeG = P.box(0.26, 0.62, 0.08, M.skin, 0.03), bridgeGh = noShadow(P.box(0.26, 0.62, 0.08, M.ghost, 0.03));
    for (const b of [bridgeG, bridgeGh]) { b.position.set(0, 0.62, PL.zf + PL.th + 0.05); pull.add(b); }
    const tabOutline = P.roundRect(-0.21, -1.35, 0.21, 0.42, 0.12);
    const tabHole = P.roundRect(-0.09, -1.12, 0.09, -0.62, 0.07).reverse();
    const tabGeo = (() => { const s = shapeOf(tabOutline); s.holes.push(new THREE.Path(tabHole.map(([x, y]) => new THREE.Vector2(x, y)))); const g = new THREE.ExtrudeGeometry(s, { depth: 0.04, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.015, bevelSegments: 2 }); return P.smoothExtrusion(g); })();
    const tab = P.mesh(tabGeo, M.skin); const tabGh = noShadow(P.mesh(tabGeo, M.ghost));
    for (const o of [tab, tabGh]) { o.position.set(0, 0.42, PL.zf + PL.th + 0.11); o.rotation.x = -8 * DEG; pull.add(o); }
    tab.castShadow = false;

    // the bend, lit up: a glowing line along each row's tape edge through the slider
    const bendLines = [-1, 1].map((side) => {
      const pts = []; for (let s = -0.25; s <= 1.45; s += 0.05) { const q = poseAt(s, side, GRIP - 0.07, 0); pts.push(V3(q[0], q[1], 0.08)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.018, 8, false), glowMat(C.accent)); m.renderOrder = 10; setA.add(m); return m;
    });
    // the gaps, lit up green where they open (one marker above each tooth of each row)
    const gapGeo = new THREE.BoxGeometry(0.03, 1, 0.01);
    const gapMarks = { L: [], R: [] };
    for (let i = 0; i < NT; i++) for (const k of ['L', 'R']) { const m = new THREE.Mesh(gapGeo, glowMat(C.go)); m.renderOrder = 12; setA.add(m); gapMarks[k].push(m); }

    // ================================================================== SET B: a straight piece of zipper
    const setB = new THREE.Group(); setB.position.x = BX; scene.add(setB);
    const rowBL = new THREE.Group(), rowBR = new THREE.Group(); setB.add(rowBL, rowBR);
    const JB = [-7, 7];
    const teethB = { L: [], R: [] };
    for (let j = JB[0]; j <= JB[1]; j++) {
      const tl = makeTooth(-1, rowBL, { dip: j === 0 }); tl.position.set(-XE, j * p, 0); teethB.L.push(tl);
      const tr = makeTooth(1, rowBR); tr.position.set(XE, j * p + p / 2, 0); teethB.R.push(tr);
    }
    rowBL.add(ribbon([[-XE + TAPE_IN, JB[0] * p - 0.5, -XE + TAPE_OUT, JB[0] * p - 0.5], [-XE + TAPE_IN, JB[1] * p + 0.5, -XE + TAPE_OUT, JB[1] * p + 0.5]]));
    rowBR.add(ribbon([[XE - TAPE_OUT, JB[0] * p - 0.5, XE - TAPE_IN, JB[0] * p - 0.5], [XE - TAPE_OUT, JB[1] * p + 0.5, XE - TAPE_IN, JB[1] * p + 0.5]]));
    const featB = teethB.L[-JB[0]];          // the left tooth at y = 0 (bump and dip lit up)
    // the jam: red rings with white cores where bumps hit tips (computed contact points at separation JAM)
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 48);
    const jamRings = [];
    for (const j of [-1, 0, 1]) for (const sd of [-1, 1]) {
      const y = sd < 0 ? j * p + h / 2 + 0.03 : j * p + p / 2 + h / 2 + 0.03;
      const r = new THREE.Mesh(ringGeo(0.075, 0.013), glowMat(C.stop)), c = new THREE.Mesh(ringGeo(0.075, 0.005), glowMat('#ffffff'));
      r.renderOrder = 13; c.renderOrder = 14; r.position.set(sd * 0.075, y, 0.1); c.position.copy(r.position); setB.add(r, c); jamRings.push([r, c]);
    }
    // the tug arrows (on the tapes, pulling outward)
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; m.opacity = 0; return m; };
    const mTug = arrowMat(C.accent);
    const tugArrows = [-1, 1].map(() => { const a = P.arrow(mTug, { shaft: 0.03, head: 0.085, headLength: 0.18 }); a.traverse((o) => { o.renderOrder = 12; }); setB.add(a); return a; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['SO WHAT'], [['HOLDS', 'accent'], ' IT?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 110, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 110 });
    const wp = (o, x = 0, y = 0, z = 0) => () => o.localToWorld(V3(x, y, z));
    overlay.label({ text: 'Teeth', color: C.accent, anchor: wp(teethB.L[-JB[0] + 2], 0.3, 0, TZ / 2), at: [190, 520], from: tTeeth - 0.05, to: tEach - 0.08 });
    overlay.label({ text: 'Bump', color: C.accent, anchor: wp(featB, BXL, h / 2 + BUMP * 0.6, TZ / 2), at: [210, 560], from: tBump - 0.05, to: T.problem - 0.1 });
    overlay.label({ text: 'Dip', color: C.accent, anchor: wp(featB, BXL, -h / 2 + BUMP * 0.4, TZ / 2), at: [210, 1080], from: tDip - 0.05, to: T.problem - 0.1 });
    overlay.label({ text: 'Slider', color: C.accent, anchor: wp(setA, 0.62, 0.15, PL.zf + PL.th), at: [820, 1060], from: tSlider - 0.05, to: T.enter - 0.1 });
    overlay.label({ text: 'Wedge', color: C.accent, anchor: wp(setA, 0.12, 1.5, PL.zf + PL.th), at: [820, 430], from: tWedge - 0.05, to: T.loop - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_HOOK = { center: [0, 0.35, 0], width: 3.5, az: -18, el: 12 };
    const B_PART = { center: [BX, 0.05, 0], width: 2.7, az: -12, el: 10 };
    const B_PROB = { center: [BX, 0.05, 0], width: 2.2, az: 8, el: 12 };
    const A_BEND = { center: [0, 0.75, 0], width: 3.3, az: 14, el: 10 };
    const A_ENTER = { center: [-0.1, 0.65, 0], width: 2.05, az: -6, el: 6 };
    const A_LOCK = { center: [0, -0.85, 0], width: 2.4, az: -14, el: 10 };
    const B_PAY = { center: [BX, 0.0, 0], width: 3.0, az: 10, el: 14 };
    const A_TW = { center: [0, 0.95, 0], width: 3.0, az: 16, el: 10 };
    const shots = [
      [0, A_HOOK],
      [T.part - 0.2, { ...A_HOOK, az: -14, width: 3.3 }, 'linear'],
      ...whipOut(T.part, { ...A_HOOK, az: -14, width: 3.3 }, 40),
      ...whipIn(T.part, B_PART, -45),
      [tEach, { ...B_PART, az: -8, width: 2.5 }, 'inOut'],
      [T.problem - 0.1, { ...B_PART, az: -4, width: 2.35, center: [BX, 0.0, 0] }, 'inOut'],
      [tTight, { ...B_PROB, az: 4 }, 'inOut'],
      [T.bend - 0.2, { ...B_PROB, az: 8, width: 2.1 }, 'linear'],
      ...whipOut(T.bend, { ...B_PROB, az: 8, width: 2.1 }, -40),
      ...whipIn(T.bend, A_BEND, 45),
      [tFanning, { ...A_BEND, az: 8, width: 2.9 }, 'inOut'],
      [T.enter, { ...A_BEND, az: 4, width: 2.6, center: [0, 0.7, 0] }, 'inOut'],
      [tSlips, A_ENTER, 'inOut'],
      [T.lock - 0.05, { ...A_ENTER, az: -10, width: 2.15, center: [0.05, 0.55, 0] }, 'inOut'],
      [tShrink + 0.2, { ...A_LOCK, az: -10, center: [0, -0.4, 0], width: 2.5 }, 'inOut'],
      [T.payoff - 0.2, { ...A_LOCK, az: -16 }, 'inOut'],
      ...whipOut(T.payoff, { ...A_LOCK, az: -16 }, 40),
      ...whipIn(T.payoff, B_PAY, -45),
      [T.twist - 0.2, { ...B_PAY, az: 6, width: 2.8 }, 'linear'],
      ...whipOut(T.twist, { ...B_PAY, az: 6, width: 2.8 }, -40),
      ...whipIn(T.twist, A_TW, 45),
      [tBendsT, { ...A_TW, az: 10, width: 2.7, center: [0, 0.8, 0] }, 'inOut'],
      [T.loop - 0.1, { ...A_TW, az: 4, width: 2.9, center: [0, 0.7, 0] }, 'inOut'],
      [T.end, A_HOOK, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ set B separation (centre to centre, beyond meshed)
    const bounce = (t, t0) => { const u = t - t0; return u < 0 ? 0 : 0.05 * Math.sin(Math.PI * Math.min(1, u / 0.22)) * Math.exp(-3 * u); };
    const tJam = tTight - 0.08;
    const sepB = (t) => {
      if (t < T.problem) return 1.0;
      if (t < T.bend) return lerp(1.0, JAM, ramp(t, tStraight - 0.05, tJam, 'inCubic')) + bounce(t, tJam);
      return 0; // meshed (payoff)
    };

    // ------------------------------------------------------------------ per-frame
    const YEL = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.1), RED = col(C.stop).multiplyScalar(2.3);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const placeTooth = (g, sig, side) => { const [x, y, ph] = poseAt(sig, side, 0, 0); g.position.set(x, y, 0); g.rotation.z = ph; };

    function update(t) {
      const inA = !(t >= T.part && t < T.bend) && !(t >= T.payoff && t < T.twist);
      setA.visible = inA; setB.visible = !inA;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tJam, 0.03, 0.36) + shake(t, tSides + 0.05, 0.02, 0.3);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.4, sh.width * 0.9), [2.6, 6.0, 8.0]);

      if (inA) {
        // the glass move: the slider's front nearly solid at frame 0, glass by 0.6 s, solid again for the loop
        const skinA = t < 2 ? 0.92 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.92 * ramp(t, T.loop + 0.75, T.end, 'inOut');
        setOpacity(M.skin, skinA); M.skin.depthWrite = false;
        frontSkin.visible = tab.visible = bridgeG.visible = skinA > 0.01;

        // the teeth flow along the rows
        const lockA = window01(t, tTrapped - 0.25, T.payoff - 0.05, 0.2, 0.15);
        const gapA = Math.max(window01(t, tOpen - 0.3, T.lock + 0.4, 0.2, 0.4), window01(t, tPop - 0.4, T.loop + 0.2, 0.2, 0.3));
        for (const [key, side, sigOf] of [['L', -1, sigL], ['R', 1, sigR]]) {
          for (let i = 0; i < NT; i++) {
            const s = sigOf(i, t), g = teethA[key][i];
            placeTooth(g, s, side);
            show(g.userData.bump, 0.9 * lockA * (1 - ramp(s, -0.55, -0.3, 'linear')));
            g.userData.bump.material.color.copy(YEL);
            // the gap above this tooth (between it and the next one in its row), at the bump
            const a = poseAt(s, side, BXL, h / 2), b = poseAt(s + p, side, BXL, -h / 2);
            const len = Math.hypot(b[0] - a[0], b[1] - a[1]), open = len - (p - h);   // wider than the one-tooth slot of a straight row
            const m = gapMarks[key][i];
            const ga = gapA * clamp((open - 0.02) / 0.05) * (s > SMIN + 0.2 && s < -SMIN - 0.6 ? 1 : 0);
            show(m, 0.95 * ga);
            if (ga > 0.01) { m.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, 0.09); m.scale.set(1, Math.max(0.001, len - 0.01), 1); m.rotation.z = Math.atan2(-(b[0] - a[0]), b[1] - a[1]); m.material.color.copy(GREEN); }
          }
        }
        // the followed tooth (slips in)
        const fm = teethA.R[kFeat].userData.mat;
        fm.emissiveIntensity = 0.06 + 0.75 * window01(t, tSlips - 0.45, tOther + 0.3, 0.2, 0.35);

        // the bend lines and the wedge
        const bl = Math.max(window01(t, tBends - 0.1, T.enter + 0.2, 0.15, 0.3), window01(t, tBendsT - 0.1, tPop + 0.2, 0.15, 0.3));
        for (const m of bendLines) { show(m, 0.9 * bl); m.material.color.copy(YEL).multiplyScalar(1 + 0.4 * pulse(t, tBends + 0.15, 0.4) + 0.4 * pulse(t, tBendsT + 0.15, 0.4)); }
        const wg = window01(t, tWedge - 0.1, T.loop - 0.1, 0.15, 0.3);
        M.wedge.emissiveIntensity = 0.6 * wg + 0.5 * pulse(t, tWedge + 0.15, 0.45);
        show(wedgeGlow, 0.32 * wg); wedgeGlow.material.color.copy(YEL);
      } else {
        // set B
        const sep = sepB(t);
        rowBL.position.x = -sep / 2; rowBR.position.x = sep / 2;
        // bump and dip of the featured tooth (part)
        const bA = t < T.problem + 0.2 ? window01(t, tBump - 0.1, T.problem + 0.1, 0.15, 0.25) : 0;
        const dA = t < T.problem + 0.2 ? window01(t, tDip - 0.1, T.problem + 0.1, 0.15, 0.25) : 0;
        // every bump in the meshed piece (payoff): yellow when tugged, green when it holds
        const pA = t >= T.payoff ? window01(t, tTug - 0.1, T.twist - 0.05, 0.15, 0.15) : 0;
        const pc = t >= tNothing - 0.05 ? GREEN : YEL;
        for (const g of [...teethB.L, ...teethB.R]) {
          const a = g === featB ? Math.max(bA, pA) : pA;
          show(g.userData.bump, 0.9 * a); g.userData.bump.material.color.copy(g === featB && t < T.problem + 0.2 ? YEL : pc).multiplyScalar(1 + 0.4 * pulse(t, tBump + 0.1, 0.4) + 0.5 * pulse(t, tGives + 0.05, 0.4));
        }
        show(featB.userData.dip, 0.9 * dA); featB.userData.dip.material.color.copy(YEL).multiplyScalar(1 + 0.4 * pulse(t, tDip + 0.1, 0.4));
        // the teeth glow a little when named
        M.left.emissiveIntensity = 0.06 + 0.5 * pulse(t, tTeeth + 0.1, 0.5);
        M.right.emissiveIntensity = 0.06 + 0.5 * pulse(t, tTeeth + 0.1, 0.5);
        // the jam
        const jA = t >= T.problem && t < T.bend ? window01(t, tJam, T.bend - 0.05, 0.1, 0.15) : 0;
        for (const [r, c] of jamRings) { show(r, 0.9 * jA); show(c, 0.85 * jA); r.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tJam + 0.05, 0.4)); c.material.color.set('#ffffff').multiplyScalar(1.6); }
        // the tug
        const ta = t >= T.payoff ? window01(t, tTug - 0.2, T.twist - 0.05, 0.15, 0.15) : 0;
        mTug.opacity = 0.95 * ta; mTug.color.copy(t >= tNothing - 0.05 ? GREEN : YEL);
        const g = ramp(t, tTug - 0.2, tSides + 0.1, 'outCubic');
        for (const [i, sd] of [-1, 1].entries()) {
          if (ta < 0.01) { tugArrows[i].visible = false; continue; }
          tugArrows[i].setFromTo(V3(sd * 0.75, 0, 0.12), V3(sd * 1.45, 0, 0.12), g);
        }
      }
      if (inA) { M.left.emissiveIntensity = 0.06; M.right.emissiveIntensity = 0.06; }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    const visibleA = (t) => !(t >= T.part - 0.1 && t < T.bend + 0.1) && !(t >= T.payoff - 0.1 && t < T.twist + 0.1);
    // a tick each time a tooth meshes (or parts) at the slider: found by scanning the same flow function
    { let prev = Math.floor(F(0) / (p / 2)), n = 0;
      for (let t = 1 / 240; t < T.end - 0.05; t += 1 / 240) {
        const c = Math.floor(F(t) / (p / 2));
        if (c !== prev && visibleA(t)) { SND(t, 'tick', Math.abs(speed(t)) > 0.6 ? -23 : -19, { pitch: n % 2 ? 1.15 : 1.0 }); n++; }
        prev = c;
      } }
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'slide', -17, { dur: T.part - 0.3 });
    cutWhoosh(T.part);
    SND(tTeeth + 0.05, 'pop', -12);
    SND(tBump + 0.05, 'pop', -12, { pitch: 1.15 });
    SND(tDip + 0.05, 'pop', -12, { pitch: 0.85 });
    SND(tStraight - 0.05, 'slide', -15, { dur: tJam - tStraight + 0.05 });
    SND(tJam, 'thunk', -9, { pitch: 1.0 });
    SND(tLet + 0.15, 'buzz', -15);
    cutWhoosh(T.bend);
    SND(tSlider + 0.05, 'pop', -12);
    SND(tBends + 0.1, 'slide', -17, { dur: 1.0 });
    SND(tSlips + 0.35, 'click', -10, { pitch: 1.1 });
    SND(tShrink + 0.3, 'click', -11, { pitch: 0.95 });
    SND(tDipL + 0.25, 'clunk', -11);
    cutWhoosh(T.payoff);
    SND(tTug - 0.1, 'slide', -15, { dur: 0.5 });
    SND(tSides + 0.1, 'thunk', -10, { pitch: 0.9 });
    SND(tGives + 0.3, 'ding', -9);
    cutWhoosh(T.twist);
    SND(tWedge + 0.05, 'pop', -12);
    SND(tApart + 0.2, 'pop', -13, { pitch: 1.2 });
    SND(T.loop + 0.1, 'slide', -18, { dur: T.end - T.loop - 0.4 });
    sounds.sort((a, b) => a.t - b.t);

    return { update, sounds };
  },
};
