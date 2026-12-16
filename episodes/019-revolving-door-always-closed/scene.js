// Episode 019 — why a revolving door is never open.
// One model of a four-wing revolving door: a round booth (floor disc, canopy, two curved glass walls with an opening
// to the street on the left and one to the lobby on the right) and a rotor of four glass wings round a centre post.
// Each curved wall is wider than the slice between two wings, so whatever the rotor's angle, a wing tip rests on each
// wall and no slice is ever open to both sides at once.
// Cold street air (blue beads) blows in from the left; each stream is traced against the walls and the wings every
// frame (the same geometry that draws them), so the air always stops exactly where a wall or a wing is.
// Angles: theta is measured counter-clockwise seen from above, point = (R cos theta, y, -R sin theta); the street
// opening is centred on 180 deg, the lobby opening on 0 deg; the rotor turns counter-clockwise.
// Sets: the booth (high three-quarter views and a near plan view, joined by whip-pans) and, for the twist, an
// ordinary swinging door in a wall, built far to the side. Everything is a pure function of time.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, window01, clamp, ease } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
    const DEG = Math.PI / 180;

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), enter: cue('enter'), seal: cue('seal'), open: cue('open'),
      payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration,
    };
    const tBooth = cue('part:booth'), tWings = cue('part:wings'), tMiddle = cue('part:middle');
    const tThrough = cue('problem:through'), tCold = cue('problem:cold'), tStreet = cue('problem:street'), tAir = cue('problem:air');
    const tSlice = cue('enter:slice'), tTwoWings = cue('enter:wings');
    const tPush = cue('seal:push'), tCurved = cue('seal:curved'), tWall = cue('seal:wall');
    const tShuts = cue('open:shuts'), tSlice2 = cue('open:slice'), tLobby = cue('open:lobby');
    const tPStreet = cue('payoff:street'), tConnect = cue('payoff:connect');
    const tNormal = cue('twist:normal'), tDoorOpen = cue('twist:open'), tPours = cue('twist:pours'), tTLobby = cue('twist:lobby');

    // ------------------------------------------------------------------ dimensions
    const R = 1.25;                         // booth radius (the wing tips sweep it)
    const Y0 = -1.2, Y1 = 1.0;              // floor top, canopy underside
    const HALF_OPEN = 38;                   // each opening spans 76 deg; each curved wall 104 deg (> the 90 deg slice)
    const WALLS = [[180 + HALF_OPEN, 360 - HALF_OPEN], [HALF_OPEN, 180 - HALF_OPEN]];   // front (z > 0), back (z < 0)
    const POST_R = 0.1;
    const NX = 30;                          // where the ordinary door of the twist stands
    const wrap = (a) => ((a % 360) + 360) % 360;
    const onWall = (a) => { const w = wrap(a); return WALLS.some(([a0, a1]) => w >= a0 && w <= a1); };
    const P2 = (r, a) => [r * Math.cos(a * DEG), -r * Math.sin(a * DEG)];   // [x, z] of a point at radius r, angle a

    // ------------------------------------------------------------------ the rotor's angle (degrees)
    // It turns at an even walking pace, slows to a stop for "you step into one slice", is pushed round 85 deg on
    // "push" (the wing behind you reaches the curved wall), then 30 deg more so the slice opens to the lobby, and runs
    // on at the same pace. The pace is fitted so the rotor turns a whole number of quarter turns over the video:
    // the last frame matches the first.
    const tA = T.enter - 1.0, tS = T.enter + 0.4;            // slow to a stop
    const tR0 = T.payoff - 0.25, tR1 = tR0 + 1.0;              // run on again
    const SEAL = { t0: tPush - 0.05, t1: tWall + 0.12, d: 85 };
    const OPEN = { t0: cue('open:reaches') + 0.15, t1: tLobby + 0.67, d: 30 };
    const speedShape = (t) => (t < tA ? 1 : t < tS ? 1 - ease.inOutSine((t - tA) / (tS - tA)) : t < tR0 ? 0 : t < tR1 ? ease.inOutSine((t - tR0) / (tR1 - tR0)) : 1);
    const STEP = 1 / 600, N = Math.ceil(T.end / STEP) + 2;
    const S = new Float64Array(N);
    for (let i = 1; i < N; i++) S[i] = S[i - 1] + 0.5 * (speedShape((i - 1) * STEP) + speedShape(i * STEP)) * STEP;
    const look = (tab, t) => { const x = clamp(t, 0, T.end) / STEP, i = Math.min(N - 2, Math.floor(x)), u = x - i; return tab[i] + (tab[i + 1] - tab[i]) * u; };
    const moves = (t) => SEAL.d * ease.inOut(clamp((t - SEAL.t0) / (SEAL.t1 - SEAL.t0))) + OPEN.d * ease.inOut(clamp((t - OPEN.t0) / (OPEN.t1 - OPEN.t0)));
    const sEnd = look(S, T.end);
    const OMEGA = (90 * Math.round((30 * sEnd + SEAL.d + OPEN.d) / 90) - SEAL.d - OPEN.d) / sEnd;   // ~30 deg/s
    const PHI0 = 135 - OMEGA * look(S, tS);                     // your slice stands square to the street at the stop
    const phi = (t) => PHI0 + OMEGA * look(S, t) + moves(t);
    // your slice: between rotor wings 0 (behind you) and 1 (ahead of you); it opens to the lobby when wing 1 passes the
    // lobby opening's edge (found from the same function)
    let tOpens = OPEN.t1;
    for (let t = OPEN.t0; t < OPEN.t1; t += 1 / 600) if (wrap(phi(t) + 90) >= 360 - HALF_OPEN || wrap(phi(t) + 90) < 90) { tOpens = t; break; }
    let tSeals = SEAL.t1;                                       // the wing behind you reaches the front wall
    for (let t = SEAL.t0; t < SEAL.t1; t += 1 / 600) if (wrap(phi(t)) >= 180 + HALF_OPEN) { tSeals = t; break; }

    // ------------------------------------------------------------------ materials
    const M = {
      floor: mat.metal('#59606c', 0.5), post: mat.steel(), frame: mat.metal('#c3cad3', 0.26), seal: mat.rubber(),
      edge: mat.steel(), wallFrame: mat.metal('#8a929e', 0.35),
    };
    const canopySkin = mat.metal('#9aa3af', 0.34, { transparent: true });
    const wallSkin = mat.metal('#7e8896', 0.3, { transparent: true });
    const ghost = mat.ghost(C.ghost, 0.02, 0.28);
    const wallGhost = mat.ghost(C.ghost, 0.05, 0.55);
    const wingGlass = mat.glass('#cfe6ff', 0.2);

    stage.floor.position.y = Y0 - 0.06;

    // ================================================================== THE BOOTH (fixed)
    const floorDisc = P.mesh(new THREE.CylinderGeometry(R + 0.08, R + 0.1, 0.06, 96), M.floor);
    floorDisc.position.y = Y0 - 0.03; scene.add(floorDisc);
    const canopyGeo = new THREE.CylinderGeometry(R + 0.1, R + 0.1, 0.18, 96);
    const canopy = P.mesh(canopyGeo, canopySkin, { cast: false }); canopy.position.y = Y1 + 0.09; scene.add(canopy);
    const canopyGhost = P.mesh(canopyGeo, ghost, { cast: false, receive: false }); canopyGhost.position.y = Y1 + 0.09; scene.add(canopyGhost);
    // the curved walls (three.js cylinder angle = theta + 90 deg)
    const H = Y1 - Y0;
    for (const [a0, a1] of WALLS) {
      const g = new THREE.CylinderGeometry(R + 0.02, R + 0.02, H, 64, 1, true, (a0 + 90) * DEG, (a1 - a0) * DEG);
      const sk = P.mesh(g, wallSkin, { cast: false }); sk.position.y = (Y0 + Y1) / 2; scene.add(sk);
      const gh = P.mesh(g, wallGhost, { cast: false, receive: false }); gh.position.y = (Y0 + Y1) / 2; scene.add(gh);
      const rails = new THREE.Group(); rails.rotation.y = a0 * DEG; scene.add(rails);   // steel rails along the wall's top and foot
      for (const [y, r] of [[Y1 - 0.02, 0.04], [Y0 + 0.03, 0.035]]) {
        const m = P.mesh(new THREE.TorusGeometry(R + 0.03, r, 10, 72, (a1 - a0) * DEG), M.wallFrame); m.rotation.x = -Math.PI / 2; m.position.y = y; rails.add(m);
      }
      for (const a of [a0, a1]) {                               // the posts at the openings' edges
        const [x, z] = P2(R + 0.03, a);
        const p = P.mesh(new THREE.CylinderGeometry(0.035, 0.035, H, 16), M.edge); p.position.set(x, (Y0 + Y1) / 2, z); scene.add(p);
      }
    }

    // ================================================================== THE ROTOR (turns about y)
    const rotor = new THREE.Group(); scene.add(rotor);
    const post = P.mesh(new THREE.CylinderGeometry(POST_R, POST_R, H, 40), M.post); post.position.y = (Y0 + Y1) / 2; rotor.add(post);
    const glowMat = () => mat.glow();
    const glowMesh = (geo, parent = scene, order = 10) => { const o = new THREE.Mesh(geo, glowMat()); o.renderOrder = order; parent.add(o); return o; };
    const wings = [], railGlows = [], tipGlows = [];
    const L0 = POST_R + 0.01, L1 = R - 0.02, WL = L1 - L0;
    for (let k = 0; k < 4; k++) {
      const w = new THREE.Group(); w.rotation.y = k * Math.PI / 2; rotor.add(w);
      const panel = P.mesh(new THREE.BoxGeometry(WL - 0.08, H - 0.2, 0.02), wingGlass, { cast: false, receive: false });
      panel.position.set(L0 + WL / 2, (Y0 + Y1) / 2, 0); w.add(panel);
      const rail = (y, h) => { const b = P.box(WL, h, 0.05, M.frame, 0.015); b.position.set(L0 + WL / 2, y, 0); w.add(b); };
      rail(Y1 - 0.05, 0.08); rail(Y0 + 0.06, 0.1);
      const stile = P.box(0.05, H - 0.04, 0.05, M.frame, 0.015); stile.position.set(L1 - 0.055, (Y0 + Y1) / 2, 0); w.add(stile);
      const seal = P.box(0.035, H - 0.06, 0.07, M.seal, 0.01); seal.position.set(L1 - 0.012, (Y0 + Y1) / 2, 0); w.add(seal);
      const rg = glowMesh(new THREE.BoxGeometry(WL, 0.03, 0.03), w, 10); rg.position.set(L0 + WL / 2, Y1 - 0.0, 0); railGlows.push(rg);
      const tg = glowMesh(new THREE.BoxGeometry(0.035, H - 0.04, 0.035), w, 11); tg.position.set(L1 - 0.005, (Y0 + Y1) / 2, 0); tipGlows.push(tg);
      wings.push(w);
    }
    // your slice: a lit floor sector between wing 0 and wing 1 (moves with the rotor)
    const sliceMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, toneMapped: false, depthWrite: false });
    const slice = new THREE.Mesh(new THREE.CircleGeometry(R - 0.04, 48, 2 * DEG, 86 * DEG), sliceMat);
    slice.rotation.x = -Math.PI / 2; slice.position.y = Y0 + 0.012; slice.renderOrder = 5; rotor.add(slice);
    // a ring round the top of the post ("around the middle")
    const postRing = glowMesh(new THREE.TorusGeometry(POST_R + 0.06, 0.014, 10, 48), scene, 11);
    postRing.rotation.x = Math.PI / 2; postRing.position.y = Y1 + 0.2;

    // glowing arcs along the top and bottom of each curved wall
    const wallArcs = WALLS.map(([a0, a1]) => {
      const g = new THREE.Group(); g.rotation.y = a0 * DEG; scene.add(g);
      const arcs = [Y1 + 0.005, Y0 + 0.02].map((y) => {
        const m = glowMesh(new THREE.TorusGeometry(R + 0.03, 0.02, 8, 64, (a1 - a0) * DEG), g, 10);
        m.rotation.x = -Math.PI / 2; m.position.y = y; return m;
      });
      return arcs;
    });

    // ================================================================== THE STREET AIR (traced against walls and wings)
    const AIR_Z = [-0.95, -0.62, -0.3, 0.3, 0.62, 0.95];
    const AIR_Y = [-0.55, 0.2];
    const X_START = -3.1, CYCLE = 3.8, PER = 9, AIR_SPEED = 0.95;
    // where a stream at depth z, blowing in +x, stops: the wall, the post, or the first wing (wing angles in degrees)
    const stopX = (z, wingAngles) => {
      const xe = -Math.sqrt(Math.max(0, R * R - z * z));
      const thE = wrap(Math.atan2(-z, xe) / DEG);
      if (thE < 180 - HALF_OPEN || thE > 180 + HALF_OPEN) return xe;      // a curved wall
      let best = -xe;
      if (Math.abs(z) < POST_R) best = Math.min(best, -Math.sqrt(POST_R * POST_R - z * z));
      for (const a of wingAngles) {
        const s = Math.sin(a * DEG);
        if (Math.abs(s) < 1e-4) continue;
        const r = -z / s;
        if (r <= 0 || r >= R) continue;
        const x = r * Math.cos(a * DEG);
        if (x > xe && x < best) best = x;
      }
      return best;
    };
    const airMat = mat.emissive(C.cold, 2.2);
    const airGeo = new THREE.SphereGeometry(0.04, 10, 8);
    const nAir = AIR_Z.length * AIR_Y.length * PER;
    const air = new THREE.InstancedMesh(airGeo, airMat, nAir); air.frustumCulled = false; scene.add(air);
    const dummy = new THREE.Object3D();
    const airPhase = Array.from({ length: nAir }, (_, k) => anim.rand(1900 + k));
    // red "stopped here" rings on two streams (front and back of the post), facing the camera
    const ringGeo = (r, tube) => new THREE.TorusGeometry(r, tube, 12, 56);
    const RING_Z = [0.3, -0.3], RING_Y = 0.2;
    const rings = RING_Z.map(() => ({ outer: glowMesh(ringGeo(0.16, 0.02), scene, 12), core: glowMesh(ringGeo(0.16, 0.007), scene, 13) }));

    // the route you take through the door (yellow beads)
    const route = new THREE.CatmullRomCurve3([
      V3(-2.6, Y0 + 0.06, -0.05), V3(-1.6, Y0 + 0.06, 0.0), V3(-0.8, Y0 + 0.06, 0.3), V3(-0.45, Y0 + 0.06, 0.62),
      V3(0.0, Y0 + 0.06, 0.78), V3(0.45, Y0 + 0.06, 0.62), V3(0.8, Y0 + 0.06, 0.3), V3(1.6, Y0 + 0.06, 0.0), V3(2.5, Y0 + 0.06, -0.05),
    ]);
    const routeFlow = P.flow(route, { count: 26, size: 0.045, color: C.accent, intensity: 2.0 }); scene.add(routeFlow);

    // ================================================================== THE TWIST: AN ORDINARY DOOR (at x = NX)
    const nd = new THREE.Group(); scene.add(nd);
    const DOOR_W = 1.05, DOOR_H = 2.0, WALL_T = 0.2, WALL_L = 1.7;
    const wallMat = mat.metal('#6f7884', 0.5);
    const ndFloor = P.box(2.6, 0.06, 3.6, M.floor, 0.02); ndFloor.position.set(NX - 1.3, Y0 - 0.03, -0.5); nd.add(ndFloor);
    const ndFloor2 = P.box(2.6, 0.06, 3.6, mat.metal('#7a7f88', 0.55), 0.02); ndFloor2.position.set(NX + 1.3, Y0 - 0.03, -0.5); nd.add(ndFloor2);
    {
      const wb = P.box(WALL_T, H, WALL_L, wallMat, 0.02); wb.position.set(NX, (Y0 + Y1) / 2, -(DOOR_W / 2 + WALL_L / 2)); nd.add(wb);
      // the near wall is cut away just past the doorway (section), so the doorway stays in view
      const NEAR = 0.4;
      const wn = P.box(WALL_T, H, NEAR, wallMat, 0.01); wn.position.set(NX, (Y0 + Y1) / 2, DOOR_W / 2 + NEAR / 2); nd.add(wn);
      const cf = P.mesh(new THREE.PlaneGeometry(WALL_T, H), mat.cut('#c9ced6'), { cast: false });
      cf.position.set(NX, (Y0 + Y1) / 2, DOOR_W / 2 + NEAR + 0.002); nd.add(cf);
    }
    const header = P.box(WALL_T, H - DOOR_H, DOOR_W, wallMat, 0.02); header.position.set(NX, Y0 + DOOR_H + (H - DOOR_H) / 2, 0); nd.add(header);
    const leaf = new THREE.Group(); leaf.position.set(NX, Y0, DOOR_W / 2); nd.add(leaf);      // hinge on the +z edge
    {
      const lw = DOOR_W - 0.04;
      const gl = P.mesh(new THREE.BoxGeometry(0.02, DOOR_H - 0.16, lw - 0.1), wingGlass, { cast: false, receive: false });
      gl.position.set(0, DOOR_H / 2, -lw / 2 - 0.02); leaf.add(gl);
      const fr = (y, h) => { const b = P.box(0.05, h, lw, M.frame, 0.015); b.position.set(0, y, -lw / 2 - 0.02); leaf.add(b); };
      fr(DOOR_H - 0.05, 0.08); fr(0.06, 0.1);
      for (const zz of [-0.045, -lw + 0.005]) { const b = P.box(0.05, DOOR_H, 0.06, M.frame, 0.015); b.position.set(0, DOOR_H / 2, zz); leaf.add(b); }
      const handle = P.box(0.12, 0.04, 0.04, M.edge, 0.01); handle.position.set(-0.06, DOOR_H * 0.5, -lw + 0.08); leaf.add(handle);
    }
    const ND_Z = [-0.4, -0.2, 0.0, 0.2, 0.4, -0.85, -1.3, -1.75];
    const ND_Y = [-0.6, 0.1];
    const ND_PER = 11, ND_CYCLE = 5.4, ND_X0 = NX - 2.6;
    const nAirN = ND_Z.length * ND_Y.length * ND_PER;
    const airN = new THREE.InstancedMesh(airGeo, airMat, nAirN); airN.frustumCulled = false; scene.add(airN);
    const airNPhase = Array.from({ length: nAirN }, (_, k) => anim.rand(2900 + k));
    const doorAngle = (t) => 82 * ramp(t, tDoorOpen - 0.1, tDoorOpen + 0.7, 'outCubic') * (1 - ramp(t, T.loop - 0.3, T.loop, 'inOut'));

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHY THE WIND'], [['STAYS OUT', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    // the wing nearest the upper right of the view when "wings" is said
    const wk = [0, 1, 2, 3].reduce((b, k) => (Math.cos((phi(tWings) + 90 * k - 60) * DEG) > Math.cos((phi(tWings) + 90 * b - 60) * DEG) ? k : b), 0);
    const wingTop = (k, r) => () => { const [x, z] = P2(r, phi(ctxTime) + 90 * k); return V3(x, Y1 - 0.05, z); };
    let ctxTime = 0;
    overlay.label({ text: 'Wings', color: C.accent, anchor: wingTop(wk, 0.75), at: [800, 470], from: tWings, to: T.problem - 0.1 });
    overlay.label({ text: 'Street', color: C.cold, anchor: () => V3(-2.0, 0.2, 0.62), at: [230, 520], from: tStreet, to: T.enter - 0.1 });
    overlay.label({ text: 'Curved wall', color: C.accent, anchor: () => { const [x, z] = P2(R + 0.02, 258); return V3(x, Y1 - 0.35, z); }, at: [330, 470], from: tCurved, to: T.open - 0.1 });
    overlay.label({ text: 'Lobby', color: C.go, anchor: () => V3(1.85, Y0 + 0.05, 0.1), at: [800, 560], from: tLobby, to: T.payoff - 0.1 });
    overlay.label({ text: 'Normal door', color: C.accent, anchor: () => V3(NX, Y0 + DOOR_H + 0.02, 0), at: [330, 450], from: tNormal, to: T.loop - 0.1 });

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0, -0.2, 0], width: 3.9, az: -24, el: 34 };
    const A_HOOK = { center: [0, -0.2, 0], width: 3.45, az: -12, el: 40 };
    const A_PART = { center: [0, -0.15, 0], width: 3.3, az: 22, el: 52 };
    const PLAN1 = { center: [-0.5, -0.4, 0.05], width: 4.45, az: 0, el: 70 };
    const PLAN1b = { center: [-0.35, -0.4, 0.1], width: 3.85, az: 6, el: 74 };
    const A_LOW = { center: [-0.35, -0.2, 0.25], width: 3.4, az: -40, el: 27 };
    const PLAN2 = { center: [0.0, -0.4, 0.1], width: 4.3, az: -4, el: 72 };
    const PLAN3 = { center: [-0.3, -0.4, 0.0], width: 4.45, az: 8, el: 64 };
    const N_IN = { center: [NX + 0.35, 0.0, -0.35], width: 4.7, az: -58, el: 30 };
    const N_END = { center: [NX + 0.45, 0.0, -0.3], width: 4.3, az: -48, el: 34 };
    const A_LOOP = { center: [0, -0.2, 0], width: 3.7, az: -30, el: 32 };
    const shots = [
      [0, A_OPEN],
      [T.part - 0.2, A_HOOK, 'inOut'],
      ...whipOut(T.part, A_HOOK, 40),
      ...whipIn(T.part, A_PART, -45),
      [T.problem - 0.2, { ...A_PART, az: 34, width: 3.2 }, 'linear'],
      ...whipOut(T.problem, { ...A_PART, az: 34, width: 3.2 }, -40),
      ...whipIn(T.problem, PLAN1, 45),
      [T.enter, { ...PLAN1, az: 3 }, 'linear'],
      [T.seal - 0.2, PLAN1b, 'inOut'],
      ...whipOut(T.seal, PLAN1b, 40),
      ...whipIn(T.seal, A_LOW, -45),
      [T.open - 0.2, { ...A_LOW, az: -30, width: 3.3 }, 'linear'],
      ...whipOut(T.open, { ...A_LOW, az: -30, width: 3.3 }, -40),
      ...whipIn(T.open, PLAN2, 45),
      [T.payoff - 0.1, { ...PLAN2, az: 2 }, 'linear'],
      [T.payoff + 1.2, PLAN3, 'inOut'],
      [T.twist - 0.2, { ...PLAN3, az: 14 }, 'linear'],
      ...whipOut(T.twist, { ...PLAN3, az: 14 }, -40),
      ...whipIn(T.twist, N_IN, 45),
      [T.loop - 0.2, N_END, 'inOut'],
      ...whipOut(T.loop, N_END, 40),
      ...whipIn(T.loop, A_LOOP, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.1);
    const YEL = col(C.accent).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const onNormalSet = (t) => t >= T.twist && t < T.loop;

    function update(t) {
      ctxTime = t;
      const f = phi(t);
      const wingAngles = [0, 1, 2, 3].map((k) => f + 90 * k);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const kk = shake(t, tShuts + 0.08, 0.016, 0.3) + shake(t, tSeals + 0.02, 0.01, 0.25);
      sh.center = [sh.center[0] + kk, sh.center[1] + kk * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], sh.center[2]], Math.max(2.6, sh.width * 0.9), [3.0, 8.0, 5.5]);

      // the glass move: solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 1 - ramp(t, 0.0, 0.6, 'inOut') : ramp(t, T.loop + 0.8, T.end, 'inOut');
      setOpacity(canopySkin, 0.96 * solid); canopySkin.depthWrite = false;
      setOpacity(wallSkin, 0.85 * solid); wallSkin.depthWrite = false;

      // the rotor
      rotor.rotation.y = f * DEG;

      // wing glows: all wings on "wings"; the two round your slice on "wings" (enter)
      for (let k = 0; k < 4; k++) {
        let a = 0.9 * window01(t, tWings - 0.05, tWings + 1.3, 0.12, 0.4);
        if (k <= 1) a = Math.max(a, 0.9 * window01(t, tTwoWings - 0.05, tTwoWings + 1.0, 0.12, 0.35));
        show(railGlows[k], a); railGlows[k].material.color.copy(YEL);
        // tip seals: the wing behind you as it reaches the wall (yellow); in the payoff every tip on a wall (green)
        let ta = 0, tc = YEL;
        if (k === 0 && t >= T.seal && t < T.payoff) ta = 0.95 * window01(t, tSeals - 0.02, T.payoff - 0.1, 0.1, 0.3);
        if (t >= T.payoff && t < T.twist + 0.3 && onWall(wingAngles[k])) { ta = 0.95 * window01(t, tConnect - 0.1, T.twist + 0.3, 0.15, 0.25); tc = GREEN; }
        show(tipGlows[k], ta); tipGlows[k].material.color.copy(tc).multiplyScalar(1 + (k === 0 ? 0.6 * pulse(t, tSeals + 0.05, 0.4) : 0));
      }
      // post ring ("around the middle")
      show(postRing, 0.9 * window01(t, tMiddle - 0.05, T.problem - 0.1, 0.12, 0.3)); postRing.material.color.copy(YEL);
      // your slice
      let sa = 0, sc = YEL;
      if (t >= T.enter && t < T.twist) {
        sa = 0.4 * window01(t, tSlice - 0.05, T.payoff + 0.8, 0.2, 0.4) * (1 + 0.6 * pulse(t, tSlice + 0.15, 0.4) + 0.5 * pulse(t, tSlice2 + 0.1, 0.4));
        if (t >= tOpens) { sc = GREEN; sa *= 1 + 0.6 * pulse(t, tOpens + 0.1, 0.4); }
      }
      sliceMat.opacity = Math.min(0.75, sa); slice.visible = sa > 0.01; sliceMat.color.copy(sc).multiplyScalar(0.8);
      // wall arcs: both walls on "booth"; the front wall on "curved wall"; both green on "never connect"
      for (let w = 0; w < 2; w++) {
        let a = 0.8 * window01(t, tBooth - 0.05, tBooth + 1.1, 0.12, 0.35), c = YEL;
        if (w === 0) a = Math.max(a, 0.9 * window01(t, tCurved - 0.05, T.open - 0.1, 0.15, 0.3));
        if (t >= T.payoff && t < T.twist) { const g = 0.9 * window01(t, tConnect - 0.05, T.twist + 0.2, 0.15, 0.25); if (g > a) { a = g; c = GREEN; } }
        for (const m of wallArcs[w]) { show(m, a); m.material.color.copy(c).multiplyScalar((c === GREEN ? 0.62 : 1) * (1 + 0.3 * pulse(t, tConnect + 0.1, 0.4))); }
      }

      // the street air
      const airAmt = t < T.twist ? ramp(t, tCold - 0.15, tCold + 0.6, 'linear') : 0;
      let i = 0;
      for (const z of AIR_Z) {
        const xs = stopX(z, wingAngles);
        for (const y of AIR_Y) {
          for (let j = 0; j < PER; j++, i++) {
            const u = ((((j / PER) + airPhase[i] * 0.06 + (t * AIR_SPEED) / CYCLE) % 1) + 1) % 1;
            const x = X_START + u * CYCLE;
            const fadeIn = clamp((x - X_START) / 0.35);
            const grow = clamp((X_START + airAmt * CYCLE * 1.2 - x) / 0.3);       // the stream arrives from the left
            const s = Math.min(fadeIn, clamp((xs - x) / 0.14), grow);
            dummy.position.set(Math.min(x, xs), y, z);
            dummy.scale.setScalar(Math.max(1e-4, s));
            dummy.updateMatrix(); air.setMatrixAt(i, dummy.matrix);
          }
        }
      }
      air.instanceMatrix.needsUpdate = true; air.visible = airAmt > 0.001;
      // the red rings where two streams stop
      const ringA = [0, 1].map((r) => {
        let a = 0;
        if (t >= T.problem && t < T.enter) a = window01(t, tAir + 0.05, T.enter - 0.1, 0.12, 0.3);
        if (t >= T.open && t < T.payoff && r === 0) a = window01(t, tShuts - 0.02, T.payoff - 0.05, 0.08, 0.3);
        if (t >= T.payoff && t < T.twist) a = window01(t, tPStreet - 0.05, T.twist + 0.2, 0.12, 0.25);
        return a;
      });
      rings.forEach((rg, r) => {
        const z = RING_Z[r], xs = stopX(z, wingAngles);
        rg.outer.position.set(xs - 0.02, RING_Y, z); rg.core.position.copy(rg.outer.position);
        rg.outer.quaternion.copy(camera.quaternion); rg.core.quaternion.copy(camera.quaternion);
        show(rg.outer, 0.9 * ringA[r]); show(rg.core, 0.85 * ringA[r]);
        rg.outer.material.color.copy(RED).multiplyScalar(1 + 0.6 * pulse(t, tAir + 0.15, 0.35) + 0.6 * pulse(t, tShuts + 0.1, 0.35));
        rg.core.material.color.copy(WHITE);
      });
      // your route
      const ra = t >= T.problem && t < T.enter ? window01(t, tThrough - 0.1, tCold + 0.2, 0.15, 0.35) : 0;
      routeFlow.update(t, { speed: 0.32, amount: ra > 0.01 ? clamp((t - tThrough + 0.1) / 0.6) : 0 });
      routeFlow.visible = ra > 0.01;
      routeFlow.material.color.copy(YEL).multiplyScalar(ra);

      // the ordinary door and its air
      nd.visible = onNormalSet(t) || t < 0;
      airN.visible = onNormalSet(t);
      leaf.rotation.y = -doorAngle(t) * DEG;
      if (airN.visible) {
        const pour = ramp(t, tPours - 0.55, tTLobby + 0.2, 'inOut');
        let n = 0;
        for (const z of ND_Z) {
          const inDoor = Math.abs(z) < DOOR_W / 2 - 0.05;
          const xs = inDoor ? NX - 0.13 + pour * 2.6 : NX - WALL_T / 2 - 0.02;
          for (const y of ND_Y) {
            for (let j = 0; j < ND_PER; j++, n++) {
              const u = ((((j / ND_PER) + airNPhase[n] * 0.05 + (t * (inDoor ? 1.0 + 0.7 * pour : 1.0)) / ND_CYCLE) % 1) + 1) % 1;
              const x = ND_X0 + u * ND_CYCLE;
              const s = Math.min(clamp((x - ND_X0) / 0.35), clamp((xs - x) / 0.14));
              dummy.position.set(Math.min(x, xs), y, z + (inDoor ? pour * 0.15 * Math.sin(x * 2.1 + z * 5) * clamp(x - NX) : 0));
              dummy.scale.setScalar(Math.max(1e-4, s));
              dummy.updateMatrix(); airN.setMatrixAt(n, dummy.matrix);
            }
          }
        }
        airN.instanceMatrix.needsUpdate = true;
      }

      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // a soft brush tick each time a wing tip reaches a curved wall (read from the rotor's angle)
    {
      let lastIn = [0, 1, 2, 3].map((k) => onWall(phi(0) + 90 * k));
      let lt = -1;
      for (let t = 0; t < T.end; t += 1 / 240) {
        const now = [0, 1, 2, 3].map((k) => onWall(phi(t) + 90 * k));
        if (now.some((v, k) => v && !lastIn[k]) && t - lt > 0.3 && !onNormalSet(t)) { SND(t, 'tick', -20, { pitch: 0.8 }); lt = t; }
        lastIn = now;
      }
    }
    cutWhoosh(T.part); cutWhoosh(T.problem); cutWhoosh(T.seal); cutWhoosh(T.open); cutWhoosh(T.twist); cutWhoosh(T.loop);
    SND(tBooth + 0.05, 'tick', -14, { pitch: 1.2 });
    SND(tWings + 0.05, 'pop', -12);
    SND(tMiddle + 0.1, 'tick', -14, { pitch: 1.5 });
    SND(tThrough + 0.1, 'slide', -18, { dur: 0.6 });
    SND(tStreet + 0.05, 'pop', -13, { pitch: 0.95 });
    SND(tCold - 0.1, 'whoosh', -17, { dur: 0.9 });
    SND(tAir + 0.25, 'buzz', -16);
    SND(tSlice + 0.1, 'pop', -14, { pitch: 1.2 });
    SND(tTwoWings + 0.1, 'tick', -14, { pitch: 1.4 });
    SND(SEAL.t0, 'turn', -14, { dur: SEAL.t1 - SEAL.t0 });
    SND(tSeals + 0.02, 'click', -10);
    SND(tCurved + 0.05, 'pop', -12, { pitch: 1.1 });
    SND(tShuts + 0.08, 'thunk', -10, { pitch: 1.1 });
    SND(tShuts + 0.12, 'buzz', -18);
    SND(OPEN.t0, 'turn', -16, { dur: OPEN.t1 - OPEN.t0 });
    SND(tOpens + 0.05, 'ding', -12);
    SND(tLobby + 0.05, 'pop', -13, { pitch: 1.15 });
    SND(tPStreet + 0.1, 'tick', -14, { pitch: 1.6 });
    SND(tConnect + 0.3, 'clunk', -12);
    SND(tNormal + 0.05, 'pop', -12);
    SND(tDoorOpen - 0.05, 'slide', -14, { dur: 0.7 });
    SND(tPours - 0.4, 'whoosh', -12, { dur: 1.3 });

    return { update, sounds };
  },
};
