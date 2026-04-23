/**
 * pianoRenderer.js
 *
 * Responsibilities:
 *   1. Build piano DOM (white keys + black keys)
 *   2. Draw hand landmark skeleton on the canvas each frame
 *   3. Update key visual states (hover / pressed / default)
 */

import { HAND_CONNECTIONS, FINGERTIP_INDICES } from './handTracker.js';

// C3 → C5 white notes (15 total)
export const WHITE_NOTES = [
  'C3','D3','E3','F3','G3','A3','B3',
  'C4','D4','E4','F4','G4','A4','B4',
  'C5',
];

// Black keys: { after: whiteKeyIndex, note }
// Pattern per octave starting C: C# D# _ F# G# A#
export const BLACK_SPECS = [
  { after: 0,  note: 'C#3' }, { after: 1, note: 'D#3' },
  { after: 3,  note: 'F#3' }, { after: 4, note: 'G#3' }, { after: 5, note: 'A#3' },
  { after: 7,  note: 'C#4' }, { after: 8, note: 'D#4' },
  { after: 10, note: 'F#4' }, { after: 11, note: 'G#4' }, { after: 12, note: 'A#4' },
];

const TOTAL_COLS = 15;
const KEY_GAP    = 8; // px — must match CSS gap value

/**
 * Build piano keys into the provided DOM containers and return a renderer API.
 */
export function buildPiano(keysEl, bkeysEl) {
  const keyEls = new Map(); // note string → DOM element

  // ── White keys ────────────────────────────────────────────
  WHITE_NOTES.forEach((note, i) => {
    const el = document.createElement('div');
    el.className = 'wkey';
    el.dataset.note = note;
    el.dataset.index = String(i);
    el.innerHTML = `<span class="label">${note}</span>`;
    keysEl.appendChild(el);
    keyEls.set(note, el);
  });

  // ── Black keys ────────────────────────────────────────────
  // Width formula mirrors CSS: (100% - (N-1)*gap) / N
  const bw = `calc((100% - ${(TOTAL_COLS - 1) * KEY_GAP}px) / ${TOTAL_COLS})`;

  BLACK_SPECS.forEach(({ after, note }) => {
    const el = document.createElement('div');
    el.className = 'bkey';
    el.dataset.note = note;
    // Center black key over the boundary between white[after] and white[after+1]
    el.style.left = [
      `calc(`,
      `  (${after} + 1) * (${bw})`,
      ` + ${after} * ${KEY_GAP}px`,
      ` + ${KEY_GAP / 2}px`,
      ` - ((${bw}) * 0.62) / 2`,
      `)`,
    ].join('');
    el.innerHTML = `<span class="label">${note.replace('#', '♯')}</span>`;
    bkeysEl.appendChild(el);
    keyEls.set(note, el);
  });

  // ── Public API ─────────────────────────────────────────────

  /**
   * Returns a Map<note, DOMRect> for all keys.
   * Called each frame for hit-testing (cheap — rect reads are cached by the browser).
   */
  function getKeyRects() {
    const rects = new Map();
    for (const [note, el] of keyEls) {
      rects.set(note, el.getBoundingClientRect());
    }
    return rects;
  }

  /** Set visual state on a key: 'hover' | 'pressed' | 'default' */
  function setKeyState(note, state) {
    const el = keyEls.get(note);
    if (!el) return;
    el.classList.remove('hover', 'pressed');
    if (state === 'hover')   el.classList.add('hover');
    if (state === 'pressed') el.classList.add('pressed');
  }

  /** Remove hover/pressed state from every key. */
  function clearAllStates() {
    for (const el of keyEls.values()) {
      el.classList.remove('hover', 'pressed');
    }
  }

  /**
   * Draw hand skeleton + fingertip cursors on the landmark canvas.
   *
   * Landmarks are normalized [0,1]. We mirror X to match the CSS-mirrored video:
   *   screenX = (1 - lm.x) * canvasWidth
   *   screenY =       lm.y  * canvasHeight
   *
   * @param {CanvasRenderingContext2D} ctx
   * @param {Array} landmarks  — 21 landmarks from MediaPipe
   * @param {number} W — canvas logical width
   * @param {number} H — canvas logical height
   */
  function drawLandmarks(ctx, landmarks, W, H) {
    const px = (lm) => (1 - lm.x) * W;
    const py = (lm) => lm.y * H;

    // ── Bones ─────────────────────────────────────────────
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 1;
    ctx.lineCap = 'round';

    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(px(landmarks[a]), py(landmarks[a]));
      ctx.lineTo(px(landmarks[b]), py(landmarks[b]));
      ctx.stroke();
    }

    // ── Joints ─────────────────────────────────────────────
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    for (const lm of landmarks) {
      ctx.beginPath();
      ctx.arc(px(lm), py(lm), 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // ── Fingertip cursors with pulse rings ────────────────
    const t = performance.now();

    for (const idx of FINGERTIP_INDICES) {
      const lm = landmarks[idx];
      const x = px(lm), y = py(lm);

      // Pulse rings (two, offset by half period)
      ctx.save();
      for (const offset of [0, 1100]) {
        const phase = ((t + offset) % 2200) / 2200;
        if (phase < 0.7) {
          const scale   = 1 + (phase / 0.7) * 3;
          const opacity = 0.65 * (1 - phase / 0.7);
          ctx.strokeStyle = `rgba(255,255,255,${opacity.toFixed(3)})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.arc(x, y, 4 * scale, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();

      // White dot
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(255,255,255,0.75)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  return { getKeyRects, setKeyState, clearAllStates, drawLandmarks };
}
