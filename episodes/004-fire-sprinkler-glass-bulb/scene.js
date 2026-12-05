// Episode 004 — the fire sprinkler's glass bulb.
// Two "sets" share the stage and are joined by whip-pans:
//   room — a branch pipe under a ceiling (sliced, water inside) with three pendent sprinkler heads; smoke,
//          a fire on the floor under the middle head, its heat rising, and the water sprays.
//   head — one pendent head close up, its body sliced: the water held back by the cap, the glass bulb
//          wedged between the cap and the frame's screw, the deflector below. The bulb heats, bursts, the
//          cap is shoved out and the water hits the deflector.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, sectionPlanes, withClip, cue, BRAND, duration } = ctx;
    const { ramp, pulse, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      bulb: cue('bulb') - 0.08, water: cue('water') - 0.08, liquid: cue('liquid') - 0.08, heat: cue('heat') - 0.08,
      burst: cue('burst') - 0.08, spray: cue('spray') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.05, end: duration,
    };
    // hook: the movie version (every head spraying in smoke), then the real one
    const tReal = cue('hook:real') - 0.1;
    const tHeatW = cue('hook:heat') - 0.05;
    // bulb line
    const tGlass = cue('bulb:glass') - 0.08;
    const tJam = cue('bulb:jammed') - 0.05;
    const tCap = cue('bulb:cap') - 0.08;
    // water line
    const tWaterW = cue('water:water') - 0.08;
    const tPush = cue('water:pushing') - 0.05;
    // liquid line
    const tLiquid = cue('liquid:liquid') - 0.08;
    const tExpand = [cue('liquid:expands') - 0.05, cue('liquid.end') + 0.15];
    // heat line: room (fire, heat rising), then back to the bulb (swelling, pressure)
    const tFire = cue("heat:fire's") - 0.1;
    const tRises = cue('heat:rises') - 0.05;
    const tSwell = cue('heat:liquid') - 0.12;                  // whip back to the head
    const tSwells = cue('heat:swells') - 0.05;
    const tBuilds = cue('heat:builds') - 0.05;
    // burst line
    const tBurst = cue('burst:bursts') + 0.12;                 // the glass breaks on the word
    const tShove = cue('burst:shoves') - 0.05;                 // the water pushes the cap out
    // spray line
    const tHits = cue('spray:hits') - 0.05;
    const tDefl = cue('spray:deflector') - 0.08;
    const tRoomSpray = cue('spray:sprays') - 0.1;              // whip back to the room
    // twist: each head has its own bulb; only the one over the fire is open
    const tEach = [cue('twist:each') - 0.02, cue('twist:own') - 0.02, cue('twist:bulb') - 0.02];
    const tOnly = cue('twist:only') - 0.05;
    const tOpen = cue('twist:open') + 0.12;
    // loop: the movie version again -> frame 0
    const tWhole = cue('loop:whole') - 0.1;

    const setAt = (t) => (t < T.bulb ? 'room' : t < T.heat ? 'head' : t < tSwell ? 'room' : t < tRoomSpray ? 'head' : 'room');

    // ------------------------------------------------------------------ the story's state
    // the movie version: every head spraying (hook, until "Real"; and the loop line)
    const movie = (t) => (t < T.bulb ? 1 - ramp(t, tReal, tReal + 0.35) : t >= T.loop ? ramp(t, tWhole - 0.1, tWhole + 0.4) : 0);
    // smoke under the ceiling (the whole hook, and the loop)
    const smoke = (t) => (t < T.bulb ? 1 : t >= T.loop ? ramp(t, T.loop, T.loop + 0.5) : 0);
    // the fire under the middle head (0 none .. 1 full)
    const fire = (t) => {
      if (t < T.heat) return t < T.bulb ? 0.45 * ramp(t, tHeatW - 0.1, tHeatW + 0.35, 'outCubic') : 0.45;
      if (t < tRoomSpray) return 0.45 + 0.55 * ramp(t, tFire - 0.2, tFire + 0.4, 'outCubic');
      if (t < T.loop) return 1 - 0.85 * ramp(t, tRoomSpray + 0.3, tOpen, 'inOut');
      return 0.15 * (1 - ramp(t, T.loop, T.loop + 0.45));
    };
    // heat rising from the fire (amount of the stream shown, 0..1)
    const heatAmt = (t) => {
      if (t < T.bulb) return 0.55 * ramp(t, tHeatW, tHeatW + 0.6, 'linear');
      if (t < T.loop) return Math.max(0.3, ramp(t, tFire - 0.1, tRises + 0.9, 'linear')) * (t < tRoomSpray ? 1 : 1 - 0.75 * ramp(t, tRoomSpray + 0.3, tOpen));
      return 0.25 * (1 - ramp(t, T.loop, T.loop + 0.4));
    };
    // bulb liquid temperature (0 cool .. 1 at its rating)
    const temp = (t) => {
      if (t < T.liquid) return 0;
      return 0.45 * ramp(t, tExpand[0], tExpand[1], 'inOut') + 0.55 * ramp(t, tFire, tBuilds + 0.35, 'inOut');
    };
    // the air bubble left in the liquid: it is taken up as the liquid expands
    const bubble = (t) => (t < T.liquid ? 1 : 1 - 0.55 * ramp(t, tExpand[0], tExpand[1], 'inOut') - 0.45 * ramp(t, tSwells - 0.1, tBuilds, 'inOut'));
    // the middle head is open (bulb gone) from the burst until the loop
    const broken = (t) => t >= tBurst && t < T.loop;
    // water leaving the middle head (0..1): starts when the cap is shoved out
    const flowAmt = (t) => (t < tShove || t >= T.loop ? 0 : ramp(t, tShove + 0.05, tHits + 0.2, 'linear'));

    // ------------------------------------------------------------------ materials
    const { back: clipBack, front: clipFront } = sectionPlanes();
    const PIPE = '#6f7682', PIPE_CUT = '#98a0ad';
    const BRASS_CUT = '#e2bd6b';
    const M = {
      body: mat.brass(), bodyCut: mat.cut(BRASS_CUT),
      bodyFront: mat.brass({ transparent: true }),
      pipe: mat.metal(PIPE, 0.4), pipeCut: mat.cut(PIPE_CUT),
      pipeFront: mat.metal(PIPE, 0.4, { transparent: true }),
      glass: mat.ghost(C.ghost, 0.035, 0.42),
      roomPipe: withClip(mat.metal(PIPE, 0.4), clipBack),
      roomPipeFront: withClip(mat.metal(PIPE, 0.4, { transparent: true }), clipFront),
      roomPipeGlass: withClip(mat.ghost(C.ghost, 0.035, 0.42), clipFront),
      roomInner: withClip(new THREE.MeshStandardMaterial({ color: col('#3a404c'), metalness: 0.6, roughness: 0.6, side: THREE.DoubleSide }), clipBack),
      frame: mat.brass(),
      screw: mat.metal('#c9ced6', 0.3),
      ceiling: mat.plastic('#596172', 0.85),
      bulbGlass: mat.glass('#eaf4ff', 0.3),
      bubble: mat.glass('#fff7ec', 0.55),
    };
    M.bulbGlass.depthWrite = false;
    const noShadow = (o) => { o.traverse((m) => { m.castShadow = false; m.receiveShadow = false; }); return o; };
    const lathe = (pts, m, phiStart = 0, phiLength = Math.PI * 2, seg = 72) => P.mesh(new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg, phiStart, phiLength), m);
    const closed = (pts) => [...pts, pts[0]];

    // ------------------------------------------------------------------ the head, in its own units
    // y up; the thread top at 1.55, the pipe stub up to 2.6; the cap under the orifice at 0.6–0.8; the bulb
    // from -0.68 to 0.6; the frame's boss and screw at -0.97..-0.64; the deflector at -1.0.
    const BODY_PROFILE = [[0.17, 0.72], [0.5, 0.72], [0.5, 1.0], [0.36, 1.0], [0.36, 1.55], [0.27, 1.55], [0.27, 1.0], [0.17, 0.86]];
    const FIT_PROFILE = [[0.36, 1.2], [0.52, 1.2], [0.52, 1.85], [0.34, 1.85], [0.34, 1.75], [0.36, 1.75]];
    const STUB_PROFILE = [[0.34, 1.85], [0.42, 1.85], [0.42, 2.25], [0.34, 2.25]];
    const WATER_PROFILE = [[0, 0.8], [0.163, 0.8], [0.163, 0.86], [0.265, 1.0], [0.265, 1.55], [0.355, 1.55], [0.355, 1.75], [0.335, 1.75], [0.335, 2.25], [0, 2.25]];
    const CAP_PROFILE = [[0, 0.6], [0.2, 0.6], [0.215, 0.63], [0.215, 0.7], [0.205, 0.72], [0.163, 0.72], [0.163, 0.8], [0, 0.8]];
    const BULB_PROFILE = [[0, -0.68], [0.05, -0.665], [0.1, -0.59], [0.14, -0.46], [0.15, -0.3], [0.15, 0.3], [0.14, 0.43], [0.1, 0.535], [0.05, 0.59], [0, 0.6]];
    const LIQ_PROFILE = BULB_PROFILE.map(([r, y]) => [r * 0.8, y * 0.93 - 0.005]);
    const BUBBLE_Y = 0.4, BUBBLE_R = 0.075;
    const ARM_PTS = [[0.4, 0.74, 0], [0.5, 0.45, 0], [0.47, -0.1, 0], [0.31, -0.55, 0], [0.12, -0.8, 0]];
    const DEFL_Y = -1.0;
    const deflOutline = P.gearPts({ teeth: 18, rOuter: 0.64, rRoot: 0.5, toothFrac: 0.45 });

    function frameParts(parent, defMat) {
      for (const s of [1, -1]) parent.add(P.tube(ARM_PTS.map(([x, y, z]) => [x * s, y, z]), 0.065, M.frame, { tension: 0.5, segments: 60 }));
      const boss = P.mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.25, 40), M.frame); boss.position.y = -0.845; parent.add(boss);
      const screw = P.mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 24), M.screw); screw.position.y = -0.68; parent.add(screw);
      const defl = P.extrude(deflOutline, 0.035, defMat, { holes: [P.circlePts(0, 0, 0.06, 24)], bevel: 0.008 });
      defl.rotation.x = -Math.PI / 2; defl.position.y = DEFL_Y; parent.add(defl);
      return defl;
    }
    function bulbParts(parent, liqMat) {
      const g = new THREE.Group(); parent.add(g);
      const liq = lathe(LIQ_PROFILE, liqMat, 0, Math.PI * 2, 48); liq.renderOrder = 4; g.add(liq);
      const shell = lathe(BULB_PROFILE, M.bulbGlass, 0, Math.PI * 2, 48); shell.renderOrder = 6; noShadow(shell); g.add(shell);
      return { g, liq, shell };
    }

    // ================================================================== HEAD SET
    const head = new THREE.Group(); scene.add(head);
    // sliced body, fitting and pipe stub: back half solid with cut faces, front half skin (fades) + glass
    for (const [prof, m, mf, mc] of [[BODY_PROFILE, M.body, M.bodyFront, M.bodyCut], [FIT_PROFILE, M.pipe, M.pipeFront, M.pipeCut], [STUB_PROFILE, M.pipe, M.pipeFront, M.pipeCut]]) {
      head.add(P.latheCut(prof, m, mc, { phiStart: Math.PI / 2, phiLength: Math.PI, segments: 96 }));
      head.add(lathe(closed(prof), mf, -Math.PI / 2, Math.PI, 96));
      head.add(noShadow(lathe(closed(prof), M.glass, -Math.PI / 2, Math.PI, 96)));
    }
    M.body.side = THREE.DoubleSide; M.pipe.side = THREE.DoubleSide; M.bodyFront.side = THREE.DoubleSide; M.pipeFront.side = THREE.DoubleSide;
    const headFronts = [M.bodyFront, M.pipeFront];
    // the water held behind the cap
    const waterMat = mat.liquid(C.cold, 0.62); waterMat.depthWrite = false;
    const water = lathe(WATER_PROFILE, waterMat, 0, Math.PI * 2, 64); water.renderOrder = 3; noShadow(water); head.add(water);
    // cap (moves when it is shoved out)
    const capMat = mat.signal('#c9ced6', 0); capMat.metalness = 0.7; capMat.roughness = 0.3; capMat.emissive = col(C.accent);
    const capG = new THREE.Group(); head.add(capG);
    const capPivot = new THREE.Group(); capPivot.position.y = 0.7; capG.add(capPivot);
    { const c = lathe(CAP_PROFILE, capMat, 0, Math.PI * 2, 48); c.position.y = -0.7; capPivot.add(c); }
    // frame, screw, deflector
    const deflMat = mat.signal(C.brass, 0); deflMat.metalness = 0.8; deflMat.roughness = 0.32; deflMat.emissive = col(C.accent);
    frameParts(head, deflMat);
    // the bulb: glass, liquid, air bubble, and an accent rim for "look here"
    const liqMat = mat.liquid(C.hot, 0.88); liqMat.emissiveIntensity = 0.15;
    const hb = bulbParts(head, liqMat);
    const bub = P.mesh(new THREE.SphereGeometry(BUBBLE_R, 32, 16), M.bubble); bub.position.y = BUBBLE_Y; bub.renderOrder = 5; noShadow(bub); hb.g.add(bub);
    const rimMat = mat.ghost(C.accent, 0.0, 0.0);
    const rim = lathe(BULB_PROFILE, rimMat, 0, Math.PI * 2, 48); rim.scale.set(1.12, 1.03, 1.12); rim.renderOrder = 7; noShadow(rim); hb.g.add(rim);
    // glass shards and liquid drops for the burst (pure functions of the time since the burst)
    const shardMat = mat.glass('#eaf4ff', 0.55); shardMat.depthWrite = false;
    const dropMat = mat.emissive(C.hot, 1.4); dropMat.transparent = true;
    const shards = [];
    for (let i = 0; i < 22; i++) {
      const a = rand(i * 7 + 1) * Math.PI * 2, y = lerp(-0.55, 0.5, rand(i * 7 + 2)), s = 0.05 + 0.07 * rand(i * 7 + 3);
      const geo = new THREE.BufferGeometry().setFromPoints([V3(-s, -s * 0.6, 0), V3(s, -s * 0.4, 0), V3(s * 0.1 * (rand(i) - 0.5), s, 0)]);
      geo.computeVertexNormals();
      const m = new THREE.Mesh(geo, shardMat); m.renderOrder = 8; head.add(m);
      const sp = 1.3 + 1.4 * rand(i * 7 + 4);
      shards.push({ m, p0: V3(Math.cos(a) * 0.14, y, Math.sin(a) * 0.14), v: V3(Math.cos(a) * sp, 0.4 + 1.2 * rand(i * 7 + 5), Math.sin(a) * sp), spin: V3(rand(i * 7 + 6) * 14 - 7, rand(i * 3 + 9) * 14 - 7, rand(i * 5 + 4) * 10 - 5) });
    }
    const drops = [];
    for (let i = 0; i < 14; i++) {
      const a = rand(i * 11 + 50) * Math.PI * 2, y = lerp(-0.45, 0.4, rand(i * 11 + 51)), sp = 0.9 + 1.2 * rand(i * 11 + 52);
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.024, 10, 8), dropMat); m.renderOrder = 8; head.add(m);
      drops.push({ m, p0: V3(Math.cos(a) * 0.1, y, Math.sin(a) * 0.1), v: V3(Math.cos(a) * sp, 0.3 + 0.8 * rand(i * 11 + 53), Math.sin(a) * sp) });
    }
    // annotation arrows: the water pushing on the cap; the pressure inside the bulb
    const waterArrowMat = mat.emissive('#9fd8ff', 2.1); waterArrowMat.transparent = true; waterArrowMat.depthTest = false;
    const waterArrows = [-0.13, 0, 0.13].map((x) => { const a = P.arrow(waterArrowMat, { shaft: 0.03, head: 0.075, headLength: 0.14 }); a.renderOrder = 12; head.add(a); return { a, x }; });
    const pressArrowMat = mat.emissive(C.hot, 2.0); pressArrowMat.transparent = true; pressArrowMat.depthTest = false;
    const pressArrows = [[1, -0.22], [-1, -0.22], [1, 0.18], [-1, 0.18]].map(([s, y]) => { const a = P.arrow(pressArrowMat, { shaft: 0.018, head: 0.05, headLength: 0.1 }); a.renderOrder = 12; head.add(a); return { a, s, y }; });
    // the water stream out of the open head: down the orifice, onto the deflector, out in an umbrella
    const streamCurve = (a, yD, scale = 1, cx = 0) => {
      const c = Math.cos(a), s = Math.sin(a);
      const pt = (r, y) => V3(cx + c * r * scale, yD + (y - DEFL_Y) * scale, s * r * scale);
      return new THREE.CatmullRomCurve3([pt(0.11, 0.78), pt(0.12, -0.55), pt(0.2, -0.9), pt(0.6, -0.96), pt(1.05, -1.25), pt(1.5, -1.9), pt(1.75, -2.6)], false, 'catmullrom', 0.4);
    };
    const NSTREAM = 12;
    const jetMat = mat.liquid(C.cold, 0.4); jetMat.depthWrite = false;
    const jet = P.mesh(new THREE.CylinderGeometry(0.15, 0.17, 1.0, 40, 1, true), jetMat); jet.renderOrder = 8; noShadow(jet); head.add(jet);
    const headStreams = [];
    for (let i = 0; i < NSTREAM; i++) {
      const f = P.flow(streamCurve((i / NSTREAM) * Math.PI * 2 + 0.2, DEFL_Y), { count: 16, size: 0.035, color: C.cold, intensity: 2.0 });
      f.renderOrder = 9; f.material.transparent = true; head.add(f); headStreams.push(f);
    }

    // ================================================================== ROOM SET
    const room = new THREE.Group(); scene.add(room);
    const PY = 1.3, PR = 0.16, PRI = 0.125;            // branch pipe axis height, outer / inner radius
    const CEIL_Y = 1.62;
    const HS = 0.3;                                    // head scale in the room
    const HEAD_X = [-1.7, 0, 1.7];
    const HY0 = PY - 2.25 * HS + 0.06;                   // head origin height (stub top reaches into the pipe)
    const ROOM_DEFL_Y = HY0 + DEFL_Y * HS;
    const FLOOR_Y = -1.75;
    // ceiling slab (casts no shadow, so the key light still reaches the heads)
    { const c = P.box(7.0, 0.26, 3.2, M.ceiling, 0.04); c.position.set(0, CEIL_Y + 0.13, -0.5); c.castShadow = false; room.add(c); }
    // the branch pipe, sliced: back half solid, cut faces, inner wall, front skin + glass, water inside
    const xCyl = P.axisCylinder;
    const pipeG = new THREE.Group(); pipeG.position.y = PY; room.add(pipeG);   // a pure y-shift keeps the z = 0 section plane
    pipeG.add(xCyl(PR, -3.4, 3.4, M.roomPipe));
    pipeG.add(xCyl(PRI, -3.4, 3.4, M.roomInner, { open: true }));
    const roomPipeFront = xCyl(PR, -3.4, 3.4, M.roomPipeFront); pipeG.add(roomPipeFront);
    pipeG.add(noShadow(xCyl(PR, -3.4, 3.4, M.roomPipeGlass)));
    pipeG.add(P.cutFace([[-3.4, -PR, 3.4, -PRI], [-3.4, PRI, 3.4, PR]], M.pipeCut, 0.001));
    const roomWaterMat = mat.liquid(C.cold, 0.55); roomWaterMat.depthWrite = false;
    { const w = xCyl(PRI - 0.004, -3.4, 3.4, roomWaterMat); w.renderOrder = 3; noShadow(w); pipeG.add(w); }
    // hangers from the pipe to the ceiling
    for (const x of [-2.6, -0.85, 0.85, 2.6]) {
      const r = P.mesh(new THREE.CylinderGeometry(0.025, 0.025, CEIL_Y - PY, 12), M.screw); r.position.set(x, (CEIL_Y + PY) / 2, 0); room.add(r);
      const ring = P.mesh(new THREE.TorusGeometry(PR + 0.02, 0.022, 10, 40), M.screw); ring.position.set(x, PY, 0); ring.rotation.y = Math.PI / 2; room.add(ring);
    }
    // three heads (whole, not sliced)
    const roomHeads = HEAD_X.map((x, i) => {
      const g = new THREE.Group(); g.position.set(x, HY0, 0); g.scale.setScalar(HS); room.add(g);
      g.add(lathe(closed(BODY_PROFILE), M.body, 0, Math.PI * 2, 64));
      g.add(lathe(closed(FIT_PROFILE), M.pipe, 0, Math.PI * 2, 64));
      g.add(lathe(closed(STUB_PROFILE), M.pipe, 0, Math.PI * 2, 64));
      const cap = lathe(CAP_PROFILE, M.screw, 0, Math.PI * 2, 32); g.add(cap);
      frameParts(g, M.frame);
      const lm = mat.liquid(C.hot, 0.88); lm.emissiveIntensity = 0.15;
      const b = bulbParts(g, lm);
      const ringMat = mat.glow();
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.5, 0.03, 10, 64), ringMat); ring.position.set(0, -0.05, 0.3); ring.scale.set(1, 1.75, 1); ring.renderOrder = 12; g.add(ring);
      const flows = [];
      for (let k = 0; k < 10; k++) {
        const f = P.flow(streamCurve((k / 10) * Math.PI * 2 + 0.3 + i, ROOM_DEFL_Y, 0.75, x), { count: 12, size: 0.04, color: C.cold, intensity: 2.0 });
        f.renderOrder = 9; f.material.transparent = true; room.add(f); flows.push(f);
      }
      return { g, cap, b, lm, ring, ringMat, flows };
    });
    // fire on the floor under the middle head: flame tongues (flicker from sines, pure function of t)
    const coneGeo = (r, h) => {
      const pts = [];
      for (let i = 0; i <= 24; i++) { const u = i / 24; pts.push(new THREE.Vector2(r * Math.pow(u, 0.35) * Math.pow(1 - u, 1.1) / 0.449, u * h)); }
      return new THREE.LatheGeometry(pts, 24);
    };
    const flameO = mat.emissive(C.hot, 1.45); flameO.transparent = true; flameO.depthWrite = false;
    const flameM = mat.emissive('#ffa040', 1.35); flameM.transparent = true; flameM.depthWrite = false;
    const flameI = mat.emissive('#ffd890', 1.15); flameI.transparent = true; flameI.depthWrite = false;
    const gO = coneGeo(0.17, 0.9), gM = coneGeo(0.11, 0.66), gI = coneGeo(0.06, 0.42);
    const tongues = [[0, 0, 1.0], [-0.24, 0.1, 0.75], [0.23, -0.06, 0.8], [0.08, 0.24, 0.62], [-0.1, -0.24, 0.66], [0.33, 0.16, 0.5], [-0.34, -0.1, 0.52]].map(([x, z, h], i) => {
      const g = new THREE.Group(); g.position.set(x, FLOOR_Y, z); room.add(g);
      [[gO, flameO, 8], [gM, flameM, 9], [gI, flameI, 10]].forEach(([geo, m, ro]) => { const o = new THREE.Mesh(geo, m); o.renderOrder = ro; g.add(o); });
      return { g, h, seed: i * 1.9 + 0.4 };
    });
    // heat rising from the fire to the ceiling and spreading under it
    const heatFlows = [[-0.9, -0.3], [0.9, 0.2], [-0.45, 0.45], [0.5, -0.4], [0, 0]].map(([ex, ez], i) => {
      const c = new THREE.CatmullRomCurve3([V3(ex * 0.15, FLOOR_Y + 0.5, ez * 0.2), V3(ex * 0.1, -0.4, ez * 0.15), V3(ex * 0.15, 0.6, ez * 0.2), V3(ex * 0.55, 1.42, ez * 0.6), V3(ex * 1.6, 1.5, ez * 1.2 - 0.2)], false, 'catmullrom', 0.4);
      const f = P.flow(c, { count: 14, size: 0.045, color: C.hot, intensity: 1.8 }); f.renderOrder = 9; f.material.transparent = true; room.add(f);
      return f;
    });
    // smoke drifting under the ceiling
    const smokeMat = mat.ghost('#8f98a8', 0.3, -0.3); smokeMat.uniforms.uPower.value = 0.8;   // soft-edged puffs
    const smokeFlows = [[1.15, -0.4], [0.95, 0.3], [0.75, -0.1], [1.35, 0.55], [0.6, 0.6]].map(([y, z], i) => {
      const c = new THREE.CatmullRomCurve3([V3(-3.6, y, z), V3(-1.8, y + 0.12, z + 0.15), V3(0, y - 0.08, z - 0.1), V3(1.8, y + 0.1, z + 0.1), V3(3.6, y, z)], false, 'catmullrom', 0.5);
      const geo = new THREE.SphereGeometry(0.16, 16, 10);
      const inst = new THREE.InstancedMesh(geo, smokeMat, 16); inst.frustumCulled = false; inst.renderOrder = 7; room.add(inst);
      const d = new THREE.Object3D(), p = new THREE.Vector3();
      inst.update = (t, amount) => {
        for (let k = 0; k < 16; k++) {
          const u = (((k / 16 + t * 0.045 + i * 0.13) % 1) + 1) % 1;
          c.getPointAt(u, p); d.position.copy(p);
          const s = (0.7 + 0.6 * rand(k * 5 + i * 31)) * (1 + 0.15 * Math.sin(t * 1.3 + k)) * amount;
          d.scale.set(s * 1.6, s, s); d.updateMatrix(); inst.setMatrixAt(k, d.matrix);
        }
        inst.instanceMatrix.needsUpdate = true; inst.visible = amount > 0.01;
      };
      return inst;
    });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [["WHAT'S IN "], ['THE ', ['GLASS?', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: cue('hook:every') + 0.15, size: 108, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 108 });
    overlay.label({ text: 'Glass bulb', anchor: () => V3(0.15, -0.15, 0.05), at: [810, 560], from: tGlass, to: T.water - 0.15 });
    overlay.label({ text: 'Cap', anchor: () => V3(-0.2, 0.66, 0.1), at: [250, 520], from: tCap, to: T.liquid - 0.15 });
    overlay.label({ text: 'Liquid', color: C.hot, anchor: () => V3(-0.08, -0.2, 0.1), at: [250, 1080], from: tLiquid, to: T.heat - 0.15 });
    overlay.label({ text: 'Deflector', anchor: () => V3(-0.55, DEFL_Y, 0.15), at: [270, 560], from: tDefl, to: tRoomSpray - 0.15 });

    // ------------------------------------------------------------------ camera
    const ROOM0 = { center: [0, -0.05, 0], width: 5.5, az: -16, el: -3 };
    const shots = [
      [0, ROOM0],
      [tReal, { center: [0, 0.0, 0], width: 5.1, az: -9, el: -3 }, 'inOut'],
      [T.bulb - 0.25, { center: [0, 0.12, 0], width: 4.3, az: -4, el: -2 }, 'inOut'],
      ...whipOut(T.bulb, { center: [0, 0.14, 0], width: 4.2, az: -2, el: -2 }, 40),
      ...whipIn(T.bulb, { center: [0, 0.35, 0], width: 3.4, az: -22, el: 7 }, -45),
      [tGlass + 0.3, { center: [0, 0.05, 0], width: 2.6, az: -12, el: 6 }, 'inOut'],
      [tCap + 0.2, { center: [0, 0.4, 0], width: 2.25, az: -8, el: 6 }, 'inOut'],
      [T.water + 0.1, { center: [0, 0.5, 0], width: 2.3, az: -4, el: 7 }, 'linear'],
      [tWaterW + 0.3, { center: [0, 1.0, 0], width: 2.7, az: 10, el: 8 }, 'inOut'],
      [T.liquid, { center: [0, 0.95, 0], width: 2.75, az: 12, el: 8 }, 'linear'],
      [tLiquid + 0.35, { center: [0, 0.0, 0], width: 1.95, az: -6, el: 4 }, 'inOut'],
      [T.heat - 0.2, { center: [0, 0.02, 0], width: 1.85, az: -2, el: 4 }, 'linear'],
      ...whipOut(T.heat, { center: [0, 0.02, 0], width: 1.85, az: -1, el: 4 }, 40),
      ...whipIn(T.heat, { center: [0, -0.25, 0], width: 4.7, az: 12, el: -2 }, -45),
      [tRises + 0.7, { center: [0, 0.15, 0], width: 4.2, az: 6, el: -3 }, 'inOut'],
      [tSwell - 0.2, { center: [0, 0.25, 0], width: 3.9, az: 4, el: -3 }, 'linear'],
      ...whipOut(tSwell, { center: [0, 0.25, 0], width: 3.9, az: 4, el: -3 }, -40),
      ...whipIn(tSwell, { center: [0, 0.0, 0], width: 2.05, az: 14, el: 5 }, 45),
      [tBuilds + 0.2, { center: [0, 0.0, 0], width: 1.75, az: 8, el: 5 }, 'inOut'],
      [tBurst - 0.05, { center: [0, 0.0, 0], width: 1.72, az: 7, el: 5 }, 'linear'],
      [tBurst + 0.45, { center: [0, -0.15, 0], width: 2.9, az: 4, el: 7 }, 'outCubic'],
      [tShove + 0.6, { center: [0, -0.5, 0], width: 3.5, az: -2, el: 9 }, 'inOut'],
      [tHits + 0.5, { center: [0, -0.85, 0], width: 4.1, az: -8, el: 12 }, 'inOut'],
      [tRoomSpray - 0.2, { center: [0, -0.9, 0], width: 4.2, az: -10, el: 12 }, 'linear'],
      ...whipOut(tRoomSpray, { center: [0, -0.9, 0], width: 4.2, az: -10, el: 12 }, 40),
      ...whipIn(tRoomSpray, { center: [0, -0.35, 0], width: 4.0, az: -14, el: -2 }, -45),
      [T.twist + 0.3, { center: [0, -0.1, 0], width: 5.3, az: -6, el: -3 }, 'inOut'],
      [tOnly + 0.2, { center: [0, -0.2, 0], width: 4.4, az: 2, el: -2 }, 'inOut'],
      [T.loop, { center: [0, -0.15, 0], width: 4.5, az: 4, el: -2 }, 'linear'],
      [T.end, ROOM0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const GREEN = col(C.go).multiplyScalar(2.2), YELLOW = col(C.accent).multiplyScalar(2.0);
    const flick = (t, s) => 1 + 0.12 * Math.sin(t * 19 + s * 3.1) + 0.07 * Math.sin(t * 31 + s * 1.3) + 0.05 * Math.sin(t * 9 + s);
    const ARR_T = tPush - 0.1;

    function update(t) {
      const set = setAt(t);
      head.visible = set === 'head'; room.visible = set === 'room';
      stage.floor.position.y = set === 'room' ? FLOOR_Y : -2.75;

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, tBurst, 0.04, 0.4) + shake(t, tShove + 0.05, 0.015, 0.25);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.aimKey([s.center[0], s.center[1], 0], 3.4, [3.4, 7.5, 7]);

      const tp = temp(t);
      if (set === 'head') {
        headFronts.forEach((m) => { setOpacity(m, 0); m.depthWrite = false; });
        // highlights: bulb rim, cap, water, liquid, deflector
        const rimA = 0.95 * pulse(t, tGlass + 0.3, 0.55) + 0.6 * pulse(t, tJam + 0.15, 0.35);
        rimMat.uniforms.uRim.value = rimA; rimMat.uniforms.uOpacity.value = 0.08 * rimA; rim.visible = rimA > 0.01;
        capMat.emissiveIntensity = 0.85 * pulse(t, tCap + 0.25, 0.5) + 0.35 * pulse(t, tPush + 0.3, 0.5);
        waterMat.emissiveIntensity = 0.12 + 0.5 * pulse(t, tWaterW + 0.25, 0.55);
        liqMat.emissiveIntensity = 0.15 + 0.6 * pulse(t, tLiquid + 0.2, 0.5) + 1.1 * tp;
        liqMat.color.copy(col(C.hot)).lerp(col('#ffc27a'), 0.35 * tp);
        deflMat.emissiveIntensity = 0.8 * pulse(t, tDefl + 0.25, 0.5);

        // the bulb: bubble shrinks, trembles under pressure, then bursts
        const b = bubble(t);
        bub.scale.setScalar(Math.max(0.001, b)); bub.visible = b > 0.03;
        const tremble = t >= tBuilds && t < tBurst ? 0.006 * ramp(t, tBuilds, tBurst) * Math.sin(t * 90) : 0;
        hb.g.position.x = tremble;
        const whole = t < tBurst;
        hb.g.visible = whole;
        const tau = t - tBurst;
        shards.forEach(({ m, p0, v, spin }) => {
          const on = !whole && tau < 1.2;
          m.visible = on;
          if (!on) return;
          m.position.set(p0.x + v.x * tau, p0.y + v.y * tau - 2.6 * tau * tau, p0.z + v.z * tau);
          m.rotation.set(spin.x * tau, spin.y * tau, spin.z * tau);
        });
        shardMat.opacity = 0.55 * (1 - ramp(tau, 0.8, 1.2));
        drops.forEach(({ m, p0, v }) => {
          const on = !whole && tau < 0.9;
          m.visible = on;
          if (on) m.position.set(p0.x + v.x * tau, p0.y + v.y * tau - 3.2 * tau * tau, p0.z + v.z * tau);
        });
        dropMat.opacity = 1 - ramp(tau, 0.55, 0.9);

        // cap: held until the water shoves it out, then thrown clear through the open front of the frame
        const tc = t - tShove;
        if (tc <= 0) { capG.position.set(0, 0, 0); capPivot.rotation.set(0, 0, 0); capG.visible = true; }
        else {
          capG.position.set(0.55 * tc, -2.2 * tc - 4.5 * tc * tc, 2.2 * tc);
          capPivot.rotation.set(3.5 * tc, 0, -2.5 * tc);
          capG.visible = tc < 0.9;
        }

        // water arrows pushing on the cap (water line, until the cap is gone)
        const wa = (t >= T.water && t < T.liquid) ? window01(t, ARR_T, T.liquid - 0.05, 0.25, 0.2) : 0;
        waterArrowMat.opacity = wa;
        waterArrows.forEach(({ a, x }, i) => {
          const bob = 0.05 * Math.sin((t - ARR_T) * 7 + i * 1.2);
          a.setFromTo([x, 1.42 + bob, 0.05], [x, 0.86, 0.05], ramp(t, ARR_T + i * 0.06, ARR_T + 0.35 + i * 0.06, 'outCubic'));
          a.visible = a.visible && wa > 0.01;
        });
        // pressure arrows pushing the glass outward (swelling, until the burst)
        const pa = (t >= tSwell && t < tBurst) ? ramp(t, tSwells, tSwells + 0.3) * (0.75 + 0.25 * Math.sin(t * 14)) : 0;
        pressArrowMat.opacity = pa;
        pressArrowMat.color.copy(col(C.hot)).multiplyScalar(1.8 + 0.6 * ramp(t, tBuilds, tBurst));
        pressArrows.forEach(({ a, s, y }) => {
          const L = 0.16 + 0.12 * ramp(t, tBuilds, tBurst);
          a.setFromTo([s * 0.17, y, 0.06], [s * (0.17 + L), y, 0.06], 1);
          a.visible = pa > 0.01;
        });

        // the stream
        const fa = flowAmt(t);
        { const top = 0.72, bot = lerp(top, -0.88, ramp(t, tShove, tShove + 0.3, 'inQuad')); jet.visible = fa > 0.001 || (t >= tShove && t < T.loop); jet.scale.y = Math.max(0.001, top - bot); jet.position.y = (top + bot) / 2; }
        headStreams.forEach((f, i) => { f.update(t, { speed: 0.55, amount: fa, phase: (i % 3) * 0.021 }); f.visible = f.visible && fa > 0.01; });
      } else {
        // ROOM: the glass move on the pipe
        const solid = t < 2 ? 0.94 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.94 * ramp(t, T.loop + 0.55, T.end, 'inOut');
        setOpacity(M.roomPipeFront, solid); M.roomPipeFront.depthWrite = false;
        roomPipeFront.visible = solid > 0.004;

        const mv = movie(t);
        roomHeads.forEach((h, i) => {
          const realOpen = i === 1 && broken(t);
          const spray = Math.max(mv, realOpen ? 1 : 0);
          // bulbs: gone while a head sprays; the middle one glows with heat
          h.b.g.visible = spray < 0.5;
          h.cap.visible = spray < 0.5;
          h.lm.emissiveIntensity = 0.15 + (i === 1 ? 1.1 * tp : 0) + 1.1 * pulse(t, tEach[i] + 0.12, 0.4);
          h.flows.forEach((f, k) => { f.update(t, { speed: 0.55, amount: 1, phase: k * 0.31 + i * 0.1 }); f.material.opacity = spray; f.visible = f.visible && spray > 0.01; });
          // rings: yellow on each bulb in turn ("its own bulb"), green on the open head ("only ... open")
          let ra = 0;
          if (t >= T.twist && t < T.loop) {
            const y = pulse(t, tEach[i] + 0.15, 0.5);
            const gOn = i === 1 ? ramp(t, tOnly, tOnly + 0.25) * (1 - ramp(t, T.loop - 0.25, T.loop)) : 0;
            if (gOn > y) { h.ringMat.color.copy(GREEN).multiplyScalar(1 + 0.6 * pulse(t, tOpen, 0.45)); ra = gOn; }
            else { h.ringMat.color.copy(YELLOW); ra = y; }
          }
          h.ring.visible = ra > 0.01; h.ringMat.opacity = 0.95 * ra;
        });
        // fire
        const fr = fire(t);
        tongues.forEach((q) => {
          const f = fr * flick(t, q.seed);
          q.g.visible = fr > 0.02;
          q.g.scale.set(Math.max(0.2, Math.sqrt(fr)), Math.max(0.001, f * q.h), Math.max(0.2, Math.sqrt(fr)));
          q.g.rotation.z = 0.08 * Math.sin(t * 5 + q.seed); q.g.rotation.x = 0.06 * Math.sin(t * 4.3 + q.seed * 2);
        });
        flameO.opacity = 0.85; flameM.opacity = 0.8; flameI.opacity = 0.85;
        const ha = heatAmt(t);
        heatFlows.forEach((f, i) => { f.update(t, { speed: 0.42, amount: Math.min(1, ha * 1.2), phase: i * 0.21 }); f.material.opacity = Math.min(1, ha * 1.5); f.visible = f.visible && ha > 0.01; });
        const sm = smoke(t);
        smokeMat.uniforms.uOpacity.value = 0.3 * sm; smokeMat.uniforms.uRim.value = -0.3 * sm;
        smokeFlows.forEach((f) => f.update(t, sm));
      }
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    SND(0.0, 'whoosh', -17, { dur: tReal + 0.3 });                  // the movie sprays hissing
    [0, 1, 2].forEach((i) => SND(tReal + 0.3 + i * 0.09, 'tick', -12, { pitch: 1 + i * 0.12, pan: (i - 1) * 0.4 }));
    SND(tHeatW + 0.05, 'whoosh', -14, { dur: 0.5, reverse: true });  // the fire catches
    cutWhoosh(T.bulb);
    SND(tGlass, 'pop', -12);
    SND(tJam + 0.12, 'click', -11, { pitch: 1.3 });
    SND(tCap, 'pop', -12, { pitch: 0.85 });
    SND(ARR_T + 0.2, 'slide', -15, { dur: 0.5 });
    SND(ARR_T + 0.45, 'thunk', -14, { pitch: 1.2 });
    SND(tLiquid, 'pop', -12, { pitch: 1.1 });
    [0, 1, 2].forEach((i) => SND(tExpand[0] + 0.15 + i * 0.3, 'tick', -13, { pitch: 0.9 + i * 0.15 }));
    cutWhoosh(T.heat);
    SND(tFire, 'whoosh', -12, { dur: 0.8, reverse: true });
    SND(tRises, 'whoosh', -16, { dur: 1.2 });
    cutWhoosh(tSwell);
    for (let i = 0; i < 6; i++) SND(lerp(tSwells, tBurst - 0.2, i / 5), 'tick', -14 + i * 0.6, { pitch: 1.0 + i * 0.14 });
    SND(tBurst - 0.02, 'thunk', -8);
    SND(tBurst, 'ding', -12, { pitch: 2.2 });
    [0.03, 0.07, 0.12, 0.18, 0.26, 0.35].forEach((d, i) => SND(tBurst + d, 'tick', -12 - i, { pitch: 1.8 + 0.25 * i, pan: (i % 2 ? 0.4 : -0.4) }));
    SND(tShove, 'clunk', -10, { pitch: 1.2 });
    SND(tShove + 0.05, 'whoosh', -12, { dur: tRoomSpray - tShove + 0.2 });
    SND(tHits + 0.1, 'click', -11, { pitch: 0.9 });
    SND(tDefl, 'pop', -12, { pitch: 0.9 });
    cutWhoosh(tRoomSpray);
    SND(tRoomSpray + 0.1, 'whoosh', -15, { dur: T.loop - tRoomSpray - 0.2 });
    tEach.forEach((te, i) => SND(te + 0.15, 'tick', -11, { pitch: 1 + i * 0.12, pan: (i - 1) * 0.4 }));
    SND(tOpen + 0.05, 'ding', -10);
    SND(tWhole, 'whoosh', -13, { dur: T.end - tWhole });
    [0, 2].forEach((i, k) => SND(tWhole + 0.15 + k * 0.08, 'click', -13, { pitch: 1.4, pan: (i - 1) * 0.4 }));

    return { update, sounds };
  },
};
