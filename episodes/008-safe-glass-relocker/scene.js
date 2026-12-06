// Episode 008 — the safe's glass relocker.
// One model of a safe door in its frame. Inside the door: the lock case (brass) with its lock bolt, a tempered glass
// plate behind the lock (blue), the bolt bar with three main bolts (steel) driven by the handle through a crank and
// slot, and two spring-loaded relockers (orange) above and below the bolt bar, each held cocked by a steel cable that
// runs over a small pulley to a corner of the glass plate. Two views joined by whip-pans: from the front through the
// glass front plate (A) and from inside the safe through the glass back cover (B). The drill cracks the glass, the
// cables let go, the springs drive the relockers into the bolt bar, and the handle can no longer move it.
// Everything is a pure function of time; narration cues come from build/timings.json via cue().
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);
    const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part'), problem: cue('problem'), wires: cue('wires') - 0.05, drill: cue('drill') - 0.05, fire: cue('fire') - 0.05,
      payoff: cue('payoff'), twist: cue('twist') - 0.05, loop: cue('loop') - 0.05, end: duration,
    };
    const tFragile = cue('hook:fragile');
    const tGlass = cue('hook:glass') - 0.05;
    const tPurpose = cue('hook:purpose');
    const tBehind = cue('part:behind');
    const tLock = cue('part:lock') - 0.05;
    const tDoor = cue('part:door');
    const tBeaten = cue('problem:beaten');
    const tHandle = cue('problem:handle') - 0.05;
    const tMain = cue('problem:main') - 0.05;
    const tBack = cue('problem:back');
    const tCables = cue('wires:cables') - 0.05;
    const tTieGlass = cue('wires:glass') - 0.05;
    const tSpring = cue('wires:springloaded');
    const tRelock = cue('wires:relockers') - 0.05;
    const tDrill = cue('drill:drill') - 0.1;
    const tBores = cue('drill:bores');
    const tCracks = cue('drill:cracks') + 0.05;
    const tLetGo = cue('fire:let');
    const tFire = cue('fire:fire') + 0.02;
    const tHome = cue('fire:home');
    const tPinned = cue('payoff:pinned');
    const tDrilled = cue('twist:drilled');
    const tBudge = cue("twist:won't") + 0.05;
    const tShut = cue('twist:stays');

    // which view: B (from inside the safe) for "wires", and from "fire" to the twist
    const inB = (t) => (t >= T.wires && t < T.drill) || (t >= T.fire && t < T.twist);

    // ------------------------------------------------------------------ dimensions
    const DW = 1.1, DH = 1.2;                 // door half width / half height
    const ZF0 = 0.10, ZF1 = 0.16;             // front plate
    const ZB0 = -0.16, ZB1 = -0.12;           // back cover
    const LOCK = { x0: -0.4, x1: 0.1, y0: -0.15, y1: 0.35, z0: -0.075, z1: 0.09 };
    const DIAL = [-0.15, 0.1];
    const GL = { x0: -0.55, x1: 0.2, y0: -0.32, y1: 0.5, z: -0.089, d: 0.012 };
    const BAR = { x0: 0.5, x1: 0.62, y0: -0.75, y1: 0.75, z0: -0.07, z1: 0.03 };
    const ZM = (BAR.z0 + BAR.z1) / 2;         // mid-plane of the boltwork
    const BOLT_Y = [0.55, 0, -0.55], BOLT_X1 = 1.34, BOLT_R = 0.05;
    const HANDLE = [0.3, -0.55], CRANK = 0.26;
    const RX = (BAR.x0 + BAR.x1) / 2;          // relockers sit over the bar's centre line
    const DROP = 0.11;                         // relocker travel when fired
    const PUL = { x: RX - 0.035, y: 1.1, r: 0.035 };
    const DRILL = [0.02, 0.28];                // where the drill goes in (beside the dial, into the lock case)
    const ANCH = [[0.15, 0.46], [0.15, -0.28]];   // cable anchors on the glass (top, bottom)
    const RETRACT = 0.25;                      // bolt-bar travel when the handle opens it

    // ------------------------------------------------------------------ states (pure functions of t)
    // the safe is reset (glass whole, relockers cocked) at the loop's whip-pan
    const live = (t) => t < T.loop;
    // lock bolt: drawn back on "beaten" (the lock is beaten), out again under the whip to B; drawn back in the twist
    const lockBoltIn = (t) => {
      if (t < T.wires) return ramp(t, tBeaten - 0.05, tBeaten + 0.35, 'inOut');
      if (t < T.twist) return 0;
      if (t < T.loop) return ramp(t, tDrilled - 0.05, tDrilled + 0.35, 'inOut');
      return 0;
    };
    // handle angle (rad): opens the bolts on "handle ... back"; in the twist it jerks a few degrees and stops
    const handleAng = (t) => {
      if (t < T.wires) return (88 * Math.PI / 180) * ramp(t, tHandle, tBack + 0.15, 'inOut');
      if (t >= T.twist && t < T.loop) {
        const u = clamp((t - tBudge) / 0.5);
        return t < tBudge ? 0 : (6 * Math.PI / 180) * Math.sin(Math.PI * Math.min(1, u * 2.2)) * Math.exp(-2.5 * u) + 0.02 * pulse(t, tBudge + 0.55, 0.2);
      }
      return 0;
    };
    const barDx = (t) => {
      if (t < T.wires) return CRANK * (Math.cos(handleAng(t)) - 1);
      return 0;   // relocked (or reset): the bar stays put
    };
    // glass broken from "cracks" to the loop
    const broken = (t) => t >= tCracks && live(t);
    // relocker travel 0..1: fired on "fire"
    const fired = (t) => (live(t) && t >= T.drill ? ramp(t, tFire, tFire + 0.09, 'outCubic') : 0);
    // the cables let go on "let go": a little slack before the bolts fire
    const slack = (t) => (live(t) && t >= T.drill ? ramp(t, tLetGo, tLetGo + 0.4, 'outCubic') : 0);
    // drill tip z: in from the front during "drill"; withdrawn under the whip to B
    const drillTip = (t) => {
      if (t < T.drill || t >= T.fire) return 2.0;
      const k0 = ramp(t, tDrill, tBores, 'outCubic');
      const k1 = ramp(t, tBores, tCracks, 'inOut');
      return lerp(lerp(0.9, ZF1 + 0.02, k0), GL.z - 0.006, k1);
    };
    const holeShown = (t) => t >= tBores && live(t);

    // ------------------------------------------------------------------ materials
    const M = {
      body: mat.metal('#3a404c', 0.42),
      jamb: mat.metal('#4a505c', 0.4),
      frontSolid: mat.metal('#5a6170', 0.36, { transparent: true }),
      backSolid: mat.metal('#2e333d', 0.5, { transparent: true }),
      ghost: mat.ghost(C.ghost, 0.05, 0.5),
      edge: mat.darkSteel(),
      lock: mat.brass(),
      lockBolt: mat.steel(),
      dial: mat.metal('#2b2f38', 0.3),
      dialRing: mat.steel(),
      handle: mat.metal('#d9dde3', 0.25),
      bar: mat.metal('#aab2be', 0.3),
      bolt: mat.steel(),
      slot: mat.metal('#1d2129', 0.6),
      relock: mat.signal(C.hot, 0.08),
      housing: mat.darkSteel(),
      spring: mat.steel(),
      cable: mat.metal('#d9dde3', 0.3),
      pulley: mat.metal('#8d95a3', 0.35),
      drill: mat.metal('#b8bec8', 0.22),
      hole: mat.metal('#090b10', 0.8),
    };
    M.glass = mat.glass('#7cc4ff', 0.42);
    M.glass.emissive = col(C.cold); M.glass.emissiveIntensity = 0.12;
    const mk = (parent, x0, x1, y0, y1, z0, z1, m, r = 0.008) => {
      const b = P.box(x1 - x0, y1 - y0, z1 - z0, m, Math.min(r, (x1 - x0) / 2.2, (y1 - y0) / 2.2, (z1 - z0) / 2.2));
      b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(b); return b;
    };
    const noShadow = (o) => { o.traverse((c) => { c.castShadow = false; c.receiveShadow = false; }); return o; };

    stage.floor.position.y = -1.56;

    // ================================================================== THE SAFE BODY AND FRAME
    const OW = 1.55;                                         // outer half size of the front frame
    const body = new THREE.Group(); scene.add(body);
    mk(body, -OW, OW, -OW, -OW + 0.14, -2.4, ZB0, M.body, 0.03);
    mk(body, -OW, OW, OW - 0.14, OW, -2.4, ZB0, M.body, 0.03);
    mk(body, -OW, -OW + 0.14, -OW, OW, -2.4, ZB0, M.body, 0.03);
    mk(body, OW - 0.14, OW, -OW, OW, -2.4, ZB0, M.body, 0.03);
    mk(body, -OW, OW, -OW, OW, -2.4, -2.26, M.body, 0.03);
    // front frame (the jamb): a solid back part and a front part that turns to glass with the door's front plate
    const ringOutline = [[-OW, -OW], [OW, -OW], [OW, OW], [-OW, OW]];
    const ringHole = [[-DW - 0.02, -DH - 0.02], [-DW - 0.02, DH + 0.02], [DW + 0.02, DH + 0.02], [DW + 0.02, -DH - 0.02]];
    const ring = (z0, z1, m) => { const e = P.extrude(ringOutline, z1 - z0, m, { holes: [ringHole], bevel: 0, center: false }); e.position.z = z0; scene.add(e); return e; };
    ring(ZB0, -0.08, M.jamb);
    ring(-0.08, ZF1, M.frontSolid);
    noShadow(ring(-0.08, ZF1, M.ghost));
    // hinges on the left
    for (const y of [0.75, -0.75]) { const h = P.cylinder(0.06, 0.34, M.edge); h.position.set(-DW - 0.08, y, ZF1 + 0.02); scene.add(h); }

    // ================================================================== THE DOOR SHELL
    mk(scene, -DW, DW, -DH, DH, ZF0, ZF1, M.frontSolid, 0.01);
    noShadow(mk(scene, -DW, DW, -DH, DH, ZF0, ZF1, M.ghost, 0.01));
    mk(scene, -DW, DW, -DH, DH, ZB0, ZB1, M.backSolid, 0.01);
    noShadow(mk(scene, -DW, DW, -DH, DH, ZB0, ZB1, M.ghost, 0.01));
    // edge strips (top, bottom, hinge side; the bolt side is open so the bolts can pass)
    mk(scene, -DW, DW, DH - 0.03, DH, ZB1, ZF0, M.edge, 0.004);
    mk(scene, -DW, DW, -DH, -DH + 0.03, ZB1, ZF0, M.edge, 0.004);
    mk(scene, -DW, -DW + 0.03, -DH, DH, ZB1, ZF0, M.edge, 0.004);
    // the drilled hole in the front plate
    const hole = P.cylinder(0.03, 0.004, M.hole, { segments: 32 }); hole.rotation.x = Math.PI / 2; hole.position.set(DRILL[0], DRILL[1], ZF1 + 0.002); scene.add(hole);

    // dial and handle on the front
    const dial = new THREE.Group(); dial.position.set(DIAL[0], DIAL[1], ZF1); scene.add(dial);
    {
      const ringM = P.cylinder(0.2, 0.025, M.dialRing, { segments: 64 }); ringM.rotation.x = Math.PI / 2; ringM.position.z = 0.0125; scene.add(ringM); ringM.position.set(DIAL[0], DIAL[1], ZF1 + 0.0125);
      const knob = new THREE.Group(); dial.add(knob); dial.userData.knob = knob;
      const d = P.cylinder(0.16, 0.06, M.dial, { segments: 64 }); d.rotation.x = Math.PI / 2; d.position.z = 0.055; knob.add(d);
      for (let k = 0; k < 20; k++) {   // grip ridges
        const a = (k / 20) * Math.PI * 2;
        const r = mk(knob, -0.006, 0.006, -0.012, 0.012, 0.03, 0.08, M.dial, 0.003); r.position.set(Math.cos(a) * 0.162, Math.sin(a) * 0.162, 0.055); r.rotation.z = a;
      }
      for (let k = 0; k < 10; k++) {   // index marks on the dial face
        const a = (k / 10) * Math.PI * 2;
        const m = mk(knob, -0.004, 0.004, -0.02, 0.02, 0.084, 0.088, M.dialRing, 0.002); m.position.set(Math.cos(a) * 0.12, Math.sin(a) * 0.12, 0.086); m.rotation.z = a + Math.PI / 2;
      }
      const hub = P.cylinder(0.04, 0.03, M.dialRing); hub.rotation.x = Math.PI / 2; hub.position.z = 0.095; knob.add(hub);
    }
    const handle = new THREE.Group(); handle.position.set(HANDLE[0], HANDLE[1], ZF1); scene.add(handle);
    {
      const hub = P.cylinder(0.08, 0.07, M.handle); hub.rotation.x = Math.PI / 2; hub.position.z = 0.035; handle.add(hub);
      const lever = mk(handle, -0.03, 0.4, -0.032, 0.032, 0.045, 0.1, M.handle, 0.025); void lever;
      const knob = P.sphere(0.05, M.handle); knob.position.set(0.4, 0, 0.075); handle.add(knob);
    }

    // ================================================================== INSIDE THE DOOR
    // lock case and lock bolt
    mk(scene, LOCK.x0, LOCK.x1, LOCK.y0, LOCK.y1, LOCK.z0, LOCK.z1, M.lock, 0.02);
    const lockBolt = new THREE.Group(); scene.add(lockBolt);
    mk(lockBolt, 0.0, 0.42, -0.06, 0.06, -0.04, 0.04, M.lockBolt, 0.01);
    const LB_X0 = LOCK.x1 - 0.02;              // the lock bolt's root when out; tip at LB_X0 + 0.42 = 0.5 (the bar)
    // glass plate: whole, and the same plate as shards (shown once it cracks)
    const glassWhole = noShadow(mk(scene, GL.x0, GL.x1, GL.y0, GL.y1, GL.z - GL.d / 2, GL.z + GL.d / 2, M.glass, 0.004));
    // bolt bar (moves in x), slot for the crank pin, main bolts
    const bar = new THREE.Group(); scene.add(bar);
    mk(bar, BAR.x0, BAR.x1, BAR.y0, BAR.y1, BAR.z0, BAR.z1, M.bar, 0.012);
    mk(bar, RX - 0.028, RX + 0.028, HANDLE[1] - 0.07, HANDLE[1] + 0.3, BAR.z1, BAR.z1 + 0.004, M.slot, 0.002);
    for (const y of BOLT_Y) { const b = P.axisCylinder(BOLT_R, BAR.x1 - 0.02, BOLT_X1, M.bolt, { seg: 40 }); b.position.y = y; b.position.z = ZM; bar.add(b); }
    // crank arm on the handle spindle, and its pin in the bar's slot
    const crank = new THREE.Group(); crank.position.set(HANDLE[0], HANDLE[1], 0); scene.add(crank);
    {
      const sp = P.cylinder(0.03, ZF0 - 0.035, M.handle); sp.rotation.x = Math.PI / 2; sp.position.z = (ZF0 + 0.035) / 2; crank.add(sp);
      mk(crank, -0.04, CRANK + 0.03, -0.035, 0.035, 0.036, 0.062, M.handle, 0.012);
      const pinM = P.cylinder(0.02, 0.07, M.handle); pinM.rotation.x = Math.PI / 2; pinM.position.set(CRANK, 0, 0.03); crank.add(pinM);
    }

    // relockers: housing (fixed), bolt + collar (moves), spring between collar and the housing's outer plate, pulley, cable
    const relockers = [];
    for (const sgn of [1, -1]) {
      const yIn = sgn * 0.78, yOut = sgn * 1.0;          // inner plate (bar side) and outer plate
      const H = new THREE.Group(); scene.add(H);
      const yy = (a, b) => [Math.min(sgn * a, sgn * b), Math.max(sgn * a, sgn * b)];
      { const [a, b] = yy(0.78, 0.8); mk(H, RX - 0.09, RX + 0.09, a, b, BAR.z0, BAR.z1, M.housing, 0.004); }
      { const [a, b] = yy(1.0, 1.02); mk(H, RX - 0.09, RX + 0.09, a, b, BAR.z0, BAR.z1, M.housing, 0.004); }
      { const [a, b] = yy(0.78, 1.02); mk(H, RX + 0.075, RX + 0.09, a, b, BAR.z0, BAR.z1, M.housing, 0.004); }
      // bolt: length 0.28, tip at 0.77 (just clear of the bar) when cocked
      const bolt = new THREE.Group(); scene.add(bolt);
      const shaft = P.pin(0.032, 0.28, M.relock, { chamfer: 0.35 }); shaft.position.y = sgn * 0.14; bolt.add(shaft);
      const collar = P.cylinder(0.05, 0.02, M.relock); collar.position.y = sgn * 0.16; bolt.add(collar);
      const spring = P.spring({ radius: 0.042, wire: 0.007, turns: 6, length: 0.06, material: M.spring });
      if (sgn < 0) spring.rotation.z = Math.PI;
      scene.add(spring);
      const pulley = P.cylinder(PUL.r, 0.03, M.pulley, { segments: 40 }); pulley.rotation.x = Math.PI / 2; pulley.position.set(PUL.x, sgn * PUL.y, ZM); scene.add(pulley);
      const axle = P.cylinder(0.012, 0.11, M.housing); axle.rotation.x = Math.PI / 2; axle.position.set(PUL.x, sgn * PUL.y, ZM - 0.03); scene.add(axle);
      const cable = P.mesh(new THREE.BufferGeometry(), M.cable); scene.add(cable);
      const cableGlow = new THREE.Mesh(new THREE.BufferGeometry(), mat.glow()); cableGlow.renderOrder = 10; scene.add(cableGlow);
      const clip = P.box(0.05, 0.035, 0.02, M.housing, 0.006); scene.add(clip);
      relockers.push({ sgn, yIn, yOut, bolt, spring, cable, cableGlow, clip, pulley });
    }
    const boltTipY = (sgn, f) => sgn * (0.77 - DROP * f);

    // ------------------------------------------------------------------ glass shards (a fan of cracks from the drill point)
    const I = DRILL;
    const rectHit = (a) => {   // ray from I at angle a to the plate's edge
      const dx = Math.cos(a), dy = Math.sin(a);
      let s = 1e9;
      if (dx > 1e-6) s = Math.min(s, (GL.x1 - I[0]) / dx); if (dx < -1e-6) s = Math.min(s, (GL.x0 - I[0]) / dx);
      if (dy > 1e-6) s = Math.min(s, (GL.y1 - I[1]) / dy); if (dy < -1e-6) s = Math.min(s, (GL.y0 - I[1]) / dy);
      return [I[0] + dx * s, I[1] + dy * s];
    };
    const corners = [[GL.x1, GL.y1], [GL.x0, GL.y1], [GL.x0, GL.y0], [GL.x1, GL.y0]].map((p) => ({ p, a: Math.atan2(p[1] - I[1], p[0] - I[0]) }));
    const NR = 13;
    const rays = []; for (let k = 0; k < NR; k++) rays.push(-Math.PI + (k + 0.15 + 0.7 * rand(80 + k)) * (2 * Math.PI / NR));
    const shards = [];
    const angIn = (a, a0, a1) => { const w = (x) => ((x - a0) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI); return w(a) > 0 && w(a) < w(a1); };
    for (let k = 0; k < NR; k++) {
      const a0 = rays[k], a1 = rays[(k + 1) % NR];
      const outer = [rectHit(a0)];
      const cs = corners.filter((c) => angIn(c.a, a0, a1)).sort((u, v) => (((u.a - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI) - (((v.a - a0) % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI));
      for (const c of cs) outer.push(c.p);
      outer.push(rectHit(a1));
      const f = 0.42 + 0.16 * rand(120 + k);
      const inner = outer.map(([x, y]) => [I[0] + f * (x - I[0]), I[1] + f * (y - I[1])]);
      const polys = [[I, ...inner], [...outer, ...inner.slice().reverse()]];
      polys.forEach((poly, j) => {
        const cx = poly.reduce((s, p) => s + p[0], 0) / poly.length, cy = poly.reduce((s, p) => s + p[1], 0) / poly.length;
        const shape = new THREE.Shape(poly.map(([x, y]) => new THREE.Vector2(x - cx, y - cy)));
        const geo = new THREE.ExtrudeGeometry(shape, { depth: GL.d, bevelEnabled: false }); geo.translate(0, 0, -GL.d / 2);
        const m = new THREE.Mesh(geo, M.glass); m.renderOrder = 2; scene.add(m);
        const seed = 200 + k * 2 + j;
        shards.push({ m, cx, cy, outer: j === 1, dir: Math.atan2(cy - I[1], cx - I[0]), seed, poly });
      });
    }
    const inPoly = (pt, poly) => { let c = false; for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const [xi, yi] = poly[i], [xj, yj] = poly[j]; if ((yi > pt[1]) !== (yj > pt[1]) && pt[0] < ((xj - xi) * (pt[1] - yi)) / (yj - yi) + xi) c = !c; } return c; };
    // the shards that hold the cable anchors are dragged toward the pulleys instead of falling
    ANCH.forEach((a, i) => { const s = shards.find((sh) => inPoly(a, sh.poly)); if (s) s.anchor = i; });
    // crack lines (annotation): one glowing line along each ray, drawn outward on "cracks"
    const crackLines = rays.map((a) => {
      const h = rectHit(a); const L = Math.hypot(h[0] - I[0], h[1] - I[1]);
      const o = new THREE.Mesh(new THREE.BoxGeometry(1, 0.008, 0.004), mat.glow()); o.renderOrder = 11; scene.add(o);
      return { o, a, L };
    });

    // ------------------------------------------------------------------ the drill bit
    const drill = new THREE.Group(); scene.add(drill);
    {
      const core = P.cylinder(0.02, 1.2, M.drill, { segments: 24 }); core.rotation.x = Math.PI / 2; core.position.z = 0.6 + 0.04; drill.add(core);
      const tip = P.cylinder(0.024, 0.05, M.drill, { segments: 24, rTop: 0.002 }); tip.rotation.x = -Math.PI / 2; tip.position.z = 0.025; drill.add(tip);
      for (const ph of [0, Math.PI]) {   // two flutes
        const pts = []; for (let i = 0; i <= 160; i++) { const z = 0.04 + i * 0.0075; const a = ph + z * 28; pts.push([Math.cos(a) * 0.02, Math.sin(a) * 0.02, z]); }
        drill.add(P.tube(pts, 0.007, M.drill, { segments: 320 }));
      }
      const chuck = P.cylinder(0.07, 0.2, M.edge, { segments: 32 }); chuck.rotation.x = Math.PI / 2; chuck.position.z = 1.3; drill.add(chuck);
    }

    // ================================================================== ANNOTATIONS
    const glowBox = (w, h, d) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat.glow()); o.renderOrder = 10; scene.add(o); return o; };
    const glowRing = (r, tube) => { const o = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 56), mat.glow()); o.renderOrder = 10; scene.add(o); return o; };
    // the glass plate's outline (look-here / blue)
    const outline = [];
    for (const [x0, y0, x1, y1] of [[GL.x0, GL.y1, GL.x1, GL.y1], [GL.x0, GL.y0, GL.x1, GL.y0], [GL.x0, GL.y0, GL.x0, GL.y1], [GL.x1, GL.y0, GL.x1, GL.y1]]) {
      const o = glowBox(Math.max(0.01, x1 - x0 + 0.01), Math.max(0.01, y1 - y0 + 0.01), 0.006); o.position.set((x0 + x1) / 2, (y0 + y1) / 2, GL.z + 0.008); outline.push(o);
    }
    // red rings where the relockers enter the bar; red ring at the handle hub; red bar along the bolt side of the door
    const pinRings = relockers.map(() => { const r = glowRing(0.07, 0.011), c = glowRing(0.07, 0.0035); c.renderOrder = 11; return [r, c]; });
    const hubRing = glowRing(0.12, 0.012), hubCore = glowRing(0.12, 0.004); hubCore.renderOrder = 11;
    const shutBar = glowBox(0.05, 1.5, 0.02), shutCore = glowBox(0.012, 1.46, 0.024); shutCore.renderOrder = 11;
    const arrowMat = (c) => { const m = mat.emissive(c, 2.0); m.transparent = true; return m; };
    const mBack = arrowMat(C.go);
    const aBack = P.arrow(mBack, { shaft: 0.016, head: 0.045, headLength: 0.09 }); scene.add(aBack);
    aBack.traverse((o) => { o.renderOrder = 12; });

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['WHAT HAPPENS IF'], ['YOU ', ['DRILL', 'accent'], '?']];
    overlay.card({ lines: hookLines, from: 0, to: 2.5, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'Glass plate', color: C.cold, anchor: () => V3(GL.x0 + 0.04, GL.y0 + 0.08, GL.z), at: [250, 1110], from: tGlass, to: T.part + 0.9 });
    overlay.label({ text: 'Lock', color: C.accent, anchor: () => V3(-0.3, LOCK.y1 - 0.06, LOCK.z1), at: [300, 520], from: tLock, to: T.problem - 0.1 });
    overlay.label({ text: 'Main bolts', color: C.accent, anchor: () => V3(0.95 + barDx(lastT), BOLT_Y[2], ZM + BOLT_R), at: [800, 1150], from: tMain, to: T.wires - 0.1 });
    overlay.label({ text: 'Relockers', color: C.hot, anchor: () => V3(RX, 0.86, BAR.z1), at: [540, 470], from: tRelock, to: T.drill - 0.1 });
    let lastT = 0;

    // ------------------------------------------------------------------ camera
    const A_OPEN = { center: [0.0, -0.05, 0.0], width: 4.3, az: -24, el: 12 };
    const A_SIDE = { center: [-0.15, 0.1, 0.0], width: 2.2, az: -48, el: 14 };
    const A_PROB = { center: [0.35, 0.0, 0.0], width: 2.6, az: 14, el: 8 };
    const B_IN = { center: [0.15, 0.25, -0.05], width: 2.4, az: 196, el: 10 };
    const A_DRL = { center: [-0.05, 0.2, 0.05], width: 1.7, az: -58, el: 12 };
    const B_TOP = { center: [0.45, 0.85, -0.05], width: 1.15, az: 200, el: 8 };
    const B_PAY = { center: [0.1, 0.05, -0.05], width: 2.4, az: 192, el: 8 };
    const A_TW = { center: [0.3, -0.05, 0.0], width: 2.9, az: 10, el: 8 };
    const shots = [
      [0, A_OPEN],
      [tPurpose - 0.3, { center: [-0.1, 0.0, 0.0], width: 3.4, az: -30, el: 12 }, 'inOut'],
      [tBehind - 0.1, { center: [-0.15, 0.1, 0.0], width: 2.6, az: -40, el: 14 }, 'inOut'],
      [tDoor, A_SIDE, 'inOut'],
      [T.problem + 0.4, { center: [0.2, 0.05, 0.0], width: 2.6, az: 4, el: 10 }, 'inOut'],
      [tHandle, A_PROB, 'inOut'],
      [T.wires - 0.2, { ...A_PROB, az: 20, width: 2.55 }, 'linear'],
      ...whipOut(T.wires, { ...A_PROB, az: 20, width: 2.55 }, 40),
      ...whipIn(T.wires, B_IN, -45),
      [tSpring - 0.2, { center: [0.3, 0.55, -0.05], width: 1.7, az: 200, el: 12 }, 'inOut'],
      [T.drill - 0.2, { center: [0.42, 0.7, -0.05], width: 1.5, az: 206, el: 12 }, 'linear'],
      ...whipOut(T.drill, { center: [0.42, 0.7, -0.05], width: 1.5, az: 206, el: 12 }, 40),
      ...whipIn(T.drill, A_DRL, -45),
      [tCracks - 0.1, { ...A_DRL, width: 1.6, az: -52 }, 'inOut'],
      [T.fire - 0.2, { ...A_DRL, width: 1.55, az: -48 }, 'linear'],
      ...whipOut(T.fire, { ...A_DRL, width: 1.55, az: -48 }, -40),
      ...whipIn(T.fire, B_TOP, 45),
      [tHome, { ...B_TOP, az: 194, width: 1.1 }, 'inOut'],
      [T.payoff + 0.5, B_PAY, 'inOut'],
      [T.twist - 0.2, { ...B_PAY, az: 186, width: 2.3 }, 'linear'],
      ...whipOut(T.twist, { ...B_PAY, az: 186, width: 2.3 }, 40),
      ...whipIn(T.twist, A_TW, -45),
      [tShut, { ...A_TW, az: 18, width: 2.75 }, 'inOut'],
      [T.loop - 0.16, { ...A_TW, az: 20, width: 2.75 }, 'linear'],
      ...whipOut(T.loop, { ...A_TW, az: 20, width: 2.75 }, 40, 0.16),
      ...whipIn(T.loop, { ...A_OPEN, az: -30, width: 4.2 }, -45),
      [T.end, A_OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const RED = col(C.stop).multiplyScalar(2.3), WHITE = col('#ffffff').multiplyScalar(1.6), GREEN = col(C.go).multiplyScalar(2.2);
    const YEL = col(C.accent).multiplyScalar(2.0), BLUE = col(C.cold).multiplyScalar(2.0);
    const show = (o, a) => { o.visible = a > 0.01; o.material.opacity = a; };
    const tmpQ = new THREE.Quaternion();

    // cable path: from the bolt's outer end, over the pulley, to the anchor on the glass
    function cablePts(sgn, boltEnd, anchor, sl) {
      const pts = [[RX, boltEnd, ZM]];
      const cy = sgn * PUL.y;
      // around the pulley's outer side, from its bolt-side tangent toward the anchor
      const aStart = 0;                                                   // the point (cx + r, cy)
      const dx = anchor[0] - PUL.x, dy = anchor[1] - cy;
      const aEnd = Math.atan2(dy, dx) - sgn * Math.PI / 2;
      let a1 = aEnd; if (sgn > 0) { while (a1 < aStart) a1 += 2 * Math.PI; } else { while (a1 > aStart) a1 -= 2 * Math.PI; }
      pts.push([RX, cy - sgn * 0.02, ZM]);
      for (let i = 0; i <= 10; i++) { const a = lerp(aStart, a1, i / 10); pts.push([PUL.x + Math.cos(a) * (PUL.r + 0.008), cy + Math.sin(a) * (PUL.r + 0.008), ZM]); }
      // the free run: straight when taut, sagging a little when it lets go
      const p0 = pts[pts.length - 1];
      const az = GL.z + GL.d / 2 + 0.01;
      for (let i = 1; i <= 12; i++) {
        const u = i / 12;
        const sag = sl * 0.05 * Math.sin(Math.PI * u);
        pts.push([lerp(p0[0], anchor[0], u) - sag * 0.5, lerp(p0[1], anchor[1], u) - sag, lerp(p0[2], az, u)]);
      }
      return pts;
    }

    function update(t) {
      lastT = t;
      const B = inB(t);

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const sh = shotAt(t, shots, { drift });
      const k = shake(t, tCracks, 0.025, 0.35) + shake(t, tFire + 0.05, 0.035, 0.38) + shake(t, tBudge + 0.1, 0.03, 0.35);
      sh.center = [sh.center[0] + k, sh.center[1] + k * 0.4, sh.center[2]];
      applyShot(camera, sh);
      stage.aimKey([sh.center[0], sh.center[1], 0], Math.max(2.0, sh.width * 0.9), B ? [-3.0, 7.5, -6.5] : [3.4, 7.5, 7]);

      // the glass move (front plate): nearly solid at frame 0, glass by 0.6 s, solid again for the loop; in B the
      // front plate is the solid backdrop and the back cover turns to glass
      const frontA = t < 2 ? 0.95 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.95 * ramp(t, T.loop + 0.6, T.end, 'inOut');
      setOpacity(M.frontSolid, B ? 1 : frontA); M.frontSolid.depthWrite = B;
      setOpacity(M.backSolid, B ? 0.0 : 1);
      body.visible = !B;

      // dial turns at the start (someone dialling), still afterwards
      dial.userData.knob.rotation.z = -2.2 * ramp(t, 0, 3.0, 'outCubic') + 2.2 * ramp(t, T.loop, T.end, 'inOut');
      hole.visible = holeShown(t) && !B;

      // lock bolt, handle, crank, bar
      lockBolt.position.set(LB_X0 - 0.38 * lockBoltIn(t), 0.1, 0);
      const th = handleAng(t);
      handle.rotation.z = th; crank.rotation.z = th;
      bar.position.x = barDx(t);

      // relockers and cables
      const f = fired(t), sl = slack(t);
      relockers.forEach((R, i) => {
        const tip = boltTipY(R.sgn, f);
        R.bolt.position.set(RX, tip, ZM);
        const collarY = tip + R.sgn * 0.16;
        const outerPlate = R.sgn * 1.0;
        const s0 = collarY + R.sgn * 0.01;
        R.spring.position.set(RX, s0, ZM);
        R.spring.setLength(Math.abs(outerPlate - s0));
        R.spring.scale.setScalar(1 + 0.04 * pulse(t, tSpring + 0.1, 0.35));
        // anchor on the glass: dragged toward the pulley as the bolt drops
        const a = ANCH[i];
        const dx = PUL.x - a[0], dy = R.sgn * PUL.y - a[1], L = Math.hypot(dx, dy);
        const pull = DROP * f + 0.015 * sl;
        const an = [a[0] + (dx / L) * pull, a[1] + (dy / L) * pull];
        const pts = cablePts(R.sgn, tip + R.sgn * 0.28, an, sl * (1 - f));
        const curve = new THREE.CatmullRomCurve3(pts.map((p) => V3(...p)), false, 'catmullrom', 0.2);
        R.cable.geometry.dispose(); R.cable.geometry = new THREE.TubeGeometry(curve, 90, 0.008, 8, false);
        // glow along the cable: on "cables" (look here) and on "let go"
        const ga = Math.max(window01(t, tCables - 0.05, tTieGlass + 0.6, 0.15, 0.35), window01(t, tLetGo - 0.05, tLetGo + 0.9, 0.12, 0.35));
        R.cableGlow.visible = ga > 0.01;
        if (R.cableGlow.visible) { R.cableGlow.geometry.dispose(); R.cableGlow.geometry = new THREE.TubeGeometry(curve, 90, 0.014, 8, false); R.cableGlow.material.opacity = 0.75 * ga; R.cableGlow.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tCables + 0.1, 0.4) + 0.5 * pulse(t, tLetGo + 0.1, 0.4)); }
        R.clip.position.set(an[0], an[1], GL.z + GL.d / 2 + 0.01);
        R.clip.visible = true;
        // red ring where the bolt enters the bar: "pinned" and in the twist
        const [r, c] = pinRings[i];
        const pa = live(t) ? Math.max(window01(t, tPinned - 0.1, T.twist + 0.1, 0.12, 0.1), window01(t, tBudge - 0.05, T.loop, 0.12, 0.15)) : 0;
        const yEntry = R.sgn * BAR.y1 + R.sgn * 0.012;
        r.rotation.x = Math.PI / 2; c.rotation.x = Math.PI / 2;
        show(r, 0.9 * pa); show(c, 0.85 * pa); r.position.set(RX, yEntry, ZM); c.position.set(RX, yEntry, ZM);
        r.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tPinned + 0.1, 0.4) + 0.8 * pulse(t, tBudge + 0.05, 0.4)); c.material.color.copy(WHITE);
      });

      // glass: whole, or shards after "cracks"
      const br = broken(t);
      glassWhole.visible = !br;
      for (const s of shards) {
        s.m.visible = br;
        if (!br) continue;
        const u = t - tCracks;
        const spread = 0.012 * ramp(u, 0, 0.12, 'outCubic') * (s.outer ? 1.6 : 1);
        let x = s.cx + Math.cos(s.dir) * spread, y = s.cy + Math.sin(s.dir) * spread, z = GL.z - 0.004 * ramp(u, 0, 0.1);
        let rx = 0, ry = 0, rz = 0;
        if (s.anchor !== undefined) {
          const i = s.anchor, a = ANCH[i], sgn = relockers[i].sgn;
          const dx = PUL.x - a[0], dy = sgn * PUL.y - a[1], L = Math.hypot(dx, dy);
          const pull = DROP * fired(t) + 0.015 * slack(t);
          x += (dx / L) * pull; y += (dy / L) * pull;
        } else {
          // the rest fall to the bottom of the door, each after its own small delay
          const d0 = 0.25 + 0.5 * rand(s.seed) + (s.outer ? 0 : 0.2);
          const v = Math.max(0, u - d0);
          const fall = 0.5 * 3.2 * v * v;
          const floorY = -DH + 0.06 + 0.05 * rand(s.seed + 7);
          y = Math.max(floorY, y - fall);
          const k2 = clamp(fall / 0.6);
          rz = (rand(s.seed + 3) - 0.5) * 2.0 * k2; rx = (rand(s.seed + 5) - 0.5) * 0.5 * k2; ry = (rand(s.seed + 9) - 0.5) * 0.5 * k2;
          z += (rand(s.seed + 11) - 0.5) * 0.01 * k2;
        }
        s.m.position.set(x, y, z); s.m.rotation.set(rx, ry, rz);
      }
      // crack lines, drawn outward from the drill point on "cracks"
      for (const c of crackLines) {
        const g = br ? ramp(t, tCracks, tCracks + 0.12, 'outCubic') : 0;
        const a = br ? window01(t, tCracks, tCracks + 0.75, 0.05, 0.35) : 0;
        show(c.o, 0.9 * a);
        const L = Math.max(0.001, c.L * g);
        c.o.scale.set(L, 1, 1);
        c.o.position.set(I[0] + Math.cos(c.a) * L / 2, I[1] + Math.sin(c.a) * L / 2, GL.z + 0.012);
        c.o.rotation.z = c.a;
        c.o.material.color.copy(YEL).multiplyScalar(1 + 0.5 * pulse(t, tCracks + 0.05, 0.3));
      }

      // drill
      const zt = drillTip(t);
      drill.visible = zt < 1.9;
      drill.position.set(DRILL[0], DRILL[1], zt);
      drill.rotation.z = -t * 9;

      // glass plate: glows blue on "glass", outline yellow on "fragile"; the glass glows again on "behind" and "tie ... glass"
      M.glass.emissiveIntensity = 0.12 + 0.7 * pulse(t, tGlass + 0.15, 0.5) + 0.35 * window01(t, tGlass, T.part + 0.9, 0.2, 0.3) + 0.5 * pulse(t, tBehind + 0.1, 0.45) + 0.6 * pulse(t, tTieGlass + 0.1, 0.45) + 0.6 * pulse(t, tCracks + 0.05, 0.35);
      const oa = window01(t, tFragile - 0.05, tGlass + 0.5, 0.12, 0.3);
      for (const o of outline) { show(o, 0.85 * oa * (br ? 0 : 1)); o.material.color.copy(t < tGlass ? YEL : BLUE).multiplyScalar(1 + 0.5 * pulse(t, tFragile + 0.1, 0.4)); }
      M.lock.emissive = col(C.accent); M.lock.emissiveIntensity = 0.35 * pulse(t, tLock + 0.15, 0.5);
      M.lockBolt.emissive = col(C.accent); M.lockBolt.emissiveIntensity = 0.5 * pulse(t, tBeaten + 0.2, 0.5) + 0.4 * pulse(t, tDrilled + 0.2, 0.5);
      M.relock.emissiveIntensity = 0.08 + 0.8 * pulse(t, tRelock + 0.15, 0.5) + 0.3 * window01(t, tRelock, T.drill, 0.2, 0.2) + 0.9 * pulse(t, tFire + 0.1, 0.4) + 0.5 * pulse(t, tHome + 0.1, 0.4);
      M.bolt.emissive = col(C.accent); M.bolt.emissiveIntensity = 0.35 * pulse(t, tMain + 0.2, 0.5);

      // "slide the main bolts back": green arrow over the bolts, pointing in
      const ba = window01(t, tMain - 0.1, T.wires - 0.05, 0.15, 0.15);
      mBack.opacity = ba; aBack.visible = ba > 0.01;
      if (ba > 0.01) aBack.setFromTo([1.3, BOLT_Y[0] + 0.15, ZM + 0.05], [0.95, BOLT_Y[0] + 0.15, ZM + 0.05], ramp(t, tMain - 0.1, tMain + 0.3, 'outCubic'));

      // twist: handle won't budge (red ring round the hub), the door stays shut (red bar along the bolt side)
      const ha = window01(t, tBudge - 0.05, T.loop, 0.1, 0.15);
      show(hubRing, 0.9 * ha); show(hubCore, 0.85 * ha);
      hubRing.position.set(HANDLE[0], HANDLE[1], ZF1 + 0.08); hubCore.position.copy(hubRing.position);
      hubRing.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tBudge + 0.05, 0.4)); hubCore.material.color.copy(WHITE);
      const sa = window01(t, tShut - 0.05, T.loop, 0.12, 0.15);
      show(shutBar, 0.9 * sa); show(shutCore, 0.85 * sa);
      shutBar.position.set(DW + 0.01, 0, ZF1 + 0.03); shutCore.position.copy(shutBar.position);
      shutBar.material.color.copy(RED).multiplyScalar(1 + 0.8 * pulse(t, tShut + 0.05, 0.4)); shutCore.material.color.copy(WHITE);

      void tmpQ;
      scene.updateMatrixWorld();
    }

    // ------------------------------------------------------------------ sound events (synced by construction)
    const sounds = [];
    const SND = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => SND(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    SND(0.0, 'shimmer', -8);
    // dial ticks while it turns (one per index mark passing)
    { let last = 0; for (let t = 0; t < 3.0; t += 1 / 120) { const a = 2.2 * ramp(t, 0, 3.0, 'outCubic'); const n = Math.floor(a / (Math.PI / 5)); if (n !== last) { SND(t, 'tick', -20, { pitch: 1.1 }); last = n; } } }
    SND(tFragile + 0.1, 'pop', -14, { pitch: 1.2 });
    SND(tGlass, 'pop', -11);
    SND(tLock, 'pop', -11, { pitch: 1.1 });
    SND(tBeaten - 0.05, 'slide', -15, { dur: 0.4 });
    SND(tBeaten + 0.35, 'click', -10, { pitch: 1.2 });
    SND(tHandle, 'turn', -13, { dur: tBack + 0.15 - tHandle });
    SND(tMain, 'pop', -12, { pitch: 0.95 });
    SND(tBack + 0.2, 'clunk', -11);
    cutWhoosh(T.wires);
    SND(tCables, 'tick', -12, { pitch: 1.2 });
    SND(tTieGlass, 'tick', -13, { pitch: 1.35 });
    SND(tSpring + 0.1, 'click', -13, { pitch: 1.4 });
    SND(tRelock, 'pop', -11, { pitch: 1.05 });
    cutWhoosh(T.drill);
    SND(tDrill + 0.05, 'turn', -15, { dur: tBores - tDrill });
    SND(tBores, 'slide', -11, { dur: tCracks - tBores });
    SND(tCracks, 'shimmer', -9, { pitch: 1.6 });
    SND(tCracks + 0.02, 'click', -7, { pitch: 1.7 });
    SND(tCracks + 0.05, 'thunk', -12, { pitch: 1.3 });
    // shards landing at the bottom of the door
    shards.forEach((s) => {
      if (s.anchor !== undefined) return;
      const d0 = 0.25 + 0.5 * rand(s.seed) + (s.outer ? 0 : 0.2);
      const floorY = -DH + 0.06 + 0.05 * rand(s.seed + 7);
      const tl = tCracks + d0 + Math.sqrt(2 * Math.max(0, s.cy - floorY) / 3.2);
      if (tl < T.loop - 0.2 && rand(s.seed + 13) < 0.45) SND(tl, 'tick', -21, { pitch: 1.8 + 0.4 * rand(s.seed + 17) });
    });
    cutWhoosh(T.fire);
    SND(tLetGo + 0.05, 'slide', -16, { dur: 0.35 });
    SND(tFire, 'thunk', -9);
    SND(tFire + 0.03, 'clunk', -10);
    SND(tHome + 0.15, 'click', -11, { pitch: 0.9 });
    SND(tPinned + 0.1, 'buzz', -14);
    cutWhoosh(T.twist);
    SND(tDrilled - 0.05, 'slide', -15, { dur: 0.4 });
    SND(tDrilled + 0.35, 'click', -11, { pitch: 1.2 });
    SND(tBudge, 'thunk', -9, { pitch: 0.9 });
    SND(tBudge + 0.08, 'buzz', -13);
    SND(tShut + 0.1, 'clunk', -12);
    cutWhoosh(T.loop);
    SND(T.end - 0.35, 'slide', -16, { dur: 0.35 });

    return { update, sounds };
  },
};
