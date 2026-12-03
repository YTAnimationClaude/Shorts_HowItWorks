// 2D overlay drawn in the DOM above the WebGL canvas: hook card, part labels with leader lines,
// and (on the captions layer) the burned-in captions. Everything is positioned in a fixed
// 1080x1920 coordinate space and set explicitly every frame — no CSS transitions, no timers.
import * as THREE from 'three';
import { BRAND } from './brand.js';
import { clamp, ramp, window01, ease, lerp } from './anim.js';

const C = BRAND.color, S = BRAND.safe;
const el = (tag, style = {}, parent) => { const e = document.createElement(tag); Object.assign(e.style, style); if (parent) parent.appendChild(e); return e; };
const svgEl = (tag, attrs = {}, parent) => { const e = document.createElementNS('http://www.w3.org/2000/svg', tag); for (const k in attrs) e.setAttribute(k, attrs[k]); if (parent) parent.appendChild(e); return e; };

export function createOverlay({ mount, camera, showScene = true, showCaptions = false, thumb = false }) {
  // thumb = thumbnail mode: the hook card is always shown, labels are hidden.
  const W = BRAND.frame.width, H = BRAND.frame.height;
  const root = el('div', { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px', overflow: 'hidden', pointerEvents: 'none' }, mount);
  const svg = svgEl('svg', { width: W, height: H, viewBox: `0 0 ${W} ${H}` }, root);
  Object.assign(svg.style, { position: 'absolute', left: 0, top: 0 });
  const sceneLayer = el('div', { position: 'absolute', inset: 0, display: showScene ? 'block' : 'none' }, root);
  const captionLayer = el('div', { position: 'absolute', inset: 0, display: showCaptions ? 'block' : 'none' }, root);
  if (!showScene) svg.style.display = 'none';

  // Channel wordmark: small, constant, top centre — every episode, every frame.
  if (showScene) {
    const tag = el('div', {
      position: 'absolute', left: 0, top: '96px', width: W + 'px', textAlign: 'center', font: `700 30px ${BRAND.font.label}`,
      letterSpacing: '0.34em', color: 'rgba(255,255,255,0.7)', textShadow: '0 2px 10px rgba(0,0,0,0.6)',
    }, sceneLayer);
    tag.textContent = BRAND.name.toUpperCase();
  }

  const labels = [];
  const cards = [];
  const v = new THREE.Vector3();

  /** Project a world position (Vector3 | Object3D | [x,y,z] | function) to overlay pixels. */
  function project(anchor) {
    if (typeof anchor === 'function') anchor = anchor();
    if (anchor.isObject3D) anchor.getWorldPosition(v);
    else if (Array.isArray(anchor)) v.set(...anchor);
    else v.copy(anchor);
    v.project(camera);
    return [(v.x * 0.5 + 0.5) * W, (-v.y * 0.5 + 0.5) * H, v.z];
  }

  /**
   * Part label: a pill of text joined to a 3D anchor by a leader line.
   *   text    1–3 words, written in caps automatically
   *   anchor  Object3D | Vector3 | [x,y,z] | () => any of those  (follows the part as it moves)
   *   at      [x, y] pill centre in 1080x1920 px, or { dx, dy } offset from the projected anchor
   *   from,to seconds the label is visible
   *   color   leader/border colour (defaults to the accent)
   */
  function label({ text, anchor, at, from, to, color = C.accent, size = BRAND.label.size }) {
    const pill = el('div', {
      position: 'absolute', left: 0, top: 0, transformOrigin: '0 0', whiteSpace: 'nowrap',
      font: `600 ${size}px ${BRAND.font.label}`, letterSpacing: '0.04em', color: C.text,
      padding: '12px 24px 13px', borderRadius: '14px', background: C.panel, border: `3px solid ${color}`,
      boxShadow: '0 6px 24px rgba(0,0,0,0.45)',
    }, sceneLayer);
    pill.textContent = text.toUpperCase();
    const line = svgEl('line', { stroke: color, 'stroke-width': 4, 'stroke-linecap': 'round' }, svg);
    const dotHalo = svgEl('circle', { r: 15, fill: color, opacity: 0.28 }, svg);
    const dot = svgEl('circle', { r: 8, fill: color, stroke: '#0a0e16', 'stroke-width': 2 }, svg);
    const L = { pill, line, dot, dotHalo, anchor, at, from, to, w: 0, h: 0 };
    labels.push(L);
    return L;
  }

  /**
   * Text card (hook card, payoff card). Lines are arrays of [text, colorKey?] spans.
   *   card({ lines: [['MOVIES ', 'LIE'], ...], y, from, to, size })
   *   A span is a string or [string, 'accent'|'hot'|...].
   */
  function card({ lines, y = S.hookY, from = 0, to = 2.5, size = 96, instant = false }) {
    const box = el('div', {
      position: 'absolute', left: 0, top: 0, width: W + 'px', textAlign: 'center', transformOrigin: `${W / 2}px 0`,
      font: `900 ${size}px/1.06 ${BRAND.font.caption}`, color: C.text, textTransform: 'uppercase', letterSpacing: '-0.01em',
      WebkitTextStroke: `${Math.round(size * 0.13)}px #070a11`, paintOrder: 'stroke fill',
      textShadow: '0 8px 30px rgba(0,0,0,0.6)',
    }, sceneLayer);
    for (const ln of lines) {
      const row = el('div', {}, box);
      for (const span of Array.isArray(ln) ? ln : [ln]) {
        const [txt, key] = Array.isArray(span) ? span : [span, null];
        const s = el('span', { color: key ? C[key] || key : C.text }, row);
        s.textContent = txt;
      }
    }
    const K = { box, y, from, to, instant };
    cards.push(K);
    return K;
  }

  // ---------- captions ----------
  let caps = [];
  const capBox = el('div', {
    position: 'absolute', left: 0, top: 0, width: W + 'px', textAlign: 'center', transformOrigin: `${W / 2}px 0`,
    textTransform: 'uppercase', color: C.text, letterSpacing: '-0.005em',
    paintOrder: 'stroke fill', textShadow: '0 6px 22px rgba(0,0,0,0.65)',
  }, captionLayer);
  let capIndex = -2;
  let capSpans = [];

  function setCaptions(list) { caps = (list || []).map((c) => ({ ...c, size: 0 })); }

  function drawCaptions(t) {
    let idx = -1;
    for (let i = 0; i < caps.length; i++) if (t >= caps[i].start && t < caps[i].end) { idx = i; break; }
    if (idx !== capIndex) {
      capIndex = idx;
      capBox.textContent = '';
      capSpans = [];
      if (idx >= 0) {
        const c = caps[idx];
        const row = el('div', { display: 'inline-block', whiteSpace: 'nowrap' }, capBox);
        c.words.forEach((w) => {
          const s = el('span', { display: 'inline-block', margin: '0 0.19em', transformOrigin: '50% 60%' }, row);
          s.textContent = w.text;
          capSpans.push(s);
        });
        const setSize = (px) => {
          capBox.style.font = `900 ${px}px/1.1 ${BRAND.font.caption}`;
          capBox.style.webkitTextStroke = `${Math.round(px * BRAND.caption.stroke / BRAND.caption.size)}px #070a11`;
        };
        // Fit the card on one line inside the safe width (measured in the DOM, once per card),
        // leaving headroom for the word pop and the stroke.
        if (!c.size) {
          setSize(BRAND.caption.size);
          const max = S.captionMaxWidth / 1.06 - BRAND.caption.stroke;
          const w = row.offsetWidth;
          c.size = w > max ? Math.max(52, Math.floor(BRAND.caption.size * max / w)) : BRAND.caption.size;
        }
        setSize(c.size);
      }
    }
    if (idx < 0) { capBox.style.opacity = 0; return; }
    const c = caps[idx];
    const pop = lerp(0.82, 1, ramp(t, c.start, c.start + 0.1, ease.outBack));
    capBox.style.opacity = 1;
    capBox.style.transform = `translate(0px, ${S.captionY - c.size * 0.55}px) scale(${pop})`;
    c.words.forEach((w, i) => {
      const s = capSpans[i];
      const next = c.words[i + 1];
      const active = t >= w.start && (next ? t < next.start : true);
      const spoken = t >= w.start;
      const hi = w.emph ? C[w.emph] || C.accent : C.accent;
      s.style.color = active ? hi : C.text;
      s.style.opacity = spoken ? 1 : 0.62;
      // brief pop when the word is spoken, then back to size (a held scale would eat the word gaps)
      const k = 1 + 0.09 * Math.max(0, Math.sin(Math.PI * ramp(t, w.start, w.start + 0.17, 'linear')));
      s.style.transform = `scale(${k})`;
    });
  }

  // ---------- per-frame ----------
  function update(t) {
    if (showScene) {
      for (const K of cards) {
        const a = thumb ? (K === cards[0] ? 1 : 0) : K.instant ? (t <= K.to ? 1 - ramp(t, K.to - 0.25, K.to, 'inOut') : 0) : window01(t, K.from, K.to, 0.22, 0.25);
        K.box.style.opacity = a;
        K.box.style.display = a <= 0.001 ? 'none' : 'block';
        if (a > 0.001) {
          const h = K.box.offsetHeight;
          const inS = K.instant || thumb ? 1 : lerp(0.8, 1, ramp(t, K.from, K.from + 0.22, ease.outBack));
          const outY = thumb ? 0 : -40 * ramp(t, K.to - 0.25, K.to, 'inQuad');
          K.box.style.transform = `translate(0px, ${K.y - h / 2 + outY}px) scale(${inS})`;
        }
      }
      for (const L of labels) {
        const a = thumb ? 0 : window01(t, L.from, L.to, 0.3, 0.2);
        const vis = a > 0.001;
        L.pill.style.display = vis ? 'block' : 'none';
        for (const e of [L.line, L.dot, L.dotHalo]) e.style.display = vis ? 'block' : 'none';
        if (!vis) continue;
        if (!L.w) { L.w = L.pill.offsetWidth; L.h = L.pill.offsetHeight; }
        const [ax, ay] = project(L.anchor);
        const px = Array.isArray(L.at) ? L.at[0] : ax + L.at.dx;
        const py = Array.isArray(L.at) ? L.at[1] : ay + L.at.dy;
        const grow = ramp(t, L.from, L.from + 0.22, 'outCubic');           // leader line draws out from the part
        const pillIn = ramp(t, L.from + 0.12, L.from + 0.34, ease.outBack); // then the pill pops
        const fade = t > L.to - 0.2 ? a : 1;
        // leader ends on the pill's border, at the point nearest the anchor
        const dx = ax - px, dy = ay - py;
        const k = Math.min((L.w / 2) / Math.max(1e-3, Math.abs(dx)), (L.h / 2) / Math.max(1e-3, Math.abs(dy)));
        const ex = px + dx * Math.min(1, k), ey = py + dy * Math.min(1, k);
        L.line.setAttribute('x1', ax); L.line.setAttribute('y1', ay);
        L.line.setAttribute('x2', lerp(ax, ex, grow)); L.line.setAttribute('y2', lerp(ay, ey, grow));
        L.line.style.opacity = fade;
        L.dot.setAttribute('cx', ax); L.dot.setAttribute('cy', ay); L.dot.style.opacity = fade * clamp(grow * 3);
        L.dotHalo.setAttribute('cx', ax); L.dotHalo.setAttribute('cy', ay); L.dotHalo.style.opacity = 0.28 * fade * clamp(grow * 3);
        L.pill.style.opacity = fade * clamp(pillIn * 2);
        const sc = lerp(0.7, 1, pillIn);
        L.pill.style.transform = `translate(${px - (L.w / 2) * sc}px, ${py - (L.h / 2) * sc}px) scale(${sc})`;
      }
    }
    if (showCaptions) drawCaptions(t);
  }

  return { root, label, card, project, setCaptions, update };
}
