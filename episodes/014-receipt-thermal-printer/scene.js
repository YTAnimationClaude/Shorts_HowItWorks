// Episode 014 — a shop receipt printer: no ink, just heat-sensitive paper and a row of tiny heaters.
// One model, three "sets" cut between with whip-pans:
//   over  — the printer from the front, case turning to glass: the paper roll, the rubber roller, the print
//           head with its line of heaters, and the receipt rising out of the slot (hook, part, problem,
//           payoff, twist, loop)
//   front — close on the print head drawn in glass: the row of heaters on its back face, pressed against the
//           paper, flicking on, and the dots appearing on the paper just above them (heaters, lines)
//   side  — a true cross-section through one column of heaters: the roller presses the paper onto the head,
//           one heater flicks on and the coating above it turns black (roller, flick)
// One mechanical state drives everything: the paper's advance S(t). The receipt is a dot bitmap; a row of
// dots is printed when it passes the heater line, and a heater is on exactly while its row's dot is under
// it and the paper moves. The picture of the paper, the heaters, the roller and roll turning, and the
// sounds are all computed from S(t), so they cannot drift apart.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, kf, window01, lerp } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const mod = (x, m) => ((x % m) + m) % m;

    // ------------------------------------------------------------------ the receipt: a dot bitmap
    const NCOL = 40, DP = 0.027, RP = 0.027, W = 1.2;     // heaters across; dot pitch across and along
    const colX = (c) => (c - (NCOL - 1) / 2) * DP;
    const PROWS = 112, PER = PROWS * RP;                   // the receipt's content repeats every PER
    const FONT = {
      A: ['010', '101', '111', '101', '101'], B: ['110', '101', '110', '101', '110'], C: ['011', '100', '100', '100', '011'],
      D: ['110', '101', '101', '101', '110'], E: ['111', '100', '110', '100', '111'], G: ['011', '100', '101', '101', '011'],
      H: ['101', '101', '111', '101', '101'], I: ['111', '010', '010', '010', '111'], K: ['101', '101', '110', '101', '101'],
      L: ['100', '100', '100', '100', '111'], M: ['101', '111', '111', '101', '101'], N: ['110', '101', '101', '101', '101'],
      O: ['111', '101', '101', '101', '111'], R: ['110', '101', '110', '101', '101'], S: ['011', '100', '010', '001', '110'],
      T: ['111', '010', '010', '010', '010'], U: ['101', '101', '101', '101', '111'], Y: ['101', '101', '010', '010', '010'],
      0: ['111', '101', '101', '101', '111'], 1: ['010', '110', '010', '010', '111'], 2: ['110', '001', '010', '100', '111'],
      3: ['110', '001', '010', '001', '110'], 4: ['101', '101', '111', '001', '001'], 5: ['111', '100', '110', '001', '110'],
      6: ['011', '100', '111', '101', '111'], 7: ['111', '001', '010', '010', '010'], 8: ['111', '101', '111', '101', '111'],
      9: ['111', '101', '111', '001', '110'], '.': ['000', '000', '000', '000', '010'], '-': ['000', '000', '111', '000', '000'],
      ' ': ['000', '000', '000', '000', '000'],
    };
    const TEXT = [[4, 'THANK YOU'], [16, 'MILK  1.29'], [24, 'BREAD 2.49'], [32, 'EGGS  3.19'], [40, 'TEA   1.99'],
      [48, '----------'], [56, 'TOTAL 8.96'], [64, 'CARD  8.96']];
    const BAND0 = 69, BAND1 = 111;                         // blank rows after the last line
    const BMP = Array.from({ length: PROWS }, () => new Uint8Array(NCOL));
    const lineBox = [];                                    // [row0, c0, c1] of each text line
    TEXT.forEach(([r, s]) => {
      const w = s.length * 4 - 1, c0 = Math.floor((NCOL - w) / 2);
      [...s].forEach((ch, k) => { const g = FONT[ch]; for (let i = 0; i < 5; i++) for (let j = 0; j < 3; j++) if (g[i][j] === '1') BMP[r + i][c0 + 4 * k + j] = 1; });
      lineBox.push([r, c0, c0 + w - 1]);
    });
    const bit = (r, c) => BMP[mod(r, PROWS)][c];

    // ------------------------------------------------------------------ the paper path (y, z), a = distance from the heater line
    const PT = 0.006;                                      // half the paper's thickness (drawn thicker than real)
    const LUP = 1.3, RC = 0.28, YEND = 0.56;               // up out of the slot, curl back over, down behind
    const A_CURL = LUP, A_DOWN = LUP + Math.PI * RC, A_END = A_DOWN + (LUP - YEND);
    const LDN = 0.3, RB = 0.22, LH = 0.46;                 // below the heaters: down, bend, back to the roll
    const A_H = -(LDN + (RB * Math.PI) / 2), A_START = A_H - LH;
    const RR = 0.36, ROLL = [-(LDN + RB) - RR, -(RB + LH)]; // paper roll radius, centre (y, z)
    const RRL = 0.15, ZR = -PT - RRL;                      // rubber roller radius, centre z (y = 0)
    const CUT_X = colX(18);                                // the side set's cut runs through heater 18
    const COL_CUT = 18;
    function pathAt(a) {                                   // position, printed-face normal, direction of travel
      if (a >= A_DOWN) { const s = a - A_DOWN; return { y: LUP - s, z: -2 * RC, ny: 0, nz: -1, ty: -1, tz: 0 }; }
      if (a >= A_CURL) { const th = (a - A_CURL) / RC; return { y: LUP + RC * Math.sin(th), z: -RC + RC * Math.cos(th), ny: Math.sin(th), nz: Math.cos(th), ty: Math.cos(th), tz: -Math.sin(th) }; }
      if (a >= -LDN) return { y: a, z: 0, ny: 0, nz: 1, ty: 1, tz: 0 };
      if (a >= A_H) { const ph = (-LDN - a) / RB; return { y: -LDN - RB * Math.sin(ph), z: -RB + RB * Math.cos(ph), ny: -Math.sin(ph), nz: Math.cos(ph), ty: Math.cos(ph), tz: Math.sin(ph) }; }
      const s = A_H - a; return { y: -(LDN + RB), z: -RB - s, ny: -1, nz: 0, ty: 0, tz: 1 };
    }
    function stripGeo(a0, a1, off, flip, x0 = -W / 2, x1 = W / 2, step = 0.008) {
      const n = Math.max(2, Math.ceil((a1 - a0) / step)), pos = [], uv = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n, p = pathAt(a), y = p.y + p.ny * off, z = p.z + p.nz * off;
        pos.push(x0, y, z, x1, y, z); uv.push((x0 + W / 2) / W, a / PER, (x1 + W / 2) / W, a / PER);
      }
      for (let i = 0; i < n; i++) { const k = 2 * i; if (!flip) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setIndex(idx); g.computeVertexNormals(); return g;
    }
    function ribbonGeo(a0, a1, o0, o1, x, step = 0.008) {   // a section of the paper in the plane x (faces +x)
      const n = Math.max(2, Math.ceil((a1 - a0) / step)), pos = [], idx = [];
      for (let i = 0; i <= n; i++) {
        const a = a0 + ((a1 - a0) * i) / n, p = pathAt(a);
        pos.push(x, p.y + p.ny * o0, p.z + p.nz * o0, x, p.y + p.ny * o1, p.z + p.nz * o1);
      }
      for (let i = 0; i < n; i++) { const k = 2 * i; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
      const m = g.attributes.normal; for (let i = 0; i < m.count; i++) m.setXYZ(i, 1, 0, 0);
      return g;
    }

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      front1: cue('heaters') - 0.08, side: cue('roller') - 0.08, front2: cue('flick') - 0.08, over2: cue('payoff') - 0.08, end: duration,
    };
    const setAt = (t) => (t < T.front1 || t >= T.over2 ? 'over' : t >= T.side && t < T.front2 ? 'side' : 'front');
    // The paper's advance S(t). It prints, stops to look at the paper, prints through the heaters and roller lines,
    // crawls through one row in slow motion for the flick line, prints again, stops for the twist and runs out.
    const qBand = ((BAND0 + BAND1 + 1) / 2) * RP;         // middle of the blank stretch
    const A_BLOT = 0.92;                                    // where that blank stretch sits on the strip when it stops
    const S_part = qBand + A_BLOT + 3 * PER;
    const V = 0.42;                                         // normal printing speed (units/s)
    const t1 = cue('heaters') + 0.05, ta = t1 + 0.4;       // start again, at full speed
    const tFl = cue('flick') - 0.05, tFk = cue('flick:flicks');
    const D1 = (ta - t1) / 2 + (tFl - ta) + (tFk - tFl) / 2; // distance per unit speed from t1 to the flick
    let S_f = 0, best = 1e9;                                // a row whose dot at the cut column starts a black run
    for (let r = 0; r < PROWS; r++) if (bit(r, COL_CUT) && !bit(r - 1, COL_CUT) && !bit(r + 1, COL_CUT)) {
      const base = (r + 0.03) * RP;
      for (let m = -2; m < 40; m++) { const s = base + m * PER, v1 = (s - S_part) / D1; if (v1 > 0.15 && Math.abs(v1 - V) < best) { best = Math.abs(v1 - V); S_f = s; } }
    }
    const V1 = (S_f - S_part) / D1;
    const tSl = cue('flick:black') + 0.35, S_sl = S_f + 1.9 * RP;  // slow motion through one row
    const t2 = cue('lines') - 0.15, tb = cue('lines') + 0.3, tc = cue('payoff:heat') + 0.25, tTw = cue('twist:why');
    const D2 = (tb - t2) / 2 + (tc - tb) + (tTw - tc) / 2;
    let S_tw = 0; best = 1e9;                               // the blank stretch back in view for the twist
    for (let m = 0; m < 60; m++) for (const dl of [-0.2, -0.1, 0, 0.1, 0.2]) {
      const s = S_part + m * PER + dl, v2 = (s - S_sl) / D2;
      if (v2 > 0.12 && Math.abs(v2 - 0.36) < best) { best = Math.abs(v2 - 0.36); S_tw = s; }
    }
    const V2 = (S_tw - S_sl) / D2;
    const tG = cue('twist.end') + 0.1, tGa = tG + 0.6;      // run out
    const tInk = cue('hook:ink'), tStop = cue('part:thin');
    const c1 = tInk + (tStop - tInk) / 2, c2 = (tGa - tG) / 2 + (T.end - tGa);
    let V0 = 0;                                              // the loop: S(end) = S(0) + k * PER
    for (let k = 1; k < 80; k++) { const v0 = (k * PER - (S_tw - S_part)) / (c1 + c2); if (v0 >= Math.max(0.5, 1.25 / c2)) { V0 = v0; break; } }
    const S0 = S_part - V0 * c1, S_end = S_tw + V0 * c2;
    const sKeys = [
      [0, S0], [tInk, S0 + V0 * tInk, 'linear'], [tStop, S_part, 'outQuad'],
      [t1, S_part], [ta, S_part + (V1 * (ta - t1)) / 2, 'inQuad'], [tFl, S_part + V1 * ((ta - t1) / 2 + (tFl - ta)), 'linear'], [tFk, S_f, 'outQuad'],
      [tSl, S_sl, 'linear'],
      [t2, S_sl], [tb, S_sl + (V2 * (tb - t2)) / 2, 'inQuad'], [tc, S_sl + V2 * ((tb - t2) / 2 + (tc - tb)), 'linear'], [tTw, S_tw, 'outQuad'],
      [tG, S_tw], [tGa, S_tw + (V0 * (tGa - tG)) / 2, 'inQuad'], [T.end, S_end, 'linear'],
    ];
    const SAt = (t) => kf(t, sKeys);
    const vAt = (t) => (SAt(t + 0.004) - SAt(t - 0.004)) / 0.008;
    const heaterOn = (t, c) => {
      if (vAt(t) < 0.003) return 0;
      const S = SAt(t), rr = S / RP + 1e-7, r = Math.floor(rr);
      return bit(r, c) && rr - r < 0.6 ? 1 : 0;
    };
    // the marks the story puts on the paper (paper coordinates q)
    const qBlot = S_part - A_BLOT, xBlot = 0.2;
    const qScr = S_tw - 1.14, qPatch = S_tw - 0.8, xPatch = 0.14;
    const blotAt = (t) => ramp(t, cue('part:black') - 0.05, cue('part:hot') + 0.25);
    const smearAt = (t) => ({ r: lerp(0.08, 0.62, ramp(t, cue('problem:rest') - 0.05, cue('problem:paper') + 0.1, 'outCubic')),
      a: window01(t, cue('problem:rest') - 0.1, cue('problem:white') + 0.25, 0.15, 0.45) });
    const scratchAt = (t) => ramp(t, cue('twist:scratch') - 0.05, cue('twist:scratch') + 0.4, 'inOut');
    const patchAt = (t) => ramp(t, cue('twist:turns') - 0.1, cue('twist:black') + 0.25);

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const flat = (shapePts, depth, material, holes = []) => {                    // a flat plate: shape in (x, -z), depth up
      const s = new THREE.Shape(shapePts.map(([x, z]) => new THREE.Vector2(x, -z)));
      holes.forEach((h) => s.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z)))));
      const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 });
      const m = P.mesh(g, material); m.rotation.x = -Math.PI / 2; return m;
    };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; return g; };
    const cutPlane = [new THREE.Plane(new THREE.Vector3(-1, 0, 0), CUT_X)];        // keeps x <= CUT_X
    const clipped = (m) => { const c = m.clone(); c.clippingPlanes = cutPlane; c.clipShadows = true; if (m.onBeforeCompile) { c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey; } return c; };
    const yzRect = (y0, y1, z0, z1, material, x = CUT_X + 0.0008) => {           // a cut face in the plane x, facing +x
      const m = P.mesh(new THREE.PlaneGeometry(z1 - z0, y1 - y0), material, { cast: false });
      m.rotation.y = Math.PI / 2; m.position.set(x, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };

    // ------------------------------------------------------------------ the paper texture (redrawn only when a mark changes)
    const PXU = 640 / W;                                    // canvas pixels per unit
    const CW = 640, CH = Math.round(PER * PXU);
    const content = document.createElement('canvas'); content.width = CW; content.height = CH;
    { const g = content.getContext('2d');
      g.fillStyle = '#f2efe7'; g.fillRect(0, 0, CW, CH);
      g.fillStyle = '#1c1d22';
      const dw = DP * 0.84 * PXU, dh = RP * 0.86 * PXU;
      for (let r = 0; r < PROWS; r++) for (let c = 0; c < NCOL; c++) if (BMP[r][c]) {
        const x = (colX(c) + W / 2) * PXU - dw / 2, y = (r + 0.5) * RP * PXU - dh / 2;
        g.beginPath(); g.roundRect(x, y, dw, dh, dw * 0.28); g.fill();
      } }
    const paperCanvas = document.createElement('canvas'); paperCanvas.width = CW; paperCanvas.height = CH;
    const pg = paperCanvas.getContext('2d');
    const tex = new THREE.CanvasTexture(paperCanvas);
    tex.colorSpace = THREE.SRGBColorSpace; tex.wrapS = THREE.ClampToEdgeWrapping; tex.wrapT = THREE.RepeatWrapping; tex.anisotropy = 8;
    let lastKey = null;
    function blob(q, x, r, alpha, sx = 1) {                 // a heat-darkened patch, drawn at its place in the period
      const cy = mod(q, PER) * PXU, cx = (x + W / 2) * PXU, R = r * PXU;
      for (const dy of [-CH, 0, CH]) {
        const gr = pg.createRadialGradient(cx, cy + dy, 0, cx, cy + dy, R);
        gr.addColorStop(0, `rgba(28,29,34,${alpha})`); gr.addColorStop(0.55, `rgba(40,40,44,${alpha * 0.9})`); gr.addColorStop(1, 'rgba(60,60,64,0)');
        pg.save(); pg.translate(cx, cy + dy); pg.scale(sx, 1); pg.translate(-cx, -(cy + dy));
        pg.fillStyle = gr; pg.beginPath(); pg.arc(cx, cy + dy, R, 0, Math.PI * 2); pg.fill(); pg.restore();
      }
    }
    function drawPaper(t, S) {
      const alive = (q) => S - q > -0.01 && S - q < A_END + 0.05;
      const b = t >= cue('part:black') - 0.1 && alive(qBlot) ? blotAt(t) : 0;
      const sm = t >= cue('problem') - 0.1 && t < cue('heaters') ? smearAt(t) : { r: 0, a: 0 };
      const sc = t >= cue('twist') && alive(qScr) ? scratchAt(t) : 0;
      const pa = t >= cue('twist') && alive(qPatch) ? patchAt(t) : 0;
      const key = [b, sm.r, sm.a, sc, pa].map((v) => v.toFixed(3)).join(',');
      if (key === lastKey) return;
      lastKey = key;
      pg.drawImage(content, 0, 0);
      if (sm.a > 0.001) blob(qBlot, xBlot - 0.12, sm.r, 0.82 * sm.a, 1.25);
      if (b > 0.001) blob(qBlot, xBlot, 0.085, 0.95 * b);
      if (pa > 0.001) blob(qPatch, xPatch, 0.19, 0.62 * pa, 1.5);
      if (sc > 0.001) {
        const x0 = -0.42, x1 = 0.36, q0 = qScr, q1 = qScr + 0.1;
        const xe = lerp(x0, x1, sc), qe = lerp(q0, q1, sc);
        for (const dy of [-CH, 0, CH]) {
          pg.strokeStyle = 'rgba(30,31,36,0.92)'; pg.lineWidth = 0.017 * PXU; pg.lineCap = 'round';
          pg.beginPath(); pg.moveTo((x0 + W / 2) * PXU, mod(q0, PER) * PXU + dy);
          pg.lineTo((xe + W / 2) * PXU, mod(q0, PER) * PXU + (qe - q0) * PXU + dy); pg.stroke();
        }
      }
      tex.needsUpdate = true;
    }

    // ------------------------------------------------------------------ materials
    const paperFront = mat.plastic('#ffffff', 0.88, { map: tex }); paperFront.clearcoat = 0;
    const paperBack = mat.plastic('#ece8df', 0.9); paperBack.clearcoat = 0;
    const paperCut = mat.cut('#e4ded0');
    const coatCut = mat.cut('#f4e7b8');
    const dotCut = mat.cut('#1c1d22');
    const rubberMat = mat.plastic('#2b2e35', 0.8); rubberMat.clearcoat = 0;
    const rubberCut = mat.cut('#4d525c');
    const shaftMat = mat.steel();
    const gearMat = mat.plastic('#e6e1d6', 0.5);
    const rollMat = mat.plastic('#efebe2', 0.85); rollMat.clearcoat = 0;
    const rollCut = mat.cut('#e6e0d2');
    const coreMat = mat.plastic('#a7845c', 0.8); coreMat.clearcoat = 0;
    const coreCut = mat.cut('#b99772');
    const ceramicMat = mat.plastic('#cfc9bb', 0.6);
    const ceramicCut = mat.cut('#ddd7ca');
    const sinkMat = mat.metal('#9aa3ad', 0.4);
    const sinkCut = mat.cut('#b6bdc5');
    const caseMat = mat.plastic('#2a2f38', 0.5, { transparent: true });
    const caseSideMat = clipped(mat.plastic('#2a2f38', 0.55));
    const caseCut = mat.cut('#4a515d');

    // =================================================================== the paper
    const paper = new THREE.Group(); scene.add(paper);
    const frontPrinted = P.mesh(stripGeo(0, A_END, PT, false), paperFront, { cast: false });
    const frontBlank = P.mesh(stripGeo(A_START, 0, PT, false), paperBack, { cast: false });
    const backAll = P.mesh(stripGeo(A_START, A_END, -PT, true), paperBack, { cast: false });
    paper.add(frontPrinted, frontBlank, backAll);
    const paperSide = new THREE.Group(); scene.add(paperSide);
    paperSide.add(P.mesh(frontPrinted.geometry, clipped(paperFront), { cast: false }), P.mesh(frontBlank.geometry, clipped(paperBack), { cast: false }),
      P.mesh(backAll.geometry, clipped(paperBack), { cast: false }));
    paperSide.add(P.mesh(ribbonGeo(A_START, A_END, -PT, 0.3 * PT, CUT_X + 0.0006), paperCut, { cast: false }));
    paperSide.add(P.mesh(ribbonGeo(A_START, A_END, 0.3 * PT, PT, CUT_X + 0.0006), coatCut, { cast: false }));
    // printed dots in the section (the coating of column COL_CUT), placed every frame from S
    const NSEG = 60;
    const segs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.003, 1, 0.72 * PT), dotCut, NSEG); segs.frustumCulled = false; paperSide.add(segs);

    // =================================================================== the paper roll
    const rollG = new THREE.Group(); rollG.position.set(0, ROLL[0], ROLL[1]); scene.add(rollG);
    const rollBody = P.cylinder(RR, 1.22, rollMat); rollBody.rotation.z = Math.PI / 2; rollG.add(rollBody);
    const rollCore = P.cylinder(0.1, 1.26, coreMat); rollCore.rotation.z = Math.PI / 2; rollG.add(rollCore);
    const rollSide = new THREE.Group(); rollSide.position.copy(rollG.position); scene.add(rollSide);
    { const b = P.mesh(rollBody.geometry, clipped(rollMat)); b.rotation.z = Math.PI / 2; rollSide.add(b);
      const ring = P.mesh(new THREE.RingGeometry(0.1, RR, 64), rollCut, { cast: false }); ring.rotation.y = Math.PI / 2; ring.position.x = CUT_X + 0.0008; rollSide.add(ring);
      const core = P.mesh(new THREE.RingGeometry(0.06, 0.1, 48), coreCut, { cast: false }); core.rotation.y = Math.PI / 2; core.position.x = CUT_X + 0.001; rollSide.add(core);
      // the wound layers, faint rings on the cut face
      for (let i = 1; i < 9; i++) { const rr = 0.1 + (i * (RR - 0.1)) / 9; const l = P.mesh(new THREE.RingGeometry(rr - 0.0025, rr, 64), mat.cut('#d3ccbc'), { cast: false }); l.rotation.y = Math.PI / 2; l.position.x = CUT_X + 0.0012; rollSide.add(l); } }

    // =================================================================== the rubber roller (turns as it pulls the paper)
    const rollerG = new THREE.Group(); rollerG.position.set(0, 0, ZR); scene.add(rollerG);
    { const r = P.cylinder(RRL, 1.3, rubberMat, { segments: 72 }); r.rotation.z = Math.PI / 2; rollerG.add(r);
      const s = P.cylinder(0.035, 1.72, shaftMat, { segments: 32 }); s.rotation.z = Math.PI / 2; rollerG.add(s);
      const gear = P.extrude(P.gearPts({ teeth: 20, rOuter: 0.205, rRoot: 0.18, toothFrac: 0.5 }), 0.05, gearMat, { bevel: 0.004 });
      gear.rotation.y = Math.PI / 2; gear.position.x = 0.78; rollerG.add(gear); }
    const rollerSideG = new THREE.Group(); rollerSideG.position.copy(rollerG.position); scene.add(rollerSideG);
    { const r = P.mesh(new THREE.CylinderGeometry(RRL, RRL, 1.3, 72), clipped(rubberMat)); r.rotation.z = Math.PI / 2; rollerSideG.add(r);
      const cap = P.mesh(new THREE.RingGeometry(0.035, RRL, 72), rubberCut, { cast: false }); cap.rotation.y = Math.PI / 2; cap.position.x = CUT_X + 0.0008; rollerSideG.add(cap);
      const sc = P.mesh(new THREE.CircleGeometry(0.035, 32), mat.cut('#c9cfd6'), { cast: false }); sc.rotation.y = Math.PI / 2; sc.position.x = CUT_X + 0.001; rollerSideG.add(sc);
      // three paint marks on the cut face, so the roller is seen to turn
      for (let i = 0; i < 3; i++) { const th = (i * 2 * Math.PI) / 3, mk = P.mesh(new THREE.CircleGeometry(0.016, 20), mat.cut('#8b919c'), { cast: false });
        mk.rotation.y = Math.PI / 2; mk.position.set(CUT_X + 0.0014, 0.1 * Math.sin(th), 0.1 * Math.cos(th)); rollerSideG.add(mk); } }

    // =================================================================== the print head: ceramic strip with the heater line, heat sink
    const HC = { y0: -0.32, y1: 0.16, z0: PT + 0.006, z1: 0.07 }, HS = { y0: -0.4, y1: 0.12, z0: 0.07, z1: 0.19 };
    const headGhost = new THREE.Group(); scene.add(headGhost);
    const ghostMat = mat.ghost(C.ghost, 0.05, 0.5);
    { const a = P.box(1.44, HC.y1 - HC.y0, HC.z1 - HC.z0, ghostMat, 0.01); a.position.set(0, (HC.y0 + HC.y1) / 2, (HC.z0 + HC.z1) / 2); headGhost.add(a);
      const b = P.box(1.5, HS.y1 - HS.y0, HS.z1 - HS.z0, ghostMat, 0.015); b.position.set(0, (HS.y0 + HS.y1) / 2, (HS.z0 + HS.z1) / 2); headGhost.add(b);
      noShadow(headGhost); }
    const headSide = new THREE.Group(); scene.add(headSide);
    { const a = P.box(1.44, HC.y1 - HC.y0, HC.z1 - HC.z0, clipped(ceramicMat), 0.01); a.position.set(0, (HC.y0 + HC.y1) / 2, (HC.z0 + HC.z1) / 2); headSide.add(a);
      const b = P.box(1.5, HS.y1 - HS.y0, HS.z1 - HS.z0, clipped(sinkMat), 0.015); b.position.set(0, (HS.y0 + HS.y1) / 2, (HS.z0 + HS.z1) / 2); headSide.add(b);
      headSide.add(yzRect(HC.y0 + 0.004, HC.y1 - 0.004, HC.z0 + 0.002, HC.z1, ceramicCut), yzRect(HS.y0 + 0.006, HS.y1 - 0.006, HS.z0, HS.z1 - 0.004, sinkCut));
      for (let i = 0; i < 6; i++) { const f = P.box(1.5, 0.02, 0.1, clipped(sinkMat), 0.005); f.position.set(0, HS.y0 + 0.05 + i * 0.085, HS.z1 + 0.05); headSide.add(f);
        headSide.add(yzRect(HS.y0 + 0.042 + i * 0.085, HS.y0 + 0.058 + i * 0.085, HS.z1, HS.z1 + 0.098, sinkCut)); } }
    // the heaters: one per column on the head's face, touching the paper
    const HZ = PT + 0.003;
    const heaterMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const heaters = new THREE.InstancedMesh(new THREE.BoxGeometry(DP * 0.8, 0.032, 0.006), heaterMat, NCOL);
    { const o = new THREE.Object3D(); for (let c = 0; c < NCOL; c++) { o.position.set(colX(c), 0, HZ); o.updateMatrix(); heaters.setMatrixAt(c, o.matrix); heaters.setColorAt(c, col('#000')); } }
    heaters.frustumCulled = false; heaters.renderOrder = 3; scene.add(heaters);
    const sideHeaterMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    const sideHeater = new THREE.Mesh(new THREE.BoxGeometry(DP * 0.4, 0.032, 0.006), sideHeaterMat);
    sideHeater.position.set(CUT_X - DP * 0.2 + 0.0015, 0, HZ); scene.add(sideHeater);
    const HOT_OFF = col(C.hot).multiplyScalar(0.5), HOT_ON = col(C.hot).lerp(col('#ffe2b8'), 0.25).multiplyScalar(2.3);

    // =================================================================== the case (over set only; cut in the side set)
    const CO = P.roundRect(-0.95, -1.2, 0.95, 0.42, 0.12), CI = P.roundRect(-0.89, -1.14, 0.89, 0.36, 0.08).reverse();
    const CY0 = -1.32, CY1 = 0.5, SLOT = P.roundRect(-0.66, -0.045, 0.66, 0.045, 0.02).reverse();
    const caseG = new THREE.Group(); scene.add(caseG);
    const caseParts = [
      [flat(CO, CY1 - 0.06 - CY0, caseMat, [CI]), CY0], [flat(CO, 0.06, caseMat, [SLOT]), CY1 - 0.06], [flat(CO, 0.06, caseMat), CY0],
    ];
    const caseGhostMat = mat.ghost(C.ghost, 0.03, 0.42);
    caseParts.forEach(([m, y]) => { m.position.y = y; caseG.add(m); const g = new THREE.Mesh(m.geometry, caseGhostMat); g.rotation.x = -Math.PI / 2; g.position.y = y; noShadow(g); caseG.add(g); });
    const caseSolid = caseParts.map(([m]) => m);
    const tearBar = P.box(1.3, 0.012, 0.03, mat.steel(), 0.004); tearBar.position.set(0, CY1 + 0.006, 0.065); caseG.add(tearBar);
    const caseSideG = new THREE.Group(); scene.add(caseSideG);
    caseParts.forEach(([m, y]) => { const c = P.mesh(m.geometry, caseSideMat); c.rotation.x = -Math.PI / 2; c.position.y = y; caseSideG.add(c); });
    caseSideG.add(yzRect(CY0, CY1, 0.36, 0.42, caseCut), yzRect(CY0, CY1, -1.2, -1.14, caseCut), yzRect(CY0, CY0 + 0.06, -1.14, 0.36, caseCut),
      yzRect(CY1 - 0.06, CY1, -1.14, -0.045, caseCut), yzRect(CY1 - 0.06, CY1, 0.045, 0.36, caseCut));

    // =================================================================== annotations
    // the heater line glowing in the over set (strength = how many heaters are on)
    const lineMat = glowMat(C.hot, 2.1), heatLine = glowBar(lineMat, 0.012); placeBar(heatLine, [colX(0), 0, HZ + 0.004], [colX(NCOL - 1), 0, HZ + 0.004]); scene.add(heatLine);
    // the coating, lit on the strip
    const coatMat = glowMat(C.accent, 1.5); const coat = new THREE.Mesh(stripGeo(0.05, LUP, PT + 0.002, false), coatMat); coat.renderOrder = 10; scene.add(coat);
    // heat on the paper where the blot appears (part) and the hot-car wash (twist)
    const heatMat = glowMat(C.hot, 1.8); const heatSpot = new THREE.Mesh(new THREE.CircleGeometry(0.13, 48), heatMat); heatSpot.renderOrder = 12; scene.add(heatSpot);
    const washMat = glowMat(C.hot, 1.6); const wash = new THREE.Mesh(new THREE.CircleGeometry(0.27, 64), washMat); wash.renderOrder = 12; scene.add(wash);
    // what-if marker: a thick red bar with a white core beside the strip
    const stopMat = glowMat(C.stop, 2.2), stopBar = glowBar(stopMat, 0.02), stopCoreMat = glowMat('#ffffff', 1.3), stopCore = glowBar(stopCoreMat, 0.007);
    stopCore.renderOrder = 12; scene.add(stopBar, stopCore);
    // "stay white": a green frame round the strip
    const okMat = glowMat(C.go, 2.0), okBars = [0, 1, 2, 3].map(() => { const b = glowBar(okMat, 0.011); scene.add(b); return b; });
    // the roller presses (yellow) and pulls (green)
    const pressMat = mat.emissive(C.accent, 2.0); pressMat.transparent = true;
    const pressArrow = P.arrow(pressMat, { shaft: 0.016, head: 0.042, headLength: 0.09 }); pressArrow.renderOrder = 12; scene.add(pressArrow);
    const pullMat = mat.emissive(C.go, 2.0); pullMat.transparent = true;
    const pullArrow = P.arrow(pullMat, { shaft: 0.016, head: 0.042, headLength: 0.09 }); pullArrow.renderOrder = 12; scene.add(pullArrow);
    // heat halo on the cut heater (flick)
    const haloMat = glowMat(C.hot, 1.4); const halo = new THREE.Mesh(new THREE.CircleGeometry(0.03, 32), haloMat); halo.renderOrder = 12; scene.add(halo);
    const ringMat = glowMat(C.accent, 2.0); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0035, 8, 48), ringMat); ring.renderOrder = 12; scene.add(ring);
    const dotRingMat = glowMat(C.accent, 2.0); const dotRing = new THREE.Mesh(new THREE.TorusGeometry(0.03, 0.003, 8, 48), dotRingMat); dotRing.renderOrder = 12; scene.add(dotRing);
    // a frame round the newest line of letters (lines)
    const lfMat = glowMat(C.accent, 2.0), lfBars = [0, 1, 2, 3].map(() => { const b = glowBar(lfMat, 0.006); scene.add(b); return b; });
    const LF = (() => {                                     // the line completed most recently at "letters"
      const S = SAt(cue('lines:letters')); let pick = null, bestA = 1e9;
      lineBox.forEach(([r0, c0, c1]) => { const qe = (r0 + 5) * RP; const k = Math.floor((S - qe) / PER); const q1 = qe + k * PER, a = S - q1;
        if (r0 !== 48 && a < bestA) { bestA = a; pick = { q0: q1 - 5 * RP, q1, x0: colX(c0) - DP * 0.9, x1: colX(c1) + DP * 0.9 }; } });
      return pick; })();
    // the scratch: a fingernail arrow
    const nailMat = mat.emissive(C.accent, 2.0); nailMat.transparent = true;
    const nail = P.arrow(nailMat, { shaft: 0.018, head: 0.05, headLength: 0.11 }); nail.renderOrder = 12; scene.add(nail);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT DRAWS'], ['THE ', ['LETTERS?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 96, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 96 });
    const v3 = (x, y, z) => new THREE.Vector3(x, y, z);
    overlay.label({ text: 'Coating', anchor: v3(-0.3, 0.84, PT), at: [300, 720], from: cue('part:coating') - 0.1, to: cue('problem') - 0.12 });
    overlay.label({ text: 'Heaters', color: C.hot, anchor: v3(colX(8), -0.01, HZ), at: [300, 1110], from: cue('heaters:heaters') - 0.1, to: T.side - 0.12 });
    overlay.label({ text: 'Roller', anchor: () => v3(CUT_X, -0.11, ZR - 0.05), at: [790, 1080], from: cue('roller:roller') - 0.1, to: T.front2 - 0.12 });

    // ------------------------------------------------------------------ camera
    const O0 = { center: [0, 0.12, -0.25], width: 3.75, az: -26, el: 13 };
    const STRIP = { center: [0, 0.98, -0.05], width: 2.05, az: -14, el: 7 };
    const sd = (cy, cz, w, az, el) => ({ center: [CUT_X, cy, cz], width: w, az, el });
    const shots = [
      [0, O0],
      [cue('hook.end'), { center: [0, 0.2, -0.2], width: 3.5, az: -22, el: 12 }, 'linear'],
      [cue('part:coating'), STRIP, 'inOut'],
      [cue('part.end'), { ...STRIP, width: 2.0, az: -10 }, 'linear'],
      [cue('problem:paper'), { center: [0, 0.94, -0.05], width: 2.35, az: -6, el: 8 }, 'inOut'],
      ...whipOut(T.front1, { center: [0, 0.94, -0.05], width: 2.37, az: -5, el: 8 }, 40),
      ...whipIn(T.front1, { center: [-0.12, 0.08, 0.0], width: 1.35, az: -16, el: 18 }, -45),
      [cue('heaters:heaters'), { center: [-0.12, 0.08, 0.0], width: 1.3, az: -12, el: 18 }, 'linear'],
      [cue('heaters:hundreds') + 0.1, { center: [0, 0.14, 0.0], width: 1.95, az: 2, el: 20 }, 'inOut'],
      ...whipOut(T.side, { center: [0, 0.14, 0.0], width: 1.97, az: 4, el: 20 }, 40),
      ...whipIn(T.side, sd(-0.12, -0.25, 1.95, 86, 8), -45),
      [cue('roller:presses'), sd(-0.08, -0.18, 1.6, 82, 8), 'inOut'],
      [cue('roller:pulls'), sd(0.05, -0.1, 1.7, 76, 10), 'inOut'],
      [cue('roller:along'), sd(0.06, -0.1, 1.72, 75, 10), 'linear'],
      ...whipOut(T.front2, sd(0.06, -0.1, 1.73, 74, 10), -40),
      ...whipIn(T.front2, { center: [colX(COL_CUT), 0.03, 0.0], width: 0.95, az: -10, el: 16 }, 45),
      [cue('flick:on'), { center: [colX(COL_CUT), 0.03, 0.0], width: 0.62, az: -6, el: 15 }, 'inOut'],
      [cue('flick:dot'), { center: [colX(COL_CUT), 0.04, 0.0], width: 0.5, az: -3, el: 14 }, 'inOut'],
      [cue('lines') + 0.05, { center: [colX(COL_CUT), 0.045, 0.0], width: 0.49, az: -2, el: 14 }, 'linear'],
      [cue('lines:line#2') + 0.25, { center: [0, 0.3, 0.0], width: 1.75, az: 8, el: 18 }, 'inOut'],
      [cue('lines:letters'), { center: [0, 0.36, 0.0], width: 1.6, az: 4, el: 18 }, 'inOut'],
      ...whipOut(T.over2, { center: [0, 0.36, 0.0], width: 1.58, az: 3, el: 18 }, -40),
      ...whipIn(T.over2, { center: [0, 0.2, -0.25], width: 3.4, az: 24, el: 15 }, 45),
      [cue('payoff.end'), { center: [0, 0.25, -0.2], width: 3.2, az: 20, el: 14 }, 'linear'],
      [cue('twist:scratch') - 0.1, { center: [0, 0.98, -0.05], width: 2.0, az: 12, el: 7 }, 'inOut'],
      [cue('twist.end'), { center: [0, 0.96, -0.05], width: 2.1, az: 6, el: 7 }, 'linear'],
      [T.end, O0, 'inOut'],
    ];
    assertShotOrder(shots);
    const tPress = cue('roller:presses') + 0.3;            // the roller pushed home (shake)

    // ------------------------------------------------------------------ per-frame
    const tmpO = new THREE.Object3D();
    const cHeat = new THREE.Color();
    function update(t) {
      const set = setAt(t), over = set === 'over', front = set === 'front', side = set === 'side';
      const S = SAt(t);
      drawPaper(t, S);
      tex.offset.y = mod(1 - S / PER, 1);
      rollG.rotation.x = S / RR; rollerG.rotation.x = -S / RRL; rollerSideG.rotation.x = -S / RRL;

      // which model each set shows
      paper.visible = !side; paperSide.visible = side;
      rollG.visible = !side; rollSide.visible = side;
      rollerG.visible = !side; rollerSideG.visible = side;
      headGhost.visible = !side; headSide.visible = side;
      caseG.visible = over; caseSideG.visible = side;
      heaters.visible = !side; sideHeater.visible = side;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tPress, 0.012, 0.3) + shake(t, cue('problem:paper') + 0.05, 0.02, 0.3);
      s.center = [s.center[0], s.center[1] + sh * 0.4, s.center[2] + sh];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = CY0 - 0.01;
      if (over) stage.aimKey([0, 0.1, -0.3], 2.6, [3.0, 7.5, 6]);
      else if (front) stage.aimKey([0, 0.2, 0], 1.6, [3.0, 7.5, 7]);
      else stage.aimKey([CUT_X, -0.1, -0.3], 1.8, [6.5, 6.5, 2.5]);

      // the glass move: the case solid at the ends, glass in between
      const solid = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.end - 0.9, T.end, 'inOut');
      setOpacity(caseMat, solid); caseMat.depthWrite = false;
      caseSolid.forEach((m) => (m.visible = solid > 0.004));

      // heaters: on exactly while their row's dot is under them and the paper moves
      let nOn = 0;
      for (let c = 0; c < NCOL; c++) { const h = heaterOn(t, c); nOn += h; cHeat.copy(HOT_OFF).lerp(HOT_ON, h); heaters.setColorAt(c, cHeat); }
      heaters.instanceColor.needsUpdate = true;
      const hCut = heaterOn(t, COL_CUT);
      sideHeaterMat.color.copy(HOT_OFF).lerp(HOT_ON, hCut);
      { const a = over ? Math.min(1, 0.25 + 0.04 * nOn) * (nOn > 0 ? 1 : 0.0) : 0;
        const flare = window01(t, cue('payoff:heat') - 0.05, cue('payoff.end') + 0.35, 0.12, 0.35);
        lineMat.opacity = Math.max(a * 0.75, flare); heatLine.visible = lineMat.opacity > 0.01;
        lineMat.color.copy(col(C.hot).multiplyScalar(2.1 * (1 + 0.6 * pulse(t, cue('payoff:heat') + 0.15, 0.45)))); }

      // section: printed dots of column COL_CUT in the coating, from S
      if (side) {
        let n = 0; const g = 0.08 * RP, r1 = Math.floor(S / RP);
        for (let r = r1; r > r1 - NSEG && n < NSEG; r--) {
          if (!bit(r, COL_CUT)) continue;
          const lo = Math.max(0, S - (r + 1) * RP + g), hi = Math.min(LUP, S - r * RP - g);
          if (hi <= lo) { if (S - (r + 1) * RP > LUP) break; continue; }
          tmpO.position.set(CUT_X + 0.0016, (lo + hi) / 2, 0.66 * PT); tmpO.scale.set(1, hi - lo, 1); tmpO.updateMatrix(); segs.setMatrixAt(n++, tmpO.matrix);
        }
        segs.count = n; segs.instanceMatrix.needsUpdate = true;
      }

      // the coating lit (part)
      { const a = 0.17 * window01(t, cue('part:thin') - 0.05, cue('part:turns') + 0.1, 0.2, 0.35) * (1 + 0.5 * pulse(t, cue('part:coating') + 0.15, 0.4));
        coatMat.opacity = a; coat.visible = over && a > 0.01; }
      // heat on the paper (part): an orange glow, then the coating there turns black
      { const a = window01(t, cue('part:turns') - 0.1, cue('part.end') + 0.15, 0.2, 0.35) * (1 - 0.6 * ramp(t, cue('part:hot') + 0.1, cue('part.end')));
        heatSpot.position.set(xBlot, S - qBlot, PT + 0.004);
        heatMat.opacity = 0.55 * a; heatSpot.visible = over && a > 0.01;
        heatMat.color.copy(col(C.hot).multiplyScalar(1.8 * (1 + 0.5 * pulse(t, cue('part:hot') + 0.12, 0.4)))); }
      // what if everything got hot: red marker beside the strip; then green "stays white"
      { const sm = smearAt(t), ra = t < cue('heaters') ? window01(t, cue('problem:paper') + 0.05, cue('problem:white') - 0.05, 0.1, 0.25) : 0;
        placeBar(stopBar, [W / 2 + 0.09, 0.6, PT], [W / 2 + 0.09, 1.25, PT]); placeBar(stopCore, [W / 2 + 0.09, 0.62, PT + 0.002], [W / 2 + 0.09, 1.23, PT + 0.002]);
        stopMat.opacity = ra; stopCoreMat.opacity = ra * 0.9; stopBar.visible = stopCore.visible = over && ra > 0.01;
        const ga = t < cue('heaters') ? window01(t, cue('problem:white') - 0.05, T.front1 + 0.05, 0.15, 0.2) : 0;
        const x0 = -W / 2 - 0.035, x1 = W / 2 + 0.035, y0 = 0.56, y1 = 1.27, z = PT + 0.003;
        placeBar(okBars[0], [x0, y0, z], [x1, y0, z]); placeBar(okBars[1], [x1, y0, z], [x1, y1, z]); placeBar(okBars[2], [x1, y1, z], [x0, y1, z]); placeBar(okBars[3], [x0, y1, z], [x0, y0, z]);
        okMat.opacity = ga; okBars.forEach((b) => (b.visible = over && ga > 0.01));
        okMat.color.copy(col(C.go).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, cue('problem:white') + 0.15, 0.4)))); void sm; }

      // the roller presses the paper onto the heaters, and pulls it along
      { const pa = side ? window01(t, cue('roller:presses') - 0.15, cue('roller:pulls') - 0.1, 0.15, 0.3) : 0;
        const push = 0.04 * Math.sin(Math.PI * ramp(t, cue('roller:presses'), tPress + 0.25, 'linear'));
        pressArrow.setFromTo([CUT_X + 0.02, 0, ZR - RRL - 0.42 + push], [CUT_X + 0.02, 0, ZR - RRL - 0.04 + push], 1);
        pressMat.opacity = pa; pressArrow.visible = pa > 0.01;
        const la = side ? window01(t, cue('roller:pulls') - 0.1, cue('flick') + 0.1, 0.15, 0.3) : 0;
        const u = ramp(t, cue('roller:pulls') - 0.1, cue('roller:along') + 0.2, 'outCubic');
        pullArrow.setFromTo([CUT_X + 0.02, 0.22, 0.1], [CUT_X + 0.02, 0.22 + 0.5 * Math.max(0.05, u), 0.1], 1);
        pullMat.opacity = la; pullArrow.visible = la > 0.01; }

      // the flick: a ring on the cut heater, a heat halo while it is on
      { const inFl = front && t < cue('lines');
        const ra = inFl ? window01(t, cue('flick:heater') - 0.1, cue('flick:one') + 0.05, 0.2, 0.25) : 0;
        ring.position.set(colX(COL_CUT), 0, HZ + 0.006); ringMat.opacity = ra; ring.visible = ra > 0.01;
        ringMat.color.copy(col(C.accent).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, cue('flick:heater') + 0.12, 0.4))));
        const da = inFl ? window01(t, cue('flick:dot') - 0.1, cue('lines') + 0.1, 0.2, 0.3) : 0;
        dotRing.position.set(colX(COL_CUT), S - S_f - 0.47 * RP, PT + 0.004); dotRingMat.opacity = da; dotRing.visible = da > 0.01;
        dotRingMat.color.copy(col(C.accent).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, cue('flick:dot') + 0.12, 0.4))));
        const ha = inFl ? hCut * (0.5 + 0.2 * Math.sin(t * 40)) : 0;
        halo.position.set(colX(COL_CUT), 0, HZ + 0.008); haloMat.opacity = ha; halo.visible = ha > 0.01; }

      // the newest line of letters (lines)
      { const a = front && LF ? window01(t, cue('lines:letters') - 0.1, T.over2, 0.15, 0.15) : 0;
        if (a > 0.01) {
          const y0 = S - LF.q1 - 0.012, y1 = S - LF.q0 + 0.012, z = PT + 0.004;
          placeBar(lfBars[0], [LF.x0, y0, z], [LF.x1, y0, z]); placeBar(lfBars[1], [LF.x1, y0, z], [LF.x1, y1, z]);
          placeBar(lfBars[2], [LF.x1, y1, z], [LF.x0, y1, z]); placeBar(lfBars[3], [LF.x0, y1, z], [LF.x0, y0, z]);
        }
        lfMat.opacity = a; lfBars.forEach((b) => (b.visible = a > 0.01)); }

      // the twist: a fingernail scratch, then the heat of a hot car
      { const na = over ? window01(t, cue('twist:scratch') - 0.25, cue('twist:scratch') + 0.6, 0.15, 0.2) : 0;
        const u = scratchAt(t), x = lerp(-0.42, 0.36, u), y = S - (qScr + 0.1 * u);
        nail.setFromTo([x + 0.16, y + 0.2, PT + 0.32], [x + 0.004, y + 0.006, PT + 0.012], 1);
        nailMat.opacity = na; nail.visible = na > 0.01;
        const wa = over ? window01(t, cue('twist:hot') - 0.1, cue('twist:black') + 0.35, 0.2, 0.35) : 0;
        wash.position.set(xPatch, S - qPatch, PT + 0.005);
        washMat.opacity = 0.42 * wa; wash.visible = wa > 0.01;
        washMat.color.copy(col(C.hot).multiplyScalar(1.6 * (1 + 0.4 * pulse(t, cue('twist:car') + 0.12, 0.45)))); }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S_ = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S_(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S_(0.0, 'shimmer', -8);
    // the paper feed: a soft motor rumble while the paper moves; a tick as each line of letters starts printing
    { let m0 = -1;
      for (let i = 0; i * 0.004 <= T.end + 1e-9; i++) {
        const t = i * 0.004, moving = vAt(t) > 0.02;
        if (moving && m0 < 0) m0 = t;
        if ((!moving || t + 0.004 > T.end) && m0 >= 0) { for (let a = m0; a < t - 0.2; a += 2.4) S_(a, 'turn', -23, { dur: Math.min(2.4, t - a) }); m0 = -1; }
      }
      const starts = lineBox.map(([r0]) => r0);
      let prev = starts.map((r) => Math.floor((SAt(0) / RP - r) / PROWS));
      for (let i = 1; i * 0.004 <= T.end + 1e-9; i++) {
        const t = i * 0.004, S = SAt(t);
        starts.forEach((r, k) => { const n = Math.floor((S / RP - r) / PROWS); if (n !== prev[k]) { prev[k] = n; if (t > 0.05 && t < T.end - 0.1) S_(t, 'tick', -21, { pitch: 1.0 + 0.06 * k }); } });
      } }
    S_(cue('part:coating') - 0.1, 'pop', -13);
    S_(cue('part:coating') + 0.2, 'tick', -15, { pitch: 1.3 });
    S_(cue('part:turns') + 0.05, 'shimmer', -19, { pitch: 0.7 });
    S_(cue('part:hot') + 0.3, 'tick', -12, { pitch: 0.8 });
    S_(cue('problem:paper') + 0.05, 'thunk', -12);
    S_(cue('problem:paper') + 0.12, 'buzz', -13);
    S_(cue('problem:white') + 0.3, 'ding', -15, { pitch: 1.19 });
    cutWhoosh(T.front1);
    S_(cue('heaters:heaters') - 0.1, 'pop', -12);
    for (let i = 0; i < 6; i++) S_(cue('heaters:hundreds') + 0.05 + i * 0.07, 'tick', -17, { pitch: 1.0 + 0.08 * i });
    cutWhoosh(T.side);
    S_(cue('roller:roller') - 0.1, 'pop', -12);
    S_(tPress, 'thunk', -10);
    S_(cue('roller:pulls') + 0.1, 'slide', -18, { dur: 0.5 });
    S_(cue('flick:heater') - 0.05, 'pop', -14);
    S_(tFk + 0.02, 'tick', -11, { pitch: 1.5 });
    S_(cue('flick:dot') + 0.25, 'click', -11, { pitch: 1.1 });
    S_(cue('flick:black') + 0.35, 'ding', -14, { pitch: 1.33 });
    cutWhoosh(T.front2);
    S_(cue('lines:letters') + 0.3, 'ding', -14, { pitch: 1.19 });
    cutWhoosh(T.over2);
    S_(cue('payoff:heat') + 0.3, 'ding', -11, { pitch: 1.0 });
    S_(cue('twist:scratch') - 0.02, 'slide', -15, { dur: 0.42 });
    S_(cue('twist:car') + 0.05, 'shimmer', -18, { pitch: 0.7 });
    S_(cue('twist:black') + 0.3, 'tick', -12, { pitch: 0.8 });
    S_(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
