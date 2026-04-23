/**
 * audioEngine.js — Tone.js Sampler with Salamander Grand Piano samples
 *
 * Salamander Piano (CC-BY 3.0) hosted by tonejs.github.io.
 * Latency target: < 50ms from trigger to sound.
 *
 * IMPORTANT: Tone.start() must be called after a user gesture.
 * Call audio.start() on first interaction; notes won't play until then.
 */

// Salamander Piano sample map (subset covering our C3–C5 range + neighbours)
const SALAMANDER_URLS = {
  A0:   'A0.mp3',
  C1:   'C1.mp3',
  'D#1':'Ds1.mp3',
  'F#1':'Fs1.mp3',
  A1:   'A1.mp3',
  C2:   'C2.mp3',
  'D#2':'Ds2.mp3',
  'F#2':'Fs2.mp3',
  A2:   'A2.mp3',
  C3:   'C3.mp3',
  'D#3':'Ds3.mp3',
  'F#3':'Fs3.mp3',
  A3:   'A3.mp3',
  C4:   'C4.mp3',
  'D#4':'Ds4.mp3',
  'F#4':'Fs4.mp3',
  A4:   'A4.mp3',
  C5:   'C5.mp3',
  'D#5':'Ds5.mp3',
  'F#5':'Fs5.mp3',
  A5:   'A5.mp3',
};

const BASE_URL = 'https://tonejs.github.io/audio/salamander/';

export async function initAudio() {
  // Volume node — master volume control
  const volumeNode = new Tone.Volume(-6).toDestination(); // eslint-disable-line no-undef

  let samplerReady = false;
  let samplerLoadError = false;

  const sampler = new Tone.Sampler({ // eslint-disable-line no-undef
    urls: SALAMANDER_URLS,
    release: 1,
    baseUrl: BASE_URL,
    onload: () => { samplerReady = true; },
    onerror: (err) => {
      console.warn('[Voidkeys] Salamander samples failed to load, falling back to synth.', err);
      samplerLoadError = true;
    },
  }).connect(volumeNode);

  // Fallback synth if samples fail
  const synth = new Tone.PolySynth(Tone.Synth, { // eslint-disable-line no-undef
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.3, sustain: 0.4, release: 0.8 },
  }).connect(volumeNode);

  let audioStarted = false;

  function isReady() {
    return audioStarted && (samplerReady || samplerLoadError);
  }

  function getInstrument() {
    return samplerLoadError ? synth : sampler;
  }

  return {
    /** Must be called once after a user gesture (browser autoplay policy). */
    async start() {
      if (audioStarted) return;
      await Tone.start(); // eslint-disable-line no-undef
      audioStarted = true;
    },

    /** Trigger note attack. */
    triggerAttack(note) {
      if (!isReady()) return;
      try {
        getInstrument().triggerAttack(note, Tone.now()); // eslint-disable-line no-undef
      } catch {
        // Tone.js can throw if a note is already active — silently ignore
      }
    },

    /** Trigger note release (begins release envelope). */
    triggerRelease(note) {
      if (!isReady()) return;
      try {
        // Small offset to avoid clicks from instant release
        getInstrument().triggerRelease(note, Tone.now() + 0.01); // eslint-disable-line no-undef
      } catch {
        // ignore
      }
    },

    /** Set master volume in decibels (range: -40 to 0). */
    setVolume(db) {
      volumeNode.volume.rampTo(db, 0.05);
    },

    get isReady() { return isReady(); },
  };
}
