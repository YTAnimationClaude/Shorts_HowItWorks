// Episode 025 — the optical mouse that photographs your desk.
// One desk, one mouse, three "sets" joined by whip-pans:
//   A "mouse"  — the mouse from the front-left, its shell turning to glass: the light, the camera (hook, part, loop)
//   B "photo"  — from above: the camera's photo floats over the mouse as a 16 x 16 pixel picture of the desk
//                under it; the specks slide, the chip lines up the two photos (problem, specks, slide, compare)
//   C "screen" — from behind the mouse, a monitor behind it: the cursor moves exactly as the mouse moved,
//                then the desk turns to glass and the cursor freezes (payoff, twist)
// One state drives everything: the mouse position m(t) on the desk. The photo is computed every frame from
// the same list of specks that is drawn on the desk, sampled under the mouse, so the picture always shows
// what really lies under the camera. Everything is a pure function of time; cues come from timings.json.
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, setOpacity, cue, BRAND, duration } = ctx;
    const { ramp, pulse, clamp, lerp, kf, window01, rand } = anim;
    const C = BRAND.color;
    const col = (c) => new THREE.Color(c);

    // ------------------------------------------------------------------ numbers
    const FIELD = 0.64;            // side of the patch of desk the camera sees (drawn far larger than the real ~1 mm)
    const NPX = 16;                // the photo is NPX x NPX pixels (real sensors: about 16 x 16 to 30 x 30)
    const PIX = FIELD / NPX;
    const PS = 1.6, PY = 1.15, PZ = -1.0; // the floating photo: size, height, and how far it floats behind the mouse
    const K = PS / FIELD;          // magnification desk -> photo
    const D = [5 * PIX, -2 * PIX]; // how far the mouse moves in the "slide" line (a whole number of pixels)
    const BASE = 0.42;             // desk brightness in the photo

    // ------------------------------------------------------------------ timeline (all from narration cues)
    const T = {
      part: cue('part') - 0.08, problem: cue('problem') - 0.08, specks: cue('specks') - 0.08, slide: cue('slide') - 0.08,
      compare: cue('compare') - 0.08, payoff: cue('payoff') - 0.08, twist: cue('twist') - 0.08, loop: cue('loop') - 0.08, end: duration,
    };
    const setAt = (t) => (t < T.problem || t >= T.loop ? 'A' : t < T.payoff ? 'B' : 'C');

    // the mouse on the desk: [x, z]
    const B0 = [-0.1, 0.04];
    const C0m = [-0.35, 0.2], C1m = [0.35, -0.1], C2m = [0.15, 0.0], C3m = [-0.3, 0.12];
    const tS0 = cue('slide:move') + 0.05, tS1 = cue('slide:across') + 0.1;
    const tP0 = cue('payoff:moves') - 0.05, tP1 = cue('payoff:direction') + 0.1;
    const tW0 = cue('twist:no') - 0.05, tW1 = cue('twist:pattern') + 0.2, tW2 = cue('twist:and') - 0.05, tW3 = cue('twist:freezes') + 0.25;
    const idle = (t) => 0.1 * Math.sin((2 * Math.PI * t) / 3.0);
    function mouseAt(t) {
      const s = setAt(t);
      if (s === 'A') return [t >= T.loop ? idle(t - T.end) : idle(t), 0];
      if (s === 'B') { const u = ramp(t, tS0, tS1, 'inOutSine'); return [B0[0] + D[0] * u, B0[1] + D[1] * u]; }
      if (t < T.twist) { const u = ramp(t, tP0, tP1, 'inOutSine'); return [lerp(C0m[0], C1m[0], u), lerp(C0m[1], C1m[1], u)]; }
      const a = ramp(t, tW0, tW1, 'inOutSine'), b = ramp(t, tW2, tW3, 'inOutSine');
      const p = [lerp(C1m[0], C2m[0], a), lerp(C1m[1], C2m[1], a)];
      return [lerp(p[0], C3m[0], b), lerp(p[1], C3m[1], b)];
    }
    // the light flickers: the camera takes a photo at every flash (slowed down enormously)
    const FR = 6;
    const flick = (t) => Math.exp(-6 * (((t * FR) % 1 + 1) % 1));
    // the desk is glass from "glass" to the loop
    const glassAt = (t) => window01(t, cue('twist:clean') - 0.05, T.loop + 0.12, 0.45, 0.2);

    // ------------------------------------------------------------------ helpers
    const noShadow = (o) => o.traverse((x) => { x.castShadow = false; x.receiveShadow = false; });
    const boxAt = (x0, y0, z0, x1, y1, z1, material, r = 0.012) => {
      const m = P.box(x1 - x0, y1 - y0, z1 - z0, material, r); m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return m;
    };
    function placeBar(mesh, a, b) {
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      mesh.position.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      mesh.scale.set(1, Math.max(1e-4, dir.length()), 1);
      mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    }
    const glowMat = (c, k) => { const m = mat.glow(); m.color.copy(col(c).multiplyScalar(k)); m.opacity = 0; return m; };
    const glowBar = (m, r = 0.014) => { const g = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 10), m); g.renderOrder = 11; scene.add(g); return g; };
    const ring = (m, r, tube = 0.014) => { const g = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 56), m); g.rotation.x = Math.PI / 2; g.renderOrder = 12; scene.add(g); return g; };
    const square = (m, r = 0.012) => [0, 1, 2, 3].map(() => glowBar(m, r));
    function placeSquare(bars, cx, y, cz, half) {
      const c = [[cx - half, y, cz - half], [cx + half, y, cz - half], [cx + half, y, cz + half], [cx - half, y, cz + half]];
      bars.forEach((b, i) => placeBar(b, c[i], c[(i + 1) % 4]));
    }

    // ================================================================== the desk and its specks
    const DX0 = -3.2, DX1 = 3.2, DZ0 = -3.7, DZ1 = 2.1;
    const deskMat = mat.plastic('#6e6962', 0.62, { transparent: true });
    const desk = boxAt(DX0, -0.12, DZ0, DX1, 0, DZ1, deskMat, 0.03); scene.add(desk);
    const deskEdgeMat = mat.ghost(C.ghost, 0.03, 0.6);
    const deskEdge = boxAt(DX0, -0.12, DZ0, DX1, 0, DZ1, deskEdgeMat, 0.03); noShadow(deskEdge); scene.add(deskEdge);

    // specks (dots) and fibres, the same list for the 3D desk and the photo
    const specks = [];
    const NS = 900;
    for (let i = 0; i < NS; i++) {
      const x = lerp(DX0 + 0.1, DX1 - 0.1, rand(i * 11 + 1)), z = lerp(DZ0 + 0.1, DZ1 - 0.1, rand(i * 11 + 2));
      const fibre = rand(i * 11 + 3) < 0.25, dark = rand(i * 11 + 4) < 0.62;
      const r = fibre ? 0.016 : 0.022 + 0.026 * rand(i * 11 + 5);
      const len = fibre ? 0.12 + 0.16 * rand(i * 11 + 6) : 0, ang = Math.PI * rand(i * 11 + 7);
      specks.push({ x, z, fibre, dark, r, len, ang, ca: Math.cos(ang), sa: Math.sin(ang), amp: dark ? -0.34 : 0.4 });
    }
    // make sure the patch under the mouse in the photo set is well textured (a few extra specks there)
    for (let i = 0; i < 14; i++) {
      const x = B0[0] - 0.42 + 0.95 * rand(5000 + i * 7), z = B0[1] - 0.45 + 0.8 * rand(5001 + i * 7);
      const fibre = i % 4 === 1, dark = i % 3 !== 0, ang = Math.PI * rand(5002 + i * 7);
      specks.push({ x, z, fibre, dark, r: fibre ? 0.017 : 0.026 + 0.02 * rand(5003 + i * 7), len: fibre ? 0.16 + 0.1 * rand(5004 + i * 7) : 0, ang, ca: Math.cos(ang), sa: Math.sin(ang), amp: dark ? -0.34 : 0.4 });
    }
    const dots = specks.filter((s) => !s.fibre), fibres = specks.filter((s) => s.fibre);
    const speckMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false, depthWrite: false });
    const dotMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(1, 14).rotateX(-Math.PI / 2), speckMat, dots.length);
    const fibMesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), speckMat, fibres.length);
    {
      const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      dots.forEach((s, i) => { m4.compose(new THREE.Vector3(s.x, 0.002, s.z), q.identity(), new THREE.Vector3(s.r * 0.8, 1, s.r * 0.8)); dotMesh.setMatrixAt(i, m4); });
      fibres.forEach((s, i) => { q.setFromAxisAngle(up, -s.ang); m4.compose(new THREE.Vector3(s.x, 0.003, s.z), q, new THREE.Vector3(s.len, 1, s.r * 0.9)); fibMesh.setMatrixAt(i, m4); });
    }
    dotMesh.renderOrder = 2; fibMesh.renderOrder = 2;
    scene.add(dotMesh, fibMesh);
    const SDARK = col('#57524b'), SLIGHT = col('#8e887d'), SACC = col(C.accent).multiplyScalar(0.95);
    const tmpC = new THREE.Color();

    // brightness of the desk at (x, z), as the camera sees it
    function bright(x, z, list) {
      let b = BASE;
      for (const s of list) {
        let d2;
        if (s.fibre) {
          const dx = x - s.x, dz = z - s.z;
          const along = clamp(dx * s.ca + dz * s.sa, -s.len / 2, s.len / 2);
          const ex = dx - along * s.ca, ez = dz - along * s.sa; d2 = ex * ex + ez * ez;
        } else { const dx = x - s.x, dz = z - s.z; d2 = dx * dx + dz * dz; }
        b += s.amp * Math.exp(-d2 / (s.r * s.r));
      }
      return clamp(b, 0.05, 0.92);
    }
    const near = (sx, sz, m = 0.6) => specks.filter((s) => Math.abs(s.x - sx) < m && Math.abs(s.z - sz) < m);
    // the photo of the patch centred on (sx, sz): row 0 = the +z edge (the bottom of the plane)
    function photo(sx, sz, out, list) {
      for (let j = 0; j < NPX; j++) for (let i = 0; i < NPX; i++) {
        let b = 0;
        for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
          const x = sx - FIELD / 2 + (i + 0.25 + 0.5 * a) * PIX, z = sz - FIELD / 2 + (j + 0.25 + 0.5 * c) * PIX;
          b += bright(x, z, list) / 4;
        }
        out[j * NPX + i] = b;
      }
      return out;
    }
    const oldPhoto = photo(B0[0], B0[1], new Float32Array(NPX * NPX), near(B0[0], B0[1]));
    const livePhoto = new Float32Array(NPX * NPX);

    // ================================================================== the mouse (moves as one group)
    const mouse = new THREE.Group(); scene.add(mouse);
    // shell: a hemisphere stretched into a mouse, higher at the back, narrower at the front
    const shellGeo = new THREE.SphereGeometry(1, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2);
    {
      const p = shellGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = p.getX(i), y = p.getY(i), z = p.getZ(i), u = (z + 1) / 2;
        p.setXYZ(i, x * 0.62 * (0.86 + 0.14 * u), y * 0.46 * (0.76 + 0.32 * u), z * 1.12);
      }
      shellGeo.computeVertexNormals();
    }
    const shellMat = mat.plastic('#4a515d', 0.42, { transparent: true });
    const shell = new THREE.Mesh(shellGeo, shellMat); shell.position.y = 0.06; shell.castShadow = true; mouse.add(shell);
    const shellGhost = new THREE.Mesh(shellGeo, mat.ghost(C.ghost, 0.045, 0.6)); shellGhost.position.y = 0.06; shellGhost.renderOrder = 5; mouse.add(shellGhost);
    // the seam between the two buttons and the scroll wheel
    const wheel = P.cylinder(0.085, 0.07, mat.rubber('#262a31')); wheel.rotation.z = Math.PI / 2; wheel.position.set(0, 0.37, -0.52); mouse.add(wheel);
    // base plate with the window for the lens, and two feet
    {
      const outline = P.circlePts(0, 0, 1, 72, false).map(([x, y]) => [x * 0.6, y * 1.08]);
      const base = P.extrude(outline, 0.05, mat.plastic('#262a31', 0.5), { holes: [P.circlePts(0, 0, 0.17, 40)], bevel: 0.008, center: false });
      base.rotation.x = -Math.PI / 2; base.position.y = 0.012; mouse.add(base);
      const footMat = mat.plastic('#9aa1ab', 0.35);
      mouse.add(boxAt(-0.3, 0.0, -0.95, 0.3, 0.014, -0.82, footMat, 0.006));
      mouse.add(boxAt(-0.3, 0.0, 0.8, 0.3, 0.014, 0.93, footMat, 0.006));
    }
    // circuit board with a hole above the sensor
    {
      const outline = P.roundRect(-0.42, -0.72, 0.42, 0.68, 0.06);
      const hole = P.roundRect(-0.25, -0.22, 0.25, 0.2, 0.03).reverse();
      const pcbMat = mat.plastic('#2f3946', 0.55, { transparent: true, opacity: 0.55, depthWrite: false });
      const pcb = P.extrude(outline, 0.035, pcbMat, { holes: [hole], bevel: 0.004, center: false });
      pcb.rotation.x = -Math.PI / 2; pcb.position.y = 0.245; mouse.add(pcb);
    }
    // the sensor: a black chip package hanging from the board; the camera's eye under it; the processor die on top
    mouse.add(boxAt(-0.18, 0.1, -0.16, 0.18, 0.17, 0.16, mat.plastic('#15181d', 0.5), 0.012));
    {
      const legMat = mat.steel();
      [-1, 1].forEach((sx) => [-0.1, 0, 0.1].forEach((z) => {
        mouse.add(boxAt(sx > 0 ? 0.18 : -0.27, 0.142, z - 0.018, sx > 0 ? 0.27 : -0.18, 0.156, z + 0.018, legMat, 0.003));
        mouse.add(boxAt(sx > 0 ? 0.255 : -0.27, 0.142, z - 0.018, sx > 0 ? 0.27 : -0.255, 0.25, z + 0.018, legMat, 0.003));
      }));
    }
    const eyeMat = mat.signal(C.cold, 0.2);
    const eye = P.cylinder(0.065, 0.03, eyeMat); eye.position.set(0, 0.085, 0); mouse.add(eye);
    const dieMat = mat.signal(C.air, 0.12);
    const die = boxAt(-0.09, 0.17, -0.08, 0.09, 0.186, 0.08, dieMat, 0.006); mouse.add(die);
    const lens = boxAt(-0.15, 0.03, -0.15, 0.15, 0.07, 0.15, mat.glass('#dff1ff', 0.35), 0.03); mouse.add(lens);
    // the LED: aimed at the desk under the lens at a low angle
    const LED = new THREE.Vector3(0, 0.16, -0.44), SPOT = new THREE.Vector3(0, 0.003, 0);
    const ledMat = mat.signal(C.hot, 0.6);
    const led = new THREE.Group(); led.position.copy(LED); mouse.add(led);
    {
      const body = P.cylinder(0.042, 0.1, ledMat); led.add(body);
      const dome = P.sphere(0.042, ledMat, 24); dome.position.y = 0.05; led.add(dome);
      led.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), SPOT.clone().sub(LED).normalize());
      const leadMat = mat.steel();
      [-0.025, 0.025].forEach((x) => { const l = boxAt(x - 0.006, LED.y - 0.02, LED.z - 0.006 - 0.03, x + 0.006, 0.25, LED.z + 0.006 - 0.03, leadMat, 0.002); mouse.add(l); });
    }
    // anchors for labels
    const aLED = new THREE.Object3D(); aLED.position.set(0, LED.y + 0.03, LED.z - 0.02); mouse.add(aLED);
    const aEye = new THREE.Object3D(); aEye.position.set(0, 0.09, 0.06); mouse.add(aEye);
    const aDie = new THREE.Object3D(); aDie.position.set(0.0, 0.186, 0.0); mouse.add(aDie);

    // ------------------------------------------------------------------ light
    // the red glow under the mouse: a soft additive pool of light on the desk, around the spot
    const glowTex = (() => {
      const n = 64, d = new Uint8Array(n * n * 4);
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
        const x = (i + 0.5) / n * 2 - 1, y = (j + 0.5) / n * 2 - 1, r = Math.sqrt(x * x + y * y);
        const a = Math.max(0, 1 - r); const v = Math.round(255 * Math.pow(a, 1.8));
        d.set([255, 255, 255, v], (j * n + i) * 4);
      }
      const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat); t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
    })();
    const haloMat = new THREE.MeshBasicMaterial({ map: glowTex, color: col(C.hot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), haloMat); halo.renderOrder = 3; scene.add(halo);
    const spotMat = glowMat(C.hot, 1.8), spot = new THREE.Mesh(new THREE.CircleGeometry(0.1, 32).rotateX(-Math.PI / 2), spotMat); spot.renderOrder = 11; scene.add(spot);
    const beamMat = glowMat(C.hot, 1.9), beam = glowBar(beamMat, 0.022);
    const upMat = glowMat(C.cold, 2.0), upBeam = glowBar(upMat, 0.018);
    const flashMat = glowMat('#ffffff', 1.4), flashRing = ring(flashMat, 1, 0.018);

    // ------------------------------------------------------------------ the camera's field and the floating photo
    const fieldMat = glowMat(C.accent, 2.0), field = square(fieldMat, 0.012);
    const fieldCoreMat = glowMat('#ffffff', 1.25), fieldCore = square(fieldCoreMat, 0.006);
    const frustMat = glowMat(C.cold, 1.6), frust = [0, 1, 2, 3].map(() => glowBar(frustMat, 0.008));
    const frameMat = glowMat(C.cold, 2.0), frame = square(frameMat, 0.016);
    const liveData = new Uint8Array(NPX * NPX * 4);
    const liveTex = new THREE.DataTexture(liveData, NPX, NPX, THREE.RGBAFormat);
    liveTex.magFilter = THREE.NearestFilter; liveTex.minFilter = THREE.NearestFilter; liveTex.colorSpace = THREE.SRGBColorSpace;
    const photoMat = new THREE.MeshBasicMaterial({ map: liveTex, transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false });
    const photoMesh = new THREE.Mesh(new THREE.PlaneGeometry(PS, PS).rotateX(-Math.PI / 2), photoMat); photoMesh.renderOrder = 13; scene.add(photoMesh);
    // the previous photo, drawn as yellow specks over the live one; clipped to the frame
    const oldData = new Uint8Array(NPX * NPX * 4);
    for (let k = 0; k < NPX * NPX; k++) {
      const s = clamp(Math.abs(oldPhoto[k] - BASE) * 2.6 - 0.12);
      oldData.set([255, 255, 255, Math.round(255 * s)], k * 4);
    }
    const oldTex = new THREE.DataTexture(oldData, NPX, NPX, THREE.RGBAFormat);
    oldTex.magFilter = THREE.NearestFilter; oldTex.minFilter = THREE.NearestFilter; oldTex.needsUpdate = true;
    const clipPl = [new THREE.Plane(new THREE.Vector3(1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)];
    const oldMat = new THREE.MeshBasicMaterial({ map: oldTex, color: col(C.accent), transparent: true, toneMapped: false, side: THREE.DoubleSide, depthWrite: false, depthTest: false, clippingPlanes: clipPl });
    const oldMesh = new THREE.Mesh(new THREE.PlaneGeometry(PS, PS).rotateX(-Math.PI / 2), oldMat); oldMesh.renderOrder = 14; scene.add(oldMesh);
    const slidMat = mat.emissive(C.accent, 2.1); slidMat.transparent = true; slidMat.depthTest = false;
    const slidArrow = P.arrow(slidMat, { shaft: 0.026, head: 0.075, headLength: 0.15 }); slidArrow.traverse((o) => (o.renderOrder = 15)); scene.add(slidArrow);
    const matchMat = glowMat(C.go, 2.0), matchFrame = square(matchMat, 0.022);

    // ================================================================== the monitor (set C only)
    const monitor = new THREE.Group(); scene.add(monitor);
    const SCZ = -3.25, SCY = 1.85, SCW = 3.3, SCH = 1.9;
    monitor.add(boxAt(-SCW / 2 - 0.08, SCY - SCH / 2 - 0.08, SCZ - 0.12, SCW / 2 + 0.08, SCY + SCH / 2 + 0.08, SCZ, mat.plastic('#1c2027', 0.5), 0.05));
    monitor.add(boxAt(-0.13, 0, SCZ - 0.4, 0.13, SCY - SCH / 2, SCZ - 0.16, mat.plastic('#1c2027', 0.5), 0.03));
    monitor.add(boxAt(-0.6, 0, SCZ - 0.75, 0.6, 0.04, SCZ + 0.1, mat.plastic('#1c2027', 0.5), 0.02));
    const screenMat = new THREE.MeshBasicMaterial({ color: col('#152238'), toneMapped: false });
    const screenFace = new THREE.Mesh(new THREE.PlaneGeometry(SCW, SCH), screenMat); screenFace.position.set(0, SCY, SCZ + 0.004); monitor.add(screenFace);
    // the cursor: the classic arrow pointer, white with a dark outline
    const cursor = new THREE.Group(); monitor.add(cursor);
    {
      const pts = [[0, 0], [0, -0.36], [0.09, -0.275], [0.155, -0.41], [0.212, -0.385], [0.148, -0.25], [0.262, -0.25]];
      const cx = 0.1, cy = -0.2, big = pts.map(([x, y]) => [cx + (x - cx) * 1.22, cy + (y - cy) * 1.16 + 0.012]);
      const w = P.extrude(pts.slice().reverse(), 0.012, new THREE.MeshBasicMaterial({ color: col('#f2f5fa'), toneMapped: false }), { bevel: 0, center: false });
      const b = P.extrude(big.slice().reverse(), 0.008, new THREE.MeshBasicMaterial({ color: col('#05070b'), toneMapped: false }), { bevel: 0, center: false });
      w.position.z = 0.012; cursor.add(b, w); cursor.scale.setScalar(1.5);
    }
    const CUR0 = [-0.5, 1.55];
    const curAt = (t) => {
      if (t >= T.twist) return [CUR0[0] + C1m[0] - C0m[0], CUR0[1] - (C1m[1] - C0m[1])];
      const m = mouseAt(t); return [CUR0[0] + m[0] - C0m[0], CUR0[1] - (m[1] - C0m[1])];
    };
    const deskArrowMat = mat.emissive(C.accent, 2.1); deskArrowMat.transparent = true; deskArrowMat.depthTest = false;
    const deskArrow = P.arrow(deskArrowMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); deskArrow.traverse((o) => (o.renderOrder = 12)); scene.add(deskArrow);
    const curArrowMat = mat.emissive(C.go, 2.1); curArrowMat.transparent = true; curArrowMat.depthTest = false;
    const curArrow = P.arrow(curArrowMat, { shaft: 0.03, head: 0.085, headLength: 0.17 }); curArrow.traverse((o) => (o.renderOrder = 12)); scene.add(curArrow);
    // blocked markers (twist): a red ring with a white core
    const stopMat = glowMat(C.stop, 2.2), stopRing = ring(stopMat, 0.2, 0.024);
    const stopCoreMat = glowMat('#ffffff', 1.3), stopCore = ring(stopCoreMat, 0.2, 0.008);
    const curStopMat = glowMat(C.stop, 2.2), curStop = ring(curStopMat, 0.3, 0.026);
    const curStopCoreMat = glowMat('#ffffff', 1.3), curStopCore = ring(curStopCoreMat, 0.3, 0.009);
    curStop.rotation.x = 0; curStopCore.rotation.x = 0;

    // ------------------------------------------------------------------ overlay: hook card + labels
    const hookLines = [['YOUR DESK IS'], ['ON ', ['CAMERA', 'accent']]];
    overlay.card({ lines: hookLines, from: 0, to: 2.55, size: 104, instant: true });
    overlay.card({ lines: hookLines, from: T.end - 0.34, to: T.end + 5, size: 104 });
    overlay.label({ text: 'LED', color: C.hot, anchor: aLED, at: [250, 560], from: cue('part:red') - 0.1, to: T.problem - 0.12 });
    overlay.label({ text: 'Camera', color: C.cold, anchor: aEye, at: [700, 1110], from: cue('part:camera') - 0.1, to: T.problem - 0.12 });
    overlay.label({ text: 'Chip', color: C.air, anchor: aDie, at: [260, 1130], from: cue('compare:chip') - 0.1, to: T.payoff - 0.12 });

    // ------------------------------------------------------------------ camera
    const A0 = { center: [0, 0.26, 0], width: 2.85, az: -32, el: 18 };
    const BW = { center: [-0.05, 0.6, -0.45], width: 3.9, az: -16, el: 42 };
    const CW = { center: [0, 1.05, -1.5], width: 4.4, az: -4, el: 19 };
    const shots = [
      [0, A0],
      [cue('hook.end'), { center: [0, 0.25, 0], width: 2.7, az: -24, el: 17 }, 'linear'],
      [cue('part:camera'), { center: [0, 0.13, -0.18], width: 1.75, az: -70, el: 15 }, 'inOut'],
      [Math.min(cue('part.end'), T.problem - 0.25), { center: [0, 0.13, -0.16], width: 1.65, az: -78, el: 16 }, 'linear'],
      ...whipOut(T.problem, { center: [0, 0.13, -0.16], width: 1.65, az: -80, el: 16 }, -40),
      ...whipIn(T.problem, BW, 45),
      [Math.min(cue('problem.end'), T.specks - 0.1), { center: [-0.05, 0.6, -0.45], width: 3.75, az: -12, el: 44 }, 'linear'],
      [cue('specks:specks'), { center: [-0.05, 0.66, -0.36], width: 3.3, az: -8, el: 46 }, 'inOut'],
      [cue('slide:move'), { center: [0.0, 0.66, -0.36], width: 3.25, az: -4, el: 46 }, 'linear'],
      [cue('slide.end'), { center: [0.05, 0.68, -0.36], width: 3.2, az: 2, el: 47 }, 'linear'],
      [cue('compare:photos'), { center: [0.05, 0.78, -0.42], width: 2.95, az: 4, el: 52 }, 'inOut'],
      [Math.min(cue('compare.end'), T.payoff - 0.25), { center: [0.05, 0.79, -0.42], width: 2.85, az: 8, el: 53 }, 'linear'],
      ...whipOut(T.payoff, { center: [0.05, 0.79, -0.42], width: 2.85, az: 10, el: 53 }, 40),
      ...whipIn(T.payoff, CW, -45),
      [cue('payoff.end'), { center: [0, 1.05, -1.5], width: 4.25, az: 2, el: 19 }, 'linear'],
      [cue('twist:glass'), { center: [0, 1.0, -1.35], width: 4.3, az: 9, el: 24 }, 'inOut'],
      [Math.min(cue('twist.end'), T.loop - 0.25), { center: [0, 1.02, -1.4], width: 4.35, az: 5, el: 22 }, 'linear'],
      ...whipOut(T.loop, { center: [0, 1.02, -1.4], width: 4.35, az: 4, el: 22 }, -40),
      ...whipIn(T.loop, { center: [0, 0.25, 0], width: 2.7, az: -26, el: 17 }, 45),
      [T.end, A0, 'inOut'],
    ];
    assertShotOrder(shots);

    // ------------------------------------------------------------------ per-frame
    const HOT = col(C.hot), ACC = col(C.accent), GO = col(C.go), STOP = col(C.stop);
    const snapT = cue('slide:move') + 0.02;

    function update(t) {
      const set = setAt(t);
      const [mx, mz] = mouseAt(t);
      mouse.position.set(mx, 0, mz);
      monitor.visible = set === 'C';

      // camera
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      const s = shotAt(t, shots, { drift });
      const sh = shake(t, cue('problem:track') + 0.25, 0.015, 0.25) + shake(t, cue('twist:freezes') + 0.25, 0.02, 0.3);
      s.center = [s.center[0] + sh, s.center[1] + sh * 0.4, s.center[2]];
      applyShot(camera, s);
      stage.floor.visible = true; stage.floor.position.y = -0.13;
      if (set === 'C') stage.aimKey([0, 0.6, -1.4], 4.2, [3.0, 7.5, 6]);
      else stage.aimKey([mx, 0.2, mz], 2.6, [3.0, 7.5, 6]);

      // the glass move: the shell solid at the ends, glass in between
      const solid = t < 2 ? 0.96 * (1 - ramp(t, 0.0, 0.6, 'inOut')) : 0.96 * ramp(t, T.end - 0.9, T.end, 'inOut');
      setOpacity(shellMat, solid); shell.visible = solid > 0.004; shellMat.depthWrite = solid > 0.5;
      const inside = 1 - solid / 0.96;

      // the desk: solid, or glass in the twist
      const g = glassAt(t);
      setOpacity(deskMat, 1 - g); desk.visible = g < 0.995;
      deskEdgeMat.uniforms.uOpacity.value = 0.05 * g; deskEdgeMat.uniforms.uRim.value = 0.22 * g; deskEdge.visible = g > 0.005;
      speckMat.opacity = 1 - g; dotMesh.visible = fibMesh.visible = g < 0.995;

      // specks: faint from afar; the ones under the camera light up yellow in the photo set
      const hl = set === 'B' ? window01(t, cue('specks:full') - 0.1, T.payoff, 0.35, 0.05) * (1 - 0.55 * ramp(t, T.slide + 0.3, T.slide + 0.9)) : 0;
      const half = FIELD / 2 + 0.01;
      const paint = (list, meshI) => list.forEach((sp, i) => {
        tmpC.copy(sp.dark ? SDARK : SLIGHT);
        if (hl > 0 && Math.abs(sp.x - mx) < half && Math.abs(sp.z - mz) < half) tmpC.lerp(SACC, hl);
        meshI.setColorAt(i, tmpC);
      });
      paint(dots, dotMesh); paint(fibres, fibMesh);
      dotMesh.instanceColor.needsUpdate = true; fibMesh.instanceColor.needsUpdate = true;

      // light: the LED flickers, one photo per flash
      const fl = flick(t);
      const bigFlash = pulse(t, cue('hook:photographing') + 0.12, 0.35);
      const onGlass = 1 - 0.75 * g;
      ledMat.emissiveIntensity = 0.5 + 0.9 * fl + 1.2 * bigFlash;
      haloMat.opacity = Math.min(1, 0.78 + 0.22 * fl + 0.5 * bigFlash) * onGlass;
      halo.position.set(mx, 0.006, mz); halo.scale.setScalar(2.7 + 0.4 * bigFlash);
      spot.position.set(mx, 0.008, mz);
      spotMat.opacity = inside * (0.55 + 0.45 * fl) * onGlass;
      spotMat.color.copy(HOT).multiplyScalar(1.6 + 0.6 * bigFlash);
      const led0 = [mx + LED.x, LED.y - 0.04, mz + LED.z + 0.07];
      placeBar(beam, led0, [mx, 0.01, mz]);
      beamMat.opacity = inside * (set === 'A' ? 0.45 + 0.4 * fl : 0.25 + 0.25 * fl) * (1 + 0.6 * pulse(t, cue('part:red') + 0.1, 0.5));
      placeBar(upBeam, [mx, 0.012, mz], [mx, 0.075, mz]);
      upMat.opacity = inside * (set === 'A' ? window01(t, cue('part:camera') - 0.1, T.problem, 0.15, 0.1) * (0.35 + 0.65 * fl) : 0);
      eyeMat.emissiveIntensity = 0.2 + 0.9 * fl * (set === 'C' ? 0.5 : 1) + 0.6 * pulse(t, cue('part:camera') + 0.1, 0.4);
      dieMat.emissiveIntensity = 0.12 + 1.0 * window01(t, cue('compare:chip') - 0.05, T.payoff, 0.15, 0.1) * (0.7 + 0.3 * fl);
      { const u = clamp((t - cue('hook:photographing') - 0.05) / 0.6); const a = t > cue('hook:photographing') - 0.05 ? (1 - u) : 0;
        flashRing.position.set(mx, 0.02, mz); flashRing.scale.setScalar(0.15 + 0.85 * Math.pow(u, 0.6)); flashMat.opacity = a * 0.9; flashRing.visible = a > 0.01; }

      // the camera's field on the desk (photo set)
      { const a = set === 'B' ? window01(t, cue('problem:desk') - 0.1, T.payoff, 0.2, 0.05) : 0;
        const red = window01(t, cue('problem:nothing') - 0.05, T.specks + 0.1, 0.12, 0.2);
        placeSquare(field, mx, 0.012, mz, FIELD / 2); placeSquare(fieldCore, mx, 0.013, mz, FIELD / 2);
        fieldMat.color.copy(ACC).lerp(STOP, red).multiplyScalar(2.0 * (1 + 0.5 * pulse(t, cue('problem:plain') + 0.1, 0.4) + 0.5 * pulse(t, cue('problem:track') + 0.1, 0.4)));
        fieldMat.opacity = a; fieldCoreMat.opacity = a * red;
        field.forEach((b) => (b.visible = a > 0.01)); fieldCore.forEach((b) => (b.visible = a * red > 0.01)); }

      // the floating photo
      const pIn = set === 'B' ? ramp(t, cue('specks:under') - 0.05, cue('specks:camera') + 0.2, 'outCubic') : 0;
      const pc = [mx, PY, mz + PZ];
      { // the frustum from the patch up to the photo
        const cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        cs.forEach(([a, b], i) => {
          const lo = [mx + (a * FIELD) / 2, 0.012, mz + (b * FIELD) / 2], hi = [pc[0] + (a * PS) / 2, PY, pc[2] + (b * PS) / 2];
          placeBar(frust[i], lo, [lerp(lo[0], hi[0], pIn), lerp(lo[1], hi[1], pIn), lerp(lo[2], hi[2], pIn)]);
        });
        frustMat.opacity = 0.55 * pIn; frust.forEach((b) => (b.visible = pIn > 0.01));
        placeSquare(frame, pc[0], PY, pc[2], PS / 2);
        frameMat.opacity = pIn > 0.98 ? 1 : 0; frame.forEach((b) => (b.visible = frameMat.opacity > 0.01));
        frameMat.color.copy(col(C.cold)).multiplyScalar(2.0 * (1 + 0.6 * pulse(t, snapT + 0.05, 0.3)));
      }
      photoMesh.visible = pIn > 0.98;
      if (photoMesh.visible) {
        photo(mx, mz, livePhoto, near(mx, mz));
        const rows = NPX * ramp(t, cue('specks:camera') + 0.1, cue('specks:specks') + 0.05, 'linear');
        const flashB = 0.25 * pulse(t, snapT + 0.05, 0.25);
        for (let j = 0; j < NPX; j++) for (let i = 0; i < NPX; i++) {
          const k = j * NPX + i, on = (NPX - 1 - j) < rows ? 1 : 0;
          const v = Math.round(255 * clamp((livePhoto[k] * 0.95 + flashB) * on + (1 - on) * 0.08));
          liveData.set([v, v, Math.min(255, v + 6), 245], k * 4);
        }
        liveTex.needsUpdate = true;
        photoMesh.position.set(pc[0], pc[1], pc[2]);
      }
      // the previous photo (yellow), then the chip lines it up with the new one
      { const a = set === 'B' ? window01(t, snapT, T.payoff, 0.12, 0.05) : 0;
        const u = ramp(t, cue('compare:lines') - 0.05, cue('compare:photos') + 0.15, 'inOut');
        const ox = -K * D[0] * u, oz = -K * D[1] * u;
        oldMesh.position.set(pc[0] + ox, PY + 0.012, pc[2] + oz);
        clipPl[0].constant = -(pc[0] - PS / 2); clipPl[1].constant = pc[0] + PS / 2;
        clipPl[2].constant = -(pc[2] - PS / 2); clipPl[3].constant = pc[2] + PS / 2;
        const matched = ramp(t, cue('compare:photos') + 0.1, cue('compare:photos') + 0.3);
        oldMat.color.copy(ACC).lerp(GO, matched * (1 - ramp(t, cue('compare:measures'), cue('compare:far'), 'linear') * 0.6));
        oldMat.opacity = a * 0.95; oldMesh.visible = a > 0.01;
        const mA = set === 'B' ? window01(t, cue('compare:photos') + 0.1, cue('compare:far') + 0.1, 0.1, 0.3) : 0;
        placeSquare(matchFrame, pc[0], PY + 0.01, pc[2], PS / 2 + 0.04);
        matchMat.opacity = mA; matchFrame.forEach((b) => (b.visible = mA > 0.01));
        // "how far": the slide, as an arrow on the photo
        const aA = set === 'B' ? window01(t, cue('compare:how') - 0.1, T.payoff, 0.12, 0.05) : 0;
        const st = [pc[0] + 0.3, PY + 0.03, pc[2] - 0.12];
        slidArrow.setFromTo(st, [st[0] - K * D[0], st[1], st[2] - K * D[1]], ramp(t, cue('compare:how') - 0.1, cue('compare:far') + 0.2, 'outCubic'));
        slidMat.opacity = aA; slidArrow.visible = slidArrow.visible && aA > 0.01; }

      // set C: the cursor follows the mouse exactly; arrows show the same move on the desk and on the screen
      { const [cx, cy] = curAt(t);
        cursor.position.set(cx, cy, SCZ + 0.01);
        const aM = set === 'C' && t < T.twist ? window01(t, tP0 - 0.05, T.twist, 0.12, 0.05) : 0;
        const u = ramp(t, tP0, tP1, 'inOutSine');
        const off = 0.95;
        deskArrow.setFromTo([C0m[0] + off, 0.02, C0m[1]], [C1m[0] + off, 0.02, C1m[1]], u);
        deskArrowMat.opacity = aM * window01(t, tP0, T.twist, 0.1, 0.05); deskArrow.visible = deskArrow.visible && deskArrowMat.opacity > 0.01;
        curArrow.setFromTo([CUR0[0] + 0.2, CUR0[1] - 0.45, SCZ + 0.03], [CUR0[0] + 0.2 + (C1m[0] - C0m[0]), CUR0[1] - 0.45 - (C1m[1] - C0m[1]), SCZ + 0.03], u);
        curArrowMat.opacity = aM; curArrow.visible = curArrow.visible && aM > 0.01;
        // twist: no pattern under the camera; the cursor frozen
        const aS = set === 'C' ? window01(t, cue('twist:no') - 0.05, T.loop, 0.12, 0.05) : 0;
        stopRing.position.set(mx, 0.03, mz); stopCore.position.set(mx, 0.031, mz);
        stopMat.opacity = aS; stopCoreMat.opacity = aS; stopRing.visible = stopCore.visible = aS > 0.01;
        stopMat.color.copy(STOP).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, cue('twist:no') + 0.15, 0.4) + 0.5 * pulse(t, cue('twist:pattern') + 0.15, 0.4)));
        const aF = set === 'C' ? window01(t, cue('twist:freezes') - 0.05, T.loop, 0.12, 0.05) : 0;
        curStop.position.set(cx + 0.15, cy - 0.28, SCZ + 0.04); curStop.scale.setScalar(1.35); curStopCore.scale.setScalar(1.35); curStopCore.position.copy(curStop.position);
        curStopMat.opacity = aF; curStopCoreMat.opacity = aF; curStop.visible = curStopCore.visible = aF > 0.01;
        curStopMat.color.copy(STOP).multiplyScalar(2.2 * (1 + 0.5 * pulse(t, cue('twist:freezes') + 0.2, 0.4))); }
    }

    // ------------------------------------------------------------------ sound events (timed from the same numbers)
    const sounds = [];
    const S = (t, sfx, gain = 0, extra = {}) => sounds.push({ t: +Math.max(0, t).toFixed(3), sfx, gain, ...extra });
    const cutWhoosh = (t) => S(t - 0.16, 'whoosh', -11, { dur: 0.45 });
    S(0.0, 'shimmer', -8);
    S(cue('hook:mouse') + 0.05, 'tick', -15, { pitch: 1.1 });
    S(cue('hook:photographing') + 0.12, 'click', -6, { pitch: 1.35 });
    S(cue('part:red') + 0.05, 'pop', -13);
    S(cue('part:camera') - 0.1, 'pop', -12);
    { const a = cue('part:snapping'), b = cue('part:second') - 0.12; let n = 0; // stop before "second" so no tick masks it
      for (let k = Math.ceil(a * FR); k / FR < b; k++, n++) S(k / FR, 'tick', -15, { pitch: 1.0 + 0.06 * n }); }
    cutWhoosh(T.problem);
    S(cue('problem:plain') + 0.1, 'tick', -14, { pitch: 0.95 });
    S(cue('problem:track') + 0.25, 'buzz', -13);
    S(cue('specks:under') + 0.05, 'slide', -18, { dur: 0.45 });
    { const a = cue('specks:camera') + 0.1, b = cue('specks:specks') + 0.05;
      for (let i = 0; i < 5; i++) S(lerp(a, b, i / 4), 'tick', -16, { pitch: 1.0 + 0.08 * i }); }
    S(snapT, 'click', -7, { pitch: 1.3 });
    S(tS0, 'slide', -16, { dur: tS1 - tS0 });
    S(cue('compare:chip') - 0.1, 'pop', -12);
    S(cue('compare:lines') - 0.05, 'slide', -17, { dur: cue('compare:photos') + 0.2 - cue('compare:lines') });
    S(cue('compare:photos') + 0.3, 'clunk', -11);
    S(cue('compare:far') + 0.15, 'tick', -12, { pitch: 1.4 });
    cutWhoosh(T.payoff);
    S(tP0, 'slide', -15, { dur: tP1 - tP0 });
    S(cue('payoff.end') + 0.12, 'ding', -12, { pitch: 1.0 });
    S(cue('twist:glass') + 0.1, 'tick', -13, { pitch: 1.6 });
    S(cue('twist:no') + 0.15, 'buzz', -14);
    S(tW2, 'slide', -17, { dur: tW3 - tW2 });
    S(cue('twist:freezes') + 0.35, 'thunk', -10, { pitch: 0.8 });
    cutWhoosh(T.loop);
    S(T.end - 0.9, 'whoosh', -14, { dur: 0.9 });

    return { update, sounds };
  },
};
