// Reusable mechanical parts built from code. Units are arbitrary "scene units"; keep the hero
// object roughly 4–6 units tall so the stage lighting, shadows and AO radius fit.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js';
import { mat } from './materials.js';

const shadow = (m, cast = true, receive = true) => { m.castShadow = cast; m.receiveShadow = receive; return m; };

/** Mesh with shadows on. */
export const mesh = (geometry, material, { cast = true, receive = true } = {}) => shadow(new THREE.Mesh(geometry, material), cast, receive);

export const box = (w, h, d, material, radius = 0.04) =>
  mesh(new RoundedBoxGeometry(w, h, d, 4, Math.min(radius, w / 2, h / 2, d / 2)), material);

export const cylinder = (r, h, material, { segments = 64, open = false, rTop = null } = {}) =>
  mesh(new THREE.CylinderGeometry(rTop ?? r, r, h, segments, 1, open), material);

export const sphere = (r, material, segments = 48) => mesh(new THREE.SphereGeometry(r, segments, Math.round(segments / 2)), material);

/** Cylinder with rounded (chamfered) ends — pins, rods, plungers. Axis = Y. */
export function pin(r, h, material, { chamfer = 0.2, segments = 48 } = {}) {
  const c = Math.min(chamfer * r, h / 2);
  const pts = [new THREE.Vector2(0, -h / 2), new THREE.Vector2(r - c, -h / 2), new THREE.Vector2(r, -h / 2 + c),
    new THREE.Vector2(r, h / 2 - c), new THREE.Vector2(r - c, h / 2), new THREE.Vector2(0, h / 2)];
  return mesh(new THREE.LatheGeometry(pts, segments), material);
}

/**
 * Solid of revolution with a wedge cut out so the inside is visible.
 * profile: [[radius, y], ...] closed outline of the wall cross-section (counter-clockwise, radius >= 0).
 * The cut faces get `cutMaterial` (the brand's cross-section colour).
 * phiStart/phiLength follow THREE.LatheGeometry (angle around Y, 0 = +Z... measured from +X toward +Z? see note).
 * Note: LatheGeometry places phi=0 on the +Z axis and rotates toward +X.
 */
export function latheCut(profile, material, cutMaterial, { phiStart = 0, phiLength = Math.PI * 1.5, segments = 96 } = {}) {
  const g = new THREE.Group();
  const pts = profile.map(([r, y]) => new THREE.Vector2(r, y));
  const closed = [...pts, pts[0]];
  const body = mesh(new THREE.LatheGeometry(closed, segments, phiStart, phiLength), material);
  body.material.side = THREE.DoubleSide;
  g.add(body);
  if (phiLength < Math.PI * 2 - 1e-4) {
    const shape = new THREE.Shape(pts);
    for (const phi of [phiStart, phiStart + phiLength]) {
      const cap = mesh(new THREE.ShapeGeometry(shape), cutMaterial);
      // ShapeGeometry lies in XY (x = radius, y = y). Rotate about Y so +X maps onto the lathe direction at phi.
      cap.rotation.y = phi - Math.PI / 2;
      g.add(cap);
    }
  }
  g.userData.body = body;
  return g;
}

/**
 * Extruded 2D outline — the workhorse for sectioned housings: draw the cross-section as a Shape
 * (with holes for cavities) and give it depth.
 * outline / holes: arrays of [x, y].
 */
export function extrude(outline, depth, material, { holes = [], bevel = 0.02, center = true } = {}) {
  const shape = new THREE.Shape(outline.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) shape.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 2, curveSegments: 24 });
  if (center) geo.translate(0, 0, -depth / 2);
  return mesh(geo, material);
}

/** Rounded-rectangle outline as points, for extrude(). */
export function roundRect(x0, y0, x1, y1, r = 0.05, seg = 6) {
  const pts = [];
  const corner = (cx, cy, a0) => { for (let i = 0; i <= seg; i++) { const a = a0 + (i / seg) * Math.PI / 2; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } };
  corner(x1 - r, y1 - r, 0); corner(x0 + r, y1 - r, Math.PI / 2); corner(x0 + r, y0 + r, Math.PI); corner(x1 - r, y0 + r, Math.PI * 1.5);
  return pts;
}

/** Circle outline as points (clockwise by default so it can be used as a hole). */
export function circlePts(cx, cy, r, seg = 40, clockwise = true) {
  const pts = [];
  for (let i = 0; i < seg; i++) { const a = (i / seg) * Math.PI * 2 * (clockwise ? -1 : 1); pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); }
  return pts;
}

/**
 * Coil spring along +Y, from y=0 to y=length. Call spring.setLength(L) every frame; the coil count stays
 * fixed, so it visibly compresses and stretches.
 */
export function spring({ radius = 0.2, wire = 0.035, turns = 6, length = 1, material = mat.steel(), segmentsPerTurn = 28 } = {}) {
  const m = mesh(new THREE.BufferGeometry(), material);
  class Helix extends THREE.Curve {
    constructor(L) { super(); this.L = L; }
    getPoint(u, target = new THREE.Vector3()) {
      const a = u * turns * Math.PI * 2;
      // flatten the first/last half turn so the ends sit flat like a ground spring
      const y = this.L * u;
      return target.set(Math.cos(a) * radius, y, Math.sin(a) * radius);
    }
  }
  let current = null;
  m.setLength = (L) => {
    L = Math.max(L, wire * 2 * turns * 0.55);
    if (current !== null && Math.abs(L - current) < 1e-5) return;
    current = L;
    m.geometry.dispose();
    m.geometry = new THREE.TubeGeometry(new Helix(L), Math.round(turns * segmentsPerTurn), wire, 10, false);
  };
  m.setLength(length);
  return m;
}

/** Spur gear outline (for extrude()). */
export function gearPts({ teeth = 12, rOuter = 1, rRoot = 0.8, toothFrac = 0.5, seg = 3 } = {}) {
  const pts = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = (i / teeth) * Math.PI * 2, da = (Math.PI * 2) / teeth;
    const f = toothFrac / 2;
    const add = (a, r) => pts.push([Math.cos(a) * r, Math.sin(a) * r]);
    add(a0, rRoot); add(a0 + da * (0.5 - f) * 0.6, rRoot); add(a0 + da * (0.5 - f * 0.7), rOuter); add(a0 + da * (0.5 + f * 0.7), rOuter); add(a0 + da * (1 - (0.5 - f) * 0.6), rRoot);
  }
  return pts;
}

/** Tube along a list of points (pipes, wires, hoses). */
export function tube(points, radius, material, { closed = false, tension = 0.5, segments = 120 } = {}) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), closed, 'catmullrom', tension);
  const m = mesh(new THREE.TubeGeometry(curve, segments, radius, 20, closed), material);
  m.userData.curve = curve;
  return m;
}

/**
 * Flow particles: `count` small glowing beads travelling along a curve. Position is a pure function of t.
 * flow.update(t, { speed, amount }) — amount 0..1 fades the stream in from the start of the path.
 */
export function flow(curve, { count = 24, size = 0.05, color = '#2ea8ff', intensity = 2.4 } = {}) {
  const geo = new THREE.SphereGeometry(size, 12, 8);
  const inst = new THREE.InstancedMesh(geo, mat.emissive(color, intensity), count);
  inst.frustumCulled = false;
  const d = new THREE.Object3D(), p = new THREE.Vector3();
  inst.update = (t, { speed = 0.5, amount = 1, phase = 0 } = {}) => {
    for (let i = 0; i < count; i++) {
      const u = (((i / count + t * speed + phase) % 1) + 1) % 1;
      curve.getPointAt(u, p);
      d.position.copy(p);
      const edge = Math.min(u / 0.08, (1 - u) / 0.08, 1);
      d.scale.setScalar(u <= amount ? Math.max(0.0001, edge) : 0.0001);
      d.updateMatrix();
      inst.setMatrixAt(i, d.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
    inst.visible = amount > 0.001;
  };
  return inst;
}

/**
 * 3D arrow (shaft + head) pointing along +Y from the origin, length 1. Scale .y to grow it.
 * Use mat.emissive() so it reads as an annotation, not as a physical part.
 */
export function arrow(material, { shaft = 0.035, head = 0.11, headLength = 0.24 } = {}) {
  const g = new THREE.Group();
  const s = new THREE.Mesh(new THREE.CylinderGeometry(shaft, shaft, 1 - headLength, 16), material);
  s.position.y = (1 - headLength) / 2;
  const h = new THREE.Mesh(new THREE.ConeGeometry(head, headLength, 24), material);
  h.position.y = 1 - headLength / 2;
  g.add(s, h);
  /** Place the arrow from point a to point b (arrays or Vector3), optionally drawn only `u` (0..1) of the way. */
  g.setFromTo = (a, b, u = 1) => {
    const A = new THREE.Vector3(...(a.toArray ? a.toArray() : a)), B = new THREE.Vector3(...(b.toArray ? b.toArray() : b));
    const dir = B.clone().sub(A); const len = dir.length() * u;
    g.position.copy(A);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    const L = Math.max(len, 1e-4);
    s.scale.y = Math.max(1e-4, (L - headLength) / (1 - headLength)); s.position.y = Math.max(0, (L - headLength) / 2);
    h.position.y = Math.max(headLength / 2, L - headLength / 2);
    g.visible = u > 0.01;
  };
  return g;
}

/** Group helper. */
export const group = (...children) => { const g = new THREE.Group(); children.filter(Boolean).forEach((c) => g.add(c)); return g; };

// ---------------------------------------------------------------------------------- section helpers
// The building blocks of the channel's signature "section + glass" look (see docs/STYLE_GUIDE.md and
// the SIDE SET / FRONT SET blocks of episodes/001-pin-tumbler-lock/scene.js).

/**
 * Flat cut face made of rectangles [[x0, y0, x1, y1], ...] in the XY plane at depth z.
 * Use with mat.cut(colour): it closes a housing that was sliced with a clipping plane.
 */
export function cutFace(rects, material, z = 0) {
  const shapes = rects.map(([x0, y0, x1, y1]) => new THREE.Shape([new THREE.Vector2(x0, y0), new THREE.Vector2(x1, y0), new THREE.Vector2(x1, y1), new THREE.Vector2(x0, y1)]));
  const m = mesh(new THREE.ShapeGeometry(shapes), material, { cast: false });
  m.position.z = z;
  return m;
}

/** Cylinder whose axis runs along X from x0 to x1 (lock bodies, shafts, pipes). `open` leaves the ends off. */
export function axisCylinder(r, x0, x1, material, { open = false, seg = 96 } = {}) {
  const m = mesh(new THREE.CylinderGeometry(r, r, x1 - x0, seg, 1, open), material);
  m.rotation.z = Math.PI / 2; m.position.x = (x0 + x1) / 2;
  return m;
}

/**
 * ExtrudeGeometry is faceted along curves. This smooths it but keeps the hard edge where the caps meet
 * the sides, and keeps the material groups (0 = caps, 1 = sides), so [mat.cut(c), mat.metal(c)] still works.
 */
export function smoothExtrusion(geometry, creaseAngle = Math.PI / 5) {
  const groups = geometry.groups.map((x) => ({ ...x }));
  const out = toCreasedNormals(geometry, creaseAngle);
  out.clearGroups();
  groups.forEach((x) => out.addGroup(x.start, x.count, x.materialIndex));
  return out;
}
