/**
 * pressDetector.js — Finger-to-key press detection
 *
 * Algorithm (per finger per frame):
 *   1. Map fingertip landmark to screen coordinates (mirrored).
 *   2. Find which key the fingertip occupies (black keys take priority).
 *   3. Track hover state (finger in key bounding box).
 *   4. If downward Y-velocity > PRESS_THRESHOLD and debounce elapsed → NoteOn.
 *   5. When finger leaves key zone → NoteOff (if note was attacked).
 *
 * Returns { keyStates: Map<note, 'hover'|'pressed'>, noteEvents: Array }
 * each call to process().
 */

import { FINGERTIP_INDICES } from './handTracker.js';

export class PressDetector {
  #fingerStates = new Map(); // id → { currentKey, wasAttacked, lastTriggerTime, prevY }

  /**
   * @param {Array[]}  multiHandLandmarks  — from MediaPipe results
   * @param {Map}      keyRects            — Map<note, DOMRect>
   * @param {number}   canvasW
   * @param {number}   canvasH
   * @param {object}   settings            — { pressThreshold, debounceMs }
   * @returns {{ keyStates: Map, noteEvents: Array }}
   */
  process(multiHandLandmarks, keyRects, canvasW, canvasH, settings) {
    const { pressThreshold, debounceMs } = settings;
    const now = performance.now();

    /** Aggregate key display states: highest priority wins */
    const keyStates = new Map(); // note → 'hover' | 'pressed'
    const noteEvents = [];        // { type: 'attack'|'release', note }
    const activeIds = new Set();

    for (let h = 0; h < multiHandLandmarks.length; h++) {
      const landmarks = multiHandLandmarks[h];

      for (let fi = 0; fi < FINGERTIP_INDICES.length; fi++) {
        const idx = FINGERTIP_INDICES[fi];
        const lm  = landmarks[idx];
        const id  = `${h}_${fi}`;
        activeIds.add(id);

        // Mirror X to match CSS scaleX(-1) on the video
        const screenX = (1 - lm.x) * canvasW;
        const screenY =      lm.y  * canvasH;

        let fs = this.#fingerStates.get(id);
        if (!fs) {
          fs = { currentKey: null, wasAttacked: false, lastTriggerTime: 0, prevY: screenY };
          this.#fingerStates.set(id, fs);
        }

        // ── Hit-test: black keys take priority over white keys ──
        const foundKey = this.#findKey(screenX, screenY, keyRects);

        // ── Key changed? ────────────────────────────────────────
        if (foundKey !== fs.currentKey) {
          // Release old key
          if (fs.currentKey && fs.wasAttacked) {
            noteEvents.push({ type: 'release', note: fs.currentKey });
          }
          fs.currentKey   = foundKey;
          fs.wasAttacked  = false;
        }

        // ── Hover + press detection ─────────────────────────────
        if (foundKey) {
          const deltaY = screenY - fs.prevY; // positive = moving down

          if (
            deltaY > pressThreshold &&
            now - fs.lastTriggerTime > debounceMs
          ) {
            fs.wasAttacked    = true;
            fs.lastTriggerTime = now;
            noteEvents.push({ type: 'attack', note: foundKey });

            // Mark as pressed (higher priority)
            keyStates.set(foundKey, 'pressed');
          } else {
            // Only set hover if not already pressed by another finger
            if (keyStates.get(foundKey) !== 'pressed') {
              keyStates.set(foundKey, 'hover');
            }
          }
        }

        fs.prevY = screenY;
      }
    }

    // ── Clean up stale fingers (hands that disappeared) ─────────
    for (const [id, fs] of this.#fingerStates) {
      if (!activeIds.has(id)) {
        if (fs.currentKey && fs.wasAttacked) {
          noteEvents.push({ type: 'release', note: fs.currentKey });
        }
        this.#fingerStates.delete(id);
      }
    }

    return { keyStates, noteEvents };
  }

  /** Release all held notes and clear state (call when hands disappear). */
  reset() {
    const noteEvents = [];
    for (const fs of this.#fingerStates.values()) {
      if (fs.currentKey && fs.wasAttacked) {
        noteEvents.push({ type: 'release', note: fs.currentKey });
      }
    }
    this.#fingerStates.clear();
    return noteEvents;
  }

  /** Find the key note string at (x, y) in screen space.
   *  Black keys are checked first since they visually overlap white keys. */
  #findKey(x, y, keyRects) {
    // Black keys first
    for (const [note, rect] of keyRects) {
      if (
        note.includes('#') &&
        x >= rect.left && x <= rect.right &&
        y >= rect.top  && y <= rect.bottom
      ) {
        return note;
      }
    }
    // White keys
    for (const [note, rect] of keyRects) {
      if (
        !note.includes('#') &&
        x >= rect.left && x <= rect.right &&
        y >= rect.top  && y <= rect.bottom
      ) {
        return note;
      }
    }
    return null;
  }
}
