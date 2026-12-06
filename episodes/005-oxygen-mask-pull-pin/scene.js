// Episode 005 — the airliner oxygen mask: your tug fires a chemical oxygen generator.
// Two "sets" share the stage and are joined by whip-pans:
//   unit — the overhead panel, sliced: the steel canister (the generator) with its solid core, the firing head at
//          its left end, the release pin and its lanyard, the hose down to the dropped mask and its limp bag.
//   head — the firing head close up, sliced: the spring-loaded striker held back by the release pin through its
//          cross-hole, the percussion cap in the canister's end wall, the start of the core.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    let lastT = 0;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, striker: cue('striker') - 0.08, tug: cue('tug') - 0.08,
      snap: cue('snap') - 0.05, front: cue('front') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08,
      loop: cue('loop') - 0.05, end: duration,
    };
    const tPull = cue('hook:pull') - 0.05;
    const tHose = cue('part:hose') - 0.05;
    const tCan = cue('part:canister') - 0.08;
    const tGen = cue('part:generator') - 0.1;
    const tNo = cue('problem:no') - 0.05;
    const tTank = cue('problem:tank') + 0.05;
    const tBlock = cue('problem:solid') - 0.05;
    const tWait = cue('problem:waiting') - 0.05;
    const tSpring = cue('striker:springloaded') - 0.05;
    const tStriker = cue('striker:striker') - 0.08;
    const tHeld = cue('striker:held') - 0.05;
    const tPin = cue('striker:pin') - 0.08;
    const tTug = cue('tug:tug') - 0.05;
    const tLanyard = cue('tug:lanyard') - 0.08;
    const tYank = cue('tug:yanks') - 0.1;                       // whip to the head; the pin starts to slide
    const tSnapW = cue('snap:snap') - 0.02;                     // the pin clears the striker, which snaps home
    const tClear = tSnapW - 0.03;
    const tHit = tSnapW + 0.06;
    const tCap = cue('snap:cap') - 0.08;
    const tFlash = cue('snap:flash') - 0.05;
    const tLights = cue('snap:lights') - 0.05;
    const tCreeps = cue('front:creeps') - 0.05;
    const tBreak = cue('front:breaking') - 0.05;
    const tSodium = cue('front:sodium') - 0.08;
    const tOxy = cue('payoff:oxygen') - 0.08;
    const tMaskW = cue('payoff:mask') + 0.1;
    const tBag = cue('twist:bag') - 0.08;
    const tNever = cue('twist:never') - 0.05;
    const tFlows = cue('twist:oxygen') - 0.05;
    const tTwelve = cue('twist:twelve') - 0.05;
    const tDrop = cue('loop:drop') - 0.05;                      // the mask drops out of the panel again
    const DROP_FALL = 0.3;

    const setAt = (t) => (t < T.striker ? 'unit' : t < T.tug ? 'head' : t < tYank ? 'unit' : t < T.front ? 'head' : 'unit');

    // ------------------------------------------------------------------ the story's state
    // the release pin: 0 home .. 1 fully out (it clears the striker's cross-hole at 0.4, exactly at tClear)
    const PIN_CLEAR = 0.4;
    const pinOut = (t) => {
      if (t >= T.loop) return 0;
      if (t < tYank + 0.05) return 0;
      if (t < tClear) return PIN_CLEAR * ramp(t, tYank + 0.05, tClear, 'inQuad');
      return PIN_CLEAR + (1 - PIN_CLEAR) * ramp(t, tClear, tClear + 0.18, 'linear');
    };
    // the striker: 0 cocked .. 1 on the cap (a fast snap; a pure function of time)
    const strike = (t) => (t >= T.loop ? 1 - ramp(t, T.loop + 0.1, T.loop + 0.6) : ramp(t, tSnapW, tHit, 'inQuad'));
    // the reaction: where the hot front is along the core (0 at the lit end .. 1 the far end); -1 = not lit
    const lit = (t) => t >= tLights && t < T.loop + 0.5;
    const frontU = (t) => {
      if (t < tLights) return 0;
      const u = 0.02 + 0.06 * ramp(t, tLights, T.front, 'outCubic') + 0.33 * ramp(t, tCreeps - 0.2, T.loop, 'linear');
      return t < T.loop ? u : u * (1 - ramp(t, T.loop, T.loop + 0.5));
    };
    const reactGlow = (t) => (t < tLights ? 0 : ramp(t, tLights, tLights + 0.4) * (1 - ramp(t, T.loop, T.loop + 0.5)));
    // oxygen inside the canister and in the hose (0..1 of the path shown)
    const oxyCan = (t) => (t < tBreak ? 0 : ramp(t, tBreak, tOxy, 'linear') * (1 - ramp(t, T.loop, T.loop + 0.35)));
    const oxyHose = (t) => (t < tOxy ? 0 : t < T.loop ? ramp(t, tOxy, tMaskW, 'linear') : 1 - ramp(t, T.loop, T.loop + 0.35));

    // the mask: hanging (and bouncing after its drop), pulled toward you, stowed again in the loop, dropped
    const MS = 1.45;
    const HANG = V3(-0.2, -0.42, 0.18), PULLED = V3(-0.08, -0.74, 0.52), STOW = V3(-0.25, 0.44, 0.0);
    const tDropEnd = tDrop + DROP_FALL;
    const bounce = (ph) => ({
      y: -0.1 * Math.exp(-1.5 * ph) * Math.sin(7.5 * ph),
      x: 0.06 * Math.exp(-0.9 * ph) * Math.sin(4.2 * ph),
      rz: 0.16 * Math.exp(-0.9 * ph) * Math.sin(4.2 * ph + 0.4),
    });
    const maskPose = (t) => {
      const p = new THREE.Vector3(); let rz = 0;
      if (t < tTug || t >= tDropEnd) {
        const ph = t >= tDropEnd ? t - tDropEnd : t + (T.end - tDropEnd);
        const b = bounce(ph);
        p.copy(HANG); p.x += b.x; p.y += b.y; rz = b.rz;
        return { p, rz, pulled: 0 };
      }
      if (t < T.loop) {
        const u = ramp(t, tTug, tTug + 0.5, 'outCubic');
        p.copy(HANG).lerp(PULLED, u);
        return { p, rz: 0, pulled: u };
      }
      if (t < tDrop) { p.copy(PULLED).lerp(STOW, ramp(t, T.loop + 0.05, tDrop - 0.05, 'inOut')); return { p, rz: 0, pulled: 0 }; }
      p.copy(STOW).lerp(HANG, ramp(t, tDrop, tDropEnd, 'inQuad'));
      return { p, rz: 0, pulled: 0 };
    };

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const SHELL = '#8e96a3', SHELL_CUT = '#b9c0cb';
    const M = {
      shell: withClip(mat.metal(SHELL, 0.38), clipBack),
      shellInner: withClip(new THREE.MeshStandardMaterial({ color: col('#4a505c'), metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      shellFront: withClip(mat.metal(SHELL, 0.38, { transparent: true }), clipFront),
      shellGlass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      shellCut: mat.cut(SHELL_CUT),
      steel: mat.steel(),
      darkSteel: mat.darkSteel(),
      panel: mat.plastic('#3a4150', 0.7),
      panelFront: mat.plastic('#596172', 0.7, { transparent: true }),
      panelGlass: mat.ghost(C.ghost, 0.03, 0.4),
      housing: mat.metal('#9aa2ae', 0.35),
      housingCut: mat.cut('#c3c9d2'),
      housingGlass: mat.ghost(C.ghost, 0.03, 0.42),
      brass: mat.brass(),
      cord: mat.plastic('#e9e4d6', 0.6),
      hose: mat.glass('#dff1ff', 0.32),
      cup: mat.plastic('#eef0f3', 0.4, { transparent: true, opacity: 0.94 }),
      strap: mat.plastic('#c8ccd3', 0.6),
      bag: mat.glass('#d8ecff', 0.2),
    };
    M.shell.side = THREE.DoubleSide; M.shellFront.side = THREE.DoubleSide;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const xCyl = P.axisCylinder;
    const rect = (x0, y0, x1, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    // a sliced block: back half solid (z -d..0) with a cut face at z = 0
    const slab = (x0, y0, x1, y1, d, mSide, mCut) => {
      const m = P.extrude(rect(x0, y0, x1, y1), d, [mCut, mSide], { bevel: 0, center: false });
      m.position.z = -d; return m;
    };
    const lathe = (pts, m, seg = 64) => P.mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), m);
    const signalMat = (color, metal = 0) => { const m = mat.signal(color, 0); if (metal) { m.metalness = metal; m.roughness = 0.32; } return m; };
    const glowRing = (r, tube) => { const m = mat.glow(); const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 64), m); o.renderOrder = 14; return { o, m }; };

    // ------------------------------------------------------------------ the core: unburnt chlorate, burnt residue, hot front
    function makeCore(parent, x0, x1, r, y) {
      const unMat = signalMat('#efeadf'); unMat.roughness = 0.75; unMat.emissive = col(C.accent);
      const burntMat = mat.plastic('#8f877b', 0.85); burntMat.emissive = col(C.hot); burntMat.emissiveIntensity = 0;
      const un = xCyl(r, 0, 1, unMat); parent.add(un);
      const burnt = xCyl(r * 0.985, 0, 1, burntMat); parent.add(burnt);
      const frontMat = mat.emissive(C.hot, 2.1); frontMat.transparent = true;
      const front = noShadow(xCyl(r * 1.04, -0.5, 0.5, frontMat, { seg: 64 })); front.renderOrder = 9; parent.add(front);
      const haloMat = mat.ghost(C.hot, 0.08, 0.9);
      const halo = noShadow(xCyl(r * 1.16, -0.5, 0.5, haloMat, { seg: 64 })); halo.renderOrder = 10; parent.add(halo);
      [un, burnt, front, halo].forEach((m) => { m.position.y = y; });
      const set = (u, glow) => {          // u = front position 0..1 along the core; glow 0..1
        const xf = lerp(x0, x1, u);
        const showBurnt = glow > 0.001 && u > 0.004;
        burnt.visible = showBurnt; front.visible = showBurnt || glow > 0.001; halo.visible = front.visible;
        if (showBurnt) { burnt.scale.y = Math.max(1e-3, xf - x0); burnt.position.x = (x0 + xf) / 2; }
        un.scale.y = Math.max(1e-3, x1 - xf); un.position.x = (xf + x1) / 2;
        front.scale.y = 0.05 * r / 0.2; front.position.x = xf; halo.scale.y = 0.09 * r / 0.2; halo.position.x = xf;
        frontMat.opacity = glow; haloMat.uniforms.uOpacity.value = 0.08 * glow; haloMat.uniforms.uRim.value = 0.9 * glow;
        burntMat.emissiveIntensity = 0.35 * glow;
      };
      return { un, unMat, burnt, burntMat, front, frontMat, set };
    }

    // ================================================================== UNIT SET (the overhead panel)
    const unit = new THREE.Group(); scene.add(unit);
    const CY = 0.85, R = 0.28, RI = 0.25, X0 = -1.15, X1 = 0.95;
    const RC = 0.2, CX0 = -1.0, CX1 = 0.84;
    // the panel box (ceiling unit): back wall, top, ends; open below; front face fades to glass
    const BX0 = -1.68, BX1 = 1.22, BY0 = 0.4, BY1 = 1.32, BZ = 0.42;
    { const b = P.box(BX1 - BX0, BY1 - BY0, 0.05, M.panel, 0.01); b.position.set((BX0 + BX1) / 2, (BY0 + BY1) / 2, -BZ); unit.add(b); }
    { const b = P.box(BX1 - BX0, 0.06, 2 * BZ, M.panel, 0.01); b.position.set((BX0 + BX1) / 2, BY1, 0); unit.add(b); }
    for (const x of [BX0, BX1]) { const b = P.box(0.06, BY1 - BY0, 2 * BZ, M.panel, 0.01); b.position.set(x, (BY0 + BY1) / 2, 0); unit.add(b); }
    for (const [x0, x1] of [[BX0, -0.85], [0.55, BX1]]) { const b = P.box(x1 - x0, 0.05, 2 * BZ, M.panel, 0.01); b.position.set((x0 + x1) / 2, BY0, 0); unit.add(b); }
    const boxFront = P.box(BX1 - BX0, BY1 - BY0, 0.03, M.panelFront, 0.01); boxFront.position.set((BX0 + BX1) / 2, (BY0 + BY1) / 2, BZ); noShadow(boxFront); unit.add(boxFront);
    { const g = noShadow(P.box(BX1 - BX0 + 0.02, BY1 - BY0 + 0.02, 2 * BZ + 0.02, M.panelGlass, 0.02)); g.position.set((BX0 + BX1) / 2, (BY0 + BY1) / 2, 0); unit.add(g); }

    // the canister, sliced
    const canG = new THREE.Group(); canG.position.y = CY; unit.add(canG);      // a pure y-shift keeps the z = 0 plane
    canG.add(xCyl(R, X0, X1, M.shell, { open: true }));
    canG.add(xCyl(RI, X0, X1, M.shellInner, { open: true }));
    const canFront = xCyl(R, X0, X1, M.shellFront); canG.add(canFront);
    canG.add(noShadow(xCyl(R, X0, X1, M.shellGlass)));
    canG.add(P.cutFace([[X0, -R, X1, -RI], [X0, RI, X1, R], [X0, -RI, X0 + 0.05, RI], [X1 - 0.05, -RI, X1, -0.06], [X1 - 0.05, 0.06, X1, RI]], M.shellCut, 0.001));
    for (const [a, b] of [[X0, X0 + 0.05], [X1 - 0.05, X1]]) canG.add(xCyl(R, a, b, M.shell));
    // canister glow ring for "look here"
    const canRimMat = mat.ghost(C.accent, 0, 0);
    { const g = noShadow(xCyl(R * 1.06, X0 - 0.02, X1 + 0.02, canRimMat)); g.renderOrder = 11; canG.add(g); }
    // the core
    const uCore = makeCore(unit, CX0, CX1, RC, CY);
    // the ghost "tank of gas" that is not there
    const tankMat = mat.ghost('#cfe2ff', 0.05, 0.75);
    const tank = new THREE.Group(); unit.add(tank);
    {
      const prof = [[0, -0.86], [0.12, -0.84], [0.2, -0.76], [0.225, -0.62], [0.225, 0.58], [0.2, 0.7], [0.12, 0.77], [0.06, 0.78], [0.06, 0.88], [0, 0.88]];
      const m = noShadow(lathe(prof, tankMat, 48)); m.rotation.z = -Math.PI / 2; m.position.set(-0.08, CY, 0.0); m.renderOrder = 12; tank.add(m);
    }
    const barMat = mat.emissive(C.stop, 1.8); barMat.transparent = true; barMat.depthTest = false;
    const barCoreMat = mat.emissive('#ffffff', 1.3); barCoreMat.transparent = true; barCoreMat.depthTest = false;
    const bar = new THREE.Group(); bar.position.set(-0.08, CY, 0.35); bar.rotation.z = 0.42; unit.add(bar);
    { const a = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.075, 0.01), barMat); a.renderOrder = 15; bar.add(a);
      const b = new THREE.Mesh(new THREE.BoxGeometry(0.94, 0.025, 0.01), barCoreMat); b.position.z = 0.006; b.renderOrder = 16; bar.add(b); }
    // the firing head on the left end, the release pin below it, the outlet on the right
    const headMat = signalMat('#9aa2ae', 0.8);
    const uHead = P.box(0.3, 0.36, 0.3, headMat, 0.03); uHead.position.set(-1.3, 0.85, 0); unit.add(uHead);
    const uPinG = new THREE.Group(); unit.add(uPinG);
    { const p = P.pin(0.022, 0.2, M.steel); p.position.y = 0.56; uPinG.add(p);
      const ring = P.mesh(new THREE.TorusGeometry(0.045, 0.011, 10, 32), M.steel); ring.position.y = 0.43; uPinG.add(ring); }
    const UPIN = V3(-1.3, 0.0, 0.0);
    { const o = P.cylinder(0.035, 0.12, M.steel); o.position.set(0.72, CY - R - 0.05, 0); unit.add(o); }
    const OUTLET = V3(0.72, CY - R - 0.11, 0);

    // the hose (rebuilt each frame, it follows the mask) and the lanyard
    const hoseCurve = new THREE.CatmullRomCurve3([OUTLET.clone(), V3(0.7, 0.2, 0), V3(0.4, -0.2, 0.1), V3(0.05, -0.5, 0.15), V3(-0.05, -0.6, 0.18)], false, 'catmullrom', 0.5);
    const hose = P.mesh(new THREE.BufferGeometry(), M.hose); hose.renderOrder = 6; noShadow(hose); unit.add(hose);
    const lanCurve = new THREE.CatmullRomCurve3([V3(), V3(), V3()], false, 'catmullrom', 0.5);
    const lanyardMat = signalMat('#e9e4d6'); lanyardMat.emissive = col(C.accent);
    const lanyard = P.mesh(new THREE.BufferGeometry(), lanyardMat); unit.add(lanyard);
    // the mask: a cup on its strap, the limp reservoir bag below it
    const maskG = new THREE.Group(); maskG.scale.setScalar(MS); unit.add(maskG);
    const cupG = new THREE.Group(); cupG.rotation.x = -0.85; maskG.add(cupG);
    { const prof = [[0.18, -0.02], [0.185, 0.0], [0.17, 0.05], [0.14, 0.12], [0.09, 0.17], [0.04, 0.19], [0.0, 0.195]];
      const outer = lathe(prof, M.cup, 48); outer.material.side = THREE.DoubleSide; cupG.add(outer);
      const rimO = P.mesh(new THREE.TorusGeometry(0.18, 0.016, 10, 48), M.cup); rimO.rotation.x = Math.PI / 2; rimO.position.y = -0.01; cupG.add(rimO);
      const valve = P.cylinder(0.035, 0.06, M.strap); valve.position.y = 0.21; cupG.add(valve); }
    // the bag: a soft, crumpled pouch (displaced deterministically)
    const bagG = new THREE.Group(); bagG.position.set(0.0, -0.13, 0.04); maskG.add(bagG);
    {
      const geo = new THREE.SphereGeometry(0.17, 40, 28);
      const pos = geo.attributes.position, v = new THREE.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        const n = 0.018 * Math.sin(v.x * 37 + v.y * 23) + 0.014 * Math.sin(v.y * 51 - v.z * 29) + 0.01 * Math.sin(v.z * 61 + v.x * 17);
        v.multiplyScalar(1 + n / 0.17);
        v.set(v.x * 0.95, v.y * 1.55 - 0.24 + 0.08 * v.x * v.x, v.z * 0.32);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      geo.computeVertexNormals();
      const bag = P.mesh(geo, M.bag); bag.renderOrder = 7; noShadow(bag); bagG.add(bag);
      const neck = P.cylinder(0.04, 0.08, M.bag); neck.position.y = 0.02; neck.renderOrder = 7; bagG.add(neck);
    }
    const bagRimMat = mat.ghost(C.accent, 0, 0);
    { const g = new THREE.Mesh(bagG.children[0].geometry, bagRimMat); g.scale.setScalar(1.06); g.renderOrder = 13; bagG.add(g); }
    const BAG_PORT = V3(0.13, -0.24, 0.04);                     // where the hose joins the bag (mask space)
    const LAN_ATT = V3(0.1, -0.06, 0.0);                        // where the lanyard is tied (mask space)
    // the "pull" arrow (hook) and the green ring around the mask (twist)
    const pullMat = mat.emissive(C.accent, 2.0); pullMat.transparent = true; pullMat.depthTest = false;
    const pullArrow = P.arrow(pullMat, { shaft: 0.022, head: 0.06, headLength: 0.12 }); pullArrow.renderOrder = 15; unit.add(pullArrow);
    const maskRing = glowRing(0.42, 0.016); maskRing.o.rotation.x = -0.25; unit.add(maskRing.o);
    // oxygen inside the canister (along the top and bottom gaps to the outlet) and down the hose
    const canFlowCurves = [
      new THREE.CatmullRomCurve3([V3(CX0, CY + 0.225, 0.02), V3(0.0, CY + 0.226, 0.02), V3(0.86, CY + 0.2, 0.02), V3(0.9, CY, 0.02), V3(0.86, CY - 0.2, 0.02), V3(0.72, CY - 0.24, 0.0), OUTLET.clone()], false, 'catmullrom', 0.3),
      new THREE.CatmullRomCurve3([V3(CX0, CY - 0.225, 0.02), V3(-0.2, CY - 0.226, 0.02), V3(0.55, CY - 0.226, 0.02), V3(0.7, CY - 0.24, 0.0), OUTLET.clone()], false, 'catmullrom', 0.3),
    ];
    const CAN_FLOW0 = canFlowCurves.map((c) => c.points[0].x);
    const canFlows = canFlowCurves.map((c) => { const f = P.flow(c, { count: 16, size: 0.022, color: C.air, intensity: 2.1 }); f.renderOrder = 9; unit.add(f); return f; });
    const hoseFlow = P.flow(hoseCurve, { count: 22, size: 0.026, color: C.air, intensity: 2.2 }); hoseFlow.renderOrder = 9; unit.add(hoseFlow);

    // ================================================================== HEAD SET (the firing head close up)
    const head = new THREE.Group(); scene.add(head);
    const HD = 0.5;                                  // depth of the back half
    const PINX = -0.45, PINR = 0.05, BORE = 0.18;
    // housing pieces (sliced at z = 0): slabs below and above the bore, split by the pin hole, the end wall
    for (const [x0, y0, x1, y1] of [[-1.6, -0.55, PINX - 0.06, -BORE], [PINX + 0.06, -0.55, 0.2, -BORE], [-1.6, BORE, PINX - 0.06, 0.55], [PINX + 0.06, BORE, 0.2, 0.55], [PINX - 0.06, 0.4, PINX + 0.06, 0.55], [-1.6, -BORE, -1.45, BORE]]) {
      head.add(slab(x0, y0, x1, y1, HD, M.housing, M.housingCut));
    }
    // inner walls of the bore and the pin hole (half cylinders behind the cut)
    const hInner = withClip(new THREE.MeshStandardMaterial({ color: col('#5a616d'), metalness: 0.6, roughness: 0.55, side: THREE.DoubleSide }), clipBack);
    head.add(xCyl(BORE, -1.45, 0.2, hInner, { open: true }));
    for (const [y0, y1] of [[-0.55, -BORE], [BORE, 0.4]]) { const c = P.cylinder(0.06, y1 - y0, hInner, { open: true }); c.position.set(PINX, (y0 + y1) / 2, 0); head.add(c); }
    { const g = noShadow(P.box(1.8, 1.1, HD, M.housingGlass, 0.03)); g.position.set(-0.7, 0, HD / 2); head.add(g); }
    // the canister: end wall with the cap, shell (sliced), core
    const HR = 0.66, HRI = 0.6, HX0 = 0.2, HX1 = 2.8;
    const hShell = new THREE.Group(); head.add(hShell);
    hShell.add(xCyl(HR, HX0, HX1, M.shell, { open: true }));
    hShell.add(xCyl(HRI, HX0, HX1, M.shellInner, { open: true }));
    hShell.add(noShadow(xCyl(HR, HX0, HX1, M.shellGlass)));
    hShell.add(P.cutFace([[HX0, -HR, HX1, -HRI], [HX0, HRI, HX1, HR], [HX0, -HRI, HX0 + 0.1, -0.08], [HX0, 0.08, HX0 + 0.1, HRI]], M.shellCut, 0.001));
    hShell.add(xCyl(HR, HX0, HX0 + 0.1, M.shell));
    const capMat = signalMat(C.brass, 0.8); capMat.emissive = col(C.accent);
    const cap = xCyl(0.075, HX0 - 0.01, HX0 + 0.12, capMat, { seg: 40 }); head.add(cap);
    const hCore = makeCore(head, HX0 + 0.16, HX1 - 0.02, 0.52, 0);
    // the striker (blue, the coded part): flange, rod with a cross-hole for the pin, point
    const strikerMat = signalMat(C.cold); strikerMat.roughness = 0.35;
    const strikerG = new THREE.Group(); head.add(strikerG);
    strikerG.add(xCyl(0.15, -1.0, -0.92, strikerMat));
    strikerG.add(xCyl(0.075, -0.92, -0.22, strikerMat));
    { const tip = P.mesh(new THREE.ConeGeometry(0.075, 0.12, 32), strikerMat); tip.rotation.z = -Math.PI / 2; tip.position.x = -0.16; strikerG.add(tip); }
    const STROKE = 0.29;                            // the point travels from -0.10 to the cap face at 0.19
    // the spring between the end wall and the flange
    const springMat = signalMat('#c9ced6', 0.9); springMat.emissive = col(C.accent);
    const spring = P.spring({ radius: 0.12, wire: 0.022, turns: 7, length: 0.45, material: springMat });
    spring.rotation.z = -Math.PI / 2; spring.position.x = -1.45; head.add(spring);
    // the release pin and its ring; the lanyard running down out of the frame
    const pinMat = signalMat('#d5d9df', 0.85); pinMat.emissive = col(C.accent);
    const hPinG = new THREE.Group(); head.add(hPinG);
    { const p = P.pin(PINR, 1.0, pinMat); p.position.set(PINX, -0.12, 0); hPinG.add(p);
      const ring = P.mesh(new THREE.TorusGeometry(0.1, 0.022, 12, 40), pinMat); ring.position.set(PINX, -0.72, 0); hPinG.add(ring); }
    const PIN_TRAVEL = 1.15;
    const hLanCurve = new THREE.CatmullRomCurve3([V3(), V3(), V3()], false, 'catmullrom', 0.5);
    const hLanyard = P.mesh(new THREE.BufferGeometry(), lanyardMat); head.add(hLanyard);
    // annotations: the blocked/free ring where the pin crosses the striker; the spring's push; sparks and flash
    const lockRing = glowRing(0.17, 0.02); lockRing.o.position.set(PINX, 0, 0.12); head.add(lockRing.o);
    const pushMat = mat.emissive(C.hot, 2.0); pushMat.transparent = true; pushMat.depthTest = false;
    const pushArrows = [-0.08, 0.08].map((y) => { const a = P.arrow(pushMat, { shaft: 0.018, head: 0.05, headLength: 0.1 }); a.renderOrder = 13; head.add(a); return { a, y }; });
    const sparkMat = mat.emissive('#ffc27a', 2.2); sparkMat.transparent = true;
    const sparks = [];
    for (let i = 0; i < 18; i++) {
      const a = (rand(i * 5 + 3) - 0.5) * 2.4, sp = 0.6 + 1.2 * rand(i * 5 + 4);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), sparkMat); m.renderOrder = 12; head.add(m);
      sparks.push({ m, v: V3(-Math.cos(a) * sp * 0.6, Math.sin(a) * sp, (rand(i * 5 + 6) - 0.2) * 0.8), t0: rand(i * 5 + 7) * 0.3 });
    }
    const flashMat = mat.emissive('#ffd890', 2.0); flashMat.transparent = true; flashMat.depthWrite = false;
    const flash = new THREE.Mesh(new THREE.SphereGeometry(0.2, 32, 16), flashMat); flash.position.set(HX0 + 0.14, 0, 0.05); flash.renderOrder = 13; head.add(flash);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHERE'S THE "], [['OXYGEN', 'accent'], ' FROM?']];
    overlay.card({ lines: hookLines, from: 0, to: tPull + 0.15, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Oxygen generator', anchor: () => V3(0.35, CY + R, 0.1), at: [560, 470], from: tGen, to: T.problem + 0.6 });
    overlay.label({ text: 'Striker', color: C.cold, anchor: () => V3(-0.7, 0.075, 0.07), at: [330, 500], from: tStriker, to: T.tug - 0.12 });
    overlay.label({ text: 'Release pin', anchor: () => V3(PINX, -0.42, 0.06), at: [700, 1080], from: tHeld, to: T.tug - 0.12 });
    overlay.label({ text: 'Lanyard', anchor: () => lanCurve.getPointAt(0.45), at: [300, 1020], from: tLanyard, to: tYank - 0.12 });
    overlay.label({ text: 'Sodium chlorate', anchor: () => V3(0.35, CY + 0.1, RC * 0.9), at: [560, 470], from: tSodium, to: T.payoff + 0.5 });

    // ------------------------------------------------------------------ camera
    const U0 = { center: [-0.25, 0.3, 0], width: 3.55, az: -14, el: 6 };
    const shots = [
      [0, U0],
      [tPull, { center: [-0.22, 0.2, 0], width: 3.3, az: -9, el: 5 }, 'inOut'],
      [T.part + 0.2, { center: [-0.2, 0.15, 0], width: 3.25, az: -7, el: 5 }, 'linear'],
      [tHose + 0.6, { center: [0.2, 0.25, 0], width: 3.0, az: -2, el: 4 }, 'inOut'],
      [tCan + 0.5, { center: [-0.1, 0.8, 0], width: 2.9, az: 4, el: 4 }, 'inOut'],
      [T.problem, { center: [-0.1, 0.82, 0], width: 2.85, az: 6, el: 4 }, 'linear'],
      [tNo + 0.4, { center: [-0.08, 0.85, 0], width: 2.45, az: 10, el: 5 }, 'inOut'],
      [tWait, { center: [-0.25, 0.85, 0], width: 2.4, az: 8, el: 5 }, 'linear'],
      [T.striker - 0.2, { center: [-0.8, 0.82, 0], width: 2.0, az: 2, el: 5 }, 'inOut'],
      ...whipOut(T.striker, { center: [-0.82, 0.82, 0], width: 1.95, az: 1, el: 5 }, 40),
      ...whipIn(T.striker, { center: [-0.55, 0.0, 0], width: 3.0, az: -14, el: 6 }, -45),
      [tStriker + 0.3, { center: [-0.65, 0.0, 0], width: 2.7, az: -9, el: 5 }, 'inOut'],
      [tPin + 0.2, { center: [-0.5, -0.12, 0], width: 2.6, az: -5, el: 5 }, 'inOut'],
      [T.tug - 0.2, { center: [-0.5, -0.12, 0], width: 2.55, az: -4, el: 5 }, 'linear'],
      ...whipOut(T.tug, { center: [-0.5, -0.12, 0], width: 2.55, az: -3, el: 5 }, -40),
      ...whipIn(T.tug, { center: [-0.6, 0.05, 0], width: 3.4, az: 12, el: 4 }, 45),
      [tLanyard + 0.3, { center: [-0.65, 0.0, 0], width: 3.2, az: 7, el: 4 }, 'inOut'],
      [tYank - 0.2, { center: [-0.7, 0.05, 0], width: 3.1, az: 5, el: 4 }, 'linear'],
      ...whipOut(tYank, { center: [-0.75, 0.1, 0], width: 3.0, az: 4, el: 4 }, 40),
      ...whipIn(tYank, { center: [-0.45, -0.3, 0], width: 2.9, az: -10, el: 4 }, -45),
      [tSnapW - 0.05, { center: [-0.4, -0.2, 0], width: 2.75, az: -7, el: 4 }, 'inOut'],
      [tHit + 0.5, { center: [-0.2, 0.0, 0], width: 2.45, az: -4, el: 4 }, 'outCubic'],
      [tCap + 0.3, { center: [0.05, 0.0, 0], width: 2.1, az: 2, el: 4 }, 'inOut'],
      [tFlash + 0.2, { center: [0.25, 0.0, 0], width: 2.0, az: 6, el: 4 }, 'inOut'],
      [T.front - 0.2, { center: [0.45, 0.0, 0], width: 2.35, az: 9, el: 4 }, 'inOut'],
      ...whipOut(T.front, { center: [0.47, 0.0, 0], width: 2.4, az: 10, el: 4 }, 40),
      ...whipIn(T.front, { center: [-0.45, 0.85, 0], width: 2.4, az: -12, el: 5 }, -45),
      [tCreeps + 0.8, { center: [-0.3, 0.85, 0], width: 2.45, az: -6, el: 5 }, 'inOut'],
      [tBreak + 0.3, { center: [0.0, 0.8, 0], width: 2.75, az: -2, el: 5 }, 'inOut'],
      [T.payoff, { center: [0.05, 0.78, 0], width: 2.8, az: 0, el: 5 }, 'linear'],
      [cue('payoff:streams') + 0.2, { center: [0.3, 0.2, 0], width: 3.0, az: 4, el: 4 }, 'inOut'],
      [tMaskW + 0.1, { center: [0.05, -1.0, 0], width: 2.2, az: 6, el: 3 }, 'inOut'],
      [tBag + 0.3, { center: [0.0, -1.1, 0], width: 2.0, az: 2, el: 3 }, 'inOut'],
      [tFlows + 0.3, { center: [0.0, -1.08, 0], width: 2.05, az: -2, el: 3 }, 'inOut'],
      [tTwelve, { center: [-0.1, -0.2, 0], width: 3.0, az: -6, el: 4 }, 'inOut'],
      [T.loop, { center: [-0.2, 0.15, 0], width: 3.4, az: -10, el: 5 }, 'inOut'],
      [T.end, U0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.2), RED = col(C.stop).multiplyScalar(2.0), YELLOW = col(C.accent).multiplyScalar(2.0);
    const setTube = (m, curve, r, seg = 60) => { curve.updateArcLengths(); m.geometry.dispose(); m.geometry = new THREE.TubeGeometry(curve, seg, r, 10, false); };
    // a cord from a to b with a given length: sags when slack, straight when taut
    const cord = (curve, a, b, len, sagDir = V3(0, -1, 0)) => {
      const d = a.distanceTo(b), slack = Math.max(0, len - d);
      const sag = Math.min(0.7, 0.55 * Math.sqrt(slack * Math.max(len, 0.01)));
      const mid = a.clone().lerp(b, 0.5).addScaledVector(sagDir, sag);
      curve.points[0].copy(a); curve.points[1].copy(mid); curve.points[2].copy(b);
    };
    const tmp = new THREE.Vector3();
    const maskWorld = (pose, local) => tmp.copy(local).multiplyScalar(MS).applyAxisAngle(V3(0, 0, 1), pose.rz).add(pose.p).clone();
    const LAN_LEN = (() => { const a = V3(-1.3, 0.43 - 0.045, 0), b = PULLED.clone().add(LAN_ATT.clone().multiplyScalar(MS)); return a.distanceTo(b) + 0.02; })();

    function update(t) {
      lastT = t;
      const set = setAt(t);
      unit.visible = set === 'unit'; head.visible = set === 'head';
      stage.floor.position.y = set === 'unit' ? -1.75 : -2.8;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tHit, 0.04, 0.35) + shake(t, tFlash, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      const po = pinOut(t), st = strike(t), fu = frontU(t), rg = reactGlow(t);
      if (set === 'unit') {
        // the glass move: the panel front and the canister skin
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        setOpacity(M.panelFront, solid); boxFront.visible = solid > 0.004;
        setOpacity(M.shellFront, solid); M.shellFront.depthWrite = false; canFront.visible = solid > 0.004;

        // highlights
        const canA = pulse(t, tCan + 0.25, 0.55) + 0.7 * pulse(t, tGen + 0.25, 0.5);
        canRimMat.uniforms.uRim.value = 0.9 * canA; canRimMat.uniforms.uOpacity.value = 0.06 * canA;
        uCore.unMat.emissiveIntensity = 0.55 * pulse(t, tBlock + 0.3, 0.6) + 0.3 * pulse(t, tSodium + 0.25, 0.5);
        headMat.emissive = col(C.accent); headMat.emissiveIntensity = 0.8 * pulse(t, tWait + 0.35, 0.5);
        lanyardMat.emissiveIntensity = 0.9 * pulse(t, tLanyard + 0.25, 0.5);

        // the tank that is not there, and the bar through it
        const tankA = (t >= T.problem && t < T.striker) ? ramp(t, tNo, tNo + 0.3) * (1 - ramp(t, tBlock - 0.15, tBlock + 0.25)) : 0;
        tank.visible = tankA > 0.01; tankMat.uniforms.uOpacity.value = 0.06 * tankA; tankMat.uniforms.uRim.value = 0.75 * tankA;
        const barA = (t >= T.problem && t < T.striker) ? ramp(t, tTank, tTank + 0.12) * (1 - ramp(t, tBlock - 0.15, tBlock + 0.25)) : 0;
        bar.visible = barA > 0.01; bar.scale.x = Math.max(0.01, ramp(t, tTank, tTank + 0.18, 'outCubic')); barMat.opacity = barA; barCoreMat.opacity = barA;

        // the core and its front
        uCore.set(fu, rg);

        // the mask, its bag, the hose and the lanyard
        const pose = maskPose(t);
        maskG.position.copy(pose.p); maskG.rotation.set(0, 0, pose.rz);
        const sigh = t >= tNever && t < T.loop ? 0.06 * pulse(t, tNever + 0.35, 0.9) : 0;
        bagG.scale.set(1 + sigh, 1 - sigh * 0.4, 1 + sigh * 2.5);
        const bagA = pulse(t, tBag + 0.25, 0.55);
        bagRimMat.uniforms.uRim.value = 0.9 * bagA; bagRimMat.uniforms.uOpacity.value = 0.05 * bagA; bagG.children[2].visible = bagA > 0.01;
        const port = maskWorld(pose, BAG_PORT);
        const hp = hoseCurve.points;
        hp[0].copy(OUTLET); hp[1].set(OUTLET.x - 0.02, OUTLET.y - 0.32, 0.02);
        hp[2].set(lerp(OUTLET.x, port.x, 0.45) + 0.12, lerp(OUTLET.y, port.y, 0.55), lerp(0, port.z, 0.6));
        hp[3].set(port.x + 0.16, port.y + 0.12, port.z * 0.95); hp[4].copy(port);
        setTube(hose, hoseCurve, 0.026, 90);
        // the pin: home under the firing head, or (once pulled) hanging from the lanyard under the mask
        const att = maskWorld(pose, LAN_ATT);
        let ringPt;
        const pulledOut = po >= 0.999 && t < T.loop + 0.3;
        if (!pulledOut) {
          uPinG.position.set(UPIN.x, -0.3 * po, 0);
          ringPt = V3(UPIN.x, 0.43 - 0.045 - 0.3 * po, 0);
          cord(lanCurve, ringPt, att, LAN_LEN, V3(-0.25, -1, 0.1).normalize());
        } else {
          ringPt = att.clone().add(V3(0.02, -0.34, 0.02));
          uPinG.position.set(ringPt.x - UPIN.x, ringPt.y - (0.43 - 0.045), ringPt.z);
          cord(lanCurve, ringPt, att, 0.36);
        }
        uPinG.visible = !pulledOut; lanyard.visible = !pulledOut;
        setTube(lanyard, lanCurve, 0.009, 40);
        // pull arrow (hook)
        const pa = t < T.part ? ramp(t, tPull - 0.05, tPull + 0.15) * (1 - ramp(t, T.part - 0.2, T.part)) : 0;
        pullMat.opacity = pa;
        { const a0 = HANG.clone().add(V3(0.32, -0.02, 0.1)), bob = 0.04 * Math.sin((t - tPull) * 8);
          pullArrow.setFromTo(a0.clone().add(V3(0, 0.1 + bob, 0)), a0.clone().add(V3(0.06, -0.32 + bob, 0.3)), ramp(t, tPull - 0.05, tPull + 0.25, 'outCubic'));
          pullArrow.visible = pullArrow.visible && pa > 0.01; }
        // the green ring around the mask: oxygen is flowing
        const gr = t >= tFlows && t < T.loop ? ramp(t, tFlows, tFlows + 0.25) * (1 - ramp(t, T.loop - 0.25, T.loop)) : 0;
        maskRing.o.visible = gr > 0.01; maskRing.m.opacity = 0.95 * gr; maskRing.m.color.copy(GREEN).multiplyScalar(1 + 0.5 * pulse(t, tFlows + 0.4, 0.5));
        maskRing.o.position.copy(pose.p).add(V3(0, 0.05, 0.05));
        // oxygen
        const oc = oxyCan(t), oh = oxyHose(t);
        const xf = lerp(CX0, CX1, fu) + 0.03;
        canFlowCurves.forEach((c, i) => { c.points[0].x = Math.max(CAN_FLOW0[i], xf); c.updateArcLengths(); });
        canFlows.forEach((f, i) => { f.update(t, { speed: 0.35, amount: oc, phase: i * 0.37 }); f.visible = f.visible && oc > 0.01; });
        hoseFlow.update(t, { speed: 0.42, amount: oh }); hoseFlow.visible = hoseFlow.visible && oh > 0.01;
      } else {
        // HEAD: the striker, its spring, the pin, the cap, the core
        headFrontsOff();
        strikerG.position.x = STROKE * st;
        spring.setLength(0.45 + STROKE * st);
        strikerMat.emissiveIntensity = 0.12 + 0.6 * pulse(t, tStriker + 0.25, 0.5) + 0.35 * pulse(t, cue('snap:striker'), 0.4);
        springMat.emissiveIntensity = 0.7 * pulse(t, tSpring + 0.3, 0.55);
        pinMat.emissiveIntensity = 0.7 * pulse(t, tPin + 0.25, 0.5);
        capMat.emissiveIntensity = 0.85 * pulse(t, tCap + 0.25, 0.5);
        const pinY = po <= PIN_CLEAR ? PIN_TRAVEL * po : PIN_TRAVEL * PIN_CLEAR + 2.6 * (po - PIN_CLEAR) / (1 - PIN_CLEAR);
        hPinG.position.y = -pinY;
        // the lanyard: slack until the tug, then taut, pulled down and a little toward you
        const ring = V3(PINX, -0.72 - 0.1 - pinY, 0);
        const low = V3(PINX + 0.35, -3.2 - pinY, 0.6);
        const taut = t >= T.tug;
        cord(hLanCurve, ring, low, taut ? 0 : ring.distanceTo(low) + 0.5, V3(-1, -0.3, 0).normalize());
        setTube(hLanyard, hLanCurve, 0.02, 40);
        // blocked (red) while the pin is through the striker; free (green) as it clears; gone after the snap
        let la = 0;
        if (t >= tHeld && t < tHit + 0.5) {
          la = ramp(t, tHeld, tHeld + 0.25) * (1 - ramp(t, tHit + 0.2, tHit + 0.5));
          lockRing.m.color.copy(t < tClear ? RED : GREEN).multiplyScalar(t < tClear ? 1 : 1 + 0.6 * pulse(t, tClear + 0.05, 0.3));
        }
        lockRing.o.visible = la > 0.01; lockRing.m.opacity = 0.95 * la;
        // the spring's push on the striker while it is held
        const pa = (t >= tSpring && t < tSnapW) ? ramp(t, tSpring + 0.1, tSpring + 0.4) * (0.8 + 0.2 * Math.sin(t * 12)) : 0;
        pushMat.opacity = pa;
        pushArrows.forEach(({ a, y }) => { a.setFromTo([-0.88, y + 0.17 * Math.sign(y), 0.17], [-0.62, y + 0.17 * Math.sign(y), 0.17], ramp(t, tSpring + 0.1, tSpring + 0.4, 'outCubic')); a.visible = a.visible && pa > 0.01; });
        // sparks at the hit, the flash, the lit face of the core
        const ts = t - tHit;
        sparks.forEach(({ m, v, t0 }) => {
          const u = ts - t0 * 0.5;
          const on = u > 0 && u < 0.5 && t < T.loop;
          m.visible = on;
          if (on) m.position.set(HX0 + 0.13 + v.x * u, v.y * u - 1.5 * u * u, 0.08 + v.z * u);
        });
        sparkMat.opacity = 1;
        const fl = t < T.loop ? Math.max(0.35 * pulse(t, tHit + 0.05, 0.25), pulse(t, tFlash + 0.12, 0.35)) : 0;
        flash.visible = fl > 0.01; flash.scale.setScalar(0.4 + 1.6 * fl); flashMat.opacity = 0.9 * fl;
        hCore.set(fu * 0.35, rg);
        hCore.unMat.emissiveIntensity = 0.0;
      }
      scene.updateMatrixWorld();
    }
    function headFrontsOff() {}

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    [0.12, 0.45].forEach((d, i) => SND(d, 'tick', -16 - 2 * i, { pitch: 0.8 }));     // the mask still bouncing on its hose
    SND(tPull + 0.1, 'pop', -13);
    SND(tHose + 0.2, 'slide', -16, { dur: 0.7 });
    SND(tCan + 0.2, 'pop', -12, { pitch: 0.85 });
    SND(tGen + 0.15, 'tick', -12, { pitch: 1.1 });
    SND(tTank + 0.05, 'buzz', -15);
    SND(tBlock + 0.25, 'thunk', -15, { pitch: 0.9 });
    SND(tWait + 0.3, 'tick', -13, { pitch: 1.2 });
    cutWhoosh(T.striker);
    SND(tSpring + 0.2, 'slide', -16, { dur: 0.4 });
    SND(tStriker + 0.1, 'pop', -12, { pitch: 1.1 });
    SND(tHeld + 0.15, 'buzz', -15);
    SND(tPin + 0.1, 'pop', -12, { pitch: 0.9 });
    cutWhoosh(T.tug);
    SND(tTug + 0.05, 'whoosh', -14, { dur: 0.45 });
    SND(tTug + 0.45, 'click', -12, { pitch: 0.8 });
    SND(tLanyard + 0.1, 'pop', -13);
    cutWhoosh(tYank);
    SND(tYank + 0.15, 'slide', -13, { dur: tClear - tYank - 0.1 });
    SND(tClear, 'tick', -11, { pitch: 1.5 });
    SND(tHit, 'thunk', -8, { pitch: 1.3 });
    SND(tHit + 0.02, 'clunk', -12, { pitch: 1.4 });
    [0.05, 0.11, 0.19, 0.28].forEach((d, i) => SND(tHit + d, 'tick', -14 - i, { pitch: 2.0 + 0.3 * i, pan: (i % 2 ? 0.35 : -0.35) }));
    SND(tCap + 0.1, 'pop', -13, { pitch: 1.2 });
    SND(tFlash + 0.05, 'whoosh', -10, { dur: 0.6, reverse: true });
    SND(tLights + 0.15, 'whoosh', -14, { dur: 0.9 });
    cutWhoosh(T.front);
    SND(tCreeps + 0.1, 'whoosh', -17, { dur: 2.2 });
    SND(tBreak + 0.2, 'tick', -13, { pitch: 1.0 });
    SND(tSodium + 0.1, 'pop', -13);
    SND(tOxy + 0.1, 'whoosh', -14, { dur: tMaskW - tOxy });
    SND(tMaskW + 0.05, 'ding', -11, { pitch: 1.2 });
    SND(tBag + 0.15, 'tick', -13, { pitch: 0.9 });
    SND(tFlows + 0.3, 'ding', -11);
    SND(tTwelve + 0.1, 'whoosh', -16, { dur: 1.2 });
    SND(T.loop + 0.1, 'slide', -15, { dur: 0.5 });
    SND(tDrop + 0.02, 'whoosh', -13, { dur: 0.35 });
    SND(tDropEnd + 0.02, 'click', -12, { pitch: 0.8 });

    return { update, sounds };
  },
};
