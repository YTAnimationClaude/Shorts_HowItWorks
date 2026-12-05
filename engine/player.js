// Loads one episode and exposes window.__renderFrame(n) to tools/render.mjs.
//   /engine/player.html?ep=<episode-id>&layer=scene|captions|all&scale=1&quality=final|draft
import * as THREE from 'three';
import { BRAND } from './brand.js';
import { createStage } from './stage.js';
import { createOverlay } from './overlay.js';
import * as anim from './anim.js';
import * as parts from './parts.js';
import { mat, setOpacity, setColorMix, sectionPlanes, withClip } from './materials.js';
import * as cameraRig from './camera.js';

const q = new URLSearchParams(location.search);
const ep = q.get('ep');
const layer = q.get('layer') || 'scene';
const scale = parseFloat(q.get('scale') || '1');
const quality = q.get('quality') || (scale < 1 ? 'draft' : 'final');
const thumb = q.get('thumb') === '1';

const getJSON = async (url) => { const r = await fetch(url); return r.ok ? r.json() : null; };

try {
  const frameEl = document.getElementById('frame');
  frameEl.style.transform = `scale(${scale})`;

  await Promise.all([
    document.fonts.load("900 88px 'Montserrat'"), document.fonts.load("800 88px 'Montserrat'"),
    document.fonts.load("600 40px 'Inter'"), document.fonts.load("700 40px 'Inter'"),
  ]);

  const timings = await getJSON(`/episodes/${ep}/build/timings.json`);
  const captions = await getJSON(`/episodes/${ep}/build/captions.json`);
  const mod = (await import(`/episodes/${ep}/scene.js`)).default;

  const fps = BRAND.frame.fps;
  const duration = timings?.duration ?? mod.duration ?? 10;
  const frames = Math.round(duration * fps);

  const wantScene = layer !== 'captions';
  const wantCaptions = layer !== 'scene';

  let stage = null, update = () => {};
  const cameraForOverlay = wantScene ? null : new THREE.PerspectiveCamera();
  if (wantScene) stage = createStage({ scale, quality, mount: frameEl });
  const overlay = createOverlay({ mount: frameEl, camera: stage ? stage.camera : cameraForOverlay, showScene: wantScene, showCaptions: wantCaptions, thumb });
  if (wantCaptions) overlay.setCaptions(captions || []);

  if (wantScene) {
    // Cue lookup: time (seconds) at which a narration line / marked word starts. See docs/PIPELINE.md.
    const cues = timings?.cues ?? {};
    const cue = (id, offset = 0) => {
      if (!(id in cues)) throw new Error(`unknown cue "${id}" — known: ${Object.keys(cues).join(', ')}`);
      return cues[id] + offset;
    };
    const ctx = { THREE, BRAND, stage, scene: stage.scene, camera: stage.camera, overlay, anim, parts, mat, setOpacity, setColorMix, sectionPlanes, withClip, cameraRig, cue, cues, duration, fps, timings };
    const built = await mod.build(ctx);
    update = built.update;
    window.__sounds = built.sounds || [];
  }

  window.__info = { fps, frames, duration, layer, gl: stage ? (() => { const gl = stage.renderer.getContext(); const e = gl.getExtension('WEBGL_debug_renderer_info'); return e ? gl.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'unknown'; })() : 'none' };

  window.__renderFrame = (n) => {
    const t = n / fps;
    if (stage) {
      update(t, n);
      stage.camera.updateMatrixWorld();
      stage.scene.updateMatrixWorld();
    }
    overlay.update(t);
    if (stage) stage.render(n);
    return true;
  };
  window.__renderFrame(0);
  window.__ready = true;
} catch (e) {
  console.error(e);
  window.__error = String(e && e.stack ? e.stack : e);
}
