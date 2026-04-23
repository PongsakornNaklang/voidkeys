/**
 * main.js — Voidkeys entry point
 *
 * Wires together: camera → MediaPipe Hands → press detection → audio + visuals
 *
 * Architecture:
 *   • MediaPipe Camera util pumps frames → hands.send() at ~30fps
 *   • hands.onResults() updates `latestResults` + runs press detection
 *   • requestAnimationFrame render loop draws landmarks + updates FPS
 *   • DOM piano keys reflect key states (hover / pressed / default)
 */

import { initCamera }             from './camera.js';
import { initHandTracker, createMpCamera } from './handTracker.js';
import { buildPiano }             from './pianoRenderer.js';
import { PressDetector }          from './pressDetector.js';
import { initAudio }              from './audioEngine.js';
import { settings, initSettings } from './settings.js';

// ── DOM references ─────────────────────────────────────────────
const videoEl    = document.getElementById('video');
const canvas     = document.getElementById('landmark-canvas');
const ctx        = canvas.getContext('2d');
const statusEl   = document.getElementById('status');
const statusText = document.getElementById('status-text');
const statusFps  = document.getElementById('status-fps');

// ── Bootstrap ──────────────────────────────────────────────────
async function main() {

  // 1. Build piano keys (DOM)
  const piano = buildPiano(
    document.getElementById('keys'),
    document.getElementById('bkeys'),
  );

  // 2. Audio engine
  const audio = await initAudio();

  // Resume AudioContext on first user interaction (browser autoplay policy)
  const startAudio = async () => {
    await audio.start();
    document.removeEventListener('click',      startAudio);
    document.removeEventListener('touchstart', startAudio);
    document.removeEventListener('keydown',    startAudio);
  };
  document.addEventListener('click',      startAudio, { once: true });
  document.addEventListener('touchstart', startAudio, { once: true });
  document.addEventListener('keydown',    startAudio, { once: true });

  // 3. Settings panel (audio passed so volume slider takes effect immediately)
  initSettings({
    sheetEl:     document.getElementById('settings-sheet'),
    settingsBtn: document.getElementById('settings-btn'),
    closeBtn:    document.getElementById('settings-close'),
    audio,
  });

  // 4. Press detector
  const detector = new PressDetector();

  // 5. Canvas sizing — keep logical canvas pixels = CSS pixels
  function resizeCanvas() {
    canvas.width  = canvas.clientWidth  || window.innerWidth;
    canvas.height = canvas.clientHeight || window.innerHeight;
  }
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // 6. Shared state for render loop
  let latestResults = null;
  let handsVisible  = false;

  // 7. Hand tracker
  const hands = initHandTracker((results) => {
    latestResults = results;

    const hasHands = results.multiHandLandmarks?.length > 0;

    if (!hasHands && handsVisible) {
      // Hands just disappeared → release all notes
      const releaseEvents = detector.reset();
      for (const ev of releaseEvents) {
        audio.triggerRelease(ev.note);
      }
      piano.clearAllStates();
    }

    handsVisible = hasHands;

    if (hasHands) {
      // Run press detection synchronously with MediaPipe callback
      // for lowest possible audio latency
      const keyRects = piano.getKeyRects();
      const { keyStates, noteEvents } = detector.process(
        results.multiHandLandmarks,
        keyRects,
        canvas.width,
        canvas.height,
        settings,
      );

      // Trigger audio
      for (const ev of noteEvents) {
        if (ev.type === 'attack')  audio.triggerAttack(ev.note);
        if (ev.type === 'release') audio.triggerRelease(ev.note);
      }

      // Update key visual states
      piano.clearAllStates();
      for (const [note, state] of keyStates) {
        piano.setKeyState(note, state);
      }

      // Update status
      const n = results.multiHandLandmarks.length;
      statusText.textContent = `${n} hand${n > 1 ? 's' : ''} detected`;
      statusEl.classList.remove('no-hand');
    } else {
      statusText.textContent = 'no hands detected';
      statusEl.classList.add('no-hand');
    }
  });

  // 8. Camera
  try {
    setStatus('requesting camera…');
    await initCamera(videoEl);
    setStatus('loading model…');

    const mpCam = createMpCamera(videoEl, hands);
    await mpCam.start();

    setStatus('no hands detected');
  } catch (err) {
    setStatus(`⚠ ${err.message}`);
    statusEl.classList.add('no-hand');
    console.error('[Voidkeys]', err);
    return; // stop if camera failed
  }

  // 9. Render loop — draws landmarks + updates FPS counter
  let frameCount   = 0;
  let lastFpsTime  = performance.now();
  let currentFps   = 0;

  function renderLoop() {
    requestAnimationFrame(renderLoop);

    // FPS counter (update once per second)
    frameCount++;
    const now = performance.now();
    if (now - lastFpsTime >= 1000) {
      currentFps   = Math.round(frameCount * 1000 / (now - lastFpsTime));
      frameCount   = 0;
      lastFpsTime  = now;
      statusFps.textContent = `${currentFps} FPS`;
    }

    // Clear canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw skeleton for each detected hand
    if (latestResults?.multiHandLandmarks?.length) {
      for (const landmarks of latestResults.multiHandLandmarks) {
        piano.drawLandmarks(ctx, landmarks, canvas.width, canvas.height);
      }
    }
  }

  requestAnimationFrame(renderLoop);
}

function setStatus(msg) {
  statusText.textContent = msg;
}

main().catch((err) => {
  console.error('[Voidkeys] Fatal error:', err);
  statusText.textContent = `Fatal: ${err.message}`;
});
