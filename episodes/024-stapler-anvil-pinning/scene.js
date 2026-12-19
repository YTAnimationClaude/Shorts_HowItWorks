// Episode template. Create a copy with `python -m pipeline.new <slug> "<topic>"`, then read
// docs/RUNBOOK.md and docs/PIPELINE.md § "Write the scene".
// episodes/001-pin-tumbler-lock/scene.js is the full, owner-approved reference: copy its structure
// (dimensions -> timeline from cues -> materials -> sets -> overlay -> camera -> update(t) -> sounds).
// Engine helpers it uses, all available here too:
//   ctx.sectionPlanes(), ctx.withClip()      slice a housing: solid back half + glass front half
//   P.cutFace(), P.axisCylinder(), P.smoothExtrusion(), P.spring(), P.extrude(), P.flow(), P.arrow()
//   mat.metal/brass/cut/signal/ghost/glow    brand materials (never invent a material in a scene)
//   whipOut(), whipIn(), shake(), assertShotOrder() from /engine/camera.js
import * as THREE from 'three';
import { applyShot, shotAt, whipOut, whipIn, shake, assertShotOrder } from '/engine/camera.js';

export default {
  build(ctx) {
    const { stage, scene, camera, overlay, anim, parts: P, mat, cue, BRAND, duration } = ctx;
    const { ramp, tween, pulse, window01, ease } = anim;
    const C = BRAND.color;

    // ---- 1. named times, all derived from narration cues -------------------------------------------
    const T = { part: cue('part'), problem: cue('problem'), how: cue('how'), payoff: cue('payoff'), twist: cue('twist'), loop: cue('loop'), end: duration };

    // ---- 2. build the object once -------------------------------------------------------------------
    const body = P.box(2, 2.6, 1.2, mat.darkSteel(), 0.08);
    const shell = P.box(2.02, 2.62, 1.22, mat.ghost(), 0.08);            // the glass front
    const active = P.sphere(0.35, mat.signal(C.cold));
    scene.add(body, shell, active);
    stage.floor.position.y = -1.9;
    stage.aimKey([0, 0, 0], 3.2);

    // ---- 3. text ------------------------------------------------------------------------------------
    overlay.card({ lines: [['THREE TO ', ['FIVE', 'accent']], ['WORD HOOK']], from: 0, to: 2.5, size: 104, instant: true });
    overlay.label({ text: 'Part name', color: C.cold, anchor: active, at: [240, 1090], from: T.part + 0.3, to: T.problem - 0.1 });

    // ---- 4. camera: start and end on the same shot so the video loops -------------------------------
    const OPEN = { center: [0, 0, 0], width: 4.6, az: -24, el: 12 };
    const shots = [
      [0, OPEN],
      [1.4, { center: [0, 0, 0], width: 3.8, az: -8, el: 9 }, 'outCubic'],
      [T.loop, { center: [0, 0, 0], width: 3.6, az: 4, el: 8 }, 'linear'],
      [T.end, OPEN, 'inOut'],
    ];
    assertShotOrder(shots);

    // ---- 5. every frame is a pure function of t ------------------------------------------------------
    function update(t) {
      const drift = 0.6 * Math.min(ramp(t, 0, 1.2, 'linear'), 1 - ramp(t, T.end - 1.2, T.end, 'linear'));
      applyShot(camera, shotAt(t, shots, { drift }));
      // the glass move: nearly solid at frame 0, glass by 0.6 s, solid again for the loop
      const solid = t < 2 ? 1 - ramp(t, 0, 0.6) : ramp(t, T.loop + 0.4, T.end);
      body.material.transparent = true; body.material.opacity = 0.25 + 0.7 * solid;
      active.position.y = 0.6 * Math.sin(t * 2);
      active.material.emissiveIntensity = 0.2 + pulse(t, T.payoff + 0.2, 0.4);
    }

    // ---- 6. sounds, timed from the same numbers ------------------------------------------------------
    const sounds = [
      { t: 0, sfx: 'shimmer', gain: -8 },
      { t: T.part + 0.3, sfx: 'pop', gain: -11 },
      { t: T.payoff + 0.2, sfx: 'ding', gain: -7 },
    ];
    return { update, sounds };
  },
};
