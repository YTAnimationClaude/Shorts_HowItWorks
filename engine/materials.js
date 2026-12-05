// The channel's material library. Episodes pick from here instead of inventing materials,
// so metal always looks like the same metal and "the active part" always glows the same way.
import * as THREE from 'three';
import { BRAND } from './brand.js';

const C = BRAND.color;
const col = (c) => new THREE.Color(c);

// Bloom is reserved for annotations (glowing lines, arrows, flow). Physical surfaces are clamped just
// below the bloom threshold so a reflection of a studio light can never flare over the mechanism.
const SURFACE_MAX = 1.2;
function noFlare(material) {
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace('#include <opaque_fragment>', `#include <opaque_fragment>\n  gl_FragColor.rgb = min(gl_FragColor.rgb, vec3(${SURFACE_MAX.toFixed(2)}));`);
  };
  material.customProgramCacheKey = () => 'noflare';
  return material;
}

export const mat = {
  /** Polished/brushed metal. */
  metal: (color = C.steel, roughness = 0.32, extra = {}) =>
    noFlare(new THREE.MeshStandardMaterial({ color: col(color), metalness: 1, roughness, envMapIntensity: 1.1, ...extra })),
  steel: (extra) => mat.metal(C.steel, 0.28, extra),
  darkSteel: (extra) => mat.metal(C.darkSteel, 0.42, extra),
  brass: (extra) => mat.metal(C.brass, 0.3, extra),
  copper: (extra) => mat.metal(C.copper, 0.3, extra),

  /** Satin plastic / painted part. This is the default for colour-coded parts. */
  plastic: (color = C.plastic, roughness = 0.45, extra = {}) =>
    noFlare(new THREE.MeshPhysicalMaterial({ color: col(color), metalness: 0, roughness, clearcoat: 0.35, clearcoatRoughness: 0.35, ...extra })),
  rubber: (color = C.rubber) => new THREE.MeshStandardMaterial({ color: col(color), metalness: 0, roughness: 0.85 }),

  /** Exposed cut face of a sectioned part: flat, warm, slightly lighter than the part. */
  cut: (color = C.cut) => noFlare(new THREE.MeshStandardMaterial({ color: col(color), metalness: 0, roughness: 0.8, side: THREE.DoubleSide })),

  /** Colour-coded part that also glows a little (the "look here" part). `glow` can be animated 0..1. */
  signal: (color = C.accent, glow = 0.25) =>
    noFlare(new THREE.MeshPhysicalMaterial({ color: col(color), metalness: 0, roughness: 0.45, clearcoat: 0.15, clearcoatRoughness: 0.5, emissive: col(color), emissiveIntensity: glow })),

  /** Pure emissive (arrows, flow particles, heat). Picked up by bloom. */
  emissive: (color = C.accent, intensity = 2.2) =>
    new THREE.MeshBasicMaterial({ color: col(color).multiplyScalar(intensity), toneMapped: false }),

  /**
   * Annotation glow: shear lines, status rings, arrows. Unlit, drawn on top of everything, blooms.
   * Set material.color to brand colour x 1.1–2.4 and animate material.opacity.
   */
  glow: () => new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, toneMapped: false, depthTest: false }),

  /** Glass / clear plastic (cheap: no transmission pass). */
  glass: (color = '#cfe6ff', opacity = 0.22) =>
    new THREE.MeshPhysicalMaterial({ color: col(color), metalness: 0, roughness: 0.05, transparent: true, opacity, depthWrite: false, envMapIntensity: 1.6, side: THREE.DoubleSide, clearcoat: 1 }),

  /** Liquid body (water etc.). */
  liquid: (color = C.cold, opacity = 0.78) =>
    new THREE.MeshPhysicalMaterial({ color: col(color), metalness: 0, roughness: 0.12, transparent: true, opacity, envMapIntensity: 1.2, emissive: col(color), emissiveIntensity: 0.12 }),

  /**
   * X-ray shell: the outside of an object drawn as a faint rim-lit ghost so the inside stays visible.
   * `opacity` is the face-on opacity, `rim` the extra opacity at grazing angles. Both can be animated
   * through material.uniforms.uOpacity / uRim.
   */
  ghost: (color = C.ghost, opacity = 0.07, rim = 0.55) => {
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide,
      uniforms: { uColor: { value: col(color) }, uOpacity: { value: opacity }, uRim: { value: rim }, uPower: { value: 2.2 } },
      vertexShader: `
        varying vec3 vN; varying vec3 vV;
        #include <clipping_planes_pars_vertex>
        void main(){
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz);
          #include <begin_vertex>
          #include <project_vertex>
          #include <clipping_planes_vertex>
        }`,
      fragmentShader: `
        uniform vec3 uColor; uniform float uOpacity; uniform float uRim; uniform float uPower;
        varying vec3 vN; varying vec3 vV;
        #include <clipping_planes_pars_fragment>
        void main(){
          #include <clipping_planes_fragment>
          // clamp: the dot product can exceed 1 by rounding, and pow() of a negative number is NaN — one NaN
          // pixel is enough for the bloom pass to wash the whole frame white.
          float f = pow(clamp(1.0 - abs(dot(normalize(vN), normalize(vV))), 0.0, 1.0), uPower);
          float a = clamp(uOpacity + uRim * f, 0.0, 1.0);
          // stay below the bloom threshold: glass must never flare, however many layers overlap
          gl_FragColor = vec4(uColor * (0.7 + 0.45 * f), a);
        }`,
    });
    m.clipping = true;
    m.toneMapped = false;
    return m;
  },
};

/** Fade any standard material in/out (0..1). Keeps depthWrite on when fully opaque. */
export function setOpacity(material, o) {
  material.transparent = o < 0.999;
  material.opacity = o;
  material.depthWrite = o > 0.5;
  material.visible = o > 0.003;
}

/** Tint a material between two colours (u 0..1) — e.g. stop-red to go-green. */
export function setColorMix(material, a, b, u) {
  material.color.copy(col(a)).lerp(col(b), u);
  if (material.emissive && material.emissiveIntensity > 0) material.emissive.copy(material.color);
}

/**
 * Clipping planes for a lengthwise section through the origin, facing the camera (+Z):
 * `back` keeps z < 0 (the solid half), `front` keeps z > 0 (the half drawn as glass).
 * Planes are in world space — never move or rotate a group that uses them.
 */
export const sectionPlanes = () => ({
  back: [new THREE.Plane(new THREE.Vector3(0, 0, -1), 0)],
  front: [new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)],
});

/** Attach clipping planes to a material (and to its shadow). Returns the material. */
export function withClip(material, planes) {
  material.clippingPlanes = planes;
  material.clipShadows = true;
  return material;
}
