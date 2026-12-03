// The channel's fixed "studio": renderer, lighting, background, floor and post-processing.
// Every episode is shot on this same stage — that is what makes the videos look like one channel.
// Do not restyle per episode; change the look here (and in docs/STYLE_GUIDE.md) or not at all.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { BRAND } from './brand.js';

/** Soft-box studio used only as the reflection / ambient environment (never visible directly). */
function buildStudioEnvironment(renderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x05070b);
  const panel = (w, h, color, intensity, pos, look = [0, 0, 0]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  panel(9, 9, 0xfff4e6, 5.5, [6, 9, 7]);      // key soft-box, warm, upper right front
  panel(12, 5, 0xdfeaff, 2.4, [-10, 3, 5]);    // fill, cool, left
  panel(4, 12, 0x9fc6ff, 5.0, [-7, 5, -9]);    // rim strip, cool, back left
  panel(4, 12, 0xffd9b0, 3.2, [9, 4, -8]);     // rim strip, warm, back right
  panel(16, 16, 0x8c9bb8, 0.7, [0, 14, 0]);    // ceiling bounce
  panel(26, 18, 0xe6ecf7, 1.25, [0, 3, 16]);   // big frontal fill so flat metal facing the camera never goes black
  panel(30, 30, 0x1a2130, 0.9, [0, -8, 0]);    // floor bounce (brand navy)
  const pmrem = new THREE.PMREMGenerator(renderer);
  const tex = pmrem.fromScene(env, 0.035).texture;
  pmrem.dispose();
  return tex;
}

/** Screen-space background: brand gradient with a soft pool of light behind the subject. */
function buildBackground(W, H) {
  const c = document.createElement('canvas');
  c.width = 270; c.height = 480;
  const g = c.getContext('2d');
  const lin = g.createLinearGradient(0, 0, 0, c.height);
  lin.addColorStop(0, BRAND.color.bgTop);
  lin.addColorStop(0.55, BRAND.color.bgMid);
  lin.addColorStop(1, BRAND.color.bgBottom);
  g.fillStyle = lin; g.fillRect(0, 0, c.width, c.height);
  const rad = g.createRadialGradient(c.width * 0.5, c.height * 0.40, 0, c.width * 0.5, c.height * 0.40, c.height * 0.52);
  rad.addColorStop(0, 'rgba(92,124,186,0.42)');
  rad.addColorStop(0.5, 'rgba(60,84,136,0.16)');
  rad.addColorStop(1, 'rgba(40,60,110,0)');
  g.fillStyle = rad; g.fillRect(0, 0, c.width, c.height);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

const FinishShader = {
  // Vignette + a very light dither so the dark gradient does not band after H.264.
  uniforms: { tDiffuse: { value: null }, uVignette: { value: 0.42 }, uSeed: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uVignette; uniform float uSeed; varying vec2 vUv;
    float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
    void main(){
      vec4 c = texture2D(tDiffuse, vUv);
      vec2 d = (vUv - 0.5) * vec2(0.82, 1.0);
      float v = smoothstep(0.38, 0.92, length(d) * 1.25);
      c.rgb *= 1.0 - uVignette * v;
      c.rgb += (hash(gl_FragCoord.xy + uSeed) - 0.5) * (1.5/255.0);
      gl_FragColor = c;
    }`,
};

export function createStage({ scale = 1, quality = 'final', mount }) {
  const W = BRAND.frame.width, H = BRAND.frame.height;
  const w = Math.round(W * scale), h = Math.round(H * scale);

  const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(w, h, false);
  renderer.domElement.style.width = W + 'px';
  renderer.domElement.style.height = H + 'px';
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.localClippingEnabled = true;
  mount.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = buildBackground(W, H);
  scene.environment = buildStudioEnvironment(renderer);
  scene.environmentIntensity = 0.85;

  const camera = new THREE.PerspectiveCamera(28, W / H, 0.05, 200);
  camera.position.set(0, 1.5, 12);

  // Key light: the only shadow caster. Episodes may re-aim it with stage.aimKey().
  const key = new THREE.DirectionalLight(0xfff1e0, 2.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 5;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x9fc6ff, 1.6);
  rim.position.set(-6, 5, -8);
  scene.add(rim);
  const fill = new THREE.HemisphereLight(0xcfe0ff, 0x1a2130, 0.35);
  scene.add(fill);

  function aimKey(center = [0, 0, 0], radius = 4, dir = [4.5, 7.5, 6]) {
    const c = new THREE.Vector3(...center);
    key.target.position.copy(c);
    key.position.copy(c).add(new THREE.Vector3(...dir).normalize().multiplyScalar(radius * 4));
    const s = key.shadow.camera;
    s.left = -radius; s.right = radius; s.top = radius; s.bottom = -radius;
    s.near = 0.1; s.far = radius * 8;
    s.updateProjectionMatrix();
  }
  aimKey();

  // Floor: invisible except for the soft shadow and a faint pool of light.
  const floor = new THREE.Group();
  const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.ShadowMaterial({ opacity: 0.42, color: 0x04060a }));
  shadowCatcher.rotation.x = -Math.PI / 2;
  shadowCatcher.receiveShadow = true;
  floor.add(shadowCatcher);
  scene.add(floor);

  // Post-processing.
  const target = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(1);
  composer.setSize(w, h);
  composer.addPass(new RenderPass(scene, camera));
  let gtao = null;
  if (quality === 'final') {
    gtao = new GTAOPass(scene, camera, w, h);
    gtao.blendIntensity = 0.9;
    gtao.updateGtaoMaterial({ radius: 0.45, distanceExponent: 1.4, thickness: 1.0, scale: 1.15, samples: 12 });
    gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 12 });
    composer.addPass(gtao);
  }
  const bloom = new UnrealBloomPass(new THREE.Vector2(w, h), 0.3, 0.5, 1.35);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const finish = new ShaderPass(FinishShader);
  composer.addPass(finish);

  function render(frame = 0) {
    finish.uniforms.uSeed.value = (frame * 17.13) % 97.0;
    composer.render();
    renderer.getContext().finish();
  }

  return { THREE, W, H, scale, renderer, scene, camera, key, rim, fill, floor, shadowCatcher, composer, bloom, gtao, finish, aimKey, render };
}
