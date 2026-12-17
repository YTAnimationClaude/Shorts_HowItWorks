// Episode 023 — a cat's eye road stud wipes its own glass every time a tire squashes it.
// One set, seen from several sides (joined by whip-pans): a slab of road, sliced down the middle of the
// lane line, with the stud set into it — a cast-iron shell, a rubber pad inside it with two pairs of glass
// eyes (one pair facing each way along the road), a rubber wiper at each end of the shell and rainwater
// lying in the bottom of the shell. A tire (hollow, sliced too) rolls over it.
// The pad's travel is COMPUTED from the tire: the pad is pressed down exactly as far as the tire's lowest
// point over it, so the pad, the eyes, the wiper flaps, the grime being wiped off and the sounds all follow
// the same geometry. Each grime spot disappears at the moment its own point of the glass slides past the
// wiper's edge.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, clamp, kf, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, squash: cue('squash') - 0.08, sink: cue('sink') - 0.08,
      wipe: cue('wipe') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    const tWash = cue('hook:washing');
    const tGlowing = cue('part:glowing') - 0.05, tGlass = cue('part:glass') - 0.05, tRubberP = cue('part:rubber') - 0.05;
    const tSplash = cue('problem:splashes') - 0.05, tDirty = cue('problem:dirty') - 0.05, tCant = cue("problem:can't") - 0.05;
    const tRolls = cue('squash:rolls') - 0.05, tPushes = cue('squash:pushes') - 0.05, tDown = cue('squash:down') - 0.05;
    const tSinkW = cue('sink:sink') - 0.05, tOut = cue('sink:out') - 0.05, tWay = cue('sink:way') - 0.05;
    const tSlide = cue('wipe:slide') - 0.05, tWipers = cue('wipe:wipers') - 0.05, tRain = cue('wipe:rainwater') - 0.05, tBelow = cue('wipe:below') - 0.05;
    const tOff = cue('payoff:off') - 0.05, tPop = cue('payoff:pop') - 0.05, tClean = cue('payoff:clean') - 0.05;
    const tBlink1 = cue('twist:blink') - 0.05, tBlink2 = cue('twist:blink#2') - 0.05, tWipes = cue('twist:wipes') - 0.05;
    const tThump = cue('loop:thump') - 0.05;

    // ------------------------------------------------------------------ geometry (road surface y = 0, x = along the road)
    const R = 2.0;                        // tire radius
    const RIM_Y = 0.08;                   // top of the iron shell
    const HX = 1.25, HXI = 1.0;           // shell outer / inner half-length
    const PAD = { x: 0.8, top: 0.5, bot: -0.42, z: 0.55, flat: 0.62 };
    const EYE = { r: 0.16, y: 0.24, z: 0.26 };
    const YW = 0.0;                       // height of the wiper's edge
    const DMAX = 0.44;

    // where the tire's centre sits: on the road, or up on the iron rim (the thump)
    const cyOf = (xc) => R + RIM_Y * ramp(Math.abs(xc), HX + 0.22, HX - 0.1, 'inOut');
    // how far the tire pushes the pad down when its centre is at xc
    const dGeo = (xc) => {
      if (xc === null) return 0;
      const dx = Math.max(0, Math.abs(xc) - PAD.flat);
      if (dx >= R) return 0;
      const low = cyOf(xc) - Math.sqrt(R * R - dx * dx);
      return clamp(PAD.top - low, 0, DMAX);
    };
    // the tire centre (approaching from the left) that gives a pad travel d
    const xFor = (d) => { let a = -3.2, b = -PAD.flat; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (dGeo(m) < d) a = m; else b = m; } return (a + b) / 2; };
    const X_TOUCH = xFor(0.001);

    // tire 1: leaves at the start (the loop), the slow pass, the first blink, comes back for the loop
    const V_LOOP = Math.abs(X_TOUCH) / tWash;                    // released exactly on "washing"
    const V_FAST = 6.0;
    const xTire1 = (t) => {
      if (t < T.part) return V_LOOP * t;
      if (t < T.squash) return null;
      if (t < T.payoff) return kf(t, [[T.squash, -6.2], [tPushes, X_TOUCH, 'outQuad'], [tDown + 0.3, xFor(0.06), 'inOut'], [tSinkW, xFor(0.065), 'linear'],
        [tWay, xFor(0.17), 'inOut'], [tSlide, xFor(0.18), 'linear'], [tRain + 0.3, xFor(0.38), 'inOut'], [T.payoff, -PAD.flat, 'inOut']]);
      if (t < T.twist) return kf(t, [[T.payoff, -PAD.flat], [tOff, PAD.flat, 'inOut'], [tPop, -X_TOUCH, 'inQuad'], [tPop + 0.9, 6.5, 'inQuad']]);
      if (t < T.loop) { const x = V_FAST * (t - tBlink1); return x < 7 ? x : null; }
      return V_LOOP * (t - T.end);
    };
    const xTire2 = (t) => (t >= T.twist && t < T.loop ? V_FAST * (t - tBlink2) : null);
    const dRaw = (t) => Math.max(dGeo(xTire1(t)), dGeo(xTire2(t)));

    // tables at 1/120 s: pad travel, release moments (the pad pops back up), grime wipe times
    const DT = 1 / 120, NT = Math.ceil(duration / DT) + 2;
    const dTab = new Float32Array(NT + 1);
    for (let i = 0; i <= NT; i++) dTab[i] = dRaw(i * DT);
    const releases = [];
    for (let i = 1; i <= NT; i++) if (dTab[i - 1] > 0.004 && dTab[i] <= 0.004) releases.push(i * DT);
    const dAt = (t) => { const x = clamp(t / DT, 0, NT - 1), i = Math.floor(x); return lerp(dTab[i], dTab[i + 1], x - i); };
    const popOf = (t) => { let s = 0; for (const r of releases) if (t > r && t < r + 0.9) { const u = t - r; s += 0.055 * Math.sin(u * 16) * Math.exp(-u * 6); } return s; };
    const dOf = (t) => dAt(t) - popOf(t);
    const eyeY = (t) => EYE.y - dOf(t);

    // grime spots on the outer face of each eye
    const GR = [];
    { let seed = 2300; const r = () => rand(seed++);
      for (let i = 0; i < 11; i++) {
        const dy = lerp(-0.045, 0.115, r()), dz = lerp(-0.105, 0.105, r());
        const dxn = Math.sqrt(Math.max(0, EYE.r * EYE.r - dy * dy - dz * dz));
        const size = lerp(0.03, 0.046, r());
        const appear = tSplash + 0.05 + 0.75 * (i / 11) + 0.08 * r();
        let wiped = 1e9;
        for (let k = Math.ceil(appear / DT); k <= NT; k++) if (EYE.y - dTab[k] + dy < YW) { wiped = k * DT; break; }
        GR.push({ dy, dz, dxn, size, appear, wiped });
      } }
    const tFirstWipe = Math.min(...GR.map((g) => g.wiped));

    // ------------------------------------------------------------------ materials
    const ASPHALT = '#2c3038', ASPHALT_CUT = '#6b707a', IRON = '#5f6670', IRON_CUT = '#a3a8b0', TIRE = '#202329', TIRE_CUT = '#4d525c';
    const glowCol = (c, k) => col(c).multiplyScalar(k);
    const YEL = glowCol(C.accent, 2.0), GREEN = glowCol(C.go, 1.9), RED = glowCol(C.stop, 1.9);
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const planes = sectionPlanes();
    const ghost = mat.ghost(C.ghost, 0.035, 0.45);
    const M = {
      road: mat.rubber(ASPHALT), roadCut: mat.cut(ASPHALT_CUT), roadFront: mat.rubber(ASPHALT),
      iron: mat.metal(IRON, 0.55), ironCut: mat.cut(IRON_CUT), ironFront: mat.metal(IRON, 0.55, { transparent: true }),
      pad: mat.plastic(C.hot, 0.7, { clearcoat: 0.05 }),
      wiper: mat.plastic(C.cold, 0.65, { clearcoat: 0.05 }),
      eye: mat.plastic('#d3e6ff', 0.06, { clearcoat: 1, clearcoatRoughness: 0.05 }),
      grime: mat.rubber('#5b4a35'),
      tire: withClip(mat.rubber(TIRE), planes.back), tireFront: withClip(mat.rubber(TIRE), planes.front), tireCut: mat.cut(TIRE_CUT),
      wheel: withClip(mat.metal('#aeb5bf', 0.3, { side: THREE.DoubleSide }), planes.back), wheelFront: withClip(mat.metal('#aeb5bf', 0.3, { transparent: true }), planes.front),
      water: mat.liquid(C.cold, 0.55),
    };
    M.tire.side = THREE.DoubleSide;
    M.pad.emissive = col(C.hot); M.pad.emissiveIntensity = 0;
    M.eye.emissive = col(C.accent); M.eye.emissiveIntensity = 0;
    M.wiper.emissive = col(C.cold); M.wiper.emissiveIntensity = 0;
    const fronts = [M.roadFront, M.ironFront, M.tireFront, M.wheelFront];

    // ================================================================== ROAD + IRON SHELL (sliced at z = 0)
    const world = new THREE.Group(); scene.add(world);
    const RL = 4.6, RD = 1.4, RZ = 1.3;
    const roadOutline = [[-RL, -RD], [RL, -RD], [RL, 0], [HX, 0], [HX, -1.1], [-HX, -1.1], [-HX, 0], [-RL, 0]];
    const shellOutline = [[-HX, -1.1], [HX, -1.1], [HX, RIM_Y], [HXI, RIM_Y], [HXI, -0.95], [-HXI, -0.95], [-HXI, RIM_Y], [-HX, RIM_Y]];
    const half = (outline, depth, z0, mats) => { const m = P.extrude(outline, depth, mats[0], { bevel: 0, center: false }); m.material = mats; m.position.z = z0; return m; };
    // back half (solid, cut face at z = 0)
    world.add(half(roadOutline, RZ, -RZ, [M.roadCut, M.road]));
    { const f = P.box(2 * HX, 1.1, RZ - 0.75, M.road, 0.0); f.position.set(0, -0.55, -(RZ + 0.75) / 2); world.add(f); }
    world.add(half(shellOutline, 0.75, -0.75, [M.ironCut, M.iron]));
    { const w = P.box(2 * HXI, 0.95 + RIM_Y, 0.15, M.iron, 0.0); w.position.set(0, (RIM_Y - 0.95) / 2, -0.675); world.add(w); }
    // front half: solid at frame 0, then glass
    const frontG = new THREE.Group(); world.add(frontG);
    frontG.add(half(roadOutline, RZ, 0, [M.roadFront, M.roadFront]));
    { const f = P.box(2 * HX, 1.1, RZ - 0.75, M.roadFront, 0.0); f.position.set(0, -0.55, (RZ + 0.75) / 2); frontG.add(f); }
    frontG.add(half(shellOutline, 0.75, 0, [M.ironFront, M.ironFront]));
    { const w = P.box(2 * HXI, 0.95 + RIM_Y, 0.15, M.ironFront, 0.0); w.position.set(0, (RIM_Y - 0.95) / 2, 0.675); frontG.add(w); }
    const ghostG = new THREE.Group(); world.add(ghostG);
    ghostG.add(noShadow(half(roadOutline, RZ, 0, [ghost, ghost])));
    ghostG.add(noShadow(half(shellOutline, 0.75, 0, [ghost, ghost])));
    // lane paint on the road top, either side of the stud
    for (const sx of [-1, 1]) { const p = P.box(RL - HX - 0.25, 0.012, 0.22, mat.plastic('#e8eaee', 0.6), 0.004); p.position.set(sx * (HX + 0.25 + (RL - HX - 0.25) / 2), 0.006, 0); world.add(p); }
    // rainwater in the bottom of the shell (back half)
    const WATER_TOP = -0.72;
    const water = P.box(2 * HXI - 0.02, WATER_TOP + 0.95, 0.6, M.water, 0.0); water.position.set(0, (WATER_TOP - 0.95) / 2, -0.3); noShadow(water); world.add(water);
    const waterLineMat = mat.glow();
    const waterLine = new THREE.Mesh(new THREE.BoxGeometry(2 * HXI - 0.04, 0.018, 0.018), waterLineMat); waterLine.position.set(0, WATER_TOP, 0.0); waterLine.renderOrder = 12; world.add(waterLine);

    // ================================================================== THE PAD (whole: it moves) with its four glass eyes
    const pad = new THREE.Group(); world.add(pad);
    { const b = P.box(2 * PAD.x, PAD.top - PAD.bot, 2 * PAD.z, M.pad, 0.12); b.position.y = (PAD.top + PAD.bot) / 2; pad.add(b); }
    const eyes = [], grimeMeshes = [];
    const grimeGeo = new THREE.SphereGeometry(1, 14, 10);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const e = P.sphere(EYE.r, M.eye, 40); e.position.set(sx * PAD.x, EYE.y, sz * EYE.z); pad.add(e); eyes.push({ e, sx, sz });
      // grime on the outer face
      GR.forEach((g, i) => {
        const m = P.mesh(grimeGeo, M.grime, { cast: false }); m.position.set(sx * (PAD.x + g.dxn * 0.98), EYE.y + g.dy, sz * EYE.z + g.dz);
        m.scale.set(g.size * 0.45, g.size, g.size); pad.add(m); grimeMeshes.push({ m, g, sx, sz, i });
      });
    }
    // ================================================================== THE WIPERS (rubber flaps on the shell's ends)
    const wipers = [-1, 1].map((sx) => {
      const g = new THREE.Group(); world.add(g);
      const flap = P.box(1, 0.055, 2 * PAD.z + 0.02, M.wiper, 0.02); g.add(flap);
      return { g, flap, sx };
    });
    const placeWiper = (w, t) => {
      const ye = eyeY(t), dy = YW - ye;
      const p = Math.abs(dy) < EYE.r ? Math.sqrt(EYE.r * EYE.r - dy * dy) : 0;
      const root = V3(w.sx * (HXI - 0.005), RIM_Y + 0.005, 0), tip = V3(w.sx * (PAD.x + p + 0.012), YW, 0);
      const len = root.distanceTo(tip);
      w.g.position.copy(root).add(tip).multiplyScalar(0.5);
      w.g.rotation.z = Math.atan2(tip.y - root.y, tip.x - root.x);
      w.flap.scale.x = len;
      return p;
    };
    // water squeezed up to the wipers
    const squirt = [-1, 1].map((sx) => {
      const curve = new THREE.CatmullRomCurve3([V3(sx * 0.92, WATER_TOP - 0.05, 0.3), V3(sx * 0.93, -0.4, 0.3), V3(sx * 0.9, -0.1, 0.3), V3(sx * 0.86, YW + 0.01, 0.3)]);
      const f = P.flow(curve, { count: 12, size: 0.026, color: C.cold, intensity: 1.9 }); f.renderOrder = 9; world.add(f); return f;
    });

    // ================================================================== TIRES (hollow, sliced at z = 0)
    const tireProfile = [[1.36, -0.6], [1.62, -0.72], [1.9, -0.72], [2.0, -0.58], [2.02, 0], [2.0, 0.58], [1.9, 0.72], [1.62, 0.72], [1.36, 0.6],
      [1.36, 0.5], [1.6, 0.62], [1.86, 0.62], [1.9, 0.5], [1.92, 0], [1.9, -0.5], [1.86, -0.62], [1.6, -0.62], [1.36, -0.5]];
    const tireGeo = new THREE.LatheGeometry([...tireProfile, tireProfile[0]].map(([r, y]) => new THREE.Vector2(r, y)), 120); tireGeo.rotateX(Math.PI / 2);
    const treadGeo = mergeGeometries(Array.from({ length: 44 }, (_, i) => {
      const a = (i / 44) * Math.PI * 2, g = new THREE.BoxGeometry(0.1, 0.17, 1.22);
      g.translate(2.04, 0, 0); g.rotateZ(a); return g;
    }));
    const barrelGeo = new THREE.CylinderGeometry(1.36, 1.36, 1.04, 96, 1, true); barrelGeo.rotateX(Math.PI / 2);
    const discGeo = (() => { const s = new THREE.Shape(P.circlePts(0, 0, 1.36, 96, false).map(([x, y]) => new THREE.Vector2(x, y)));
      for (let k = 0; k < 5; k++) { const a = (k / 5) * Math.PI * 2; s.holes.push(new THREE.Path(P.circlePts(0.78 * Math.cos(a), 0.78 * Math.sin(a), 0.3, 32).map(([x, y]) => new THREE.Vector2(x, y)))); }
      const g = new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 32 }); g.translate(0, 0, -0.34); return g; })();
    function makeTire() {
      const g = new THREE.Group(); world.add(g);
      const spin = new THREE.Group(); g.add(spin);
      spin.add(P.mesh(tireGeo, M.tire), P.mesh(treadGeo, M.tire), P.mesh(barrelGeo, M.wheel), P.mesh(discGeo, mat.metal('#aeb5bf', 0.3)));
      spin.add(P.mesh(tireGeo, M.tireFront, { cast: false }), P.mesh(treadGeo, M.tireFront, { cast: false }), P.mesh(barrelGeo, M.wheelFront, { cast: false }));
      spin.add(noShadow(P.mesh(tireGeo, ghost)));
      const hub = P.mesh(new THREE.CylinderGeometry(0.32, 0.32, 0.12, 40), mat.metal('#7d848f', 0.35)); hub.rotation.x = Math.PI / 2; hub.position.z = -0.3; spin.add(hub);
      const cut = new THREE.Mesh(new THREE.RingGeometry(1.92, 2.02, 120), M.tireCut); cut.position.z = 0.001; g.add(cut);
      // the bottom of the tread, outlined while it presses (yellow)
      const edgeMat = mat.glow();
      const edge = new THREE.Mesh(new THREE.TorusGeometry(2.06, 0.016, 8, 160, 0.9), edgeMat); edge.rotation.z = -Math.PI / 2 - 0.45; edge.position.z = 0.02; edge.renderOrder = 12; g.add(edge);
      return { g, spin, edgeMat, edge };
    }
    const tire1 = makeTire(), tire2 = makeTire();
    const placeTire = (tr, xc) => {
      tr.g.visible = xc !== null && Math.abs(xc) < 8;
      if (!tr.g.visible) return;
      tr.g.position.set(xc, cyOf(xc), 0);
      tr.spin.rotation.z = -xc / R;
    };

    // ================================================================== ANNOTATIONS: headlight beam, markers, rings
    const SRC = V3(-4.6, 0.62, EYE.z);
    const beamMat = mat.glow(), backMat = mat.glow();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 16), beamMat); beam.renderOrder = 10; world.add(beam);
    const back = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1, 16), backMat); back.renderOrder = 10; world.add(back);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 20, 14), mat.glow()); lamp.position.copy(SRC); lamp.renderOrder = 10; world.add(lamp);
    const placeBeam = (m, a, b, u) => {
      const dir = b.clone().sub(a), L = dir.length() * clamp(u);
      m.visible = u > 0.01; if (!m.visible) return;
      m.position.copy(a).addScaledVector(dir.normalize(), L / 2); m.scale.set(1, Math.max(L, 1e-3), 1);
      m.quaternion.setFromUnitVectors(V3(0, 1, 0), dir);
    };
    // the "blocked" marker: red bar with a white core, across the beam at the dirty glass
    const stopG = new THREE.Group(); world.add(stopG);
    const stopMat = mat.glow(), stopCore = mat.glow();
    { const a = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.06), stopMat); a.renderOrder = 14; const b = new THREE.Mesh(new THREE.BoxGeometry(0.066, 0.3, 0.022), stopCore); b.renderOrder = 15; stopG.add(a, b); }
    // rings around the front-left eye (green = clean / safe)
    const ringMat = mat.glow();
    const ring = new THREE.Mesh(new THREE.TorusGeometry(EYE.r + 0.06, 0.016, 8, 64), ringMat); ring.rotation.y = Math.PI / 2; ring.renderOrder = 13; world.add(ring);
    const ring2Mat = mat.glow();
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(EYE.r + 0.06, 0.016, 8, 64), ring2Mat); ring2.rotation.y = Math.PI / 2; ring2.renderOrder = 13; world.add(ring2);
    // the wiper's edge line (a glowing line along the flap tip)
    const edgeLineMat = mat.glow();
    const edgeLine = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 2 * PAD.z + 0.04), edgeLineMat); edgeLine.renderOrder = 13; world.add(edgeLine);

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['YOUR TIRES'], [['WASH', 'accent'], ' THEM']];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:them') + 0.3, size: 112, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 112 });
    const eyeWorld = (sx, sz) => () => V3(sx * (PAD.x + EYE.r * 0.7), eyeY(ctxT) + 0.02, sz * EYE.z);
    let ctxT = 0;
    overlay.label({ text: 'Glass eyes', anchor: eyeWorld(-1, 1), at: [250, 470], from: tGlass, to: T.problem - 0.12 });
    overlay.label({ text: 'Rubber pad', color: C.hot, anchor: () => V3(0.2, PAD.top - 0.12 - dOf(ctxT), PAD.z), at: [760, 1090], from: tRubberP, to: T.problem - 0.12 });
    overlay.label({ text: 'Wiper', color: C.cold, anchor: () => V3(-0.93, 0.055, 0.4), at: [250, 470], from: tWipers, to: T.payoff - 0.12 });
    overlay.label({ text: 'Rainwater', color: C.cold, anchor: () => V3(-0.5, WATER_TOP - 0.06, -0.05), at: [700, 1120], from: tRain, to: T.payoff - 0.12 });

    // ------------------------------------------------------------------ camera
    const OPEN = { center: [0.35, 0.45, 0], width: 5.0, az: -14, el: 11 };
    const END = { center: [-0.98, 0.2, 0.0], width: 1.45 };
    const shots = [
      [0, OPEN],
      [T.part, { center: [0.0, 0.1, 0], width: 3.6, az: -18, el: 16 }, 'inOut'],
      [tGlass + 0.1, { center: [-0.55, 0.12, 0.1], width: 2.7, az: -30, el: 15 }, 'inOut'],
      [tRubberP + 0.2, { center: [-0.2, 0.05, 0.05], width: 2.9, az: -24, el: 17 }, 'inOut'],
      ...whipOut(T.problem, { center: [-0.2, 0.05, 0.05], width: 2.9, az: -22, el: 17 }, -40),
      ...whipIn(T.problem, { ...END, az: -66, el: 9 }, 40),
      [tDirty, { ...END, width: 1.6, az: -60, el: 9 }, 'linear'],
      [T.squash - 0.25, { ...END, width: 2.3, center: [-1.5, 0.25, 0.15], az: -50, el: 11 }, 'inOut'],
      ...whipOut(T.squash, { ...END, width: 2.3, center: [-1.5, 0.25, 0.15], az: -48, el: 11 }, 40),
      ...whipIn(T.squash, { center: [-0.9, 0.55, 0], width: 5.4, az: -8, el: 8 }, -45),
      [tPushes, { center: [-0.8, 0.45, 0], width: 4.6, az: -10, el: 8 }, 'inOut'],
      [T.sink, { center: [-0.85, 0.2, 0.1], width: 2.6, az: -14, el: 7 }, 'inOut'],
      [tWay + 0.1, { center: [-0.9, 0.12, 0.15], width: 1.9, az: -18, el: 6 }, 'inOut'],
      [tSlide, { center: [-0.9, 0.08, 0.15], width: 1.65, az: -20, el: 6 }, 'inOut'],
      [tRain, { center: [-0.75, -0.25, 0.1], width: 2.3, az: -16, el: 9 }, 'inOut'],
      ...whipOut(T.payoff, { center: [-0.75, -0.25, 0.1], width: 2.3, az: -15, el: 9 }, 40),
      ...whipIn(T.payoff, { center: [0.1, 0.5, 0], width: 5.0, az: -16, el: 10 }, -45),
      [tPop + 0.25, { center: [-0.4, 0.3, 0], width: 3.8, az: -24, el: 11 }, 'inOut'],
      [T.twist - 0.22, { center: [-0.6, 0.25, 0], width: 3.4, az: -28, el: 11 }, 'inOut'],
      ...whipOut(T.twist, { center: [-0.6, 0.25, 0], width: 3.4, az: -30, el: 11 }, -40),
      ...whipIn(T.twist, { center: [0, 0.9, 0], width: 6.2, az: 10, el: 7 }, 45),
      [T.loop - 0.2, { center: [0, 0.8, 0], width: 5.9, az: 4, el: 8 }, 'linear'],
      ...whipOut(T.loop, { center: [0, 0.8, 0], width: 5.9, az: 2, el: 8 }, 40),
      ...whipIn(T.loop, { center: [0.1, 0.5, 0], width: 5.2, az: -20, el: 11 }, -45),
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    function update(t) {
      ctxT = t;
      stage.floor.position.y = -RD - 0.05;
      stage.aimKey([0, 0, 0], 3.2, [3.5, 7.5, 6.0]);
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      let sh = 0;
      for (const r of releases) sh += shake(t, r - 0.02, 0.012, 0.25);
      sh += shake(t, tThump, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);

      // the glass move
      const solid = t < 3 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : t >= T.loop ? 0.95 * ramp(t, T.loop + 0.45, T.end, 'inOut') : 0;
      fronts.forEach((m) => setOpacity(m, solid));

      // tires and the pad they press
      const x1 = xTire1(t), x2 = xTire2(t);
      placeTire(tire1, x1); placeTire(tire2, x2);
      const d = dOf(t);
      pad.position.y = -d;
      for (const [tr, xc] of [[tire1, x1], [tire2, x2]]) {
        const on = xc !== null && dGeo(xc) > 0.004 && t >= T.squash && t < T.payoff + 0.1 ? window01(t, tPushes - 0.1, tDown + 0.6, 0.2, 0.3) : 0;
        tr.edgeMat.color.copy(YEL); tr.edgeMat.opacity = on; tr.edge.visible = on > 0.02;
      }

      // wipers bend as each eye slides past
      wipers.forEach((w) => placeWiper(w, t));
      const wl = t >= T.wipe && t < T.payoff ? window01(t, tWipers - 0.05, T.payoff, 0.2, 0.2) * (0.6 + 0.4 * pulse(t, tWipers + 0.15, 0.5)) : 0;
      edgeLineMat.color.copy(glowCol(C.cold, 2.0)); edgeLineMat.opacity = wl; edgeLine.visible = wl > 0.02;
      { const ye = eyeY(t), dy = YW - ye; const p = Math.abs(dy) < EYE.r ? Math.sqrt(EYE.r * EYE.r - dy * dy) : 0; edgeLine.position.set(-(PAD.x + p + 0.03), YW, 0); }
      M.wiper.emissiveIntensity = 0.35 * wl;

      // water squeezed up while the pad sinks (wipe line), and the rainwater's surface line
      const wet = t >= T.wipe && t < T.payoff ? window01(t, tSlide, T.payoff - 0.05, 0.4, 0.3) : 0;
      squirt.forEach((f, i) => f.update(t, { speed: 0.9, amount: wet, phase: i * 0.37 }));
      const wline = t >= T.wipe && t < T.payoff ? window01(t, tRain - 0.05, T.payoff - 0.1, 0.2, 0.3) * (0.55 + 0.45 * pulse(t, tRain + 0.2, 0.6)) : 0;
      waterLineMat.color.copy(glowCol(C.cold, 2.0)); waterLineMat.opacity = wline; waterLine.visible = wline > 0.02;

      // grime: splashes on in the problem line, each spot gone when its point passes the wiper edge
      grimeMeshes.forEach(({ m, g }) => {
        const inn = ramp(t, g.appear, g.appear + 0.18, 'outBack');
        const gone = t >= g.wiped;
        const vis = t >= g.appear && !gone && t < T.payoff + 0.2;
        m.visible = vis;
        if (vis) m.scale.set(g.size * 0.45 * inn, g.size * inn, g.size * inn);
      });

      // eye glow: "glowing" (part), dull while dirty, bright when clean (payoff), flashes on each blink
      const dirty = t >= tSplash && t < tFirstWipe + 0.6;
      let glow = 0;
      if (t < T.problem) glow = 0.75 * window01(t, tGlowing, T.problem, 0.3, 0.3) + 0.4 * pulse(t, tGlass + 0.2, 0.6);
      else if (t >= T.payoff && t < T.twist) glow = 1.0 * ramp(t, tClean + 0.05, tClean + 0.35);
      else if (t >= T.twist && t < T.loop) glow = 0.35 + 0.65 * Math.max(...releases.map((r) => pulse(t, r + 0.12, 0.45)));
      else if (t < 3) glow = 0.8 * pulse(t, tWash + 0.15, 0.7);
      if (dirty && t < T.payoff) glow *= 0.2;
      M.eye.emissiveIntensity = glow;
      M.pad.emissiveIntensity = 0.3 * (t < T.problem ? pulse(t, tRubberP + 0.2, 0.7) : 0);

      // headlight beam: blocked by grime (problem), sent straight back (payoff "clean")
      const target = V3(-(PAD.x + EYE.r), eyeY(t), EYE.z);
      let beamU = 0, backU = 0, stopO = 0;
      if (t >= T.problem && t < T.squash) { beamU = ramp(t, tDirty - 0.05, tDirty + 0.35, 'inOut'); stopO = ramp(t, tCant + 0.05, tCant + 0.2, 'outBack'); }
      if (t >= T.payoff && t < T.twist) { beamU = ramp(t, tClean - 0.35, tClean + 0.05, 'inOut'); backU = ramp(t, tClean + 0.05, tClean + 0.45, 'inOut'); }
      beamMat.color.copy(YEL); beamMat.opacity = 0.85; placeBeam(beam, SRC, target, beamU);
      backMat.color.copy(YEL); backMat.opacity = 0.85; placeBeam(back, target.clone().add(V3(0, 0.07, 0)), SRC.clone().add(V3(0, 0.07, 0)), backU);
      lamp.visible = beamU > 0.01; lamp.material.color.copy(YEL); lamp.material.opacity = Math.min(1, beamU * 3);
      stopG.visible = stopO > 0.01; stopG.position.copy(target).add(V3(-0.06, 0, 0)); stopG.scale.setScalar(Math.max(0.01, stopO));
      stopMat.color.copy(RED); stopMat.opacity = 1; stopCore.color.set('#ffffff').multiplyScalar(1.2); stopCore.opacity = 1;

      // green rings: "out of the tire's way" (sink), "clean" (payoff), each blink (twist)
      let rg = 0;
      if (t >= T.sink && t < T.wipe) rg = window01(t, tWay - 0.1, T.wipe - 0.05, 0.15, 0.25);
      else if (t >= T.payoff && t < T.twist) rg = window01(t, tClean + 0.1, T.twist - 0.05, 0.15, 0.25);
      else if (t >= T.twist && t < T.loop) rg = Math.max(...releases.map((r) => pulse(t, r + 0.12, 0.5)));
      ringMat.color.copy(GREEN); ringMat.opacity = rg; ring.visible = rg > 0.02;
      ring.position.set(-(PAD.x + EYE.r + 0.01), eyeY(t), EYE.z); ring.scale.setScalar(1 + 0.25 * (1 - rg));
      ring2Mat.color.copy(GREEN); ring2Mat.opacity = rg; ring2.visible = rg > 0.02;
      ring2.position.set(-(PAD.x + EYE.r + 0.01), eyeY(t), -EYE.z); ring2.scale.setScalar(1 + 0.25 * (1 - rg));

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.05, 'slide', -17, { dur: 1.6 });
    releases.forEach((r) => SND(r + 0.02, 'click', -12, { pitch: 1.25 }));
    SND(tGlowing + 0.1, 'shimmer', -16);
    SND(tGlass + 0.15, 'pop', -12, { pitch: 1.1 });
    SND(tRubberP + 0.15, 'pop', -12, { pitch: 0.9 });
    cutWhoosh(T.problem);
    GR.forEach((g, i) => { if (i % 2 === 0) SND(g.appear, 'tick', -16, { pitch: 0.8 + 0.05 * i }); });
    SND(tDirty + 0.05, 'whoosh', -18, { dur: 0.4 });
    SND(tCant + 0.1, 'buzz', -14, { pitch: 1.0 });
    cutWhoosh(T.squash);
    SND(T.squash + 0.1, 'slide', -15, { dur: tPushes - T.squash });
    // the thump onto the iron rim, from the tire's own path
    { let prev = 0; for (let tt = T.squash; tt < T.payoff; tt += DT) { const x = xTire1(tt); const up = x === null ? 0 : (cyOf(x) - R) / RIM_Y; if (prev < 0.5 && up >= 0.5) SND(tt, 'thunk', -13, { pitch: 1.0 }); prev = up; } }
    SND(tPushes + 0.1, 'slide', -16, { dur: 1.0, pitch: 0.8 });
    SND(tSinkW + 0.05, 'slide', -15, { dur: 0.8 });
    SND(tWay + 0.15, 'tick', -13, { pitch: 1.3 });
    // the squeak of each grime spot being wiped (one per few spots)
    [...GR].sort((a, b) => a.wiped - b.wiped).forEach((g, i) => { if (i % 3 === 0 && g.wiped < T.payoff) SND(g.wiped, 'tick', -16, { pitch: 1.5 + 0.05 * i }); });
    SND(tWipers + 0.15, 'pop', -12, { pitch: 1.2 });
    SND(tRain + 0.1, 'whoosh', -17, { dur: 0.5 });
    SND(tRain + 0.25, 'pop', -13, { pitch: 1.35 });
    cutWhoosh(T.payoff);
    SND(T.payoff + 0.1, 'slide', -15, { dur: 1.0 });
    SND(tClean + 0.35, 'ding', -12, { pitch: 1.2 });
    cutWhoosh(T.twist);
    for (const tb of [tBlink1, tBlink2]) { SND(tb - 0.35, 'whoosh', -15, { dur: 0.5 }); SND(tb - 0.1, 'thunk', -14, { pitch: 1.1 }); }
    SND(tWipes + 0.1, 'shimmer', -16);
    cutWhoosh(T.loop);
    SND(T.loop + 0.05, 'slide', -16, { dur: 1.6 });
    SND(tThump, 'thunk', -13, { pitch: 1.0 });
    SND(T.end - 0.5, 'shimmer', -15);
    sounds.sort((a, b) => a.t - b.t);
    return { update, sounds };
  },
};
