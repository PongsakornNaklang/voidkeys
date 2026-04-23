# Voidkeys

Browser-based air piano — play piano notes in mid-air using your webcam and hand tracking, no physical keyboard required.

**Live demo → [voidkeys.vercel.app](https://voidkeys.vercel.app)**

![Voidkeys UI](https://github.com/PongsakornNaklang/voidkeys/raw/main/preview.png)

---

## How it works

1. Open the app and allow camera access
2. Hold your hand(s) in front of the camera above the piano keys
3. Move a finger **downward** onto a key to trigger a note
4. Click anywhere first to unlock audio (browser autoplay policy)

---

## Features

- **Hand tracking** via MediaPipe Hands — 2 hands, 30fps+
- **Realistic piano sound** — Salamander Grand Piano samples (CC-BY 3.0)
- **10-voice polyphony** — all 10 fingers simultaneously
- **C3 – C5 range** — 2 octaves (15 white keys, 10 black keys)
- **Fully client-side** — no backend, no data leaves your device
- **Settings panel** — adjustable sensitivity and master volume
- **Apple-inspired minimal dark UI** — frosted glass, monochrome

---

## Tech stack

| Layer | Technology |
|---|---|
| Hand detection | MediaPipe Hands (WASM + WebGL) |
| Audio engine | Tone.js + Salamander Piano samples |
| Camera | `getUserMedia` Web API |
| Rendering | Canvas 2D API (landmark overlay) |
| Framework | Vanilla JS (ES modules) |

---

## Run locally

Requires a local HTTP server (ES modules + camera API don't work over `file://`).

```bash
# Python (no install needed)
python3 -m http.server 3000
```

Then open **http://localhost:3000** in Chrome or Edge.

---

## Project structure

```
voidkeys/
├── index.html
├── styles/
│   └── main.css
└── src/
    ├── main.js           # entry point + render loop
    ├── camera.js         # getUserMedia setup
    ├── handTracker.js    # MediaPipe Hands integration
    ├── pianoRenderer.js  # canvas landmark drawing + DOM piano keys
    ├── pressDetector.js  # Y-velocity press detection algorithm
    ├── audioEngine.js    # Tone.js sampler + fallback synth
    └── settings.js       # settings panel UI
```

---

## Browser support

Chrome 90+, Edge 90+ (WebGL + WebRTC required). Firefox has partial WebGL support for MediaPipe.
