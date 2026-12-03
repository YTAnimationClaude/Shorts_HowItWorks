// Single source of truth for the channel's look. docs/STYLE_GUIDE.md explains every value.
// pipeline/qa.py repeats the caption safe zone (SAFE) — keep the two in step.
export const BRAND = {
  name: 'Glass Gearbox',
  frame: { width: 1080, height: 1920, fps: 30 },

  color: {
    // Stage
    bgTop: '#070a11',
    bgMid: '#111827',
    bgBottom: '#0a0e16',
    // Signal colours — each has ONE meaning, in every episode.
    accent: '#ffc53d',   // "look here": the active part, active caption word, hook card
    hot: '#ff8a1f',      // heat, fire, pressure, force (orange — kept well apart from stop-red)
    cold: '#2ea8ff',     // water, cold, flow of liquid
    air: '#5eead4',      // air, gas, vacuum
    go: '#39d98a',       // correct / open / released state
    stop: '#ff4d5e',     // blocked / locked / wrong state
    ghost: '#9fc6ff',    // x-ray shells
    // Neutral materials
    steel: '#c9ced6',
    darkSteel: '#4a505c',
    brass: '#d7a23f',
    copper: '#c8744a',
    cut: '#e9dcc3',      // exposed cut faces (cross-sections) — warm paper tone
    plastic: '#e8eaee',
    rubber: '#1d2028',
    // Text
    text: '#ffffff',
    textDim: '#b9c2d3',
    panel: 'rgba(8,11,18,0.82)',
  },

  font: {
    caption: "'Montserrat', sans-serif",  // weight 900
    label: "'Inter', sans-serif",         // weight 600
  },

  // Safe zones (px, 1080x1920). The Shorts UI covers the bottom and right edge.
  safe: {
    top: 200,          // nothing important above this (status bar, search/camera icons)
    bottom: 1440,      // nothing important below this (title, channel, description, progress bar)
    left: 60,
    right: 930,        // like/comment/share column lives right of this, lower half
    subjectTop: 350, subjectBottom: 1210,   // where the mechanism should sit
    captionY: 1335,    // caption block centre
    captionMaxWidth: 780,
    hookY: 262,        // hook card centre (first seconds only)
  },

  caption: { size: 88, stroke: 12, maxWordsPerCard: 3, maxCharsPerCard: 18 },
  label: { size: 46 },
};
