// Episode 017 — the trolley coin lock: your coin and the key from the trolley in front swap places on one lever.
// Two sets, joined by whip-pans:
//   A (the lock box, at the origin, seen from the side in section): one straight passage runs through the box. The
//     coin (orange) goes in from the left (the side you stand on), the key (blue, on the chain of the trolley in
//     front) from the right. Above the passage a lever rocks on a pin. A finger under the pin reaches down into the
//     passage, where the coin and the key meet; a hook at each end of the lever reaches down too. Whichever is pushed
//     in all the way shoves the finger and tips the lever: the hook over that one drops behind it (it is locked in),
//     the hook over the other one lifts (it is let go). Every contact is computed from the geometry: the coin's and
//     the key's positions follow from the lever's angle whenever they touch the finger, and the hook paths were
//     checked numerically against the coin and the key's notch over the whole swing.
//   B (two shopping trolleys parked in a row, at x = BX): the chain from the front trolley's lock box holds its key in
//     your trolley's lock box. Pulled back, your trolley stops when the chain goes tight; with the key out it rolls
//     away; left alone, its coin stays inside.
// Everything is a pure function of time; narration cues come from build/timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, kf } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), push: cue('push'), tip: cue('tip'), payoff: cue('payoff'),
      back: cue('back'), swap: cue('swap'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tYour = cue('part:your'), tKey = cue('part:key'), tFront = cue('part:front');
    const tLockedP = cue('problem:locked'), tCant = cue("problem:can't"), tLeave = cue('problem:leave');
    const tPushW = cue('push:push'), tCoin = cue('push:coin'), tInP = cue('push:in'), tShoves = cue('push:shoves'), tLever = cue('push:lever');
    const tTips = cue('tip:tips'), tLets = cue('tip:lets'), tKeyT = cue('tip:key'), tSame = cue('tip:same'), tLocks = cue('tip:locks'), tCoinT = cue('tip:coin');
    const tPops = cue('payoff:pops'), tYourP = cue('payoff:your'), tFree = cue('payoff:free');
    const tPushB = cue('back:push'), tInB = cue('back:in'), tTipsB = cue('back:tips'), tOther = cue('back:other');
    const tLocksS = cue('swap:locks'), tLetsS = cue('swap:lets'), tCoinS = cue('swap:coin'), tOut = cue('swap:out');
    const tAnywhere = cue('twist:anywhere'), tStays = cue('twist:stays'), tLockedT = cue('twist:locked');
    const tLoopKey = cue('loop:key');

    // which set is on screen
    const inSetA = (t) => !(t >= T.part && t < T.push) && !(t >= tYourP && t < T.back) && !(t >= T.twist && t < T.loop);

    // ------------------------------------------------------------------ set A geometry (x along the passage, y up, z toward the viewer)
    const PY = 0.58;                 // lever pin (x = 0)
    const PH0 = 0.35;                // the lever's two resting angles: -PH0 key held, +PH0 coin held
    const R = 0.32, CT = 0.07;       // coin radius and thickness
    const KH = 0.15;                 // half height of the key blade (its nose is a half circle of this radius)
    const NOTCH = [0.522, 0.782, 0.02]; // the notch in the key's top edge: from/to (from the nose centre), bottom y
    const FW = 0.055;                // half width of the finger
    // contact with the finger (exact for a circle against the finger's tilted face):
    const coinX = (ph) => (0.58 * Math.sin(ph) - (R + FW)) / Math.cos(ph);   // coin centre touching the finger's left face
    const noseX = (ph) => (KH + FW + 0.58 * Math.sin(ph)) / Math.cos(ph);    // key nose centre touching its right face
    const XHOV = -2.05;              // the coin waiting at the slot

    // ------------------------------------------------------------------ the lever angle, and the coin and key along the passage
    const PHI_KEYS = [
      [0, -PH0], [tShoves - 0.05, -PH0], [tShoves + 0.35, -0.16, 'inOut'], [tTips - 0.12, -0.16],
      [tTips + 0.32, PH0, 'bounce'],
      [tTipsB - 0.12, PH0], [tTipsB + 0.32, -PH0, 'bounce'],
    ];
    const phi = (t) => kf(t, PHI_KEYS);
    const tCoinContact = tInP + 0.05;
    const coinPos = (t) => { // [x, y, spin about y]
      const xK = coinX(-PH0);
      if (t < T.part) {
        const x = lerp(-2.25, XHOV, ramp(t, 0, T.part, 'outQuad'));
        return [x, 0.03 * Math.sin(2.6 * t), 0.32 * Math.sin(2.1 * t)];
      }
      if (t >= T.loop) {
        const x = lerp(-2.7, -2.25, ramp(t, T.loop, T.end, 'linear'));
        return [x, 0.03 * Math.sin(2.6 * (t - T.end)), 0.32 * Math.sin(2.1 * (t - T.end))];
      }
      if (t < tCoinContact) return [lerp(XHOV, xK, ramp(t, tPushW - 0.1, tCoinContact, 'inOut')), 0, 0];
      if (t < tLetsS) {
        let x = coinX(phi(t));
        // locked: pulled back, it stops against the hook (0.044 of play)
        x -= 0.044 * (ramp(t, tLocks + 0.05, tLocks + 0.22, 'inQuad') - ramp(t, tCoinT + 0.2, tCoinT + 0.5, 'inOut'));
        return [x, 0, 0];
      }
      return [lerp(xK, -3.4, ramp(t, tLetsS + 0.05, tOut + 0.45, 'inOut')), 0, 0];
    };
    const keyPos = (t) => { // nose centre x
      const xC = noseX(PH0);
      if (t < tPops) return noseX(Math.max(phi(t), -PH0));
      if (t < T.back) return lerp(xC, 3.4, ramp(t, tPops - 0.05, tPops + 0.4, 'outCubic'));
      if (t < tInB) return lerp(2.4, xC, ramp(t, T.back + 0.05, tInB - 0.05, 'inOut'));
      let x = noseX(phi(t));
      // locked: pulled back, it stops against the hook (0.07 of play)
      x += 0.07 * (ramp(t, tLocksS + 0.05, tLocksS + 0.22, 'inQuad') - ramp(t, cue('swap:key') + 0.15, cue('swap:key') + 0.45, 'inOut'));
      return x;
    };

    // ------------------------------------------------------------------ materials
    const M = {
      box: mat.plastic('#5b6272', 0.55), boxCut: mat.cut('#aab1be'), skin: mat.plastic('#5b6272', 0.55, { transparent: true }),
      ghost: mat.ghost(C.ghost, 0.035, 0.5), inner: mat.plastic('#343a46', 0.6), boxB: mat.plastic('#5b6272', 0.55),
      coin: mat.signal(C.hot, 0.06), key: mat.signal(C.cold, 0.06),
      lever: mat.steel(), pin: mat.darkSteel(), chrome: mat.steel(), grip: mat.plastic('#3a404c', 0.6), rubber: mat.rubber(),
    };
    M.lever.emissive = col(C.accent); M.lever.emissiveIntensity = 0;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const glowMat = (c = C.accent) => { const m = mat.glow(); m.color.copy(col(c)).multiplyScalar(2); m.opacity = 0; return m; };
    const shapeOf = (pts) => new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
    const rectShape = ([x0, y0, x1, y1]) => shapeOf([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]);

    // ================================================================== SET A: the lock box in section
    const setA = new THREE.Group(); scene.add(setA);
    const BOX = { x0: -1.55, x1: 1.75, y0: -0.62, y1: 1.08 };
    const solidRects = [
      [BOX.x0, 0.96, BOX.x1, BOX.y1],          // top
      [BOX.x0, 0.37, -1.43, 0.96],             // left wall above the coin slot
      [1.63, 0.16, BOX.x1, 0.96],              // right wall above the key slot
      [BOX.x0, BOX.y0, BOX.x1, -0.35],         // floor
      [0.62, -0.35, BOX.x1, -0.16],            // the key's ledge
      [-1.43, 0.37, -1.06, 0.45],              // passage ceiling, left
      [1.03, 0.37, 1.63, 0.45],                // passage ceiling, right
    ];
    const DZ = 0.27;
    const shellGeo = (() => { const g = new THREE.ExtrudeGeometry(solidRects.map(rectShape), { depth: DZ, bevelEnabled: false }); return g; })();
    const backShell = P.mesh(shellGeo, [M.boxCut, M.box]); backShell.position.z = -DZ; setA.add(backShell);
    const backPlate = P.box(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 0.05, M.inner, 0.02); backPlate.position.set((BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2, -DZ - 0.025); setA.add(backPlate);
    const frontShell = noShadow(P.mesh(shellGeo, M.ghost)); setA.add(frontShell);
    const frontSkin = P.box(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 0.05, M.skin, 0.02); frontSkin.position.set((BOX.x0 + BOX.x1) / 2, (BOX.y0 + BOX.y1) / 2, DZ + 0.025); frontSkin.castShadow = false; setA.add(frontSkin);
    const frontGlass = noShadow(P.box(BOX.x1 - BOX.x0, BOX.y1 - BOX.y0, 0.05, M.ghost, 0.02)); frontGlass.position.copy(frontSkin.position); setA.add(frontGlass);

    // the lever: a bar on the pin, a finger down into the passage, a hook at each end
    const leverOutline = [
      [-0.86, 0.065], [0.9, 0.065], [0.9, -0.065], [0.855, -0.065], [0.855, -0.27], [0.745, -0.27], [0.745, -0.065],
      [FW, -0.065], [FW, -0.72],
      ...Array.from({ length: 9 }, (_, k) => { const a = -Math.PI * (k + 1) / 10; return [FW * Math.cos(a), -0.72 + FW * Math.sin(a)]; }),
      [-FW, -0.72], [-FW, -0.065], [-0.74, -0.065], [-0.74, -0.45], [-0.86, -0.45],
    ];
    const LZ = 0.08;
    const leverGeo = (() => { const g = new THREE.ExtrudeGeometry(shapeOf(leverOutline), { depth: LZ, bevelEnabled: true, bevelThickness: 0.012, bevelSize: 0.012, bevelOffset: -0.012, bevelSegments: 2 }); g.translate(0, 0, -LZ / 2); return P.smoothExtrusion(g); })();
    const lever = new THREE.Group(); lever.position.set(0, PY, 0); setA.add(lever);
    lever.add(P.mesh(leverGeo, M.lever));
    const boss = P.mesh(new THREE.CylinderGeometry(0.12, 0.12, LZ + 0.03, 40), M.lever); boss.rotation.x = Math.PI / 2; lever.add(boss);
    const pinA = P.mesh(new THREE.CylinderGeometry(0.05, 0.05, 2 * DZ + 0.06, 24), M.pin); pinA.rotation.x = Math.PI / 2; pinA.position.set(0, PY, 0); setA.add(pinA);
    // the lever's glow outline (when it is named and when it tips)
    const leverGlow = new THREE.Mesh(new THREE.ShapeGeometry(shapeOf(leverOutline)), glowMat(C.accent)); leverGlow.position.z = LZ / 2 + 0.03; leverGlow.renderOrder = 9; lever.add(leverGlow);

    // the coin (orange), standing in the passage face-on
    const coin = new THREE.Group(); setA.add(coin);
    { const body = P.mesh(new THREE.CylinderGeometry(R, R, CT, 64), M.coin); body.rotation.x = Math.PI / 2; coin.add(body);
      for (const s of [-1, 1]) {
        const rim = P.mesh(new THREE.TorusGeometry(R - 0.025, 0.014, 10, 64), M.coin); rim.position.z = s * CT / 2; coin.add(rim);
        const ring = P.mesh(new THREE.TorusGeometry(R * 0.55, 0.01, 8, 48), M.coin); ring.position.z = s * CT / 2; coin.add(ring);
      } }

    // the key (blue): blade with a round nose and a notch on top, a head with a hole, and the chain
    const keyOutline = (() => {
      const pts = [];
      for (let k = 0; k <= 12; k++) { const a = Math.PI / 2 + Math.PI * k / 12; pts.push([KH * Math.cos(a), KH * Math.sin(a)]); }
      pts.push([1.85, -KH], [1.85, -0.24]);
      pts.push([2.35, -0.24], [2.45, -0.14], [2.45, 0.14], [2.35, 0.24], [1.85, 0.24], [1.85, KH]);
      pts.push([NOTCH[1], KH], [NOTCH[1], NOTCH[2]], [NOTCH[0], NOTCH[2]], [NOTCH[0], KH]);
      return pts;
    })();
    const KZ = 0.06;
    const keyGeo = (() => { const s = shapeOf(keyOutline); s.holes.push(new THREE.Path(P.circlePts(2.2, 0, 0.09, 32).map(([x, y]) => new THREE.Vector2(x, y))));
      const g = new THREE.ExtrudeGeometry(s, { depth: KZ, bevelEnabled: true, bevelThickness: 0.01, bevelSize: 0.01, bevelOffset: -0.01, bevelSegments: 2, curveSegments: 16 }); g.translate(0, 0, -KZ / 2); return P.smoothExtrusion(g); })();
    const keyA = new THREE.Group(); setA.add(keyA);
    keyA.add(P.mesh(keyGeo, M.key));
    // a short piece of chain from the head (rigid with the key)
    const linkGeo = new THREE.TorusGeometry(0.075, 0.018, 10, 28);
    { let x = 2.2, y = 0, a = -0.5;
      for (let i = 0; i < 7; i++) { const l = P.mesh(linkGeo, M.chrome); l.scale.set(1.5, 1, 1); l.position.set(x + Math.cos(a) * 0.13, y + Math.sin(a) * 0.13, 0); l.rotation.z = a; if (i % 2) l.rotation.x = Math.PI / 2; keyA.add(l); x += Math.cos(a) * 0.19; y += Math.sin(a) * 0.19; a -= 0.13; } }

    // status markers in set A: rings (red with a white core = locked, green = let go)
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 48);
    const makeRing = (r, c) => { const g = new THREE.Group(); const a = new THREE.Mesh(ringGeo(r, 0.022), glowMat(c)); const b = new THREE.Mesh(ringGeo(r, 0.008), glowMat('#ffffff')); a.renderOrder = 13; b.renderOrder = 14; g.add(a); if (c === C.stop) g.add(b); g.userData = { a, b: c === C.stop ? b : null, c }; return g; };
    const ringCoinLock = makeRing(0.16, C.stop), ringKeyFree = makeRing(0.17, C.go), ringKeyLock = makeRing(0.16, C.stop), ringCoinFree = makeRing(0.16, C.go);
    for (const r of [ringCoinLock, ringKeyFree, ringKeyLock, ringCoinFree]) setA.add(r);
    // arrows: the push (coin in), the key out, the key in, the coin out
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; m.opacity = 0; return m; };
    const mArrA = arrowMat(C.accent), mArrGo = arrowMat(C.go);
    const arrPush = P.arrow(mArrA, { shaft: 0.03, head: 0.09, headLength: 0.2 }), arrOut = P.arrow(mArrGo, { shaft: 0.03, head: 0.09, headLength: 0.2 });
    for (const a of [arrPush, arrOut]) { a.traverse((o) => { o.renderOrder = 12; }); setA.add(a); }

    // ================================================================== SET B: two trolleys parked in a row
    const BX = 24, BY = -2.2;
    const setB = new THREE.Group(); setB.position.set(BX, BY, 0); scene.add(setB);
    const UP = V3(0, 1, 0);
    const rodGeo = {};
    const rod = (parent, a, b, r, m = M.chrome) => {
      const A = V3(...a), B = V3(...b), d = B.clone().sub(A), L = d.length();
      if (!rodGeo[r]) rodGeo[r] = new THREE.CylinderGeometry(r, r, 1, 10);
      const o = P.mesh(rodGeo[r], m); o.scale.y = L; o.position.copy(A).add(B).multiplyScalar(0.5); o.quaternion.setFromUnitVectors(UP, d.normalize()); parent.add(o); return o;
    };
    const L3 = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
    const BOXB = { x: -1.55, y: 2.64, z: 0.3, w: 0.34, h: 0.22, d: 0.16 };
    const makeTrolley = () => {
      const g = new THREE.Group();
      const TB = (s) => [-1.32, 2.15, s * 0.62], TF = (s) => [1.3, 2.15, s * 0.52], BB = (s) => [-1.2, 1.3, s * 0.55], BF = (s) => [1.15, 1.3, s * 0.45];
      for (const s of [-1, 1]) {
        rod(g, TB(s), TF(s), 0.022); rod(g, BB(s), BF(s), 0.02);
        for (let k = 1; k < 12; k++) rod(g, L3(TB(s), TF(s), k / 12), L3(BB(s), BF(s), k / 12), 0.009);
        rod(g, L3(TB(s), BB(s), 0.45), L3(TF(s), BF(s), 0.45), 0.012);
      }
      rod(g, TB(-1), TB(1), 0.022); rod(g, TF(-1), TF(1), 0.022); rod(g, BB(-1), BB(1), 0.02); rod(g, BF(-1), BF(1), 0.02);
      for (let k = 1; k < 6; k++) { rod(g, L3(TF(-1), TF(1), k / 6), L3(BF(-1), BF(1), k / 6), 0.009); rod(g, L3(TB(-1), TB(1), k / 6), L3(BB(-1), BB(1), k / 6), 0.009); }
      for (let k = 1; k < 5; k++) rod(g, L3(BB(-1), BB(1), k / 5), L3(BF(-1), BF(1), k / 5), 0.008);
      // chassis and the handle frame
      for (const s of [-1, 1]) {
        rod(g, [-1.15, 0.32, s * 0.48], [1.05, 0.32, s * 0.42], 0.028);
        const fr = P.tube([[-1.15, 0.32, s * 0.48], [-1.22, 1.0, s * 0.56], [-1.33, 1.6, s * 0.6], [-1.55, 2.47, s * 0.62]], 0.03, M.chrome, { segments: 40 }); g.add(fr);
        rod(g, [1.05, 0.32, s * 0.42], [1.15, 1.3, s * 0.45], 0.022);
      }
      rod(g, [-1.15, 0.32, -0.48], [-1.15, 0.32, 0.48], 0.028); rod(g, [1.05, 0.32, -0.42], [1.05, 0.32, 0.42], 0.028);
      const wheels = [];
      for (const [x, z] of [[-1.05, 0.44], [-1.05, -0.44], [0.95, 0.38], [0.95, -0.38]]) {
        const w = P.mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 32), M.rubber); w.rotation.x = Math.PI / 2;
        const wg = new THREE.Group(); wg.position.set(x, 0.1, z); wg.add(w);
        const hub = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.08, 16), M.chrome); hub.rotation.x = Math.PI / 2; wg.add(hub);
        const spoke = P.box(0.14, 0.02, 0.065, M.grip, 0.005); wg.add(spoke);
        g.add(wg); wheels.push(wg);
        const fork = P.box(0.05, 0.2, 0.1, M.chrome, 0.01); fork.position.set(x, 0.22, z); g.add(fork);
      }
      // handle with grip
      const bar = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, 1.34, 24), M.chrome); bar.rotation.x = Math.PI / 2; bar.position.set(-1.55, 2.47, 0); g.add(bar);
      const grip = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 32), M.grip); grip.rotation.x = Math.PI / 2; grip.position.set(-1.55, 2.47, -0.12); g.add(grip);
      // the lock box on the handle: solid back half, glass front half
      const lb = new THREE.Group(); lb.position.set(BOXB.x, BOXB.y, BOXB.z); g.add(lb);
      const back = P.box(BOXB.w, BOXB.h, BOXB.d / 2, M.boxB, 0.03); back.position.z = -BOXB.d / 4; lb.add(back);
      const front = noShadow(P.box(BOXB.w, BOXB.h, BOXB.d / 2, M.ghost, 0.03)); front.position.z = BOXB.d / 4; lb.add(front);
      const foot = P.box(0.2, 0.08, 0.14, M.boxB, 0.02); foot.position.set(0, -0.13, 0); lb.add(foot);
      const coinB = new THREE.Group(); lb.add(coinB);
      { const b = P.mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.02, 40), M.coin); b.rotation.x = Math.PI / 2; coinB.add(b); }
      coinB.position.set(-0.04, 0.01, 0.0);
      g.userData = { wheels, lb, coinB };
      return g;
    };
    const trF = makeTrolley(), trR = makeTrolley();
    setB.add(trF, trR);
    // the front trolley's chain and key (in your trolley's lock, or hanging)
    const anchorF = V3(BOXB.x - 0.12, BOXB.y - 0.12, BOXB.z);     // under the front trolley's box (trolley-local = setB-local, F at x = 0)
    const CHL = 0.68, NL = 11;
    const linkGeoB = new THREE.TorusGeometry(0.03, 0.008, 8, 20);
    const linksB = Array.from({ length: NL }, () => { const l = P.mesh(linkGeoB, M.chrome); l.scale.set(1.5, 1, 1); setB.add(l); return l; });
    const keyB = new THREE.Group(); setB.add(keyB);
    { const s = shapeOf([[-0.17, -0.035], [-0.02, -0.035], [-0.02, -0.06], [0.1, -0.06], [0.1, 0.06], [-0.02, 0.06], [-0.02, 0.035], [-0.17, 0.035]]);
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.02, bevelEnabled: true, bevelThickness: 0.005, bevelSize: 0.005, bevelSegments: 1 }); g.translate(0, 0, -0.01);
      keyB.add(P.mesh(g, M.key)); }
    const XR0 = -0.95, TAUT = 0.17;
    // glow along the chain (part), the jam ring at your box (problem), the locked ring on the coin (twist)
    const chainGlow = new THREE.Mesh(new THREE.BufferGeometry(), glowMat(C.accent)); chainGlow.renderOrder = 10; setB.add(chainGlow);
    const ringJam = makeRing(0.1, C.stop), ringTw = makeRing(0.11, C.stop); setB.add(ringJam, ringTw);
    const mArrB = arrowMat(C.go); const arrRoll = P.arrow(mArrB, { shaft: 0.035, head: 0.1, headLength: 0.24 }); arrRoll.traverse((o) => { o.renderOrder = 12; }); setB.add(arrRoll);

    // your trolley along the row (x of its origin, setB-local)
    const bounce = (t, t0) => { const u = t - t0; return u < 0 ? 0 : 0.03 * Math.sin(Math.PI * Math.min(1, u / 0.2)) * Math.exp(-4 * u); };
    const tTaut = tCant - 0.05;
    const xRof = (t) => {
      if (t < T.problem) return XR0;
      if (t < T.push) return XR0 - TAUT * ramp(t, cue('problem:your') - 0.25, tTaut, 'inCubic') + bounce(t, tTaut);
      if (t < T.twist) return XR0 - TAUT - 2.2 * ramp(t, tYourP + 0.05, tFree + 0.55, 'inOut');
      return -6.3 + 0.35 * (1 - ramp(t, T.twist, tAnywhere + 0.6, 'outCubic'));
    };

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["THEN WHAT'S"], ['IT ', ['FOR?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 108, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 108 });
    const wpB = (o, x = 0, y = 0, z = 0) => () => o.localToWorld(V3(x, y, z));
    overlay.label({ text: 'Your trolley', color: C.accent, anchor: wpB(trR, -1.55, 2.47, -0.45), at: [300, 470], from: tYour - 0.05, to: tKey - 0.12 });
    overlay.label({ text: 'Key', color: C.cold, anchor: wpB(keyB, 0.06, 0, 0.02), at: [760, 520], from: tKey - 0.05, to: T.problem - 0.1 });
    overlay.label({ text: 'Coin', color: C.hot, anchor: wpB(coin, 0, 0.12, CT / 2), at: [250, 470], from: tCoin - 0.05, to: tShoves - 0.08 });
    overlay.label({ text: 'Lever', color: C.accent, anchor: wpB(lever, 0.35, 0.0, LZ / 2), at: [760, 440], from: tLever - 0.05, to: tLets - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_HOOK = { center: [-0.3, 0.22, 0], width: 4.6, az: -14, el: 10 };
    const B_WIDE = { center: [BX - 1.2, BY + 1.75, 0], width: 5.2, az: -38, el: 14 };
    const B_KEY = { center: [BX - 2.05, BY + 2.5, 0.3], width: 2.1, az: -26, el: 16 };
    const B_PROB = { center: [BX - 2.1, BY + 2.1, 0.2], width: 3.3, az: -14, el: 12 };
    const A_PUSH = { center: [-1.0, 0.2, 0], width: 3.4, az: -14, el: 10 };
    const A_TIP = { center: [0.05, 0.3, 0], width: 3.1, az: 10, el: 9 };
    const A_LOCK = { center: [-0.55, 0.2, 0], width: 2.3, az: -10, el: 8 };
    const A_POP = { center: [0.9, 0.2, 0], width: 3.4, az: 12, el: 9 };
    const B_FREE = { center: [BX - 2.4, BY + 1.6, 0], width: 4.8, az: -42, el: 13 };
    const A_BACK = { center: [0.75, 0.22, 0], width: 3.2, az: 14, el: 9 };
    const A_SWAP = { center: [-0.45, 0.25, 0], width: 3.6, az: -8, el: 9 };
    const B_TW = { center: [BX - 7.85, BY + 2.0, 0.2], width: 3.6, az: -30, el: 14 };
    const B_TW2 = { center: [BX - 7.85, BY + 2.6, 0.3], width: 1.5, az: -18, el: 12 };
    const shots = [
      [0, A_HOOK],
      [T.part - 0.2, { ...A_HOOK, az: -10, width: 4.35, center: [-0.2, 0.22, 0] }, 'outQuad'],
      ...whipOut(T.part, { ...A_HOOK, az: -10, width: 4.35, center: [-0.2, 0.22, 0] }, -40),
      ...whipIn(T.part, B_WIDE, 45),
      [tYour + 0.3, { ...B_WIDE, az: -32, width: 4.8 }, 'inOut'],
      [tKey + 0.35, B_KEY, 'inOut'],
      [T.problem, { ...B_KEY, az: -20, width: 2.0 }, 'inOut'],
      [tLockedP + 0.3, B_PROB, 'inOut'],
      [T.push - 0.2, { ...B_PROB, az: -6, width: 2.6 }, 'linear'],
      ...whipOut(T.push, { ...B_PROB, az: -6, width: 2.6 }, 40),
      ...whipIn(T.push, A_PUSH, -45),
      [tInP + 0.2, { ...A_PUSH, az: -8, width: 3.2, center: [-0.7, 0.22, 0] }, 'inOut'],
      [tLever, { ...A_TIP, az: 4 }, 'inOut'],
      [tKeyT + 0.2, { ...A_TIP, az: 12, width: 3.0 }, 'inOut'],
      [tSame + 0.1, A_LOCK, 'inOut'],
      [T.payoff, { ...A_LOCK, az: -4, width: 2.4 }, 'inOut'],
      [tPops + 0.2, A_POP, 'inOut'],
      [tYourP - 0.2, { ...A_POP, az: 16 }, 'linear'],
      ...whipOut(tYourP, { ...A_POP, az: 16 }, 40),
      ...whipIn(tYourP, B_FREE, -45),
      [T.back - 0.2, { ...B_FREE, az: -36, width: 4.6 }, 'linear'],
      ...whipOut(T.back, { ...B_FREE, az: -36, width: 4.6 }, 40),
      ...whipIn(T.back, A_BACK, -45),
      [tInB, { ...A_BACK, az: 8, width: 3.0 }, 'inOut'],
      [tOther, { ...A_TIP, az: 2, width: 3.1 }, 'inOut'],
      [T.swap + 0.3, { ...A_TIP, az: 8, center: [0.35, 0.25, 0], width: 2.8 }, 'inOut'],
      [tLetsS, A_SWAP, 'inOut'],
      [T.twist - 0.2, { ...A_SWAP, az: -14, width: 3.8 }, 'linear'],
      ...whipOut(T.twist, { ...A_SWAP, az: -14, width: 3.8 }, -40),
      ...whipIn(T.twist, B_TW, 45),
      [tStays - 0.1, { ...B_TW, az: -24, width: 3.2 }, 'inOut'],
      [tLockedT + 0.25, B_TW2, 'inOut'],
      [T.loop - 0.2, { ...B_TW2, az: -14, width: 1.4 }, 'linear'],
      ...whipOut(T.loop, { ...B_TW2, az: -14, width: 1.4 }, 40),
      ...whipIn(T.loop, { ...A_HOOK, az: -24, width: 5.1 }, -45),
      [T.end, A_HOOK, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const YEL = col(C.accent).multiplyScalar(2.0), GREEN = col(C.go).multiplyScalar(2.1), RED = col(C.stop).multiplyScalar(2.3);
    const show = (o, a) => { o.visible = a > 0.01; if (o.material) o.material.opacity = a; };
    const showRing = (r, a, boost = 0) => {
      r.visible = a > 0.01; const { a: m, b } = r.userData;
      m.material.opacity = 0.92 * a; m.material.color.copy(col(r.userData.c)).multiplyScalar(2.2 + boost);
      if (b) { b.material.opacity = 0.85 * a; b.material.color.set('#ffffff').multiplyScalar(1.6); }
    };
    const leverPt = (ph, a, s) => [a * Math.cos(ph) - s * Math.sin(ph), PY + a * Math.sin(ph) + s * Math.cos(ph)];
    // chain shape between two points with a given length (a sagging quadratic curve), pure
    const chainPts = (A, E) => {
      const d = A.distanceTo(E), sag = Math.sqrt(Math.max(0, CHL * CHL - d * d)) * 0.62;
      const Cc = A.clone().add(E).multiplyScalar(0.5).add(V3(0, -sag, 0));
      return (u) => { const a = (1 - u) * (1 - u), b = 2 * u * (1 - u), c = u * u; return V3(a * A.x + b * Cc.x + c * E.x, a * A.y + b * Cc.y + c * E.y, a * A.z + b * Cc.z + c * E.z); };
    };
    let chainGlowKey = '';

    function update(t) {
      const inA = inSetA(t);
      setA.visible = inA; setB.visible = !inA;
      stage.floor.position.y = inA ? -1.6 : BY;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tTaut, 0.025, 0.36) + shake(t, tLocks + 0.22, 0.02, 0.3) + shake(t, tLocksS + 0.22, 0.02, 0.3);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.6, sh.width * 0.9), [2.6, 6.0, 8.0]);

      if (inA) {
        // the glass move: the box's front nearly solid at frame 0, glass by 0.6 s, solid again for the loop
        const skinA = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 1.0, T.end, 'inOut');
        setOpacity(M.skin, skinA); M.skin.depthWrite = false; frontSkin.visible = skinA > 0.01;

        const ph = phi(t);
        lever.rotation.z = ph;
        const [cx, cy, cs] = coinPos(t);
        coin.position.set(cx, cy, 0); coin.rotation.y = cs;
        const kx = keyPos(t);
        keyA.position.set(kx, 0, 0);

        // the lever lights up when named and when it tips
        const lg = Math.max(window01(t, tLever - 0.1, tLever + 0.9, 0.15, 0.4), window01(t, tTips - 0.1, tTips + 0.8, 0.1, 0.4),
          window01(t, tTipsB - 0.1, tTipsB + 0.8, 0.1, 0.4));
        M.lever.emissiveIntensity = 0.45 * lg;
        show(leverGlow, 0.22 * lg); leverGlow.material.color.copy(YEL);
        M.coin.emissiveIntensity = 0.06 + 0.45 * pulse(t, tCoin + 0.15, 0.5) + 0.35 * pulse(t, cue('loop:coin') + 0.15, 0.5);
        M.key.emissiveIntensity = 0.06 + 0.4 * pulse(t, tKeyT + 0.1, 0.5) + 0.35 * pulse(t, tLoopKey + 0.1, 0.5);

        // rings: the coin locked (behind it, at the hook), the key let go (at its notch), then the reverse
        const hookL = leverPt(ph, -0.8, -0.38), hookR = leverPt(ph, 0.8, -0.2);
        const cl = t < tYourP ? window01(t, tLocks - 0.05, tYourP, 0.15, 0.2) : 0;
        ringCoinLock.position.set(hookL[0] + 0.02, 0.0, 0.12); showRing(ringCoinLock, cl, 0.8 * pulse(t, tLocks + 0.25, 0.4));
        const kf1 = t < tPops + 0.2 ? window01(t, tLets - 0.1, tPops + 0.2, 0.15, 0.2) : 0;
        ringKeyFree.position.set(kx + (NOTCH[0] + NOTCH[1]) / 2, 0.1, 0.12); showRing(ringKeyFree, kf1, 0.6 * pulse(t, tLets + 0.2, 0.4));
        const kl = t >= T.back ? window01(t, tLocksS - 0.05, tLetsS + 0.1, 0.15, 0.2) : 0;
        ringKeyLock.position.set(hookR[0], 0.05, 0.12); showRing(ringKeyLock, kl, 0.8 * pulse(t, tLocksS + 0.25, 0.4));
        const cf = t >= T.back ? window01(t, tLetsS - 0.1, T.twist - 0.05, 0.15, 0.2) : 0;
        ringCoinFree.position.set(hookL[0], 0.3, 0.12); showRing(ringCoinFree, cf, 0.6 * pulse(t, tLetsS + 0.2, 0.4));

        // arrows: push the coin in; the key out; push the key in; the coin out
        const aPush = t >= T.push && t < tYourP ? window01(t, tPushW - 0.15, tShoves - 0.05, 0.15, 0.2) : 0;
        const aKeyIn = t >= T.back && t < T.twist ? window01(t, tPushB - 0.15, tInB + 0.35, 0.15, 0.2) : 0;
        mArrA.opacity = 0.95 * Math.max(aPush, aKeyIn); mArrA.color.copy(YEL);
        if (aPush > 0.01) arrPush.setFromTo(V3(cx - 0.95, 0.55, 0.12), V3(cx - 0.25, 0.55, 0.12), ramp(t, tPushW - 0.15, tPushW + 0.2, 'outCubic'));
        else if (aKeyIn > 0.01) arrPush.setFromTo(V3(kx + 1.2, -0.38, 0.12), V3(kx + 0.45, -0.38, 0.12), ramp(t, tPushB - 0.15, tPushB + 0.2, 'outCubic'));
        else arrPush.visible = false;
        const aKeyOut = t >= T.push && t < tYourP ? window01(t, tPops - 0.1, tYourP, 0.12, 0.15) : 0;
        const aCoinOut = t >= T.back && t < T.twist ? window01(t, tLetsS + 0.05, T.twist - 0.05, 0.15, 0.2) : 0;
        mArrGo.opacity = 0.95 * Math.max(aKeyOut, aCoinOut); mArrGo.color.copy(GREEN);
        if (aKeyOut > 0.01) arrOut.setFromTo(V3(1.0, 0.5, 0.12), V3(1.9, 0.5, 0.12), ramp(t, tPops - 0.1, tPops + 0.3, 'outCubic'));
        else if (aCoinOut > 0.01) arrOut.setFromTo(V3(-0.9, 0.55, 0.12), V3(-1.9, 0.55, 0.12), ramp(t, tLetsS + 0.05, tLetsS + 0.45, 'outCubic'));
        else arrOut.visible = false;
      } else {
        // ---------------- set B
        const xR = xRof(t);
        trR.position.x = xR; trF.visible = t < T.twist;
        for (const w of trR.userData.wheels) w.rotation.z = -(xR - XR0) / 0.1;
        // coin in your lock once you have taken the trolley
        trR.userData.coinB.visible = t >= tYourP; trF.userData.coinB.visible = false;
        // the key: in your lock (part, problem), hanging from the front trolley's chain (payoff, twist)
        const slot = V3(xR + BOXB.x + BOXB.w / 2, BOXB.y, BOXB.z);
        let keyTip, keyRot;
        if (t < T.push) { keyB.position.set(slot.x + 0.06, slot.y, slot.z); keyB.rotation.set(0, 0, 0); keyTip = V3(slot.x + 0.06 + 0.1, slot.y, slot.z); }
        else {
          const sw = 0.25 * Math.exp(-2.5 * Math.max(0, t - tYourP)) * Math.sin(7 * Math.max(0, t - tYourP));
          keyRot = Math.PI / 2 + sw;
          keyTip = anchorF.clone().add(V3(-Math.sin(sw) * CHL, -Math.cos(sw) * CHL, 0));
          keyB.rotation.set(0, 0, keyRot);
          // the key hangs below its head: its local +x (the head end) points up along the chain
          keyB.position.copy(keyTip).add(V3(Math.sin(sw) * 0.1, -Math.cos(sw) * 0.1, 0));
        }
        keyB.visible = t < T.twist;
        const curve = chainPts(anchorF, keyTip);
        for (let i = 0; i < NL; i++) {
          const u = (i + 0.5) / NL, p = curve(u), q = curve(Math.min(1, u + 0.02)), r0 = curve(Math.max(0, u - 0.02));
          const l = linksB[i]; l.visible = t < T.twist; l.position.copy(p);
          const dir = q.sub(r0).normalize();
          l.rotation.set(0, 0, Math.atan2(dir.y, dir.x)); if (i % 2) l.rotateX(Math.PI / 2);
        }
        // the chain lit up (part): rebuild its glow tube only when the shape changes
        const cgA = t < T.push ? window01(t, tKey - 0.1, T.problem + 0.2, 0.2, 0.3) : 0;
        if (cgA > 0.01) {
          const keyStr = `${keyTip.x.toFixed(3)},${keyTip.y.toFixed(3)}`;
          if (keyStr !== chainGlowKey) {
            chainGlowKey = keyStr; chainGlow.geometry.dispose();
            const pts = Array.from({ length: 16 }, (_, i) => curve(i / 15).add(V3(0, 0, 0.05)));
            chainGlow.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.014, 8, false);
          }
        }
        show(chainGlow, 0.85 * cgA); chainGlow.material.color.copy(YEL).multiplyScalar(1 + 0.4 * pulse(t, tFront, 0.5));
        M.key.emissiveIntensity = 0.06 + 0.6 * pulse(t, tKey + 0.15, 0.5);
        // the jam: the chain goes tight and your trolley stops
        const jA = t >= T.problem && t < T.push ? window01(t, tTaut, T.push - 0.05, 0.1, 0.2) : 0;
        ringJam.position.set(slot.x + 0.02, slot.y, slot.z + 0.12); showRing(ringJam, jA, 0.8 * pulse(t, tTaut + 0.05, 0.4));
        // the roll away (payoff): a green arrow along the floor
        const aR = t >= tYourP && t < T.back ? window01(t, tYourP + 0.05, T.back, 0.15, 0.15) : 0;
        mArrB.opacity = 0.95 * aR; mArrB.color.copy(GREEN);
        if (aR > 0.01) arrRoll.setFromTo(V3(xR - 1.4, 0.04, 0.75), V3(xR - 2.3, 0.04, 0.75), ramp(t, tYourP + 0.05, tFree, 'outCubic'));
        else arrRoll.visible = false;
        // the coin, locked inside a trolley left alone (twist)
        const tw = t >= T.twist ? window01(t, tStays - 0.1, T.loop + 0.1, 0.15, 0.2) : 0;
        ringTw.position.set(xR + BOXB.x - 0.04, BOXB.y + 0.01, BOXB.z + 0.12); ringTw.scale.setScalar(1); showRing(ringTw, tw, 0.8 * pulse(t, tLockedT + 0.2, 0.4));
        M.coin.emissiveIntensity = 0.06 + 0.5 * (t >= T.twist ? window01(t, cue('twist:coin') - 0.1, T.loop, 0.15, 0.2) : 0);
        trR.userData.coinB.scale.setScalar(1);
      }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    cutWhoosh(T.part);
    SND(tYour + 0.05, 'pop', -12);
    SND(tKey + 0.05, 'pop', -12, { pitch: 1.15 });
    SND(cue('problem:your') - 0.2, 'slide', -15, { dur: tTaut - cue('problem:your') + 0.2 });
    SND(tTaut, 'thunk', -9, { pitch: 0.9 });
    SND(tLeave + 0.25, 'buzz', -15);
    cutWhoosh(T.push);
    SND(tPushW - 0.05, 'slide', -15, { dur: tCoinContact - tPushW });
    SND(tCoinContact, 'click', -11);
    SND(tCoin + 0.05, 'pop', -12);
    SND(tShoves + 0.05, 'turn', -15, { dur: 0.35 });
    SND(tLever + 0.05, 'pop', -12, { pitch: 1.15 });
    SND(tTips + 0.3, 'clunk', -10);
    SND(tLets + 0.2, 'tick', -14, { pitch: 1.2 });
    SND(tLocks + 0.22, 'thunk', -11, { pitch: 1.1 });
    SND(tPops + 0.02, 'slide', -15, { dur: 0.35 });
    SND(tPops + 0.4, 'click', -12, { pitch: 1.2 });
    cutWhoosh(tYourP);
    SND(tYourP + 0.05, 'slide', -16, { dur: 1.0 });
    SND(tFree + 0.3, 'ding', -9);
    cutWhoosh(T.back);
    SND(T.back + 0.1, 'slide', -15, { dur: tInB - T.back - 0.1 });
    SND(tInB - 0.05, 'click', -11, { pitch: 0.95 });
    SND(tTipsB + 0.3, 'clunk', -10);
    SND(tLocksS + 0.22, 'thunk', -11, { pitch: 1.0 });
    SND(tLetsS + 0.1, 'slide', -15, { dur: 0.6 });
    SND(tOut + 0.3, 'ding', -10, { pitch: 1.1 });
    cutWhoosh(T.twist);
    SND(T.twist + 0.05, 'slide', -18, { dur: 0.8 });
    SND(tLockedT + 0.25, 'buzz', -15);
    cutWhoosh(T.loop);
    SND(T.loop + 0.1, 'slide', -19, { dur: T.end - T.loop - 0.3 });
    sounds.sort((a, b) => a.t - b.t);

    return { update, sounds };
  },
};
