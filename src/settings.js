/**
 * settings.js — Settings panel UI + shared settings state
 *
 * Exposes a `settings` object that other modules read each frame:
 *   settings.pressThreshold  — px/frame downward velocity to trigger press
 *   settings.debounceMs      — minimum ms between presses per finger per key
 *   settings.volume          — master volume in dB (-40 to 0)
 */

/** Shared mutable settings object (read by pressDetector, audioEngine). */
export const settings = {
  pressThreshold: 8,   // corresponds to sensitivity=0.62: 20 - 18*0.62 ≈ 8.8
  debounceMs:     200,
  volume:         -6,
};

/**
 * Wire up the settings panel UI.
 *
 * @param {{ sheetEl, settingsBtn, closeBtn, audio }} opts
 *   audio — audioEngine instance (for live volume updates)
 */
export function initSettings({ sheetEl, settingsBtn, closeBtn, audio }) {
  let visible = false;

  // ── Toggle open/close ──────────────────────────────────────
  function show() {
    visible = true;
    sheetEl.classList.add('visible');
    sheetEl.setAttribute('aria-hidden', 'false');
  }
  function hide() {
    visible = false;
    sheetEl.classList.remove('visible');
    sheetEl.setAttribute('aria-hidden', 'true');
  }
  function toggle() {
    visible ? hide() : show();
  }

  settingsBtn.addEventListener('click', toggle);
  closeBtn.addEventListener('click', hide);

  // Close on Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && visible) hide();
  });

  // ── Sensitivity slider ─────────────────────────────────────
  const sensitivitySlider = document.getElementById('sensitivity-slider');
  const sensitivityFill   = document.getElementById('sensitivity-fill');
  const sensitivityThumb  = document.getElementById('sensitivity-thumb');
  const sensitivityVal    = document.getElementById('sensitivity-val');

  function updateSensitivity(value) {
    const v = parseFloat(value);
    const pct = `${(v * 100).toFixed(0)}%`;
    sensitivityFill.style.width   = pct;
    sensitivityThumb.style.left   = pct;
    sensitivityVal.textContent    = v.toFixed(2);
    // Map 0→1 to threshold 20→2 (inverted: higher sensitivity = lower threshold)
    settings.pressThreshold = 20 - 18 * v;
  }

  sensitivitySlider.addEventListener('input', () => updateSensitivity(sensitivitySlider.value));
  updateSensitivity(sensitivitySlider.value); // init

  // ── Volume slider ──────────────────────────────────────────
  const volumeSlider = document.getElementById('volume-slider');
  const volumeFill   = document.getElementById('volume-fill');
  const volumeThumb  = document.getElementById('volume-thumb');
  const volumeVal    = document.getElementById('volume-val');

  function updateVolume(value) {
    const db = parseInt(value, 10);
    // Map range [-40, 0] to [0%, 100%]
    const pct = `${((db + 40) / 40 * 100).toFixed(0)}%`;
    volumeFill.style.width  = pct;
    volumeThumb.style.left  = pct;
    volumeVal.textContent   = db === 0 ? '0 dB' : `${db} dB`;
    settings.volume = db;
    if (audio) audio.setVolume(db);
  }

  volumeSlider.addEventListener('input', () => updateVolume(volumeSlider.value));
  updateVolume(volumeSlider.value); // init

  return { show, hide, toggle };
}
